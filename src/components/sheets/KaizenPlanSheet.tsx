import React, { useState } from 'react';
import { ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import type { ForecastItem, KaizenActionItem, KaizenPlanData, KcaLineRecord } from '../../types/kca';
import { computeKaizenDecision, roundTo } from '../../utils/kcaMath';
import { SheetHeader } from '../ui/SheetHeader';

interface KaizenPlanSheetProps {
  record: KcaLineRecord;
  onUpdatePlan: (next: KaizenPlanData) => void;
  onApplyForecastToKanban?: (qtyMonth: number, label: string) => void;
}

function ProgressCircle({
  value,
  onClick,
}: {
  value: 0 | 25 | 50 | 75 | 100;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Progress ${value}% (klik untuk ubah)`}
      aria-label={`Ubah progress (${value}%)`}
      className="mx-auto flex items-center justify-center rounded-full p-0.5 hover:bg-slate-100"
    >
      <svg width="24" height="24" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
        <line x1="12" y1="2" x2="12" y2="22" stroke="#94a3b8" strokeWidth="0.7" />
        <line x1="2" y1="12" x2="22" y2="12" stroke="#94a3b8" strokeWidth="0.7" />
        {value === 25 ? (
          <path d="M12,12 L12,2 A10,10 0 0,1 22,12 Z" fill="#0ea5e9" />
        ) : value === 50 ? (
          <path d="M12,12 L12,2 A10,10 0 0,1 12,22 Z" fill="#0ea5e9" />
        ) : value === 75 ? (
          <path d="M12,12 L12,2 A10,10 0 1,1 2,12 Z" fill="#0ea5e9" />
        ) : value === 100 ? (
          <circle cx="12" cy="12" r="9" fill="#10b981" />
        ) : null}
      </svg>
    </button>
  );
}

const PROGRESS_CYCLE: (0 | 25 | 50 | 75 | 100)[] = [0, 25, 50, 75, 100];

export function KaizenPlanSheet({
  record,
  onUpdatePlan,
  onApplyForecastToKanban,
}: KaizenPlanSheetProps) {
  const plan = record.data.kaizenPlan;
  const decision = computeKaizenDecision(record.data);
  const [forecastAppliedMsg, setForecastAppliedMsg] = useState<string>('');

  const handleAddAction = (category: KaizenActionItem['category']) => {
    onUpdatePlan({
      ...plan,
      actions: [
        ...plan.actions,
        {
          id: `kz-${Date.now()}`,
          category,
          process: 'POS 1',
          problem: '',
          kaizen: '',
          pic: record.picName,
          schedule: '',
          effect: '',
          progress: 0,
        },
      ],
    });
  };

  const handleActionChange = (
    id: string,
    field: keyof KaizenActionItem,
    value: string | number
  ) => {
    onUpdatePlan({
      ...plan,
      actions: plan.actions.map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    });
  };

  const handleDeleteAction = (id: string) => {
    onUpdatePlan({
      ...plan,
      actions: plan.actions.filter((a) => a.id !== id),
    });
  };

  const handleAddForecast = () => {
    const qtyMonth = Math.max(
      1,
      record.data.parts.reduce((sum, p) => sum + p.qtyProdMonth, 0) || 1000
    );
    const { netWorkingSec, workingDays } = record.data.kanbanParams;
    const ttSec = roundTo((netWorkingSec * workingDays) / qtyMonth, 1);
    onUpdatePlan({
      ...plan,
      forecasts: [
        ...plan.forecasts,
        {
          id: `f-${Date.now().toString(36)}`,
          nMonth: `Bulan +${plan.forecasts.length + 1}`,
          qtyMonth,
          ttSec,
        },
      ],
    });
  };

  const handleForecastChange = (
    id: string,
    field: keyof ForecastItem,
    value: string | number
  ) => {
    const { netWorkingSec, workingDays } = record.data.kanbanParams;
    onUpdatePlan({
      ...plan,
      forecasts: plan.forecasts.map((f) => {
        if (f.id !== id) return f;
        const next: ForecastItem = { ...f, [field]: value } as ForecastItem;
        if (field === 'qtyMonth') {
          const qty = Math.max(0, Number(value) || 0);
          next.ttSec = qty > 0 ? roundTo((netWorkingSec * workingDays) / qty, 1) : 0;
        }
        return next;
      }),
    });
  };

  const handleDeleteForecast = (id: string) => {
    onUpdatePlan({
      ...plan,
      forecasts: plan.forecasts.filter((f) => f.id !== id),
    });
  };

  const renderActionTable = (
    title: string,
    category: KaizenActionItem['category'],
    activeHighlight: boolean
  ) => {
    const items = plan.actions.filter((a) => a.category === category);
    return (
      <div className={`rounded-lg border p-3.5 ${activeHighlight ? 'border-emerald-500 bg-emerald-50/20' : 'border-slate-200 bg-white'}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={() => handleAddAction(category)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 no-print"
          >
            <Plus className="h-3 w-3" /> Baris
          </button>
        </div>
        <div className="overflow-x-auto kca-scroll">
          <table className="w-full min-w-[600px] border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                <th className="border-r border-slate-200 px-1.5 py-1.5 w-8">No</th>
                <th className="border-r border-slate-200 px-1.5 py-1.5 w-24 text-left">Process</th>
                <th className="border-r border-slate-200 px-1.5 py-1.5 text-left">Problem</th>
                <th className="border-r border-slate-200 px-1.5 py-1.5 text-left">Kaizen</th>
                <th className="border-r border-slate-200 px-1.5 py-1.5 w-24 text-left">PIC</th>
                <th className="border-r border-slate-200 px-1.5 py-1.5 w-20 text-left">Sch.</th>
                <th className="border-r border-slate-200 px-1.5 py-1.5 w-28 text-left">Effect</th>
                <th className="border-r border-slate-200 px-1.5 py-1.5 w-14 text-center">Prog.</th>
                <th className="w-7 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-3 text-center text-slate-400">
                    Belum ada rencana kaizen pada kategori ini.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={item.id} className="bg-white">
                    <td className="border-r border-slate-200 px-1.5 py-1 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input type="text" value={item.process} onChange={(e) => handleActionChange(item.id, 'process', e.target.value)} className="w-full px-1 py-1 focus:bg-yellow-50 focus:outline-none" />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input type="text" value={item.problem} onChange={(e) => handleActionChange(item.id, 'problem', e.target.value)} className="w-full px-1 py-1 focus:bg-yellow-50 focus:outline-none" />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input type="text" value={item.kaizen} onChange={(e) => handleActionChange(item.id, 'kaizen', e.target.value)} className="w-full px-1 py-1 focus:bg-yellow-50 focus:outline-none" />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input type="text" value={item.pic} onChange={(e) => handleActionChange(item.id, 'pic', e.target.value)} className="w-full px-1 py-1 focus:bg-yellow-50 focus:outline-none" />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input type="text" value={item.schedule} onChange={(e) => handleActionChange(item.id, 'schedule', e.target.value)} className="w-full px-1 py-1 focus:bg-yellow-50 focus:outline-none" />
                    </td>
                    <td className="border-r border-slate-200 p-0.5">
                      <input type="text" value={item.effect} onChange={(e) => handleActionChange(item.id, 'effect', e.target.value)} className="w-full px-1 py-1 focus:bg-yellow-50 focus:outline-none" />
                    </td>
                    <td className="border-r border-slate-200 p-0.5 text-center">
                      <ProgressCircle
                        value={item.progress}
                        onClick={() => {
                          const nextIdx = (PROGRESS_CYCLE.indexOf(item.progress) + 1) % PROGRESS_CYCLE.length;
                          handleActionChange(item.id, 'progress', PROGRESS_CYCLE[nextIdx]);
                        }}
                      />
                    </td>
                    <td className="text-center no-print">
                      <button type="button" onClick={() => handleDeleteAction(item.id)} aria-label="Hapus item kaizen" className="p-1 text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 12 · 6. KAIZEN FLOWCHART (STD)"
        title="Kaizen Berdasarkan Standar Kerja (Productivity)"
        subtitle="Flowchart keputusan otomatis berdasarkan perbandingan Dekidaka Pitch (DP), Takt Time (TT), dan Bottleneck CT (BCT)."
        lineName={record.lineName}
        dateLabel={plan.date}
        showManualLegend={false}
      />

      {/* Prerequisite Check Bar matching PDF Page 12 */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
        {(
          [
            ['checkMaintained', 'Apakah Dekidaka dan SWC di maintain?'],
            ['checkSwcActual', 'Apakah SWC sesuai Actual?'],
            ['checkReasonWritten', 'Apakah Alasan Dekidaka tidak tercapai ditulis?'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={plan[key]}
              onChange={(e) => onUpdatePlan({ ...plan, [key]: e.target.checked })}
              className="h-4 w-4 accent-sky-700"
            />
            <span className="font-medium text-slate-800">{label}</span>
          </label>
        ))}
      </div>

      {/* Main Flowchart Split */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Current Condition + Decision Indicators */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-lg border border-slate-300 bg-white p-4">
            <div className="border-b border-slate-200 pb-2 text-sm font-bold text-slate-900">
              Current Condition
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700">1.1 Dekidaka Pitch (DP) Current</span>
                <span className="rounded bg-yellow-100 px-2 py-0.5 font-mono font-bold tabular-nums text-slate-900">
                  {decision.dpCurrent.toFixed(1)} sec/pcs
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700">1.2 TT</span>
                <span className="rounded bg-yellow-100 px-2 py-0.5 font-mono font-bold tabular-nums text-slate-900">
                  {decision.ttCurrent.toFixed(1)} sec/pcs
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700">1.3 BCT</span>
                <span className="rounded bg-yellow-100 px-2 py-0.5 font-mono font-bold tabular-nums text-slate-900">
                  {decision.bctCurrent.toFixed(1)} sec/pcs
                </span>
              </div>
            </div>

            {/* Auto-Evaluated Decision Gate */}
            <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-xs font-semibold">
              <div className="flex items-center justify-between">
                <span className={decision.isDpAboveTt ? 'text-sky-900' : 'text-slate-400'}>DP &gt; TT</span>
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded border ${decision.isDpAboveTt ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white'}`}>
                  {decision.isDpAboveTt ? <Check className="h-3.5 w-3.5" /> : null}
                </span>
              </div>
              <div className="flex items-center justify-between pl-4">
                <span className={decision.isDpAboveTt && decision.isBctAboveTt ? 'text-sky-900' : 'text-slate-400'}>BCT &gt; TT</span>
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded border ${decision.isDpAboveTt && decision.isBctAboveTt ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white'}`}>
                  {decision.isDpAboveTt && decision.isBctAboveTt ? <Check className="h-3.5 w-3.5" /> : null}
                </span>
              </div>
              <div className="flex items-center justify-between pl-4">
                <span className={decision.isDpAboveTt && !decision.isBctAboveTt ? 'text-sky-900' : 'text-slate-400'}>BCT &lt; TT</span>
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded border ${decision.isDpAboveTt && !decision.isBctAboveTt ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white'}`}>
                  {decision.isDpAboveTt && !decision.isBctAboveTt ? <Check className="h-3.5 w-3.5" /> : null}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className={!decision.isDpAboveTt ? 'text-emerald-900' : 'text-slate-400'}>DP &lt; TT</span>
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded border ${!decision.isDpAboveTt ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white'}`}>
                  {!decision.isDpAboveTt ? <Check className="h-3.5 w-3.5" /> : null}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-xs font-bold text-slate-800">Quantity Forecast</div>
              <button
                type="button"
                onClick={handleAddForecast}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 no-print"
              >
                <Plus className="h-3 w-3" /> Tambah
              </button>
            </div>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-1 px-1 text-left">N Month</th>
                  <th className="py-1 px-1 text-right w-20">Qty/Bln</th>
                  <th className="py-1 px-1 text-right w-14">TT (s)</th>
                  {onApplyForecastToKanban ? (
                    <th className="py-1 px-1 text-right w-20 no-print">Kanban</th>
                  ) : null}
                  <th className="w-6 no-print"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {plan.forecasts.length === 0 ? (
                  <tr>
                    <td colSpan={onApplyForecastToKanban ? 5 : 4} className="py-3 text-center font-sans text-slate-400">
                      Belum ada forecast. Klik &ldquo;+ Tambah&rdquo;.
                    </td>
                  </tr>
                ) : (
                  plan.forecasts.map((f) => (
                    <tr key={f.id}>
                      <td className="p-0.5">
                        <input
                          type="text"
                          value={f.nMonth}
                          onChange={(e) => handleForecastChange(f.id, 'nMonth', e.target.value)}
                          className="w-full rounded px-1 py-1 font-sans text-xs text-slate-800 focus:bg-yellow-50 focus:outline-none"
                        />
                      </td>
                      <td className="p-0.5">
                        <input
                          type="number"
                          min={0}
                          value={f.qtyMonth}
                          onChange={(e) =>
                            handleForecastChange(f.id, 'qtyMonth', Math.max(0, Number(e.target.value) || 0))
                          }
                          className="kca-input-cell w-full rounded px-1 py-1 text-right text-xs"
                        />
                      </td>
                      <td className="p-0.5">
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={f.ttSec}
                          onChange={(e) =>
                            handleForecastChange(f.id, 'ttSec', Math.max(0, Number(e.target.value) || 0))
                          }
                          className="kca-input-cell w-full rounded px-1 py-1 text-right text-xs"
                        />
                      </td>
                      {onApplyForecastToKanban ? (
                        <td className="p-0.5 text-right no-print">
                          <button
                            type="button"
                            disabled={f.qtyMonth <= 0}
                            onClick={() => {
                              onApplyForecastToKanban(f.qtyMonth, f.nMonth);
                              setForecastAppliedMsg(
                                `Qty ${f.qtyMonth.toLocaleString('id-ID')} (${f.nMonth}) diterapkan proporsional ke PI Kanban (01).`
                              );
                            }}
                            title="Terapkan Qty/Bln ini secara proporsional ke 01 PI Kanban"
                            className="inline-flex items-center gap-0.5 rounded border border-sky-300 bg-sky-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-40 whitespace-nowrap"
                          >
                            <ArrowRight className="h-2.5 w-2.5" /> Kanban
                          </button>
                        </td>
                      ) : null}
                      <td className="text-center no-print">
                        <button
                          type="button"
                          onClick={() => handleDeleteForecast(f.id)}
                          aria-label={`Hapus forecast ${f.nMonth}`}
                          className="p-0.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {forecastAppliedMsg ? (
              <div className="mt-2 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-900">
                {forecastAppliedMsg}
              </div>
            ) : null}
            <p className="mt-2 text-[10px] text-slate-500">
              TT otomatis dihitung dari (Net Work × Hari Kerja) ÷ Qty/Bln. Klik &ldquo;→ Kanban&rdquo; untuk membagi Qty/Bln ke 01 PI Kanban sesuai rasio part aktif.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
            <div className="font-bold text-slate-800 mb-2">2. Reduce MP — Total Waiting Time</div>
            <label className="flex items-center justify-between gap-2">
              <span className="text-slate-600">Σ Waiting Time (sec)</span>
              <input
                type="number"
                min={0}
                value={plan.totalWaitingTimeSec}
                onChange={(e) => onUpdatePlan({ ...plan, totalWaitingTimeSec: Math.max(0, Number(e.target.value) || 0) })}
                className="kca-input-cell w-24 rounded px-2 py-1 text-right"
              />
            </label>
          </div>
        </div>

        {/* Right: Action Plans */}
        <div className="xl:col-span-8 space-y-4">
          <div className="rounded-md bg-emerald-500/90 px-4 py-2 text-sm font-bold text-white">
            Meningkatkan Output (Mengurangi OT)
          </div>
          {renderActionTable(
            'Mengurangi Bottle Neck CT / MCT',
            'bottleneck',
            decision.recommendedPath === 'reduce_bottleneck_and_loss'
          )}
          {renderActionTable(
            'Mengurangi Loss Time (Schedule & Un-schedule Stop)',
            'losstime',
            decision.isDpAboveTt
          )}
          {renderActionTable(
            'Kaizen dengan Penambahan MP (Opsional)',
            'addmp',
            false
          )}
          {renderActionTable(
            'Pengurangan MP (Jika DP < TT & Σ Waiting > TT)',
            'reducemp',
            decision.recommendedPath === 'reduce_mp'
          )}
        </div>
      </div>
    </div>
  );
}
