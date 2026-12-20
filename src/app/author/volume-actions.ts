'use server'

import { refresh, updateTag } from 'next/cache'
import { requireAdmin } from '@/lib/require-admin'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { parseVolumeForm } from '@/lib/volume-validation'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_BULK_CHAPTERS = 2000
const BULK_CHUNK_SIZE = 100 // กัน URL ยาวเกินไปตอนใช้ .in()

export type VolumeFormState = {
    error: string | null
    // ค่าที่ผู้ใช้กรอก ส่งกลับไปตอน error เพื่อไม่ให้ช่องว่างหลังฟอร์มรีเซ็ต
    fields?: { title: string; volume_number: string }
}

function submittedFields(formData: FormData) {
    return {
        title: String(formData.get('title') ?? ''),
        volume_number: String(formData.get('volume_number') ?? ''),
    }
}

// 23505 = unique_violation (ชน unique (novel_id, volume_number))
function friendlyDbError(error: { code?: string; message: string }) {
    if (error.code === '23505') {
        return 'เลขบทนี้มีอยู่แล้วในนิยายเรื่องนี้'
    }
    return error.message
}

function afterVolumeChange(novelId: string) {
    updateTag(`novel-${novelId}-toc`) // สารบัญหน้านิยายฝั่งคนอ่าน
    refresh()                         // หน้าแก้ไขนิยายที่เปิดอยู่
}

export async function createVolume(
    novelId: string,
    _prevState: VolumeFormState,
    formData: FormData,
): Promise<VolumeFormState> {
    await requireAdmin()

    let values
    try {
        values = parseVolumeForm(formData)
    } catch (e) {
        return { error: (e as Error).message, fields: submittedFields(formData) }
    }

    const { error } = await supabaseAdmin
        .from('volumes')
        .insert({ ...values, novel_id: novelId })

    if (error) {
        return {
            error: `สร้างบทไม่สำเร็จ: ${friendlyDbError(error)}`,
            fields: submittedFields(formData),
        }
    }

    afterVolumeChange(novelId)
    return { error: null }
}

export async function updateVolume(
    novelId: string,
    volumeId: string,
    _prevState: VolumeFormState,
    formData: FormData,
): Promise<VolumeFormState> {
    await requireAdmin()

    let values
    try {
        values = parseVolumeForm(formData)
    } catch (e) {
        return { error: (e as Error).message, fields: submittedFields(formData) }
    }

    const { error } = await supabaseAdmin
        .from('volumes')
        .update(values)
        .eq('id', volumeId)
        .eq('novel_id', novelId) // กันแก้บทของเรื่องอื่นด้วย id ที่ถูกปลอมมา

    if (error) {
        return {
            error: `แก้ไขบทไม่สำเร็จ: ${friendlyDbError(error)}`,
            fields: submittedFields(formData),
        }
    }

    afterVolumeChange(novelId)
    return { error: null }
}

// ใช้กับ DeleteButton เดิม (ไม่มีฟอร์มให้แสดง error) จึง throw แบบ action อื่นๆ
export async function deleteVolume(novelId: string, volumeId: string) {
    await requireAdmin()

    // ตอนในบทนี้ไม่ถูกลบ: FK ตั้งไว้เป็น ON DELETE SET NULL (volume_id)
    const { error } = await supabaseAdmin
        .from('volumes')
        .delete()
        .eq('id', volumeId)
        .eq('novel_id', novelId)

    if (error) {
        throw new Error(`ลบบทไม่สำเร็จ: ${error.message}`)
    }

    afterVolumeChange(novelId)
}

export type BulkAssignResult =
    | { ok: true; count: number }
    | { ok: false; error: string }

// volumeId = null -> เอาตอนออกจากบท
export async function assignChaptersToVolume(
    novelId: string,
    chapterIds: string[],
    volumeId: string | null,
): Promise<BulkAssignResult> {
    await requireAdmin()

    // ค่าจาก client เชื่อไม่ได้: ตรวจรูปแบบเองทั้งหมด
    if (!Array.isArray(chapterIds) || chapterIds.length === 0) {
        return { ok: false, error: 'ยังไม่ได้เลือกตอน' }
    }

    const ids = [...new Set(chapterIds)]

    if (ids.some((id) => typeof id !== 'string' || !UUID_PATTERN.test(id))) {
        return { ok: false, error: 'รหัสตอนไม่ถูกต้อง' }
    }

    if (ids.length > MAX_BULK_CHAPTERS) {
        return { ok: false, error: `เลือกได้ครั้งละไม่เกิน ${MAX_BULK_CHAPTERS} ตอน` }
    }

    if (volumeId !== null && (typeof volumeId !== 'string' || !UUID_PATTERN.test(volumeId))) {
        return { ok: false, error: 'รหัสบทไม่ถูกต้อง' }
    }

    let count = 0

    for (let i = 0; i < ids.length; i += BULK_CHUNK_SIZE) {
        const chunk = ids.slice(i, i + BULK_CHUNK_SIZE)

        const { data, error } = await supabaseAdmin
            .from('chapters')
            .update({ volume_id: volumeId })
            .eq('novel_id', novelId) // แก้ได้เฉพาะตอนของเรื่องนี้
            .in('id', chunk)
            .select('id')

        if (error) {
            // 23503 = foreign_key_violation: บทนี้ไม่ใช่ของเรื่องนี้ (หรือถูกลบไปแล้ว)
            const reason = error.code === '23503' ? 'ไม่พบบทนี้ในนิยายเรื่องนี้' : error.message
            if (count > 0) afterVolumeChange(novelId) // รอบก่อนหน้าบันทึกไปแล้ว ให้หน้าจออัปเดตด้วย
            return {
                ok: false,
                error: count > 0
                    ? `ทำสำเร็จ ${count} ตอน แล้วเกิดข้อผิดพลาด: ${reason}`
                    : `ย้ายตอนไม่สำเร็จ: ${reason}`,
            }
        }

        count += data.length
    }

    afterVolumeChange(novelId)
    return { ok: true, count }
}