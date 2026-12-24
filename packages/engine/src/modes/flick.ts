import { type SeededRng, wrapYawDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const DEFAULT_RADIUS: 'M' | 'S' = 'M';
const DEFAULT_DISTANCE_BAND: 'short' | 'medium' | 'long' = 'medium';
const DEFAULT_DIRECTION: 'horizontal' | 'vertical' | 'diagonal' | 'any' = 'any';
const PITCH_CLAMP_DEG = 35;
const TIMEOUT_MS = 1500;
const TRIAL_LIMIT = 40;
const DEFAULT_DURATION_MS = 60000;

const DISTANCE_BANDS: Record<string, { min: number; max: number }> = {
  short: { min: 5, max: 15 },
  medium: { min: 15, max: 35 },
  long: { min: 35, max: 70 },
};

export interface FlickModeOptions {
  readonly distanceBand?: 'short' | 'medium' | 'long';
  readonly direction?: 'horizontal' | 'vertical' | 'diagonal' | 'any';
  readonly radius?: 'M' | 'S';
}

function pickRadius(options: FlickModeOptions | undefined): number {
  return (options?.radius ?? DEFAULT_RADIUS) === 'S'
    ? TARGET_RADIUS_PRESETS.S
    : TARGET_RADIUS_PRESETS.M;
}

function offsetFor(
  rng: SeededRng,
  distance: number,
  direction: 'horizontal' | 'vertical' | 'diagonal' | 'any'
): { yaw: number; pitch: number } {
  let offsetYaw = 0;
  let offsetPitch = 0;

  if (direction === 'horizontal') {
    offsetYaw = (rng.next() < 0.5 ? -1 : 1) * distance;
  } else if (direction === 'vertical') {
    offsetPitch = (rng.next() < 0.5 ? -1 : 1) * distance;
  } else if (direction === 'diagonal') {
    const k = rng.int(0, 3);
    const angle = (Math.PI / 4) * (1 + 2 * k);
    offsetYaw = distance * Math.cos(angle);
    offsetPitch = distance * Math.sin(angle);
  } else {
    const angle = rng.range(0, Math.PI * 2);
    offsetYaw = distance * Math.cos(angle);
    offsetPitch = distance * Math.sin(angle);
  }
  return { yaw: offsetYaw, pitch: offsetPitch };
}

export function createFlickMode(options?: FlickModeOptions): AimModeDefinition {
  const rDeg = pickRadius(options);
  let modeRng: SeededRng | null = null;
  let currentYaw = 0;
  let currentPitch = 0;
  let trialCount = 0;
  let nextId = 0;

  function spawnTarget(rng: SeededRng): TargetSpawn {
    const band = DISTANCE_BANDS[options?.distanceBand ?? DEFAULT_DISTANCE_BAND]!;
    const distance = rng.range(band.min, band.max);
    const direction = options?.direction ?? DEFAULT_DIRECTION;
    const { yaw: offsetYaw, pitch: offsetPitch } = offsetFor(rng, distance, direction);
    currentYaw = wrapYawDeg(currentYaw + offsetYaw);
    currentPitch = Math.min(
      Math.max(currentPitch + offsetPitch, -PITCH_CLAMP_DEG),
      PITCH_CLAMP_DEG
    );
    const targetId = `f${nextId++}`;
    return {
      targetId,
      yawDeg: currentYaw,
      pitchDeg: currentPitch,
      rDeg,
      timeoutMs: TIMEOUT_MS,
      variant: 'standard',
    };
  }

  const definition = {
    modeId: 'flick',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(rng: SeededRng, _config: SessionConfig, _nowActiveMs: number) {
      modeRng = rng;
      currentYaw = 0;
      currentPitch = 0;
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
      trialCount++;
      return { remove: [_targetId], add: [spawnTarget(rng)] };
    },
    onMiss(_config: SessionConfig, _nowActiveMs: number): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    onTimeout(
      targetId: string,
      _rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      trialCount++;
      return { remove: [targetId], add: [spawnTarget(modeRng!)] };
    },
    isComplete(activeMs: number, durationMs: number): boolean {
      return trialCount >= TRIAL_LIMIT || activeMs >= durationMs;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
  } as AimModeDefinition;
  return definition;
}

export const FLICK_MODE = createFlickMode();
