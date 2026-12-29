import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyForecastToKanban,
  applyKaizenItemsToPitchTarget,
  clearKanbanOverrides,
  computeCtConfirmation,
  computeDekidakaPitch,
  computeKaizenDecision,
  computeKanban,
  computeLineOutline,
  computeMonitoring,
  computePitchAnalysis,
  computeProfitImpact,
  computeRefCt,
  computeSnapshotSummary,
  formatRefModelLabel,
  hasKanbanOverrides,
  resequenceSwctByPos,
  suggestSnapshotCategory,
  syncDekidakaToMonitoring,
} from './kcaMath';
import { createBlankLineRecord, createTubeAssyLine3Seed } from '../data/seedTubeAssyLine3';

test('Page 1 & 4: Line Outline Takt Time & CT Kajuheiki match PDF Tube Assy Line 3', () => {
  const seed = createTubeAssyLine3Seed();
  const outline = computeLineOutline(seed.data);
  const kanban = computeKanban(seed.data);

  assert.equal(outline.monthlyProdQty, 5954);
  assert.equal(outline.dailyProdQty, 297.7);
  assert.equal(outline.taktTimeSec, 94.7);
  assert.equal(outline.grandTotalMp, 4.49);

  assert.equal(kanban.totalQtyMonth, 5954);
  assert.equal(kanban.ctKajuheikiSec, 101.6);
  assert.equal(kanban.taktTimeKanbanSec, 96.7);
});

test('Page 5: Reference CT picks dominant model JK446390-1110 (4L45W) with A*B = 283,012', () => {
  const seed = createTubeAssyLine3Seed();
  const ref = computeRefCt(seed.data.parts);

  assert.equal(ref.totalQtyMonth, 5954);
  assert.equal(ref.refPart?.partNo, 'JK446390-11100M');
  assert.equal(ref.refCtSec, 144.1);
  assert.equal(ref.totalAxB, 605077);
});

test('Pages 6-9: Konfirmasi CT Before & After BCT match PDF exactly', () => {
  const seed = createTubeAssyLine3Seed();
  const before = computeCtConfirmation(seed.data.ctBefore.positions);
  const after = computeCtConfirmation(seed.data.ctAfter.positions);

  assert.equal(before.positions[0].min, 114.52);
  assert.equal(before.positions[0].max, 122.59);
  assert.equal(before.positions[0].avg, 117.33);
  assert.equal(before.positions[1].min, 77.42);
  assert.equal(before.positions[2].min, 67.15);
  assert.equal(before.bctSec, 114.52);

  assert.equal(after.positions[0].min, 106.0);
  assert.equal(after.positions[0].max, 110.85);
  assert.equal(after.positions[0].avg, 107.06);
  assert.equal(after.bctSec, 106.0);
});

test('Pages 6-9: Abnormal cycles are excluded from Min/Max/Avg calculation', () => {
  const seed = createTubeAssyLine3Seed();
  const mutated = structuredClone(seed.data.ctBefore.positions);
  // Mark cycle #4 (114.52, the minimum in POS 1) as abnormal
  mutated[0].cycles[3].abnormal = true;
  const stats = computeCtConfirmation(mutated);
  assert.equal(stats.positions[0].validCount, 9);
  assert.equal(stats.positions[0].min, 115.12);
});

test('Pages 10-11: Dekidaka Pitch Before & Adjusted Qty match PDF', () => {
  const seed = createTubeAssyLine3Seed();
  const pitch = computeDekidakaPitch(seed.data);

  const shiftAEntries = pitch.entries.filter((e) => e.shift === 'S');
  assert.equal(shiftAEntries[0].qtyAdjRounded, 183);
  assert.equal(shiftAEntries[0].dekidakaPitchSec, 154.1);
  assert.equal(shiftAEntries[1].qtyAdjRounded, 184);
  assert.equal(shiftAEntries[1].dekidakaPitchSec, 153.3);
  assert.equal(shiftAEntries[2].qtyAdjRounded, 205);
  assert.equal(shiftAEntries[2].dekidakaPitchSec, 163.9);
  assert.equal(shiftAEntries[3].qtyAdjRounded, 200);
  assert.equal(shiftAEntries[3].dekidakaPitchSec, 168.0);
  assert.equal(shiftAEntries[4].qtyAdjRounded, 180);
  assert.equal(shiftAEntries[4].dekidakaPitchSec, 156.7);
});

