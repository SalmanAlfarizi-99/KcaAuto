import React from 'react';
import { Download, Printer } from 'lucide-react';

interface SheetHeaderProps {
  sheetCode: string;
  title: string;
  subtitle?: string;
  lineName: string;
  dateLabel?: string;
  showManualLegend?: boolean;
  onExportCsv?: () => void;
  actions?: React.ReactNode;
}

export function SheetHeader({
  sheetCode,
  title,
  subtitle,
  lineName,
  dateLabel,
  showManualLegend = true,
  onExportCsv,
  actions,
}: SheetHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-mono font-semibold text-slate-700">{sheetCode}</span>
          <span aria-hidden="true">·</span>
          <span>{lineName}</span>
          {dateLabel ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{dateLabel}</span>
            </>
          ) : null}
        </div>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {title}
        </h1>
        {subtitle ? <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p> : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
        {showManualLegend ? (
          <div className="flex items-center gap-2 pr-2 text-xs text-slate-600">
            <span className="inline-block h-3.5 w-5 border border-yellow-500 bg-yellow-50" aria-hidden="true" />
            <span className="whitespace-nowrap">Sel input manual</span>
          </div>
        ) : null}
        {actions}
        {onExportCsv ? (
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="h-3.5 w-3.5" />
          Cetak
        </button>
      </div>
    </div>
  );
}
