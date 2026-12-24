import { type SeededRng, wrapYawDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type AimModeStats,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
} from '../types.js';

export type MovingTargetSpeed = 'slow' | 'medium' | 'fast';

const SPEED: Record<MovingTargetSpeed, number> = { slow: 15, medium: 30, fast: 55 };
const TARGET_ID = 'mt1';
const DEFAULT_SPEED: MovingTargetSpeed = 'medium';
const TIMEOUT_MS = 2500;
const TRIAL_LIMIT = 40;
const DIR_CHANGE_MIN_MS = 400;
const DIR_CHANGE_MAX_MS = 1200;
const YAW_MIN_DEG = -60;
const YAW_MAX_DEG = 60;
const PITCH_MIN_DEG = -30;
const PITCH_MAX_DEG = 30;
const DEFAULT_DURATION_MS = 60000;

export interface MovingTargetModeOptions {
  readonly speed?: MovingTargetSpeed;
  readonly timeoutMs?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function spawnTarget(
  rng: SeededRng,
  speed: number,
  timeoutMs: number,
  _nowActiveMs: number
): TargetSpawn {
  const angle = rng.range(0, Math.PI * 2);
  const vx = Math.cos(angle) * speed;
  const vy = Math.sin(angle) * speed;
  return {
    targetId: TARGET_ID,
    yawDeg: wrapYawDeg(rng.range(YAW_MIN_DEG, YAW_MAX_DEG)),
    pitchDeg: clamp(rng.range(PITCH_MIN_DEG, PITCH_MAX_DEG), PITCH_MIN_DEG, PITCH_MAX_DEG),
    rDeg: 0.9,
    vxDegPerSec: vx,
    vyDegPerSec: vy,
    timeoutMs,
    variant: 'standard',
  };
}

export function createMovingTargetMode(options?: MovingTargetModeOptions): AimModeDefinition {
  const speed = SPEED[options?.speed ?? DEFAULT_SPEED];
  const timeoutMs = options?.timeoutMs ?? TIMEOUT_MS;
  let modeRng: SeededRng | null = null;
  let trialCount = 0;
  let modeHits = 0;
  let modeMisses = 0;
  let nextChange = 0;

  const definition = {
    modeId: 'moving-target',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      trialCount = 0;
      modeHits = 0;
      modeMisses = 0;
      nextChange = nowActiveMs + rng.range(DIR_CHANGE_MIN_MS, DIR_CHANGE_MAX_MS);
      return [spawnTarget(rng, speed, timeoutMs, nowActiveMs)];
    },
    onHit(
      _targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      trialCount += 1;
      modeHits += 1;
      return { remove: [TARGET_ID], add: [spawnTarget(modeRng!, speed, timeoutMs, 0)] };
    },
    onMiss(_config: SessionConfig, _nowActiveMs: number): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    onTimeout(
      _targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      trialCount += 1;
      modeMisses += 1;
      return { remove: [TARGET_ID], add: [spawnTarget(modeRng!, speed, timeoutMs, 0)] };
    },
    isComplete(activeMs: number, _durationMs: number, _stats?: AimModeStats): boolean {
      return trialCount >= TRIAL_LIMIT || activeMs >= DEFAULT_DURATION_MS;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
    onTick(ctx): {
      remove: readonly string[];
      add: readonly TargetSpawn[];
      extraMetrics: Readonly<Record<string, unknown>>;
    } | void {
      const { activeMs, targets, rng } = ctx;
      const target = targets.find(t => t.targetId === TARGET_ID);
      if (!target) return;
      let vx = target.vxDegPerSec ?? 0;
      let vy = target.vyDegPerSec ?? 0;
      let changed = false;
      if (activeMs >= nextChange) {
        const angle = rng.range(0, Math.PI * 2);
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
        nextChange = activeMs + rng.range(DIR_CHANGE_MIN_MS, DIR_CHANGE_MAX_MS);
        changed = true;
      }
      let nextYaw = target.yawDeg;
      let nextPitch = target.pitchDeg;
      if (nextYaw <= YAW_MIN_DEG || nextYaw >= YAW_MAX_DEG) {
        vx = -vx;
        nextYaw = Math.min(Math.max(nextYaw, YAW_MIN_DEG), YAW_MAX_DEG);
        changed = true;
      }
      if (nextPitch <= PITCH_MIN_DEG || nextPitch >= PITCH_MAX_DEG) {
        vy = -vy;
        nextPitch = Math.min(Math.max(nextPitch, PITCH_MIN_DEG), PITCH_MAX_DEG);
        changed = true;
      }
      const extra = {
        trialCount,
        speed,
        modeHits,
        modeMisses,
        vxDegPerSec: vx,
        vyDegPerSec: vy,
      };
      if (!changed) {
        return { remove: [], add: [], extraMetrics: extra };
      }
      return {
        remove: [],
        add: [
          {
            targetId: TARGET_ID,
            yawDeg: nextYaw,
            pitchDeg: nextPitch,
            rDeg: 0.9,
            vxDegPerSec: vx,
            vyDegPerSec: vy,
            timeoutMs,
            variant: 'standard',
          },
        ],
        extraMetrics: extra,
      };
    },
  } as AimModeDefinition;
  return definition;
}

export const MOVING_TARGET_MODE = createMovingTargetMode();
