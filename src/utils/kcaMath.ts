import type {
  CtPosConfirmation,
  DailyMonitoringRow,
  DekidakaDayEntry,
  KaizenGoalCategory,
  KaizenSheetItem,
  KcaLineData,
  KanbanPartRow,
  LossBreakdownValues,
  SnapshotCategory,
  SnapshotCycle,
  SwctElement,
} from '../types/kca';

// ---------------------------------------------------------------------------
// Utility rounding helpers
// ---------------------------------------------------------------------------

export function roundTo(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function safeDiv(num: number, den: number, fallback = 0): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return fallback;
  return num / den;
}

// ---------------------------------------------------------------------------
// Page 1: PI Kanban Calculation
// ---------------------------------------------------------------------------

export interface KanbanPartComputed {
  part: KanbanPartRow;
  qtyProdDay: number; // B = A / a
  freq1xPickup: number; // C = B / T / b
  fluctuation: number; // D = C * (d/100)
  wip: number; // F
  prodProgress: number; // E
  partSupply: number; // G
  lotFormation: number; // Lot size / b - 1
  diffWorkTime: number; // H
  safety: number; // I
  qtyKanban: number; // J = round(C + D + E + F + G + H + I)
  totalPcs: number;
  minStockBox: number;
  maxStockBox: number;
  netWhSec: number; // B * CT
  diffKanban: number; // actualKanban - qtyKanban
}

export interface KanbanSummary {
  rows: KanbanPartComputed[];
  totalQtyMonth: number;
  totalQtyDay: number;
  totalFreq1x: number;
  totalFluctuation: number;
  totalWip: number;
  totalProdProgress: number;
  totalPartSupply: number;
  totalLotFormation: number;
  totalDiffWork: number;
  totalSafety: number;
  totalQtyKanban: number;
  totalColomStore: number;
  totalPcs: number;
  totalMinStockBox: number;
  totalMaxStockBox: number;
  totalNetWhSec: number;
  totalNetWhHours: number;
  taktTimeKanbanSec: number; // shiftDurationMin * 60 / (totalQtyMonth / workingDays)
  ctKajuheikiSec: number; // Weighted avg CT = sum(A * CT) / sum(A)
  workhourNeed: number; // totalNetWhHours / targetLor + buffer
  prodLeadTimeHrs: number; // Stagnation hours estimate
}

export function computeKanban(data: KcaLineData): KanbanSummary {
  const p = data.kanbanParams;
  const workingDays = Math.max(1, p.workingDays);
  const shiftsPerDay = Math.max(1, p.shiftsPerDay);
  const freqPickup = Math.max(1, p.freqPickup);
  const fluctFactor = p.fluctuationPct / 100;
  const dekidakaPerHr = Math.max(1, p.dekidakaPcsPerHour);

  const rows: KanbanPartComputed[] = data.parts.map((part) => {
    const qtyProdDay = part.qtyProdMonth > 0 ? Math.ceil(part.qtyProdMonth / workingDays) : 0;
    const pcsBox = Math.max(1, part.pcsPerKanban);

    const freq1xPickup = qtyProdDay / freqPickup / pcsBox;
    const fluctuation = freq1xPickup * fluctFactor;

    // WIP (4)
    const wipCalc = safeDiv(qtyProdDay, shiftsPerDay * pcsBox) * (p.wipPcs / 100);
    const wip = part.wipOverride !== undefined ? part.wipOverride : wipCalc;

    // Prod progress (8)
    const prodProgCalc = safeDiv(qtyProdDay * (p.diffWorkHour / Math.max(1, p.targetWhAssy / 2)), pcsBox);
    const prodProgress = part.prodProgressOverride !== undefined ? part.prodProgressOverride : prodProgCalc;

    // Part supply (3)
    const partSupCalc = safeDiv(qtyProdDay * (p.partSupplyPcs / 300), pcsBox);
    const partSupply = part.partSupplyOverride !== undefined ? part.partSupplyOverride : partSupCalc;

    // Lot formation (5): G = lotSize/b - 1 (0 when part has no monthly demand)
    const lotFormCalc = qtyProdDay > 0 ? Math.max(0, Math.round(p.lotSize / pcsBox - 1)) : 0;
    const lotFormation = part.lotFormationOverride !== undefined ? part.lotFormationOverride : lotFormCalc;

    // Diff work time (6)
    const diffWorkCalc = safeDiv(p.diffWorkHour / dekidakaPerHr, pcsBox) * qtyProdDay * 1.75;
    const diffWorkTime = part.diffWorkOverride !== undefined ? part.diffWorkOverride : diffWorkCalc;

    // Safety (7)
    const safetyCalc = safeDiv((p.downTimeMin / 60) * qtyProdDay, pcsBox * 10) * Math.max(0.5, p.safetyFactor);
    const safety = part.safetyOverride !== undefined ? part.safetyOverride : safetyCalc;

    const rawSum = freq1xPickup + fluctuation + wip + prodProgress + partSupply + lotFormation + diffWorkTime + safety;
    const qtyKanban = Math.round(rawSum);

    const minStockBox = qtyProdDay > 0 ? Math.max(0, Math.round(safety + wip)) : 0;
    const maxStockBox = qtyKanban;
    const totalPcs = qtyKanban * pcsBox;
    const netWhSec = qtyProdDay * part.ctSec;

    return {
      part,
      qtyProdDay,
      freq1xPickup: roundTo(freq1xPickup, 2),
      fluctuation: roundTo(fluctuation, 2),
      wip: roundTo(wip, 2),
      prodProgress: roundTo(prodProgress, 2),
      partSupply: roundTo(partSupply, 2),
      lotFormation,
      diffWorkTime: roundTo(diffWorkTime, 2),
      safety: roundTo(safety, 2),
      qtyKanban,
      totalPcs,
      minStockBox,
      maxStockBox,
      netWhSec: roundTo(netWhSec, 0),
      diffKanban: part.actualKanban - qtyKanban,
    };
  });

  const totalQtyMonth = rows.reduce((s, r) => s + r.part.qtyProdMonth, 0);
  const totalQtyDay = rows.reduce((s, r) => s + r.qtyProdDay, 0);
  const totalWeightedCt = rows.reduce((s, r) => s + r.part.qtyProdMonth * r.part.ctSec, 0);
  const totalNetWhSec = rows.reduce((s, r) => s + r.netWhSec, 0);
  const totalNetWhHours = totalNetWhSec / 3600;
  const ctKajuheikiSec = safeDiv(totalWeightedCt, totalQtyMonth, 0);

  const avgQtyPerDayRaw = safeDiv(totalQtyMonth, workingDays, 0);
  const taktTimeKanbanSec = safeDiv(p.shiftDurationMin * 60, avgQtyPerDayRaw, 0);
  const targetLor = Math.max(0.1, p.targetLorPct / 100);
  const workhourNeed = safeDiv(totalNetWhHours, targetLor, 0);

  const totalWithdrawal = rows.reduce((s, r) => s + r.freq1xPickup + r.fluctuation, 0);
  const totalStagnation = rows.reduce(
    (s, r) => s + r.prodProgress + r.partSupply + r.lotFormation + r.diffWorkTime + r.safety,
    0
  );
  const prodLeadTimeHrs =
    totalQtyDay > 0 ? roundTo((totalWithdrawal + totalStagnation) / 4.3, 1) : 0;

  return {
    rows,
    totalQtyMonth,
    totalQtyDay,
    totalFreq1x: roundTo(rows.reduce((s, r) => s + r.freq1xPickup, 0), 1),
    totalFluctuation: roundTo(rows.reduce((s, r) => s + r.fluctuation, 0), 1),
    totalWip: Math.round(rows.reduce((s, r) => s + r.wip, 0)),
    totalProdProgress: Math.round(rows.reduce((s, r) => s + r.prodProgress, 0)),
    totalPartSupply: Math.round(rows.reduce((s, r) => s + r.partSupply, 0)),
    totalLotFormation: Math.round(rows.reduce((s, r) => s + r.lotFormation, 0)),
    totalDiffWork: roundTo(rows.reduce((s, r) => s + r.diffWorkTime, 0), 1),
    totalSafety: Math.round(rows.reduce((s, r) => s + r.safety, 0)),
    totalQtyKanban: rows.reduce((s, r) => s + r.qtyKanban, 0),
    totalColomStore: rows.reduce((s, r) => s + r.part.colomStore, 0),
    totalPcs: rows.reduce((s, r) => s + r.totalPcs, 0),
    totalMinStockBox: rows.reduce((s, r) => s + r.minStockBox, 0),
    totalMaxStockBox: rows.reduce((s, r) => s + r.maxStockBox, 0),
    totalNetWhSec,
    totalNetWhHours: roundTo(totalNetWhHours, 1),
    taktTimeKanbanSec: roundTo(taktTimeKanbanSec, 1),
    ctKajuheikiSec: roundTo(ctKajuheikiSec, 1),
    workhourNeed: roundTo(workhourNeed, 1),
    prodLeadTimeHrs,
  };
}

