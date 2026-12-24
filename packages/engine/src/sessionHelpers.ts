import {
  angularDistanceDeg,
  hitTest,
  wrapYawDeg,
  type Angles,
  type SeededRng,
} from '@valo-sens-lab/core';
import {
  type ActiveTarget,
  type AimModeDefinition,
  type AimModeStats,
  type EngineMoveEvent,
  type ModeTargetDelta,
  type SessionConfig,
  type SessionSummary,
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
  readonly isHeadshot?: boolean | undefined;
}

export function formatTrialRecord(params: FormatTrialRecordParams): TrialOutcomeRecord {
  const { t, outcome, target, shotAngles, nowActive, idx, trajectory, isHeadshot } = params;
  const visibleAtMs = target?.visibleAtMs ?? 0;
  const visibleAtActiveMs = target?.visibleAtActiveMs ?? null;
  const ttkMs = visibleAtActiveMs !== null ? nowActive - visibleAtActiveMs : null;
  const metrics: TrialOutcomeMetrics = {
    ttkMs,
    angularDistanceDeg: target
      ? angularDistanceDeg(shotAngles, { yawDeg: target.yawDeg, pitchDeg: target.pitchDeg })
      : null,
    isAnticipation: ttkMs !== null && ttkMs < ANTICIPATION_RT_MS,
    ...(isHeadshot !== undefined ? { isHeadshot } : {}),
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

export function findHitTarget(
  targets: readonly ActiveTarget[],
  shotAngles: Angles
): ActiveTarget | null {
  let best: ActiveTarget | null = null;
  let bestDist = Infinity;
  for (const target of targets) {
    const d = angularDistanceDeg(shotAngles, {
      yawDeg: target.yawDeg,
      pitchDeg: target.pitchDeg,
    });
    if (hitTest(shotAngles, target, target.rDeg) && d < bestDist) {
      bestDist = d;
      best = target;
    }
  }
  return best;
}

export function closestTarget(
  targets: readonly ActiveTarget[],
  shotAngles: Angles
): ActiveTarget | null {
  let best: ActiveTarget | null = null;
  let bestDist = Infinity;
  for (const target of targets) {
    const d = angularDistanceDeg(shotAngles, {
      yawDeg: target.yawDeg,
      pitchDeg: target.pitchDeg,
    });
    if (d < bestDist) {
      bestDist = d;
      best = target;
    }
  }
  return best;
}

export function applyTargetDelta(
  targets: Map<string, ActiveTarget>,
  delta: ModeTargetDelta
): Map<string, ActiveTarget> {
  const next = new Map(targets);
  for (const targetId of delta.remove) {
    next.delete(targetId);
  }
  for (const spawn of delta.add) {
    const existing = next.get(spawn.targetId);
    next.set(spawn.targetId, {
      ...spawn,
      visibleAtMs: existing?.visibleAtMs ?? null,
      visibleAtActiveMs: existing?.visibleAtActiveMs ?? null,
    });
  }
  return next;
}

export function markTargetsRendered(
  targets: Map<string, ActiveTarget>,
  tMs: number,
  activeMs: number
): Map<string, ActiveTarget> {
  const next = new Map(targets);
  for (const [targetId, target] of next) {
    if (target.visibleAtMs === null) {
      next.set(targetId, { ...target, visibleAtMs: tMs, visibleAtActiveMs: activeMs });
    }
  }
  return next;
}

export interface HandleMoveInputResult {
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly trajectoryEntry: number[];
}

export function handleMoveInput(
  yawDeg: number,
  pitchDeg: number,
  event: EngineMoveEvent,
  yawDegPerCount: number,
  sens: number,
  countScale: number,
  invertY: boolean,
  trialStartMs: number
): HandleMoveInputResult {
  const delta = yawDegPerCount * sens * countScale;
  const nextYaw = wrapYawDeg(yawDeg + event.dx * delta);
  const pitchDelta = (invertY ? 1 : -1) * event.dy * delta;
  const nextPitch = Math.min(
    Math.max(pitchDeg + pitchDelta, -TARGET_PITCH_CLAMP_DEG),
    TARGET_PITCH_CLAMP_DEG
  );
  return {
    yawDeg: nextYaw,
    pitchDeg: nextPitch,
    trajectoryEntry: [event.t - trialStartMs, nextYaw, nextPitch],
  };
}

export function recordTrial(
  trials: TrialOutcomeRecord[],
  trajectory: number[],
  t: number,
  outcome: TrialOutcomeRecord['outcome'],
  target: ActiveTarget | null,
  shotAngles: Angles,
  nowActive: number,
  isHeadshot?: boolean
): void {
  trials.push(
    formatTrialRecord({
      t,
      outcome,
      target,
      shotAngles,
      nowActive,
      idx: trials.length,
      trajectory,
      isHeadshot,
    })
  );
}

export interface TimeoutProcessingResult {
  readonly targets: Map<string, ActiveTarget>;
  readonly additionalMisses: number;
  readonly newTrials: TrialOutcomeRecord[];
}

export function processTimeouts(
  targets: Map<string, ActiveTarget>,
  mode: AimModeDefinition,
  rng: SeededRng,
  config: SessionConfig,
  activeMs: number,
  tMs: number,
  yawDeg: number,
  pitchDeg: number,
  currentTrajectory: number[],
  trials: TrialOutcomeRecord[]
): TimeoutProcessingResult {
  const timingOut: ActiveTarget[] = [];
  for (const target of targets.values()) {
    if (target.timeoutMs !== undefined && target.visibleAtActiveMs !== null) {
      if (activeMs - target.visibleAtActiveMs >= target.timeoutMs) {
        timingOut.push(target);
      }
    }
  }
  let additionalMisses = 0;
  let next = new Map(targets);
  const baseIdx = trials.length;
  const added: TrialOutcomeRecord[] = [];
  for (const target of timingOut) {
    const isDecoy = target.variant === 'decoy';
    if (!isDecoy) additionalMisses++;
    const delta = mode.onTimeout(target.targetId, rng, config, activeMs);
    const idx = baseIdx + added.length;
    added.push(
      formatTrialRecord({
        t: tMs,
        outcome: isDecoy ? 'invalid' : 'timeout',
        target,
        shotAngles: { yawDeg, pitchDeg },
        nowActive: activeMs,
        idx,
        trajectory: currentTrajectory,
      })
    );
    next = applyTargetDelta(next, delta);
  }
  return { targets: next, additionalMisses, newTrials: added };
}

export interface BuildSessionSummaryParams {
  readonly score: number;
  readonly hits: number;
  readonly misses: number;
  readonly durationMs: number;
  readonly pausedMs: number;
  readonly trials: readonly TrialOutcomeRecord[];
  readonly lowFps: boolean;
  readonly engineVersion: string;
  readonly seed: number;
  readonly sensUsed: number;
  readonly trackingTimeOnTargetMs: number;
  readonly stabilityProgressMs: number;
  readonly stabilitySamples: number;
  readonly extraMetrics: Readonly<Record<string, unknown>>;
  readonly lastTickMs: number;
  readonly accumulatedRunningMs: number;
  readonly runningStartMs: number | null;
}

export function buildSessionSummary(params: BuildSessionSummaryParams): SessionSummary {
  const shots = params.hits + params.misses;
  const activeMs = computeActiveMs(
    params.accumulatedRunningMs,
    params.runningStartMs,
    params.lastTickMs
  );
  return {
    score: params.score,
    accuracy: shots ? (params.hits / shots) * 100 : 0,
    hits: params.hits,
    misses: params.misses,
    shots,
    durationMs: params.durationMs,
    activeMs,
    pausedMs: params.pausedMs,
    trials: [...params.trials],
    lowFps: params.lowFps,
    engineVersion: params.engineVersion,
    seed: params.seed,
    sensUsed: params.sensUsed,
    trackingTimeOnTargetMs: params.trackingTimeOnTargetMs,
    stabilityProgressMs: params.stabilityProgressMs,
    stabilitySamples: params.stabilitySamples,
    extraMetrics: params.extraMetrics,
  };
}
