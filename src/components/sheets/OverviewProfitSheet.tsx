import React from 'react';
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
import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react';
import type { KcaLineRecord, ProfitSettings, SheetId } from '../../types/kca';
import {
  computeCtConfirmation,
  computeKaizenDecision,
  computeKaizenItemsSummary,
  computeKanban,
  computeLineOutline,
  computeMonitoring,
  computePitchAnalysis,
  computeProfitImpact,
  computeRefCt,
  formatCompactCurrency,
  formatCurrency,
} from '../../utils/kcaMath';
import { SheetHeader } from '../ui/SheetHeader';

interface OverviewProfitSheetProps {
  record: KcaLineRecord;
  onNavigate: (sheet: SheetId) => void;
  onUpdateProfit: (next: ProfitSettings) => void;
}

export function OverviewProfitSheet({
  record,
  onNavigate,
  onUpdateProfit,
}: OverviewProfitSheetProps) {
  const data = record.data;
  const outline = computeLineOutline(data);
  const kanban = computeKanban(data);
  const refCt = computeRefCt(data.parts);
  const ctBefore = computeCtConfirmation(data.ctBefore.positions);
  const ctAfter = computeCtConfirmation(data.ctAfter.positions);
  const decision = computeKaizenDecision(data);
  const analysis = computePitchAnalysis(data);
  const monitoring = computeMonitoring(data);
  const profit = computeProfitImpact(data);
  const kaizenSummary = computeKaizenItemsSummary(data.kaizenItems ?? []);

  const sym = data.profit.currencySymbol || 'Rp';

  const comparisonData = [
    {
      name: 'Before',
      BCT: analysis.before.bctSec,
      ChangeOver: analysis.before.changeOverPerPcs,
      Incidental: analysis.before.incidentalPerPcs,
      DownTime: analysis.before.downTimePerPcs,
      total: analysis.before.dekidakaPitchSec,
      pcsPerHr: analysis.before.pcsPerHour,
    },
    {
      name: 'Target',
      BCT: analysis.target.bctSec,
      ChangeOver: analysis.target.changeOverPerPcs,
      Incidental: analysis.target.incidentalPerPcs,
      DownTime: analysis.target.downTimePerPcs,
      total: analysis.target.dekidakaPitchSec,
      pcsPerHr: analysis.target.pcsPerHour,
    },
    {
      name: 'Achievement',
      BCT: analysis.achievement.bctSec,
      ChangeOver: analysis.achievement.changeOverPerPcs,
      Incidental: analysis.achievement.incidentalPerPcs,
      DownTime: analysis.achievement.downTimePerPcs,
      total: analysis.achievement.dekidakaPitchSec,
      pcsPerHr: analysis.achievement.pcsPerHour,
    },
  ];

  const hasDiagnosisData =
    outline.taktTimeSec > 0 && analysis.before.dekidakaPitchSec > 0;

  const decisionLabel = !hasDiagnosisData
    ? 'Lengkapi PI Kanban (01), Konfirmasi CT (06), & Analisa Before (12) untuk diagnosa otomatis'
    : decision.recommendedPath === 'reduce_bottleneck_and_loss'
    ? 'DP > TT & BCT > TT → Kurangi Bottleneck CT + Loss Time'
    : decision.recommendedPath === 'reduce_loss_time'
    ? 'DP > TT & BCT < TT → Kurangi Loss Time'
    : decision.recommendedPath === 'reduce_mp'
    ? 'DP < TT & Waiting Panjang → Evaluasi Pengurangan MP'
    : 'DP < TT → Pertahankan Kondisi Saat Ini';

  const refPartLabel =
    refCt.refPart && (refCt.refPart.partName || refCt.refPart.partNo)
      ? `${refCt.refPart.partName || refCt.refPart.partNo} (${refCt.refCtSec} s)`
      : 'Belum ada data part';

  const workflowSteps: { code: string; label: string; metric: string; target: SheetId }[] = [
    {
      code: '01',
      label: 'PI Kanban Calculation',
      metric: `${kanban.totalQtyKanban} kbn · ${kanban.totalQtyMonth.toLocaleString('id-ID')} pcs/bln`,
      target: 'kanban',
    },
    {
      code: '03',
      label: 'SWCT & Layout Line',
      metric: `TT ${outline.taktTimeSec} s · ${outline.grandTotalMp} MP`,
      target: 'swct',
    },
    {
      code: '05',
      label: 'Model Referensi CT',
      metric: refPartLabel,
      target: 'refCt',
    },
    {
      code: '06',
      label: 'Konfirmasi CT & Yamazumi',
      metric:
        ctBefore.bctSec === 0 && ctAfter.bctSec === 0
          ? 'Belum ada pengukuran CT'
          : `BCT ${ctBefore.bctSec.toFixed(1)} → ${ctAfter.bctSec.toFixed(1)} s`,
      target: 'ctConfirm',
    },
    {
      code: '09',
      label: 'Snapshot Observasi',
      metric: `${data.snapshot.cycles.length} cycle tercatat`,
      target: 'snapshot',
    },
    {
      code: '10',
      label: 'Kaizen Plan Sheet',
      metric: `${kaizenSummary.total} item · ${kaizenSummary.doneCount} selesai`,
      target: 'kaizenPlanSheet',
    },
    {
      code: '11',
      label: 'Kaizen Sheet (Foto)',
      metric: `${kaizenSummary.withPhotosCount}/${kaizenSummary.total} berfoto Before/After`,
      target: 'kaizenSheet',
    },
    {
      code: '12',
      label: 'Analisa & Achievement',
      metric:
        analysis.before.dekidakaPitchSec === 0 && analysis.achievement.dekidakaPitchSec === 0
          ? 'Belum ada pengukuran'
          : `${analysis.before.dekidakaPitchSec.toFixed(1)} → ${analysis.achievement.dekidakaPitchSec.toFixed(1)} s`,
      target: 'analysis',
    },
    {
      code: '13',
      label: 'Monitoring 12.A',
      metric: `${monitoring.avgProductivityProgress} Man-sec/pcs`,
      target: 'monitoring',
    },
  ];

  return (
    <div className="space-y-6">
      <SheetHeader
        sheetCode="RINGKASAN"
        title={`Dashboard Produktivitas & Impact Profit`}
        subtitle={`${record.productFamily} · Grup ${record.groupName} · PIC ${record.picName}`}
        lineName={record.lineName}
        dateLabel={record.monthLabel || undefined}
        showManualLegend={false}
      />

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Takt Time Line</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
              {outline.taktTimeSec.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">sec/pcs</span>
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            {outline.dailyProdQty > 0
              ? `${outline.dailyProdQty} pcs/shift · ${outline.grandTotalMp} MP`
              : `Belum ada part di PI Kanban · ${outline.grandTotalMp} MP`}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Bottleneck Cycle Time (BCT)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-sky-700">
              {ctAfter.bctSec.toFixed(2)}
            </span>
            <span className="text-xs text-slate-500">dari {ctBefore.bctSec.toFixed(2)} s</span>
          </div>
          {ctBefore.bctSec > 0 && ctAfter.bctSec > 0 ? (
            <div className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-700">
              <TrendingDown className="h-3.5 w-3.5" />
              <span>Turun {analysis.bctReductionPct}% · POS {ctBefore.bottleneckPosNo}</span>
            </div>
          ) : ctBefore.bctSec > 0 ? (
            <div className="mt-2 text-xs text-slate-500">
              Before POS {ctBefore.bottleneckPosNo} · After belum diisi
            </div>
          ) : (
            <div className="mt-2 text-xs text-slate-500">
              Menunggu Konfirmasi CT (06)
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Dekidaka Pitch Achievement</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
              {analysis.achievement.dekidakaPitchSec.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">
              dari {analysis.before.dekidakaPitchSec.toFixed(1)} s
            </span>
          </div>
          {analysis.before.dekidakaPitchSec > 0 && analysis.achievement.dekidakaPitchSec > 0 ? (
            <div className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-700">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>
                +{analysis.achievementImprovementPct}% ({analysis.before.pcsPerHour} →{' '}
                {analysis.achievement.pcsPerHour} pcs/jam)
              </span>
            </div>
          ) : analysis.before.dekidakaPitchSec > 0 ? (
            <div className="mt-2 text-xs text-slate-500">
              Before {analysis.before.pcsPerHour} pcs/jam · Achievement belum diisi
            </div>
          ) : (
            <div className="mt-2 text-xs text-slate-500">
              Menunggu data Analisa (12)
            </div>
          )}
        </div>

        <div
          className={`rounded-lg border p-4 ${
            profit.totalProfitImpactYear > 0
              ? 'border-emerald-200 bg-emerald-50/60'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div
            className={`text-xs font-medium ${
              profit.totalProfitImpactYear > 0 ? 'text-emerald-800' : 'text-slate-500'
            }`}
          >
            Estimasi Impact Profit / Tahun
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              profit.totalProfitImpactYear > 0 ? 'text-emerald-900' : 'text-slate-900'
            }`}
          >
            {formatCompactCurrency(profit.totalProfitImpactYear, sym)}
          </div>
          <div
            className={`mt-2 text-xs tabular-nums ${
              profit.totalProfitImpactYear > 0 ? 'text-emerald-800' : 'text-slate-500'
            }`}
          >
            {profit.totalProfitImpactYear > 0
              ? `${formatCompactCurrency(profit.totalProfitImpactMonth, sym)}/bln · Payback ${
                  profit.paybackMonths > 0 ? `${profit.paybackMonths} bln` : '—'
                }`
              : 'Belum ada pengukuran Before & Achievement'}
          </div>
        </div>
      </section>

      {/* Main Split: Chart + Decision & Profit Assumptions */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-stretch">
        <div className="xl:col-span-7 flex flex-col rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Perbandingan Dekidaka Pitch (Before, Target & Achievement)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tersinkron otomatis dari Konfirmasi CT, Snapshot, dan Analisa Detail (Halaman 15–16)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap"
            >
              Buka detail analisa <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 20, right: 24, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  domain={[0, (max: number) => Math.ceil((Math.max(max, outline.taktTimeSec, 40) + 20) / 10) * 10]}
                  unit="s"
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${Number(value).toFixed(2)} sec/pcs`,
                    String(name),
                  ]}
                  contentStyle={{
                    borderRadius: '6px',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <Bar dataKey="BCT" stackId="a" fill="#0ea5e9" name="BCT" maxBarSize={92} />
                <Bar dataKey="ChangeOver" stackId="a" fill="#10b981" name="Change Over" maxBarSize={92} />
                <Bar dataKey="Incidental" stackId="a" fill="#f97316" name="Incidental Work" maxBarSize={92} />
                <Bar dataKey="DownTime" stackId="a" fill="#ec4899" name="Down Time" maxBarSize={92} />
                {outline.taktTimeSec > 0 && (
                  <ReferenceLine
                    y={outline.taktTimeSec}
                    stroke="#dc2626"
                    strokeWidth={2}
                    label={{
                      value: `TT: ${outline.taktTimeSec}`,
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

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0ea5e9]" /> BCT
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#10b981]" /> Change Over (Dandori)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#f97316]" /> Incidental Work
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#ec4899]" /> Down Time
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-[#dc2626]" /> Takt Time
            </span>
          </div>
        </div>

        {/* Profit Calculator Panel */}
        <div className="xl:col-span-5 flex flex-col rounded-lg border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kalkulator Impact Profit Perusahaan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sesuaikan tarif lembur, margin produk, dan biaya kaizen untuk menghitung ROI aktual
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-600">Upah / OT per Jam ({sym})</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={data.profit.laborRatePerHour}
                onChange={(e) =>
                  onUpdateProfit({
                    ...data.profit,
                    laborRatePerHour: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-right text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-600">Margin / pcs ({sym})</span>
              <input
                type="number"
                min={0}
                step={500}
                value={data.profit.marginPerPcs}
                onChange={(e) =>
                  onUpdateProfit({
                    ...data.profit,
                    marginPerPcs: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-right text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-600">Biaya Investasi Kaizen ({sym})</span>
              <input
                type="number"
                min={0}
                step={1000000}
                value={data.profit.kaizenInvestmentCost}
                onChange={(e) =>
                  onUpdateProfit({
                    ...data.profit,
                    kaizenInvestmentCost: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-right text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-600">Mata Uang</span>
              <select
                value={data.profit.currencySymbol}
                onChange={(e) =>
                  onUpdateProfit({ ...data.profit, currencySymbol: e.target.value })
                }
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-sm"
              >
                <option value="Rp">Rp (IDR)</option>
                <option value="$">$ (USD)</option>
                <option value="¥">¥ (JPY)</option>
              </select>
            </label>
          </div>

          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-200 text-xs">
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Penghematan Waktu / pcs</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {profit.savedSecPerPcs.toFixed(2)} sec/pcs
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Penghematan Man-Hour / Bulan</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {profit.savedManHoursMonth.toLocaleString('id-ID')} jam
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Saving Biaya OT / Bulan</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {formatCurrency(profit.overtimeCostSavingMonth, sym)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Potensi Output Tambahan / Bulan</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                +{profit.extraOutputPcsMonth.toLocaleString('id-ID')} pcs
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Tambahan Margin / Bulan</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                {formatCurrency(profit.extraMarginMonth, sym)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5 text-sm font-semibold">
              <span className="text-slate-900">ROI Tahunan (vs Investasi)</span>
              <span className="font-mono tabular-nums text-emerald-700">
                {profit.roiPct > 0 ? `${profit.roiPct}%` : '—'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Auto Diagnosis & Standardized Workflow Jump Grid */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Diagnosa Otomatis Standar Kerja (Sheet 6)
            </h2>
            <p className="mt-0.5 text-sm font-medium text-sky-800">{decisionLabel}</p>
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            AVG Productivity: <strong className="font-mono text-slate-900">{monitoring.avgProductivityBefore}</strong> →{' '}
            <strong className="font-mono text-emerald-700">{monitoring.avgProductivityProgress}</strong> Man-sec/pcs
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {workflowSteps.map((step) => (
            <button
              key={step.code}
              type="button"
              onClick={() => onNavigate(step.target)}
              className="group flex items-center justify-between rounded-md border border-slate-200 bg-slate-50/50 px-4 py-3 text-left hover:border-slate-300 hover:bg-slate-50 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-mono text-slate-500">{step.code}</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                  {step.label}
                </div>
                <div className="mt-0.5 text-xs text-slate-600 truncate tabular-nums">
                  {step.metric}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-slate-800 shrink-0 ml-2" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
