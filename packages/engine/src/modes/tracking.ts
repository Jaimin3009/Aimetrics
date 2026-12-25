import {
  type SeededRng,
  angularDistanceDeg,
  type TrajectorySample,
  computeTrackingMetrics,
} from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type ModeTargetDelta,
  type SessionConfig,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

export type TrackingSpeed = 'slow' | 'medium' | 'fast';
export type TrackingRadius = 'L' | 'head15m';

const SPEED: Record<TrackingSpeed, number> = { slow: 15, medium: 30, fast: 55 };
const YAW_MIN_DEG = -25;
const YAW_MAX_DEG = 25;
const PITCH_MIN_DEG = -15;
const PITCH_MAX_DEG = 15;
const DIR_CHANGE_MIN_MS = 400;
const DIR_CHANGE_MAX_MS = 1200;
const STEER_K = 3;
const DURATION_MS = 30000;

export interface TrackingModeOptions {
  readonly speed?: TrackingSpeed;
  readonly radius?: TrackingRadius;
  readonly radiusDeg?: number;
}

export function createTrackingMode(options?: TrackingModeOptions): AimModeDefinition {
  const speed = SPEED[options?.speed ?? 'medium'];
  const rDeg =
    options?.radiusDeg ??
    ((options?.radius ?? 'L') === 'L' ? TARGET_RADIUS_PRESETS.L : TARGET_RADIUS_PRESETS.head15m);
  let yaw = 0;
  let pitch = 0;
  let vx = 0;
  let vy = 0;
  let targetVx = 0;
  let targetVy = 0;
  let nextChange = 0;
  let trackingTimeOnTargetMs = 0;
  let totalActiveMs = 0;
  let errorSum = 0;
  let errorCount = 0;
  let lastScore = 0;
  let labMetrics: ReturnType<typeof computeTrackingMetrics> | undefined = undefined;
  let labComputed = false;
  const crosshairLabSamples: TrajectorySample[] = [];
  const targetLabSamples: TrajectorySample[] = [];

  function nextDirection(rng: SeededRng, activeMs: number): void {
    const angle = rng.range(0, Math.PI * 2);
    targetVx = Math.cos(angle) * speed;
    targetVy = Math.sin(angle) * speed;
    nextChange = activeMs + rng.range(DIR_CHANGE_MIN_MS, DIR_CHANGE_MAX_MS);
  }

  return {
    modeId: 'tracking',
    defaultDurationMs: DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(rng: SeededRng, _config: SessionConfig, nowActiveMs: number) {
      yaw = 0;
      pitch = 0;
      vx = 0;
      vy = 0;
      trackingTimeOnTargetMs = 0;
      totalActiveMs = 0;
      errorSum = 0;
      errorCount = 0;
      lastScore = 0;
      crosshairLabSamples.length = 0;
      targetLabSamples.length = 0;
      labComputed = false;
      labMetrics = undefined;
      nextDirection(rng, nowActiveMs);
      return [
        {
          targetId: 'track1',
          yawDeg: 0,
          pitchDeg: 0,
          rDeg,
          vxDegPerSec: 0,
          vyDegPerSec: 0,
        },
      ];
    },
    onTick(ctx) {
      const { activeMs, dtActiveMs, yawDeg, pitchDeg, rng } = ctx;
      const dtSec = dtActiveMs / 1000;
      if (activeMs >= nextChange) {
        nextDirection(rng, activeMs);
      }
      vx += (targetVx - vx) * STEER_K * dtSec;
      vy += (targetVy - vy) * STEER_K * dtSec;
      const mag = Math.hypot(vx, vy);
      if (mag > speed) {
        vx = (vx / mag) * speed;
        vy = (vy / mag) * speed;
      }
      let nextYaw = yaw + vx * dtSec;
      let nextPitch = pitch + vy * dtSec;
      if (nextYaw < YAW_MIN_DEG) {
        nextYaw = YAW_MIN_DEG;
        vx = -vx;
      } else if (nextYaw > YAW_MAX_DEG) {
        nextYaw = YAW_MAX_DEG;
        vx = -vx;
      }
      if (nextPitch < PITCH_MIN_DEG) {
        nextPitch = PITCH_MIN_DEG;
        vy = -vy;
      } else if (nextPitch > PITCH_MAX_DEG) {
        nextPitch = PITCH_MAX_DEG;
        vy = -vy;
      }
      yaw = nextYaw;
      pitch = nextPitch;
      if (!labComputed && ctx.config.durationMs === 10000) {
        crosshairLabSamples.push({ tMs: activeMs, yawDeg, pitchDeg });
        targetLabSamples.push({ tMs: activeMs, yawDeg: yaw, pitchDeg: pitch });
      }
      totalActiveMs += dtActiveMs;
      const err = angularDistanceDeg({ yawDeg, pitchDeg }, { yawDeg: yaw, pitchDeg: pitch });
      const onTarget = err <= rDeg;
      if (onTarget) trackingTimeOnTargetMs += dtActiveMs;
      errorSum += err;
      errorCount++;
      const pct = totalActiveMs ? (trackingTimeOnTargetMs / totalActiveMs) * 100 : 0;
      lastScore = Math.round(pct * 10);
      const meanErr = errorCount ? errorSum / errorCount : 0;
      if (!labComputed && activeMs >= ctx.config.durationMs && crosshairLabSamples.length >= 2) {
        labComputed = true;
        labMetrics = computeTrackingMetrics({
          startMs: 0,
          durationMs: ctx.config.durationMs,
          targetRadiusDeg: rDeg,
          crosshairTrajectory: crosshairLabSamples,
          targetTrajectory: targetLabSamples,
        });
      }
      return {
        remove: ['track1'],
        add: [
          {
            targetId: 'track1',
            yawDeg: yaw,
            pitchDeg: pitch,
            rDeg,
            vxDegPerSec: 0,
            vyDegPerSec: 0,
          },
        ],
        trackingTimeOnTargetMs,
        extraMetrics: {
          onTargetPercent: pct,
          timeOnTargetMs: trackingTimeOnTargetMs,
          totalActiveMs,
          meanTrackingErrorDeg: meanErr,
          labMetrics,
        },
        scoreOverride: lastScore,
      };
    },
    onHit(): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    onMiss(): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    onTimeout(): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    isComplete(activeMs: number, durationMs: number): boolean {
      return activeMs >= durationMs;
    },
    computeScore(_hits: number, _misses: number): number {
      return lastScore;
    },
  };
}

export const TRACKING_MODE = createTrackingMode();