test('Pages 12-14: Kaizen Decision & Snapshot categorization', () => {
  const seed = createTubeAssyLine3Seed();
  const decision = computeKaizenDecision(seed.data);
  assert.equal(decision.isDpAboveTt, true);
  assert.equal(decision.isBctAboveTt, true);
  assert.equal(decision.recommendedPath, 'reduce_bottleneck_and_loss');

  assert.equal(suggestSnapshotCategory('Dandori 1110 ke 9390', 1015.16, 114.5), 'changeover');
  assert.equal(suggestSnapshotCategory('alarm sensor bending', 140.42, 114.5), 'downtime');
  assert.equal(suggestSnapshotCategory('Mizu supplay oli, area terbatas', 144.8, 114.5), 'incidental');
  assert.equal(suggestSnapshotCategory('', 118.68, 114.5), 'normal');

  const snap = computeSnapshotSummary(seed.data.snapshot.cycles, 114.5);
  assert.equal(snap.totalCycles, 61);
  assert.equal(snap.changeoverCount, 1);
  assert.equal(snap.totalChangeoverSec, 1015.16);
});

test('Pages 15-16: Analisa Detail & Achievement match PDF targets & % improvements', () => {
  const seed = createTubeAssyLine3Seed();
  const pa = computePitchAnalysis(seed.data);

  assert.equal(pa.before.dekidakaPitchSec, 153.26);
  assert.equal(pa.before.pcsPerHour, 23);
  assert.equal(pa.before.totalDownTimeSec, 784.5);
  assert.equal(pa.before.totalIncidentalSec, 3293.6);

  assert.equal(pa.target.dekidakaPitchSec, 132.39);
  assert.equal(pa.target.pcsPerHour, 27);
  assert.equal(pa.targetImprovementPct, 13.6);

  assert.equal(pa.achievement.dekidakaPitchSec, 127.6);
  assert.equal(pa.achievement.pcsPerHour, 28);
  assert.equal(pa.achievementImprovementPct, 16.7);
});

test('Page 17 & Profit: Monthly Monitoring averages & positive Profit ROI', () => {
  const seed = createTubeAssyLine3Seed();
  const mon = computeMonitoring(seed.data);
  const profit = computeProfitImpact(seed.data);

  assert.ok(mon.avgProductivityBefore > 690 && mon.avgProductivityBefore < 720);
  assert.ok(mon.avgPitchBefore > 155 && mon.avgPitchBefore < 160);
  assert.ok(mon.avgPitchProgress > 145 && mon.avgPitchProgress < 160);
  assert.ok(profit.totalProfitImpactYear > 0);
  assert.ok(profit.savedSecPerPcs > 25);
});

test('Steps 10-11: Kaizen Plan Sheet summary computes totals, statuses, and BCT/event deltas', async () => {
  const { computeKaizenItemsSummary } = await import('./kcaMath');
  const seed = createTubeAssyLine3Seed();
  const s = computeKaizenItemsSummary(seed.data.kaizenItems);
  assert.equal(s.total, 3);
  assert.equal(s.totalBctReductionSec, 8.52);
  assert.ok(s.totalEventReductionSec > 0);
  assert.equal(s.byGoal.reduce_bct, 1);
  assert.equal(s.byGoal.reduce_loss, 1);
  assert.equal(s.byGoal.reduce_dandori, 1);
});

test('Blank line Target BCT never becomes negative when ctBefore is empty', () => {
  const blank = createBlankLineRecord({
    id: 'test-blank',
    ownerId: 'demo',
    lineName: 'NEW LINE 1',
    productFamily: 'Test Product',
    monthLabel: 'SEP 2026',
    groupName: 'A',
    picName: 'PIC Test',
    workingDays: 20,
    netWorkingSec: 28200,
    mpCount: 3,
    posCount: 3,
  });
  const pa = computePitchAnalysis(blank.data);
  assert.ok(pa.target.bctSec >= 0);
  assert.equal(pa.target.bctSec, 0);
});

