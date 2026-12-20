import ChapterForm from '@/components/author/ChapterForm'
import AuthorShell from '@/components/author/AuthorShell'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { createChapter, uploadChapterImageAction } from '../../../../actions'

export const instant = false

export default async function NewChapterPage({
    params,
}: {
    params: Promise<{ novelId: string }>
}) {
    const { novelId } = await params

    const { data: volumes, error } = await supabaseAdmin
        .from('volumes')
        .select('id, title, volume_number')
        .eq('novel_id', novelId)
        .order('volume_number')

    if (error) {
        throw new Error(error.message)
    }

    // ตอนใหม่ส่วนใหญ่อยู่ในบทล่าสุด จึงเลือกบทล่าสุดไว้ให้ก่อน
    const latestVolumeId = volumes.at(-1)?.id ?? null

    return (
        <AuthorShell width="editor" title="เขียนตอนใหม่" description="เก็บเป็นฉบับร่างเพื่อกลับมาเขียนต่อ หรือเผยแพร่ให้ผู้อ่านได้ทันที" backHref={`/author/novels/${novelId}/edit`} backLabel="กลับไปหน้าจัดการนิยาย">
            <ChapterForm
                action={createChapter.bind(null, novelId)}
                volumes={volumes}
                defaultVolumeId={latestVolumeId}
                submitLabel="สร้างและเผยแพร่"
                uploadImageAction={uploadChapterImageAction.bind(null, novelId)}
            />
        </AuthorShell>
    )
}