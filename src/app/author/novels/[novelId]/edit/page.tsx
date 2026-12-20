import { notFound } from 'next/navigation'
import NovelForm from '@/components/author/NovelForm'
import AuthorShell from '@/components/author/AuthorShell'
import ChapterList from '@/components/author/ChapterList'
import VolumeManager from '@/components/author/VolumeManager'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { updateNovel } from '../../../actions'

export const instant = false

export default async function EditNovelPage({
    params,
}: {
    params: Promise<{ novelId: string }>
}) {
    const { novelId } = await params

    const [novelResult, chaptersResult, volumesResult] = await Promise.all([
        supabaseAdmin
            .from('novels')
            .select(
                'id, title, author_name, description, cover_image_url, publication_status, status, tags(name)'
            )
            .eq('id', novelId)
            .single(),

        supabaseAdmin
            .from('chapters')
            .select('id, title, chapter_number, publication_status, volume_id')
            .eq('novel_id', novelId)
            .order('chapter_number'),

        supabaseAdmin
            .from('volumes')
            .select('id, title, volume_number')
            .eq('novel_id', novelId)
            .order('volume_number'),
    ])

    if (novelResult.error || !novelResult.data) {
        notFound()
    }

    if (chaptersResult.error) {
        throw new Error(chaptersResult.error.message)
    }

    if (volumesResult.error) {
        throw new Error(volumesResult.error.message)
    }

    const chapters = chaptersResult.data ?? []
    const volumes = volumesResult.data ?? []

    // { [volume_id]: จำนวนตอน }
    const chapterCounts: Record<string, number> = {}
    for (const chapter of chapters) {
        if (chapter.volume_id) {
            chapterCounts[chapter.volume_id] = (chapterCounts[chapter.volume_id] ?? 0) + 1
        }
    }

    return (
        <AuthorShell
            width="editor"
            title={novelResult.data.title}
            description="ปรับรายละเอียดนิยายและจัดการทุกตอนในที่เดียว"
        >
            <NovelForm
                novel={novelResult.data}
                action={updateNovel.bind(null, novelId)}
                submitLabel="บันทึกและเผยแพร่"
            />

            <section className="mt-12 w-full">
                <VolumeManager
                    novelId={novelId}
                    volumes={volumes}
                    chapterCounts={chapterCounts}
                />
            </section>

            <section className="mt-12 w-full">
                <ChapterList
                    chapters={chapters}
                    novelId={novelId}
                    volumes={volumes}
                />
            </section>
        </AuthorShell>
    )
}