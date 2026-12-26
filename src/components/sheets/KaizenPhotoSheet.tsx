import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Maximize2,
  Plus,
  Trash2,
  Upload,
  X,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import type {
  KaizenGoalCategory,
  KaizenSheetItem,
  KaizenStatus,
  KcaLineRecord,
} from '../../types/kca';
import { KAIZEN_GOAL_LABELS, roundTo } from '../../utils/kcaMath';
import { compressImageToDataUrl, estimateDataUrlKb } from '../../utils/imageCompress';
import { SheetHeader } from '../ui/SheetHeader';

interface KaizenPhotoSheetProps {
  record: KcaLineRecord;
  focusedItemId?: string | null;
  onClearFocus?: () => void;
  onUpdateItems: (next: KaizenSheetItem[]) => void;
}

const GOAL_KEYS = Object.keys(KAIZEN_GOAL_LABELS) as KaizenGoalCategory[];

function PhotoSlot({
  label,
  tone,
  photo,
  caption,
  onUpload,
  onRemove,
  onCaptionChange,
  onZoom,
}: {
  label: string;
  tone: 'before' | 'after';
  photo?: string;
  caption?: string;
  onUpload: (file: File) => void;
  onRemove: () => void;
  onCaptionChange: (val: string) => void;
  onZoom: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const headerClass =
    tone === 'before'
      ? 'bg-rose-50 text-rose-800 border-rose-200'
      : 'bg-emerald-50 text-emerald-800 border-emerald-200';
  const sizeKb = estimateDataUrlKb(photo);

  return (
    <div className="flex flex-col rounded-md border border-slate-200 bg-white overflow-hidden">
      <div className={`flex items-center justify-between border-b px-3 py-1.5 text-[11px] font-bold ${headerClass}`}>
        <span>{label}</span>
        {photo ? <span className="font-mono font-normal text-[10px] opacity-80">{sizeKb} KB</span> : null}
      </div>

      <div className="relative h-[220px] sm:h-[240px] w-full bg-slate-100 flex items-center justify-center overflow-hidden group">
        {photo ? (
          <>
            <img
              src={photo}
              alt={caption || label}
              className="h-full w-full object-cover cursor-zoom-in"
              onClick={onZoom}
            />
            <div className="absolute top-2 right-2 flex items-center gap-1 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity no-print">
              <button
                type="button"
                onClick={onZoom}
                aria-label="Perbesar foto"
                className="rounded bg-slate-900/80 p-1.5 text-white hover:bg-slate-900"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                aria-label="Ganti foto"
                className="rounded bg-slate-900/80 p-1.5 text-white hover:bg-slate-900"
              >
                <Upload className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onRemove}
                aria-label="Hapus foto"
                className="rounded bg-rose-600/90 p-1.5 text-white hover:bg-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1.5 px-4 py-6 text-center text-slate-500 hover:text-slate-800 transition-colors no-print"
          >
            <div className="rounded-full border border-dashed border-slate-300 bg-white p-3">
              <Camera className="h-5 w-5" />
            </div>
            <span className="text-xs font-semibold">Upload / Ambil Foto Line</span>
            <span className="text-[10px] text-slate-400">JPG / PNG / WebP · otomatis dikompres</span>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = '';
          }}
        />
      </div>

      <div className="border-t border-slate-200 p-1.5">
        <input
          type="text"
          value={caption ?? ''}
          onChange={(e) => onCaptionChange(e.target.value)}
          placeholder={tone === 'before' ? 'Keterangan foto sebelum...' : 'Keterangan foto sesudah...'}
          className="w-full rounded px-2 py-1 text-[11px] text-slate-700 focus:bg-yellow-50 focus:outline-none"
        />
      </div>
    </div>
  );
}

