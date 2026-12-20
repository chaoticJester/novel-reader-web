// type และฟังก์ชันจัดกลุ่มตอนตามบท ใช้ร่วมกันระหว่างหน้านิยายกับสารบัญด้านข้าง
// ไม่มี 'use client': เป็นฟังก์ชันธรรมดา import ได้ทั้งฝั่ง server และ client

export interface Volume {
    id: string
    volume_number: number
    title: string
}

export interface Chapter {
    id: string
    title: string
    chapter_number: number
    created_at: string
    volume: Volume | null // จาก volume:volumes(...) · null = ไม่มีบท
}

export interface ChapterGroup {
    key: string
    volume: Volume | null // null = กลุ่ม "ตอนอื่นๆ"
    chapters: Chapter[]
}

export const NO_VOLUME_KEY = 'no-volume'

export function groupKeyOf(chapter: Chapter) {
    return chapter.volume?.id ?? NO_VOLUME_KEY
}

// chapters ต้องเรียงมาแล้ว: ตอนในแต่ละกลุ่มจะคงลำดับตามที่ส่งเข้ามา
// กลุ่มเรียงตาม volume_number ตาม order · "ตอนอื่นๆ" อยู่ท้ายสุดเสมอ
export function groupChaptersByVolume(
    chapters: Chapter[],
    order: 'asc' | 'desc',
): ChapterGroup[] {
    const byKey = new Map<string, ChapterGroup>()

    for (const chapter of chapters) {
        const key = groupKeyOf(chapter)
        let group = byKey.get(key)
        if (!group) {
            group = { key, volume: chapter.volume, chapters: [] }
            byKey.set(key, group)
        }
        group.chapters.push(chapter)
    }

    return [...byKey.values()].sort((a, b) => {
        if (!a.volume) return 1
        if (!b.volume) return -1
        return order === 'asc'
            ? a.volume.volume_number - b.volume.volume_number
            : b.volume.volume_number - a.volume.volume_number
    })
}

// บทที่เลขมากที่สุด
export function findLatestVolume(chapters: Chapter[]) {
    let latest: Volume | null = null
    for (const chapter of chapters) {
        if (chapter.volume && (!latest || chapter.volume.volume_number > latest.volume_number)) {
            latest = chapter.volume
        }
    }
    return latest
}
