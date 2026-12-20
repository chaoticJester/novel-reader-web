import { notFound } from 'next/navigation'
import ChapterForm from '@/components/author/ChapterForm'
import AuthorShell from '@/components/author/AuthorShell'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { updateChapter, uploadChapterImageAction } from '../../../../../actions'

export const instant = false

export default async function EditChapterPage({
    params,
}: {
    params: Promise<{
        novelId: string
        chapterId: string
    }>
}) {
    const { novelId, chapterId } = await params

    const [chapterResult, volumesResult] = await Promise.all([
        supabaseAdmin
            .from('chapters')
            .select('id, title, chapter_number, content, publication_status, volume_id')
            .eq('id', chapterId)
            .eq('novel_id', novelId)
            .single(),

        supabaseAdmin
            .from('volumes')
            .select('id, title, volume_number')
            .eq('novel_id', novelId)
            .order('volume_number'),
    ])

    const chapter = chapterResult.data

    if (chapterResult.error || !chapter) {
        notFound()
    }

    if (volumesResult.error) {
        throw new Error(volumesResult.error.message)
    }

    return (
        <AuthorShell width="editor" eyebrow={`ตอนที่ ${chapter.chapter_number}`} title={chapter.title} description="แก้ไขต้นฉบับและเลือกสถานะการเผยแพร่" backHref={`/author/novels/${novelId}/edit`} backLabel="กลับไปหน้าจัดการนิยาย">
            <ChapterForm
                chapter={chapter}
                volumes={volumesResult.data ?? []}
                action={updateChapter.bind(
                    null,
                    novelId,
                    chapterId,
                )}
                submitLabel="บันทึกและเผยแพร่"
                uploadImageAction={uploadChapterImageAction.bind(null, novelId)}
            />
        </AuthorShell>
    )
}