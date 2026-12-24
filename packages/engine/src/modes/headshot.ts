import { type SeededRng, clampPitchDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const DEFAULT_DISTANCE: '5m' | '15m' | '30m' = '15m';
const DEFAULT_DIFFICULTY: 'easy' | 'medium' | 'hard' = 'medium';
const DEFAULT_VARIANT: 'static' | 'moving' | 'multi' = 'static';
const YAW_FIELD_DEG = 20;
const PITCH_FIELD_DEG = 12;
const LATERAL_SPEED_M_S = 4;
const TRIAL_LIMIT = 40;
const DEFAULT_DURATION_MS = 60000;

const DIFFICULTY_TIMEOUT_MS: Record<string, number> = {
  easy: 1200,
  medium: 800,
  hard: 500,
};

const DISTANCE_METERS: Record<string, number> = {
  '5m': 5,
  '15m': 15,
  '30m': 30,
};

export interface HeadshotModeOptions {
  readonly distance?: '5m' | '15m' | '30m';
  readonly difficulty?: 'easy' | 'medium' | 'hard';
  readonly variant?: 'static' | 'moving' | 'multi';
}

function pickRadius(options: HeadshotModeOptions | undefined): number {
  const distance = options?.distance ?? DEFAULT_DISTANCE;
  return TARGET_RADIUS_PRESETS[`head${distance}` as keyof typeof TARGET_RADIUS_PRESETS];
}

function pickTimeoutMs(options: HeadshotModeOptions | undefined): number {
  return DIFFICULTY_TIMEOUT_MS[options?.difficulty ?? DEFAULT_DIFFICULTY]!;
}

function movingVelocity(distanceMeters: number, rng: SeededRng): number {
  const base = (Math.atan(LATERAL_SPEED_M_S / distanceMeters) * 180) / Math.PI;
  return rng.next() < 0.5 ? -base : base;
}

function spawnInField(rng: SeededRng, rDeg: number, targetId: string): TargetSpawn {
  return {
    targetId,
    yawDeg: rng.range(-YAW_FIELD_DEG, YAW_FIELD_DEG),
    pitchDeg: clampPitchDeg(rng.range(-PITCH_FIELD_DEG, PITCH_FIELD_DEG)),
    rDeg,
    variant: 'head',
    colorHint: 'head',
    shape: 'humanoid',
  };
}

export function createHeadshotMode(options?: HeadshotModeOptions): AimModeDefinition {
  const rDeg = pickRadius(options);
  const timeoutMs = pickTimeoutMs(options);
  const distanceMeters = DISTANCE_METERS[options?.distance ?? DEFAULT_DISTANCE]!;
  let modeRng: SeededRng | null = null;
  let exposureCount = 0;
  let currentGroupIds: string[] = [];
  let nextId = 0;

  function nextIdStr(): string {
    return `h${nextId++}`;
  }

  function spawnExposure(rng: SeededRng): { spawns: TargetSpawn[]; ids: string[] } {
    const variant = options?.variant ?? DEFAULT_VARIANT;
    const groupId = `headshot-${exposureCount}`;
    const spawns: TargetSpawn[] = [];
    const ids: string[] = [];

    const count = variant === 'multi' ? rng.int(2, 3) : 1;
    for (let i = 0; i < count; i++) {
      const targetId = nextIdStr();
      const base = spawnInField(rng, rDeg, targetId);
      const spawn: TargetSpawn = {
        ...base,
        timeoutMs,
        groupId,
        singleClickPerExposure: true,
        ...(variant === 'moving' ? { vxDegPerSec: movingVelocity(distanceMeters, rng) } : {}),
      };
      spawns.push(spawn);
      ids.push(targetId);
    }
    return { spawns, ids };
  }

  function advanceExposure(rng: SeededRng): ModeTargetDelta {
    const toRemove = [...currentGroupIds];
    exposureCount++;
    if (exposureCount >= TRIAL_LIMIT) {
      currentGroupIds = [];
      return { remove: toRemove, add: [] };
    }
    const { spawns, ids } = spawnExposure(rng);
    currentGroupIds = ids;
    return { remove: toRemove, add: spawns };
  }

  const definition = {
    modeId: 'headshot',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      exposureCount = 0;
      nextId = 0;
      currentGroupIds = [];
      const { spawns, ids } = spawnExposure(rng);
      currentGroupIds = ids;
      return spawns;
    },
    onHit(
      targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      if (!currentGroupIds.includes(targetId)) {
        return { remove: [], add: [] };
      }
      return advanceExposure(rng);
    },
    onMiss(_config: SessionConfig, _nowActiveMs: number): ModeTargetDelta {
      const rng = modeRng;
      if (!rng) return { remove: [], add: [] };
      return advanceExposure(rng);
    },
    onTimeout(
      targetId: string,
      _rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      if (!currentGroupIds.includes(targetId)) {
        return { remove: [], add: [] };
      }
      return advanceExposure(modeRng!);
    },
    isComplete(activeMs: number, durationMs: number): boolean {
      return exposureCount >= TRIAL_LIMIT || activeMs >= durationMs;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
  } as AimModeDefinition;
  return definition;
}

export const HEADSHOT_MODE = createHeadshotMode();
