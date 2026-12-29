import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { KcaLineRecord } from '../../types/kca';
import { computeDekidakaPitch } from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface DekidakaPitchSheetProps {
  record: KcaLineRecord;
}

export function DekidakaPitchSheet({ record }: DekidakaPitchSheetProps) {
  const pitch = computeDekidakaPitch(record.data);

  const chartData = pitch.entries
    .filter((e) => e.shift === 'S' || e.qtyOriTotal > 0)
    .map((e) => ({
      label: `${e.shortLabel} (${e.shift})`,
      BCT: e.bctSec,
      LossTime: Math.max(0, e.lossTimeSec),
      total: e.dekidakaPitchSec,
    }));

  const handleExportCsv = () => {
    downloadCsv(
      `Dekidaka_Pitch_${record.lineName.replace(/\s+/g, '_')}.csv`,
      ['Tanggal', 'Shift', 'Qty Ori', 'Qty Adj', 'Work Time (mnt)', 'Dekidaka Pitch (sec)', 'BCT (sec)', 'Loss Time', 'TT', 'O/R (%)'],
      pitch.entries.map((e) => [
        e.label, e.shift, e.qtyOriTotal, e.qtyAdjRounded, e.workingMin, e.dekidakaPitchSec, e.bctSec, e.lossTimeSec, e.taktTimeSec, e.operatingRatePct,
      ])
    );
  };

  return (
    <div className="space-y-6 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 10–11 · 5 & 5.1"
        title="Dekidaka Pitch & Adjustment Qty Before Improvement"
        subtitle="Seluruh angka otomatis dihitung dari Dekidaka Harian (Halaman 2), CT Referensi (Halaman 5), dan Konfirmasi CT Before (Halaman 6)."
        lineName={record.lineName}
        dateLabel={record.monthLabel}
        showManualLegend={false}
        onExportCsv={handleExportCsv}
      />

      {/* Sheet 5 Matrix + Chart */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800">
          5. DEKIDAKA PITCH BEFORE IMPROVEMENT (BCT = {pitch.bctSec.toFixed(1)} s · TT = {pitch.taktTimeSec.toFixed(1)} s)
        </div>
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                <th className="border-r border-slate-300 px-3 py-2 text-left min-w-[190px]">Tanggal / Day Shift</th>
                {pitch.entries.map((e) => (
                  <th key={`${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-center font-mono">
                    <div>{e.shortLabel}</div>
                    <div className="text-[10px] font-semibold text-slate-500">{e.shift}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              <tr className="bg-slate-50/60">
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans text-slate-600">Qty Ori (Hal 2)</td>
                {pitch.entries.map((e) => (
                  <td key={`qo-${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-right text-slate-600">
                    {e.qtyOriTotal || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans font-medium text-slate-700">Qty Adj (Pcs) [A]</td>
                {pitch.entries.map((e) => (
                  <td key={`qa-${e.dateKey}-${e.shift}`} className={`border-r border-slate-200 px-2 py-1.5 text-right ${e.qtyAdjRounded > 0 ? 'bg-yellow-100/80 font-semibold text-slate-900' : 'text-slate-300'}`}>
                    {e.qtyAdjRounded || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans font-medium text-slate-700">Total Working Time (mnt) [B]</td>
                {pitch.entries.map((e) => (
                  <td key={`wt-${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-right">
                    {e.workingMin || '—'}
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50 font-semibold">
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans text-slate-900">Dekidaka Pitch (B/A)×60 [C]</td>
                {pitch.entries.map((e) => (
                  <td key={`dp-${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-right text-slate-900">
                    {e.dekidakaPitchSec > 0 ? e.dekidakaPitchSec.toFixed(1) : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans text-sky-800">BCT [D]</td>
                {pitch.entries.map((e) => (
                  <td key={`bct-${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-right text-sky-700">
                    {e.dekidakaPitchSec > 0 ? e.bctSec.toFixed(1) : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans text-rose-700">Loss Time [C − D]</td>
                {pitch.entries.map((e) => (
                  <td key={`lt-${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-right text-rose-600">
                    {e.dekidakaPitchSec > 0 ? e.lossTimeSec.toFixed(1) : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans text-slate-600">TT</td>
                {pitch.entries.map((e) => (
                  <td key={`tt-${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-right text-slate-600">
                    {e.taktTimeSec.toFixed(1)}
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50">
                <td className="border-r border-slate-300 px-3 py-1.5 font-sans font-medium text-slate-700">O/R (BCT / DP)</td>
                {pitch.entries.map((e) => (
                  <td key={`or-${e.dateKey}-${e.shift}`} className="border-r border-slate-200 px-2 py-1.5 text-right font-semibold text-slate-800">
                    {e.dekidakaPitchSec > 0 ? `${e.operatingRatePct.toFixed(1)}%` : '—'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-slate-200">
          {pitch.partRatios.some((pr) => pr.part.ctSec <= 0) ? (
            <p className="mb-3 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Sebagian part belum memiliki nilai <strong>CT (sec)</strong> di halaman <strong>01 PI Kanban</strong>, sehingga Ratio CT menjadi 0 dan Qty Adj tidak ikut terhitung.
            </p>
          ) : null}
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 28, right: 24, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} domain={[0, (max: number) => Math.ceil((Math.max(max, pitch.taktTimeSec, 40) + 28) / 20) * 20]} unit="s" />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [`${Number(v).toFixed(1)} sec`, String(name)]}
                  contentStyle={{ borderRadius: '6px', borderColor: '#cbd5e1', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}
                />
                <Bar dataKey="BCT" stackId="p" fill="#0ea5e9" name="BCT" maxBarSize={76} />
                <Bar dataKey="LossTime" stackId="p" fill="#ec4899" name="Loss Time" maxBarSize={76}>
                  <LabelList
                    dataKey="total"
                    position="top"
                    offset={6}
                    formatter={(v: unknown) => {
                      const n = Number(v);
                      return n > 0 ? n.toFixed(1) : '';
                    }}
                    style={{
                      fill: '#0f172a',
                      fontSize: 11,
                      fontWeight: 700,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                </Bar>
                {pitch.taktTimeSec > 0 && (
                  <ReferenceLine
                    y={pitch.taktTimeSec}
                    stroke="#dc2626"
                    strokeWidth={2}
                    label={{ value: `TT: ${pitch.taktTimeSec.toFixed(1)}`, position: 'insideTopRight', fill: '#dc2626', fontWeight: 700, fontSize: 11 }}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Sheet 5.1 Adjustment Qty Table */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800">
          5.1 ADJUSTMENT QTY BEFORE IMPROVEMENT (RATIO CT = CT MODEL / CT REFERENSI {pitch.refCtSec.toFixed(1)} s)
        </div>
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 w-10">NO</th>
                <th rowSpan={2} className="border-r border-slate-200 px-3 py-2 text-left min-w-[140px]">PART NO./MODEL</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-16">CT</th>
                <th rowSpan={2} className="border-r border-slate-300 px-2 py-2 text-right w-16">Ratio CT</th>
                {record.data.dekidakaDays.map((d) => (
                  <th key={d.dateKey} colSpan={2} className="border-r border-slate-300 border-b border-slate-200 px-2 py-1 text-center">
                    {d.shortLabel} (S)
                  </th>
                ))}
              </tr>
              <tr className="bg-slate-50 border-b border-slate-300 text-[10px] text-slate-600">
                {record.data.dekidakaDays.map((d) => (
                  <React.Fragment key={`h-${d.dateKey}`}>
                    <th className="border-r border-slate-200 px-2 py-1 text-right">Qty Ori</th>
                    <th className="border-r border-slate-300 px-2 py-1 text-right">Qty Adj</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {pitch.partRatios.map((pr, idx) => (
                <tr key={pr.part.id} className="hover:bg-slate-50">
                  <td className="border-r border-slate-200 px-2 py-1.5 text-center text-slate-500">{idx + 1}</td>
                  <td className="border-r border-slate-200 px-3 py-1.5 font-sans font-medium text-slate-900">
                    <span className="font-mono">{pr.part.partNo || '—'}</span> · {pr.part.partName || 'Belum diisi'}
                  </td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right">{pr.part.ctSec.toFixed(1)}</td>
                  <td className="border-r border-slate-300 px-2 py-1.5 text-right font-semibold">{pr.ratioCt.toFixed(2)}</td>
                  {record.data.dekidakaDays.map((d) => {
                    const ori = Number(d.shiftA[pr.part.id]) || 0;
                    const adj = ori * pr.ratioCt;
                    return (
                      <React.Fragment key={`${pr.part.id}-${d.dateKey}`}>
                        <td className="border-r border-slate-200 px-2 py-1.5 text-right">{ori}</td>
                        <td className="border-r border-slate-300 px-2 py-1.5 text-right text-sky-800">{adj.toFixed(2)}</td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold font-mono tabular-nums">
                <td colSpan={4} className="border-r border-slate-300 px-3 py-2 text-right font-sans">TOTAL</td>
                {record.data.dekidakaDays.map((d) => {
                  const oriTot = pitch.partRatios.reduce((s, pr) => s + (Number(d.shiftA[pr.part.id]) || 0), 0);
                  const adjTot = pitch.partRatios.reduce((s, pr) => s + (Number(d.shiftA[pr.part.id]) || 0) * pr.ratioCt, 0);
                  return (
                    <React.Fragment key={`t-${d.dateKey}`}>
                      <td className="border-r border-slate-200 px-2 py-2 text-right">{oriTot}</td>
                      <td className="border-r border-slate-300 px-2 py-2 text-right bg-yellow-100">{adjTot.toFixed(1)}</td>
                    </React.Fragment>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
