import React, { useState } from 'react';
import { X } from 'lucide-react';

interface NewLineModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (params: {
    lineName: string;
    productFamily: string;
    monthLabel: string;
    groupName: string;
    picName: string;
    workingDays: number;
    netWorkingSec: number;
    mpCount: number;
    offLineMp: number;
    leaderMp: number;
    posCount: number;
  }) => void;
}

const MONTH_NAMES_ID = [
  'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
  'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER',
];

function getCurrentMonthPlaceholder(): string {
  const now = new Date();
  return `${MONTH_NAMES_ID[now.getMonth()]} ${now.getFullYear()}`;
}

export function NewLineModal({ open, onClose, onCreate }: NewLineModalProps) {
  const [lineName, setLineName] = useState('');
  const [productFamily, setProductFamily] = useState('');
  const [monthLabel, setMonthLabel] = useState('');
  const [groupName, setGroupName] = useState('A');
  const [picName, setPicName] = useState('');
  const [workingDays, setWorkingDays] = useState(20);
  const [netWorkingSec, setNetWorkingSec] = useState(28200);
  const [mpCount, setMpCount] = useState(3);
  const [offLineMp, setOffLineMp] = useState(0);
  const [leaderMp, setLeaderMp] = useState(0.5);
  const [posCount, setPosCount] = useState(3);
  const [error, setError] = useState('');

  if (!open) return null;

  const totalMp = Number((Math.max(0, mpCount) + Math.max(0, offLineMp) + Math.max(0, leaderMp)).toFixed(2));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lineName.trim()) {
      setError('Nama line wajib diisi.');
      return;
    }
    if (workingDays < 1 || netWorkingSec < 60) {
      setError('Hari kerja dan waktu kerja harus bernilai positif.');
      return;
    }
    if (totalMp <= 0) {
      setError('Total Man Power (In-Line / Off-Line / Leader) harus lebih dari 0.');
      return;
    }
    onCreate({
      lineName,
      productFamily,
      monthLabel,
      groupName,
      picName,
      workingDays,
      netWorkingSec,
      mpCount: Math.max(0, mpCount),
      offLineMp: Math.max(0, offLineMp),
      leaderMp: Math.max(0, leaderMp),
      posCount,
    });
    setLineName('');
    setProductFamily('');
    setMonthLabel('');
    setPicName('');
    setMpCount(3);
    setOffLineMp(0);
    setLeaderMp(0.5);
    setPosCount(3);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-line-title"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 kca-scroll">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="new-line-title" className="text-base font-bold text-slate-900">
            Tambah Line Manufaktur Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">Nama Line *</span>
              <input
                type="text"
                value={lineName}
                onChange={(e) => {
                  setLineName(e.target.value);
                  setError('');
                }}
                placeholder="Contoh: MACHINING CNC LINE 1"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                required
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Jenis Produk / Model</span>
              <input
                type="text"
                value={productFamily}
                onChange={(e) => setProductFamily(e.target.value)}
                placeholder="Shaft Gear / Bracket"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Periode Bulan</span>
              <input
                type="text"
                value={monthLabel}
                onChange={(e) => setMonthLabel(e.target.value)}
                placeholder={`Contoh: ${getCurrentMonthPlaceholder()}`}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">PIC / Leader</span>
              <input
                type="text"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                placeholder="Nama Engineer"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Grup Shift</span>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Hari Kerja / Bulan</span>
              <input
                type="number"
                min={1}
                max={31}
                value={workingDays}
                onChange={(e) => setWorkingDays(Number(e.target.value) || 20)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Waktu Kerja / Shift (detik)</span>
              <input
                type="number"
                min={60}
                step={60}
                value={netWorkingSec}
                onChange={(e) => setNetWorkingSec(Number(e.target.value) || 28200)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </label>

            {/* Struktur Man Power matching Sheet 04 Layout & Staff */}
            <div className="sm:col-span-2 rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Struktur Man Power (Shift 1)</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  Grand Total: {totalMp.toFixed(2)} org
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">MP In-Line</span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={mpCount}
                    onChange={(e) => setMpCount(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">MP Off-Line</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={offLineMp}
                    onChange={(e) => setOffLineMp(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">Leader</span>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={leaderMp}
                    onChange={(e) => setLeaderMp(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </label>
              </div>
              <p className="text-[10px] text-slate-500">
                Nilai In-Line, Off-Line, &amp; Leader otomatis terhubung ke halaman 04 Layout &amp; Staff dan 13 Monitoring 12.A (bisa diubah kapan saja).
              </p>
            </div>

            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">Jumlah POS Konfirmasi CT</span>
              <input
                type="number"
                min={1}
                max={8}
                value={posCount}
                onChange={(e) => setPosCount(Number(e.target.value) || 3)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Buat Line
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
