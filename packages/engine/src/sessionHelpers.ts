import { angularDistanceDeg, wrapYawDeg, type Angles } from '@valo-sens-lab/core';
import {
  type ActiveTarget,
  type AimModeStats,
  type TrialOutcomeMetrics,
  type TrialOutcomeRecord,
} from './types.js';

export const TARGET_PITCH_CLAMP_DEG = 85;
export const ANTICIPATION_RT_MS = 100;

export function updateTargetKinematics(
  targets: readonly ActiveTarget[],
  dtSec: number
): ActiveTarget[] {
  if (dtSec <= 0) return targets.slice();
  return targets.map(target => {
    const vx = target.vxDegPerSec ?? 0;
    const vy = target.vyDegPerSec ?? 0;
    if (vx === 0 && vy === 0) return target;
    const nextYaw = wrapYawDeg(target.yawDeg + vx * dtSec);
    const nextPitch = Math.min(
      Math.max(target.pitchDeg + vy * dtSec, -TARGET_PITCH_CLAMP_DEG),
      TARGET_PITCH_CLAMP_DEG
    );
    if (nextYaw !== target.yawDeg || nextPitch !== target.pitchDeg) {
      return { ...target, yawDeg: nextYaw, pitchDeg: nextPitch };
    }
    return target;
  });
}

export function computeActiveMs(
  accumulatedRunningMs: number,
  runningStartMs: number | null,
  tMs: number
): number {
  let acc = accumulatedRunningMs;
  if (runningStartMs !== null) {
    acc += tMs - runningStartMs;
  }
  return acc;
}

export function currentStats(hits: number, misses: number, trialCount: number): AimModeStats {
  const shots = hits + misses;
  return { hits, misses, shots, trialCount };
}

export function countdownNumberFor(
  countdownMs: number,
  countdownStartMs: number,
  tMs: number
): number {
  const remaining = countdownMs - (tMs - countdownStartMs);
  if (remaining <= 0) return 0;
  return Math.min(3, Math.ceil(remaining / 1000));
}

export interface FormatTrialRecordParams {
  readonly t: number;
  readonly outcome: TrialOutcomeRecord['outcome'];
  readonly target: ActiveTarget | null;
  readonly shotAngles: Angles;
  readonly nowActive: number;
  readonly idx: number;
  readonly trajectory: number[];
}

export function formatTrialRecord(params: FormatTrialRecordParams): TrialOutcomeRecord {
  const { t, outcome, target, shotAngles, nowActive, idx, trajectory } = params;
  const visibleAtMs = target?.visibleAtMs ?? 0;
  const visibleAtActiveMs = target?.visibleAtActiveMs ?? null;
  const ttkMs = visibleAtActiveMs !== null ? nowActive - visibleAtActiveMs : null;
  const metrics: TrialOutcomeMetrics = {
    ttkMs,
    angularDistanceDeg: target
      ? angularDistanceDeg(shotAngles, { yawDeg: target.yawDeg, pitchDeg: target.pitchDeg })
      : null,
    isAnticipation: ttkMs !== null && ttkMs < ANTICIPATION_RT_MS,
  };
  return {
    idx,
    outcome,
    targetYawDeg: target?.yawDeg ?? 0,
    targetPitchDeg: target?.pitchDeg ?? 0,
    targetRDeg: target?.rDeg ?? 0,
    shotYawDeg: shotAngles.yawDeg,
    shotPitchDeg: shotAngles.pitchDeg,
    visibleAtMs,
    shotAtMs: t,
    metrics,
    trajectory: Float32Array.from(trajectory),
  };
}
