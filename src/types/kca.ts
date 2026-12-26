export type SheetId =
  | 'overview'
  | 'kanban'
  | 'dekidaka'
  | 'swct'
  | 'layout'
  | 'refCt'
  | 'ctConfirm'
  | 'dekidakaPitch'
  | 'kaizenPlan'
  | 'snapshot'
  | 'kaizenPlanSheet'
  | 'kaizenSheet'
  | 'analysis'
  | 'monitoring';

export type ShiftCode = 'A' | 'B';

export interface KanbanParams {
  workingDays: number; // a
  shiftDurationMin: number; // e.g. 480 min (28800 sec) for Kanban Takt Time or 470 min net
  netWorkingSec: number; // e.g. 28200 sec per shift
  fluctuationPct: number; // d (e.g. 120 => 1.2)
  freqPickup: number; // T (times per shift)
  pickupIntervalMin: number; // e.g. 60 mnt
  downTimeMin: number; // h (e.g. 120 mnt)
  lotSize: number; // e.g. 60
  kbnChute: number; // e.g. 2
  conveyanceQty: number; // e.g. 1 lot
  diffWorkHour: number; // u (e.g. 6.1 hour)
  partSupplyPcs: number; // e (e.g. 60 pcs)
  wipPcs: number; // f (e.g. 12 pcs)
  dekidakaPcsPerHour: number; // e.g. 35 pcs/hour
  shiftsPerDay: number; // e.g. 1
  targetWhAssy: number; // e.g. 16
  targetLorPct: number; // e.g. 85%
  safetyFactor: number; // e.g. 1
}

export interface KanbanPartRow {
  id: string;
  partNo: string;
  partName: string; // Model
  qtyProdMonth: number; // A
  pcsPerKanban: number; // b
  ctSec: number; // CT from SWC
  colomStore: number;
  actualKanban: number;
  // Optional overrides so exact legacy plant factors match 100% if needed
  wipOverride?: number;
  prodProgressOverride?: number;
  partSupplyOverride?: number;
  lotFormationOverride?: number;
  diffWorkOverride?: number;
  safetyOverride?: number;
}

export interface DekidakaDayEntry {
  dateKey: string; // e.g. '2026-08-03'
  label: string; // e.g. '3 AGUSTUS 2026'
  shortLabel: string; // e.g. '3 Agu'
  workHourA: number; // hours, e.g. 8 or 9.5
  workHourB: number; // hours, e.g. 0
  operatingMinA: number; // net minutes, e.g. 470 or 560
  operatingMinB: number;
  shiftA: Record<string, number>; // key = partId
  shiftB: Record<string, number>;
}

export interface SwctElement {
  id: string;
  associate: number; // OP / POS number (1, 2, 3, 4, 5...)
  sequence: number;
  workName: string;
  ht: number; // Manual time (sec)
  mt: number; // Auto / Machine time (sec)
  wt: number; // Walk time (sec)
  symbol?: 'none' | 'quality' | 'safety';
}

export interface SwctHeader {
  partNo: string;
  partName: string;
  writtenDate: string;
  forecastQtyMonth: number;
  shiftsPerDay: number;
  workingDaysMonth: number;
  operationTimeSecShift: number;
  actualTaktTimeSec: number;
  stdWipCount: number;
}

export interface LayoutMachineNode {
  id: string;
  name: string;
  kind: 'machine' | 'wip' | 'bench' | 'operator' | 'inspector' | 'fg';
  x: number; // SVG 0..1000
  y: number; // SVG 0..420
  w: number;
  h: number;
  shift?: 'day' | 'night';
  label?: string;
}

export interface LineLayoutData {
  layoutDate: string;
  inLineShift1: number;
  inLineShift2: number;
  offLineShift1: number;
  offLineShift2: number;
  leaderShift1: number;
  leaderShift2: number;
  targetProductivity: number;
  actualProductivity: number;
  avgOvertimeHrPerPerson: number;
  nodes: LayoutMachineNode[];
}

export interface CtCycleMeasurement {
  cycleNo: number;
  ct: number | null;
  remarks: string;
  abnormal?: boolean;
}

export interface CtPosConfirmation {
  posNo: number;
  posLabel: string;
  cycles: CtCycleMeasurement[];
}

export interface CtConfirmationSheet {
  date: string;
  modelName: string;
  positions: CtPosConfirmation[];
}

export interface KaizenActionItem {
  id: string;
  category: 'bottleneck' | 'losstime' | 'addmp' | 'reducemp';
  process: string;
  problem: string;
  kaizen: string;
  pic: string;
  schedule: string;
  effect: string;
  progress: 0 | 25 | 50 | 75 | 100;
}

export interface ForecastItem {
  id: string;
  nMonth: string;
  qtyMonth: number;
  ttSec: number;
}

