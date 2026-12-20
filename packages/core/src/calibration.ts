import { mean, median } from './stats.js';
import { angularDistanceDeg } from './math.js';

/* ------------------------------------------------------------------ */
/* Idle noise                                                         */
/* ------------------------------------------------------------------ */

export interface IdleNoiseAnalysis {
  readonly totalCountsX: number;
  readonly totalCountsY: number;
  readonly totalCounts: number;
  readonly countsPerSec: number;
  readonly hasNoise: boolean;
}

export function analyzeIdleNoise(
  moves: readonly { readonly dx: number; readonly dy: number }[],
  durationMs: number
): IdleNoiseAnalysis {
  let totalCountsX = 0;
  let totalCountsY = 0;
  let totalCounts = 0;

  for (const move of moves) {
    totalCountsX += Math.abs(move.dx);
    totalCountsY += Math.abs(move.dy);
    totalCounts += Math.hypot(move.dx, move.dy);
  }

  const durationSec = durationMs / 1000;
  const countsPerSec =
    durationSec > 0 && Number.isFinite(durationSec) ? totalCounts / durationSec : 0;

  return {
    totalCountsX,
    totalCountsY,
    totalCounts,
    countsPerSec,
    hasNoise: totalCounts > 0,
  };
}

/* ------------------------------------------------------------------ */
/* Swipe distance / DPI verification                                  */
/* ------------------------------------------------------------------ */

export interface SwipeRepResult {
  readonly distanceCm: number;
  readonly counts: number;
  readonly measuredDpi: number;
}

export interface SwipeDistanceAnalysis {
  readonly reps: readonly SwipeRepResult[];
  readonly meanMeasuredDpi: number;
  readonly deviationPct: number;
  readonly needsScaleAdjustment: boolean;
  readonly suggestedCountScale: number;
  readonly warning: string | null;
}

export const SWIPE_DEVIATION_THRESHOLD_PCT = 5;

export function measuredDpiFromSwipe(counts: number, distanceCm: number): number {
  if (!Number.isFinite(counts) || !Number.isFinite(distanceCm)) {
    throw new RangeError('counts and distanceCm must be finite numbers');
  }
  if (counts < 0) {
    throw new RangeError('counts must be >= 0');
  }
  if (distanceCm <= 0) {
    throw new RangeError('distanceCm must be > 0');
  }
  return counts / (distanceCm / 2.54);
}

export function analyzeSwipeDistance(
  enteredDpi: number,
  reps: readonly { readonly distanceCm: number; readonly counts: number }[]
): SwipeDistanceAnalysis {
  if (!Number.isFinite(enteredDpi) || enteredDpi <= 0) {
    throw new RangeError('enteredDpi must be a finite number > 0');
  }
  if (reps.length === 0) {
    throw new RangeError('at least one rep is required');
  }

  const repResults: SwipeRepResult[] = [];
  for (const rep of reps) {
    if (!Number.isFinite(rep.distanceCm) || !Number.isFinite(rep.counts)) {
      throw new RangeError('rep distanceCm and counts must be finite numbers');
    }
    if (rep.distanceCm <= 0) {
      throw new RangeError('rep distanceCm must be > 0');
    }
    if (rep.counts < 0) {
      throw new RangeError('rep counts must be >= 0');
    }
    repResults.push({
      distanceCm: rep.distanceCm,
      counts: rep.counts,
      measuredDpi: measuredDpiFromSwipe(rep.counts, rep.distanceCm),
    });
  }

  const meanMeasuredDpi = mean(repResults.map(rep => rep.measuredDpi));
  const deviationPct = (Math.abs(meanMeasuredDpi - enteredDpi) / enteredDpi) * 100;
  const needsScaleAdjustment = deviationPct > SWIPE_DEVIATION_THRESHOLD_PCT;
  const suggestedCountScale = needsScaleAdjustment ? enteredDpi / meanMeasuredDpi : 1;

  const warning = needsScaleAdjustment
    ? `Measured DPI (${meanMeasuredDpi.toFixed(1)}) deviates ${deviationPct.toFixed(2)}% from entered DPI (${enteredDpi}). Consider setting countScale = ${suggestedCountScale.toFixed(4)}.`
    : null;

  return {
    reps: Object.freeze(repResults),
    meanMeasuredDpi,
    deviationPct,
    needsScaleAdjustment,
    suggestedCountScale,
    warning,
  };
}

/* ------------------------------------------------------------------ */
/* Acceleration check                                                 */
/* ------------------------------------------------------------------ */

export interface AccelerationCheckResult {
  readonly slowMean: number;
  readonly fastMean: number;
  readonly diffPct: number;
  readonly flagged: boolean;
  readonly warning: string | null;
}

export const ACCELERATION_DIFF_PCT_THRESHOLD = 3;
export const ACCELERATION_WARNING =
  "possible pointer acceleration or smoothing; disable 'Enhance pointer precision' in Windows.";

function safeMean(counts: readonly number[]): number {
  const m = mean(counts);
  return Number.isFinite(m) ? m : 0;
}