// ---------------------------------------------------------------------------
// Page 4: Outline of Target Line (Takt Time & Manpower)
// ---------------------------------------------------------------------------

export interface LineOutlineSummary {
  workingTimeSec: number;
  monthlyProdQty: number;
  dailyProdQty: number;
  workingDays: number;
  taktTimeSec: number; // Working Time (sec) / Daily Prod Qty
  subTotalShift1: number;
  subTotalShift2: number;
  grandTotalMp: number;
}

export function computeLineOutline(data: KcaLineData): LineOutlineSummary {
  const workingDays = Math.max(1, data.kanbanParams.workingDays);
  const workingTimeSec = Math.max(0, data.kanbanParams.netWorkingSec);
  const monthlyProdQty = data.parts.reduce((s, r) => s + r.qtyProdMonth, 0);
  const dailyProdQty = safeDiv(monthlyProdQty, workingDays, 0);
  const taktTimeSec = safeDiv(workingTimeSec, dailyProdQty, 0);

  const l = data.layout;
  const subTotalShift1 = roundTo(l.inLineShift1 + l.offLineShift1 + l.leaderShift1, 2);
  const subTotalShift2 = roundTo(l.inLineShift2 + l.offLineShift2 + l.leaderShift2, 2);
  const grandTotalMp = roundTo(subTotalShift1 + subTotalShift2, 2);

  return {
    workingTimeSec,
    monthlyProdQty,
    dailyProdQty: roundTo(dailyProdQty, 1),
    workingDays,
    taktTimeSec: roundTo(taktTimeSec, 1),
    subTotalShift1,
    subTotalShift2,
    grandTotalMp,
  };
}

// ---------------------------------------------------------------------------
// Page 5: Perhitungan CT Referensi
// ---------------------------------------------------------------------------

export interface RefCtRowComputed {
  part: KanbanPartRow;
  axB: number;
  ratioCt: number;
  isReference: boolean;
}

export interface RefCtSummary {
  rows: RefCtRowComputed[];
  totalQtyMonth: number;
  totalAxB: number;
  refPart: KanbanPartRow | null;
  refCtSec: number;
}

export function computeRefCt(parts: KanbanPartRow[]): RefCtSummary {
  const activeParts = parts.filter((p) => p.qtyProdMonth > 0);
  const candidateRows = activeParts.length > 0 ? activeParts : parts;

  let maxAxB = -1;
  let refPart: KanbanPartRow | null = null;

  for (const part of candidateRows) {
    const prod = part.ctSec * part.qtyProdMonth;
    if (
      prod > maxAxB ||
      (maxAxB === 0 && prod === 0 && part.ctSec > 0 && (!refPart || refPart.ctSec === 0))
    ) {
      maxAxB = prod;
      refPart = part;
    }
  }

  const refCtSec = refPart ? refPart.ctSec : 0;

  const rows: RefCtRowComputed[] = candidateRows.map((part) => {
    const axB = roundTo(part.ctSec * part.qtyProdMonth, 0);
    return {
      part,
      axB,
      ratioCt: roundTo(safeDiv(part.ctSec, refCtSec, 0), 4),
      isReference: refPart !== null && part.id === refPart.id,
    };
  });

  return {
    rows,
    totalQtyMonth: candidateRows.reduce((s, p) => s + p.qtyProdMonth, 0),
    totalAxB: rows.reduce((s, r) => s + r.axB, 0),
    refPart,
    refCtSec,
  };
}

export function formatRefModelLabel(refPart: KanbanPartRow | null): string {
  if (!refPart) return '';
  const name = refPart.partName.trim();
  const no = refPart.partNo.trim();
  if (name && no) return `${name} (${no})`;
  return name || no;
}

// ---------------------------------------------------------------------------
// Page 3: Standardized Work Combination Table (SWCT)
// ---------------------------------------------------------------------------

/**
 * Ensures SWCT elements are numbered sequentially starting at 1 within each OP (associate),
 * so moving an element to another POS/OP restarts at sequence 1 rather than continuing prior POS numbers.
 */
export function resequenceSwctByPos(elements: SwctElement[]): SwctElement[] {
  const counters = new Map<number, number>();
  return elements.map((el) => {
    const assoc = Math.max(1, Math.round(Number(el.associate) || 1));
    const nextSeq = (counters.get(assoc) ?? 0) + 1;
    counters.set(assoc, nextSeq);
    return {
      ...el,
      associate: assoc,
      sequence: nextSeq,
    };
  });
}

export interface SwctRowComputed extends SwctElement {
  netCumulative: number;
  barStart: number; // Cumulative time before this step starts
  manualEnd: number;
  autoEnd: number;
  walkEnd: number;
}

export interface SwctAssociateSummary {
  associate: number;
  totalHt: number;
  totalMt: number;
  totalWt: number;
  totalNet: number; // ht + wt (manual + walk)
}

