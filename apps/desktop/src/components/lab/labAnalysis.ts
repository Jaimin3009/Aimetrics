import {
  analyzeSensitivityRun,
  computeBlockConsistency,
  computeFlickMetrics,
  fatigueCheck,
  robustNormalize,
  type CandidateRoundScores,
  type LabPlan,
  type LabWeights,
  type PadSize,
  type SensitivityAnalysisResult,
  type TrajectorySample,
} from '@valo-sens-lab/core';
import { type SessionSummary } from '@valo-sens-lab/engine';

export const SUMMARIES_PER_BLOCK = 65;

const FLICK_RANGE = [0, 19] as const;
const MICRO_RANGE = [20, 39] as const;
const STABILITY_RANGE = [40, 42] as const;
const TRACKING_RANGE = [43, 44] as const;
const FIRST_SHOT_RANGE = [45, 64] as const;

export type LabModuleName =
  'flick' | 'micro' | 'stability' | 'tracking' | 'firstShot' | 'consistency';

const MODULES: readonly LabModuleName[] = [
  'flick',
  'micro',
  'stability',
  'tracking',
  'firstShot',
  'consistency',
];

type MetricName =
  | 'hit'
  | 'ttk'
  | 'error'
  | 'correctionCount'
  | 'overshoot'
  | 'undershoot'
  | 'rmsRadialDeg'
  | 'jitterRmsDeg'
  | 'unintentionalCorrectionCount'
  | 'timeInTargetPct'
  | 'timeOnTargetPct'
  | 'maeDeg'
  | 'lagAbsMs'
  | 'lostTargetEvents'
  | 'ttkCv'
  | 'errorCv';

const MODULE_METRICS: Record<LabModuleName, readonly MetricName[]> = {
  flick: ['hit', 'ttk', 'error', 'correctionCount', 'overshoot', 'undershoot'],
  micro: ['hit', 'ttk', 'error', 'correctionCount'],
  stability: ['rmsRadialDeg', 'jitterRmsDeg', 'unintentionalCorrectionCount', 'timeInTargetPct'],
  tracking: ['timeOnTargetPct', 'maeDeg', 'lagAbsMs', 'lostTargetEvents'],
  firstShot: ['hit', 'error'],
  consistency: ['ttkCv', 'errorCv'],
};

const LOWER_IS_BETTER: Record<MetricName, boolean> = {
  hit: false,
  ttk: true,
  error: true,
  correctionCount: true,
  overshoot: true,
  undershoot: true,
  rmsRadialDeg: true,
  jitterRmsDeg: true,
  unintentionalCorrectionCount: true,
  timeInTargetPct: false,
  timeOnTargetPct: false,
  maeDeg: true,
  lagAbsMs: true,
  lostTargetEvents: true,
  ttkCv: true,
  errorCv: true,
};

export interface LabAnalysisResult {
  readonly analysis: SensitivityAnalysisResult;
  readonly roundScores: CandidateRoundScores[];
  readonly counts: Record<number, Record<keyof LabWeights, number>>;
}

interface ShotReading {
  readonly hit: boolean;
  readonly ttkMs: number | null;
  readonly error: number | null;
  readonly correctionCount: number;
  readonly overshoot: boolean;
  readonly undershoot: boolean;
}

interface BlockAccum {
  readonly values: Map<MetricName, number[]>;
  readonly ttks: number[];
  readonly errors: number[];
  consistencyPairs: number;
}

function meanOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function unpackTrajectory(
  trajectory: Float32Array | readonly TrajectorySample[] | Readonly<Record<string, number>>
): TrajectorySample[] {
  const samples: TrajectorySample[] = [];
  if (Array.isArray(trajectory)) {
    for (const s of trajectory) {
      samples.push({ tMs: s.tMs, yawDeg: s.yawDeg, pitchDeg: s.pitchDeg });
    }
    return samples;
  }
  if (trajectory instanceof Float32Array) {
    for (let i = 0; i + 2 < trajectory.length; i += 3) {
      samples.push({
        tMs: trajectory[i]!,
        yawDeg: trajectory[i + 1]!,
        pitchDeg: trajectory[i + 2]!,
      });
    }
    return samples;
  }
  // Plain object produced after JSON round-trip of a Float32Array checkpoint.
  const values = Object.values(trajectory as Readonly<Record<string, number>>);
  for (let i = 0; i + 2 < values.length; i += 3) {
    samples.push({ tMs: values[i]!, yawDeg: values[i + 1]!, pitchDeg: values[i + 2]! });
  }
  return samples;
}

