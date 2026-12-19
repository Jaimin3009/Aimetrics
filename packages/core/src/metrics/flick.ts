import type { Angles } from '../math.js';
import type { TrajectorySample } from '../signal.js';
import {
  computeSpeed,
  findOnset,
  findPrimarySubmovement,
  countCorrectionPeaks,
} from '../signal.js';
import { angularDistanceDeg, wrapYawDeg, degToRad } from '../math.js';

export interface FlickTrialInput {
  visibleAtMs: number;
  shotAtMs: number;
  start: Angles;
  targetCenter: Angles;
  targetRadiusDeg: number;
  firstClickHit: boolean;
  trajectory: readonly TrajectorySample[];
}

export interface FlickTrialMetrics {
  onsetMs: number | null;
  primaryEndMs: number | null;
  peakSpeedDegPerSec: number | null;
  eAlongDeg: number | null;
  landing: 'overshoot' | 'undershoot' | 'on_target' | 'no_movement';
  landingMagnitude: number | null;
  correctionCount: number;
  ttaMs: number | null;
  ttkMs: number;
  normalizedFinalError: number;
  firstClickHit: boolean;
  pathEfficiency: number;
}

function computeAlongAxisError(
  start: Angles,
  targetCenter: Angles,
  endPosition: Angles,
  _targetRadiusDeg: number
): number {
  const dyaw = wrapYawDeg(targetCenter.yawDeg - start.yawDeg);
  const dpitch = targetCenter.pitchDeg - start.pitchDeg;
  const cosPitch = Math.cos(degToRad(targetCenter.pitchDeg));

  const dirX = dyaw * cosPitch;
  const dirY = dpitch;
  const dirLen = Math.hypot(dirX, dirY);
  if (dirLen === 0) return 0;
  const ux = dirX / dirLen;
  const uy = dirY / dirLen;

  const edyaw = wrapYawDeg(endPosition.yawDeg - targetCenter.yawDeg);
  const edpitch = endPosition.pitchDeg - targetCenter.pitchDeg;
  const ex = edyaw * cosPitch;
  const ey = edpitch;

  return ex * ux + ey * uy;
}

function computeTraveledPathDeg(samples: readonly TrajectorySample[]): number {
  let total = 0;
  for (let i = 1; i < samples.length; i++) {
    total += angularDistanceDeg(
      { yawDeg: samples[i - 1]!.yawDeg, pitchDeg: samples[i - 1]!.pitchDeg },
      { yawDeg: samples[i]!.yawDeg, pitchDeg: samples[i]!.pitchDeg }
    );
  }
  return total;
}

export function computeFlickMetrics(input: FlickTrialInput): FlickTrialMetrics {
  const { visibleAtMs, shotAtMs, start, targetCenter, targetRadiusDeg, firstClickHit, trajectory } =
    input;

  const speed = computeSpeed(trajectory);
  const onset = findOnset(speed, { visibleAtMs });

  let primaryEndMs: number | null = null;
  let peakSpeedDegPerSec: number | null = null;
  let eAlongDeg: number | null = null;
  let landing: 'overshoot' | 'undershoot' | 'on_target' | 'no_movement' = 'no_movement';
  let landingMagnitude: number | null = null;
  let correctionCount = 0;

  if (onset !== null) {
    const primary = findPrimarySubmovement(speed, onset);
    if (primary !== null) {
      primaryEndMs = primary.endMs;
      peakSpeedDegPerSec = primary.peakSpeedDegPerSec;

      const primaryEndSample = trajectory.find(s => s.tMs >= primary.endMs);
      if (primaryEndSample) {
        eAlongDeg = computeAlongAxisError(start, targetCenter, primaryEndSample, targetRadiusDeg);

        if (eAlongDeg > targetRadiusDeg) {
          landing = 'overshoot';
        } else if (eAlongDeg < -targetRadiusDeg) {
          landing = 'undershoot';
        } else {
          landing = 'on_target';
        }
        landingMagnitude = Math.abs(eAlongDeg) / targetRadiusDeg;
      }

      correctionCount = countCorrectionPeaks(speed, primary.endMs, shotAtMs, 12);
    }
  }

  let ttaMs: number | null = null;
  const visibleIdx = trajectory.findIndex(s => s.tMs >= visibleAtMs);
  if (visibleIdx !== -1) {
    for (let i = visibleIdx; i < trajectory.length; i++) {
      const sample = trajectory[i]!;
      if (
        angularDistanceDeg({ yawDeg: sample.yawDeg, pitchDeg: sample.pitchDeg }, targetCenter) <=
        targetRadiusDeg
      ) {
        ttaMs = sample.tMs - visibleAtMs;
        break;
      }
    }
  }

  const ttkMs = shotAtMs - visibleAtMs;

  const shotSample = trajectory.find(s => s.tMs >= shotAtMs);
  const shotOrientation = shotSample ?? trajectory[trajectory.length - 1]!;
  const finalError = angularDistanceDeg(
    { yawDeg: shotOrientation.yawDeg, pitchDeg: shotOrientation.pitchDeg },
    targetCenter
  );
  const normalizedFinalError = targetRadiusDeg > 0 ? finalError / targetRadiusDeg : 0;

  const straightLineDeg = angularDistanceDeg(start, targetCenter);
  const traveledPathDeg = computeTraveledPathDeg(trajectory);
  let pathEfficiency: number;
  if (straightLineDeg === 0 && traveledPathDeg === 0) {
    pathEfficiency = 1;
  } else if (straightLineDeg > 0 && traveledPathDeg === 0) {
    pathEfficiency = 0;
  } else {
    pathEfficiency = Math.min(1, Math.max(0, straightLineDeg / traveledPathDeg));
  }

  return {
    onsetMs: onset,
    primaryEndMs,
    peakSpeedDegPerSec,
    eAlongDeg,
    landing,
    landingMagnitude,
    correctionCount,
    ttaMs,
    ttkMs,
    normalizedFinalError,
    firstClickHit,
    pathEfficiency,
  };
}