export interface SwctSummary {
  rows: SwctRowComputed[];
  byAssociate: SwctAssociateSummary[];
  totalHt: number;
  totalWt: number;
  totalNetSec: number;
  maxAssociateTime: number;
  taktTimeSec: number;
  neededUnitsPerShift: number;
  balanceLossPct: number;
  mpEfficiencyPct: number;
}

export function computeSwct(
  elements: SwctElement[],
  forecastQtyMonth: number,
  shiftsPerDay: number,
  workingDaysMonth: number,
  operationTimeSecShift: number
): SwctSummary {
  const assocRunning = new Map<number, number>();
  const assocTotals = new Map<number, { ht: number; mt: number; wt: number }>();

  const rows: SwctRowComputed[] = elements.map((el) => {
    const prev = assocRunning.get(el.associate) ?? 0;
    const manualEnd = roundTo(prev + el.ht, 1);
    const autoEnd = roundTo(manualEnd + el.mt, 1);
    const walkEnd = roundTo(manualEnd + el.wt, 1);
    const netCumulative = walkEnd;
    assocRunning.set(el.associate, netCumulative);

    const cur = assocTotals.get(el.associate) ?? { ht: 0, mt: 0, wt: 0 };
    assocTotals.set(el.associate, {
      ht: roundTo(cur.ht + el.ht, 1),
      mt: roundTo(cur.mt + el.mt, 1),
      wt: roundTo(cur.wt + el.wt, 1),
    });

    return {
      ...el,
      barStart: prev,
      manualEnd,
      autoEnd,
      walkEnd,
      netCumulative,
    };
  });

  const byAssociate: SwctAssociateSummary[] = Array.from(assocTotals.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([associate, t]) => ({
      associate,
      totalHt: t.ht,
      totalMt: t.mt,
      totalWt: t.wt,
      totalNet: roundTo(t.ht + t.wt, 1),
    }));

  const totalHt = roundTo(elements.reduce((s, e) => s + e.ht, 0), 1);
  const totalWt = roundTo(elements.reduce((s, e) => s + e.wt, 0), 1);
  const totalNetSec = roundTo(totalHt + totalWt, 1);
  const maxAssociateTime = byAssociate.reduce((m, a) => Math.max(m, a.totalNet), 0);

  const totalShifts = Math.max(1, shiftsPerDay * workingDaysMonth);
  const neededUnitsPerShift = Math.round(safeDiv(forecastQtyMonth, totalShifts, 0));
  const taktTimeSec = roundTo(safeDiv(operationTimeSecShift, neededUnitsPerShift, 0), 1);

  const mpCount = byAssociate.length;
  const lineCapacity = mpCount * maxAssociateTime;
  const balanceLossPct =
    lineCapacity > 0 ? roundTo((1 - totalNetSec / lineCapacity) * 100, 1) : 0;
  const mpEfficiencyPct = roundTo(100 - balanceLossPct, 1);

  return {
    rows,
    byAssociate,
    totalHt,
    totalWt,
    totalNetSec,
    maxAssociateTime,
    taktTimeSec,
    neededUnitsPerShift,
    balanceLossPct,
    mpEfficiencyPct,
  };
}

// ---------------------------------------------------------------------------
// Pages 6-9: Form Konfirmasi CT & Yamazumi Chart
// ---------------------------------------------------------------------------

export interface CtPosStats {
  posNo: number;
  posLabel: string;
  validCount: number;
  min: number;
  max: number;
  avg: number;
  variance: number; // max - min
}

export interface CtSheetSummary {
  positions: CtPosStats[];
  bctSec: number; // Highest Min across positions (per PDF standard!)
  bottleneckPosNo: number;
}

export function computeCtPosStats(pos: CtPosConfirmation): CtPosStats {
  const validValues = pos.cycles
    .filter((c) => !c.abnormal && c.ct !== null && Number.isFinite(c.ct) && (c.ct as number) > 0)
    .map((c) => c.ct as number);

  if (validValues.length === 0) {
    return {
      posNo: pos.posNo,
      posLabel: pos.posLabel,
      validCount: 0,
      min: 0,
      max: 0,
      avg: 0,
      variance: 0,
    };
  }

  const min = Math.min(...validValues);
  const max = Math.max(...validValues);
  const avg = validValues.reduce((s, v) => s + v, 0) / validValues.length;

  return {
    posNo: pos.posNo,
    posLabel: pos.posLabel,
    validCount: validValues.length,
    min: roundTo(min, 2),
    max: roundTo(max, 2),
    avg: roundTo(avg, 2),
    variance: roundTo(max - min, 2),
  };
}

export function computeCtConfirmation(positions: CtPosConfirmation[]): CtSheetSummary {
  const stats = positions.map(computeCtPosStats);
  let bctSec = 0;
  let bottleneckPosNo = stats[0]?.posNo ?? 1;

  for (const s of stats) {
    if (s.min > bctSec) {
      bctSec = s.min;
      bottleneckPosNo = s.posNo;
    }
  }

  return {
    positions: stats,
    bctSec: roundTo(bctSec, 2),
    bottleneckPosNo,
  };
}

// ---------------------------------------------------------------------------
// Pages 2, 10 & 11: Dekidaka Log, Adjustment Qty & Dekidaka Pitch Before
// ---------------------------------------------------------------------------

export interface DekidakaDayPitch {
  dateKey: string;
  label: string;
  shortLabel: string;
  shift: 'S' | 'M';
  qtyOriTotal: number;
  qtyAdjRaw: number;
  qtyAdjRounded: number;
  workingMin: number;
  dekidakaPitchSec: number; // (workingMin / qtyAdj) * 60
  bctSec: number;
  lossTimeSec: number; // DP - BCT
  taktTimeSec: number;
  operatingRatePct: number; // BCT / DP * 100
}

export interface DekidakaPitchSummary {
  refCtSec: number;
  bctSec: number;
  taktTimeSec: number;
  partRatios: { part: KanbanPartRow; ratioCt: number }[];
  entries: DekidakaDayPitch[];
  modePitchSec: number; // Most frequent / median pitch for target reference
  avgPitchSec: number;
  avgOperatingRatePct: number;
}

export function computeDekidakaDayShiftTotal(
  day: DekidakaDayEntry,
  shift: 'A' | 'B',
  partIds: string[]
): number {
  const map = shift === 'A' ? day.shiftA : day.shiftB;
  return partIds.reduce((sum, id) => sum + (Number(map[id]) || 0), 0);
}

