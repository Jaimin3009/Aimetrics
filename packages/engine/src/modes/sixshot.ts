import { type SeededRng, angularDistanceDeg, wrapYawDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type AimModeStats,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const RADIUS_DEG = TARGET_RADIUS_PRESETS.S;
const TARGETS_PER_ROUND = 6;
const MIN_SEPARATION_DEG = 4;
const YAW_MIN_DEG = -15;
const YAW_MAX_DEG = 15;
const PITCH_MIN_DEG = -12;
const PITCH_MAX_DEG = 12;
const MAX_PLACEMENT_ATTEMPTS = 4000;
const DEFAULT_DURATION_MS = 60000;

export interface SixshotModeOptions {
  readonly timeoutMs?: number;
}

function separation(
  a: { yawDeg: number; pitchDeg: number },
  b: { yawDeg: number; pitchDeg: number }
): number {
  return angularDistanceDeg(
    { yawDeg: a.yawDeg, pitchDeg: a.pitchDeg },
    { yawDeg: b.yawDeg, pitchDeg: b.pitchDeg }
  );
}

function clampPitch(pitch: number): number {
  return Math.min(Math.max(pitch, PITCH_MIN_DEG), PITCH_MAX_DEG);
}

function generateRound(
  rng: SeededRng,
  nextId: number
): {
  readonly spawns: readonly TargetSpawn[];
  readonly ids: readonly string[];
  readonly nextId: number;
} {
  const spawns: TargetSpawn[] = [];
  const ids: string[] = [];
  const placed: { yawDeg: number; pitchDeg: number }[] = [];
  let id = nextId;
  let attempts = 0;
  while (spawns.length < TARGETS_PER_ROUND && attempts < MAX_PLACEMENT_ATTEMPTS) {
    attempts += 1;
    const yaw = wrapYawDeg(rng.range(YAW_MIN_DEG, YAW_MAX_DEG));
    const pitch = clampPitch(rng.range(PITCH_MIN_DEG, PITCH_MAX_DEG));
    const candidate = { yawDeg: yaw, pitchDeg: pitch };
    let ok = true;
    for (const placedPoint of placed) {
      if (separation(candidate, placedPoint) < MIN_SEPARATION_DEG) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    placed.push(candidate);
    const targetId = `s${id++}`;
    spawns.push({
      targetId,
      yawDeg: yaw,
      pitchDeg: pitch,
      rDeg: RADIUS_DEG,
    });
    ids.push(targetId);
  }
  return { spawns, ids, nextId: id };
}

export function createSixshotMode(options?: SixshotModeOptions): AimModeDefinition {
  let modeRng: SeededRng | null = null;
  let currentRoundIds = new Set<string>();
  let currentRoundSpawns: TargetSpawn[] = [];
  let roundHits = 0;
  let roundStartActiveMs = 0;
  let roundsCompleted = 0;
  let clearTimesMs: number[] = [];
  let nextId = 0;

  function spawnFullRound(rng: SeededRng, nowActiveMs: number): TargetSpawn[] {
    const { spawns, ids, nextId: nextNextId } = generateRound(rng, nextId);
    nextId = nextNextId;
    currentRoundIds = new Set(ids);
    currentRoundSpawns = [...spawns];
    roundHits = 0;
    roundStartActiveMs = nowActiveMs;
    return currentRoundSpawns;
  }

  const definition = {
    modeId: 'sixshot',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      roundsCompleted = 0;
      clearTimesMs = [];
      nextId = 0;
      return spawnFullRound(rng, nowActiveMs);
    },
    onHit(
      targetId: string,
      _rng: SeededRng,
      _config: SessionConfig,
      nowActiveMs: number
    ): ModeTargetDelta {
      if (!currentRoundIds.has(targetId)) {
        return { remove: [], add: [] };
      }
      roundHits += 1;
      currentRoundIds.delete(targetId);
      if (roundHits >= TARGETS_PER_ROUND) {
        roundsCompleted += 1;
        clearTimesMs.push(nowActiveMs - roundStartActiveMs);
        const rng = modeRng;
        if (!rng) {
          return { remove: [targetId], add: [] };
        }
        const fresh = spawnFullRound(rng, nowActiveMs);
        return { remove: [targetId], add: fresh };
      }
      return { remove: [targetId], add: [] };
    },
    onMiss(_config: SessionConfig, _nowActiveMs: number): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    onTimeout(
      _targetId: string,
      _rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      return { remove: [], add: [] };
    },
    isComplete(activeMs: number, _durationMs: number, _stats?: AimModeStats): boolean {
      return activeMs >= DEFAULT_DURATION_MS;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
    onTick(): { extraMetrics: Readonly<Record<string, unknown>> } | void {
      const meanClearTimeMs =
        clearTimesMs.length > 0 ? clearTimesMs.reduce((a, b) => a + b, 0) / clearTimesMs.length : 0;
      return {
        extraMetrics: {
          roundsCompleted,
          meanClearTimeMs,
          clearTimesMs: [...clearTimesMs],
        },
      };
    },
  } as AimModeDefinition;
  return definition;
}

export const SIXSHOT_MODE = createSixshotMode();