export interface KaizenPlanData {
  date: string;
  checkMaintained: boolean;
  checkSwcActual: boolean;
  checkReasonWritten: boolean;
  totalWaitingTimeSec: number;
  forecasts: ForecastItem[];
  actions: KaizenActionItem[];
}

export type SnapshotCategory = 'normal' | 'incidental' | 'downtime' | 'changeover';

export interface SnapshotCycle {
  cycleNo: number;
  ct: number;
  remarks: string;
  category: SnapshotCategory;
}

export interface SnapshotSheetData {
  date: string;
  posLabel: string;
  measuredBy: string;
  startTime: string;
  ctStandard: number;
  cycles: SnapshotCycle[];
}

export interface LossBreakdownValues {
  qtyPcs: number; // A
  workingTimeSec: number; // B
  // Down Time (C)
  dtBaratsuki: number;
  dtDefect: number;
  dtPartShortage: number;
  dtChokotei: number;
  dtBreakdown: number;
  dtOther: number;
  // Incidental Work (D)
  incStartup: number;
  incRefillChemical: number;
  incQualityCheck: number;
  incLepasIkat: number;
  incOther: number;
  // Change Over (E)
  coDandori: number;
  // Override BCT if desired (else auto from Konfirmasi CT)
  bctOverride?: number;
}

export interface PitchAnalysisData {
  before: LossBreakdownValues;
  target: LossBreakdownValues;
  achievement: LossBreakdownValues;
  taktTimeOverride?: number;
}

export interface DailyMonitoringRow {
  day: number; // 1..31
  mp: number; // 1. NO. OF MP
  operatingMin: number; // 2. OPERATING TIME (Min)
  qty: number; // 3. PRODUCTION QTY (pcs)
  bct: number; // 5. BCT (Sec/pcs)
}

export interface MonitoringData {
  kcaStartDay: number; // Divider between "BEFORE KCA" and "ON PROGRESS KCA"
  days: DailyMonitoringRow[];
}

export interface ProfitSettings {
  currencySymbol: string; // 'Rp' or '$'
  laborRatePerHour: number; // Upah/OT rate per operator hour
  marginPerPcs: number; // Gross profit/margin per extra piece sold
  kaizenInvestmentCost: number; // One-time cost of jigs/tooling/kaizen
  targetWorkingDaysPerYear: number; // e.g. 240
}

export type KaizenGoalCategory =
  | 'reduce_bct'
  | 'reduce_loss'
  | 'reduce_dandori'
  | 'reduce_incidental'
  | 'reduce_mp'
  | 'quality'
  | 'safety_5s';

export type KaizenStatus = 'planned' | 'in_progress' | 'done';

export interface KaizenSheetItem {
  id: string;
  code: string; // e.g. KZ-01
  title: string;
  process: string; // e.g. POS 1, MC Holing
  goal: KaizenGoalCategory;
  beforeDesc: string;
  afterDesc: string;
  beforeValue: number; // sec or pcs (usually sec/pcs or sec/event)
  afterValue: number;
  unit: string; // 'sec/pcs' | 'sec/event' | 'pcs/shift' | 'MP'
  impactSummary: string;
  pic: string;
  targetDate: string;
  status: KaizenStatus;
  progress: 0 | 25 | 50 | 75 | 100;
  beforePhoto?: string; // compressed JPEG data URL (<= 640px)
  afterPhoto?: string;
  beforeCaption?: string;
  afterCaption?: string;
}

export interface KanbanDiagramConfig {
  mode: 'standard' | 'custom_image';
  title: string;
  lotLabel: string;
  withdrawalLabel: string;
  processLabel: string;
  lineBoxLabel?: string;
  showLotFormation: boolean;
  factorNotes: Record<string, string>;
  customImageUrl?: string;
  customCaption?: string;
}

export interface KcaLineData {
  approvedBy: string;
  checkedBy: string;
  writtenBy: string;
  revisionDate: string;
  kanbanParams: KanbanParams;
  kanbanDiagram?: KanbanDiagramConfig;
  parts: KanbanPartRow[];
  dekidakaDays: DekidakaDayEntry[];
  swctHeader: SwctHeader;
  swctElements: SwctElement[];
  layout: LineLayoutData;
  ctBefore: CtConfirmationSheet;
  ctAfter: CtConfirmationSheet;
  kaizenPlan: KaizenPlanData;
  snapshot: SnapshotSheetData;
  kaizenItems: KaizenSheetItem[];
  pitchAnalysis: PitchAnalysisData;
  monitoring: MonitoringData;
  profit: ProfitSettings;
}

export interface KcaLineRecord {
  id: string;
  ownerId: string;
  lineName: string;
  productFamily: string;
  monthLabel: string;
  groupName: string;
  picName: string;
  schemaVersion: number;
  data: KcaLineData;
  createdAt?: string;
  updatedAt?: string;
}