export function analyzeAccelerationCheck(
  slowCounts: readonly number[],
  fastCounts: readonly number[]
): AccelerationCheckResult {
  const slowMean = safeMean(slowCounts);
  const fastMean = safeMean(fastCounts);
  const diffPct = slowMean > 0 ? (Math.abs(fastMean - slowMean) / slowMean) * 100 : 0;
  const flagged = diffPct > ACCELERATION_DIFF_PCT_THRESHOLD;
  const warning = flagged ? ACCELERATION_WARNING : null;

  return { slowMean, fastMean, diffPct, flagged, warning };
}

/* ------------------------------------------------------------------ */
/* Event rate estimate                                                */
/* ------------------------------------------------------------------ */

export interface EventRateAnalysis {
  readonly medianIntervalMs: number;
  readonly estimatedEventRateHz: number;
  readonly sampleCount: number;
  readonly note: string;
}

export const EVENT_RATE_NOTE = 'Browser estimate, not a hardware polling-rate reading';

export function analyzeEventRate(timestampsMs: readonly number[]): EventRateAnalysis {
  const deltas: number[] = [];
  for (let i = 1; i < timestampsMs.length; i++) {
    const dt = timestampsMs[i]! - timestampsMs[i - 1]!;
    if (dt > 0 && Number.isFinite(dt)) {
      deltas.push(dt);
    }
  }

  const sampleCount = deltas.length;
  const rawMedian = median(deltas);
  const medianIntervalMs = Number.isFinite(rawMedian) ? rawMedian : 0;
  const estimatedEventRateHz = medianIntervalMs > 0 ? Math.round(1000 / medianIntervalMs) : 0;

  return {
    medianIntervalMs,
    estimatedEventRateHz,
    sampleCount,
    note: EVENT_RATE_NOTE,
  };
}

/* ------------------------------------------------------------------ */
/* Movement smoothness (jerk index)                                   */
/* ------------------------------------------------------------------ */

export interface MovementSmoothnessAnalysis {
  readonly jerkRmsDegPerSec3: number;
  readonly normalizedJerk: number;
  readonly meanSpeedDegPerSec: number;
  readonly pitchDriftDeg: number;
  readonly durationMs: number;
}

function rms(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sumSq = 0;
  for (const v of values) {
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / values.length);
}

export function analyzeMovementSmoothness(
  samples: readonly { readonly tMs: number; readonly yawDeg: number; readonly pitchDeg: number }[]
): MovementSmoothnessAnalysis {
  const n = samples.length;
  if (n < 2) {
    return {
      jerkRmsDegPerSec3: 0,
      normalizedJerk: 0,
      meanSpeedDegPerSec: 0,
      pitchDriftDeg: 0,
      durationMs: 0,
    };
  }

  // Speed (deg/s) over each consecutive interval with positive dt.
  const speeds: number[] = [];
  const intervalDtSec: number[] = [];
  for (let i = 1; i < n; i++) {
    const prev = samples[i - 1]!;
    const curr = samples[i]!;
    const dtMs = curr.tMs - prev.tMs;
    if (dtMs <= 0) continue;
    const dtSec = dtMs / 1000;
    const dist = angularDistanceDeg(
      { yawDeg: prev.yawDeg, pitchDeg: prev.pitchDeg },
      { yawDeg: curr.yawDeg, pitchDeg: curr.pitchDeg }
    );
    speeds.push(dist / dtSec);
    intervalDtSec.push(dtSec);
  }

  if (speeds.length === 0) {
    return {
      jerkRmsDegPerSec3: 0,
      normalizedJerk: 0,
      meanSpeedDegPerSec: 0,
      pitchDriftDeg: 0,
      durationMs: 0,
    };
  }

  // Acceleration (deg/s^2) then jerk (deg/s^3 = da/dt).
  const accels: number[] = [];
  for (let i = 1; i < speeds.length; i++) {
    const dtSec = intervalDtSec[i - 1]!;
    if (dtSec <= 0) continue;
    accels.push((speeds[i]! - speeds[i - 1]!) / dtSec);
  }

  const jerks: number[] = [];
  for (let i = 1; i < accels.length; i++) {
    const dtSec = intervalDtSec[i - 1]!;
    if (dtSec <= 0) continue;
    jerks.push((accels[i]! - accels[i - 1]!) / dtSec);
  }

  const jerkRmsDegPerSec3 = rms(jerks);
  const meanSpeedDegPerSec = mean(speeds);
  const normalizedJerk = meanSpeedDegPerSec > 0 ? jerkRmsDegPerSec3 / meanSpeedDegPerSec : 0;

  const first = samples[0]!;
  const last = samples[n - 1]!;
  const pitchDriftDeg = last.pitchDeg - first.pitchDeg;
  const durationMs = last.tMs - first.tMs;

  return {
    jerkRmsDegPerSec3,
    normalizedJerk,
    meanSpeedDegPerSec,
    pitchDriftDeg,
    durationMs: durationMs > 0 ? durationMs : 0,
  };
}