function readShot(summary: SessionSummary): ShotReading | null {
  const trial = summary.trials[0];
  if (!trial || trial.outcome === 'invalid') return null;

  const hit = trial.outcome === 'hit';
  const ttkMs = trial.metrics.ttkMs;
  const error =
    trial.targetRDeg > 0 && trial.metrics.angularDistanceDeg !== null
      ? trial.metrics.angularDistanceDeg / trial.targetRDeg
      : null;

  let correctionCount = 0;
  let overshoot = false;
  let undershoot = false;
  if (ttkMs !== null) {
    const flick = computeFlickMetrics({
      visibleAtMs: 0,
      shotAtMs: ttkMs,
      start: { yawDeg: 0, pitchDeg: 0 },
      targetCenter: { yawDeg: trial.targetYawDeg, pitchDeg: trial.targetPitchDeg },
      targetRadiusDeg: trial.targetRDeg,
      firstClickHit: hit,
      trajectory: unpackTrajectory(trial.trajectory),
    });
    correctionCount = flick.correctionCount;
    overshoot = flick.landing === 'overshoot';
    undershoot = flick.landing === 'undershoot';
  }
  return { hit, ttkMs, error, correctionCount, overshoot, undershoot };
}

function metricField(labMetrics: unknown, key: string): number | null {
  const record = labMetrics as Record<string, unknown> | null | undefined;
  if (record === null || typeof record !== 'object') return null;
  const value = record[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function pushMetric(acc: BlockAccum, metric: MetricName, value: number | null): void {
  if (value === null || !Number.isFinite(value)) return;
  const bucket = acc.values.get(metric);
  if (bucket === undefined) acc.values.set(metric, [value]);
  else bucket.push(value);
}

function recordShotGroup(
  block: readonly SessionSummary[],
  range: readonly [number, number],
  acc: BlockAccum,
  includeExtended: boolean,
  includeCorrection: boolean
): number {
  let valid = 0;
  for (let i = range[0]; i <= range[1]; i++) {
    const shot = readShot(block[i]!);
    if (shot === null) continue;
    valid++;
    pushMetric(acc, 'hit', shot.hit ? 1 : 0);
    pushMetric(acc, 'error', shot.error);
    if (includeCorrection) {
      pushMetric(acc, 'ttk', shot.ttkMs);
      pushMetric(acc, 'correctionCount', shot.correctionCount);
    }
    if (includeExtended) {
      pushMetric(acc, 'overshoot', shot.overshoot ? 1 : 0);
      pushMetric(acc, 'undershoot', shot.undershoot ? 1 : 0);
    }
    if (shot.ttkMs !== null && shot.error !== null) acc.consistencyPairs++;
    if (shot.ttkMs !== null) acc.ttks.push(shot.ttkMs);
    if (shot.error !== null) acc.errors.push(shot.error);
  }
  return valid;
}

export function analyzeLab(
  plan: LabPlan,
  summaries: readonly SessionSummary[],
  dpi: number,
  padSize: PadSize
): LabAnalysisResult | null {
  const { candidates, rounds, schedule, weights } = plan;
  const totalBlocks = rounds * candidates.length;
  if (
    totalBlocks === 0 ||
    summaries.length !== totalBlocks * SUMMARIES_PER_BLOCK ||
    !Number.isFinite(dpi) ||
    dpi <= 0
  ) {
    return null;
  }

  const counts: Record<number, Record<keyof LabWeights, number>> = {};
  for (const sens of candidates) {
    counts[sens] = {
      flick: 0,
      micro: 0,
      stability: 0,
      tracking: 0,
      firstShot: 0,
      consistency: 0,
    };
  }

  const blocks: BlockAccum[] = [];
  for (let b = 0; b < totalBlocks; b++) {
    const round = Math.floor(b / candidates.length);
    const position = b % candidates.length;
    const candidateIndex = schedule[round]?.[position];
    const sens = candidateIndex === undefined ? undefined : candidates[candidateIndex];
    if (sens === undefined) return null;

    const first = b * SUMMARIES_PER_BLOCK;
    const block = summaries.slice(first, first + SUMMARIES_PER_BLOCK);
    for (const s of block) {
      if (s.sensUsed !== sens) return null;
    }

    const acc: BlockAccum = { values: new Map(), ttks: [], errors: [], consistencyPairs: 0 };
    const flickValid = recordShotGroup(block, FLICK_RANGE, acc, true, true);
    const microValid = recordShotGroup(block, MICRO_RANGE, acc, false, true);

    let stabilityValid = 0;
    for (let i = STABILITY_RANGE[0]; i <= STABILITY_RANGE[1]; i++) {
      const m = block[i]!.extraMetrics['labMetrics'];
      const rms = metricField(m, 'rmsRadialDeg');
      const jitter = metricField(m, 'jitterRmsDeg');
      const corrections = metricField(m, 'unintentionalCorrectionCount');
      const timeInTarget = metricField(m, 'timeInTargetPct');
      pushMetric(acc, 'rmsRadialDeg', rms);
      pushMetric(acc, 'jitterRmsDeg', jitter);
      pushMetric(acc, 'unintentionalCorrectionCount', corrections);
      pushMetric(acc, 'timeInTargetPct', timeInTarget);
      if (rms !== null && jitter !== null && corrections !== null && timeInTarget !== null) {
        stabilityValid++;
      }
    }

    let trackingValid = 0;
    for (let i = TRACKING_RANGE[0]; i <= TRACKING_RANGE[1]; i++) {
      const m = block[i]!.extraMetrics['labMetrics'];
      const timeOnTarget = metricField(m, 'timeOnTargetPct');
      const mae = metricField(m, 'maeDeg');
      const lag = metricField(m, 'lagMs');
      const lost = metricField(m, 'lostTargetEvents');
      pushMetric(acc, 'timeOnTargetPct', timeOnTarget);
      pushMetric(acc, 'maeDeg', mae);
      pushMetric(acc, 'lagAbsMs', lag === null ? null : Math.abs(lag));
      pushMetric(acc, 'lostTargetEvents', lost);
      if (timeOnTarget !== null && mae !== null && lag !== null && lost !== null) {
        trackingValid++;
      }
    }

    const firstShotValid = recordShotGroup(block, FIRST_SHOT_RANGE, acc, false, false);
    const bucket = counts[sens]!;
    bucket.flick += flickValid;
    bucket.micro += microValid;
    bucket.stability += stabilityValid;
    bucket.tracking += trackingValid;
    bucket.firstShot += firstShotValid;
    bucket.consistency += acc.consistencyPairs;

    const { ttkCv, errorCv } = computeBlockConsistency(acc.ttks, acc.errors);
    pushMetric(acc, 'ttkCv', ttkCv);
    pushMetric(acc, 'errorCv', errorCv);
    blocks.push(acc);
  }

  const pools = new Map<MetricName, { readonly block: number; readonly value: number }[]>();
  for (let b = 0; b < totalBlocks; b++) {
    for (const [metric, values] of blocks[b]!.values.entries()) {
      const value = meanOf(values);
      if (!Number.isFinite(value)) continue;
      const pooled = pools.get(metric);
      if (pooled === undefined) pools.set(metric, [{ block: b, value }]);
      else pooled.push({ block: b, value });
    }
  }

  const normalized = new Map<MetricName, Map<number, number>>();
  for (const [metric, pooled] of pools) {
    const scores = robustNormalize(
      pooled.map(p => p.value),
      { lowerIsBetter: LOWER_IS_BETTER[metric] }
    );
    const byBlock = new Map<number, number>();
    for (let i = 0; i < pooled.length; i++) byBlock.set(pooled[i]!.block, scores[i]!);
    normalized.set(metric, byBlock);
  }

  const roundScores: CandidateRoundScores[] = [];
  const blockIndices: number[] = [];
  const blockComposites: number[] = [];

  for (let b = 0; b < totalBlocks; b++) {
    const round = Math.floor(b / candidates.length);
    const position = b % candidates.length;
    const sens = candidates[schedule[round]![position]!]!;

    const scores: Record<LabModuleName, number> = {
      flick: 0,
      micro: 0,
      stability: 0,
      tracking: 0,
      firstShot: 0,
      consistency: 0,
    };
    let composite = 0;
    for (const module of MODULES) {
      const vals: number[] = [];
      for (const metric of MODULE_METRICS[module]) {
        const score = normalized.get(metric)?.get(b);
        if (score !== undefined) vals.push(score);
      }
      if (vals.length > 0) {
        const value = meanOf(vals);
        scores[module] = value;
        composite += (weights[module] / 100) * value;
      }
    }

    roundScores.push({
      candidateSens: sens,
      round,
      ...scores,
      composite,
    });
    blockIndices.push(b);
    blockComposites.push(composite);
  }

  const blockFatigue = fatigueCheck(blockIndices, blockComposites);
  // Composite scores in roundScores already apply plan.weights; omit weights here
  // because analyzeSensitivityRun types DEFAULT_WEIGHTS as literal constants.
  const base = analyzeSensitivityRun({ candidates, rounds, dpi, padSize, roundScores });
  const warnings = base.warnings.filter(m => m !== 'possible practice or fatigue effect');
  const analysis: SensitivityAnalysisResult = {
    ...base,
    fatigueCheck: blockFatigue,
    warnings:
      blockFatigue.flagged && blockFatigue.message ? [...warnings, blockFatigue.message] : warnings,
  };

  return { analysis, roundScores, counts };
}
