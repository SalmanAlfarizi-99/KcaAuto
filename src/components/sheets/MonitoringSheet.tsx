import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import type { DailyMonitoringRow, KcaLineRecord, MonitoringData } from '../../types/kca';
import { computeMonitoring, syncDekidakaToMonitoring } from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface MonitoringSheetProps {
  record: KcaLineRecord;
  onUpdateMonitoring: (next: MonitoringData) => void;
}

export function MonitoringSheet({ record, onUpdateMonitoring }: MonitoringSheetProps) {
  const mon = record.data.monitoring;
  const summary = computeMonitoring(record.data);
  const [syncNotice, setSyncNotice] = useState<string>('');

  const handleSyncDekidaka = () => {
    const { nextDays, syncedCount } = syncDekidakaToMonitoring(record.data);
    if (syncedCount === 0) {
      setSyncNotice('Belum ada tanggal aktif di Dekidaka Harian (02) untuk ditarik.');
      return;
    }
    onUpdateMonitoring({ ...mon, days: nextDays });
    setSyncNotice(
      `${syncedCount} tanggal berhasil disinkronkan dari Dekidaka Harian (02) menggunakan Qty Adjusted, waktu operasi, MP, dan BCT.`
    );
  };

  const handleDayChange = (
    dayNum: number,
    field: keyof DailyMonitoringRow,
    val: number
  ) => {
    onUpdateMonitoring({
      ...mon,
      days: mon.days.map((d) => (d.day === dayNum ? { ...d, [field]: Math.max(0, val) } : d)),
    });
  };

  const chartData = summary.days.map((d) => ({
    day: d.day,
    productivity: d.qty > 0 ? d.productivityManSecPcs : null,
    BCT: d.qty > 0 ? d.bct : 0,
    LossTime: d.qty > 0 ? Math.max(0, d.lossTimeSec) : 0,
    dp: d.qty > 0 ? d.dekidakaPitchSec : 0,
  }));

  const handleExportCsv = () => {
    downloadCsv(
      `Monitoring_12A_${record.lineName.replace(/\s+/g, '_')}.csv`,
      ['Day', 'Phase', 'No of MP', 'Op Time (Min)', 'Prod Qty', 'Dekidaka Pitch (sec)', 'BCT (sec)', 'O/R (%)', 'Productivity (Man-sec/pcs)', 'Loss Time (sec)'],
      summary.days.map((d) => [
        d.day, d.phase === 'before' ? 'Before KCA' : 'On Progress KCA', d.mp, d.operatingMin, d.qty, d.dekidakaPitchSec, d.bct, d.operatingRatePct, d.productivityManSecPcs, d.lossTimeSec,
      ])
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 17 · 12.A MONITORING"
        title="Productivity & Dekidaka Pitch Monitoring"
        subtitle={`Grup ${record.groupName} · PIC ${record.picName} · Pemantauan harian 1 bulan penuh sebelum dan sesudah pelaksanaan KCA.`}
        lineName={record.lineName}
        dateLabel={record.monthLabel}
        onExportCsv={handleExportCsv}
      />

      {/* Toolbar sinkronisasi & batas mulai KCA */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs no-print">
        <div className="text-slate-600">
          Tarik data harian otomatis dari <strong>Dekidaka Harian (02)</strong> (Qty Adjusted, waktu operasi, MP, dan BCT) ke tabel tanggal 1–31.
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="flex items-center gap-2 text-xs text-slate-700 whitespace-nowrap">
            <span>Batas Mulai KCA: Tgl</span>
            <input
              type="number"
              min={1}
              max={31}
              value={mon.kcaStartDay}
              onChange={(e) =>
                onUpdateMonitoring({
                  ...mon,
                  kcaStartDay: Math.max(1, Math.min(31, Number(e.target.value) || 23)),
                })
              }
              className="kca-input-cell w-14 rounded px-2 py-1 text-center text-xs font-bold"
            />
          </label>
          <button
            type="button"
            onClick={handleSyncDekidaka}
            className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tarik dari Dekidaka (02)
          </button>
        </div>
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

      {/* Phase Summary Banners matching PDF Page 17 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-yellow-300 bg-yellow-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">BEFORE KCA (Tgl 1–{mon.kcaStartDay - 1})</div>
            <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
              AVG O/R: <strong className="font-mono text-slate-900">{summary.avgOrBefore.toFixed(1)}%</strong>
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-sm font-bold text-slate-900">{summary.avgProductivityBefore.toFixed(1)} Man-sec/pcs</div>
            <div className="text-xs text-slate-700">DP {summary.avgPitchBefore.toFixed(1)} sec/pcs</div>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-300 bg-emerald-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-emerald-950">ON PROGRESS KCA (Tgl {mon.kcaStartDay}–31)</div>
            <div className="text-xs text-emerald-800 mt-0.5 tabular-nums">
              AVG O/R: <strong className="font-mono">{summary.avgOrProgress.toFixed(1)}%</strong>
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-sm font-bold text-emerald-950">{summary.avgProductivityProgress.toFixed(1)} Man-sec/pcs</div>
            <div className="text-xs text-emerald-800">DP {summary.avgPitchProgress.toFixed(1)} sec/pcs</div>
          </div>
        </div>
      </div>

      {/* Chart 1: PRODUCTIVITY (Man-sec/pcs) */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-900">PRODUCTIVITY (Man-sec/pcs)</h2>
          <span className="text-[11px] text-slate-500">Semakin rendah = semakin produktif</span>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} domain={['auto', 'auto']} />
              <Tooltip
                formatter={(v: unknown) => [`${Number(v).toFixed(1)} Man-sec/pcs`, 'Productivity']}
                labelFormatter={(l) => `Tanggal ${l}`}
                contentStyle={{ borderRadius: '6px', borderColor: '#cbd5e1', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}
              />
              <ReferenceLine
                x={mon.kcaStartDay}
                stroke="#0f172a"
                strokeWidth={2}
                strokeDasharray="4 3"
                label={{ value: 'Mulai KCA', position: 'insideTopRight', fontSize: 10, fontWeight: 700, fill: '#0f172a' }}
              />
              <Line
                type="monotone"
                dataKey="productivity"
                stroke="#f97316"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#ea580c' }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: DEKIDAKA PITCH (sec/pcs) */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-900">DEKIDAKA PITCH (sec/pcs)</h2>
          <div className="flex items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#0ea5e9]" /> BCT</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 bg-[#ec4899]" /> Loss Time</span>
          </div>
        </div>
        <div className="h-[230px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} unit="s" />
              <Tooltip
                formatter={(v: unknown, name: unknown) => [`${Number(v).toFixed(2)} sec`, String(name)]}
                labelFormatter={(l) => `Tanggal ${l}`}
                contentStyle={{ borderRadius: '6px', borderColor: '#cbd5e1', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}
              />
              <ReferenceLine x={mon.kcaStartDay} stroke="#0f172a" strokeWidth={2} strokeDasharray="4 3" />
              <Bar dataKey="BCT" stackId="m" fill="#0ea5e9" maxBarSize={24} />
              <Bar dataKey="LossTime" stackId="m" fill="#ec4899" name="Loss Time" maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Exact 8-Row Monitoring Grid matching bottom of PDF Page 17 */}
      <div className="rounded-lg border border-slate-300 bg-white overflow-hidden">
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[1400px] border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-800">
                <th className="sticky left-0 z-10 bg-slate-100 border-r border-slate-300 px-3 py-2 text-left min-w-[205px]">
                  Indikator (Satuan)
                </th>
                {summary.days.map((d) => (
                  <th
                    key={d.day}
                    className={`border-r border-slate-200 px-1 py-1.5 text-center font-mono w-14 ${
                      d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900 bg-emerald-50' : d.phase === 'progress' ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    {d.day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              <tr>
                <td className="sticky left-0 z-10 bg-white border-r border-slate-300 px-3 py-1 font-sans font-medium text-slate-800">1. NO. OF MP (Person)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 p-0.5 ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    <input type="number" step={0.01} value={d.mp} onChange={(e) => handleDayChange(d.day, 'mp', Number(e.target.value) || 0)} className="w-full px-0.5 py-0.5 text-right text-[10px] focus:bg-yellow-50 focus:outline-none" />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white border-r border-slate-300 px-3 py-1 font-sans font-medium text-slate-800">2. OPERATING TIME (Min)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 p-0.5 ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    <input type="number" value={d.operatingMin || ''} placeholder="—" onChange={(e) => handleDayChange(d.day, 'operatingMin', Number(e.target.value) || 0)} className="kca-input-cell w-full px-0.5 py-0.5 text-right text-[10px]" />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white border-r border-slate-300 px-3 py-1 font-sans font-medium text-slate-800">3. PRODUCTION QTY (pcs)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 p-0.5 ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    <input type="number" value={d.qty || ''} placeholder="—" onChange={(e) => handleDayChange(d.day, 'qty', Number(e.target.value) || 0)} className="kca-input-cell w-full px-0.5 py-0.5 text-right text-[10px]" />
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50">
                <td className="sticky left-0 z-10 bg-slate-50 border-r border-slate-300 px-3 py-1 font-sans font-semibold text-slate-900">4. DEKIDAKA PITCH (Sec/pcs)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 px-1 py-1 text-right text-[10px] font-semibold ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    {d.qty > 0 ? d.dekidakaPitchSec.toFixed(1) : ''}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white border-r border-slate-300 px-3 py-1 font-sans text-sky-800">5. BCT (Sec/pcs)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 p-0.5 ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    <input type="number" step={0.1} value={d.bct} onChange={(e) => handleDayChange(d.day, 'bct', Number(e.target.value) || 0)} className="w-full px-0.5 py-0.5 text-right text-[10px] text-sky-800 focus:bg-yellow-50 focus:outline-none" />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white border-r border-slate-300 px-3 py-1 font-sans text-slate-700">6. O/R (5 / 4) (%)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 px-1 py-1 text-right text-[10px] ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    {d.qty > 0 ? `${d.operatingRatePct.toFixed(0)}%` : ''}
                  </td>
                ))}
              </tr>
              <tr className="bg-orange-50/60">
                <td className="sticky left-0 z-10 bg-orange-50/90 border-r border-slate-300 px-3 py-1 font-sans font-semibold text-orange-900">7. PRODUCTIVITY (Man-sec/pcs)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 px-1 py-1 text-right text-[10px] font-semibold text-orange-900 ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    {d.qty > 0 ? d.productivityManSecPcs.toFixed(0) : ''}
                  </td>
                ))}
              </tr>
              <tr className="bg-pink-50/50">
                <td className="sticky left-0 z-10 bg-pink-50/90 border-r border-slate-300 px-3 py-1 font-sans font-semibold text-pink-900">8. Loss Time (4 − 5) (Sec)</td>
                {summary.days.map((d) => (
                  <td key={d.day} className={`border-r border-slate-200 px-1 py-1 text-right text-[10px] text-pink-900 ${d.day === mon.kcaStartDay ? 'border-l-2 border-l-slate-900' : ''}`}>
                    {d.qty > 0 ? d.lossTimeSec.toFixed(1) : ''}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
