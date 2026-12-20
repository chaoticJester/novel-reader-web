export type VolumeInput = {
    title: string
    volume_number: number
}

export const MAX_VOLUME_TITLE_LENGTH = 200

export function parseVolumeForm(formData: FormData): VolumeInput {
    const rawTitle = formData.get('title')
    const title = typeof rawTitle === 'string'
        ? rawTitle.trim().replace(/\s+/g, ' ')
        : ''
    const rawNumber = String(formData.get('volume_number') ?? '').trim()
    const volumeNumber = Number(rawNumber)

    if (!title) {
        throw new Error('กรุณากรอกชื่อบท')
    }

    if (title.length > MAX_VOLUME_TITLE_LENGTH) {
        throw new Error(`ชื่อบทยาวเกินไป (ไม่เกิน ${MAX_VOLUME_TITLE_LENGTH} ตัวอักษร)`)
    }

    // เหมือนเลขตอน: 0 ขึ้นไป ทศนิยมได้ไม่เกิน 2 ตำแหน่ง (เช่น 1, 1.5 สำหรับบทพิเศษ)
    if (!/^\d+(\.\d{1,2})?$/.test(rawNumber) || !Number.isFinite(volumeNumber)) {
        throw new Error('เลขบทต้องเป็น 0 ขึ้นไป และมีทศนิยมได้ไม่เกิน 2 ตำแหน่ง')
    }

    return { title, volume_number: volumeNumber }
}