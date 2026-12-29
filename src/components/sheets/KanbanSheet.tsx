import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Calculator, Plus, Trash2 } from 'lucide-react';
import type { KcaLineRecord, KanbanDiagramConfig, KanbanParams, KanbanPartRow } from '../../types/kca';
import { clearKanbanOverrides, computeKanban, hasKanbanOverrides } from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';
import { KanbanLoopDiagram } from './KanbanLoopDiagram';

interface KanbanSheetProps {
  record: KcaLineRecord;
  onUpdateParams: (next: KanbanParams) => void;
  onUpdateParts: (next: KanbanPartRow[]) => void;
  onUpdateApproval: (field: 'approvedBy' | 'checkedBy' | 'writtenBy', value: string) => void;
  onUpdateMonthLabel?: (monthLabel: string) => void;
  onUpdateDiagram?: (next: KanbanDiagramConfig) => void;
}

export function KanbanSheet({
  record,
  onUpdateParams,
  onUpdateParts,
  onUpdateApproval,
  onUpdateMonthLabel,
  onUpdateDiagram,
}: KanbanSheetProps) {
  const data = record.data;
  const p = data.kanbanParams;
  const summary = computeKanban(data);
  const usingOverrides = hasKanbanOverrides(data.parts);
  const [overrideNotice, setOverrideNotice] = useState<string>('');

  const tbodyRef = useRef<HTMLTableSectionElement>(null);

  const focusPartRow = (rowIdx: number) => {
    window.requestAnimationFrame(() => {
      const target = tbodyRef.current?.querySelector<HTMLInputElement>(
        `tr[data-part-idx="${rowIdx}"] input[data-part-col="partNo"]`
      );
      target?.focus();
    });
  };

  const makeBlankPart = (): KanbanPartRow => ({
    id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    partNo: '',
    partName: '',
    qtyProdMonth: 0,
    pcsPerKanban: 10,
    ctSec: 0,
    colomStore: 0,
    actualKanban: 0,
  });

  const handleParamChange = (key: keyof KanbanParams, val: number) => {
    onUpdateParams({ ...p, [key]: val });
  };

  const handlePartChange = (id: string, field: keyof KanbanPartRow, value: string | number) => {
    onUpdateParts(
      data.parts.map((part) => (part.id === id ? { ...part, [field]: value } : part))
    );
  };

  const handleInsertPartAfter = (idx: number) => {
    const next = [
      ...data.parts.slice(0, idx + 1),
      makeBlankPart(),
      ...data.parts.slice(idx + 1),
    ];
    onUpdateParts(next);
    focusPartRow(idx + 1);
  };

  const handleAddPart = () => {
    onUpdateParts([...data.parts, makeBlankPart()]);
    focusPartRow(data.parts.length);
  };

  const addPartRef = useRef(handleAddPart);
  addPartRef.current = handleAddPart;

  useEffect(() => {
    const tbody = tbodyRef.current;
    if (!tbody) return;
    const onAppend = (e: Event) => {
      e.preventDefault();
      addPartRef.current();
    };
    tbody.addEventListener('kca-enter-append', onAppend);
    return () => tbody.removeEventListener('kca-enter-append', onAppend);
  }, []);

  const handleDeletePart = (id: string) => {
    if (data.parts.length <= 1) return;
    onUpdateParts(data.parts.filter((part) => part.id !== id));
  };

  const handleExportCsv = () => {
    downloadCsv(
      `PI_Kanban_${record.lineName.replace(/\s+/g, '_')}.csv`,
      [
        'NO', 'PART NO', 'PART NAME', 'Qty/Month', 'Qty/Day', 'Pcs/Box',
        'Freq 1x Pickup', 'Fluctuation', 'WIP', 'Prod Progress', 'Part Supply',
        'Lot Formation', 'Diff Work Time', 'Safety', 'Qty Kanban',
        'Colom Store', 'Total Pcs', 'Min Stock', 'Max Stock', 'CT', 'Net WH', 'Actual Kanban', 'Diff',
      ],
      summary.rows.map((r, i) => [
        i + 1, r.part.partNo, r.part.partName, r.part.qtyProdMonth, r.qtyProdDay,
        r.part.pcsPerKanban, r.freq1xPickup, r.fluctuation, r.wip, r.prodProgress,
        r.partSupply, r.lotFormation, r.diffWorkTime, r.safety, r.qtyKanban,
        r.part.colomStore, r.totalPcs, r.minStockBox, r.maxStockBox, r.part.ctSec,
        r.netWhSec, r.part.actualKanban, r.diffKanban,
      ])
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 1 · PI KANBAN"
        title="PI Kanban Calculation"
        subtitle="Kalkulasi otomatis jumlah kanban withdrawal, process lead time, stagnation, safety, dan kebutuhan jam kerja."
        lineName={record.lineName}
        dateLabel={data.revisionDate}
        onExportCsv={handleExportCsv}
        actions={
          <button
            type="button"
            onClick={handleAddPart}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Part
          </button>
        }
      />

      {/* Top Row: Kanban Loop Diagram + Summary KPIs + Approval Box (matching PDF Page 1) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <KanbanLoopDiagram
          config={data.kanbanDiagram}
          onSave={(next) => onUpdateDiagram?.(next)}
        />

        <div className="xl:col-span-3 grid grid-cols-1 gap-2.5">
          <div className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Takt Time</span>
            <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
              {summary.taktTimeKanbanSec.toFixed(1)} <span className="text-xs font-normal text-slate-500">sec</span>
            </span>
          </div>
          <div className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">CT Kajuheiki</span>
            <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
              {summary.ctKajuheikiSec.toFixed(1)} <span className="text-xs font-normal text-slate-500">sec</span>
            </span>
          </div>
          <div className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">PROD. LEAD TIME</span>
            <span className="font-mono text-lg font-bold tabular-nums text-sky-700">
              {summary.prodLeadTimeHrs.toFixed(1)} <span className="text-xs font-normal text-slate-500">hrs</span>
            </span>
          </div>
        </div>

        <div className="xl:col-span-3 rounded-lg border border-slate-300 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xs font-semibold text-slate-700">
            {data.revisionDate || record.monthLabel}
          </div>
          <div className="grid grid-cols-3 divide-x divide-slate-200">
            {(['approvedBy', 'checkedBy', 'writtenBy'] as const).map((field) => (
              <div key={field} className="flex flex-col">
                <input
                  type="text"
                  value={data[field]}
                  onChange={(e) => onUpdateApproval(field, e.target.value)}
                  placeholder="—"
                  aria-label={field}
                  className="h-16 px-1 text-center text-[10px] font-medium leading-tight text-slate-800 focus:bg-sky-50 focus:outline-none"
                />
                <div className="border-t border-slate-200 bg-slate-50 py-1 text-center text-[10px] font-semibold text-slate-600">
                  {field === 'approvedBy' ? 'APPROVED' : field === 'checkedBy' ? 'CHECKED' : 'WRITTEN'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Parameters Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Bulan</span>
            <input
              type="text"
              value={record.monthLabel}
              onChange={(e) => onUpdateMonthLabel?.(e.target.value)}
              readOnly={!onUpdateMonthLabel}
              placeholder="BULAN TAHUN"
              className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-left text-xs font-mono text-slate-800"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Hari kerja (a)</span>
            <input
              type="number"
              min={1}
              max={31}
              value={p.workingDays}
              onChange={(e) => handleParamChange('workingDays', Math.max(1, Number(e.target.value) || 1))}
              className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Durasi Shift (mnt)</span>
            <input
              type="number"
              min={60}
              value={p.shiftDurationMin}
              onChange={(e) => handleParamChange('shiftDurationMin', Math.max(60, Number(e.target.value) || 480))}
              className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Net Work Time (detik)</span>
            <input
              type="number"
              min={60}
              value={p.netWorkingSec}
              onChange={(e) => handleParamChange('netWorkingSec', Math.max(60, Number(e.target.value) || 28200))}
              className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Fluct. d (%)</span>
            <input
              type="number"
              min={0}
              value={p.fluctuationPct}
              onChange={(e) => handleParamChange('fluctuationPct', Number(e.target.value) || 0)}
              className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">Freq Pick Up T (kali)</span>
            <input
              type="number"
              min={1}
              value={p.freqPickup}
              onChange={(e) => handleParamChange('freqPickup', Math.max(1, Number(e.target.value) || 1))}
              className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
            />
          </label>
        </div>
      </div>

      {/* Legacy PDF override notice + pure formula switch */}
      {usingOverrides ? (
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>Override PDF aktif</strong> pada sebagian faktor stagnasi agar cocok dengan dokumen referensi. Beralih ke rumus murni untuk kalkulasi otomatis penuh.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdateParts(clearKanbanOverrides(data.parts));
              setOverrideNotice('Mode Rumus Murni aktif — semua faktor Kanban kini dihitung otomatis dari parameter.');
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-500 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
          >
            <Calculator className="h-3.5 w-3.5" />
            Gunakan Rumus Murni
          </button>
        </div>
      ) : overrideNotice ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs text-emerald-900 no-print">
          <span>{overrideNotice}</span>
          <button
            type="button"
            onClick={() => setOverrideNotice('')}
            className="text-[11px] font-medium text-emerald-800 hover:underline"
          >
            Tutup
          </button>
        </div>
      ) : null}

      {/* Main Kanban Calculation Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[1440px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-center w-9">No</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-left min-w-[148px]">Part No</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-left w-24">Part Name</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-24">Qty/Month<br /><span className="font-mono font-normal text-[10px]">A</span></th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-16">Qty/Day<br /><span className="font-mono font-normal text-[10px]">B=A:a</span></th>
                <th rowSpan={2} className="border-r border-slate-300 px-2 py-2 text-right w-18">Pcs/Box<br /><span className="font-mono font-normal text-[10px]">b=</span></th>
                <th colSpan={2} className="border-r border-slate-300 border-b border-slate-200 px-2 py-1 text-center font-semibold bg-sky-50/70">Withdrawal</th>
                <th className="border-r border-slate-300 border-b border-slate-200 px-2 py-1 text-center font-semibold bg-indigo-50/60">Lead Time</th>
                <th colSpan={4} className="border-r border-slate-300 border-b border-slate-200 px-2 py-1 text-center font-semibold bg-amber-50/70">Stagnation</th>
                <th className="border-r border-slate-300 border-b border-slate-200 px-2 py-1 text-center font-semibold bg-emerald-50/60">Safety</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right font-bold bg-slate-200/70 w-16">Qty Kbn<br /><span className="font-mono font-normal text-[10px]">J</span></th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-16">Colom<br />Store</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-16">Total<br />Pcs</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-14">Min<br />Box</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-14">Max<br />Box</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-20">CT<br /><span className="font-normal text-[10px]">(sec)</span></th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-20">Net WH<br /><span className="font-normal text-[10px]">(sec)</span></th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-18">Actual<br />Kbn</th>
                <th rowSpan={2} className="border-r border-slate-200 px-2 py-2 text-right w-14">Diff</th>
                <th rowSpan={2} className="px-2 py-2 w-14 no-print"></th>
              </tr>
              <tr className="bg-slate-50 text-[10px] text-slate-600 border-b border-slate-300">
                <th className="border-r border-slate-200 px-1.5 py-1 text-right">(1) Freq 1x</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-right">(2) Fluct.</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-right">(4) WIP</th>
                <th className="border-r border-slate-200 px-1.5 py-1 text-right">(8) Prog.</th>
                <th className="border-r border-slate-200 px-1.5 py-1 text-right">(3) Supply</th>
                <th className="border-r border-slate-200 px-1.5 py-1 text-right">(5) Lot</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-right">(6) Diff W.</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-right">(7) Safety</th>
              </tr>
            </thead>
            <tbody ref={tbodyRef} className="divide-y divide-slate-200">
              {summary.rows.map((row, idx) => (
                <tr key={row.part.id} data-part-idx={idx} className="hover:bg-slate-50/80">
                  <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono text-slate-500">{idx + 1}</td>
                  <td className="border-r border-slate-200 px-1 py-1">
                    <input
                      type="text"
                      data-part-col="partNo"
                      value={row.part.partNo}
                      placeholder="Part No..."
                      onChange={(e) => handlePartChange(row.part.id, 'partNo', e.target.value)}
                      className="kca-input-cell w-full rounded px-1.5 py-1 text-xs text-left"
                    />
                  </td>
                  <td className="border-r border-slate-200 px-1 py-1">
                    <input
                      type="text"
                      value={row.part.partName}
                      placeholder="Nama Model..."
                      onChange={(e) => handlePartChange(row.part.id, 'partName', e.target.value)}
                      className="kca-input-cell w-full rounded px-1.5 py-1 text-xs text-left"
                    />
                  </td>
                  <td className="border-r border-slate-200 px-1 py-1">
                    <input
                      type="number"
                      min={0}
                      value={row.part.qtyProdMonth}
                      onChange={(e) => handlePartChange(row.part.id, 'qtyProdMonth', Math.max(0, Number(e.target.value) || 0))}
                      className="kca-input-cell w-full rounded px-1.5 py-1 text-xs text-right"
                    />
                  </td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums font-medium">{row.qtyProdDay}</td>
                  <td className="border-r border-slate-300 px-1 py-1">
                    <input
                      type="number"
                      min={1}
                      value={row.part.pcsPerKanban}
                      onChange={(e) => handlePartChange(row.part.id, 'pcsPerKanban', Math.max(1, Number(e.target.value) || 1))}
                      className="kca-input-cell w-full rounded px-1.5 py-1 text-xs text-right"
                    />
                  </td>
                  <td className="border-r border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.freq1xPickup.toFixed(1)}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.fluctuation.toFixed(1)}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.wip.toFixed(1)}</td>
                  <td className="border-r border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.prodProgress.toFixed(1)}</td>
                  <td className="border-r border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.partSupply.toFixed(1)}</td>
                  <td className="border-r border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.lotFormation}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.diffWorkTime.toFixed(1)}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1.5 text-right font-mono tabular-nums">{row.safety.toFixed(1)}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono font-bold tabular-nums bg-slate-50 text-slate-900">{row.qtyKanban}</td>
                  <td className="border-r border-slate-200 px-1 py-1">
                    <input
                      type="number"
                      min={0}
                      value={row.part.colomStore}
                      onChange={(e) => handlePartChange(row.part.id, 'colomStore', Math.max(0, Number(e.target.value) || 0))}
                      className="kca-input-cell w-full rounded px-1.5 py-1 text-xs text-right"
                    />
                  </td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{row.totalPcs}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{row.minStockBox}</td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{row.maxStockBox}</td>
                  <td className="border-r border-slate-200 px-1 py-1">
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={row.part.ctSec}
                      onChange={(e) => handlePartChange(row.part.id, 'ctSec', Math.max(0, Number(e.target.value) || 0))}
                      className="kca-input-cell w-full rounded px-1.5 py-1 text-xs text-right"
                    />
                  </td>
                  <td className="border-r border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">{row.netWhSec.toLocaleString('id-ID')}</td>
                  <td className="border-r border-slate-200 px-1 py-1">
                    <input
                      type="number"
                      min={0}
                      data-kca-enter-append={idx === summary.rows.length - 1 ? 'true' : undefined}
                      value={row.part.actualKanban}
                      onChange={(e) => handlePartChange(row.part.id, 'actualKanban', Math.max(0, Number(e.target.value) || 0))}
                      className="kca-input-cell w-full rounded px-1.5 py-1 text-xs text-right"
                    />
                  </td>
                  <td className={`border-r border-slate-200 px-2 py-1.5 text-right font-mono font-semibold tabular-nums ${row.diffKanban < 0 ? 'text-rose-600' : row.diffKanban > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>
                    {row.diffKanban}
                  </td>
                  <td className="px-1 text-center no-print">
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleInsertPartAfter(idx)}
                        title="Sisipkan part di bawah"
                        aria-label={`Sisipkan baris setelah baris ${idx + 1}`}
                        className="rounded p-1 text-slate-400 hover:bg-sky-50 hover:text-sky-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePart(row.part.id)}
                        disabled={data.parts.length <= 1}
                        aria-label={`Hapus ${row.part.partNo}`}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                <td colSpan={3} className="border-r border-slate-200 px-3 py-2 text-right">Total</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalQtyMonth.toLocaleString('id-ID')}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalQtyDay}</td>
                <td className="border-r border-slate-300 px-2 py-2"></td>
                <td className="border-r border-slate-200 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalFreq1x.toFixed(1)}</td>
                <td className="border-r border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalFluctuation.toFixed(1)}</td>
                <td className="border-r border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalWip}</td>
                <td className="border-r border-slate-200 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalProdProgress}</td>
                <td className="border-r border-slate-200 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalPartSupply}</td>
                <td className="border-r border-slate-200 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalLotFormation}</td>
                <td className="border-r border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalDiffWork.toFixed(1)}</td>
                <td className="border-r border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums">{summary.totalSafety}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums text-sky-800">{summary.totalQtyKanban}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalColomStore}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalPcs}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalMinStockBox}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalMaxStockBox}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.ctKajuheikiSec.toFixed(1)}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalNetWhHours}h</td>
                <td colSpan={3} className="px-2 py-2 text-xs text-slate-600 font-normal">
                  Need: <strong className="font-mono text-slate-900">{summary.workhourNeed} hr</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Bottom Input Parameter Boxes matching PDF Page 1 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4 grid grid-cols-2 gap-3 text-xs">
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Down time h (mnt)</span>
            <input type="number" value={p.downTimeMin} onChange={(e) => handleParamChange('downTimeMin', Number(e.target.value) || 0)} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Lot size (pcs)</span>
            <input type="number" value={p.lotSize} onChange={(e) => handleParamChange('lotSize', Number(e.target.value) || 0)} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Kbn chute</span>
            <input type="number" value={p.kbnChute} onChange={(e) => handleParamChange('kbnChute', Number(e.target.value) || 0)} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Conveyance qty (lot)</span>
            <input type="number" value={p.conveyanceQty} onChange={(e) => handleParamChange('conveyanceQty', Number(e.target.value) || 0)} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 grid grid-cols-2 gap-3 text-xs">
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Diff. Work u (hour)</span>
            <input type="number" step={0.1} value={p.diffWorkHour} onChange={(e) => handleParamChange('diffWorkHour', Number(e.target.value) || 0)} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Part Supply e (pcs)</span>
            <input type="number" value={p.partSupplyPcs} onChange={(e) => handleParamChange('partSupplyPcs', Number(e.target.value) || 0)} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">WIP f (pcs)</span>
            <input type="number" value={p.wipPcs} onChange={(e) => handleParamChange('wipPcs', Number(e.target.value) || 0)} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Target LOR (%)</span>
            <input type="number" value={p.targetLorPct} onChange={(e) => handleParamChange('targetLorPct', Math.max(10, Number(e.target.value) || 85))} className="kca-input-cell w-24 rounded px-2 py-1 text-right" />
          </label>
        </div>
      </div>
    </div>
  );
}
