import { type SeededRng, angularDistanceDeg, wrapYawDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type AimModeStats,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
} from '../types.js';

const RADIUS_DEG = 0.9;
const PAIR_SIZE = 2;
const MIN_SEPARATION_DEG = 25;
const YAW_MIN_DEG = -90;
const YAW_MAX_DEG = 90;
const PITCH_MIN_DEG = -45;
const PITCH_MAX_DEG = 45;
const MAX_PLACEMENT_ATTEMPTS = 2000;
const DEFAULT_DURATION_MS = 60000;

export interface TargetSwitchingModeOptions {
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
  return Math.min(Math.max(pitch, -PITCH_MAX_DEG), PITCH_MAX_DEG);
}

function spawnTarget(rng: SeededRng, nextId: number): { spawn: TargetSpawn; nextId: number } {
  const targetId = `t${nextId++}`;
  return {
    spawn: {
      targetId,
      yawDeg: wrapYawDeg(rng.range(YAW_MIN_DEG, YAW_MAX_DEG)),
      pitchDeg: clampPitch(rng.range(PITCH_MIN_DEG, PITCH_MAX_DEG)),
      rDeg: RADIUS_DEG,
    },
    nextId,
  };
}

export function createTargetSwitchingMode(options?: TargetSwitchingModeOptions): AimModeDefinition {
  let modeRng: SeededRng | null = null;
  let pairIds = new Set<string>();
  let hitsInPair = 0;
  let switchesCompleted = 0;
  let nextId = 0;

  function spawnPair(rng: SeededRng): TargetSpawn[] {
    const first = spawnTarget(rng, nextId);
    nextId = first.nextId;
    const placed = [{ yawDeg: first.spawn.yawDeg, pitchDeg: first.spawn.pitchDeg }];
    const spawns = [first.spawn];
    pairIds = new Set([first.spawn.targetId]);
    let attempts = 0;
    while (spawns.length < PAIR_SIZE && attempts < MAX_PLACEMENT_ATTEMPTS) {
      attempts += 1;
      const cand = spawnTarget(rng, nextId);
      nextId = cand.nextId;
      let ok = true;
      for (const p of placed) {
        if (
          separation({ yawDeg: cand.spawn.yawDeg, pitchDeg: cand.spawn.pitchDeg }, p) <
          MIN_SEPARATION_DEG
        ) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      placed.push({ yawDeg: cand.spawn.yawDeg, pitchDeg: cand.spawn.pitchDeg });
      spawns.push(cand.spawn);
      pairIds.add(cand.spawn.targetId);
    }
    hitsInPair = 0;
    return spawns;
  }

  function spawnReplacement(rng: SeededRng): TargetSpawn {
    const cand = spawnTarget(rng, nextId);
    nextId = cand.nextId;
    pairIds.add(cand.spawn.targetId);
    return cand.spawn;
  }

  const definition = {
    modeId: 'target-switching',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      switchesCompleted = 0;
      nextId = 0;
      pairIds = new Set();
      hitsInPair = 0;
      return spawnPair(rng);
    },
    onHit(
      targetId: string,
      _rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      if (!pairIds.has(targetId)) {
        return { remove: [], add: [] };
      }
      hitsInPair += 1;
      pairIds.delete(targetId);
      const rng = modeRng;
      if (!rng) {
        return { remove: [targetId], add: [] };
      }
      if (hitsInPair >= PAIR_SIZE) {
        switchesCompleted += 1;
        const fresh = spawnPair(rng);
        return { remove: [targetId], add: fresh };
      }
      return { remove: [targetId], add: [] };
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
      if (!pairIds.has(targetId)) {
        return { remove: [], add: [] };
      }
      pairIds.delete(targetId);
      const replacement = spawnReplacement(rng);
      return { remove: [targetId], add: [replacement] };
    },
    isComplete(activeMs: number, _durationMs: number, _stats?: AimModeStats): boolean {
      return activeMs >= DEFAULT_DURATION_MS;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
    onTick(ctx): { extraMetrics: Readonly<Record<string, unknown>> } | void {
      const { activeMs } = ctx;
      const seconds = Math.max(1, activeMs) / 1000;
      return {
        extraMetrics: {
          switchesCompleted,
          switchesPerSecond: switchesCompleted / seconds,
          activePairs: pairIds.size,
        },
      };
    },
  } as AimModeDefinition;
  return definition;
}

export const TARGET_SWITCHING_MODE = createTargetSwitchingMode();
