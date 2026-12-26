import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Factory,
  GitBranch,
  Layers,
  LayoutDashboard,
  LineChart,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  Save,
  Settings2,
  Table2,
  Timer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { KcaLineRecord, SheetId } from './types/kca';
import { auth, signInWithGoogle, signOutUser, testConnection } from './lib/firebase';
import {
  deleteCloudLine,
  downloadJson,
  ensureUserProfile,
  isWorkspaceInitialized,
  listCloudLines,
  loadLocalLines,
  markWorkspaceInitialized,
  sanitizeId,
  saveCloudLine,
  saveLocalLines,
} from './lib/kcaRepository';
import {
  createBlankLineRecord,
  createTubeAssyLine3Seed,
  resetLineData,
} from './data/seedTubeAssyLine3';
import { applyForecastToKanban } from './utils/kcaMath';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { NewLineModal } from './components/NewLineModal';
import { EditLineModal } from './components/EditLineModal';
import { OverviewProfitSheet } from './components/sheets/OverviewProfitSheet';
import { KanbanSheet } from './components/sheets/KanbanSheet';
import { DekidakaSheet } from './components/sheets/DekidakaSheet';
import { SwctSheet } from './components/sheets/SwctSheet';
import { LayoutLineSheet } from './components/sheets/LayoutLineSheet';
import { RefCtSheet } from './components/sheets/RefCtSheet';
import { CtConfirmYamazumiSheet } from './components/sheets/CtConfirmYamazumiSheet';
import { DekidakaPitchSheet } from './components/sheets/DekidakaPitchSheet';
import { KaizenPlanSheet } from './components/sheets/KaizenPlanSheet';
import { SnapshotSheet } from './components/sheets/SnapshotSheet';
import { KaizenPlanSummarySheet } from './components/sheets/KaizenPlanSummarySheet';
import { KaizenPhotoSheet } from './components/sheets/KaizenPhotoSheet';
import { PitchAnalysisSheet } from './components/sheets/PitchAnalysisSheet';
import { MonitoringSheet } from './components/sheets/MonitoringSheet';

interface NavItem {
  id: SheetId;
  code: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', code: '00', label: 'Ringkasan & Profit', icon: LayoutDashboard },
  { id: 'kanban', code: '01', label: 'PI Kanban', icon: Table2 },
  { id: 'dekidaka', code: '02', label: 'Dekidaka Harian', icon: ClipboardCheck },
  { id: 'swct', code: '03', label: 'SWCT & Grafik', icon: Layers },
  { id: 'layout', code: '04', label: 'Layout & Staff', icon: Factory },
  { id: 'refCt', code: '05', label: 'CT Referensi', icon: BarChart3 },
  { id: 'ctConfirm', code: '06', label: 'Konfirmasi CT & Yamazumi', icon: Timer },
  { id: 'dekidakaPitch', code: '07', label: 'Dekidaka Pitch & Adj', icon: BarChart3 },
  { id: 'kaizenPlan', code: '08', label: 'Kaizen Flowchart (Std)', icon: GitBranch },
  { id: 'snapshot', code: '09', label: 'Snapshot Observasi', icon: Clock },
  { id: 'kaizenPlanSheet', code: '10', label: 'Kaizen Plan Sheet', icon: ListChecks },
  { id: 'kaizenSheet', code: '11', label: 'Kaizen Sheet (Foto)', icon: Camera },
  { id: 'analysis', code: '12', label: 'Analisa & Achievement', icon: BarChart3 },
  { id: 'monitoring', code: '13', label: 'Monitoring 12.A', icon: LineChart },
];

function normalizeLineRecord(rec: KcaLineRecord): KcaLineRecord {
  return {
    ...rec,
    data: {
      ...rec.data,
      kaizenItems: Array.isArray(rec.data?.kaizenItems) ? rec.data.kaizenItems : [],
    },
  };
}

function KcaApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [lines, setLines] = useState<KcaLineRecord[]>(() => {
    const saved = loadLocalLines().map(normalizeLineRecord);
    if (saved.length > 0) {
      markWorkspaceInitialized('demo');
      return saved;
    }
    if (isWorkspaceInitialized('demo')) {
      return [];
    }
    markWorkspaceInitialized('demo');
    return [createTubeAssyLine3Seed('demo')];
  });
  const [activeLineId, setActiveLineId] = useState<string>(() => lines[0]?.id ?? '');
  const [activeSheet, setActiveSheet] = useState<SheetId>('overview');
  const [focusedKaizenId, setFocusedKaizenId] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newLineOpen, setNewLineOpen] = useState(false);
  const [editLineOpen, setEditLineOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<KcaLineRecord | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [toast, setToast] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeRecord = lines.find((l) => l.id === activeLineId) ?? lines[0] ?? null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  }, []);

  // Boot Firestore connection check & auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load cloud lines once authenticated (strictly owner-scoped)
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    (async () => {
      try {
        await ensureUserProfile(user.uid, user.displayName || 'Engineer');
        const cloud = await listCloudLines(user.uid);
        if (cancelled) return;
        if (cloud.length > 0) {
          const normalized = cloud.map(normalizeLineRecord);
          markWorkspaceInitialized(user.uid);
          setLines(normalized);
          setActiveLineId(normalized[0].id);
          saveLocalLines(normalized);
          showToast(`${normalized.length} line dimuat dari cloud.`);
        } else if (!isWorkspaceInitialized(user.uid)) {
          // Seed initial demo line once for a brand-new user account only
          const seed = createTubeAssyLine3Seed(user.uid);
          await saveCloudLine(user.uid, seed);
          markWorkspaceInitialized(user.uid);
          if (!cancelled) {
            setLines([seed]);
            setActiveLineId(seed.id);
            saveLocalLines([seed]);
          }
        } else if (!cancelled) {
          setLines([]);
          setActiveLineId('');
          saveLocalLines([]);
        }
      } catch (err) {
        console.error('Failed loading cloud lines:', err);
        showToast('Gagal sinkronisasi cloud — bekerja pada mode lokal.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, showToast]);

  // Persist local draft immediately when lines change
  useEffect(() => {
    saveLocalLines(lines);
  }, [lines]);

  // Update helper that patches the active line cleanly
  const updateActiveRecord = useCallback(
    (updater: (prev: KcaLineRecord) => KcaLineRecord) => {
      setLines((prev) =>
        prev.map((rec) => (rec.id === activeLineId ? updater(rec) : rec))
      );
      setSaveState('idle');
    },
    [activeLineId]
  );

  const handleSaveCloud = async () => {
    if (!activeRecord) return;
    if (!user) {
      showToast('Data tersimpan lokal. Masuk dengan Google untuk sinkronisasi cloud.');
      return;
    }
    setSaveState('saving');
    try {
      await saveCloudLine(user.uid, { ...activeRecord, ownerId: user.uid });
      setSaveState('saved');
      showToast(`"${activeRecord.lineName}" tersimpan ke cloud.`);
    } catch (err) {
      console.error('Save failed:', err);
      setSaveState('error');
      showToast('Gagal menyimpan ke cloud.');
    }
  };

  const handleCreateLine = async (params: {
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
  }) => {
    const id = sanitizeId(`${params.lineName.toLowerCase()}-${Date.now().toString(36)}`);
    const record = createBlankLineRecord({
      ...params,
      id,
      ownerId: user?.uid ?? 'demo',
    });
    markWorkspaceInitialized(user?.uid ?? 'demo');
    setLines((prev) => [...prev, record]);
    setActiveLineId(record.id);
    setActiveSheet('overview');
    if (user) {
      try {
        await saveCloudLine(user.uid, record);
        showToast(`Line "${record.lineName}" dibuat & disimpan ke cloud.`);
      } catch (err) {
        console.error(err);
      }
    } else {
      showToast(`Line "${record.lineName}" berhasil dibuat.`);
    }
  };

  const handleLoadSampleLine = async () => {
    const seed = createTubeAssyLine3Seed(user?.uid ?? 'demo');
    const uniqueSeed: KcaLineRecord = lines.some((l) => l.id === seed.id)
      ? { ...seed, id: sanitizeId(`${seed.id}-${Date.now().toString(36)}`) }
      : seed;
    markWorkspaceInitialized(user?.uid ?? 'demo');
    setLines((prev) => [...prev, uniqueSeed]);
    setActiveLineId(uniqueSeed.id);
    setActiveSheet('overview');
    if (user) {
      try {
        await saveCloudLine(user.uid, uniqueSeed);
      } catch (err) {
        console.error(err);
      }
    }
    showToast(`Contoh PDF "${uniqueSeed.lineName}" dimuat.`);
  };

  const confirmDeleteLine = async (target: KcaLineRecord) => {
    markWorkspaceInitialized('demo');
    if (user) markWorkspaceInitialized(user.uid);
    const remaining = lines.filter((l) => l.id !== target.id);
    setLines(remaining);
    if (activeLineId === target.id) {
      setActiveLineId(remaining[0]?.id ?? '');
    }
    setDeleteTarget(null);
    if (user) {
      try {
        await deleteCloudLine(user.uid, target.id);
      } catch (err) {
        console.error(err);
      }
    }
    showToast(
      remaining.length === 0
        ? `Line "${target.lineName}" dihapus. Ruang kerja kini kosong.`
        : `Line "${target.lineName}" dihapus.`
    );
  };

  const handleDuplicateLine = async () => {
    if (!activeRecord) return;
    const copyId = sanitizeId(`${activeRecord.lineName.toLowerCase()}-copy-${Date.now().toString(36)}`);
    const copy: KcaLineRecord = normalizeLineRecord({
      ...structuredClone(activeRecord),
      id: copyId,
      ownerId: user?.uid ?? 'demo',
      lineName: `${activeRecord.lineName} (COPY)`,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setLines((prev) => [...prev, copy]);
    setActiveLineId(copy.id);
    if (user) {
      try {
        await saveCloudLine(user.uid, copy);
      } catch (err) {
        console.error(err);
      }
    }
    showToast(`Duplikat "${copy.lineName}" berhasil dibuat.`);
  };

  const handleSaveLineMeta = (updates: {
    lineName: string;
    productFamily: string;
    monthLabel: string;
    groupName: string;
    picName: string;
    revisionDate: string;
    workingDays: number;
    netWorkingSec: number;
  }) => {
    updateActiveRecord((r) => ({
      ...r,
      lineName: updates.lineName,
      productFamily: updates.productFamily,
      monthLabel: updates.monthLabel,
      groupName: updates.groupName,
      picName: updates.picName,
      data: {
        ...r.data,
        revisionDate: updates.revisionDate,
        kanbanParams: {
          ...r.data.kanbanParams,
          workingDays: updates.workingDays,
          netWorkingSec: updates.netWorkingSec,
        },
        swctHeader: {
          ...r.data.swctHeader,
          workingDaysMonth: updates.workingDays,
          operationTimeSecShift: updates.netWorkingSec,
        },
      },
    }));
    showToast(`Pengaturan "${updates.lineName}" diperbarui.`);
  };

  const handleResetActiveLine = () => {
    updateActiveRecord((r) => resetLineData(r));
    showToast(`Data pengukuran "${activeRecord?.lineName ?? ''}" telah direset.`);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
      showToast('Login Google dibatalkan atau gagal.');
    }
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && parsed.lineName && parsed.data) {
          const imported: KcaLineRecord = normalizeLineRecord({
            ...parsed,
            id: sanitizeId(`${parsed.id || parsed.lineName}-${Date.now().toString(36)}`),
            ownerId: user?.uid ?? 'demo',
          });
          setLines((prev) => [...prev, imported]);
          setActiveLineId(imported.id);
          showToast(`Import berhasil: ${imported.lineName}`);
        } else {
          showToast('Format file JSON KCA tidak valid.');
        }
      } catch {
        showToast('Gagal membaca file JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeSheet) ?? NAV_ITEMS[0];

  const renderActiveSheet = () => {
    if (!activeRecord) return null;
    switch (activeSheet) {
      case 'overview':
        return (
          <OverviewProfitSheet
            record={activeRecord}
            onNavigate={setActiveSheet}
            onUpdateProfit={(profit) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, profit } }))
            }
          />
        );
      case 'kanban':
        return (
          <KanbanSheet
            record={activeRecord}
            onUpdateParams={(kanbanParams) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, kanbanParams } }))
            }
            onUpdateParts={(parts) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, parts } }))
            }
            onUpdateApproval={(field, value) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, [field]: value } }))
            }
            onUpdateMonthLabel={(monthLabel) =>
              updateActiveRecord((r) => ({ ...r, monthLabel }))
            }
            onUpdateDiagram={(kanbanDiagram) => {
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, kanbanDiagram } }));
              showToast('Diagram Loop Kanban diperbarui.');
            }}
          />
        );
      case 'dekidaka':
        return (
          <DekidakaSheet
            record={activeRecord}
            onUpdateDays={(dekidakaDays) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, dekidakaDays } }))
            }
          />
        );
      case 'swct':
        return (
          <SwctSheet
            record={activeRecord}
            onUpdateHeader={(swctHeader) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, swctHeader } }))
            }
            onUpdateElements={(swctElements) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, swctElements } }))
            }
          />
        );
      case 'layout':
        return (
          <LayoutLineSheet
            record={activeRecord}
            onUpdateLayout={(layout) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, layout } }))
            }
            onUpdateNetWorkingSec={(netWorkingSec) =>
              updateActiveRecord((r) => ({
                ...r,
                data: { ...r.data, kanbanParams: { ...r.data.kanbanParams, netWorkingSec } },
              }))
            }
            onUpdateWorkingDays={(workingDays) =>
              updateActiveRecord((r) => ({
                ...r,
                data: { ...r.data, kanbanParams: { ...r.data.kanbanParams, workingDays } },
              }))
            }
          />
        );
      case 'refCt':
        return <RefCtSheet record={activeRecord} />;
      case 'ctConfirm':
        return (
          <CtConfirmYamazumiSheet
            record={activeRecord}
            onUpdateBefore={(ctBefore) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, ctBefore } }))
            }
            onUpdateAfter={(ctAfter) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, ctAfter } }))
            }
          />
        );
      case 'dekidakaPitch':
        return <DekidakaPitchSheet record={activeRecord} />;
      case 'kaizenPlan':
        return (
          <KaizenPlanSheet
            record={activeRecord}
            onUpdatePlan={(kaizenPlan) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, kaizenPlan } }))
            }
            onApplyForecastToKanban={(qtyMonth, label) => {
              updateActiveRecord((r) => ({
                ...r,
                data: {
                  ...r.data,
                  parts: applyForecastToKanban(r.data.parts, qtyMonth),
                },
              }));
              showToast(
                `Forecast ${label} (${qtyMonth.toLocaleString('id-ID')} pcs) diterapkan ke PI Kanban (01).`
              );
            }}
          />
        );
      case 'snapshot':
        return (
          <SnapshotSheet
            record={activeRecord}
            onUpdateSnapshot={(snapshot) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, snapshot } }))
            }
            onSyncLossesToAnalysis={({ downtimeSec, incidentalSec, changeoverSec }) =>
              updateActiveRecord((r) => ({
                ...r,
                data: {
                  ...r.data,
                  pitchAnalysis: {
                    ...r.data.pitchAnalysis,
                    before: {
                      ...r.data.pitchAnalysis.before,
                      dtChokotei: Number(downtimeSec.toFixed(1)),
                      incStartup: Number(incidentalSec.toFixed(1)),
                      coDandori: Number(changeoverSec.toFixed(1)),
                    },
                  },
                },
              }))
            }
          />
        );
      case 'kaizenPlanSheet':
        return (
          <KaizenPlanSummarySheet
            record={activeRecord}
            onUpdateItems={(kaizenItems) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, kaizenItems } }))
            }
            onOpenPhoto={(itemId) => {
              setFocusedKaizenId(itemId);
              setActiveSheet('kaizenSheet');
            }}
          />
        );
      case 'kaizenSheet':
        return (
          <KaizenPhotoSheet
            record={activeRecord}
            focusedItemId={focusedKaizenId}
            onClearFocus={() => setFocusedKaizenId(null)}
            onUpdateItems={(kaizenItems) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, kaizenItems } }))
            }
          />
        );
      case 'analysis':
        return (
          <PitchAnalysisSheet
            record={activeRecord}
            onUpdateAnalysis={(pitchAnalysis) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, pitchAnalysis } }))
            }
          />
        );
      case 'monitoring':
        return (
          <MonitoringSheet
            record={activeRecord}
            onUpdateMonitoring={(monitoring) =>
              updateActiveRecord((r) => ({ ...r, data: { ...r.data, monitoring } }))
            }
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Overlay Backdrop */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[256px] flex flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 shrink-0">
          <span className="text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
            KCA Studio
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Line Switcher */}
        <div className="border-b border-slate-200 p-3 space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <label htmlFor="line-select" className="text-[11px] font-semibold text-slate-500">
              Line Aktif
            </label>
            <button
              type="button"
              onClick={() => setNewLineOpen(true)}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-sky-700 hover:text-sky-900"
            >
              <Plus className="h-3 w-3" /> Line Baru
            </button>
          </div>
          <div className="flex items-center gap-1">
            <select
              id="line-select"
              value={activeRecord?.id ?? ''}
              disabled={lines.length === 0}
              onChange={(e) => setActiveLineId(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none disabled:opacity-60"
            >
              {lines.length === 0 ? (
                <option value="">Belum ada line</option>
              ) : (
                lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lineName}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setEditLineOpen(true)}
              disabled={!activeRecord}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35"
            >
              <Settings2 className="h-3 w-3" /> Edit
            </button>
            <button
              type="button"
              onClick={handleDuplicateLine}
              disabled={!activeRecord}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35"
            >
              <Copy className="h-3 w-3" /> Salin
            </button>
            <button
              type="button"
              onClick={() => activeRecord && setDeleteTarget(activeRecord)}
              disabled={!activeRecord}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35"
            >
              <Trash2 className="h-3 w-3" /> Hapus
            </button>
          </div>
        </div>

        {/* Standardized 12-Sheet Navigation */}
        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5 kca-scroll" aria-label="Sheet KCA">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSheet;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSheet(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                  active
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 font-medium'
                }`}
              >
                <span className={`font-mono text-[10px] shrink-0 ${active ? 'text-sky-300' : 'text-slate-400'}`}>
                  {item.code}
                </span>
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom JSON Backup & Account */}
        <div className="border-t border-slate-200 p-3 space-y-2 shrink-0">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!activeRecord}
              onClick={() => activeRecord && downloadJson(`KCA_${activeRecord.lineName.replace(/\s+/g, '_')}.json`, activeRecord)}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Download className="h-3 w-3" /> Backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3 w-3" /> Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold text-slate-900">
                  {user.displayName || 'Engineer'}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-emerald-700">
                  <Cloud className="h-3 w-3" /> Tersinkron Cloud
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOutUser()}
                aria-label="Keluar akun"
                className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <CloudOff className="h-3.5 w-3.5 text-slate-500" />
              Masuk Google (Cloud)
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract (single row, concise breadcrumb + primary action) */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur px-4 lg:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0 truncate">
              <span className="font-semibold text-slate-900 truncate">
                {activeRecord ? activeRecord.lineName : 'Ruang Kerja Kosong'}
              </span>
              {activeRecord ? (
                <>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <span className="text-slate-600 truncate">{activeNav.label}</span>
                </>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!activeRecord}
              onClick={handleSaveCloud}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              {saveState === 'saved' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saveState === 'saving'
                ? 'Menyimpan...'
                : saveState === 'saved'
                ? 'Tersimpan'
                : user
                ? 'Simpan Cloud'
                : 'Simpan Lokal'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 print-full">
          <div className="mx-auto max-w-[1440px]">
            {!activeRecord ? (
              <div className="mx-auto my-12 max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <Factory className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h1 className="text-lg font-bold text-slate-900">Belum Ada Line Aktif</h1>
                  <p className="text-sm text-slate-600">
                    Seluruh line telah dihapus. Buat line manufaktur baru dari nol atau muat ulang contoh referensi PDF kapan saja.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setNewLineOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                    Buat Line Baru
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSampleLine}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Muat Contoh PDF (Tube Assy 3)
                  </button>
                </div>
              </div>
            ) : (
              <>
                {renderActiveSheet()}

                {/* Guided sequential step footer */}
                {(() => {
                  const curIdx = NAV_ITEMS.findIndex((n) => n.id === activeSheet);
                  const prevItem = curIdx > 0 ? NAV_ITEMS[curIdx - 1] : null;
                  const nextItem = curIdx >= 0 && curIdx < NAV_ITEMS.length - 1 ? NAV_ITEMS[curIdx + 1] : null;
                  return (
                    <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-200 pt-4 no-print">
                      {prevItem ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSheet(prevItem.id);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          <span className="hidden sm:inline">{prevItem.code}</span> {prevItem.label}
                        </button>
                      ) : (
                        <div />
                      )}

                      <span className="text-xs font-mono text-slate-500">
                        Langkah {curIdx + 1} / {NAV_ITEMS.length}
                      </span>

                      {nextItem ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSheet(nextItem.id);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          <span className="hidden sm:inline">{nextItem.code}</span> {nextItem.label}
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <div />
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Transient Toast */}
      {toast ? (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-md border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg no-print"
        >
          {toast}
        </div>
      ) : null}

      <NewLineModal
        open={newLineOpen}
        onClose={() => setNewLineOpen(false)}
        onCreate={handleCreateLine}
      />

      <EditLineModal
        open={editLineOpen}
        record={activeRecord ?? null}
        onClose={() => setEditLineOpen(false)}
        onSaveMeta={handleSaveLineMeta}
        onResetLineData={handleResetActiveLine}
      />

      {/* Safe confirmation modal for deleting any line (including the last remaining line) */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-line-title"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 space-y-4 shadow-xl">
            <div className="space-y-1.5">
              <h2 id="delete-line-title" className="text-base font-bold text-slate-900">
                Hapus Line Manufaktur?
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Anda akan menghapus <strong className="text-slate-900">{deleteTarget.lineName}</strong> beserta seluruh data lembar 01–13 (termasuk foto &amp; riwayat).
                {lines.length === 1
                  ? ' Karena ini line terakhir, ruang kerja akan menjadi kosong sampai Anda membuat line baru atau memuat contoh PDF.'
                  : ''}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => confirmDeleteLine(deleteTarget)}
                className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KcaApp />
    </ErrorBoundary>
  );
}
