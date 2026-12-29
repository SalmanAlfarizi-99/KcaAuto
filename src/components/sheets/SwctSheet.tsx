import React, { useEffect, useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { KcaLineRecord, SwctElement, SwctHeader } from '../../types/kca';
import { computeSwct, resequenceSwctByPos } from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface SwctSheetProps {
  record: KcaLineRecord;
  onUpdateHeader: (next: SwctHeader) => void;
  onUpdateElements: (next: SwctElement[]) => void;
}

export function SwctSheet({ record, onUpdateHeader, onUpdateElements }: SwctSheetProps) {
  const { swctHeader, swctElements } = record.data;
  const summary = computeSwct(
    swctElements,
    swctHeader.forecastQtyMonth,
    swctHeader.shiftsPerDay,
    swctHeader.workingDaysMonth,
    swctHeader.operationTimeSecShift
  );

  const chartMax = Math.max(
    160,
    Math.ceil((Math.max(summary.maxAssociateTime, summary.taktTimeSec) + 20) / 20) * 20
  );
  const chartWidth = 420;
  const toX = (sec: number) => Math.min(chartWidth, (sec / chartMax) * chartWidth);
  const ttX = toX(summary.taktTimeSec);

  const ticks: number[] = [];
  for (let t = 0; t <= chartMax; t += 20) ticks.push(t);

  const tbodyRef = useRef<HTMLTableSectionElement>(null);

  const focusRowField = (rowIdx: number, col: 'op' | 'work') => {
    window.requestAnimationFrame(() => {
      const target = tbodyRef.current?.querySelector<HTMLInputElement>(
        `tr[data-swct-idx="${rowIdx}"] input[data-swct-col="${col}"]`
      );
      target?.focus();
    });
  };

  const makeBlankElement = (associate: number): SwctElement => ({
    id: `sw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    associate: Math.max(1, associate),
    sequence: 1,
    workName: '',
    ht: 0,
    mt: 0,
    wt: 0,
  });

  const handleElementChange = (
    id: string,
    field: keyof SwctElement,
    value: string | number
  ) => {
    const updated = swctElements.map((el) => (el.id === id ? { ...el, [field]: value } : el));
    onUpdateElements(field === 'associate' ? resequenceSwctByPos(updated) : updated);
  };

  const handleInsertAfter = (idx: number) => {
    const targetAssoc = swctElements[idx]?.associate ?? 1;
    const inserted = [
      ...swctElements.slice(0, idx + 1),
      makeBlankElement(targetAssoc),
      ...swctElements.slice(idx + 1),
    ];
    onUpdateElements(resequenceSwctByPos(inserted));
    focusRowField(idx + 1, 'work');
  };

  const handleAddElement = () => {
    const lastAssoc = swctElements[swctElements.length - 1]?.associate ?? 1;
    const next = resequenceSwctByPos([...swctElements, makeBlankElement(lastAssoc)]);
    onUpdateElements(next);
    focusRowField(swctElements.length, 'op');
  };

  const addElementRef = useRef(handleAddElement);
  addElementRef.current = handleAddElement;

  useEffect(() => {
    const tbody = tbodyRef.current;
    if (!tbody) return;
    const onAppend = (e: Event) => {
      e.preventDefault();
      addElementRef.current();
    };
    tbody.addEventListener('kca-enter-append', onAppend);
    return () => tbody.removeEventListener('kca-enter-append', onAppend);
  }, []);

  const handleDeleteElement = (id: string) => {
    onUpdateElements(resequenceSwctByPos(swctElements.filter((el) => el.id !== id)));
  };

  const handleExportCsv = () => {
    downloadCsv(
      `SWCT_${record.lineName.replace(/\s+/g, '_')}.csv`,
      ['Associate', 'Sequence', 'Elemental Work', 'H.T (sec)', 'M.T (sec)', 'W.T (sec)', 'Net (sum)'],
      summary.rows.map((r) => [r.associate, r.sequence, r.workName, r.ht, r.mt, r.wt, r.netCumulative])
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 3 · SWCT"
        title="Standardized Work Combination Table"
        subtitle="Kombinasi elemen kerja Manual (H.T), Auto (M.T), dan Walk (W.T) per operator dengan grafik garis Takt Time otomatis."
        lineName={record.lineName}
        dateLabel={swctHeader.writtenDate}
        onExportCsv={handleExportCsv}
        actions={
          <button
            type="button"
            onClick={handleAddElement}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Elemen Kerja
          </button>
        }
      />

      {/* Top Header Specification Grid matching PDF Page 3 */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3 lg:grid-cols-6 text-xs">
        <label className="block">
          <span className="text-[11px] text-slate-500">Part No</span>
          <input
            type="text"
            value={swctHeader.partNo}
            onChange={(e) => onUpdateHeader({ ...swctHeader, partNo: e.target.value })}
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-xs"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-slate-500">Part Name</span>
          <input
            type="text"
            value={swctHeader.partName}
            onChange={(e) => onUpdateHeader({ ...swctHeader, partName: e.target.value })}
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-xs"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-slate-500">Forecast Qty/Month</span>
          <input
            type="number"
            min={0}
            value={swctHeader.forecastQtyMonth}
            onChange={(e) =>
              onUpdateHeader({ ...swctHeader, forecastQtyMonth: Math.max(0, Number(e.target.value) || 0) })
            }
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-slate-500">Op Time / Shift (sec)</span>
          <input
            type="number"
            min={60}
            value={swctHeader.operationTimeSecShift}
            onChange={(e) =>
              onUpdateHeader({ ...swctHeader, operationTimeSecShift: Math.max(60, Number(e.target.value) || 28200) })
            }
            className="kca-input-cell mt-1 w-full rounded px-2 py-1 text-right text-xs"
          />
        </label>
        <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
          <div className="text-[10px] text-slate-500">Takt Time (SWCT)</div>
          <div className="font-mono text-base font-bold tabular-nums text-rose-700">
            {summary.taktTimeSec.toFixed(1)} s
          </div>
          <div className="text-[10px] text-slate-500">{summary.neededUnitsPerShift} unit/shift</div>
        </div>
        <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
          <div className="text-[10px] text-slate-500">Balance Loss / Eff.</div>
          <div className="font-mono text-base font-bold tabular-nums text-slate-900">
            {summary.balanceLossPct}%
          </div>
          <div className="text-[10px] text-emerald-700">Eff {summary.mpEfficiencyPct}%</div>
        </div>
      </div>

      {/* Associate Totals Summary Strip */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {summary.byAssociate.map((a) => (
          <div key={a.associate} className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono tabular-nums">
            <span className="font-sans font-semibold text-slate-700 mr-2">OP {a.associate}</span>
            <span className="text-slate-900 font-bold">{a.totalNet.toFixed(1)}s</span>
            <span className="text-slate-400 ml-1.5">
              (HT {a.totalHt} · MT {a.totalMt} · WT {a.totalWt})
            </span>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-1.5 w-6 bg-slate-900" /> Manual (H.T)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-6 border-t-2 border-dashed border-sky-600" /> Auto (M.T)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-6 border-t-2 border-dotted border-amber-600" /> Walk (W.T)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-3 w-0.5 bg-rose-600" /> Takt Time ({summary.taktTimeSec.toFixed(1)}s)
        </span>
      </div>

      {/* Main SWCT Table + Combination SVG Chart */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[1040px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                <th className="border-r border-slate-200 px-2 py-2 w-12 text-center">OP</th>
                <th className="border-r border-slate-200 px-2 py-2 w-12 text-center">Seq</th>
                <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[270px]">Elemental work</th>
                <th className="border-r border-slate-200 px-2 py-2 w-16 text-right">H.T</th>
                <th className="border-r border-slate-200 px-2 py-2 w-16 text-right">M.T</th>
                <th className="border-r border-slate-200 px-2 py-2 w-16 text-right">W.T</th>
                <th className="border-r border-slate-300 px-2 py-2 w-16 text-right">Net<br />(sum)</th>
                <th className="px-2 py-1 w-[436px]">
                  <div className="relative h-5 w-[420px] mx-auto">
                    {ticks.map((t) => (
                      <span
                        key={t}
                        className="absolute top-0 text-[9px] font-mono text-slate-500 -translate-x-1/2"
                        style={{ left: `${toX(t)}px` }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </th>
                <th className="w-14 no-print"></th>
              </tr>
            </thead>
            <tbody ref={tbodyRef} className="divide-y divide-slate-200">
              {summary.rows.map((row, idx) => {
                const prevAssoc = idx > 0 ? summary.rows[idx - 1].associate : row.associate;
                const isNewAssoc = idx > 0 && row.associate !== prevAssoc;
                const xStart = toX(row.barStart);
                const xManEnd = toX(row.manualEnd);
                const xAutoEnd = toX(row.autoEnd);
                const xWalkEnd = toX(row.walkEnd);

                return (
                  <tr
                    key={row.id}
                    data-swct-idx={idx}
                    className={`${isNewAssoc ? 'border-t-2 border-slate-400' : ''} hover:bg-slate-50/70`}
                  >
                    <td className="border-r border-slate-200 p-0.5 text-center">
                      <input
                        type="number"
                        min={1}
                        max={20}
                        data-swct-col="op"
                        value={row.associate}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (parsed >= 1) {
                            handleElementChange(row.id, 'associate', Math.min(20, Math.round(parsed)));
                          }
                        }}
                        className="w-full rounded px-1 py-0.5 text-center font-mono text-[11px] font-semibold focus:bg-yellow-50 focus:outline-none"
                      />
                    </td>
                    <td className="border-r border-slate-200 p-0.5 text-center">
                      <input
                        type="number"
                        min={1}
                        value={row.sequence}
                        onChange={(e) =>
                          handleElementChange(row.id, 'sequence', Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-full rounded px-1 py-0.5 text-center font-mono text-[11px] text-slate-500 focus:bg-yellow-50 focus:outline-none"
                      />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input
                        type="text"
                        data-swct-col="work"
                        value={row.workName}
                        placeholder="Elemen kerja..."
                        onChange={(e) => handleElementChange(row.id, 'workName', e.target.value)}
                        className="w-full rounded px-1.5 py-0.5 text-[11px] text-slate-800 focus:bg-yellow-50 focus:outline-none"
                      />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={row.ht}
                        onChange={(e) => handleElementChange(row.id, 'ht', Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded px-1 py-0.5 text-right font-mono text-[11px] tabular-nums focus:bg-yellow-50 focus:outline-none"
                      />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={row.mt}
                        onChange={(e) => handleElementChange(row.id, 'mt', Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded px-1 py-0.5 text-right font-mono text-[11px] tabular-nums text-sky-700 focus:bg-yellow-50 focus:outline-none"
                      />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        data-kca-enter-append={idx === summary.rows.length - 1 ? 'true' : undefined}
                        value={row.wt}
                        onChange={(e) => handleElementChange(row.id, 'wt', Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded px-1 py-0.5 text-right font-mono text-[11px] tabular-nums text-amber-700 focus:bg-yellow-50 focus:outline-none"
                      />
                    </td>
                    <td className="border-r border-slate-300 px-2 py-1 text-right font-mono text-[11px] font-semibold tabular-nums text-slate-900 bg-slate-50/70">
                      {row.netCumulative.toFixed(1)}
                    </td>
                    <td className="px-2 py-0">
                      <svg width={chartWidth} height={24} className="block mx-auto overflow-visible">
                        {/* Gridlines */}
                        {ticks.map((t) => (
                          <line
                            key={t}
                            x1={toX(t)}
                            y1={0}
                            x2={toX(t)}
                            y2={24}
                            stroke="#e2e8f0"
                            strokeWidth={1}
                          />
                        ))}
                        {/* Takt Time Vertical Line */}
                        {summary.taktTimeSec > 0 ? (
                          <line x1={ttX} y1={0} x2={ttX} y2={24} stroke="#dc2626" strokeWidth={1.6} />
                        ) : null}
                        {/* Manual Bar (H.T) */}
                        {row.ht > 0 ? (
                          <line
                            x1={xStart}
                            y1={11}
                            x2={xManEnd}
                            y2={11}
                            stroke="#0f172a"
                            strokeWidth={3.5}
                          />
                        ) : null}
                        {/* Auto / Machine Time Dashed (M.T) */}
                        {row.mt > 0 ? (
                          <line
                            x1={xManEnd}
                            y1={16}
                            x2={xAutoEnd}
                            y2={16}
                            stroke="#0284c7"
                            strokeWidth={1.8}
                            strokeDasharray="4 2"
                          />
                        ) : null}
                        {/* Walk Time Dotted Diagonal (W.T) */}
                        {row.wt > 0 ? (
                          <line
                            x1={xManEnd}
                            y1={11}
                            x2={xWalkEnd}
                            y2={22}
                            stroke="#d97706"
                            strokeWidth={1.8}
                            strokeDasharray="2 2"
                          />
                        ) : null}
                      </svg>
                    </td>
                    <td className="px-1 text-center no-print">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleInsertAfter(idx)}
                          title="Sisipkan baris di bawah"
                          aria-label={`Sisipkan baris setelah urutan ${row.sequence}`}
                          className="rounded p-1 text-slate-400 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteElement(row.id)}
                          aria-label={`Hapus elemen ${row.workName}`}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <td colSpan={3} className="border-r border-slate-200 px-3 py-2 text-right">Total</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalHt.toFixed(1)}</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums text-slate-400">—</td>
                <td className="border-r border-slate-200 px-2 py-2 text-right font-mono tabular-nums">{summary.totalWt.toFixed(1)}</td>
                <td className="border-r border-slate-300 px-2 py-2 text-right font-mono tabular-nums text-sky-800">{summary.totalNetSec.toFixed(1)}</td>
                <td colSpan={2} className="px-3 py-2 text-xs font-normal text-slate-600">
                  Total waktu kerja: <strong className="font-mono text-slate-900">{summary.totalNetSec.toFixed(1)} sec</strong> · Balance Loss: <strong className="font-mono text-slate-900">{summary.balanceLossPct}%</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