export function KaizenPhotoSheet({
  record,
  focusedItemId,
  onClearFocus,
  onUpdateItems,
}: KaizenPhotoSheetProps) {
  const items = record.data.kaizenItems ?? [];
  const [uploadError, setUploadError] = useState('');
  const [lightbox, setLightbox] = useState<{ src: string; title: string; caption?: string } | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!focusedItemId) return;
    const el = cardRefs.current[focusedItemId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedItemId, items.length]);

  const totalPhotoKb = useMemo(
    () =>
      items.reduce(
        (sum, it) => sum + estimateDataUrlKb(it.beforePhoto) + estimateDataUrlKb(it.afterPhoto),
        0
      ),
    [items]
  );

  const handleAdd = () => {
    const nextNum = items.length + 1;
    const newItem: KaizenSheetItem = {
      id: `kzi-${Date.now().toString(36)}`,
      code: `KZ-${String(nextNum).padStart(2, '0')}`,
      title: '',
      process: 'POS 1',
      goal: 'reduce_bct',
      beforeDesc: '',
      afterDesc: '',
      beforeValue: 0,
      afterValue: 0,
      unit: 'sec/pcs',
      impactSummary: '',
      pic: record.picName,
      targetDate: new Date().toISOString().slice(0, 10),
      status: 'planned',
      progress: 0,
    };
    onUpdateItems([...items, newItem]);
  };

  const handleChange = (
    id: string,
    field: keyof KaizenSheetItem,
    value: string | number | undefined
  ) => {
    onUpdateItems(
      items.map((item) => {
        if (item.id !== id) return item;
        const next: KaizenSheetItem = { ...item, [field]: value } as KaizenSheetItem;
        if (field === 'status') {
          if (value === 'done') next.progress = 100;
          else if (value === 'planned') next.progress = 0;
          else if (next.progress === 0 || next.progress === 100) next.progress = 50;
        }
        return next;
      })
    );
  };

  const handlePhotoUpload = async (
    id: string,
    slot: 'beforePhoto' | 'afterPhoto',
    file: File
  ) => {
    setUploadError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 640, 0.58);
      handleChange(id, slot, dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handleDelete = (id: string) => {
    onUpdateItems(items.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="LANGKAH 11 · KAIZEN SHEET (FOTO)"
        title="Kaizen Sheet — Dokumentasi Foto Before & After"
        subtitle="Foto asli di line sebelum dan sesudah perbaikan beserta tujuan (Reduce BCT, Kurangi Loss Time, Dandori, dll.) dan dampak terukur."
        lineName={record.lineName}
        dateLabel={record.monthLabel}
        showManualLegend={false}
        actions={
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Kaizen Baru
          </button>
        }
      />

      {/* Storage usage indicator & focus clear */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 no-print">
        <div className="flex items-center gap-3">
          <span>
            Total kartu: <strong className="font-mono text-slate-900">{items.length}</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Ukuran foto terkompres:{' '}
            <strong
              className={`font-mono ${
                totalPhotoKb > 700 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {totalPhotoKb} KB
            </strong>{' '}
            / 850 KB batas cloud dokumen
          </span>
        </div>
        {focusedItemId && onClearFocus ? (
          <button
            type="button"
            onClick={onClearFocus}
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
          >
            Tampilkan Normal
          </button>
        ) : null}
      </div>

      {totalPhotoKb > 700 ? (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 no-print">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Total ukuran foto mendekati batas 1 MB dokumen cloud Firestore. Hapus atau ganti foto lama sebelum menyimpan ke cloud agar sinkronisasi tetap lancar.
          </span>
        </div>
      ) : null}

      {uploadError ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 no-print">
          {uploadError}
        </div>
      ) : null}

      {/* Photo Cards */}
      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          <Camera className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Belum ada kartu dokumentasi Kaizen
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tambahkan item di Kaizen Plan Sheet (Langkah 10) atau klik tombol &ldquo;+ Kaizen Baru&rdquo; di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {items.map((item) => {
            const delta = roundTo((Number(item.beforeValue) || 0) - (Number(item.afterValue) || 0), 2);
            const pct =
              item.beforeValue > 0 ? roundTo((delta / item.beforeValue) * 100, 1) : 0;
            const isFocused = focusedItemId === item.id;

            return (
              <article
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                className={`rounded-lg border bg-white overflow-hidden transition-shadow ${
                  isFocused
                    ? 'border-sky-500 ring-2 ring-sky-200 shadow-md'
                    : 'border-slate-300'
                }`}
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                    <input
                      type="text"
                      value={item.code}
                      onChange={(e) => handleChange(item.id, 'code', e.target.value)}
                      className="w-20 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-bold text-slate-900 focus:border-sky-600 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => handleChange(item.id, 'title', e.target.value)}
                      placeholder="Judul perbaikan kaizen..."
                      className="min-w-[200px] flex-1 rounded border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-slate-900 hover:border-slate-200 focus:border-sky-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <select
                      value={item.goal}
                      onChange={(e) =>
                        handleChange(item.id, 'goal', e.target.value as KaizenGoalCategory)
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:border-sky-600 focus:outline-none"
                    >
                      {GOAL_KEYS.map((k) => (
                        <option key={k} value={k}>
                          {KAIZEN_GOAL_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={item.status}
                      onChange={(e) =>
                        handleChange(item.id, 'status', e.target.value as KaizenStatus)
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none"
                    >
                      <option value="planned">Belum Mulai</option>
                      <option value="in_progress">Proses</option>
                      <option value="done">Selesai</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Hapus ${item.code}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Body: Side-by-side Before / After Photos */}
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <PhotoSlot
                        label="SEBELUM (BEFORE)"
                        tone="before"
                        photo={item.beforePhoto}
                        caption={item.beforeCaption}
                        onUpload={(f) => handlePhotoUpload(item.id, 'beforePhoto', f)}
                        onRemove={() => handleChange(item.id, 'beforePhoto', undefined)}
                        onCaptionChange={(v) => handleChange(item.id, 'beforeCaption', v)}
                        onZoom={() =>
                          item.beforePhoto &&
                          setLightbox({
                            src: item.beforePhoto,
                            title: `${item.code} — SEBELUM`,
                            caption: item.beforeCaption || item.beforeDesc,
                          })
                        }
                      />
                      <textarea
                        rows={2}
                        value={item.beforeDesc}
                        onChange={(e) => handleChange(item.id, 'beforeDesc', e.target.value)}
                        placeholder="Jelaskan masalah / kondisi sebelum kaizen..."
                        className="w-full resize-none rounded border border-slate-200 bg-rose-50/20 px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-600 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="space-y-2">
                      <PhotoSlot
                        label="SESUDAH (AFTER)"
                        tone="after"
                        photo={item.afterPhoto}
                        caption={item.afterCaption}
                        onUpload={(f) => handlePhotoUpload(item.id, 'afterPhoto', f)}
                        onRemove={() => handleChange(item.id, 'afterPhoto', undefined)}
                        onCaptionChange={(v) => handleChange(item.id, 'afterCaption', v)}
                        onZoom={() =>
                          item.afterPhoto &&
                          setLightbox({
                            src: item.afterPhoto,
                            title: `${item.code} — SESUDAH`,
                            caption: item.afterCaption || item.afterDesc,
                          })
                        }
                      />
                      <textarea
                        rows={2}
                        value={item.afterDesc}
                        onChange={(e) => handleChange(item.id, 'afterDesc', e.target.value)}
                        placeholder="Jelaskan perubahan / perbaikan sesudah kaizen..."
                        className="w-full resize-none rounded border border-slate-200 bg-emerald-50/20 px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Impact & Metrics Footer Bar */}
                  <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50/80 p-3 lg:grid-cols-12 items-end">
                    <div className="lg:col-span-5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs">
                        <label className="w-24">
                          <span className="text-[10px] font-medium text-slate-500">Before</span>
                          <input
                            type="number"
                            step="0.01"
                            value={item.beforeValue}
                            onChange={(e) =>
                              handleChange(item.id, 'beforeValue', Number(e.target.value) || 0)
                            }
                            className="kca-input-cell mt-0.5 w-full rounded px-2 py-1 text-right text-xs"
                          />
                        </label>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400 mt-4 shrink-0" />
                        <label className="w-24">
                          <span className="text-[10px] font-medium text-slate-500">After</span>
                          <input
                            type="number"
                            step="0.01"
                            value={item.afterValue}
                            onChange={(e) =>
                              handleChange(item.id, 'afterValue', Number(e.target.value) || 0)
                            }
                            className="kca-input-cell mt-0.5 w-full rounded px-2 py-1 text-right text-xs"
                          />
                        </label>
                        <label className="w-24">
                          <span className="text-[10px] font-medium text-slate-500">Satuan</span>
                          <select
                            value={item.unit}
                            onChange={(e) => handleChange(item.id, 'unit', e.target.value)}
                            className="mt-0.5 w-full rounded border border-slate-200 bg-white px-1.5 py-1 text-xs font-mono text-slate-800"
                          >
                            <option value="sec/pcs">sec/pcs</option>
                            <option value="sec/event">sec/event</option>
                            <option value="pcs/shift">pcs/shift</option>
                            <option value="MP">MP</option>
                          </select>
                        </label>
                        <div className="mt-4 ml-1 font-mono text-xs font-bold tabular-nums whitespace-nowrap">
                          <span className={delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-rose-600' : 'text-slate-500'}>
                            {delta > 0 ? `-${delta}` : delta < 0 ? `+${Math.abs(delta)}` : '0'}
                          </span>
                          {item.beforeValue > 0 && delta !== 0 ? (
                            <span className="ml-1 text-[11px] font-normal text-slate-600">
                              ({pct > 0 ? `-${pct}` : `+${Math.abs(pct)}`}%)
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <label className="lg:col-span-4 block">
                      <span className="text-[10px] font-medium text-slate-500">
                        Dampak / Effect Nyata
                      </span>
                      <input
                        type="text"
                        value={item.impactSummary}
                        onChange={(e) => handleChange(item.id, 'impactSummary', e.target.value)}
                        placeholder="Contoh: BCT turun 8.5s, loss chokotei berkurang 39%..."
                        className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
                      />
                    </label>

                    <div className="lg:col-span-3 grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] font-medium text-slate-500">Area / Proses</span>
                        <input
                          type="text"
                          value={item.process}
                          onChange={(e) => handleChange(item.id, 'process', e.target.value)}
                          className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] font-medium text-slate-500">PIC</span>
                        <input
                          type="text"
                          value={item.pic}
                          onChange={(e) => handleChange(item.id, 'pic', e.target.value)}
                          className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightbox ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-4xl w-full rounded-lg bg-slate-900 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-white">
              <span className="text-sm font-bold">{lightbox.title}</span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Tutup pratinjau foto"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center justify-center bg-black p-2 max-h-[75vh] overflow-auto">
              <img
                src={lightbox.src}
                alt={lightbox.title}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            {lightbox.caption ? (
              <div className="border-t border-slate-800 px-4 py-2 text-xs text-slate-300">
                {lightbox.caption}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
