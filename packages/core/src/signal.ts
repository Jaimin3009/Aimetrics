import { angularDistanceDeg } from './math.js';

export interface TrajectorySample {
  tMs: number;
  yawDeg: number;
  pitchDeg: number;
}

export interface SpeedSample {
  tMs: number;
  speedDegPerSec: number;
}

export interface PrimarySubmovement {
  onsetMs: number;
  peakMs: number;
  peakSpeedDegPerSec: number;
  endMs: number;
  endIndex: number;
}

export function computeSpeed(samples: readonly TrajectorySample[]): SpeedSample[] {
  const n = samples.length;
  if (n < 2) return [];

  const result: SpeedSample[] = [];

  for (let i = 0; i < n; i++) {
    let startIdx: number;
    let endIdx: number;

    if (n >= 5) {
      startIdx = Math.max(0, i - 2);
      endIdx = Math.min(n - 1, i + 2);
    } else {
      startIdx = 0;
      endIdx = n - 1;
    }

    if (startIdx === endIdx) {
      result.push({ tMs: samples[i]!.tMs, speedDegPerSec: 0 });
      continue;
    }

    const tStart = samples[startIdx]!.tMs;
    const tEnd = samples[endIdx]!.tMs;
    const dtSec = (tEnd - tStart) / 1000;

    if (dtSec <= 0) {
      result.push({ tMs: samples[i]!.tMs, speedDegPerSec: 0 });
      continue;
    }

    const angularDist = angularDistanceDeg(
      { yawDeg: samples[startIdx]!.yawDeg, pitchDeg: samples[startIdx]!.pitchDeg },
      { yawDeg: samples[endIdx]!.yawDeg, pitchDeg: samples[endIdx]!.pitchDeg }
    );

    const speed = angularDist / dtSec;
    result.push({ tMs: samples[i]!.tMs, speedDegPerSec: speed });
  }

  return result;
}

export function findOnset(
  speed: readonly SpeedSample[],
  options?: {
    visibleAtMs?: number;
    thresholdDegPerSec?: number;
    minDurationMs?: number;
  }
): number | null {
  const visibleAt = options?.visibleAtMs ?? -Infinity;
  const threshold = options?.thresholdDegPerSec ?? 10;
  const minDuration = options?.minDurationMs ?? 15;

  let candidateStart: number | null = null;

  // eslint-disable-next-line @typescript-eslint/prefer-for-of
  for (let i = 0; i < speed.length; i++) {
    const s = speed[i]!;

    if (s.tMs < visibleAt) continue;

    if (s.speedDegPerSec >= threshold) {
      if (candidateStart === null) {
        candidateStart = s.tMs;
      }
    } else {
      candidateStart = null;
      continue;
    }

    if (candidateStart !== null && s.tMs - candidateStart >= minDuration) {
      return candidateStart;
    }
  }

  return null;
}

export function findPrimarySubmovement(
  speed: readonly SpeedSample[],
  onsetMs: number,
  options?: {
    minFloorDegPerSec?: number;
    peakFraction?: number;
  }
): PrimarySubmovement | null {
  const minFloor = options?.minFloorDegPerSec ?? 10;
  const peakFraction = options?.peakFraction ?? 0.1;

  const startIdx = speed.findIndex(s => s.tMs >= onsetMs);
  if (startIdx === -1) return null;

  let peakIdx = startIdx;
  let peakSpeed = speed[startIdx]!.speedDegPerSec;

  for (let i = startIdx + 1; i < speed.length; i++) {
    if (speed[i]!.speedDegPerSec > peakSpeed) {
      peakSpeed = speed[i]!.speedDegPerSec;
      peakIdx = i;
    }
  }

  if (peakSpeed < minFloor) return null;

  const threshold = Math.max(minFloor, peakFraction * peakSpeed);

  let endIdx = speed.length - 1;
  for (let i = peakIdx + 1; i < speed.length; i++) {
    const curr = speed[i]!.speedDegPerSec;
    const prev = speed[i - 1]!.speedDegPerSec;
    const next = i + 1 < speed.length ? speed[i + 1]!.speedDegPerSec : Infinity;

    if (curr < threshold && curr <= prev && curr <= next) {
      endIdx = i;
      break;
    }
  }

  return {
    onsetMs,
    peakMs: speed[peakIdx]!.tMs,
    peakSpeedDegPerSec: peakSpeed,
    endMs: speed[endIdx]!.tMs,
    endIndex: endIdx,
  };
}

export function countCorrectionPeaks(
  speed: readonly SpeedSample[],
  afterMs: number,
  beforeMs: number,
  minPeakDegPerSec = 12
): number {
  let count = 0;

  for (let i = 1; i < speed.length - 1; i++) {
    const t = speed[i]!.tMs;
    if (t <= afterMs || t >= beforeMs) continue;

    const prev = speed[i - 1]!.speedDegPerSec;
    const curr = speed[i]!.speedDegPerSec;
    const next = speed[i + 1]!.speedDegPerSec;

    if (curr >= minPeakDegPerSec && curr > prev && curr > next) {
      count++;
    }
  }

  return count;
}

