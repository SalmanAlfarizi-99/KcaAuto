import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDown, RefreshCw, Sparkles, Unlock } from 'lucide-react';
import type { KcaLineRecord, LossBreakdownValues, PitchAnalysisData } from '../../types/kca';
import {
  applyKaizenItemsToPitchTarget,
  computeCtConfirmation,
  computeKaizenItemsSummary,
  computePitchAnalysis,
} from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface PitchAnalysisSheetProps {
  record: KcaLineRecord;
  onUpdateAnalysis: (next: PitchAnalysisData) => void;
}

type NumericField = Exclude<keyof LossBreakdownValues, 'bctOverride'>;

const LOSS_ROWS: { key: NumericField; label: string; group: 'dt' | 'inc' | 'co' }[] = [
  { key: 'dtBaratsuki', label: 'Baratsuki / Delay CT', group: 'dt' },
  { key: 'dtDefect', label: 'Defect', group: 'dt' },
  { key: 'dtPartShortage', label: 'Part Shortage', group: 'dt' },
  { key: 'dtChokotei', label: 'Chokotei (short stop)', group: 'dt' },
  { key: 'dtBreakdown', label: 'Breakdown M/C', group: 'dt' },
  { key: 'dtOther', label: 'Lain-lain', group: 'dt' },
  { key: 'incStartup', label: 'Start up / shut down', group: 'inc' },
  { key: 'incRefillChemical', label: 'Refill Chemical', group: 'inc' },
  { key: 'incQualityCheck', label: 'Quality check', group: 'inc' },
  { key: 'incLepasIkat', label: 'Lepas Ikat 1 Lot', group: 'inc' },
  { key: 'incOther', label: 'Lain-lain', group: 'inc' },
  { key: 'coDandori', label: 'Dandori [E]', group: 'co' },
];

