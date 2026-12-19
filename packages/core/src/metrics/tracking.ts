import type { TrajectorySample } from '../signal.js';
import { resampleUniform, crossCorrelationLagMs } from '../signal.js';
import { angularDistanceDeg } from '../math.js';
import { mean as statsMean, cv } from '../stats.js';

export interface TrackingTrialInput {
  startMs: number;
  durationMs: number;
  targetRadiusDeg: number;
  hz?: number;
  crosshairTrajectory: readonly TrajectorySample[];
  targetTrajectory: readonly TrajectorySample[];
}

export interface TrackingMetrics {
  timeOnTargetPct: number;
  maeDeg: number;
  rmseDeg: number;
  lagMs: number;
  lostTargetEvents: number;
  meanReacquisitionMs: number | null;
  perSecondOnTargetPct: number[];
  consistencyCv: number;
}

function resampleAndAlign(
  crosshair: readonly TrajectorySample[],
  target: readonly TrajectorySample[],
  hz: number,
  startMs: number,
  durationMs: number
): { crosshair: TrajectorySample[]; target: TrajectorySample[] } {
  const crosshairResampled = resampleUniform(crosshair, hz, startMs, durationMs);
  const targetResampled = resampleUniform(target, hz, startMs, durationMs);
  return { crosshair: crosshairResampled, target: targetResampled };
}

function unwrapYawSeries(yawDeg: readonly number[]): number[] {
  if (yawDeg.length === 0) return [];
  const result: number[] = [yawDeg[0]!];
  for (let i = 1; i < yawDeg.length; i++) {
    let diff = yawDeg[i]! - yawDeg[i - 1]!;
    if (diff > 180) diff -= 360;
    else if (diff < -180) diff += 360;
    result.push(result[i - 1]! + diff);
  }
  return result;
}

function computeYawSeries(trajectory: readonly TrajectorySample[]): number[] {
  return unwrapYawSeries(trajectory.map(s => s.yawDeg));
}

function computeAngularErrors(
  crosshair: readonly TrajectorySample[],
  target: readonly TrajectorySample[]
): number[] {
  const n = Math.min(crosshair.length, target.length);
  const errors: number[] = [];
  for (let i = 0; i < n; i++) {
    errors.push(
      angularDistanceDeg(
        { yawDeg: crosshair[i]!.yawDeg, pitchDeg: crosshair[i]!.pitchDeg },
        { yawDeg: target[i]!.yawDeg, pitchDeg: target[i]!.pitchDeg }
      )
    );
  }
  return errors;
}

function computeTimeOnTargetPct(errors: readonly number[], targetRadiusDeg: number): number {
  if (errors.length === 0) return 0;
  let onTarget = 0;
  for (const e of errors) {
    if (e <= targetRadiusDeg) onTarget++;
  }
  return (onTarget / errors.length) * 100;
}

function computeLostTargetEvents(
  errors: readonly number[],
  targetRadiusDeg: number,
  hz: number,
  minLostDurationMs = 150
): { count: number; durationsMs: number[] } {
  const minLostSamples = Math.ceil((minLostDurationMs / 1000) * hz);
  let count = 0;
  const durationsMs: number[] = [];
  let inLost = false;
  let lostStartIdx = -1;

  for (let i = 0; i < errors.length; i++) {
    const isOffTarget = errors[i]! > targetRadiusDeg;
    if (isOffTarget && !inLost) {
      inLost = true;
      lostStartIdx = i;
    } else if (!isOffTarget && inLost) {
      const lostLength = i - lostStartIdx;
      if (lostLength > minLostSamples) {
        count++;
        durationsMs.push((lostLength / hz) * 1000);
      }
      inLost = false;
    }
  }

  return { count, durationsMs };
}

function computePerSecondOnTargetPct(
  errors: readonly number[],
  targetRadiusDeg: number,
  hz: number,
  durationMs: number
): number[] {
  const samplesPerSecond = Math.round(hz);
  const expectedBuckets = Math.floor(durationMs / 1000);
  const buckets: number[][] = [];
  let currentBucket: number[] = [];

  for (const e of errors) {
    currentBucket.push(e);
    if (currentBucket.length === samplesPerSecond) {
      buckets.push(currentBucket);
      currentBucket = [];
      if (buckets.length === expectedBuckets) break;
    }
  }

  return buckets.map(bucket => {
    let onTarget = 0;
    for (const e of bucket) {
      if (e <= targetRadiusDeg) onTarget++;
    }
    return (onTarget / bucket.length) * 100;
  });
}

export function computeTrackingMetrics(input: TrackingTrialInput): TrackingMetrics {
  const {
    startMs,
    durationMs,
    targetRadiusDeg,
    hz = 250,
    crosshairTrajectory,
    targetTrajectory,
  } = input;

  const { crosshair, target } = resampleAndAlign(
    crosshairTrajectory,
    targetTrajectory,
    hz,
    startMs,
    durationMs
  );

  const errors = computeAngularErrors(crosshair, target);

  const timeOnTargetPct = computeTimeOnTargetPct(errors, targetRadiusDeg);

  const maeDeg = statsMean(errors);
  const rmseDeg = Math.sqrt(statsMean(errors.map(e => e * e)));

  const crosshairYaw = computeYawSeries(crosshair);
  const targetYaw = computeYawSeries(target);
  const lagMs = crossCorrelationLagMs(crosshairYaw, targetYaw, hz, 300);

  const { count: lostTargetEvents, durationsMs } = computeLostTargetEvents(
    errors,
    targetRadiusDeg,
    hz,
    150
  );

  const meanReacquisitionMs = durationsMs.length > 0 ? statsMean(durationsMs) : null;

  const perSecondOnTargetPct = computePerSecondOnTargetPct(errors, targetRadiusDeg, hz, durationMs);
  const consistencyCv = perSecondOnTargetPct.length >= 2 ? cv(perSecondOnTargetPct) : NaN;

  return {
    timeOnTargetPct,
    maeDeg,
    rmseDeg,
    lagMs,
    lostTargetEvents,
    meanReacquisitionMs,
    perSecondOnTargetPct,
    consistencyCv,
  };
}
