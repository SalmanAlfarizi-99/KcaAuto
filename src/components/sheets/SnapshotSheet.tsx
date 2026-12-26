import React, { useEffect, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  KcaLineRecord,
  SnapshotCategory,
  SnapshotCycle,
  SnapshotSheetData,
} from '../../types/kca';
import {
  computeCtConfirmation,
  computeSnapshotSummary,
  roundTo,
  suggestSnapshotCategory,
} from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface SnapshotSheetProps {
  record: KcaLineRecord;
  onUpdateSnapshot: (next: SnapshotSheetData) => void;
  onSyncLossesToAnalysis: (totals: {
    downtimeSec: number;
    incidentalSec: number;
    changeoverSec: number;
  }) => void;
}

const CATEGORY_COLOR: Record<SnapshotCategory, string> = {
  normal: '#0ea5e9',
  incidental: '#f97316',
  downtime: '#ec4899',
  changeover: '#10b981',
};

const CATEGORY_LABEL: Record<SnapshotCategory, string> = {
  normal: 'Normal',
  incidental: 'Incidental',
  downtime: 'Down Time',
  changeover: 'Dandori',
};

export function SnapshotSheet({
  record,
  onUpdateSnapshot,
  onSyncLossesToAnalysis,
}: SnapshotSheetProps) {
  const snap = record.data.snapshot;
  const ctBefore = computeCtConfirmation(record.data.ctBefore.positions);
  const bctBaseline = ctBefore.bctSec > 0 ? ctBefore.bctSec : snap.ctStandard > 0 ? snap.ctStandard : 0;
  const summary = computeSnapshotSummary(snap.cycles, bctBaseline);

  // Built-in Live Shop-Floor Stopwatch
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startTimeRef = useRef<number>(0);
  const [quickRemark, setQuickRemark] = useState('');
  const [syncNotice, setSyncNotice] = useState('');

  useEffect(() => {
    if (!running) return;
    startTimeRef.current = performance.now() - elapsedMs;
    const id = window.setInterval(() => {
      setElapsedMs(performance.now() - startTimeRef.current);
    }, 50);
    return () => window.clearInterval(id);
  }, [running]);

  const handleLap = () => {
    const sec = roundTo(elapsedMs / 1000, 2);
    if (sec <= 0) return;
    const category = suggestSnapshotCategory(quickRemark, sec, bctBaseline);
    const nextCycle: SnapshotCycle = {
      cycleNo: snap.cycles.length + 1,
      ct: sec,
      remarks: quickRemark.trim(),
      category,
    };
    onUpdateSnapshot({ ...snap, cycles: [...snap.cycles, nextCycle] });
    setQuickRemark('');
    setElapsedMs(0);
    startTimeRef.current = performance.now();
  };

  const handleAddManual = () => {
    onUpdateSnapshot({
      ...snap,
      cycles: [
        ...snap.cycles,
        { cycleNo: snap.cycles.length + 1, ct: roundTo(bctBaseline, 2), remarks: '', category: 'normal' },
      ],
    });
  };

  const handleCycleChange = (
    idx: number,
    field: keyof SnapshotCycle,
    value: string | number
  ) => {
    onUpdateSnapshot({
      ...snap,
      cycles: snap.cycles.map((c, i) => {
        if (i !== idx) return c;
        const updated = { ...c, [field]: value };
        if (field === 'remarks') {
          updated.category = suggestSnapshotCategory(String(value), updated.ct, bctBaseline);
        }
        return updated;
      }),
    });
  };

  const handleDeleteCycle = (idx: number) => {
    onUpdateSnapshot({
      ...snap,
      cycles: snap.cycles
        .filter((_, i) => i !== idx)
        .map((c, i) => ({ ...c, cycleNo: i + 1 })),
    });
  };

  const handleSync = () => {
    onSyncLossesToAnalysis({
      downtimeSec: summary.totalDowntimeSec,
      incidentalSec: summary.totalIncidentalSec,
      changeoverSec: summary.totalChangeoverSec,
    });
    setSyncNotice('Ringkasan loss tersinkron ke Sheet 8 (Analisa Detail).');
    window.setTimeout(() => setSyncNotice(''), 3500);
  };

  const handleExportCsv = () => {
    downloadCsv(
      `Snapshot_${record.lineName.replace(/\s+/g, '_')}.csv`,
      ['Cycle No', 'CT (sec)', 'Category', 'Remarks'],
      snap.cycles.map((c) => [c.cycleNo, c.ct, CATEGORY_LABEL[c.category], c.remarks])
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 13–14 · 7. SNAPSHOT"
        title={`Snapshot Observation & Grafik (${snap.posLabel})`}
        subtitle="Catat setiap cycle di lapangan menggunakan stopwatch atau input manual. Warna grafik otomatis mengelompokkan Normal, Incidental, Down Time, dan Dandori."
        lineName={record.lineName}
        dateLabel={`${snap.date} · ${snap.startTime}`}
        onExportCsv={handleExportCsv}
        actions={
          <button
            type="button"
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            Kirim ke Analisa Detail <ArrowRight className="h-3.5 w-3.5" />
          </button>
        }
      />

      {syncNotice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {syncNotice}
        </div>
      ) : null}

      {/* Editable Snapshot Header Metadata */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:grid-cols-5">
        <label className="block">
          <span className="text-[11px] font-medium text-slate-600">Tanggal Observasi</span>
          <input
            type="text"
            value={snap.date}
            onChange={(e) => onUpdateSnapshot({ ...snap, date: e.target.value })}
            placeholder="24 Agustus 2026"
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-left text-xs"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-600">POS / Area</span>
          <input
            type="text"
            value={snap.posLabel}
            onChange={(e) => onUpdateSnapshot({ ...snap, posLabel: e.target.value })}
            placeholder="POS 1"
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-left text-xs"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-600">Diukur Oleh (PIC)</span>
          <input
            type="text"
            value={snap.measuredBy}
            onChange={(e) => onUpdateSnapshot({ ...snap, measuredBy: e.target.value })}
            placeholder="Nama observer"
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-left text-xs"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-600">Jam Observasi</span>
          <input
            type="text"
            value={snap.startTime}
            onChange={(e) => onUpdateSnapshot({ ...snap, startTime: e.target.value })}
            placeholder="09:40 - 11:55"
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-left text-xs font-mono"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-600">CT Standard (sec)</span>
          <input
            type="number"
            step={0.1}
            min={0}
            value={snap.ctStandard}
            onChange={(e) =>
              onUpdateSnapshot({ ...snap, ctStandard: Math.max(0, Number(e.target.value) || 0) })
            }
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
          />
        </label>
      </div>

      {/* Live Stopwatch Bar + Summary Counts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6 rounded-lg border border-slate-300 bg-slate-900 p-4 text-white no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium text-slate-400">Stopwatch Observasi Langsung</div>
              <div className="font-mono text-3xl font-bold tabular-nums tracking-tight">
                {(elapsedMs / 1000).toFixed(2)} <span className="text-sm font-normal text-slate-400">sec</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {running ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={handleLap}
                disabled={elapsedMs <= 0}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                Catat Lap
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setElapsedMs(0);
                }}
                aria-label="Reset stopwatch"
                className="rounded-md bg-slate-800 p-2 text-slate-300 hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
          <input
            type="text"
            value={quickRemark}
            onChange={(e) => setQuickRemark(e.target.value)}
            placeholder="Catatan remark cycle (mis. alarm sensor, dandori, lepas ikat...)"
            className="mt-3 w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="xl:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3">
            <div className="text-[11px] font-medium text-sky-800">Normal</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-sky-950">{summary.normalCount}</div>
            <div className="text-[10px] text-sky-700 font-mono">avg {summary.avgNormalCt}s</div>
          </div>
          <div className="rounded-lg border border-orange-200 bg-orange-50/60 p-3">
            <div className="text-[11px] font-medium text-orange-800">Incidental</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-orange-950">{summary.incidentalCount}</div>
            <div className="text-[10px] text-orange-700 font-mono">{summary.totalIncidentalSec.toFixed(1)}s</div>
          </div>
          <div className="rounded-lg border border-pink-200 bg-pink-50/60 p-3">
            <div className="text-[11px] font-medium text-pink-800">Down Time</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-pink-950">{summary.downtimeCount}</div>
            <div className="text-[10px] text-pink-700 font-mono">{summary.totalDowntimeSec.toFixed(1)}s</div>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
            <div className="text-[11px] font-medium text-emerald-800">Dandori</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-950">{summary.changeoverCount}</div>
            <div className="text-[10px] text-emerald-700 font-mono">{summary.totalChangeoverSec.toFixed(1)}s</div>
          </div>
        </div>
      </div>

      {/* Graf Snapshot Observation (matching PDF Page 14) */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Graf Snapshot Observation {snap.posLabel} ({record.lineName})
            </h2>
            <p className="text-xs text-slate-500">
              {summary.totalCycles} cycle · Total durasi {(summary.totalTimeSec / 60).toFixed(1)} menit ·{' '}
              {bctBaseline > 0 ? `Garis BCT ${bctBaseline.toFixed(1)} s` : 'BCT belum diukur di Sheet 06'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            {(['normal', 'incidental', 'downtime', 'changeover'] as SnapshotCategory[]).map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: CATEGORY_COLOR[cat] }} />
                {CATEGORY_LABEL[cat]}
              </span>
            ))}
          </div>
        </div>

        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={snap.cycles} margin={{ top: 16, right: 20, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="cycleNo" tick={{ fontSize: 10, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} unit="s" />
              <Tooltip
                formatter={(val: unknown, _name: unknown, props: { payload?: SnapshotCycle }) => [
                  `${Number(val).toFixed(2)} sec`,
                  props?.payload?.remarks
                    ? `${CATEGORY_LABEL[props.payload.category]} — ${props.payload.remarks}`
                    : CATEGORY_LABEL[props?.payload?.category ?? 'normal'],
                ]}
                labelFormatter={(l) => `Cycle #${l}`}
                contentStyle={{ borderRadius: '6px', borderColor: '#cbd5e1', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}
              />
              <Bar dataKey="ct" maxBarSize={20}>
                {snap.cycles.map((entry) => (
                  <Cell key={`cell-${entry.cycleNo}`} fill={CATEGORY_COLOR[entry.category]} />
                ))}
              </Bar>
              {bctBaseline > 0 && (
                <ReferenceLine
                  y={bctBaseline}
                  stroke="#0f172a"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  label={{ value: `BCT ${bctBaseline.toFixed(1)} s`, position: 'insideTopLeft', dy: -16, fill: '#0f172a', fontSize: 10.5, fontWeight: 700 }}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Snapshot Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="text-xs font-bold text-slate-800">Daftar Pengukuran Cycle (Snapshot)</div>
          <button
            type="button"
            onClick={handleAddManual}
            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 no-print"
          >
            <Plus className="h-3 w-3" /> Cycle Manual
          </button>
        </div>
        <div className="max-h-[420px] overflow-auto kca-scroll">
          <table className="w-full min-w-[640px] border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-100 border-b border-slate-300 text-slate-700 z-10">
              <tr>
                <th className="border-r border-slate-200 px-2 py-2 w-12 text-center">No</th>
                <th className="border-r border-slate-200 px-2 py-2 w-28 text-right">CT (Measured)</th>
                <th className="border-r border-slate-200 px-2 py-2 w-44 text-left">Kategori</th>
                <th className="border-r border-slate-200 px-2 py-2 text-left">Remarks</th>
                <th className="px-2 py-2 w-10 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {snap.cycles.map((c, idx) => (
                <tr key={c.cycleNo} className="hover:bg-slate-50">
                  <td className="border-r border-slate-200 px-2 py-1 text-center font-mono text-slate-500">{c.cycleNo}</td>
                  <td className="border-r border-slate-200 p-0.5">
                    <input
                      type="number"
                      step={0.01}
                      min={0}
                      value={c.ct}
                      onChange={(e) => handleCycleChange(idx, 'ct', Math.max(0, Number(e.target.value) || 0))}
                      className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs"
                    />
                  </td>
                  <td className="border-r border-slate-200 p-0.5">
                    <select
                      value={c.category}
                      onChange={(e) => handleCycleChange(idx, 'category', e.target.value as SnapshotCategory)}
                      className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-sky-600 focus:outline-none"
                    >
                      <option value="normal">Normal (Biru)</option>
                      <option value="incidental">Incidental (Oranye)</option>
                      <option value="downtime">Down Time (Pink)</option>
                      <option value="changeover">Dandori (Hijau)</option>
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-0.5">
                    <input
                      type="text"
                      value={c.remarks}
                      onChange={(e) => handleCycleChange(idx, 'remarks', e.target.value)}
                      className="w-full rounded px-2 py-1 text-xs text-slate-800 focus:bg-yellow-50 focus:outline-none"
                    />
                  </td>
                  <td className="px-1 text-center no-print">
                    <button
                      type="button"
                      onClick={() => handleDeleteCycle(idx)}
                      aria-label={`Hapus cycle ${c.cycleNo}`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
