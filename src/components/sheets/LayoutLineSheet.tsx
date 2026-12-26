import React, { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { KcaLineRecord, LayoutMachineNode, LineLayoutData } from '../../types/kca';
import { computeLineOutline } from '../../utils/kcaMath';
import { SheetHeader } from '../ui/SheetHeader';

interface LayoutLineSheetProps {
  record: KcaLineRecord;
  onUpdateLayout: (next: LineLayoutData) => void;
  onUpdateNetWorkingSec: (sec: number) => void;
  onUpdateWorkingDays: (days: number) => void;
}

export function LayoutLineSheet({
  record,
  onUpdateLayout,
  onUpdateNetWorkingSec,
  onUpdateWorkingDays,
}: LayoutLineSheetProps) {
  const data = record.data;
  const l = data.layout;
  const outline = computeLineOutline(data);

  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const getSvgCoords = (e: React.PointerEvent<SVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1000,
      y: ((e.clientY - rect.top) / rect.height) * 380,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGGElement>, node: LayoutMachineNode) => {
    e.stopPropagation();
    const coords = getSvgCoords(e);
    setDraggingId(node.id);
    setSelectedId(node.id);
    setDragOffset({ x: coords.x - node.x, y: coords.y - node.y });
    (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId) return;
    const coords = getSvgCoords(e);
    const nx = Math.max(8, Math.min(920, Math.round(coords.x - dragOffset.x)));
    const ny = Math.max(8, Math.min(320, Math.round(coords.y - dragOffset.y)));
    onUpdateLayout({
      ...l,
      nodes: l.nodes.map((n) => (n.id === draggingId ? { ...n, x: nx, y: ny } : n)),
    });
  };

  const handlePointerUp = () => setDraggingId(null);

  const handleAddNode = (kind: LayoutMachineNode['kind']) => {
    const label =
      kind === 'operator'
        ? `OP ${l.nodes.filter((n) => n.kind === 'operator').length + 1}`
        : kind === 'wip'
        ? 'WIP'
        : 'Mesin Baru';
    const node: LayoutMachineNode = {
      id: `n-${Date.now()}`,
      name: label,
      kind,
      x: 120,
      y: 220,
      w: kind === 'operator' ? 42 : kind === 'wip' ? 70 : 88,
      h: kind === 'operator' ? 42 : kind === 'wip' ? 44 : 80,
      shift: 'day',
    };
    onUpdateLayout({ ...l, nodes: [...l.nodes, node] });
    setSelectedId(node.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    onUpdateLayout({ ...l, nodes: l.nodes.filter((n) => n.id !== selectedId) });
    setSelectedId(null);
  };

  const selectedNode = l.nodes.find((n) => n.id === selectedId);

  return (
    <div className="space-y-5 kca-sheet-page">
      <SheetHeader
        sheetCode="HALAMAN 4 · 2. OUTLINE LINE"
        title="Outline of the Target Line — Layout & Posisi Operator"
        subtitle="Geser mesin, WIP, dan posisi operator langsung di peta line. Perubahan working time & hari kerja otomatis memperbarui Takt Time seluruh sheet."
        lineName={record.lineName}
        dateLabel={l.layoutDate}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleAddNode('machine')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3 w-3" /> Mesin
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('wip')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3 w-3" /> WIP
            </button>
            <button
              type="button"
              onClick={() => handleAddNode('operator')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3 w-3" /> Operator
            </button>
          </div>
        }
      />

      {/* Interactive SVG Layout Editor */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-semibold text-slate-800">Layout Line & Posisi Operator</span>
            <span>Material Flow →</span>
            <span>Klik & geser elemen untuk menyesuaikan layout line</span>
          </div>
          {selectedNode ? (
            <div className="flex items-center gap-2 no-print">
              <input
                type="text"
                value={selectedNode.name}
                onChange={(e) =>
                  onUpdateLayout({
                    ...l,
                    nodes: l.nodes.map((n) => (n.id === selectedNode.id ? { ...n, name: e.target.value } : n)),
                  })
                }
                className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleDeleteSelected}
                aria-label="Hapus elemen terpilih"
                className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-xs text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3 w-3" /> Hapus
              </button>
            </div>
          ) : null}
        </div>

        <div className="overflow-x-auto kca-scroll rounded border border-slate-300 bg-slate-50/40">
          <svg
            ref={svgRef}
            viewBox="0 0 1000 380"
            className="w-full min-w-[780px] h-auto touch-none select-none"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onClick={() => setSelectedId(null)}
          >
            <defs>
              <marker id="flowArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f172a" />
              </marker>
            </defs>
            {/* Subtle engineering grid */}
            <pattern id="grid20" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.6" />
            </pattern>
            <rect width="1000" height="380" fill="url(#grid20)" />

            {/* Top Material Flow Arrow */}
            <text x="580" y="22" fontSize="11" fill="#334155" fontWeight="600">Material flow</text>
            <line x1="580" y1="30" x2="780" y2="30" stroke="#0f172a" strokeWidth="2" markerEnd="url(#flowArr)" />

            {l.nodes.map((node) => {
              const isSelected = node.id === selectedId;
              const stroke = isSelected ? '#0284c7' : '#0f172a';
              const strokeW = isSelected ? 2.5 : 1.5;

              if (node.kind === 'operator') {
                const cx = node.x + node.w / 2;
                const cy = node.y + node.h / 2;
                return (
                  <g
                    key={node.id}
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => handlePointerDown(e, node)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(node.id);
                    }}
                  >
                    <circle cx={cx} cy={cy} r={16} fill="#ffffff" stroke={stroke} strokeWidth={strokeW} />
                    <path d={`M ${cx - 24} ${cy + 22} Q ${cx} ${cy + 34} ${cx + 24} ${cy + 22}`} fill="none" stroke={stroke} strokeWidth={1.5} />
                    <text x={cx} y={cy + 4} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0f172a">
                      {node.name}
                    </text>
                  </g>
                );
              }

              const fill =
                node.kind === 'wip'
                  ? '#fef9c3'
                  : node.kind === 'fg'
                  ? '#d1fae5'
                  : node.kind === 'inspector'
                  ? '#e0f2fe'
                  : node.kind === 'bench'
                  ? '#f1f5f9'
                  : '#ffffff';

              return (
                <g
                  key={node.id}
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => handlePointerDown(e, node)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(node.id);
                  }}
                >
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.w}
                    height={node.h}
                    rx={2}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeW}
                  />
                  <text
                    x={node.x + node.w / 2}
                    y={node.y + node.h / 2 + 3}
                    textAnchor="middle"
                    fontSize={node.w < 55 ? '8.5' : '10'}
                    fontWeight="600"
                    fill="#0f172a"
                  >
                    {node.name.length > 18 ? `${node.name.slice(0, 16)}…` : node.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Bottom Takt Time & Manpower Table matching PDF Page 4 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <table className="w-full border-collapse text-xs">
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="px-3 py-2 font-medium text-slate-700 bg-slate-50 w-44">Working Time / shift</td>
                <td className="px-2 py-1">
                  <input
                    type="number"
                    min={60}
                    value={data.kanbanParams.netWorkingSec}
                    onChange={(e) => onUpdateNetWorkingSec(Math.max(60, Number(e.target.value) || 28200))}
                    className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs"
                  />
                </td>
                <td className="px-3 py-2 text-slate-500 w-24">Sec</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium text-slate-700 bg-slate-50">Prod. Qty (Bulanan)</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">{outline.monthlyProdQty.toLocaleString('id-ID')}</td>
                <td className="px-3 py-2 text-slate-500">pcs/bulan</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium text-slate-700 bg-slate-50">Prod. Qty (Harian)</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">{outline.dailyProdQty}</td>
                <td className="px-3 py-2 text-slate-500">pcs/shift</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium text-slate-700 bg-slate-50">Jumlah Hari Kerja</td>
                <td className="px-2 py-1">
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={data.kanbanParams.workingDays}
                    onChange={(e) => onUpdateWorkingDays(Math.max(1, Number(e.target.value) || 20))}
                    className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs"
                  />
                </td>
                <td className="px-3 py-2 text-slate-500">Hari</td>
              </tr>
              <tr className="bg-yellow-100/90">
                <td className="px-3 py-2.5 font-bold text-slate-900">Takt Time</td>
                <td className="px-3 py-2.5 text-right font-mono text-base font-bold tabular-nums text-slate-900">
                  {outline.taktTimeSec.toFixed(1)}
                </td>
                <td className="px-3 py-2.5 font-semibold text-slate-700">Sec</td>
              </tr>
            </tbody>
          </table>
          <div className="border-t border-slate-200 px-3 py-2 text-[11px] text-slate-600 bg-slate-50">
            *Takt Time (Sec) = Working Time (Sec) / Daily Prod. Qty
          </div>
        </div>

        <div className="lg:col-span-6 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                <th className="px-3 py-2 text-left">No. of the Line-staff</th>
                <th className="px-3 py-2 text-right">1st Shift (Group 1)</th>
                <th className="px-3 py-2 text-right">2nd Shift (Group 2)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="px-3 py-2 font-medium text-slate-700">In Line</td>
                <td className="p-1">
                  <input type="number" step={0.5} min={0} value={l.inLineShift1} onChange={(e) => onUpdateLayout({ ...l, inLineShift1: Math.max(0, Number(e.target.value) || 0) })} className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs" />
                </td>
                <td className="p-1">
                  <input type="number" step={0.5} min={0} value={l.inLineShift2} onChange={(e) => onUpdateLayout({ ...l, inLineShift2: Math.max(0, Number(e.target.value) || 0) })} className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs" />
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium text-slate-700">Off Line</td>
                <td className="p-1">
                  <input type="number" step={0.01} min={0} value={l.offLineShift1} onChange={(e) => onUpdateLayout({ ...l, offLineShift1: Math.max(0, Number(e.target.value) || 0) })} className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs" />
                </td>
                <td className="p-1">
                  <input type="number" step={0.01} min={0} value={l.offLineShift2} onChange={(e) => onUpdateLayout({ ...l, offLineShift2: Math.max(0, Number(e.target.value) || 0) })} className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs" />
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium text-slate-700">Leader</td>
                <td className="p-1">
                  <input type="number" step={0.1} min={0} value={l.leaderShift1} onChange={(e) => onUpdateLayout({ ...l, leaderShift1: Math.max(0, Number(e.target.value) || 0) })} className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs" />
                </td>
                <td className="p-1">
                  <input type="number" step={0.1} min={0} value={l.leaderShift2} onChange={(e) => onUpdateLayout({ ...l, leaderShift2: Math.max(0, Number(e.target.value) || 0) })} className="kca-input-cell w-full rounded px-2 py-1 text-right text-xs" />
                </td>
              </tr>
              <tr className="bg-slate-50 font-semibold">
                <td className="px-3 py-2">Sub Total</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{outline.subTotalShift1}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{outline.subTotalShift2}</td>
              </tr>
              <tr className="bg-lime-100 font-bold text-slate-900">
                <td className="px-3 py-2.5">Grand Total</td>
                <td colSpan={2} className="px-3 py-2.5 text-right font-mono text-base tabular-nums">
                  {outline.grandTotalMp} Person
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
