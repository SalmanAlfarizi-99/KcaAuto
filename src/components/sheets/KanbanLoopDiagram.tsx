import React, { useRef, useState } from 'react';
import { ImagePlus, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import type { KanbanDiagramConfig } from '../../types/kca';
import { compressImageToDataUrl, estimateDataUrlKb } from '../../utils/imageCompress';

export const DEFAULT_KANBAN_DIAGRAM: KanbanDiagramConfig = {
  mode: 'standard',
  title: 'Diagram Loop Kanban (Faktor 1–8)',
  lotLabel: 'Lot Formation',
  withdrawalLabel: 'Withdrawal',
  processLabel: 'Process Lead Time & Stagnation',
  lineBoxLabel: '',
  showLotFormation: true,
  factorNotes: {
    '1': 'Freq 1x Pickup',
    '2': 'Fluctuation',
    '3': 'Part Supply',
    '4': 'WIP / Proses Produksi',
    '5': 'Lot Formation',
    '6': 'Diff Work Time',
    '7': 'Safety',
    '8': 'Prod. Progress',
  },
};

export function resolveKanbanDiagram(config?: KanbanDiagramConfig): KanbanDiagramConfig {
  if (!config) return { ...DEFAULT_KANBAN_DIAGRAM, factorNotes: { ...DEFAULT_KANBAN_DIAGRAM.factorNotes } };
  return {
    ...DEFAULT_KANBAN_DIAGRAM,
    ...config,
    factorNotes: {
      ...DEFAULT_KANBAN_DIAGRAM.factorNotes,
      ...(config.factorNotes ?? {}),
    },
  };
}

interface KanbanLoopDiagramProps {
  config?: KanbanDiagramConfig;
  onSave: (next: KanbanDiagramConfig) => void;
}

export function KanbanLoopDiagram({ config, onSave }: KanbanLoopDiagramProps) {
  const diagram = resolveKanbanDiagram(config);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<KanbanDiagramConfig>(diagram);
  const [uploadError, setUploadError] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const openEditor = () => {
    setDraft(resolveKanbanDiagram(config));
    setUploadError('');
    setOpen(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 800, 0.68);
      setDraft((prev) => ({
        ...prev,
        mode: 'custom_image',
        customImageUrl: dataUrl,
      }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal memuat gambar diagram.');
    } finally {
      setUploading(false);
    }
  };

  const handleReset = () => {
    setDraft({
      ...DEFAULT_KANBAN_DIAGRAM,
      factorNotes: { ...DEFAULT_KANBAN_DIAGRAM.factorNotes },
    });
    setUploadError('');
  };

  const handleSave = () => {
    onSave(draft);
    setOpen(false);
  };

  const customKb = estimateDataUrlKb(draft.customImageUrl);

  return (
    <>
      <div className="xl:col-span-6 rounded-lg border border-slate-200 bg-white p-4 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-xs font-semibold text-slate-700 truncate">{diagram.title}</div>
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 no-print"
          >
            <Pencil className="h-3 w-3" />
            Edit Diagram
          </button>
        </div>

        {diagram.mode === 'custom_image' && diagram.customImageUrl ? (
          <div className="flex-1 flex flex-col items-center justify-center">
            <img
              src={diagram.customImageUrl}
              alt={diagram.title}
              className="max-h-[170px] w-auto rounded border border-slate-200 object-contain bg-slate-50"
            />
            {diagram.customCaption ? (
              <p className="mt-1.5 text-[11px] text-slate-500 text-center">{diagram.customCaption}</p>
            ) : null}
          </div>
        ) : (
          <svg
            viewBox="0 0 560 155"
            className="w-full h-auto"
            role="img"
            aria-label={diagram.title}
          >
            <defs>
              <marker
                id="arrowK"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
              </marker>
            </defs>

            {/* Optional Lot Formation Arc */}
            {diagram.showLotFormation ? (
              <>
                <path
                  d="M 80 76 Q 210 5 350 76"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1.5"
                  strokeDasharray="5 3"
                  markerEnd="url(#arrowK)"
                />
                <rect x="120" y="16" width="102" height="19" rx="2" fill="#ffffff" stroke="#94a3b8" />
                <text x="171" y="29" textAnchor="middle" fontSize="9.2" fill="#0f172a" fontWeight="600">
                  {diagram.lotLabel.slice(0, 18)}
                </text>
                <circle cx="242" cy="46" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
                  <title>5: {diagram.factorNotes['5']}</title>
                </circle>
                <text x="242" y="50" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
                  5
                </text>
              </>
            ) : null}

            {/* Production Line Box (4) */}
            <rect x="130" y="76" width="210" height="50" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.6" />
            <circle cx={diagram.lineBoxLabel ? 168 : 235} cy="101" r="13" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
              <title>4: {diagram.factorNotes['4']}</title>
            </circle>
            <text
              x={diagram.lineBoxLabel ? 168 : 235}
              y="105"
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#0f172a"
            >
              4
            </text>
            {diagram.lineBoxLabel ? (
              <text x="258" y="105" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
                {diagram.lineBoxLabel.slice(0, 22)}
              </text>
            ) : null}

            {/* Factor (8) Prod Progress */}
            <rect x="65" y="65" width="24" height="12" fill="#e2e8f0" stroke="#0f172a" transform="rotate(-18 65 65)" />
            <circle cx="88" cy="48" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
              <title>8: {diagram.factorNotes['8']}</title>
            </circle>
            <text x="88" y="52" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              8
            </text>

            {/* Factor (3) Part Supply */}
            <rect x="92" y="102" width="20" height="24" fill="#fef9c3" stroke="#0f172a" />
            <circle cx="102" cy="140" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
              <title>3: {diagram.factorNotes['3']}</title>
            </circle>
            <text x="102" y="144" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              3
            </text>

            {/* Factor (7) & (6) */}
            <circle cx="358" cy="90" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
              <title>7: {diagram.factorNotes['7']}</title>
            </circle>
            <text x="358" y="94" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              7
            </text>
            <circle cx="358" cy="128" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
              <title>6: {diagram.factorNotes['6']}</title>
            </circle>
            <text x="358" y="132" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              6
            </text>

            {/* Withdrawal loop (1) & (2) */}
            <path
              d="M 380 86 Q 515 70 535 104 Q 515 138 380 124"
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.5"
              markerEnd="url(#arrowK)"
            />
            <circle cx="430" cy="90" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
              <title>2: {diagram.factorNotes['2']}</title>
            </circle>
            <text x="430" y="94" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              2
            </text>
            <circle cx="430" cy="118" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2">
              <title>1: {diagram.factorNotes['1']}</title>
            </circle>
            <text x="430" y="122" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              1
            </text>

            <text x="456" y="108" fontSize="8.5" fill="#475569">
              {diagram.withdrawalLabel.slice(0, 16)}
            </text>
            <text x="135" y="146" fontSize="8.5" fill="#475569">
              {diagram.processLabel.slice(0, 38)}
            </text>
          </svg>
        )}
      </div>

      {/* Modal Editor */}
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Diagram Loop Kanban"
        >
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 shrink-0">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Edit Diagram Loop Kanban</h2>
                <p className="text-[11px] text-slate-500">
                  Sesuaikan label diagram standar faktor 1–8 atau unggah diagram khusus line ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup editor diagram"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs kca-scroll">
              {/* Mode selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, mode: 'standard' }))}
                  className={`rounded-md border px-3 py-2 text-left font-semibold transition-colors ${
                    draft.mode === 'standard'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Diagram Standar (SVG Faktor 1–8)
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, mode: 'custom_image' }))}
                  className={`rounded-md border px-3 py-2 text-left font-semibold transition-colors ${
                    draft.mode === 'custom_image'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Unggah Gambar / Scan Sendiri
                </button>
              </div>

              <label className="block">
                <span className="font-semibold text-slate-700">Judul Diagram</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                />
              </label>

              {draft.mode === 'standard' ? (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="font-medium text-slate-700">Label Kotak Proses (Faktor 4)</span>
                      <input
                        type="text"
                        value={draft.lineBoxLabel ?? ''}
                        placeholder="Opsional, mis: ASSY LINE 3"
                        onChange={(e) => setDraft((p) => ({ ...p, lineBoxLabel: e.target.value }))}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="font-medium text-slate-700">Label Loop Tarik (Withdrawal)</span>
                      <input
                        type="text"
                        value={draft.withdrawalLabel}
                        onChange={(e) => setDraft((p) => ({ ...p, withdrawalLabel: e.target.value }))}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="font-medium text-slate-700">Label Bawah (Lead Time & Stagnation)</span>
                      <input
                        type="text"
                        value={draft.processLabel}
                        onChange={(e) => setDraft((p) => ({ ...p, processLabel: e.target.value }))}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="font-medium text-slate-700">Label Busur Lot Formation (5)</span>
                      <input
                        type="text"
                        disabled={!draft.showLotFormation}
                        value={draft.lotLabel}
                        onChange={(e) => setDraft((p) => ({ ...p, lotLabel: e.target.value }))}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={draft.showLotFormation}
                      onChange={(e) => setDraft((p) => ({ ...p, showLotFormation: e.target.checked }))}
                      className="h-4 w-4 accent-slate-900"
                    />
                    <span className="font-medium text-slate-700">
                      Tampilkan busur Lot Formation (Faktor 5) — matikan jika aliran 1-piece flow
                    </span>
                  </label>

                  <div className="border-t border-slate-200 pt-3">
                    <div className="font-semibold text-slate-700 mb-2">
                      Keterangan Tooltip Faktor 1–8
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(['1', '2', '3', '4', '5', '6', '7', '8'] as const).map((k) => (
                        <label key={k} className="flex items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-400 bg-slate-50 font-mono text-[11px] font-bold text-slate-800">
                            {k}
                          </span>
                          <input
                            type="text"
                            value={draft.factorNotes[k] ?? ''}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                factorNotes: { ...p.factorNotes, [k]: e.target.value },
                              }))
                            }
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs focus:border-sky-600 focus:outline-none"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadImage}
                    className="hidden"
                  />
                  {draft.customImageUrl ? (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col items-center gap-2">
                      <img
                        src={draft.customImageUrl}
                        alt="Pratinjau diagram kustom"
                        className="max-h-52 w-auto rounded border border-slate-200 object-contain bg-white"
                      />
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span className="font-mono">Ukuran ~{customKb} KB</span>
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="font-medium text-sky-700 hover:underline"
                        >
                          Ganti Gambar
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, customImageUrl: undefined }))}
                          className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline"
                        >
                          <Trash2 className="h-3 w-3" /> Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                      className="w-full rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 py-8 px-4 flex flex-col items-center gap-2 text-slate-600 hover:border-slate-400 hover:bg-slate-100"
                    >
                      <ImagePlus className="h-6 w-6 text-slate-400" />
                      <span className="font-semibold">
                        {uploading ? 'Memproses gambar...' : 'Pilih gambar diagram loop kanban (JPG/PNG/WebP)'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Otomatis dikompres agar ringan tersimpan di penyimpanan lokal & cloud.
                      </span>
                    </button>
                  )}

                  {uploadError ? (
                    <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
                      {uploadError}
                    </div>
                  ) : null}

                  <label className="block">
                    <span className="font-medium text-slate-700">Keterangan / Catatan Diagram</span>
                    <input
                      type="text"
                      value={draft.customCaption ?? ''}
                      placeholder="Mis: Aliran Kanban Line Stamping 2 Shift"
                      onChange={(e) => setDraft((p) => ({ ...p, customCaption: e.target.value }))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Standar PDF
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Simpan Diagram
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