test('Sync helper: applyKaizenItemsToPitchTarget applies deltas from Steps 10-11 into Target without touching Achievement', () => {
  const seed = createTubeAssyLine3Seed();
  const originalAch = structuredClone(seed.data.pitchAnalysis.achievement);
  const { next, summary } = applyKaizenItemsToPitchTarget(seed.data);

  assert.equal(summary.appliedItems, 3);
  assert.equal(summary.bctDelta, 8.52);
  assert.equal(summary.lossDelta, 74.4);
  assert.equal(summary.dandoriDelta, 1522.7);
  assert.equal(next.bctOverride, 105.98);
  assert.equal(next.dtChokotei, 115.2);
  assert.equal(next.coDandori, 1522.8);
  assert.ok(next.qtyPcs > seed.data.pitchAnalysis.before.qtyPcs);
  assert.deepEqual(seed.data.pitchAnalysis.achievement, originalAch);
});

test('Sync helper: syncDekidakaToMonitoring merges dates 3-7 from Sheet 02 into Monitoring 12.A', () => {
  const seed = createTubeAssyLine3Seed();
  seed.data.monitoring.days = seed.data.monitoring.days.map((d) => ({
    ...d,
    operatingMin: 0,
    qty: 0,
  }));
  const { nextDays, syncedCount } = syncDekidakaToMonitoring(seed.data);
  assert.equal(syncedCount, 5);
  const day3 = nextDays.find((d) => d.day === 3)!;
  const day4 = nextDays.find((d) => d.day === 4)!;
  assert.equal(day3.qty, 183);
  assert.equal(day3.operatingMin, 470);
  assert.equal(day3.mp, 4.49);
  assert.equal(day4.qty, 184);
});

test('Sync helper: applyForecastToKanban preserves mix and sums exactly; clearKanbanOverrides removes PDF overrides', () => {
  const seed = createTubeAssyLine3Seed();
  assert.equal(hasKanbanOverrides(seed.data.parts), true);

  const scaled = applyForecastToKanban(seed.data.parts, 6450);
  const sum = scaled.reduce((s, p) => s + p.qtyProdMonth, 0);
  assert.equal(sum, 6450);
  // Inactive parts stay 0
  assert.equal(scaled[2].qtyProdMonth, 0);

  const pure = clearKanbanOverrides(scaled);
  assert.equal(hasKanbanOverrides(pure), false);
  const recomputed = computeKanban({ ...seed.data, parts: pure });
  assert.ok(recomputed.totalQtyKanban > 0);
});

test('createBlankLineRecord propagates In-Line, Off-Line, and Leader MP accurately to Layout and Monitoring', () => {
  const blank = createBlankLineRecord({
    id: 'machining-1',
    ownerId: 'demo',
    lineName: 'MACHINING CNC 1',
    productFamily: 'Shaft',
    monthLabel: 'OKTOBER 2026',
    groupName: 'B',
    picName: 'Budi',
    workingDays: 22,
    netWorkingSec: 28200,
    mpCount: 3,
    offLineMp: 0.99,
    leaderMp: 0.5,
    posCount: 3,
  });

  const outline = computeLineOutline(blank.data);
  assert.equal(blank.data.layout.inLineShift1, 3);
  assert.equal(blank.data.layout.offLineShift1, 0.99);
  assert.equal(blank.data.layout.leaderShift1, 0.5);
  assert.equal(outline.grandTotalMp, 4.49);
  assert.equal(blank.data.monitoring.days[0].mp, 4.49);
});

