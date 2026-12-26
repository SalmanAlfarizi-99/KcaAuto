import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { KcaLineRecord } from '../types/kca';

interface EditLineModalProps {
  open: boolean;
  record: KcaLineRecord | null;
  onClose: () => void;
  onSaveMeta: (updates: {
    lineName: string;
    productFamily: string;
    monthLabel: string;
    groupName: string;
    picName: string;
    revisionDate: string;
    workingDays: number;
    netWorkingSec: number;
  }) => void;
  onResetLineData: () => void;
}

export function EditLineModal({
  open,
  record,
  onClose,
  onSaveMeta,
  onResetLineData,
}: EditLineModalProps) {
  const [lineName, setLineName] = useState('');
  const [productFamily, setProductFamily] = useState('');
  const [monthLabel, setMonthLabel] = useState('');
  const [groupName, setGroupName] = useState('');
  const [picName, setPicName] = useState('');
  const [revisionDate, setRevisionDate] = useState('');
  const [workingDays, setWorkingDays] = useState(20);
  const [netWorkingSec, setNetWorkingSec] = useState(28200);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (open && record) {
      setLineName(record.lineName);
      setProductFamily(record.productFamily);
      setMonthLabel(record.monthLabel);
      setGroupName(record.groupName);
      setPicName(record.picName);
      setRevisionDate(record.data.revisionDate);
      setWorkingDays(record.data.kanbanParams.workingDays);
      setNetWorkingSec(record.data.kanbanParams.netWorkingSec);
      setConfirmReset(false);
    }
  }, [open, record]);

  if (!open || !record) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lineName.trim()) return;
    onSaveMeta({
      lineName: lineName.trim().toUpperCase(),
      productFamily: productFamily.trim() || 'General Manufacturing',
      monthLabel: monthLabel.trim().toUpperCase() || record.monthLabel,
      groupName: groupName.trim() || 'A',
      picName: picName.trim() || 'Leader / Engineer',
      revisionDate: revisionDate.trim() || new Date().toISOString().slice(0, 10),
      workingDays: Math.max(1, Math.min(31, Number(workingDays) || 20)),
      netWorkingSec: Math.max(60, Number(netWorkingSec) || 28200),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-line-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="edit-line-title" className="text-base font-bold text-slate-900">
              Pengaturan Line & Reset Data
            </h2>
            <p className="text-xs text-slate-500">
              Ubah identitas line, produk, periode, PIC, atau bersihkan data untuk mulai dari awal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">Nama Line</span>
              <input
                type="text"
                required
                value={lineName}
                onChange={(e) => setLineName(e.target.value)}
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-sm text-left"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Jenis / Family Produk</span>
              <input
                type="text"
                value={productFamily}
                onChange={(e) => setProductFamily(e.target.value)}
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-sm text-left"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Periode / Bulan</span>
              <input
                type="text"
                value={monthLabel}
                onChange={(e) => setMonthLabel(e.target.value)}
                placeholder="SEPTEMBER 2026"
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-sm text-left"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Group</span>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-sm text-left"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">PIC / Engineer</span>
              <input
                type="text"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-sm text-left"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Tanggal Revisi</span>
              <input
                type="text"
                value={revisionDate}
                onChange={(e) => setRevisionDate(e.target.value)}
                placeholder="2026-09-01"
                className="kca-input-cell mt-1 w-full rounded px-2.5 py-1.5 text-sm text-left"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Hari Kerja</span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={workingDays}
                  onChange={(e) => setWorkingDays(Number(e.target.value) || 20)}
                  className="kca-input-cell mt-1 w-full rounded px-2 py-1.5 text-sm text-right"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Net Work (s)</span>
                <input
                  type="number"
                  min={60}
                  value={netWorkingSec}
                  onChange={(e) => setNetWorkingSec(Number(e.target.value) || 28200)}
                  className="kca-input-cell mt-1 w-full rounded px-2 py-1.5 text-sm text-right"
                />
              </label>
            </div>
          </div>

          {/* Inline Reset Data Zone (no window.confirm) */}
          <div className="rounded-md border border-rose-200 bg-rose-50/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-rose-900">Mulai Ulang / Reset Data Line</div>
                <p className="text-[11px] text-rose-800/80">
                  Menghapus semua angka pengukuran, snapshot, kaizen sheet & foto, namun mempertahankan nama line dan struktur MP.
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Data
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetLineData();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                  >
                    Ya, Kosongkan Data
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
