import React from 'react';
import type { KcaLineRecord } from '../../types/kca';
import { computeRefCt } from '../../utils/kcaMath';
import { downloadCsv } from '../../lib/kcaRepository';
import { SheetHeader } from '../ui/SheetHeader';

interface RefCtSheetProps {
  record: KcaLineRecord;
}

export function RefCtSheet({ record }: RefCtSheetProps) {
  const ref = computeRefCt(record.data.parts);

  const handleExportCsv = () => {
    downloadCsv(
      `CT_Referensi_${record.lineName.replace(/\s+/g, '_')}.csv`,
      ['NO', 'Part No', 'Part Model', 'CT (A)', 'Qty/Month (B)', 'A x B', 'Ratio CT', 'Referensi'],
      ref.rows.map((r, i) => [
        i + 1,
        r.part.partNo,
        r.part.partName,
        r.part.ctSec,
        r.part.qtyProdMonth,
        r.axB,
        r.ratioCt.toFixed(2),
        r.isReference ? 'YA' : '',
      ])
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 5 · 3. CT REFERENSI"
        title="Perhitungan CT Referensi"
        subtitle="Menentukan model dominan berdasarkan nilai A × B tertinggi sebagai referensi BCT di Dekidaka Pitch & Ratio CT di Sheet 5.1."
        lineName={record.lineName}
        dateLabel={record.monthLabel}
        showManualLegend={false}
        onExportCsv={handleExportCsv}
      />

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-xs font-semibold text-slate-700">
                <th className="border-r border-slate-200 px-3 py-2.5 text-center w-14">NO</th>
                <th className="border-r border-slate-200 px-3 py-2.5 text-left">Part No</th>
                <th className="border-r border-slate-200 px-3 py-2.5 text-left">Part Model</th>
                <th className="border-r border-slate-200 px-3 py-2.5 text-right">(A) CT (sec)</th>
                <th className="border-r border-slate-200 px-3 py-2.5 text-right">(B) Qty/Month</th>
                <th className="border-r border-slate-200 px-3 py-2.5 text-right">A × B</th>
                <th className="px-3 py-2.5 text-right">Ratio CT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {ref.rows.map((r, idx) => (
                <tr
                  key={r.part.id}
                  className={r.isReference ? 'bg-lime-100/80 font-semibold text-slate-900' : 'hover:bg-slate-50'}
                >
                  <td className="border-r border-slate-200 px-3 py-2.5 text-center font-mono text-slate-600">{idx + 1}</td>
                  <td className="border-r border-slate-200 px-3 py-2.5 font-mono">{r.part.partNo || '—'}</td>
                  <td className="border-r border-slate-200 px-3 py-2.5">{r.part.partName || 'Belum diisi'}</td>
                  <td className="border-r border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums">{r.part.ctSec.toFixed(1)}</td>
                  <td className="border-r border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums">{r.part.qtyProdMonth.toLocaleString('id-ID')}</td>
                  <td className="border-r border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums">{r.axB.toLocaleString('id-ID')}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{r.ratioCt.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <td colSpan={4} className="border-r border-slate-200 px-3 py-2.5 text-right">Total</td>
                <td className="border-r border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums">{ref.totalQtyMonth.toLocaleString('id-ID')}</td>
                <td className="border-r border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums">{ref.totalAxB.toLocaleString('id-ID')}</td>
                <td className="px-3 py-2.5"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Model Referensi Highlight Box matching PDF Page 5 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600 space-y-1.5">
          <div className="font-semibold text-slate-900">CT Referensi = A × B (Hasil yang paling tinggi)</div>
          <p>1. Grouping model dengan CT yang sama.</p>
          <p>2. Pilih Model (CT) dengan nilai A × B paling tinggi (menunjukkan model paling dominan).</p>
          <p className="pt-2 text-slate-500">
            Data CT dan Qty/Month tersinkron otomatis dari Sheet 1 (PI Kanban Calculation). Ubah di sana bila ada revisi volume bulanan.
          </p>
        </div>

        <div className="lg:col-span-5 rounded-lg border border-slate-300 bg-white overflow-hidden">
          <table className="w-full text-sm border-collapse">
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td rowSpan={2} className="border-r border-slate-200 px-4 py-3 font-semibold text-slate-700 bg-slate-50 w-36">
                  Model Referensi
                </td>
                <td className="px-4 py-2 text-center font-mono font-bold bg-lime-100 text-slate-900">
                  {ref.refPart?.partNo ?? '—'}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-center font-semibold bg-lime-100 text-slate-900">
                  {ref.refPart?.partName ?? '—'}
                </td>
              </tr>
              <tr>
                <td className="border-r border-slate-200 px-4 py-3 font-semibold text-slate-700 bg-slate-50">
                  CT Referensi (sec)
                </td>
                <td className="px-4 py-3 text-center font-mono text-xl font-bold tabular-nums bg-lime-200/90 text-slate-900">
                  {ref.refCtSec.toFixed(1)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