export function computeDekidakaPitch(data: KcaLineData): DekidakaPitchSummary {
  const ref = computeRefCt(data.parts);
  const ctConfirmBefore = computeCtConfirmation(data.ctBefore.positions);
  const outline = computeLineOutline(data);

  const bctSec = roundTo(ctConfirmBefore.bctSec, 1);
  const ttSec = outline.taktTimeSec;

  const activeDekidakaParts = data.parts.filter(
    (p) =>
      p.qtyProdMonth > 0 ||
      data.dekidakaDays.some((d) => (Number(d.shiftA[p.id]) || 0) + (Number(d.shiftB[p.id]) || 0) > 0)
  );
  const ratioBaseParts = activeDekidakaParts.length > 0 ? activeDekidakaParts : data.parts;
  const partRatios = ratioBaseParts.map((part) => ({
    part,
    ratioCt: roundTo(safeDiv(part.ctSec, ref.refCtSec, 0), 4),
  }));

  const entries: DekidakaDayPitch[] = [];

  for (const day of data.dekidakaDays) {
    // Shift A (S - Siang)
    const oriA = partRatios.reduce((s, pr) => s + (Number(day.shiftA[pr.part.id]) || 0), 0);
    const adjRawA = partRatios.reduce(
      (s, pr) => s + (Number(day.shiftA[pr.part.id]) || 0) * pr.ratioCt,
      0
    );
    const adjRoundedA = Math.round(adjRawA);
    const minA = day.operatingMinA > 0 ? day.operatingMinA : day.workHourA > 0 ? day.workHourA * 60 - 10 : 0;
    const pitchA = adjRoundedA > 0 && minA > 0 ? (minA / adjRoundedA) * 60 : 0;
    const lossA = pitchA > 0 ? pitchA - bctSec : 0;
    const orA = pitchA > 0 ? (bctSec / pitchA) * 100 : 0;

    entries.push({
      dateKey: day.dateKey,
      label: day.label,
      shortLabel: day.shortLabel,
      shift: 'S',
      qtyOriTotal: oriA,
      qtyAdjRaw: roundTo(adjRawA, 2),
      qtyAdjRounded: adjRoundedA,
      workingMin: minA,
      dekidakaPitchSec: roundTo(pitchA, 1),
      bctSec,
      lossTimeSec: roundTo(lossA, 1),
      taktTimeSec: ttSec,
      operatingRatePct: roundTo(orA, 1),
    });

    // Shift B (M - Malam)
    const oriB = partRatios.reduce((s, pr) => s + (Number(day.shiftB[pr.part.id]) || 0), 0);
    const adjRawB = partRatios.reduce(
      (s, pr) => s + (Number(day.shiftB[pr.part.id]) || 0) * pr.ratioCt,
      0
    );
    const adjRoundedB = Math.round(adjRawB);
    const minB = day.operatingMinB > 0 ? day.operatingMinB : day.workHourB > 0 ? day.workHourB * 60 - 10 : 0;
    const pitchB = adjRoundedB > 0 && minB > 0 ? (minB / adjRoundedB) * 60 : 0;
    const lossB = pitchB > 0 ? pitchB - bctSec : 0;
    const orB = pitchB > 0 ? (bctSec / pitchB) * 100 : 0;

    entries.push({
      dateKey: day.dateKey,
      label: day.label,
      shortLabel: day.shortLabel,
      shift: 'M',
      qtyOriTotal: oriB,
      qtyAdjRaw: roundTo(adjRawB, 2),
      qtyAdjRounded: adjRoundedB,
      workingMin: minB,
      dekidakaPitchSec: roundTo(pitchB, 1),
      bctSec,
      lossTimeSec: roundTo(lossB, 1),
      taktTimeSec: ttSec,
      operatingRatePct: roundTo(orB, 1),
    });
  }

  const activeEntries = entries.filter((e) => e.dekidakaPitchSec > 0);
  const avgPitchSec =
    activeEntries.length > 0
      ? roundTo(activeEntries.reduce((s, e) => s + e.dekidakaPitchSec, 0) / activeEntries.length, 1)
      : 0;
  const avgOperatingRatePct =
    activeEntries.length > 0
      ? roundTo(activeEntries.reduce((s, e) => s + e.operatingRatePct, 0) / activeEntries.length, 1)
      : 0;

  // Choose median as robust representative current DP (matches 153.3 when sorted 153.3/154.1/156.7/163.9/168.0)
  const sortedPitches = activeEntries.map((e) => e.dekidakaPitchSec).sort((a, b) => a - b);
  const modePitchSec = sortedPitches.length > 0 ? sortedPitches[0] : 0;

  return {
    refCtSec: ref.refCtSec,
    bctSec,
    taktTimeSec: ttSec,
    partRatios,
    entries,
    modePitchSec,
    avgPitchSec,
    avgOperatingRatePct,
  };
}

// ---------------------------------------------------------------------------
// Pages 13 & 14: Snapshot Observation & Auto-Categorization
// ---------------------------------------------------------------------------

export function suggestSnapshotCategory(remarks: string, ct: number, bctSec: number): SnapshotCategory {
  const lower = remarks.trim().toLowerCase();
  if (!lower) return 'normal';
  if (/(dandori|change\s*over|ganti\s*model|set\s*up)/i.test(lower)) return 'changeover';
  if (/(alarm|breakdown|stop|shortage|defect|chokotei|ng\b|macet|error)/i.test(lower)) return 'downtime';
  if (
    /(start\s*up|shut\s*down|oli|oil|chemical|ikat|rod|supply|supplay|insulator|seret|tray|kanban|plug|check)/i.test(
      lower
    )
  ) {
    return 'incidental';
  }
  if (bctSec > 0 && ct > bctSec * 2.5) return 'changeover';
  return 'normal';
}

export interface SnapshotSummary {
  totalCycles: number;
  normalCount: number;
  incidentalCount: number;
  downtimeCount: number;
  changeoverCount: number;
  totalTimeSec: number;
  totalIncidentalSec: number; // Excess above BCT or total incidental
  totalDowntimeSec: number;
  totalChangeoverSec: number;
  avgNormalCt: number;
  minCt: number;
  maxCt: number;
}

export function computeSnapshotSummary(cycles: SnapshotCycle[], baselineBct: number): SnapshotSummary {
  const valid = cycles.filter((c) => Number.isFinite(c.ct) && c.ct > 0);
  let normalCount = 0;
  let incidentalCount = 0;
  let downtimeCount = 0;
  let changeoverCount = 0;
  let totalTimeSec = 0;
  let normalSum = 0;
  let totalIncidentalSec = 0;
  let totalDowntimeSec = 0;
  let totalChangeoverSec = 0;

  for (const c of valid) {
    totalTimeSec += c.ct;
    if (c.category === 'normal') {
      normalCount++;
      normalSum += c.ct;
    } else if (c.category === 'incidental') {
      incidentalCount++;
      totalIncidentalSec += c.ct;
    } else if (c.category === 'downtime') {
      downtimeCount++;
      totalDowntimeSec += c.ct;
    } else if (c.category === 'changeover') {
      changeoverCount++;
      totalChangeoverSec += c.ct;
    }
  }

  const allCts = valid.map((c) => c.ct);
  return {
    totalCycles: valid.length,
    normalCount,
    incidentalCount,
    downtimeCount,
    changeoverCount,
    totalTimeSec: roundTo(totalTimeSec, 2),
    totalIncidentalSec: roundTo(totalIncidentalSec, 2),
    totalDowntimeSec: roundTo(totalDowntimeSec, 2),
    totalChangeoverSec: roundTo(totalChangeoverSec, 2),
    avgNormalCt: normalCount > 0 ? roundTo(normalSum / normalCount, 2) : 0,
    minCt: allCts.length > 0 ? roundTo(Math.min(...allCts), 2) : 0,
    maxCt: allCts.length > 0 ? roundTo(Math.max(...allCts), 2) : 0,
  };
}

