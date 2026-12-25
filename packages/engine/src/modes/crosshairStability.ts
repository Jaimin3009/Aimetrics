import {
  type SeededRng,
  angularDistanceDeg,
  type TrajectorySample,
  computeStabilityMetrics,
} from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type ModeTargetDelta,
  type SessionConfig,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

export type StabilityDistance = 'head5m' | 'head15m' | 'head30m';
export type HoldDurationMs = 3000 | 5000 | 10000 | 15000;

const DEFAULT_DURATION_MS = 60000;
const HOLDS_PER_RUN = 6;

export interface HoldTrajectory {
  readonly holdIdx: number;
  readonly targetYawDeg: number;
  readonly targetPitchDeg: number;
  readonly targetRDeg: number;
  readonly holdDurationMs: number;
  readonly meanDeviationDeg: number;
  readonly maxDeviationDeg: number;
  readonly points: readonly HoldTrajectoryPoint[];
}

export interface HoldTrajectoryPoint {
  readonly tMs: number;
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly deviationDeg: number;
}

export interface CrosshairStabilityModeOptions {
  readonly distance?: StabilityDistance;
  readonly holdDurationMs?: HoldDurationMs;
  readonly holdThenShoot?: boolean;
}

export function createCrosshairStabilityMode(
  options?: CrosshairStabilityModeOptions
): AimModeDefinition {
  const rDeg = (() => {
    switch (options?.distance) {
      case 'head5m':
        return TARGET_RADIUS_PRESETS.head5m;
      case 'head30m':
        return TARGET_RADIUS_PRESETS.head30m;
      default:
        return TARGET_RADIUS_PRESETS.head15m;
    }
  })();
  const holdDurationMs = options?.holdDurationMs ?? 5000;
  const holdThenShoot = !!options?.holdThenShoot;
  const zoneDeg = 2 * rDeg;
  let targetYaw = 0;
  let targetPitch = 0;
  let holdsCompleted = 0;
  let phase: 'waiting' | 'holding' | 'awaitingShoot' = 'waiting';
  let holdTimerMs = 0;
  let holdStartMs = 0;
  const trajectories: HoldTrajectory[] = [];
  let currentPoints: HoldTrajectoryPoint[] = [];
  let lastScore = 0;
  let labMetrics: ReturnType<typeof computeStabilityMetrics> | undefined = undefined;
  let labComputed = false;
  const labSamples: TrajectorySample[] = [];

  function stabilityScore(): number {
    if (trajectories.length === 0) return 0;
    const meanMeanDev =
      trajectories.reduce((s, t) => s + t.meanDeviationDeg, 0) / trajectories.length;
    return Math.round(1000 * Math.max(0, 1 - Math.min(meanMeanDev, rDeg) / rDeg));
  }

  function completeHold(): void {
    const meanDev = currentPoints.length
      ? currentPoints.reduce((s, p) => s + p.deviationDeg, 0) / currentPoints.length
      : 0;
    const maxDev = currentPoints.length ? Math.max(...currentPoints.map(p => p.deviationDeg)) : 0;
    trajectories.push({
      holdIdx: holdsCompleted,
      targetYawDeg: targetYaw,
      targetPitchDeg: targetPitch,
      targetRDeg: rDeg,
      holdDurationMs,
      meanDeviationDeg: meanDev,
      maxDeviationDeg: maxDev,
      points: [...currentPoints],
    });
    currentPoints = [];
    holdsCompleted++;
    phase = 'waiting';
    holdTimerMs = 0;
    lastScore = stabilityScore();
  }

  return {
    modeId: 'crosshair-stability',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(_rng: SeededRng, _config: SessionConfig, _nowActiveMs: number) {
      targetYaw = 0;
      targetPitch = 0;
      holdsCompleted = 0;
      phase = 'waiting';
      holdTimerMs = 0;
      trajectories.length = 0;
      currentPoints = [];
      labSamples.length = 0;
      labComputed = false;
      labMetrics = undefined;
      lastScore = 0;
      return [{ targetId: 'stability1', yawDeg: targetYaw, pitchDeg: targetPitch, rDeg }];
    },
    onTick(ctx) {
      const { activeMs, dtActiveMs, yawDeg, pitchDeg } = ctx;
      if (!labComputed && ctx.config.durationMs === 5000) {
        labSamples.push({ tMs: activeMs, yawDeg, pitchDeg });
      }
      const err = angularDistanceDeg(
        { yawDeg, pitchDeg },
        { yawDeg: targetYaw, pitchDeg: targetPitch }
      );
      const inZone = err <= zoneDeg;
      const onTarget = err <= rDeg;
      if (phase === 'waiting') {
        if (inZone) {
          phase = 'holding';
          holdStartMs = activeMs;
          holdTimerMs = 0;
          currentPoints = [];
        }
      } else if (phase === 'holding') {
        currentPoints.push({ tMs: activeMs - holdStartMs, yawDeg, pitchDeg, deviationDeg: err });
        if (onTarget) holdTimerMs += dtActiveMs;
        if (holdTimerMs >= holdDurationMs) {
          if (holdThenShoot) {
            phase = 'awaitingShoot';
          } else {
            completeHold();
          }
        }
      }
      if (!labComputed && activeMs >= ctx.config.durationMs && labSamples.length >= 2) {
        labComputed = true;
        labMetrics = computeStabilityMetrics({
          startMs: 0,
          durationMs: ctx.config.durationMs,
          targetCenter: { yawDeg: targetYaw, pitchDeg: targetPitch },
          targetRadiusDeg: rDeg,
          sens: ctx.config.sens,
          trajectory: labSamples,
        });
      }
      return {
        remove: [],
        add: [],
        extraMetrics: {
          holdTrajectories: trajectories,
          holdsCompleted,
          holdTimerMs,
          phase,
          holdDurationMs,
          stabilityScore: lastScore,
          labMetrics,
        },
        scoreOverride: lastScore,
      };
    },
    onHit(_targetId: string): ModeTargetDelta {
      if (phase === 'awaitingShoot') {
        completeHold();
      }
      return { remove: [], add: [] };
    },
    onMiss(): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    onTimeout(): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    isComplete(activeMs: number, durationMs: number): boolean {
      return holdsCompleted >= HOLDS_PER_RUN || activeMs >= durationMs;
    },
    computeScore(_hits: number, _misses: number): number {
      return lastScore;
    },
  };
}

export const CROSSHAIR_STABILITY_MODE = createCrosshairStabilityMode();