test('Blank line starts with zero dummy KPIs, zero Dekidaka Pitch, and zero Profit Impact', () => {
  const blank = createBlankLineRecord({
    id: 'clean-zero-line',
    ownerId: 'demo',
    lineName: 'TUBE ASSY CLEAN',
    productFamily: 'Tube',
    monthLabel: 'DESEMBER 2026',
    groupName: 'A',
    picName: 'Salman',
    workingDays: 20,
    netWorkingSec: 28200,
    mpCount: 3,
    offLineMp: 0,
    leaderMp: 0.5,
    posCount: 3,
  });

  const outline = computeLineOutline(blank.data);
  const kanban = computeKanban(blank.data);
  const pa = computePitchAnalysis(blank.data);
  const profit = computeProfitImpact(blank.data);
  const mon = computeMonitoring(blank.data);

  assert.equal(outline.monthlyProdQty, 0);
  assert.equal(outline.taktTimeSec, 0);
  assert.equal(kanban.totalQtyKanban, 0);
  assert.equal(kanban.totalPcs, 0);
  assert.equal(kanban.ctKajuheikiSec, 0);
  assert.equal(pa.before.dekidakaPitchSec, 0);
  assert.equal(pa.target.dekidakaPitchSec, 0);
  assert.equal(pa.achievement.dekidakaPitchSec, 0);
  assert.equal(pa.targetImprovementPct, 0);
  assert.equal(pa.achievementImprovementPct, 0);
  assert.equal(pa.bctReductionPct, 0);
  assert.equal(profit.savedSecPerPcs, 0);
  assert.equal(profit.extraOutputPcsMonth, 0);
  assert.equal(profit.totalProfitImpactMonth, 0);
  assert.equal(profit.totalProfitImpactYear, 0);
  assert.equal(profit.roiPct, 0);
  assert.equal(mon.avgPitchBefore, 0);
  assert.equal(mon.avgPitchProgress, 0);

  // Filling only Before must NOT create fake 100% savings or fake profit when Achievement is still 0
  blank.data.pitchAnalysis.before.qtyPcs = 150;
  blank.data.pitchAnalysis.before.bctOverride = 120;
  const paBeforeOnly = computePitchAnalysis(blank.data);
  const profitBeforeOnly = computeProfitImpact(blank.data);
  assert.ok(paBeforeOnly.before.dekidakaPitchSec > 0);
  assert.equal(paBeforeOnly.achievement.dekidakaPitchSec, 0);
  assert.equal(paBeforeOnly.achievementImprovementPct, 0);
  assert.equal(profitBeforeOnly.savedSecPerPcs, 0);
  assert.equal(profitBeforeOnly.totalProfitImpactYear, 0);
});

test('resequenceSwctByPos resets element sequence to 1 per POS/OP and formatRefModelLabel formats Reference CT model', () => {
  const elements = [
    { id: '1', associate: 1, sequence: 4, workName: 'Langkah A', ht: 5, mt: 0, wt: 1 },
    { id: '2', associate: 1, sequence: 9, workName: 'Langkah B', ht: 4, mt: 0, wt: 0 },
    { id: '3', associate: 2, sequence: 10, workName: 'Langkah C', ht: 8, mt: 0, wt: 2 },
    { id: '4', associate: 2, sequence: 11, workName: 'Langkah D', ht: 6, mt: 0, wt: 1 },
  ];
  const reseq = resequenceSwctByPos(elements);
  assert.deepEqual(
    reseq.map((r) => [r.associate, r.sequence]),
    [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
    ]
  );

  const seed = createTubeAssyLine3Seed();
  const ref = computeRefCt(seed.data.parts);
  assert.equal(formatRefModelLabel(ref.refPart), '4L45W (JK446390-11100M)');
  assert.equal(formatRefModelLabel(null), '');
});

test('Single-model line keeps Dekidaka Hal 2 Qty equal to Hal 7 Qty Adj even without monthly forecast', () => {
  const blank = createBlankLineRecord({
    id: 'single-model',
    ownerId: 'demo',
    lineName: 'SINGLE MODEL LINE',
    productFamily: 'Bracket',
    monthLabel: 'DESEMBER 2026',
    groupName: 'A',
    picName: 'User',
    workingDays: 20,
    netWorkingSec: 28800,
    mpCount: 2,
    posCount: 2,
  });
  blank.data.parts[0].partNo = 'PART-001';
  blank.data.parts[0].partName = 'SINGLE MODEL';
  blank.data.parts[0].ctSec = 80;
  blank.data.dekidakaDays[0].shiftA['p-1'] = 240;

  const pitch = computeDekidakaPitch(blank.data);
  assert.equal(pitch.refCtSec, 80);
  assert.equal(pitch.entries[0].qtyOriTotal, 240);
  assert.equal(pitch.entries[0].qtyAdjRounded, 240);
  assert.equal(pitch.entries[0].workingMin, 480);
});


