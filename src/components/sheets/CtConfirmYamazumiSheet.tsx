import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CtConfirmationSheet, KcaLineRecord } from '../../types/kca';
import { computeCtConfirmation, computeLineOutline, computeRefCt, formatRefModelLabel } from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface CtConfirmYamazumiSheetProps {
  record: KcaLineRecord;
  onUpdateBefore: (next: CtConfirmationSheet) => void;
  onUpdateAfter: (next: CtConfirmationSheet) => void;
}

export function CtConfirmYamazumiSheet({
  record,
  onUpdateBefore,
  onUpdateAfter,
}: CtConfirmYamazumiSheetProps) {
  const [phase, setPhase] = useState<'before' | 'after'>('before');
  const outline = computeLineOutline(record.data);

  const sheet = phase === 'before' ? record.data.ctBefore : record.data.ctAfter;
  const setSheet = phase === 'before' ? onUpdateBefore : onUpdateAfter;
  const summary = computeCtConfirmation(sheet.positions);
  const refCt = computeRefCt(record.data.parts);
  const refModelLabel = formatRefModelLabel(refCt.refPart);
  const displayModelName = sheet.modelName.trim() || refModelLabel;

  const handleCycleChange = (
    posNo: number,
    cycleIdx: number,
    field: 'ct' | 'remarks' | 'abnormal',
    value: string | number | boolean | null
  ) => {
    setSheet({
      ...sheet,
      positions: sheet.positions.map((pos) => {
        if (pos.posNo !== posNo) return pos;
        return {
          ...pos,
          cycles: pos.cycles.map((c, idx) => (idx === cycleIdx ? { ...c, [field]: value } : c)),
        };
      }),
    });
  };

  const handleAddPos = () => {
    const nextNo = sheet.positions.length + 1;
    setSheet({
      ...sheet,
      positions: [
        ...sheet.positions,
        {
          posNo: nextNo,
          posLabel: `POS ${nextNo}`,
          cycles: Array.from({ length: 10 }, (_, i) => ({ cycleNo: i + 1, ct: null, remarks: '' })),
        },
      ],
    });
  };

  const handleRemovePos = (posNo: number) => {
    if (sheet.positions.length <= 1) return;
    setSheet({
      ...sheet,
      positions: sheet.positions.filter((p) => p.posNo !== posNo),
    });
  };

  const handleExportCsv = () => {
    const headers = ['POS', 'Cycle', 'CT (sec)', 'Abnormal', 'Remarks'];
    const rows = sheet.positions.flatMap((p) =>
      p.cycles.map((c) => [p.posLabel, c.cycleNo, c.ct ?? '', c.abnormal ? 'YA' : 'TIDAK', c.remarks])
    );
    downloadCsv(`Konfirmasi_CT_${phase}_${record.lineName.replace(/\s+/g, '_')}.csv`, headers, rows);
  };

  // Authentic PDF Yamazumi SVG Geometry (Cyan Min bar + Offset Pink Variance + Avg Dot + Red TT line)
  const yMax = Math.max(
    120,
    Math.ceil((Math.max(...summary.positions.map((p) => p.max), outline.taktTimeSec) + 10) / 10) * 10
  );
  const yMin = Math.max(
    0,
    Math.min(50, Math.floor((Math.min(...summary.positions.map((p) => p.min || 50), outline.taktTimeSec) - 10) / 10) * 10)
  );
  const svgW = 860;
  const svgH = 330;
  const padL = 56;
  const padR = 76;
  const padT = 30;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const yToPx = (val: number) => padT + ((yMax - val) / Math.max(1, yMax - yMin)) * plotH;
  const ttY = yToPx(outline.taktTimeSec);

  const yTicks: number[] = [];
  const step = yMax - yMin > 80 ? 20 : 10;
  for (let v = yMin; v <= yMax; v += step) yTicks.push(v);

  const posCount = Math.max(1, summary.positions.length);
  const slotW = plotW / posCount;

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode={phase === 'before' ? 'HALAMAN 6–7 · BEFORE' : 'HALAMAN 8–9 · AFTER'}
        title={`Form Konfirmasi CT & Yamazumi Chart (${phase === 'before' ? 'Before' : 'After KCA'})`}
        subtitle="Minimal 10 cycle data normal per POS. Centang 'Abn' untuk mengeluarkan data abnormal dari perhitungan Min/Max/Avg & BCT."
        lineName={record.lineName}
        dateLabel={sheet.date}
        onExportCsv={handleExportCsv}
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-200/70 p-0.5">
              <button
                type="button"
                onClick={() => setPhase('before')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  phase === 'before' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Before KCA
              </button>
              <button
                type="button"
                onClick={() => setPhase('after')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  phase === 'after' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                After KCA
              </button>
            </div>
            <button
              type="button"
              onClick={handleAddPos}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" /> POS
            </button>
          </div>
        }
      />

      {/* Yamazumi Chart (SVG faithful to PDF Pages 7 & 9) */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="text-center">
          <div className="text-sm font-bold text-slate-900">
            YAMAZUMI CHART {phase === 'after' ? 'AFTER KCA' : ''}
          </div>
          <div className="text-xs font-medium text-slate-600">
            KONFIRMASI CT {record.lineName} · MODEL : {displayModelName || '—'}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-4 bg-[#ec4899]/80 border border-[#db2777]" /> Maximum (Variance)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3 w-4 bg-[#0ea5e9] border border-[#0284c7]" /> Minimum
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-900" /> Average
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 bg-[#dc2626]" /> Takt Time ({outline.taktTimeSec.toFixed(1)} s)
            </span>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto kca-scroll">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[680px] h-auto" role="img" aria-label="Yamazumi Chart">
            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={svgH - padB} stroke="#0f172a" strokeWidth={1.2} />
            <line x1={padL} y1={svgH - padB} x2={svgW - padR} y2={svgH - padB} stroke="#0f172a" strokeWidth={1.2} />

            {/* Y Grid & Labels */}
            {yTicks.map((t) => (
              <g key={t}>
                <line x1={padL} y1={yToPx(t)} x2={svgW - padR} y2={yToPx(t)} stroke="#e2e8f0" strokeWidth={1} />
                <text x={padL - 8} y={yToPx(t) + 4} textAnchor="end" fontSize="11" fontFamily="JetBrains Mono, monospace" fill="#475569">
                  {t.toFixed(0)}
                </text>
              </g>
            ))}

            {/* POS Bars matching PDF layout */}
            {summary.positions.map((pos, i) => {
              const x0 = padL + i * slotW + 10;
              const barW = slotW - 20;
              const minTop = yToPx(Math.max(yMin, pos.min));
              const minH = Math.max(0, svgH - padB - minTop);
              const maxTop = yToPx(Math.max(yMin, pos.max));
              const varH = Math.max(0, minTop - maxTop);
              const avgY = yToPx(Math.max(yMin, pos.avg));
              const varX = x0 + barW * 0.44;
              const varW = barW * 0.56;

              return (
                <g key={pos.posNo}>
                  {/* Cyan Minimum Base Bar */}
                  <rect
                    x={x0}
                    y={minTop}
                    width={barW}
                    height={minH}
                    fill="#0ea5e9"
                    fillOpacity={0.9}
                    stroke="#0369a1"
                    strokeWidth={1}
                  />
                  {/* Pink Variance Bar (Min to Max) */}
                  {pos.max > pos.min ? (
                    <rect
                      x={varX}
                      y={maxTop}
                      width={varW}
                      height={varH}
                      fill="#f472b6"
                      fillOpacity={0.85}
                      stroke="#be185d"
                      strokeWidth={1}
                    />
                  ) : null}
                  {/* Min label */}
                  {pos.min > 0 ? (
                    <text
                      x={x0 + barW / 2}
                      y={minTop + minH / 2 + 4}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#0f172a"
                    >
                      {pos.min.toFixed(2)}
                    </text>
                  ) : null}
                  {/* Max label above pink cap */}
                  {pos.max > 0 ? (
                    <text
                      x={varX + varW / 2}
                      y={maxTop - 6}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#0f172a"
                    >
                      {pos.max.toFixed(2)}
                    </text>
                  ) : null}
                  {/* Average dot marker */}
                  {pos.avg > 0 ? (
                    <>
                      <circle cx={varX} cy={avgY} r={4} fill="#0f172a" />
                      <text
                        x={varX - 6}
                        y={avgY + 3}
                        textAnchor="end"
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#0f172a"
                      >
                        {pos.avg.toFixed(2)}
                      </text>
                    </>
                  ) : null}
                  {/* X Label */}
                  <text
                    x={x0 + barW / 2}
                    y={svgH - padB + 22}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="600"
                    fill="#1e293b"
                  >
                    {pos.posLabel}
                  </text>
                </g>
              );
            })}

            {/* Bold Crimson Takt Time Line */}
            {outline.taktTimeSec > 0 && outline.taktTimeSec >= yMin && outline.taktTimeSec <= yMax ? (
              <g>
                <line x1={padL} y1={ttY} x2={svgW - padR} y2={ttY} stroke="#dc2626" strokeWidth={2.2} />
                <rect x={svgW - padR + 4} y={ttY - 11} width={68} height={22} rx={3} fill="#fecdd3" stroke="#dc2626" strokeWidth={1} />
                <text
                  x={svgW - padR + 38}
                  y={ttY + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#991b1b"
                >
                  TT: {outline.taktTimeSec.toFixed(1)}
                </text>
              </g>
            ) : null}
          </svg>
        </div>

        {/* Kesimpulan BCT Banner matching PDF Pages 7 & 9 */}
        <div className="mt-3 flex items-center justify-center rounded-md border border-slate-300 bg-slate-50 py-3 px-4">
          <span className="text-base sm:text-lg font-semibold text-slate-900">
            Kesimpulan → BCT ={' '}
            <span className="ml-1 inline-block rounded bg-[#38bdf8]/40 px-3 py-0.5 font-mono font-bold tabular-nums text-slate-900">
              {summary.bctSec.toFixed(2)} Sec
            </span>
          </span>
        </div>
      </div>

      {/* Metadata inputs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-slate-200 bg-white p-3 text-xs">
        <label className="flex items-center gap-3">
          <span className="w-28 text-slate-600 font-medium">Tanggal Ukur</span>
          <input
            type="text"
            value={sheet.date}
            onChange={(e) => setSheet({ ...sheet, date: e.target.value })}
            className="kca-input-cell flex-1 rounded px-2.5 py-1.5"
          />
        </label>
        <div className="flex items-center gap-3">
          <label className="flex flex-1 items-center gap-3">
            <span className="w-28 text-slate-600 font-medium shrink-0">Model Diukur</span>
            <input
              type="text"
              value={displayModelName}
              placeholder={refModelLabel || 'Sesuai CT Referensi (05)'}
              onChange={(e) => setSheet({ ...sheet, modelName: e.target.value })}
              className="kca-input-cell flex-1 rounded px-2.5 py-1.5"
            />
          </label>
          {sheet.modelName.trim() && refModelLabel && sheet.modelName.trim() !== refModelLabel ? (
            <button
              type="button"
              onClick={() => setSheet({ ...sheet, modelName: '' })}
              className="rounded border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 whitespace-nowrap no-print"
            >
              Ikuti CT Ref
            </button>
          ) : null}
        </div>
      </div>

      {/* Multi-POS Measurement Grids (exact layout of PDF Pages 6 & 8) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {sheet.positions.map((pos, pIdx) => {
          const st = summary.positions[pIdx];
          return (
            <div key={pos.posNo} className="rounded-lg border border-slate-300 bg-white overflow-hidden">
              <div className="flex items-center justify-between bg-slate-100 border-b border-slate-300 px-3 py-2">
                <input
                  type="text"
                  value={pos.posLabel}
                  onChange={(e) =>
                    setSheet({
                      ...sheet,
                      positions: sheet.positions.map((p) =>
                        p.posNo === pos.posNo ? { ...p, posLabel: e.target.value } : p
                      ),
                    })
                  }
                  className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none w-24"
                />
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-500">{st.validCount} normal</span>
                  {sheet.positions.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => handleRemovePos(pos.posNo)}
                      aria-label={`Hapus ${pos.posLabel}`}
                      className="text-slate-400 hover:text-rose-600 no-print"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600">
                    <th className="border-r border-slate-200 px-2 py-1 w-9">No</th>
                    <th className="border-r border-slate-200 px-2 py-1 w-22 text-right">CT (sec)</th>
                    <th className="border-r border-slate-200 px-2 py-1 text-left">Remarks</th>
                    <th className="px-1.5 py-1 w-10 text-center" title="Tandai data abnormal">Abn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pos.cycles.map((c, cIdx) => (
                    <tr key={c.cycleNo} className={c.abnormal ? 'bg-rose-50/70 line-through text-slate-400' : ''}>
                      <td className="border-r border-slate-200 px-2 py-1 text-center font-mono text-slate-500">
                        {c.cycleNo}
                      </td>
                      <td className="border-r border-slate-200 p-0.5">
                        <input
                          type="number"
                          step={0.01}
                          min={0}
                          value={c.ct ?? ''}
                          placeholder="—"
                          onChange={(e) =>
                            handleCycleChange(
                              pos.posNo,
                              cIdx,
                              'ct',
                              e.target.value === '' ? null : Number(e.target.value)
                            )
                          }
                          aria-label={`${pos.posLabel} cycle ${c.cycleNo} CT`}
                          className="kca-input-cell w-full rounded px-1.5 py-1 text-right text-xs"
                        />
                      </td>
                      <td className="border-r border-slate-200 p-0.5">
                        <input
                          type="text"
                          value={c.remarks}
                          onChange={(e) => handleCycleChange(pos.posNo, cIdx, 'remarks', e.target.value)}
                          className="w-full rounded px-1.5 py-1 text-[11px] text-slate-700 focus:bg-yellow-50 focus:outline-none"
                        />
                      </td>
                      <td className="p-0.5 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(c.abnormal)}
                          onChange={(e) => handleCycleChange(pos.posNo, cIdx, 'abnormal', e.target.checked)}
                          aria-label={`Abnormal ${pos.posLabel} cycle ${c.cycleNo}`}
                          className="h-3.5 w-3.5 accent-rose-600"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className={`border-t-2 border-slate-300 font-semibold ${st.posNo === summary.bottleneckPosNo && st.min > 0 ? 'bg-yellow-200/80' : 'bg-slate-50'}`}>
                    <td className="border-r border-slate-200 px-2 py-1 text-center">Min</td>
                    <td className="border-r border-slate-200 px-2 py-1 text-right font-mono tabular-nums">{st.min.toFixed(2)}</td>
                    <td colSpan={2} className="px-2 py-1 text-[10px] text-slate-600">
                      {st.posNo === summary.bottleneckPosNo && st.min > 0 ? 'Bottleneck (BCT)' : ''}
                    </td>
                  </tr>
                  <tr className="border-t border-slate-200 bg-slate-50/70">
                    <td className="border-r border-slate-200 px-2 py-1 text-center">Max</td>
                    <td className="border-r border-slate-200 px-2 py-1 text-right font-mono tabular-nums">{st.max.toFixed(2)}</td>
                    <td colSpan={2} className="px-2 py-1 text-[10px] text-slate-500">Range +{st.variance.toFixed(2)}s</td>
                  </tr>
                  <tr className="border-t border-slate-200 bg-slate-50/70">
                    <td className="border-r border-slate-200 px-2 py-1 text-center">Avg</td>
                    <td className="border-r border-slate-200 px-2 py-1 text-right font-mono tabular-nums">{st.avg.toFixed(2)}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
}
