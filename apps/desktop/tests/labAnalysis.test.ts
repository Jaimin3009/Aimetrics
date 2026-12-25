import { describe, expect, it } from 'vitest';
import { createLabPlan, type LabPlan, type PadSize } from '@valo-sens-lab/core';
import { type SessionSummary } from '@valo-sens-lab/engine';
import { analyzeLab } from '../src/components/lab/labAnalysis';

const DPI = 800;
const PAD: PadSize = 'medium';
const PLAN: LabPlan = createLabPlan('quick', [0.15, 0.17], 42);

interface ShotOverrides {
  readonly outcome?: 'hit' | 'miss' | 'timeout' | 'invalid';
  readonly ttkMs?: number | null;
  readonly angularDistanceDeg?: number | null;
  readonly targetRDeg?: number;
  readonly targetYawDeg?: number;
  readonly targetPitchDeg?: number;
  readonly trajectory?: number[];
}

interface StabilityValues {
  readonly rmsRadialDeg: number;
  readonly jitterRmsDeg: number;
  readonly unintentionalCorrectionCount: number;
  readonly timeInTargetPct: number;
}

interface TrackingValues {
  readonly timeOnTargetPct: number;
  readonly maeDeg: number;
  readonly lagMs: number;
  readonly lostTargetEvents: number;
}

interface ModuleRows {
  readonly flick: readonly ShotOverrides[];
  readonly micro: readonly ShotOverrides[];
  readonly stability: readonly StabilityValues[];
  readonly tracking: readonly TrackingValues[];
  readonly firstShot: readonly ShotOverrides[];
}

function baseSummary(sens: number): SessionSummary {
  return {
    score: 0,
    accuracy: 0,
    hits: 0,
    misses: 0,
    shots: 0,
    durationMs: 0,
    activeMs: 0,
    pausedMs: 0,
    trials: [],
    lowFps: false,
    engineVersion: '0.1.0',
    seed: 42,
    sensUsed: sens,
    trackingTimeOnTargetMs: 0,
    stabilityProgressMs: 0,
    stabilitySamples: 0,
    extraMetrics: {},
  };
}

function shotSummary(sens: number, overrides: ShotOverrides): SessionSummary {
  const {
    outcome = 'hit',
    ttkMs = 300,
    angularDistanceDeg = 0.05,
    targetRDeg = 0.9,
    targetYawDeg = 5,
    targetPitchDeg = 0,
    trajectory = [0, 0, 0, 300, 5, 0],
  } = overrides;
  const trial = {
    idx: 0,
    outcome,
    targetYawDeg,
    targetPitchDeg,
    targetRDeg,
    shotYawDeg: targetYawDeg,
    shotPitchDeg: 0,
    visibleAtMs: 0,
    shotAtMs: ttkMs ?? 0,
    metrics: { ttkMs, angularDistanceDeg },
    trajectory: new Float32Array(trajectory),
  };
  return { ...baseSummary(sens), trials: [trial] };
}

function stabilitySummary(sens: number, values: StabilityValues): SessionSummary {
  return {
    ...baseSummary(sens),
    extraMetrics: {
      labMetrics: {
        ...values,
        meanRadialDeg: values.rmsRadialDeg,
        sigmaXDeg: 0,
        sigmaYDeg: 0,
        biasXDeg: 0,
        biasYDeg: 0,
        pathLengthDegPerSec: 0,
        driftRmsDeg: 0,
        angularStepDeg: 0.0119,
        stabilityScore: 50,
      },
    },
  };
}

function trackingSummary(sens: number, values: TrackingValues): SessionSummary {
  return {
    ...baseSummary(sens),
    extraMetrics: {
      labMetrics: {
        ...values,
        rmseDeg: values.maeDeg,
        meanReacquisitionMs: null,
        perSecondOnTargetPct: [values.timeOnTargetPct],
        consistencyCv: 0,
      },
    },
  };
}

function shots(count: number, overrides: Partial<ShotOverrides>): readonly ShotOverrides[] {
  return Array.from({ length: count }, () => ({ ...overrides }));
}

