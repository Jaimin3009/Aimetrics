import { type SeededRng } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
} from '../types.js';

const WAIT_MIN_MS = 800;
const WAIT_MAX_MS = 3000;
const DECOY_TIMEOUT_MS = 1500;
const PRIMARY_TIMEOUT_MS = 2000;
const RADIUS_DEG = 3;
const MAX_OFFSET_DEG = 3;
const DECOY_SHARE = 0.25;
const TRIAL_LIMIT = 30;
const ANTICIPATION_RT_MS = 100;

export interface ReflexModeOptions {
  readonly waitMinMs?: number;
  readonly waitMaxMs?: number;
  readonly decoyTimeoutMs?: number;
  readonly primaryTimeoutMs?: number;
}

function offsetWithin(rng: SeededRng, maxDeg: number): { yaw: number; pitch: number } {
  const angle = rng.range(0, Math.PI * 2);
  const distance = rng.range(0, maxDeg);
  return { yaw: Math.cos(angle) * distance, pitch: Math.sin(angle) * distance };
}

export function createReflexMode(options?: ReflexModeOptions): AimModeDefinition {
  const waitMin = options?.waitMinMs ?? WAIT_MIN_MS;
  const waitMax = options?.waitMaxMs ?? WAIT_MAX_MS;
  const decoyTimeout = options?.decoyTimeoutMs ?? DECOY_TIMEOUT_MS;
  const primaryTimeout = options?.primaryTimeoutMs ?? PRIMARY_TIMEOUT_MS;
  let modeRng: SeededRng | null = null;
  let trialIndex = 0;
  let phase: 'waiting' | 'exposed' = 'waiting';
  let waitDeadline = 0;
  const spawnedAt = new Map<string, number>();
  const validRts: number[] = [];
  let falseStarts = 0;
  let decoyClicks = 0;
  let nextId = 0;

  function spawnTarget(rng: SeededRng, activeMs: number): TargetSpawn {
    const isDecoy = rng.next() < DECOY_SHARE;
    const variant = isDecoy ? 'decoy' : 'standard';
    const { yaw: offYaw, pitch: offPitch } = offsetWithin(rng, MAX_OFFSET_DEG);
    const targetId = `r${nextId++}`;
    spawnedAt.set(targetId, activeMs);
    return {
      targetId,
      yawDeg: offYaw,
      pitchDeg: offPitch,
      rDeg: RADIUS_DEG,
      timeoutMs: isDecoy ? decoyTimeout : primaryTimeout,
      variant,
      colorHint: isDecoy ? 'decoy' : 'primary',
      shape: isDecoy ? 'diamond' : 'circle',
    };
  }

  function nextWait(rng: SeededRng, activeMs: number): void {
    phase = 'waiting';
    waitDeadline = activeMs + rng.range(waitMin, waitMax);
  }

  function reflexMetrics(): Readonly<Record<string, unknown>> {
    const valid = validRts;
    const mean = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
    return {
      falseStarts,
      decoyClicks,
      validReactionTimesMs: [...valid],
      meanValidRTMs: mean,
      bestRTMs: valid.length ? Math.min(...valid) : null,
      worstRTMs: valid.length ? Math.max(...valid) : null,
      trialsCompleted: trialIndex,
    };
  }

  return {
    modeId: 'reflex',
    defaultDurationMs: 60000,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(rng: SeededRng, _config: SessionConfig, nowActiveMs: number) {
      modeRng = rng;
      trialIndex = 0;
      phase = 'waiting';
      waitDeadline = nowActiveMs + rng.range(waitMin, waitMax);
      spawnedAt.clear();
      validRts.length = 0;
      falseStarts = 0;
      decoyClicks = 0;
      nextId = 0;
      return [];
    },
    onTick(ctx) {
      const { activeMs, rng } = ctx;
      if (phase === 'waiting' && activeMs >= waitDeadline) {
        phase = 'exposed';
        return { addTargets: [spawnTarget(rng, activeMs)], extraMetrics: reflexMetrics() };
      }
      return { extraMetrics: reflexMetrics() };
    },
    onHit(
      targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      trialIndex++;
      const spawnTime = spawnedAt.get(targetId);
      const rt = spawnTime !== undefined ? nowActiveMs - spawnTime : null;
      if (rt !== null && rt >= ANTICIPATION_RT_MS) {
        validRts.push(rt);
      }
      spawnedAt.delete(targetId);
      nextWait(rng, nowActiveMs);
      return { remove: [targetId], add: [] };
    },
    onMiss(_config: SessionConfig, nowActiveMs: number): ModeTargetDelta {
      trialIndex++;
      falseStarts++;
      nextWait(modeRng!, nowActiveMs);
      return { remove: [], add: [] };
    },
    onDecoyClick(targetId: string, _config: SessionConfig, nowActiveMs: number): ModeTargetDelta {
      trialIndex++;
      decoyClicks++;
      spawnedAt.delete(targetId);
      nextWait(modeRng!, nowActiveMs);
      return { remove: [targetId], add: [] };
    },
    onTimeout(
      targetId: string,
      _rng: SeededRng,
      _config: SessionConfig,
      nowActiveMs: number
    ): ModeTargetDelta {
      trialIndex++;
      spawnedAt.delete(targetId);
      nextWait(modeRng!, nowActiveMs);
      return { remove: [targetId], add: [] };
    },
    isComplete(_activeMs: number, _durationMs: number): boolean {
      return trialIndex >= TRIAL_LIMIT;
    },
    computeScore(hits: number, misses: number): number {
      const shots = hits + misses;
      return shots ? Math.round((1000 * hits) / shots) : 0;
    },
  };
}

export const REFLEX_MODE = createReflexMode();
