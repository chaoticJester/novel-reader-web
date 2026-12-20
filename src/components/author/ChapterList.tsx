'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition, type KeyboardEvent, type MouseEvent } from 'react'
import DeleteButton from '@/components/author/DeleteButton'
import StatusBadge from '@/components/author/StatusBadge'
import { deleteChapter } from '@/app/author/actions'
import { assignChaptersToVolume } from '@/app/author/volume-actions'

type Chapter = {
    id: string
    title: string
    chapter_number: number
    publication_status: 'draft' | 'published'
    volume_id: string | null
}

type Volume = {
    id: string
    title: string
    volume_number: number
}

// ค่าพิเศษของตัวกรองบท (ค่าอื่นคือ id ของบท)
const FILTER_ALL = 'all'
const FILTER_NONE = 'none'

export default function ChapterList({
    chapters,
    novelId,
    volumes,
}: {
    chapters: Chapter[]
    novelId: string
    volumes: Volume[]
}) {
    const [search, setSearch] = useState('')
    const [order, setOrder] = useState<'desc' | 'asc'>('desc')
    const [volumeFilter, setVolumeFilter] = useState<string>(FILTER_ALL)

    // โหมดเลือกหลายตอน
    const [selecting, setSelecting] = useState(false)
    const [selected, setSelected] = useState<Set<string>>(() => new Set())
    const [lastClickedId, setLastClickedId] = useState<string | null>(null)
    const [targetVolumeId, setTargetVolumeId] = useState(volumes.at(-1)?.id ?? '')
    const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
    const [pending, startTransition] = useTransition()

    // ปุ่มจัดตอนเข้าบทมีประโยชน์ก็ต่อเมื่อมีทั้งบทและตอน
    const canOrganize = volumes.length > 0 && chapters.length > 0

    const volumeById = useMemo(
        () => new Map(volumes.map((v) => [v.id, v])),
        [volumes],
    )

    const filteredAndSorted = useMemo(() => {
        const keyword = search.trim().toLowerCase()

        return chapters
            .filter((chapter) => {
                if (volumeFilter === FILTER_NONE) return chapter.volume_id === null
                if (volumeFilter !== FILTER_ALL) return chapter.volume_id === volumeFilter
                return true
            })
            .filter((chapter) => {
                if (!keyword) return true

                return chapter.title.toLowerCase().includes(keyword) || chapter.chapter_number === Number(keyword)
            })
            .sort((a, b) =>
                order === 'asc'
                    ? a.chapter_number - b.chapter_number
                    : b.chapter_number - a.chapter_number
            )
    }, [chapters, order, search, volumeFilter])

    const visibleIds = filteredAndSorted.map((c) => c.id)
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id))

    // คลิกธรรมดา = สลับตอนเดียว · Shift+คลิก = เลือก/ยกเลิกทั้งช่วงจากตอนที่คลิกล่าสุด
    function toggleChapter(id: string, withShift: boolean) {
        setSelected((prev) => {
            const next = new Set(prev) // สร้าง Set ใหม่เสมอ ห้ามแก้ของเดิม
            const from = lastClickedId ? visibleIds.indexOf(lastClickedId) : -1
            const to = visibleIds.indexOf(id)

            if (withShift && from !== -1 && to !== -1) {
                const [start, end] = from < to ? [from, to] : [to, from]
                const shouldSelect = !prev.has(id)
                for (const rangeId of visibleIds.slice(start, end + 1)) {
                    if (shouldSelect) next.add(rangeId)
                    else next.delete(rangeId)
                }
            } else if (next.has(id)) {
                next.delete(id)
            } else {
                next.add(id)
            }

            return next
        })
        setLastClickedId(id)
    }

    function toggleAllVisible() {
        setSelected((prev) => {
            const next = new Set(prev)
            for (const id of visibleIds) {
                if (allVisibleSelected) next.delete(id)
                else next.add(id)
            }
            return next
        })
    }

    function clearSelection() {
        setSelected(new Set())
        setLastClickedId(null)
    }

    function toggleSelecting() {
        if (selecting) clearSelection()
        setMessage(null)
        setSelecting((s) => !s)
    }

    function runAssign(volumeId: string | null) {
        const ids = [...selected]
        if (ids.length === 0) return

        setMessage(null)
        startTransition(async () => {
            const result = await assignChaptersToVolume(novelId, ids, volumeId)

            if (result.ok) {
                clearSelection()
                const volume = volumeId ? volumeById.get(volumeId) : null
                setMessage({
                    type: 'ok',
                    text: volume
                        ? `ย้าย ${result.count} ตอนเข้า “${volume.title}” แล้ว`
                        : `เอา ${result.count} ตอนออกจากบทแล้ว`,
                })
            } else {
                setMessage({ type: 'error', text: result.error })
            }
        })
    }

    function onRowClick(event: MouseEvent, id: string) {
        toggleChapter(id, event.shiftKey)
    }

    function onRowKeyDown(event: KeyboardEvent, id: string) {
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault()
            toggleChapter(id, event.shiftKey)
        }
    }

    return (
        <div className="w-full">
            {/* Header */}
            <div className="mb-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-xs font-bold tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
                            CHAPTERS
                        </p>

                        <h2 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                            รายชื่อตอน
                        </h2>

                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            {chapters.length} ตอนในนิยายเรื่องนี้
                        </p>
                    </div>

                    {/* มือถือ: 2 ปุ่มแบ่งครึ่งจอ · คอม: เรียงต่อกันชิดขวา */}
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                        {canOrganize && (
                            <button
                                type="button"
                                onClick={toggleSelecting}
                                aria-pressed={selecting}
                                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold shadow-sm transition ${selecting
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-400 dark:bg-indigo-400/10 dark:text-indigo-200 dark:hover:bg-indigo-400/20'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-600 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-400/40 dark:hover:text-indigo-300'
                                    }`}
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect x="3" y="3" width="18" height="18" rx="3" />
                                    <path d="m8 12 3 3 5-6" />
                                </svg>
                                {selecting ? 'เสร็จสิ้น' : 'จัดตอนเข้าบท'}
                            </button>
                        )}

                        <Link
                            href={`/author/novels/${novelId}/chapters/new`}
                            className={`inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:-translate-y-0.5 hover:bg-indigo-500 ${canOrganize ? '' : 'col-span-2'}`}
                        >
                            <span className="text-lg leading-none">＋</span>
                            เพิ่มตอน
                        </Link>
                    </div>
                </div>

                {/* Toolbar */}
                <div className="mt-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 sm:flex-nowrap sm:items-center sm:gap-3 dark:border-white/10 dark:bg-white/[0.03]">
                    <div className="relative w-full min-w-0 sm:flex-1">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        >
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21-4.3-4.3" />
                        </svg>

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="ค้นหาด้วยเลขตอนหรือชื่อตอน..."
                            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-base text-slate-900 sm:text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                        />
                    </div>

                    {volumes.length > 0 && (
                        <select
                            value={volumeFilter}
                            onChange={(e) => setVolumeFilter(e.target.value)}
                            aria-label="กรองตามบท"
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 outline-none sm:max-w-48 sm:flex-none dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
                        >
                            <option value={FILTER_ALL}>ทุกบท</option>
                            <option value={FILTER_NONE}>ไม่มีบท</option>
                            {volumes.map((v) => (
                                <option key={v.id} value={v.id}>
                                    บทที่ {v.volume_number}: {v.title}
                                </option>
                            ))}
                        </select>
                    )}

                    <button
                        type="button"
                        onClick={() =>
                            setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))
                        }
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-400/40 dark:hover:text-indigo-300"
                    >
                        {order === 'desc' ? 'ใหม่ → เก่า' : 'เก่า → ใหม่'}

                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={`transition-transform ${order === 'asc' ? 'rotate-180' : ''
                                }`}
                        >
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <polyline points="19 12 12 19 5 12" />
                        </svg>
                    </button>
                </div>

                {selecting && (
                    <p className="mt-2 px-1 text-xs text-slate-500 dark:text-slate-400">
                        คลิกเพื่อเลือกตอน · กด Shift ค้างแล้วคลิกเพื่อเลือกเป็นช่วง
                    </p>
                )}
            </div>

            {/* Chapter list */}
            <div className="chapter-list-scrollbar max-h-[70dvh] overflow-y-auto pr-1 md:max-h-156 rounded-lg border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900/80">
                {filteredAndSorted.map((chapter) => {
                    const isSelected = selected.has(chapter.id)
                    const volume = chapter.volume_id ? volumeById.get(chapter.volume_id) : null

                    return (
                        <div
                            key={chapter.id}
                            // โหมดเลือก: ทั้งแถวเป็น checkbox (คลิกตรงไหนก็ได้ ใช้คีย์บอร์ดได้)
                            {...(selecting && {
                                role: 'checkbox',
                                'aria-checked': isSelected,
                                tabIndex: 0,
                                onClick: (e: MouseEvent) => onRowClick(e, chapter.id),
                                onKeyDown: (e: KeyboardEvent) => onRowKeyDown(e, chapter.id),
                            })}
                            className={`group flex items-center gap-3 border-b border-slate-200/80 px-3 py-3 sm:px-5 sm:py-4 transition last:border-0 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 ${selecting
                                ? `cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${isSelected ? 'bg-indigo-50 dark:bg-indigo-400/10' : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'}`
                                : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
                                }`}
                        >
                            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                                {selecting && (
                                    <span
                                        aria-hidden
                                        className={`grid size-5 shrink-0 place-items-center rounded-md border-2 transition ${isSelected
                                            ? 'border-indigo-600 bg-indigo-600 text-white'
                                            : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                                            }`}
                                    >
                                        {isSelected && (
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="m5 12 5 5 9-10" />
                                            </svg>
                                        )}
                                    </span>
                                )}

                                <span className="grid size-10 shrink-0 sm:size-11 place-items-center rounded-xl bg-slate-100 text-sm font-black text-slate-600 transition group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-white/5 dark:text-slate-300 dark:group-hover:bg-indigo-400/10 dark:group-hover:text-indigo-300">
                                    {chapter.chapter_number}
                                </span>

                                <div className="min-w-0">
                                    <p className="truncate font-bold text-slate-900 dark:text-slate-100">
                                        {chapter.title}
                                    </p>

                                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                        {volumes.length > 0 && (
                                            <span
                                                title={volume?.title}
                                                className={`max-w-40 truncate rounded-full px-2 py-0.5 text-xs font-bold ${volume
                                                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300'
                                                    : 'bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400'
                                                    }`}
                                            >
                                                {volume ? `บท ${volume.volume_number}` : 'ไม่มีบท'}
                                            </span>
                                        )}
                                        <StatusBadge status={chapter.publication_status} />
                                    </div>
                                </div>
                            </div>

                            {/* ซ่อนปุ่มแก้ไข/ลบในโหมดเลือก กันกดพลาด */}
                            {!selecting && (
                                <div className="flex shrink-0 items-center gap-1">
                                    <Link
                                        href={`/author/novels/${novelId}/chapters/${chapter.id}/edit`}
                                        className="rounded-lg px-3 py-2 text-sm font-bold text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-400/10"
                                    >
                                        แก้ไข
                                    </Link>

                                    <DeleteButton
                                        compact
                                        action={deleteChapter.bind(
                                            null,
                                            novelId,
                                            chapter.id
                                        )}
                                        message={`ลบตอนที่ ${chapter.chapter_number} “${chapter.title}” อย่างถาวรหรือไม่?`}
                                    />
                                </div>
                            )}
                        </div>
                    )
                })}

                {chapters.length === 0 && (
                    <div className="px-6 py-14 text-center">
                        <p className="font-bold text-slate-700 dark:text-slate-200">
                            ยังไม่มีตอน
                        </p>

                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            เริ่มเขียนตอนแรกของนิยายเรื่องนี้ได้เลย
                        </p>

                        <Link
                            href={`/author/novels/${novelId}/chapters/new`}
                            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:-translate-y-0.5 hover:bg-indigo-500"
                        >
                            <span className="text-lg leading-none">＋</span>
                            เพิ่มตอนแรก
                        </Link>
                    </div>
                )}

                {chapters.length > 0 && filteredAndSorted.length === 0 && (
                    <div className="px-6 py-14 text-center">
                        <div className="mx-auto grid size-12 place-items-center rounded-full bg-slate-100 text-slate-400 dark:bg-white/5">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <circle cx="11" cy="11" r="8" />
                                <path d="m21 21-4.3-4.3" />
                            </svg>
                        </div>

                        <p className="mt-4 font-bold text-slate-700 dark:text-slate-200">
                            ไม่พบตอนที่ค้นหา
                        </p>

                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            ลองค้นหาด้วยเลขตอนหรือคำอื่น หรือเปลี่ยนตัวกรองบท
                        </p>
                    </div>
                )}
            </div>

            {/* แถบเครื่องมือลอยด้านล่าง (sticky) */}
            {selecting && (
                <div className="sticky bottom-0 z-20 mt-3 rounded-2xl border border-slate-200/80 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-xl shadow-slate-900/10 backdrop-blur sm:p-4 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-black/40">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                            เลือกแล้ว {selected.size} ตอน
                        </span>
                        <button
                            type="button"
                            onClick={toggleAllVisible}
                            disabled={visibleIds.length === 0}
                            className="rounded-lg px-2.5 py-1.5 font-bold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-40 dark:text-indigo-300 dark:hover:bg-indigo-400/10"
                        >
                            {allVisibleSelected
                                ? `ยกเลิกที่แสดง (${visibleIds.length})`
                                : `เลือกทั้งหมดที่แสดง (${visibleIds.length})`}
                        </button>
                        {selected.size > 0 && (
                            <button
                                type="button"
                                onClick={clearSelection}
                                className="rounded-lg px-2.5 py-1.5 font-bold text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
                            >
                                ล้าง
                            </button>
                        )}
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:items-center">
                        <select
                            value={targetVolumeId}
                            onChange={(e) => setTargetVolumeId(e.target.value)}
                            aria-label="บทปลายทาง"
                            className="col-span-2 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none sm:flex-1 sm:text-sm dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                        >
                            {volumes.map((v) => (
                                <option key={v.id} value={v.id}>
                                    บทที่ {v.volume_number}: {v.title}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() => runAssign(targetVolumeId)}
                            disabled={pending || selected.size === 0 || !targetVolumeId}
                            className="whitespace-nowrap rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                        >
                            {pending ? 'กำลังบันทึก...' : 'ใส่เข้าบท'}
                        </button>
                        <button
                            type="button"
                            onClick={() => runAssign(null)}
                            disabled={pending || selected.size === 0}
                            className="whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                            เอาออกจากบท
                        </button>
                    </div>

                    {message && (
                        <p
                            role={message.type === 'error' ? 'alert' : 'status'}
                            className={`mt-2 text-sm font-medium ${message.type === 'error'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                        >
                            {message.text}
                        </p>
                    )}
                </div>
            )}
        </div>
    )
}