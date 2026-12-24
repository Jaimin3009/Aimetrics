import { type SeededRng, clampPitchDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const DEFAULT_RADIUS: 'XS' | 'S' = 'XS';
const YAW_FIELD_DEG = 20;
const PITCH_FIELD_DEG = 12;
const TIMEOUT_MS = 2500;
const TRIAL_LIMIT = 40;
const DEFAULT_DURATION_MS = 60000;

export interface PrecisionModeOptions {
  readonly radius?: 'XS' | 'S';
}

function pickRadius(options: PrecisionModeOptions | undefined): number {
  return (options?.radius ?? DEFAULT_RADIUS) === 'S'
    ? TARGET_RADIUS_PRESETS.S
    : TARGET_RADIUS_PRESETS.XS;
}

function spawnInField(rng: SeededRng, rDeg: number, nextId: number): TargetSpawn {
  const targetId = `p${nextId}`;
  return {
    targetId,
    yawDeg: rng.range(-YAW_FIELD_DEG, YAW_FIELD_DEG),
    pitchDeg: clampPitchDeg(rng.range(-PITCH_FIELD_DEG, PITCH_FIELD_DEG)),
    rDeg,
    timeoutMs: TIMEOUT_MS,
    variant: 'standard',
  };
}

export function createPrecisionMode(options?: PrecisionModeOptions): AimModeDefinition {
  const rDeg = pickRadius(options);
  let modeRng: SeededRng | null = null;
  let trialCount = 0;
  let nextId = 0;

  const definition = {
    modeId: 'precision',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      trialCount = 0;
      nextId = 0;
      const spawn = spawnInField(rng, rDeg, nextId);
      nextId++;
      return [spawn];
    },
    onHit(
      targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      trialCount++;
      const spawn = spawnInField(rng, rDeg, nextId);
      nextId++;
      return { remove: [targetId], add: [spawn] };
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
      const spawn = spawnInField(modeRng!, rDeg, nextId);
      nextId++;
      return { remove: [targetId], add: [spawn] };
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

export const PRECISION_MODE = createPrecisionMode();
