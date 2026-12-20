"use client";

import { useActionState, useState } from "react";
import DeleteButton from "@/components/author/DeleteButton";
import {
  createVolume,
  deleteVolume,
  updateVolume,
  type VolumeFormState,
} from "@/app/author/volume-actions";
import { MAX_VOLUME_TITLE_LENGTH } from "@/lib/volume-validation";

export type Volume = {
  id: string;
  title: string;
  volume_number: number;
};

const initialState: VolumeFormState = { error: null };

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 sm:text-sm dark:border-white/10 dark:bg-slate-900 dark:text-slate-100";

export default function VolumeManager({
  novelId,
  volumes,
  chapterCounts,
}: {
  novelId: string;
  volumes: Volume[];
  chapterCounts: Record<string, number>;
}) {
  // เสนอเลขบทถัดไปให้อัตโนมัติ
  const nextNumber =
    volumes.length > 0
      ? Math.floor(Math.max(...volumes.map((v) => v.volume_number))) + 1
      : 1;

  return (
    <div className="w-full">

      <div className="mb-5">
        <p className="text-xs font-bold tracking-[0.18em] text-indigo-600 dark:text-indigo-400">
          VOLUMES
        </p>
        <h2 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
          บท (Arc)
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {volumes.length} บท · ตอนที่ยังไม่ได้อยู่ในบทใดจะแสดงตามปกติ
        </p>
      </div>

      <CreateVolumeForm novelId={novelId} nextNumber={nextNumber} />
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900/80">
        {volumes.map((volume) => (
          <VolumeRow
            key={volume.id}
            novelId={novelId}
            volume={volume}
            chapterCount={chapterCounts[volume.id] ?? 0}
          />
        ))}

        {volumes.length === 0 && (
          <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            ยังไม่มีบท · ถ้านิยายไม่ได้แบ่งบท ไม่ต้องสร้างก็ได้
          </p>
        )}
      </div>
    </div>
  );
}

function CreateVolumeForm({
  novelId,
  nextNumber,
}: {
  novelId: string;
  nextNumber: number;
}) {
  const [state, formAction, pending] = useActionState(
    createVolume.bind(null, novelId),
    initialState,
  );

  return (
    <form
      action={formAction}
      className="mt-3 mb-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-3 sm:p-4 dark:border-white/15 dark:bg-white/[0.03]"
    >
      <p className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">
        เพิ่มบทใหม่
      </p>
      <VolumeFields
        defaults={
          state.fields ?? { title: "", volume_number: String(nextNumber) }
        }
        submitLabel="＋ เพิ่มบท"
        pending={pending}
        error={state.error}
      />
    </form>
  );
}

function VolumeRow({
  novelId,
  volume,
  chapterCount,
}: {
  novelId: string;
  volume: Volume;
  chapterCount: number;
}) {
  const [editing, setEditing] = useState(false);

  // ห่อ action อีกชั้น เพื่อปิดโหมดแก้ไขเมื่อบันทึกสำเร็จ
  const [state, formAction, pending] = useActionState(
    async (prevState: VolumeFormState, formData: FormData) => {
      const result = await updateVolume(
        novelId,
        volume.id,
        prevState,
        formData,
      );
      if (!result.error) setEditing(false);
      return result;
    },
    initialState,
  );

  if (editing) {
    return (
      <form
        action={formAction}
        className="border-b border-slate-200/80 bg-indigo-50/40 px-3 py-3 last:border-0 sm:px-5 sm:py-4 dark:border-white/10 dark:bg-indigo-400/5"
      >
        <VolumeFields
          defaults={
            state.fields ?? {
              title: volume.title,
              volume_number: String(volume.volume_number),
            }
          }
          submitLabel="บันทึก"
          pending={pending}
          error={state.error}
          onCancel={() => setEditing(false)}
        />
      </form>
    );
  }

  return (
    <div className="group flex items-center gap-3 border-b border-slate-200/80 px-3 py-3 transition last:border-0 hover:bg-slate-50/70 sm:px-5 sm:py-4 dark:border-white/10 dark:hover:bg-white/[0.03]">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-sm font-black text-slate-600 sm:size-11 dark:bg-white/5 dark:text-slate-300">
        {volume.volume_number}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-slate-900 dark:text-slate-100">
          {volume.title}
        </p>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {chapterCount} ตอน
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-lg px-3 py-2 text-sm font-bold text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-400/10"
        >
          แก้ไข
        </button>
        <DeleteButton
          compact
          action={deleteVolume.bind(null, novelId, volume.id)}
          message={`ลบบท “${volume.title}” หรือไม่?\n\nตอนในบทนี้ (${chapterCount} ตอน) จะไม่ถูกลบ แต่จะกลายเป็นตอนที่ไม่มีบท`}
        />
      </div>
    </div>
  );
}

function VolumeFields({
  defaults,
  submitLabel,
  pending,
  error,
  onCancel,
}: {
  defaults: { title: string; volume_number: string };
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onCancel?: () => void;
}) {
  return (
    <>
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center">
        <input
          name="volume_number"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          required
          defaultValue={defaults.volume_number}
          aria-label="เลขบท"
          placeholder="เลขบท"
          className={inputClass}
        />
        <input
          name="title"
          required
          maxLength={MAX_VOLUME_TITLE_LENGTH}
          defaultValue={defaults.title}
          aria-label="ชื่อบท"
          placeholder="ชื่อบท เช่น ภาคโรงเรียนเวทมนตร์"
          className={inputClass}
        />
        <div className="col-span-2 flex gap-2 sm:col-span-1">
          <button
            type="submit"
            disabled={pending}
            className="flex-1 whitespace-nowrap rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-60 sm:flex-none"
          >
            {pending ? "กำลังบันทึก..." : submitLabel}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              ยกเลิก
            </button>
          )}
        </div>
      </div>
      {error && (
        <p
          role="alert"
          className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-400"
        >
          {error}
        </p>
      )}
    </>
  );
}