function goodSet(): ModuleRows {
  return {
    flick: shots(20, { outcome: 'hit', ttkMs: 300, angularDistanceDeg: 0.05 }),
    micro: shots(20, { outcome: 'hit', ttkMs: 300, angularDistanceDeg: 0.05 }),
    stability: Array.from({ length: 3 }, () => ({
      rmsRadialDeg: 0.1,
      jitterRmsDeg: 0.05,
      unintentionalCorrectionCount: 0,
      timeInTargetPct: 100,
    })),
    tracking: Array.from({ length: 2 }, () => ({
      timeOnTargetPct: 95,
      maeDeg: 0.1,
      lagMs: 20,
      lostTargetEvents: 0,
    })),
    firstShot: shots(20, { outcome: 'hit', ttkMs: 300, angularDistanceDeg: 0.05 }),
  };
}

function badSet(): ModuleRows {
  return {
    flick: shots(20, { outcome: 'miss', ttkMs: 900, angularDistanceDeg: 4.5 }),
    micro: shots(20, { outcome: 'miss', ttkMs: 900, angularDistanceDeg: 4.5 }),
    stability: Array.from({ length: 3 }, () => ({
      rmsRadialDeg: 3.0,
      jitterRmsDeg: 1.5,
      unintentionalCorrectionCount: 10,
      timeInTargetPct: 10,
    })),
    tracking: Array.from({ length: 2 }, () => ({
      timeOnTargetPct: 30,
      maeDeg: 3.0,
      lagMs: 200,
      lostTargetEvents: 5,
    })),
    firstShot: shots(20, { outcome: 'miss', ttkMs: 900, angularDistanceDeg: 4.5 }),
  };
}

function moduleRows(sens: number, overrides: ModuleRows): SessionSummary[] {
  const rows: SessionSummary[] = [];
  for (const o of overrides.flick) rows.push(shotSummary(sens, o));
  for (const o of overrides.micro) rows.push(shotSummary(sens, o));
  for (const v of overrides.stability) rows.push(stabilitySummary(sens, v));
  for (const v of overrides.tracking) rows.push(trackingSummary(sens, v));
  for (const o of overrides.firstShot) rows.push(shotSummary(sens, o));
  return rows;
}

// Williams schedule for [[0, 1], [1, 0]]: blocks run 0.15, 0.17, 0.17, 0.15.
function buildRun(setA: ModuleRows, setB: ModuleRows): SessionSummary[] {
  const blockSets: readonly ModuleRows[] = [setA, setB, setB, setA];
  const sensitivities = [0.15, 0.17, 0.17, 0.15];
  const rows: SessionSummary[] = [];
  for (let b = 0; b < blockSets.length; b++) {
    rows.push(...moduleRows(sensitivities[b]!, blockSets[b]!));
  }
  return rows;
}

