import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DekidakaDayEntry, KcaLineRecord } from '../../types/kca';
import { computeDekidakaDayShiftTotal } from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface DekidakaSheetProps {
  record: KcaLineRecord;
  onUpdateDays: (next: DekidakaDayEntry[]) => void;
}

export function DekidakaSheet({ record, onUpdateDays }: DekidakaSheetProps) {
  const { parts, dekidakaDays } = record.data;
  const activeParts = parts.filter((p) => p.qtyProdMonth > 0 || dekidakaDays.some((d) => (d.shiftA[p.id] || 0) + (d.shiftB[p.id] || 0) > 0));
  const displayParts = activeParts.length > 0 ? activeParts : parts;
  const partIds = displayParts.map((p) => p.id);

  const [newDateLabel, setNewDateLabel] = useState('');

  const handleQtyChange = (dateKey: string, shift: 'A' | 'B', partId: string, val: number) => {
    onUpdateDays(
      dekidakaDays.map((d) => {
        if (d.dateKey !== dateKey) return d;
        if (shift === 'A') {
          return { ...d, shiftA: { ...d.shiftA, [partId]: Math.max(0, val) } };
        }
        return { ...d, shiftB: { ...d.shiftB, [partId]: Math.max(0, val) } };
      })
    );
  };

  const handleWorkHourChange = (dateKey: string, shift: 'A' | 'B', hours: number) => {
    const safeH = Math.max(0, hours);
    const estMin = safeH > 0 ? Math.round(safeH * 60 - 10) : 0;
    onUpdateDays(
      dekidakaDays.map((d) => {
        if (d.dateKey !== dateKey) return d;
        if (shift === 'A') {
          return { ...d, workHourA: safeH, operatingMinA: estMin };
        }
        return { ...d, workHourB: safeH, operatingMinB: estMin };
      })
    );
  };

  const handleOperatingMinChange = (dateKey: string, shift: 'A' | 'B', minutes: number) => {
    const safeMin = Math.max(0, Math.round(minutes));
    onUpdateDays(
      dekidakaDays.map((d) => {
        if (d.dateKey !== dateKey) return d;
        if (shift === 'A') {
          return { ...d, operatingMinA: safeMin };
        }
        return { ...d, operatingMinB: safeMin };
      })
    );
  };

  const handleAddDay = () => {
    const nextNum = dekidakaDays.length + 1;
    const label = newDateLabel.trim().toUpperCase() || `HARI ${nextNum}`;
    const shortLabel = label.length > 10 ? label.slice(0, 10) : label;
    const defaultMin = Math.max(60, Math.round(record.data.kanbanParams.netWorkingSec / 60) || 470);
    const estHours = defaultMin === 470 || defaultMin === 480 ? 8 : Number((defaultMin / 60).toFixed(1));
    onUpdateDays([
      ...dekidakaDays,
      {
        dateKey: `day-${Date.now()}`,
        label,
        shortLabel,
        workHourA: estHours,
        workHourB: 0,
        operatingMinA: defaultMin,
        operatingMinB: 0,
        shiftA: {},
        shiftB: {},
      },
    ]);
    setNewDateLabel('');
  };

  const handleRemoveDay = (dateKey: string) => {
    if (dekidakaDays.length <= 1) return;
    onUpdateDays(dekidakaDays.filter((d) => d.dateKey !== dateKey));
  };

  const handleExportCsv = () => {
    const headers = ['NO', 'PART NUMBER', ...dekidakaDays.flatMap((d) => [`${d.shortLabel} (A)`, `${d.shortLabel} (B)`]), 'TOTAL'];
    const rows = displayParts.map((part, idx) => {
      const vals = dekidakaDays.flatMap((d) => [d.shiftA[part.id] || 0, d.shiftB[part.id] || 0]);
      const sum = vals.reduce((s, v) => s + v, 0);
      return [idx + 1, part.partNo, ...vals, sum];
    });
    downloadCsv(`Dekidaka_${record.lineName.replace(/\s+/g, '_')}.csv`, headers, rows);
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 2 · DEKIDAKA"
        title={`Dekidaka ${record.lineName} — ${record.monthLabel}`}
        subtitle="Input hasil produksi harian per part number dan jam kerja per shift. Data otomatis mengalir ke Adjustment Qty (5.1) dan Dekidaka Pitch (5)."
        lineName={record.lineName}
        dateLabel={record.monthLabel}
        onExportCsv={handleExportCsv}
        actions={
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newDateLabel}
              onChange={(e) => setNewDateLabel(e.target.value)}
              placeholder="Mis. 1 DESEMBER 2026"
              aria-label="Label tanggal baru"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none w-40"
            />
            <button
              type="button"
              onClick={handleAddDay}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Tanggal
            </button>
          </div>
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[760px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-800">
                <th rowSpan={2} className="border-r border-slate-200 px-3 py-2 text-center w-12">NO.</th>
                <th rowSpan={2} className="border-r border-slate-300 px-3 py-2 text-left min-w-[160px]">PART NUMBER</th>
                {dekidakaDays.map((day) => (
                  <th key={day.dateKey} colSpan={2} className="border-r border-slate-300 border-b border-slate-200 px-2 py-1.5 text-center font-semibold">
                    <div className="flex items-center justify-center gap-1.5">
                      <span>{day.label}</span>
                      {dekidakaDays.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveDay(day.dateKey)}
                          aria-label={`Hapus kolom ${day.label}`}
                          className="text-slate-400 hover:text-rose-600 no-print"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                  </th>
                ))}
                <th rowSpan={2} className="px-3 py-2 text-right font-bold bg-slate-200/70 w-24">TOTAL</th>
              </tr>
              <tr className="bg-slate-50 border-b border-slate-300 text-[11px] font-semibold text-slate-600">
                {dekidakaDays.map((day) => (
                  <React.Fragment key={`${day.dateKey}-sub`}>
                    <th className="border-r border-slate-200 px-2 py-1 text-center w-20">Shift A</th>
                    <th className="border-r border-slate-300 px-2 py-1 text-center w-20">Shift B</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {displayParts.map((part, idx) => {
                const rowTotal = dekidakaDays.reduce(
                  (sum, d) => sum + (Number(d.shiftA[part.id]) || 0) + (Number(d.shiftB[part.id]) || 0),
                  0
                );
                return (
                  <tr key={part.id} className="hover:bg-slate-50/60">
                    <td className="border-r border-slate-200 px-3 py-2 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="border-r border-slate-300 px-3 py-2">
                      <div className="font-mono font-semibold text-slate-900">{part.partNo || 'Belum ada Part No'}</div>
                      <div className="text-[11px] text-slate-500">{part.partName || 'Isi di 01 PI Kanban'} · CT {part.ctSec}s</div>
                    </td>
                    {dekidakaDays.map((day) => (
                      <React.Fragment key={`${part.id}-${day.dateKey}`}>
                        <td className="border-r border-slate-200 p-1">
                          <input
                            type="number"
                            min={0}
                            value={day.shiftA[part.id] ?? ''}
                            placeholder="0"
                            onChange={(e) => handleQtyChange(day.dateKey, 'A', part.id, Number(e.target.value) || 0)}
                            aria-label={`${part.partNo} ${day.shortLabel} Shift A`}
                            className="kca-input-cell w-full rounded px-2 py-1.5 text-right text-xs"
                          />
                        </td>
                        <td className="border-r border-slate-300 p-1">
                          <input
                            type="number"
                            min={0}
                            value={day.shiftB[part.id] ?? ''}
                            placeholder="—"
                            onChange={(e) => handleQtyChange(day.dateKey, 'B', part.id, Number(e.target.value) || 0)}
                            aria-label={`${part.partNo} ${day.shortLabel} Shift B`}
                            className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-700 focus:border-sky-600 focus:outline-none"
                          />
                        </td>
                      </React.Fragment>
                    ))}
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900 bg-slate-50">
                      {rowTotal.toLocaleString('id-ID')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                <td colSpan={2} className="border-r border-slate-300 px-3 py-2 text-right">SHIFTLY TOTAL</td>
                {dekidakaDays.map((day) => {
                  const totA = computeDekidakaDayShiftTotal(day, 'A', partIds);
                  const totB = computeDekidakaDayShiftTotal(day, 'B', partIds);
                  return (
                    <React.Fragment key={`tot-${day.dateKey}`}>
                      <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{totA || '—'}</td>
                      <td className="border-r border-slate-300 px-2 py-2 text-right font-mono tabular-nums">{totB || '—'}</td>
                    </React.Fragment>
                  );
                })}
                <td className="px-3 py-2 text-right font-mono tabular-nums bg-slate-200/70">
                  {dekidakaDays
                    .reduce(
                      (sum, d) =>
                        sum +
                        computeDekidakaDayShiftTotal(d, 'A', partIds) +
                        computeDekidakaDayShiftTotal(d, 'B', partIds),
                      0
                    )
                    .toLocaleString('id-ID')}
                </td>
              </tr>
              <tr className="border-t border-slate-300 bg-yellow-50/90 font-semibold text-slate-900">
                <td colSpan={2} className="border-r border-slate-300 px-3 py-2 text-right">WORK HOUR (Jam)</td>
                {dekidakaDays.map((day) => (
                  <React.Fragment key={`wh-${day.dateKey}`}>
                    <td className="border-r border-slate-200 p-1">
                      <input
                        type="number"
                        min={0}
                        max={24}
                        step={0.5}
                        value={day.workHourA}
                        onChange={(e) => handleWorkHourChange(day.dateKey, 'A', Number(e.target.value) || 0)}
                        className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs font-bold"
                      />
                    </td>
                    <td className="border-r border-slate-300 p-1">
                      <input
                        type="number"
                        min={0}
                        max={24}
                        step={0.5}
                        value={day.workHourB || ''}
                        placeholder="—"
                        onChange={(e) => handleWorkHourChange(day.dateKey, 'B', Number(e.target.value) || 0)}
                        className="w-full rounded border border-yellow-300 bg-white/80 px-2 py-1 text-right font-mono text-xs tabular-nums focus:border-sky-600 focus:outline-none"
                      />
                    </td>
                  </React.Fragment>
                ))}
                <td className="px-3 py-2 text-right font-mono text-xs text-slate-600">
                  {dekidakaDays.reduce((s, d) => s + d.workHourA + d.workHourB, 0).toFixed(1)} jam
                </td>
              </tr>
              <tr className="border-t border-slate-300 bg-sky-50/70 font-semibold text-slate-900">
                <td colSpan={2} className="border-r border-slate-300 px-3 py-2 text-right">NET WORKING (Mnt)</td>
                {dekidakaDays.map((day) => {
                  const minA = day.operatingMinA > 0 ? day.operatingMinA : day.workHourA > 0 ? Math.round(day.workHourA * 60 - 10) : 0;
                  const minB = day.operatingMinB > 0 ? day.operatingMinB : day.workHourB > 0 ? Math.round(day.workHourB * 60 - 10) : 0;
                  return (
                    <React.Fragment key={`om-${day.dateKey}`}>
                      <td className="border-r border-slate-200 p-1">
                        <input
                          type="number"
                          min={0}
                          max={1440}
                          step={5}
                          value={minA}
                          onChange={(e) => handleOperatingMinChange(day.dateKey, 'A', Number(e.target.value) || 0)}
                          aria-label={`${day.shortLabel} Shift A Net Working Menit`}
                          className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs font-bold"
                        />
                      </td>
                      <td className="border-r border-slate-300 p-1">
                        <input
                          type="number"
                          min={0}
                          max={1440}
                          step={5}
                          value={minB || ''}
                          placeholder="—"
                          onChange={(e) => handleOperatingMinChange(day.dateKey, 'B', Number(e.target.value) || 0)}
                          aria-label={`${day.shortLabel} Shift B Net Working Menit`}
                          className="w-full rounded border border-sky-200 bg-white/80 px-2 py-1 text-right font-mono text-xs tabular-nums focus:border-sky-600 focus:outline-none"
                        />
                      </td>
                    </React.Fragment>
                  );
                })}
                <td className="px-3 py-2 text-right font-mono text-xs text-slate-600">
                  {dekidakaDays.reduce((s, d) => {
                    const mA = d.operatingMinA > 0 ? d.operatingMinA : d.workHourA > 0 ? Math.round(d.workHourA * 60 - 10) : 0;
                    const mB = d.operatingMinB > 0 ? d.operatingMinB : d.workHourB > 0 ? Math.round(d.workHourB * 60 - 10) : 0;
                    return s + mA + mB;
                  }, 0).toLocaleString('id-ID')} mnt
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Standar 1 shift = 8 jam (480 menit) dikurangi 10 menit briefing/3S menjadi <strong>470 menit</strong>. Ubah langsung kolom <strong>Net Working (Mnt)</strong> di atas (mis. 480) bila line berjalan penuh tanpa potongan, otomatis terhubung ke Halaman 7 (Dekidaka Pitch).
      </p>
    </div>
  );
}