function unwrapYaw(yawDeg: number, prevYawDeg: number): number {
  let unwrapped = yawDeg;
  const diff = yawDeg - prevYawDeg;
  if (diff > 180) {
    unwrapped -= 360;
  } else if (diff < -180) {
    unwrapped += 360;
  }
  return unwrapped;
}

export function resampleUniform(
  samples: readonly TrajectorySample[],
  hz: number,
  startMs?: number,
  durationMs?: number
): TrajectorySample[] {
  if (samples.length === 0) return [];
  if (samples.length === 1) {
    const s = samples[0]!;
    return [{ tMs: startMs ?? s.tMs, yawDeg: s.yawDeg, pitchDeg: s.pitchDeg }];
  }

  const dt = 1000 / hz;
  const tStart = startMs ?? samples[0]!.tMs;
  const tEnd = durationMs !== undefined ? tStart + durationMs : samples[samples.length - 1]!.tMs;

  const result: TrajectorySample[] = [];
  let t = tStart;

  let yawAccum = samples[0]!.yawDeg;
  let prevYaw = samples[0]!.yawDeg;

  let sampleIdx = 0;

  while (t <= tEnd + 1e-9) {
    while (sampleIdx + 1 < samples.length && samples[sampleIdx + 1]!.tMs <= t) {
      const rawYaw = samples[sampleIdx + 1]!.yawDeg;
      yawAccum = unwrapYaw(rawYaw, prevYaw);
      prevYaw = yawAccum;
      sampleIdx++;
    }

    let yaw: number;
    let pitch: number;

    if (sampleIdx + 1 >= samples.length) {
      yaw = yawAccum;
      pitch = samples[sampleIdx]!.pitchDeg;
    } else {
      const s0 = samples[sampleIdx]!;
      const s1 = samples[sampleIdx + 1]!;
      const t0 = s0.tMs;
      const t1 = s1.tMs;

      if (t1 === t0) {
        yaw = yawAccum;
        pitch = s0.pitchDeg;
      } else {
        const alpha = (t - t0) / (t1 - t0);
        const rawYaw1 = s1.yawDeg;
        const unwrappedYaw1 = unwrapYaw(rawYaw1, yawAccum);
        yaw = yawAccum + alpha * (unwrappedYaw1 - yawAccum);
        pitch = s0.pitchDeg + alpha * (s1.pitchDeg - s0.pitchDeg);
      }
    }

    const wrappedYaw = ((((yaw + 180) % 360) + 360) % 360) - 180;
    result.push({ tMs: t, yawDeg: wrappedYaw, pitchDeg: pitch });

    t += dt;
  }

  return result;
}

export function lowPassFirstOrder(
  values: readonly number[],
  hz: number,
  cutoffHz: number
): number[] {
  if (values.length === 0) return [];
  if (values.length === 1) return [values[0]!];

  const dt = 1 / hz;
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const alpha = dt / (rc + dt);

  const result: number[] = [values[0]!];
  for (let i = 1; i < values.length; i++) {
    result.push(result[i - 1]! + alpha * (values[i]! - result[i - 1]!));
  }

  return result;
}

export function highPassFirstOrder(
  values: readonly number[],
  hz: number,
  cutoffHz: number
): number[] {
  if (values.length === 0) return [];
  if (values.length === 1) return [0];

  const dt = 1 / hz;
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const alpha = rc / (rc + dt);

  const result: number[] = [0];
  for (let i = 1; i < values.length; i++) {
    result.push(alpha * (result[i - 1]! + values[i]! - values[i - 1]!));
  }

  return result;
}

export function crossCorrelationLagMs(
  crosshair: readonly number[],
  target: readonly number[],
  hz: number,
  maxLagMs = 300
): number {
  const n = crosshair.length;
  if (n === 0 || target.length === 0) return 0;

  const maxLagSamples = Math.round((maxLagMs / 1000) * hz);
  const maxLag = Math.min(maxLagSamples, n - 1);

  let bestLag = 0;
  let bestCorr = -Infinity;

  for (let lag = -maxLag; lag <= maxLag; lag++) {
    const iStart = Math.max(0, -lag);
    const iEnd = Math.min(n, n - lag);
    const count = iEnd - iStart;
    if (count <= 10) continue;

    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;
    let sumY2 = 0;

    for (let i = iStart; i < iEnd; i++) {
      const j = i + lag;
      const x = crosshair[j]!;
      const y = target[i]!;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
      sumY2 += y * y;
    }

    const meanX = sumX / count;
    const meanY = sumY / count;
    const cov = sumXY / count - meanX * meanY;
    const varX = sumX2 / count - meanX * meanX;
    const varY = sumY2 / count - meanY * meanY;

    if (varX <= 0 || varY <= 0) continue;

    const corr = cov / Math.sqrt(varX * varY);

    if (
      corr > bestCorr + 1e-12 ||
      (Math.abs(corr - bestCorr) <= 1e-12 && Math.abs(lag) < Math.abs(bestLag))
    ) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  const lagMs = (bestLag / hz) * 1000;
  return lagMs;
}