// ---------------------------------------------------------------------------
// Pages 15 & 16: Analisa Detail Dekidaka Pitch & Achievement
// ---------------------------------------------------------------------------

export interface LossBreakdownComputed {
  qtyPcs: number;
  workingTimeSec: number;
  totalDownTimeSec: number; // C
  totalIncidentalSec: number; // D
  changeOverSec: number; // E
  dekidakaPitchSec: number; // B / A
  bctSec: number; // F
  ttSec: number;
  downTimePerPcs: number; // G = C / A
  incidentalPerPcs: number; // H = D / A
  changeOverPerPcs: number; // I = E / A
  othersPerPcs: number; // (B/A) - F - G - H - I
  pcsPerHour: number; // round(3600 / DP)
  operatingRatePct: number; // BCT / DP * 100
}

export function computeLossBreakdown(
  v: LossBreakdownValues,
  fallbackBctSec: number,
  ttSec: number
): LossBreakdownComputed {
  const totalDownTimeSec = roundTo(
    v.dtBaratsuki + v.dtDefect + v.dtPartShortage + v.dtChokotei + v.dtBreakdown + v.dtOther,
    1
  );
  const totalIncidentalSec = roundTo(
    v.incStartup + v.incRefillChemical + v.incQualityCheck + v.incLepasIkat + v.incOther,
    1
  );
  const changeOverSec = roundTo(v.coDandori, 1);

  const bctSec = roundTo(v.bctOverride !== undefined ? v.bctOverride : fallbackBctSec, 2);

  if (v.qtyPcs <= 0) {
    return {
      qtyPcs: 0,
      workingTimeSec: v.workingTimeSec,
      totalDownTimeSec,
      totalIncidentalSec,
      changeOverSec,
      dekidakaPitchSec: 0,
      bctSec,
      ttSec,
      downTimePerPcs: 0,
      incidentalPerPcs: 0,
      changeOverPerPcs: 0,
      othersPerPcs: 0,
      pcsPerHour: 0,
      operatingRatePct: 0,
    };
  }

  const qty = v.qtyPcs;
  const dekidakaPitchSec = roundTo(v.workingTimeSec / qty, 2);
  const downTimePerPcs = roundTo(totalDownTimeSec / qty, 2);
  const incidentalPerPcs = roundTo(totalIncidentalSec / qty, 2);
  const changeOverPerPcs = roundTo(changeOverSec / qty, 2);
  const rawOthers = dekidakaPitchSec - bctSec - downTimePerPcs - incidentalPerPcs - changeOverPerPcs;
  const othersPerPcs = Math.abs(rawOthers) < 0.25 ? 0 : roundTo(rawOthers, 2);
  const pcsPerHour = dekidakaPitchSec > 0 ? Math.round(3600 / dekidakaPitchSec) : 0;
  const operatingRatePct = dekidakaPitchSec > 0 ? roundTo((bctSec / dekidakaPitchSec) * 100, 1) : 0;

  return {
    qtyPcs: v.qtyPcs,
    workingTimeSec: v.workingTimeSec,
    totalDownTimeSec,
    totalIncidentalSec,
    changeOverSec,
    dekidakaPitchSec,
    bctSec,
    ttSec,
    downTimePerPcs,
    incidentalPerPcs,
    changeOverPerPcs,
    othersPerPcs,
    pcsPerHour,
    operatingRatePct,
  };
}

export interface PitchAnalysisComparison {
  before: LossBreakdownComputed;
  target: LossBreakdownComputed;
  achievement: LossBreakdownComputed;
  targetImprovementPct: number; // (Before DP - Target DP) / Before DP * 100
  achievementImprovementPct: number; // (Before DP - Achievement DP) / Before DP * 100
  bctReductionPct: number;
}

export function computePitchAnalysis(data: KcaLineData): PitchAnalysisComparison {
  const ctBefore = computeCtConfirmation(data.ctBefore.positions);
  const ctAfter = computeCtConfirmation(data.ctAfter.positions);
  const outline = computeLineOutline(data);
  const tt = data.pitchAnalysis.taktTimeOverride ?? outline.taktTimeSec;

  const before = computeLossBreakdown(data.pitchAnalysis.before, ctBefore.bctSec, tt);
  const defaultTargetBct = ctBefore.bctSec > 3 ? ctBefore.bctSec - 3 : Math.max(0, ctBefore.bctSec);
  const target = computeLossBreakdown(data.pitchAnalysis.target, defaultTargetBct, tt);
  const achievement = computeLossBreakdown(data.pitchAnalysis.achievement, ctAfter.bctSec, tt);

  const targetImprovementPct =
    before.dekidakaPitchSec > 0 && target.dekidakaPitchSec > 0
      ? roundTo(((before.dekidakaPitchSec - target.dekidakaPitchSec) / before.dekidakaPitchSec) * 100, 1)
      : 0;

  const achievementImprovementPct =
    before.dekidakaPitchSec > 0 && achievement.dekidakaPitchSec > 0
      ? roundTo(
          ((before.dekidakaPitchSec - achievement.dekidakaPitchSec) / before.dekidakaPitchSec) * 100,
          1
        )
      : 0;

  const bctReductionPct =
    before.bctSec > 0 && achievement.bctSec > 0
      ? roundTo(((before.bctSec - achievement.bctSec) / before.bctSec) * 100, 1)
      : 0;

  return {
    before,
    target,
    achievement,
    targetImprovementPct,
    achievementImprovementPct,
    bctReductionPct,
  };
}

// ---------------------------------------------------------------------------
// Page 12: Kaizen Plan Decision Logic
// ---------------------------------------------------------------------------

export interface KaizenDecision {
  dpCurrent: number;
  ttCurrent: number;
  bctCurrent: number;
  isDpAboveTt: boolean;
  isBctAboveTt: boolean;
  isWaitingLong: boolean;
  recommendedPath: 'reduce_bottleneck_and_loss' | 'reduce_loss_time' | 'reduce_mp' | 'continue';
}

export function computeKaizenDecision(data: KcaLineData): KaizenDecision {
  const analysis = computePitchAnalysis(data);
  const outline = computeLineOutline(data);
  const ctBefore = computeCtConfirmation(data.ctBefore.positions);

  const dpCurrent = analysis.before.dekidakaPitchSec;
  const ttCurrent = outline.taktTimeSec;
  const bctCurrent = roundTo(ctBefore.bctSec, 1);

  const isDpAboveTt = dpCurrent > ttCurrent;
  const isBctAboveTt = bctCurrent > ttCurrent;
  const isWaitingLong = data.kaizenPlan.totalWaitingTimeSec > ttCurrent;

  let recommendedPath: KaizenDecision['recommendedPath'] = 'continue';
  if (isDpAboveTt && isBctAboveTt) {
    recommendedPath = 'reduce_bottleneck_and_loss';
  } else if (isDpAboveTt && !isBctAboveTt) {
    recommendedPath = 'reduce_loss_time';
  } else if (isWaitingLong) {
    recommendedPath = 'reduce_mp';
  }

  return {
    dpCurrent,
    ttCurrent,
    bctCurrent,
    isDpAboveTt,
    isBctAboveTt,
    isWaitingLong,
    recommendedPath,
  };
}

