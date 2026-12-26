import React, { useMemo, useState } from 'react';
import { Camera, Plus, Search, Trash2 } from 'lucide-react';
import type {
  KaizenGoalCategory,
  KaizenSheetItem,
  KaizenStatus,
  KcaLineRecord,
} from '../../types/kca';
import {
  KAIZEN_GOAL_LABELS,
  computeKaizenItemsSummary,
  roundTo,
} from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface KaizenPlanSummarySheetProps {
  record: KcaLineRecord;
  onUpdateItems: (next: KaizenSheetItem[]) => void;
  onOpenPhoto: (itemId: string) => void;
}

const PROGRESS_CYCLE: (0 | 25 | 50 | 75 | 100)[] = [0, 25, 50, 75, 100];

const STATUS_LABEL: Record<KaizenStatus, string> = {
  planned: 'Belum Mulai',
  in_progress: 'Proses',
  done: 'Selesai',
};

const GOAL_KEYS = Object.keys(KAIZEN_GOAL_LABELS) as KaizenGoalCategory[];

function ProgressCircle({
  value,
  onClick,
}: {
  value: 0 | 25 | 50 | 75 | 100;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Progress ${value}% (klik untuk ubah)`}
      aria-label={`Ubah progress (${value}%)`}
      className="mx-auto flex items-center justify-center rounded-full p-0.5 hover:bg-slate-100"
    >
      <svg width="24" height="24" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
        <line x1="12" y1="2" x2="12" y2="22" stroke="#94a3b8" strokeWidth="0.7" />
        <line x1="2" y1="12" x2="22" y2="12" stroke="#94a3b8" strokeWidth="0.7" />
        {value === 25 ? (
          <path d="M12,12 L12,2 A10,10 0 0,1 22,12 Z" fill="#0ea5e9" />
        ) : value === 50 ? (
          <path d="M12,12 L12,2 A10,10 0 0,1 12,22 Z" fill="#0ea5e9" />
        ) : value === 75 ? (
          <path d="M12,12 L12,2 A10,10 0 1,1 2,12 Z" fill="#0ea5e9" />
        ) : value === 100 ? (
          <circle cx="12" cy="12" r="9" fill="#10b981" />
        ) : null}
      </svg>
    </button>
  );
}

export function KaizenPlanSummarySheet({
  record,
  onUpdateItems,
  onOpenPhoto,
}: KaizenPlanSummarySheetProps) {
  const items = record.data.kaizenItems ?? [];
  const summary = computeKaizenItemsSummary(items);

  const [query, setQuery] = useState('');
  const [goalFilter, setGoalFilter] = useState<KaizenGoalCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<KaizenStatus | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (goalFilter !== 'all' && item.goal !== goalFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.process.toLowerCase().includes(q) ||
        item.beforeDesc.toLowerCase().includes(q) ||
        item.afterDesc.toLowerCase().includes(q) ||
        item.pic.toLowerCase().includes(q)
      );
    });
  }, [items, query, goalFilter, statusFilter]);

  const handleAdd = () => {
    const nextNum = items.length + 1;
    const code = `KZ-${String(nextNum).padStart(2, '0')}`;
    const newItem: KaizenSheetItem = {
      id: `kzi-${Date.now().toString(36)}`,
      code,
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
    value: string | number
  ) => {
    onUpdateItems(
      items.map((item) => {
        if (item.id !== id) return item;
        const next: KaizenSheetItem = { ...item, [field]: value } as KaizenSheetItem;
        if (field === 'status') {
          if (value === 'done') next.progress = 100;
          else if (value === 'planned') next.progress = 0;
          else if (next.progress === 0 || next.progress === 100) next.progress = 50;
        } else if (field === 'progress') {
          if (value === 100) next.status = 'done';
          else if (value === 0) next.status = 'planned';
          else next.status = 'in_progress';
        }
        return next;
      })
    );
  };

  const handleDelete = (id: string) => {
    onUpdateItems(items.filter((item) => item.id !== id));
  };

  const handleExportCsv = () => {
    downloadCsv(
      `Kaizen_Plan_Sheet_${record.lineName.replace(/\s+/g, '_')}.csv`,
      [
        'Kode',
        'Judul',
        'Proses',
        'Tujuan',
        'Kondisi Sebelum',
        'Perubahan Sesudah',
        'Before Value',
        'After Value',
        'Satuan',
        'Delta',
        'PIC',
        'Target Date',
        'Status',
        'Progress %',
      ],
      items.map((it) => [
        it.code,
        it.title,
        it.process,
        KAIZEN_GOAL_LABELS[it.goal],
        it.beforeDesc,
        it.afterDesc,
        it.beforeValue,
        it.afterValue,
        it.unit,
        roundTo(it.beforeValue - it.afterValue, 2),
        it.pic,
        it.targetDate,
        STATUS_LABEL[it.status],
        it.progress,
      ])
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="LANGKAH 10 · KAIZEN PLAN SHEET"
        title="Kaizen Plan Sheet (Rekap Sebelum & Sesudah)"
        subtitle="Daftar keseluruhan item kaizen yang direncanakan setelah analisa Snapshot: kondisi awal, perubahan yang dilakukan, target dampak, PIC, dan progres."
        lineName={record.lineName}
        dateLabel={record.monthLabel}
        onExportCsv={handleExportCsv}
        actions={
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Kaizen
          </button>
        }
      />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Total Kaizen</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {summary.total}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {summary.withPhotosCount} sudah ada foto
          </div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
          <div className="text-[11px] font-medium text-emerald-800">Selesai</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-900">
            {summary.doneCount}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700 tabular-nums">
            Avg {summary.avgProgressPct}%
          </div>
        </div>
        <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3.5">
          <div className="text-[11px] font-medium text-sky-800">Proses</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-900">
            {summary.inProgressCount}
          </div>
          <div className="mt-0.5 text-[11px] text-sky-700">Sedang berjalan</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Belum Mulai</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-700">
            {summary.plannedCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Direncanakan</div>
        </div>
        <div className="rounded-lg border border-sky-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Est. Reduksi BCT</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-sky-700">
            -{summary.totalBctReductionSec.toFixed(2)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono">sec/pcs</div>
        </div>
        <div className="rounded-lg border border-orange-200 bg-white p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Est. Reduksi Loss/Dandori</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-orange-700">
            -{summary.totalEventReductionSec.toFixed(1)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono">sec/event</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-3 no-print">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode, proses, uraian sebelum/sesudah, PIC..."
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={goalFilter}
          onChange={(e) => setGoalFilter(e.target.value as KaizenGoalCategory | 'all')}
          aria-label="Filter tujuan kaizen"
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none"
        >
          <option value="all">Semua Tujuan</option>
          {GOAL_KEYS.map((k) => (
            <option key={k} value={k}>
              {KAIZEN_GOAL_LABELS[k]}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as KaizenStatus | 'all')}
          aria-label="Filter status kaizen"
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none"
        >
          <option value="all">Semua Status</option>
          <option value="planned">Belum Mulai</option>
          <option value="in_progress">Proses</option>
          <option value="done">Selesai</option>
        </select>
      </div>

      {/* Master Registry Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[980px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                <th className="border-r border-slate-200 px-2 py-2.5 w-[210px] text-left">
                  Kode, Judul &amp; Proses
                </th>
                <th className="border-r border-slate-200 px-2 py-2.5 w-[150px] text-left">
                  Tujuan &amp; PIC
                </th>
                <th className="border-r border-slate-200 px-2 py-2.5 min-w-[180px] text-left bg-rose-50/60">
                  Kondisi Sebelum
                </th>
                <th className="border-r border-slate-200 px-2 py-2.5 min-w-[180px] text-left bg-emerald-50/60">
                  Rencana / Perubahan Sesudah
                </th>
                <th className="border-r border-slate-200 px-2 py-2.5 w-[156px] text-left">
                  Before → After (Delta)
                </th>
                <th className="border-r border-slate-200 px-2 py-2.5 w-[112px] text-center">
                  Status / Prog.
                </th>
                <th className="px-2 py-2.5 w-[88px] text-center no-print">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    {items.length === 0
                      ? 'Belum ada rencana kaizen. Klik "+ Tambah Kaizen" untuk mulai mencatat.'
                      : 'Tidak ada item kaizen yang cocok dengan filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const delta = roundTo(
                    (Number(item.beforeValue) || 0) - (Number(item.afterValue) || 0),
                    2
                  );
                  const hasPhoto = Boolean(item.beforePhoto || item.afterPhoto);
                  return (
                    <tr key={item.id} className="align-top hover:bg-slate-50/70">
                      <td className="border-r border-slate-200 p-1.5 space-y-1">
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={item.code}
                            onChange={(e) => handleChange(item.id, 'code', e.target.value)}
                            className="kca-input-cell w-16 shrink-0 rounded px-1.5 py-1 text-left font-mono font-bold text-[11px]"
                          />
                          <input
                            type="text"
                            value={item.process}
                            onChange={(e) => handleChange(item.id, 'process', e.target.value)}
                            placeholder="Area / POS..."
                            className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] text-slate-600 focus:border-sky-600 focus:bg-white focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => handleChange(item.id, 'title', e.target.value)}
                          placeholder="Judul kaizen..."
                          className="kca-input-cell w-full rounded px-1.5 py-1 text-left text-xs font-medium"
                        />
                      </td>

                      <td className="border-r border-slate-200 p-1.5 space-y-1">
                        <select
                          value={item.goal}
                          onChange={(e) =>
                            handleChange(item.id, 'goal', e.target.value as KaizenGoalCategory)
                          }
                          className="w-full rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-800 focus:border-sky-600 focus:outline-none"
                        >
                          {GOAL_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {KAIZEN_GOAL_LABELS[k]}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={item.pic}
                          onChange={(e) => handleChange(item.id, 'pic', e.target.value)}
                          placeholder="PIC..."
                          className="w-full rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] text-slate-700 focus:border-sky-600 focus:outline-none"
                        />
                        <input
                          type="date"
                          value={item.targetDate}
                          onChange={(e) => handleChange(item.id, 'targetDate', e.target.value)}
                          className="w-full rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono text-[10px] text-slate-600 focus:border-sky-600 focus:bg-white focus:outline-none"
                        />
                      </td>

                      <td className="border-r border-slate-200 p-1.5 bg-rose-50/20">
                        <textarea
                          rows={3}
                          value={item.beforeDesc}
                          onChange={(e) => handleChange(item.id, 'beforeDesc', e.target.value)}
                          placeholder="Kondisi sebelum kaizen..."
                          className="w-full resize-none rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] leading-snug text-slate-800 focus:border-sky-600 focus:outline-none"
                        />
                      </td>

                      <td className="border-r border-slate-200 p-1.5 bg-emerald-50/20">
                        <textarea
                          rows={3}
                          value={item.afterDesc}
                          onChange={(e) => handleChange(item.id, 'afterDesc', e.target.value)}
                          placeholder="Perubahan setelah kaizen..."
                          className="w-full resize-none rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] leading-snug text-slate-800 focus:border-sky-600 focus:outline-none"
                        />
                      </td>

                      <td className="border-r border-slate-200 p-1.5 space-y-1">
                        <div className="grid grid-cols-2 gap-1">
                          <label className="block">
                            <span className="text-[9px] text-slate-500">Before</span>
                            <input
                              type="number"
                              step="0.01"
                              value={item.beforeValue}
                              onChange={(e) =>
                                handleChange(item.id, 'beforeValue', Number(e.target.value) || 0)
                              }
                              className="kca-input-cell w-full rounded px-1 py-0.5 text-right text-[11px]"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[9px] text-slate-500">After</span>
                            <input
                              type="number"
                              step="0.01"
                              value={item.afterValue}
                              onChange={(e) =>
                                handleChange(item.id, 'afterValue', Number(e.target.value) || 0)
                              }
                              className="kca-input-cell w-full rounded px-1 py-0.5 text-right text-[11px]"
                            />
                          </label>
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <select
                            value={item.unit}
                            onChange={(e) => handleChange(item.id, 'unit', e.target.value)}
                            className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-mono text-slate-700 focus:border-sky-600 focus:outline-none"
                          >
                            <option value="sec/pcs">sec/pcs</option>
                            <option value="sec/event">sec/event</option>
                            <option value="pcs/shift">pcs/shift</option>
                            <option value="MP">MP</option>
                          </select>
                          <span
                            className={`font-mono text-[11px] font-bold tabular-nums whitespace-nowrap ${
                              delta > 0
                                ? 'text-emerald-700'
                                : delta < 0
                                ? 'text-rose-600'
                                : 'text-slate-400'
                            }`}
                          >
                            {delta > 0 ? `-${delta}` : delta < 0 ? `+${Math.abs(delta)}` : '0'}
                          </span>
                        </div>
                      </td>

                      <td className="border-r border-slate-200 p-1.5 space-y-1.5 text-center">
                        <select
                          value={item.status}
                          onChange={(e) =>
                            handleChange(item.id, 'status', e.target.value as KaizenStatus)
                          }
                          className="w-full rounded border border-slate-200 bg-white px-1 py-1 text-[11px] font-medium text-slate-800 focus:border-sky-600 focus:outline-none"
                        >
                          <option value="planned">Belum Mulai</option>
                          <option value="in_progress">Proses</option>
                          <option value="done">Selesai</option>
                        </select>
                        <ProgressCircle
                          value={item.progress}
                          onClick={() => {
                            const nextIdx =
                              (PROGRESS_CYCLE.indexOf(item.progress) + 1) % PROGRESS_CYCLE.length;
                            handleChange(item.id, 'progress', PROGRESS_CYCLE[nextIdx]);
                          }}
                        />
                      </td>

                      <td className="p-1.5 text-center no-print space-y-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenPhoto(item.id)}
                          className={`w-full inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            hasPhoto
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Camera className="h-3 w-3" />
                          Foto →
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          aria-label={`Hapus ${item.code}`}
                          className="w-full inline-flex items-center justify-center gap-1 rounded px-2 py-1 text-[10px] text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" /> Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Breakdown by Goal */}
      {items.length > 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-bold text-slate-800 mb-2.5">
            Distribusi Kaizen Berdasarkan Tujuan
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {GOAL_KEYS.map((k) => (
              <div
                key={k}
                className="rounded border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-center"
              >
                <div className="text-[10px] font-medium text-slate-600 truncate">
                  {KAIZEN_GOAL_LABELS[k]}
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900">
                  {summary.byGoal[k] || 0}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
