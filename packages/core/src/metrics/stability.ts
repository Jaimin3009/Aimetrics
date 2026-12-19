import type { Angles } from '../math.js';
import type { TrajectorySample } from '../signal.js';
import { resampleUniform, highPassFirstOrder, lowPassFirstOrder } from '../signal.js';
import { angularDistanceDeg, wrapYawDeg, degToRad } from '../math.js';
import { mean as statsMean, sd } from '../stats.js';

export interface StabilityHoldInput {
  startMs: number;
  durationMs: number;
  targetCenter: Angles;
  targetRadiusDeg: number;
  sens: number;
  yawDegPerCount?: number;
  trajectory: readonly TrajectorySample[];
}

export interface StabilityHoldMetrics {
  meanRadialDeg: number;
  rmsRadialDeg: number;
  sigmaXDeg: number;
  sigmaYDeg: number;
  biasXDeg: number;
  biasYDeg: number;
  pathLengthDegPerSec: number;
  jitterRmsDeg: number;
  driftRmsDeg: number;
  unintentionalCorrectionCount: number;
  timeInTargetPct: number;
  angularStepDeg: number;
  stabilityScore: number;
}

function computeOffsets(
  samples: readonly TrajectorySample[],
  targetCenter: Angles
): { ex: number; ey: number }[] {
  const cosPitch = Math.cos(degToRad(targetCenter.pitchDeg));
  return samples.map(s => ({
    ex: wrapYawDeg(s.yawDeg - targetCenter.yawDeg) * cosPitch,
    ey: s.pitchDeg - targetCenter.pitchDeg,
  }));
}

function computeRadialStats(offsets: { ex: number; ey: number }[]): {
  meanRadial: number;
  rmsRadial: number;
} {
  const radials = offsets.map(o => Math.sqrt(o.ex * o.ex + o.ey * o.ey));
  const meanRadial = statsMean(radials);
  const rmsRadial = Math.sqrt(statsMean(radials.map(r => r * r)));
  return { meanRadial, rmsRadial };
}

function computePathLengthDegPerSec(
  samples: readonly TrajectorySample[],
  durationMs: number
): number {
  let total = 0;
  for (let i = 1; i < samples.length; i++) {
    total += angularDistanceDeg(
      { yawDeg: samples[i - 1]!.yawDeg, pitchDeg: samples[i - 1]!.pitchDeg },
      { yawDeg: samples[i]!.yawDeg, pitchDeg: samples[i]!.pitchDeg }
    );
  }
  return durationMs > 0 ? (total / durationMs) * 1000 : 0;
}

function countUnintentionalCorrections(
  exValues: number[],
  eyValues: number[],
  hz: number,
  minAmplitude: number,
  maxPeakSpeed: number
): number {
  let total = 0;

  for (const values of [exValues, eyValues]) {
    const peaks: number[] = [];
    const peakIndices: number[] = [];
    const troughs: number[] = [];
    const troughIndices: number[] = [];

    for (let i = 1; i < values.length - 1; i++) {
      const prev = values[i - 1]!;
      const curr = values[i]!;
      const next = values[i + 1]!;
      if (curr > prev && curr > next) {
        peaks.push(curr);
        peakIndices.push(i);
      }
      if (curr < prev && curr < next) {
        troughs.push(curr);
        troughIndices.push(i);
      }
    }

    const extrema: { value: number; index: number; type: 'peak' | 'trough' }[] = [
      ...peaks.map((v, i) => ({ value: v, index: peakIndices[i]!, type: 'peak' as const })),
      ...troughs.map((v, i) => ({ value: v, index: troughIndices[i]!, type: 'trough' as const })),
    ];
    extrema.sort((a, b) => a.index - b.index);

    for (let i = 1; i < extrema.length; i++) {
      const amp = Math.abs(extrema[i]!.value - extrema[i - 1]!.value);
      if (amp >= minAmplitude) {
        const startIdx = extrema[i - 1]!.index;
        const endIdx = extrema[i]!.index;
        let maxSpeed = 0;
        for (let j = startIdx; j < endIdx; j++) {
          const dt = 1 / hz;
          const speed = Math.abs(values[j + 1]! - values[j]!) / dt;
          if (speed > maxSpeed) maxSpeed = speed;
        }
        if (maxSpeed < maxPeakSpeed) {
          total++;
        }
      }
    }
  }

  return total;
}

export function computeStabilityMetrics(input: StabilityHoldInput): StabilityHoldMetrics {
  const {
    startMs,
    durationMs,
    targetCenter,
    targetRadiusDeg,
    sens,
    yawDegPerCount = 0.07,
    trajectory,
  } = input;

  const resampled = resampleUniform(trajectory, 250, startMs, durationMs);

  const offsets = computeOffsets(resampled, targetCenter);
  const exValues = offsets.map(o => o.ex);
  const eyValues = offsets.map(o => o.ey);

  const { meanRadial, rmsRadial } = computeRadialStats(offsets);

  const sigmaXDeg = sd(exValues);
  const sigmaYDeg = sd(eyValues);
  const biasXDeg = statsMean(exValues);
  const biasYDeg = statsMean(eyValues);

  const pathLengthDegPerSec = computePathLengthDegPerSec(resampled, durationMs);

  const hz = 250;
  const highPassEx = highPassFirstOrder(exValues, hz, 6);
  const highPassEy = highPassFirstOrder(eyValues, hz, 6);
  const jitterRmsDeg = Math.sqrt(
    (statsMean(highPassEx.map(v => v * v)) + statsMean(highPassEy.map(v => v * v))) / 2
  );

  const lowPassEx = lowPassFirstOrder(exValues, hz, 2);
  const lowPassEy = lowPassFirstOrder(eyValues, hz, 2);
  const driftRmsDeg = Math.sqrt(
    (statsMean(lowPassEx.map(v => v * v)) + statsMean(lowPassEy.map(v => v * v))) / 2
  );

  const angularStepDeg = yawDegPerCount * sens;
  const minCorrectionAmplitude = Math.max(0.03, 2 * angularStepDeg);
  const unintentionalCorrectionCount = countUnintentionalCorrections(
    exValues,
    eyValues,
    hz,
    minCorrectionAmplitude,
    15
  );

  let timeInTargetCount = 0;
  for (const o of offsets) {
    if (Math.sqrt(o.ex * o.ex + o.ey * o.ey) <= targetRadiusDeg) {
      timeInTargetCount++;
    }
  }
  const timeInTargetPct = offsets.length > 0 ? (timeInTargetCount / offsets.length) * 100 : 0;

  const rms50 = 0.5 * targetRadiusDeg;
  const rmsComponent = rms50 > 0 ? 100 / (1 + (rmsRadial / rms50) ** 2) : 0;
  const stabilityScore = 0.7 * rmsComponent + 0.3 * timeInTargetPct;

  return {
    meanRadialDeg: meanRadial,
    rmsRadialDeg: rmsRadial,
    sigmaXDeg,
    sigmaYDeg,
    biasXDeg,
    biasYDeg,
    pathLengthDegPerSec,
    jitterRmsDeg,
    driftRmsDeg,
    unintentionalCorrectionCount,
    timeInTargetPct,
    angularStepDeg,
    stabilityScore,
  };
}