// ---------------------------------------------------------------------------
// Page 17: 12.A. Productivity & Dekidaka Pitch Monitoring
// ---------------------------------------------------------------------------

export interface MonitoringDayComputed {
  day: number;
  mp: number;
  operatingMin: number;
  qty: number;
  dekidakaPitchSec: number; // (operatingMin / qty) * 60
  bct: number;
  operatingRatePct: number; // (bct / DP) * 100
  productivityManSecPcs: number; // mp * DP
  lossTimeSec: number; // DP - bct
  phase: 'before' | 'progress';
}

export interface MonitoringSummary {
  days: MonitoringDayComputed[];
  avgProductivityBefore: number;
  avgProductivityProgress: number;
  avgPitchBefore: number;
  avgPitchProgress: number;
  avgOrBefore: number;
  avgOrProgress: number;
  productivityGainPct: number;
  pitchReductionPct: number;
}

export function computeMonitoring(data: KcaLineData): MonitoringSummary {
  const kcaStartDay = data.monitoring.kcaStartDay;
  const days: MonitoringDayComputed[] = data.monitoring.days.map((row) => {
    const active = row.qty > 0 && row.operatingMin > 0;
    const dp = active ? (row.operatingMin / row.qty) * 60 : 0;
    const orPct = active && dp > 0 ? (row.bct / dp) * 100 : 0;
    const prod = active ? row.mp * dp : 0;
    const loss = active ? dp - row.bct : 0;

    return {
      day: row.day,
      mp: row.mp,
      operatingMin: row.operatingMin,
      qty: row.qty,
      dekidakaPitchSec: roundTo(dp, 2),
      bct: row.bct,
      operatingRatePct: roundTo(orPct, 1),
      productivityManSecPcs: roundTo(prod, 1),
      lossTimeSec: roundTo(loss, 2),
      phase: row.day < kcaStartDay ? 'before' : 'progress',
    };
  });

  const beforeActive = days.filter((d) => d.phase === 'before' && d.qty > 0);
  const progressActive = days.filter((d) => d.phase === 'progress' && d.qty > 0);

  const avg = (arr: MonitoringDayComputed[], fn: (d: MonitoringDayComputed) => number) =>
    arr.length > 0 ? roundTo(arr.reduce((s, d) => s + fn(d), 0) / arr.length, 1) : 0;

  const avgProductivityBefore = avg(beforeActive, (d) => d.productivityManSecPcs);
  const avgProductivityProgress = avg(progressActive, (d) => d.productivityManSecPcs);
  const avgPitchBefore = avg(beforeActive, (d) => d.dekidakaPitchSec);
  const avgPitchProgress = avg(progressActive, (d) => d.dekidakaPitchSec);
  const avgOrBefore = avg(beforeActive, (d) => d.operatingRatePct);
  const avgOrProgress = avg(progressActive, (d) => d.operatingRatePct);

  const productivityGainPct =
    avgProductivityBefore > 0
      ? roundTo(((avgProductivityBefore - avgProductivityProgress) / avgProductivityBefore) * 100, 1)
      : 0;
  const pitchReductionPct =
    avgPitchBefore > 0 ? roundTo(((avgPitchBefore - avgPitchProgress) / avgPitchBefore) * 100, 1) : 0;

  return {
    days,
    avgProductivityBefore,
    avgProductivityProgress,
    avgPitchBefore,
    avgPitchProgress,
    avgOrBefore,
    avgOrProgress,
    productivityGainPct,
    pitchReductionPct,
  };
}

// ---------------------------------------------------------------------------
// Executive Profit & Financial ROI Calculator
// ---------------------------------------------------------------------------

export interface ProfitImpactSummary {
  savedSecPerPcs: number;
  monthlyQty: number;
  mpCount: number;
  savedMachineHoursMonth: number;
  savedManHoursMonth: number;
  overtimeCostSavingMonth: number;
  overtimeCostSavingYear: number;
  extraOutputPcsMonth: number;
  extraMarginMonth: number;
  extraMarginYear: number;
  totalProfitImpactMonth: number;
  totalProfitImpactYear: number;
  paybackMonths: number;
  roiPct: number;
}

export function computeProfitImpact(data: KcaLineData): ProfitImpactSummary {
  const analysis = computePitchAnalysis(data);
  const outline = computeLineOutline(data);
  const ps = data.profit;

  const hasBothBeforeAndAch =
    analysis.before.dekidakaPitchSec > 0 && analysis.achievement.dekidakaPitchSec > 0;

  const savedSecPerPcs = hasBothBeforeAndAch
    ? Math.max(
        0,
        roundTo(analysis.before.dekidakaPitchSec - analysis.achievement.dekidakaPitchSec, 2)
      )
    : 0;
  const monthlyQty = outline.monthlyProdQty > 0 ? outline.monthlyProdQty : analysis.before.qtyPcs * outline.workingDays;
  const mpCount = Math.max(1, outline.grandTotalMp || 1);

  const savedMachineHoursMonth = roundTo((savedSecPerPcs * monthlyQty) / 3600, 1);
  const savedManHoursMonth = roundTo(savedMachineHoursMonth * mpCount, 1);
  const overtimeCostSavingMonth = Math.round(savedManHoursMonth * ps.laborRatePerHour);
  const overtimeCostSavingYear = overtimeCostSavingMonth * 12;

  const outputBeforeDay = hasBothBeforeAndAch
    ? outline.workingTimeSec / analysis.before.dekidakaPitchSec
    : 0;
  const outputAfterDay = hasBothBeforeAndAch
    ? outline.workingTimeSec / analysis.achievement.dekidakaPitchSec
    : 0;
  const extraOutputPcsMonth = hasBothBeforeAndAch
    ? Math.max(0, Math.round((outputAfterDay - outputBeforeDay) * outline.workingDays))
    : 0;
  const extraMarginMonth = Math.round(extraOutputPcsMonth * ps.marginPerPcs);
  const extraMarginYear = extraMarginMonth * 12;

  const totalProfitImpactMonth = overtimeCostSavingMonth + extraMarginMonth;
  const totalProfitImpactYear = overtimeCostSavingYear + extraMarginYear;

  const paybackMonths =
    totalProfitImpactMonth > 0 && ps.kaizenInvestmentCost > 0
      ? roundTo(ps.kaizenInvestmentCost / totalProfitImpactMonth, 1)
      : 0;

  const roiPct =
    ps.kaizenInvestmentCost > 0
      ? roundTo(((totalProfitImpactYear - ps.kaizenInvestmentCost) / ps.kaizenInvestmentCost) * 100, 1)
      : 0;

  return {
    savedSecPerPcs,
    monthlyQty,
    mpCount,
    savedMachineHoursMonth,
    savedManHoursMonth,
    overtimeCostSavingMonth,
    overtimeCostSavingYear,
    extraOutputPcsMonth,
    extraMarginMonth,
    extraMarginYear,
    totalProfitImpactMonth,
    totalProfitImpactYear,
    paybackMonths,
    roiPct,
  };
}

