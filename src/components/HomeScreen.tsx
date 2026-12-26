import React from 'react';
import {
  ArrowRight,
  Cloud,
  CloudOff,
  Factory,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { KcaLineRecord } from '../types/kca';

interface HomeScreenProps {
  lines: KcaLineRecord[];
  user: User | null;
  cloudSyncing: boolean;
  onOpenLine: (lineId: string) => void;
  onNewLine: () => void;
  onImportJson: () => void;
  onLoadSampleLine: () => void;
  onDeleteLine: (record: KcaLineRecord) => void;
  onSignIn: () => void;
  onRefreshCloud: () => void;
}

export function HomeScreen({
  lines,
  user,
  cloudSyncing,
  onOpenLine,
  onNewLine,
  onImportJson,
  onLoadSampleLine,
  onDeleteLine,
  onSignIn,
  onRefreshCloud,
}: HomeScreenProps) {
  return (
    <div className="mx-auto max-w-4xl py-6 sm:py-10 space-y-6">
      {/* Clean KCAauto header */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs"
              aria-hidden="true"
            >
              <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none">
                <rect x="5" y="20" width="5" height="10" rx="1" fill="#38bdf8" />
                <rect x="13" y="14" width="5" height="16" rx="1" fill="#f8fafc" />
                <rect x="21" y="9" width="5" height="21" rx="1" fill="#10b981" />
                <path
                  d="M6 15L15 9L24 6M24 6H19M24 6V11"
                  stroke="#facc15"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                KCA<span className="text-sky-600">auto</span>
              </h1>
              <p className="text-sm text-slate-600 max-w-xl leading-relaxed">
                Pilih line manufaktur untuk melanjutkan pengisian lembar 00–13, atau mulai line baru dari nol.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNewLine}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Buat Line Baru
            </button>
            <button
              type="button"
              onClick={onImportJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
          </div>
        </div>

        {/* Concise Cloud vs Local sync status */}
        <div
          className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
            user
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
              : 'border-amber-200 bg-amber-50/70 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {user ? (
              <Cloud className="h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <CloudOff className="h-4 w-4 shrink-0 text-amber-700" />
            )}
            <span className="leading-snug">
              {user ? (
                <>
                  <strong>Tersinkron Cloud</strong> ({user.email || user.displayName || 'Google'}). Perubahan otomatis disimpan agar sama di Laptop &amp; HP.
                </>
              ) : (
                <>
                  <strong>Mode Lokal.</strong> Data hanya di browser perangkat ini — masuk Google agar sama di Laptop &amp; HP.
                </>
              )}
            </span>
          </div>
          {user ? (
            <button
              type="button"
              onClick={onRefreshCloud}
              disabled={cloudSyncing}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <RefreshCw className={`h-3 w-3 ${cloudSyncing ? 'animate-spin' : ''}`} />
              {cloudSyncing ? 'Menyegarkan...' : 'Segarkan Cloud'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Masuk Google (Cloud)
            </button>
          )}
        </div>
      </section>

      {/* Saved manufacturing lines list */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Daftar Line Tersimpan</h2>
            <p className="text-[11px] text-slate-500">
              {lines.length === 0
                ? 'Belum ada line aktif.'
                : `${lines.length} line siap dibuka.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSampleLine}
            className="text-[11px] font-medium text-sky-700 hover:text-sky-900 hover:underline"
          >
            + Muat Contoh PDF (Tube Assy 3)
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Factory className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">Ruang kerja masih kosong</p>
            <p className="text-xs text-slate-500">
              Klik <strong>Buat Line Baru</strong> di atas untuk memulai, atau muat contoh referensi PDF.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {lines.map((line) => (
              <li
                key={line.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {line.lineName}
                    </span>
                    {line.ownerId === 'demo' && user ? (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Lokal
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 truncate">
                    {line.productFamily || 'Manufaktur Umum'}
                    {line.monthLabel ? ` · ${line.monthLabel}` : ''}
                    {line.picName ? ` · PIC: ${line.picName}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDeleteLine(line)}
                    aria-label={`Hapus ${line.lineName}`}
                    className="rounded-md border border-slate-200 bg-white p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLine(line.id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                  >
                    Buka Line
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
