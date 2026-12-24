import { type SeededRng, wrapYawDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type AimModeStats,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const RADIUS_DEG = TARGET_RADIUS_PRESETS.head2m;
const MIN_ANGLE_DEG = 30;
const MAX_ANGLE_DEG = 120;
const TIMEOUT_MS = 2000;
const TRIAL_LIMIT = 30;
const DEFAULT_DURATION_MS = 60000;

export interface CloseRangeFlickModeOptions {
  readonly timeoutMs?: number;
}

export function createCloseRangeFlickMode(options?: CloseRangeFlickModeOptions): AimModeDefinition {
  const rDeg = RADIUS_DEG;
  const timeoutMs = options?.timeoutMs ?? TIMEOUT_MS;
  let modeRng: SeededRng | null = null;
  let currentYaw = 0;
  let trialCount = 0;
  let nextId = 0;

  function spawnTarget(rng: SeededRng): TargetSpawn {
    const step = rng.range(MIN_ANGLE_DEG, MAX_ANGLE_DEG);
    const sign = rng.next() < 0.5 ? -1 : 1;
    currentYaw = wrapYawDeg(currentYaw + sign * step);
    const targetId = `c${nextId++}`;
    return {
      targetId,
      yawDeg: currentYaw,
      pitchDeg: 0,
      rDeg,
      timeoutMs,
      variant: 'standard',
    };
  }

  const definition = {
    modeId: 'close-range-flick',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      currentYaw = 0;
      trialCount = 0;
      nextId = 0;
      return [spawnTarget(rng)];
    },
    onHit(
      _targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      trialCount += 1;
      return { remove: [_targetId], add: [spawnTarget(modeRng!)] };
    },
    onMiss(_config: SessionConfig, _nowActiveMs: number): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    onTimeout(
      targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      trialCount += 1;
      return { remove: [targetId], add: [spawnTarget(modeRng!)] };
    },
    isComplete(activeMs: number, _durationMs: number, _stats?: AimModeStats): boolean {
      return trialCount >= TRIAL_LIMIT || activeMs >= DEFAULT_DURATION_MS;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
  } as AimModeDefinition;
  return definition;
}

export const CLOSE_RANGE_FLICK_MODE = createCloseRangeFlickMode();