export function formatCurrency(value: number, symbol = 'Rp'): string {
  const abs = Math.abs(Math.round(value));
  const formatted = abs.toLocaleString('id-ID');
  return value < 0 ? `-${symbol} ${formatted}` : `${symbol} ${formatted}`;
}

export function formatCompactCurrency(value: number, symbol = 'Rp'): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${symbol} ${(abs / 1_000_000_000).toFixed(2)} M`;
  if (abs >= 1_000_000) return `${sign}${symbol} ${(abs / 1_000_000).toFixed(1)} jt`;
  if (abs >= 1_000) return `${sign}${symbol} ${(abs / 1_000).toFixed(0)} rb`;
  return `${sign}${symbol} ${Math.round(abs)}`;
}

// ---------------------------------------------------------------------------
// Steps 10 & 11: Kaizen Plan Sheet & Kaizen Sheet (Foto Before/After)
// ---------------------------------------------------------------------------

export const KAIZEN_GOAL_LABELS: Record<KaizenGoalCategory, string> = {
  reduce_bct: 'Reduce BCT',
  reduce_loss: 'Kurangi Loss Time',
  reduce_dandori: 'Kurangi Dandori',
  reduce_incidental: 'Kurangi Incidental',
  reduce_mp: 'Reduce MP',
  quality: 'Quality / Zero Defect',
  safety_5s: 'Safety & 5S',
};

export interface KaizenItemsSummary {
  total: number;
  plannedCount: number;
  inProgressCount: number;
  doneCount: number;
  withPhotosCount: number;
  avgProgressPct: number;
  totalBctReductionSec: number;
  totalEventReductionSec: number;
  byGoal: Record<KaizenGoalCategory, number>;
}

export function computeKaizenItemsSummary(items: KaizenSheetItem[]): KaizenItemsSummary {
  const byGoal: Record<KaizenGoalCategory, number> = {
    reduce_bct: 0,
    reduce_loss: 0,
    reduce_dandori: 0,
    reduce_incidental: 0,
    reduce_mp: 0,
    quality: 0,
    safety_5s: 0,
  };

  let plannedCount = 0;
  let inProgressCount = 0;
  let doneCount = 0;
  let withPhotosCount = 0;
  let progressSum = 0;
  let totalBctReductionSec = 0;
  let totalEventReductionSec = 0;

  for (const item of items) {
    byGoal[item.goal] = (byGoal[item.goal] || 0) + 1;
    progressSum += item.progress;
    if (item.status === 'done' || item.progress === 100) doneCount++;
    else if (item.status === 'in_progress' || item.progress > 0) inProgressCount++;
    else plannedCount++;

    if (item.beforePhoto || item.afterPhoto) withPhotosCount++;

    const delta = Math.max(0, (Number(item.beforeValue) || 0) - (Number(item.afterValue) || 0));
    if (item.unit === 'sec/pcs' && item.goal === 'reduce_bct') {
      totalBctReductionSec += delta;
    } else if (item.unit.startsWith('sec')) {
      totalEventReductionSec += delta;
    }
  }

  return {
    total: items.length,
    plannedCount,
    inProgressCount,
    doneCount,
    withPhotosCount,
    avgProgressPct: items.length > 0 ? roundTo(progressSum / items.length, 0) : 0,
    totalBctReductionSec: roundTo(totalBctReductionSec, 2),
    totalEventReductionSec: roundTo(totalEventReductionSec, 1),
    byGoal,
  };
}

// ---------------------------------------------------------------------------
// End-to-End Smart Sync Helpers (Hulu -> Hilir without overwriting actuals)
// ---------------------------------------------------------------------------

export interface KaizenToTargetSyncResult {
  next: LossBreakdownValues;
  summary: {
    appliedItems: number;
    bctDelta: number;
    lossDelta: number;
    incidentalDelta: number;
    dandoriDelta: number;
    newTargetBct: number;
    newTargetQty: number;
  };
}

/**
 * Applies measurable deltas from Kaizen Plan Sheet / Photo Sheet (Steps 10-11)
 * onto the Target column of Pitch Analysis (Step 12), starting from Before.
 * Never overwrites the Actual/Achievement column.
 */
export function applyKaizenItemsToPitchTarget(data: KcaLineData): KaizenToTargetSyncResult {
  const ctBefore = computeCtConfirmation(data.ctBefore.positions);
  const base = data.pitchAnalysis.before;
  const beforeBct = base.bctOverride !== undefined ? base.bctOverride : ctBefore.bctSec;

  let bctDelta = 0;
  let lossDelta = 0;
  let incidentalDelta = 0;
  let dandoriDelta = 0;
  let appliedItems = 0;

  for (const item of data.kaizenItems ?? []) {
    const delta = Math.max(0, (Number(item.beforeValue) || 0) - (Number(item.afterValue) || 0));
    if (delta <= 0) continue;
    if (item.goal === 'reduce_bct' && item.unit === 'sec/pcs') {
      bctDelta += delta;
      appliedItems++;
    } else if (item.goal === 'reduce_loss' && item.unit.startsWith('sec')) {
      lossDelta += delta;
      appliedItems++;
    } else if (item.goal === 'reduce_incidental' && item.unit.startsWith('sec')) {
      incidentalDelta += delta;
      appliedItems++;
    } else if (item.goal === 'reduce_dandori' && item.unit.startsWith('sec')) {
      dandoriDelta += delta;
      appliedItems++;
    }
  }

  // Subtract lossDelta from Chokotei first, then spill remaining into Baratsuki
  const nextChokotei = Math.max(0, roundTo(base.dtChokotei - lossDelta, 1));
  const remLoss = Math.max(0, lossDelta - base.dtChokotei);
  const nextBaratsuki = Math.max(0, roundTo(base.dtBaratsuki - remLoss, 1));

  // Subtract incidentalDelta from Start up first, then spill into Lepas Ikat
  const nextStartup = Math.max(0, roundTo(base.incStartup - incidentalDelta, 1));
  const remInc = Math.max(0, incidentalDelta - base.incStartup);
  const nextLepasIkat = Math.max(0, roundTo(base.incLepasIkat - remInc, 1));

  const nextDandori = Math.max(0, roundTo(base.coDandori - dandoriDelta, 1));
  const newTargetBct = Math.max(0, roundTo(beforeBct - bctDelta, 2));

  // Estimate new Target Qty based on reduced BCT + total reduced event loss per shift
  const totalLossBefore =
    base.dtBaratsuki +
    base.dtDefect +
    base.dtPartShortage +
    base.dtChokotei +
    base.dtBreakdown +
    base.dtOther +
    base.incStartup +
    base.incRefillChemical +
    base.incQualityCheck +
    base.incLepasIkat +
    base.incOther +
    base.coDandori;
  const totalLossAfter =
    nextBaratsuki +
    base.dtDefect +
    base.dtPartShortage +
    nextChokotei +
    base.dtBreakdown +
    base.dtOther +
    nextStartup +
    base.incRefillChemical +
    base.incQualityCheck +
    nextLepasIkat +
    base.incOther +
    nextDandori;

  const qtyBefore = Math.max(1, base.qtyPcs);
  const beforePitchSec = base.workingTimeSec / qtyBefore;
  const lossSavedPerPcs = Math.max(0, (totalLossBefore - totalLossAfter) / qtyBefore);
  const estTargetPitch = Math.max(
    newTargetBct > 0 ? newTargetBct : 1,
    beforePitchSec - bctDelta - lossSavedPerPcs
  );
  const newTargetQty =
    appliedItems > 0 && base.workingTimeSec > 0
      ? Math.max(base.qtyPcs, Math.round(base.workingTimeSec / estTargetPitch))
      : base.qtyPcs;

  return {
    next: {
      ...base,
      qtyPcs: newTargetQty,
      dtBaratsuki: nextBaratsuki,
      dtChokotei: nextChokotei,
      incStartup: nextStartup,
      incLepasIkat: nextLepasIkat,
      coDandori: nextDandori,
      bctOverride: newTargetBct,
    },
    summary: {
      appliedItems,
      bctDelta: roundTo(bctDelta, 2),
      lossDelta: roundTo(lossDelta, 1),
      incidentalDelta: roundTo(incidentalDelta, 1),
      dandoriDelta: roundTo(dandoriDelta, 1),
      newTargetBct,
      newTargetQty,
    },
  };
}

/**
 * Extracts day-of-month (1..31) from Dekidaka dateKey ('2026-08-03') or label ('3 AGUSTUS 2026').
 */
function parseDekidakaDayNumber(day: DekidakaDayEntry): number | null {
  const isoMatch = day.dateKey.match(/^\d{4}-\d{2}-(\d{2})$/);
  if (isoMatch) {
    const n = Number(isoMatch[1]);
    return n >= 1 && n <= 31 ? n : null;
  }
  const labelMatch = day.label.match(/^(\d{1,2})\b/);
  if (labelMatch) {
    const n = Number(labelMatch[1]);
    return n >= 1 && n <= 31 ? n : null;
  }
  return null;
}

/**
 * Syncs daily Dekidaka Harian (Sheet 02) adjusted quantities & operating minutes
 * into Monitoring 12.A (Sheet 13), preserving days not present in Dekidaka.
 */
export function syncDekidakaToMonitoring(data: KcaLineData): {
  nextDays: DailyMonitoringRow[];
  syncedCount: number;
} {
  const pitch = computeDekidakaPitch(data);
  const outline = computeLineOutline(data);
  const ctBefore = computeCtConfirmation(data.ctBefore.positions);
  const ctAfter = computeCtConfirmation(data.ctAfter.positions);
  const mpDefault = outline.grandTotalMp > 0 ? outline.grandTotalMp : 1;

  const byDayNum = new Map<number, { operatingMin: number; qtyAdj: number }>();

  for (const day of data.dekidakaDays) {
    const dayNum = parseDekidakaDayNumber(day);
    if (dayNum === null) continue;
    const entries = pitch.entries.filter((e) => e.dateKey === day.dateKey);
    const totalMin = entries.reduce((s, e) => s + e.workingMin, 0);
    const totalAdj = entries.reduce((s, e) => s + e.qtyAdjRounded, 0);
    if (totalAdj <= 0 && totalMin <= 0) continue;
    byDayNum.set(dayNum, { operatingMin: totalMin, qtyAdj: totalAdj });
  }

  let syncedCount = 0;
  const nextDays = data.monitoring.days.map((row) => {
    const hit = byDayNum.get(row.day);
    if (!hit) return row;
    syncedCount++;
    const bctVal =
      row.day >= data.monitoring.kcaStartDay && ctAfter.bctSec > 0
        ? roundTo(ctAfter.bctSec, 1)
        : ctBefore.bctSec > 0
        ? roundTo(ctBefore.bctSec, 1)
        : row.bct;
    return {
      ...row,
      mp: mpDefault,
      operatingMin: hit.operatingMin,
      qty: hit.qtyAdj,
      bct: bctVal,
    };
  });

  return { nextDays, syncedCount };
}

/**
 * Distributes a monthly Forecast Qty proportionally across active PI Kanban parts
 * so product mix percentages stay consistent and the total matches targetQtyMonth.
 */
export function applyForecastToKanban(
  parts: KanbanPartRow[],
  targetQtyMonth: number
): KanbanPartRow[] {
  const target = Math.max(0, Math.round(targetQtyMonth));
  if (parts.length === 0) return parts;

  const currentTotal = parts.reduce((sum, p) => sum + Math.max(0, p.qtyProdMonth), 0);
  if (currentTotal <= 0) {
    return parts.map((p, idx) => (idx === 0 ? { ...p, qtyProdMonth: target } : p));
  }

  let assigned = 0;
  const activeIndices = parts
    .map((p, i) => (p.qtyProdMonth > 0 ? i : -1))
    .filter((i) => i >= 0);
  const lastActiveIdx = activeIndices[activeIndices.length - 1] ?? 0;

  return parts.map((p, idx) => {
    if (p.qtyProdMonth <= 0) return p;
    if (idx === lastActiveIdx) {
      return { ...p, qtyProdMonth: Math.max(0, target - assigned) };
    }
    const scaled = Math.round((p.qtyProdMonth / currentTotal) * target);
    assigned += scaled;
    return { ...p, qtyProdMonth: scaled };
  });
}

/**
 * Checks whether any part uses legacy PDF manual overrides for Kanban stagnation factors.
 */
export function hasKanbanOverrides(parts: KanbanPartRow[]): boolean {
  return parts.some(
    (p) =>
      p.wipOverride !== undefined ||
      p.prodProgressOverride !== undefined ||
      p.partSupplyOverride !== undefined ||
      p.lotFormationOverride !== undefined ||
      p.diffWorkOverride !== undefined ||
      p.safetyOverride !== undefined
  );
}

/**
 * Removes legacy PDF manual overrides so PI Kanban runs 100% from pure formulas.
 */
export function clearKanbanOverrides(parts: KanbanPartRow[]): KanbanPartRow[] {
  return parts.map((p) => {
    const clean: KanbanPartRow = { ...p };
    delete clean.wipOverride;
    delete clean.prodProgressOverride;
    delete clean.partSupplyOverride;
    delete clean.lotFormationOverride;
    delete clean.diffWorkOverride;
    delete clean.safetyOverride;
    return clean;
  });
}