describe('analyzeLab', () => {
  it('keeps zero-based schedule rows through JSON persistence', () => {
    expect(PLAN.candidates).toEqual([0.15, 0.17]);
    expect(PLAN.rounds).toBe(2);
    expect(PLAN.schedule).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(PLAN.roundSeeds).toEqual([42, 43]);

    const cloned: LabPlan = JSON.parse(JSON.stringify(PLAN));
    expect(cloned).toEqual(PLAN);
    expect(Object.values(cloned.labelMap).sort((a, b) => a - b)).toEqual([0.15, 0.17]);
  });

  it('returns null for an incomplete run', () => {
    expect(analyzeLab(PLAN, [], DPI, PAD)).toBeNull();
    expect(analyzeLab(PLAN, buildRun(goodSet(), goodSet()).slice(0, 259), DPI, PAD)).toBeNull();
  });

  it('returns null when a summary sensUsed does not match the scheduled sensitivity', () => {
    const rows = buildRun(goodSet(), goodSet());
    const corrupted = [...rows];
    corrupted[65] = { ...corrupted[65]!, sensUsed: 0.99 };
    expect(analyzeLab(PLAN, corrupted, DPI, PAD)).toBeNull();
  });

  it('recommends the better performing sensitivity', () => {
    const result = analyzeLab(PLAN, buildRun(goodSet(), badSet()), DPI, PAD);
    expect(result).not.toBeNull();
    if (result === null) throw new Error('expected an analysis');
    expect(result.analysis.winner).toBe(0.15);
    expect(result.analysis.confidence).toBe('Medium');
    expect(result.analysis.headerText).toBe('WE FOUND YOUR BEST-PERFORMING SENSITIVITY.');
    expect(result.roundScores).toHaveLength(4);
    expect(result.roundScores[0]).toMatchObject({ candidateSens: 0.15, round: 0 });
    expect(result.roundScores[1]).toMatchObject({ candidateSens: 0.17, round: 0 });
    expect(result.roundScores[2]).toMatchObject({ candidateSens: 0.17, round: 1 });
    expect(result.roundScores[3]).toMatchObject({ candidateSens: 0.15, round: 1 });
    expect(result.roundScores[0].flick).toBeGreaterThan(result.roundScores[1].flick);
    expect(result.roundScores[3].tracking).toBeGreaterThan(result.roundScores[2].tracking);
    expect(result.roundScores[0].composite).toBeGreaterThan(result.roundScores[1].composite);
    expect(result.roundScores[3].composite).toBeGreaterThan(result.roundScores[2].composite);
    expect(result.analysis.plateau).toEqual([0.15]);
  });

  it('reports Low confidence and the spec message when candidates perform similarly', () => {
    const result = analyzeLab(PLAN, buildRun(goodSet(), goodSet()), DPI, PAD);
    expect(result).not.toBeNull();
    if (result === null) throw new Error('expected an analysis');
    expect(result.analysis.confidence).toBe('Low');
    expect(result.analysis.message).toBe(
      'No clear winner. These settings performed similarly within the noise of this test'
    );
    expect(result.analysis.headerText).toBe('NO CLEAR WINNER YET.');
  });

  it('counts valid samples per sensitivity and module', () => {
    const result = analyzeLab(PLAN, buildRun(goodSet(), badSet()), DPI, PAD);
    expect(result).not.toBeNull();
    if (result === null) throw new Error('expected an analysis');
    const { counts } = result;
    expect(counts[0.15]!.flick).toBe(40);
    expect(counts[0.17]!.flick).toBe(40);
    expect(counts[0.15]!.micro).toBe(40);
    expect(counts[0.17]!.micro).toBe(40);
    expect(counts[0.15]!.stability).toBe(6);
    expect(counts[0.17]!.stability).toBe(6);
    expect(counts[0.15]!.tracking).toBe(4);
    expect(counts[0.17]!.tracking).toBe(4);
    expect(counts[0.15]!.firstShot).toBe(40);
    expect(counts[0.17]!.firstShot).toBe(40);
    expect(counts[0.15]!.consistency).toBeGreaterThan(0);
    expect(counts[0.17]!.consistency).toBeGreaterThan(0);
  });

  it('excludes invalid outcomes from samples while keeping the run analyzable', () => {
    const rows = buildRun(goodSet(), badSet());
    const first = rows[0]!;
    rows[0] = {
      ...first,
      trials: [
        {
          ...first.trials[0]!,
          outcome: 'invalid',
          metrics: { ttkMs: null, angularDistanceDeg: null },
        },
      ],
    };
    const result = analyzeLab(PLAN, rows, DPI, PAD);
    expect(result).not.toBeNull();
    if (result === null) throw new Error('expected an analysis');
    expect(result.counts[0.15]!.flick).toBe(39);
    expect(result.counts[0.17]!.flick).toBe(40);
  });

  it('computes the composite as the weighted sum of module scores', () => {
    const result = analyzeLab(PLAN, buildRun(goodSet(), goodSet()), DPI, PAD);
    expect(result).not.toBeNull();
    if (result === null) throw new Error('expected an analysis');
    const rs = result.roundScores[0]!;
    const expected =
      (PLAN.weights.flick / 100) * rs.flick +
      (PLAN.weights.micro / 100) * rs.micro +
      (PLAN.weights.stability / 100) * rs.stability +
      (PLAN.weights.tracking / 100) * rs.tracking +
      (PLAN.weights.firstShot / 100) * rs.firstShot +
      (PLAN.weights.consistency / 100) * rs.consistency;
    expect(rs.composite).toBeCloseTo(expected);
  });

  it('handles JSON round-tripped Float32Array trajectories without failing', () => {
    const rows = buildRun(goodSet(), badSet());
    const cloned = JSON.parse(JSON.stringify(rows)) as SessionSummary[];
    const result = analyzeLab(PLAN, cloned, DPI, PAD);
    expect(result).not.toBeNull();
    expect(result!.analysis.winner).toBe(0.15);
  });
});