export function PitchAnalysisSheet({ record, onUpdateAnalysis }: PitchAnalysisSheetProps) {
  const pa = record.data.pitchAnalysis;
  const computed = computePitchAnalysis(record.data);
  const ctBefore = computeCtConfirmation(record.data.ctBefore.positions);
  const ctAfter = computeCtConfirmation(record.data.ctAfter.positions);
  const kaizenSummary = computeKaizenItemsSummary(record.data.kaizenItems ?? []);
  const [syncNotice, setSyncNotice] = useState<string>('');

  const hasBctOverrides =
    pa.before.bctOverride !== undefined ||
    pa.target.bctOverride !== undefined ||
    pa.achievement.bctOverride !== undefined ||
    pa.taktTimeOverride !== undefined;

  const actualBctDrop = Number((computed.before.bctSec - computed.achievement.bctSec).toFixed(2));
  const plannedBctDrop = kaizenSummary.totalBctReductionSec;

  const handleField = (
    col: 'before' | 'target' | 'achievement',
    key: keyof LossBreakdownValues,
    value: number
  ) => {
    onUpdateAnalysis({
      ...pa,
      [col]: { ...pa[col], [key]: Math.max(0, value) },
    });
  };

  const handlePullBct = () => {
    onUpdateAnalysis({
      ...pa,
      before: { ...pa.before, bctOverride: Number(ctBefore.bctSec.toFixed(2)) },
      achievement: { ...pa.achievement, bctOverride: Number(ctAfter.bctSec.toFixed(2)) },
    });
    setSyncNotice(
      `BCT diperbarui dari Konfirmasi CT (06): Before ${ctBefore.bctSec.toFixed(2)}s, Achievement ${ctAfter.bctSec.toFixed(2)}s.`
    );
  };

  const handleAutoBctMode = () => {
    const nextBefore = { ...pa.before };
    const nextTarget = { ...pa.target };
    const nextAchievement = { ...pa.achievement };
    delete nextBefore.bctOverride;
    delete nextTarget.bctOverride;
    delete nextAchievement.bctOverride;
    const nextPa: PitchAnalysisData = {
      ...pa,
      before: nextBefore,
      target: nextTarget,
      achievement: nextAchievement,
    };
    delete nextPa.taktTimeOverride;
    onUpdateAnalysis(nextPa);
    setSyncNotice('Mode BCT & TT otomatis aktif — kini mengikuti 06 Konfirmasi CT & 04 Layout secara live.');
  };

  const handleApplyKaizenToTarget = () => {
    const { next, summary } = applyKaizenItemsToPitchTarget(record.data);
    onUpdateAnalysis({
      ...pa,
      target: next,
    });
    if (summary.appliedItems === 0) {
      setSyncNotice('Belum ada delta reduksi pada Kaizen Sheet (10–11). Isi nilai Before > After terlebih dahulu.');
    } else {
      setSyncNotice(
        `Target disinkronkan dari ${summary.appliedItems} item Kaizen (10–11): BCT -${summary.bctDelta}s, Loss -${summary.lossDelta}s, Incidental -${summary.incidentalDelta}s, Dandori -${summary.dandoriDelta}s → Est. Target ${summary.newTargetQty} pcs. Kolom Achievement tidak diubah.`
      );
    }
  };

  const chartData = [
    {
      name: 'Before',
      BCT: computed.before.bctSec,
      ChangeOver: computed.before.changeOverPerPcs,
      Incidental: computed.before.incidentalPerPcs,
      DownTime: computed.before.downTimePerPcs,
      total: computed.before.dekidakaPitchSec,
      pcsHr: computed.before.pcsPerHour,
    },
    {
      name: 'Target',
      BCT: computed.target.bctSec,
      ChangeOver: computed.target.changeOverPerPcs,
      Incidental: computed.target.incidentalPerPcs,
      DownTime: computed.target.downTimePerPcs,
      total: computed.target.dekidakaPitchSec,
      pcsHr: computed.target.pcsPerHour,
    },
    {
      name: 'Achievement',
      BCT: computed.achievement.bctSec,
      ChangeOver: computed.achievement.changeOverPerPcs,
      Incidental: computed.achievement.incidentalPerPcs,
      DownTime: computed.achievement.downTimePerPcs,
      total: computed.achievement.dekidakaPitchSec,
      pcsHr: computed.achievement.pcsPerHour,
    },
  ];

  const handleExportCsv = () => {
    downloadCsv(
      `Analisa_Dekidaka_Pitch_${record.lineName.replace(/\s+/g, '_')}.csv`,
      ['Item', 'Before', 'Target', 'Achievement'],
      [
        ['Qty (Pcs) [A]', computed.before.qtyPcs, computed.target.qtyPcs, computed.achievement.qtyPcs],
        ['Working Time (sec) [B]', computed.before.workingTimeSec, computed.target.workingTimeSec, computed.achievement.workingTimeSec],
        ['Total Down Time (sec) [C]', computed.before.totalDownTimeSec, computed.target.totalDownTimeSec, computed.achievement.totalDownTimeSec],
        ['Total Incidental Work (sec) [D]', computed.before.totalIncidentalSec, computed.target.totalIncidentalSec, computed.achievement.totalIncidentalSec],
        ['Change Over / Dandori (sec) [E]', computed.before.changeOverSec, computed.target.changeOverSec, computed.achievement.changeOverSec],
        ['Dekidaka Pitch (sec/pcs)', computed.before.dekidakaPitchSec, computed.target.dekidakaPitchSec, computed.achievement.dekidakaPitchSec],
        ['BCT (sec/pcs) [F]', computed.before.bctSec, computed.target.bctSec, computed.achievement.bctSec],
        ['Down Time (C/A) [G]', computed.before.downTimePerPcs, computed.target.downTimePerPcs, computed.achievement.downTimePerPcs],
        ['Incidental Work (D/A) [H]', computed.before.incidentalPerPcs, computed.target.incidentalPerPcs, computed.achievement.incidentalPerPcs],
        ['Change Over (E/A) [I]', computed.before.changeOverPerPcs, computed.target.changeOverPerPcs, computed.achievement.changeOverPerPcs],
        ['Output (Pcs/Jam)', computed.before.pcsPerHour, computed.target.pcsPerHour, computed.achievement.pcsPerHour],
      ]
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 15–16 · 8 & 11"
        title="Analisa Detail Dekidaka Pitch, Target & Achievement"
        subtitle="Rincian breakdown Down Time, Incidental Work, dan Change Over (Dandori) dengan grafik tumpuk terstandar (Biru → Hijau → Oranye → Pink)."
        lineName={record.lineName}
        dateLabel={record.monthLabel}
        onExportCsv={handleExportCsv}
      />

      {/* Integrasi Hulu -> Hilir & Validasi Rencana vs Aktual */}
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 space-y-2.5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
            <div>
              <span className="text-slate-500">Rencana Δ BCT (10–11):</span>{' '}
              <strong className="font-mono tabular-nums text-emerald-700">
                −{plannedBctDrop.toFixed(2)} s/pcs
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Aktual Δ BCT (Before → Ach.):</span>{' '}
              <strong className={`font-mono tabular-nums ${actualBctDrop > 0 ? 'text-sky-800' : 'text-slate-700'}`}>
                {actualBctDrop >= 0 ? `−${actualBctDrop.toFixed(2)}` : `+${Math.abs(actualBctDrop).toFixed(2)}`} s/pcs
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Rencana Δ Loss/Event:</span>{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                −{kaizenSummary.totalEventReductionSec.toFixed(1)} s
              </strong>
            </div>
            <span
              className={`font-mono text-[11px] font-semibold ${
                hasBctOverrides ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {hasBctOverrides ? 'Sumber BCT: Override Manual' : 'Sumber BCT: Otomatis (06)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApplyKaizenToTarget}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Terapkan Kaizen → Target
            </button>
            <button
              type="button"
              onClick={handlePullBct}
              className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tarik BCT (06)
            </button>
            {hasBctOverrides ? (
              <button
                type="button"
                onClick={handleAutoBctMode}
                title="Hapus override manual agar BCT & TT selalu mengikuti Sheet 06 dan Sheet 04 secara live"
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              >
                <Unlock className="h-3.5 w-3.5" />
                Mode BCT Otomatis
              </button>
            ) : null}
          </div>
        </div>
        <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-500">
          Kolom <strong className="text-slate-700">Target</strong> ditarik dari rencana Kaizen (10–11); kolom <strong className="text-slate-700">Achievement</strong> tetap diisi hasil ukur aktual agar audit tetap objektif.
        </p>
      </div>

      {syncNotice ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2 text-xs text-sky-900 no-print">
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice('')}
            className="text-[11px] font-medium text-sky-800 hover:underline shrink-0"
          >
            Tutup
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* Left: Complete Editable Matrix matching PDF Pages 15 & 16 */}
        <div className="xl:col-span-6 space-y-4">
          <div className="rounded-lg border border-slate-300 bg-white overflow-hidden">
            <div className="overflow-x-auto kca-scroll">
              <table className="w-full min-w-[460px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-800">
                    <th className="border-r border-slate-200 px-3 py-2 text-left">Item</th>
                    <th className="border-r border-slate-200 px-2 py-2 text-right w-24">Before</th>
                    <th className="border-r border-slate-200 px-2 py-2 text-right w-24">Target</th>
                    <th className="px-2 py-2 text-right w-24">Achievement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr className="bg-lime-100/70 font-semibold">
                    <td className="border-r border-slate-200 px-3 py-1.5">Qty (Pcs) [A]</td>
                    {(['before', 'target', 'achievement'] as const).map((col) => (
                      <td key={col} className="border-r last:border-r-0 border-slate-200 p-0.5">
                        <input
                          type="number"
                          min={0}
                          value={pa[col].qtyPcs}
                          onChange={(e) => handleField(col, 'qtyPcs', Math.max(0, Number(e.target.value) || 0))}
                          aria-label={`Qty ${col}`}
                          className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs font-bold"
                        />
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-lime-50/80">
                    <td className="border-r border-slate-200 px-3 py-1.5">Total working time (sec) [B]</td>
                    {(['before', 'target', 'achievement'] as const).map((col) => (
                      <td key={col} className="border-r last:border-r-0 border-slate-200 p-0.5">
                        <input
                          type="number"
                          min={60}
                          value={pa[col].workingTimeSec}
                          onChange={(e) => handleField(col, 'workingTimeSec', Math.max(60, Number(e.target.value) || 28200))}
                          className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs"
                        />
                      </td>
                    ))}
                  </tr>

                  {/* Down Time Group */}
                  <tr className="bg-pink-50/60 font-semibold text-pink-900">
                    <td colSpan={4} className="px-3 py-1">Down Time (sec) [C]</td>
                  </tr>
                  {LOSS_ROWS.filter((r) => r.group === 'dt').map((r) => (
                    <tr key={r.key}>
                      <td className="border-r border-slate-200 pl-6 pr-2 py-1 text-slate-700">{r.label}</td>
                      {(['before', 'target', 'achievement'] as const).map((col) => (
                        <td key={col} className="border-r last:border-r-0 border-slate-200 p-0.5">
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            value={pa[col][r.key]}
                            onChange={(e) => handleField(col, r.key, Number(e.target.value) || 0)}
                            className="w-full rounded px-2 py-0.5 text-right font-mono text-xs tabular-nums focus:bg-yellow-50 focus:outline-none"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-pink-100/80 font-bold text-slate-900">
                    <td className="border-r border-slate-200 px-3 py-1.5">Total [C]</td>
                    <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{computed.before.totalDownTimeSec.toFixed(1)}</td>
                    <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{computed.target.totalDownTimeSec.toFixed(1)}</td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums">{computed.achievement.totalDownTimeSec.toFixed(1)}</td>
                  </tr>

                  {/* Incidental Work Group */}
                  <tr className="bg-orange-50/60 font-semibold text-orange-900">
                    <td colSpan={4} className="px-3 py-1">Incidental Work (sec) [D]</td>
                  </tr>
                  {LOSS_ROWS.filter((r) => r.group === 'inc').map((r) => (
                    <tr key={r.key}>
                      <td className="border-r border-slate-200 pl-6 pr-2 py-1 text-slate-700">{r.label}</td>
                      {(['before', 'target', 'achievement'] as const).map((col) => (
                        <td key={col} className="border-r last:border-r-0 border-slate-200 p-0.5">
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            value={pa[col][r.key]}
                            onChange={(e) => handleField(col, r.key, Number(e.target.value) || 0)}
                            className="w-full rounded px-2 py-0.5 text-right font-mono text-xs tabular-nums focus:bg-yellow-50 focus:outline-none"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-orange-100/80 font-bold text-slate-900">
                    <td className="border-r border-slate-200 px-3 py-1.5">Total [D]</td>
                    <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{computed.before.totalIncidentalSec.toFixed(1)}</td>
                    <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{computed.target.totalIncidentalSec.toFixed(1)}</td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums">{computed.achievement.totalIncidentalSec.toFixed(1)}</td>
                  </tr>

                  {/* Change Over */}
                  <tr className="bg-emerald-100/80 font-bold text-slate-900">
                    <td className="border-r border-slate-200 px-3 py-1.5">Change Over / Dandori [E]</td>
                    {(['before', 'target', 'achievement'] as const).map((col) => (
                      <td key={col} className="border-r last:border-r-0 border-slate-200 p-0.5">
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={pa[col].coDandori}
                          onChange={(e) => handleField(col, 'coDandori', Number(e.target.value) || 0)}
                          aria-label={`Dandori ${col}`}
                          className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs font-bold"
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary Pitch Breakdown Table matching bottom table PDF Pages 15 & 16 */}
          <div className="rounded-lg border border-slate-300 bg-white overflow-hidden">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 font-semibold text-slate-800">
                  <th className="border-r border-slate-200 px-3 py-2 text-left">Ringkasan Dekidaka Pitch</th>
                  <th className="border-r border-slate-200 px-2 py-2 text-right w-24">Before</th>
                  <th className="border-r border-slate-200 px-2 py-2 text-right w-24">Target</th>
                  <th className="px-2 py-2 text-right w-24">Estimate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                <tr className="font-bold bg-slate-50 text-slate-900">
                  <td className="border-r border-slate-200 px-3 py-2 font-sans">Dekidaka Pitch (sec/pcs)</td>
                  <td className="border-r border-slate-200 px-2 py-2 text-right">{computed.before.dekidakaPitchSec.toFixed(2)}</td>
                  <td className="border-r border-slate-200 px-2 py-2 text-right">{computed.target.dekidakaPitchSec.toFixed(2)}</td>
                  <td className="px-2 py-2 text-right text-emerald-700">{computed.achievement.dekidakaPitchSec.toFixed(2)}</td>
                </tr>
                <tr className="bg-sky-100/80">
                  <td className="border-r border-slate-200 px-3 py-1.5 font-sans font-semibold text-sky-950">BCT [F]</td>
                  {(['before', 'target', 'achievement'] as const).map((col) => (
                    <td key={col} className="border-r last:border-r-0 border-slate-200 p-0.5">
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        value={pa[col].bctOverride ?? computed[col].bctSec}
                        onChange={(e) => handleField(col, 'bctOverride', Number(e.target.value) || 0)}
                        aria-label={`BCT ${col}`}
                        className="w-full rounded bg-sky-50/70 px-2 py-1 text-right font-mono text-xs font-semibold text-sky-950 focus:bg-white focus:outline-none"
                      />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="border-r border-slate-200 px-3 py-1.5 font-sans text-rose-700 font-semibold">TT (Takt Time)</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right text-rose-700">{computed.before.ttSec.toFixed(2)}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right text-rose-700">{computed.target.ttSec.toFixed(2)}</td>
                  <td className="px-2 py-1.5 text-right text-rose-700">{computed.achievement.ttSec.toFixed(2)}</td>
                </tr>
                <tr className="bg-pink-50/80">
                  <td className="border-r border-slate-200 px-3 py-1.5 font-sans text-pink-900">Down Time (C/A) [G]</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.before.downTimePerPcs.toFixed(2)}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.target.downTimePerPcs.toFixed(2)}</td>
                  <td className="px-2 py-1.5 text-right">{computed.achievement.downTimePerPcs.toFixed(2)}</td>
                </tr>
                <tr className="bg-orange-50/80">
                  <td className="border-r border-slate-200 px-3 py-1.5 font-sans text-orange-900">Incidental Work (D/A) [H]</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.before.incidentalPerPcs.toFixed(2)}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.target.incidentalPerPcs.toFixed(2)}</td>
                  <td className="px-2 py-1.5 text-right">{computed.achievement.incidentalPerPcs.toFixed(2)}</td>
                </tr>
                <tr className="bg-emerald-50/80">
                  <td className="border-r border-slate-200 px-3 py-1.5 font-sans text-emerald-900">Change Over (E/A) [I]</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.before.changeOverPerPcs.toFixed(2)}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.target.changeOverPerPcs.toFixed(2)}</td>
                  <td className="px-2 py-1.5 text-right">{computed.achievement.changeOverPerPcs.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="border-r border-slate-200 px-3 py-1.5 font-sans text-slate-600">Others (B/A − F − G − H − I)</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.before.othersPerPcs.toFixed(2)}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{computed.target.othersPerPcs.toFixed(2)}</td>
                  <td className="px-2 py-1.5 text-right">{computed.achievement.othersPerPcs.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Pcs/Jam Header Boxes + Stacked Bar Chart (Pages 15 & 16 exact aesthetic) */}
        <div className="xl:col-span-6 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded border border-slate-300 bg-slate-50 py-2 px-2">
              <div className="text-[11px] font-medium text-slate-600">Pcs / Jam · Before</div>
              <div className="font-mono text-xl font-bold tabular-nums text-slate-900">
                {computed.before.pcsPerHour}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                {computed.before.dekidakaPitchSec.toFixed(1)} s
              </div>
            </div>
            <div className="rounded border border-sky-300 bg-sky-50/70 py-2 px-2">
              <div className="text-[11px] font-medium text-sky-800">Pcs / Jam · Target</div>
              <div className="font-mono text-xl font-bold tabular-nums text-sky-900">
                {computed.target.pcsPerHour}
              </div>
              <div className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-sky-800">
                <ArrowDown className="h-3 w-3" /> {computed.targetImprovementPct}%
              </div>
            </div>
            <div className="rounded border border-emerald-300 bg-emerald-50/70 py-2 px-2">
              <div className="text-[11px] font-medium text-emerald-800">Pcs / Jam · Achievement</div>
              <div className="font-mono text-xl font-bold tabular-nums text-emerald-900">
                {computed.achievement.pcsPerHour}
              </div>
              <div className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-emerald-800">
                <ArrowDown className="h-3 w-3" /> {computed.achievementImprovementPct}%
              </div>
            </div>
          </div>

          <div className="h-[380px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 24, right: 32, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#1e293b', fontWeight: 700 }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  domain={[0, (max: number) => Math.ceil((Math.max(max, computed.before.ttSec, 40) + 15) / 10) * 10]}
                  unit="s"
                />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [`${Number(v).toFixed(2)} sec/pcs`, String(name)]}
                  contentStyle={{ borderRadius: '6px', borderColor: '#cbd5e1', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}
                />
                <Bar dataKey="BCT" stackId="s" fill="#0ea5e9" name="BCT" maxBarSize={98} />
                <Bar dataKey="ChangeOver" stackId="s" fill="#10b981" name="Change Over" maxBarSize={98} />
                <Bar dataKey="Incidental" stackId="s" fill="#f97316" name="Incidental Work" maxBarSize={98} />
                <Bar dataKey="DownTime" stackId="s" fill="#ec4899" name="Down Time" maxBarSize={98} />
                {computed.before.ttSec > 0 && (
                  <ReferenceLine
                    y={computed.before.ttSec}
                    stroke="#dc2626"
                    strokeWidth={2.2}
                    label={{
                      value: `TT: ${computed.before.ttSec.toFixed(1)}`,
                      position: 'insideTopRight',
                      fill: '#dc2626',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#0ea5e9]" /> BCT</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#10b981]" /> Change Over</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#f97316]" /> Incidental Work</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#ec4899]" /> Down Time</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-[#dc2626]" /> Takt Time</span>
          </div>
        </div>
      </div>
    </div>
  );
}
