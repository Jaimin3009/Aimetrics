import { type SeededRng, wrapYawDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type AimModeStats,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

export type ValorantDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

const DEFAULT_DIFFICULTY: ValorantDifficulty = 'medium';
const DEFAULT_DURATION_MS = 300000;

const DIFFICULTY_PRESETS: Record<
  ValorantDifficulty,
  { exposureMs: number; simultaneous: number; strafing: boolean }
> = {
  easy: { exposureMs: 1500, simultaneous: 1, strafing: false },
  medium: { exposureMs: 1000, simultaneous: 1, strafing: false },
  hard: { exposureMs: 700, simultaneous: 2, strafing: true },
  expert: { exposureMs: 450, simultaneous: 3, strafing: true },
};

const EDGE_YAW_DEG = 32;

const BODY_RADIUS_MULTIPLIER = 2.2;
const STRAFE_VX_DEG_PER_SEC = 3;

export interface ValorantPracticeModeOptions {
  readonly difficulty?: ValorantDifficulty;
  readonly exposureMs?: number;
  readonly simultaneous?: number;
  readonly strafing?: boolean;
}

const DIFFICULTY_RANGE_WEIGHTS: Record<ValorantDifficulty, { close: number; long: number }> = {
  easy: { close: 0.7, long: 0.85 },
  medium: { close: 0.4, long: 0.75 },
  hard: { close: 0.2, long: 0.6 },
  expert: { close: 0.1, long: 0.4 },
};

function pickRange(rng: SeededRng, difficulty: ValorantDifficulty): string {
  const weights = DIFFICULTY_RANGE_WEIGHTS[difficulty];
  const roll = rng.next();
  if (roll < weights.close) return '5m';
  if (roll < weights.long) return '15m';
  return '30m';
}

function headRadiusFor(range: string): number {
  return TARGET_RADIUS_PRESETS[`head${range}` as keyof typeof TARGET_RADIUS_PRESETS];
}

export function createValorantPracticeMode(
  options?: ValorantPracticeModeOptions
): AimModeDefinition {
  const difficulty = (options?.difficulty ?? DEFAULT_DIFFICULTY) as ValorantDifficulty;
  const preset = DIFFICULTY_PRESETS[difficulty];
  const exposureMs = options?.exposureMs ?? preset.exposureMs;
  const simultaneous = options?.simultaneous ?? preset.simultaneous;
  const strafing = options?.strafing ?? preset.strafing;
  let modeRng: SeededRng | null = null;
  let enemies = new Map<string, { headId: string; bodyId: string; lane: number }>();
  let headshots = 0;
  let bodyHits = 0;
  let enemiesEliminated = 0;
  let nextId = 0;

  function spawnEnemy(rng: SeededRng): TargetSpawn[] {
    const groupId = `vp-${nextId++}`;
    const range = pickRange(rng, difficulty);
    const headR = headRadiusFor(range);
    // Keep simultaneous silhouettes in separate lanes within the initial field of view.
    const occupied = new Set([...enemies.values()].map(enemy => enemy.lane));
    const lanes = [-1, 1, -0.42, 0.42].filter(lane => !occupied.has(lane));
    const lane = lanes[Math.floor(rng.next() * lanes.length)] ?? 1;
    const side = Math.sign(lane);
    const headYaw = wrapYawDeg(lane * EDGE_YAW_DEG);
    const headPitch = rng.range(-5, 5);
    const vx = strafing ? -side * STRAFE_VX_DEG_PER_SEC : 0;
    const headSpawn: TargetSpawn = {
      targetId: `${groupId}-head`,
      yawDeg: headYaw,
      pitchDeg: headPitch,
      rDeg: headR,
      timeoutMs: exposureMs,
      variant: 'head',
      colorHint: 'head',
      shape: 'humanoid',
      groupId,
      ...(vx !== 0 ? { vxDegPerSec: vx } : {}),
    };
    const bodySpawn: TargetSpawn = {
      targetId: `${groupId}-body`,
      yawDeg: headYaw,
      pitchDeg: headPitch - headR * (1 + BODY_RADIUS_MULTIPLIER),
      rDeg: headR * BODY_RADIUS_MULTIPLIER,
      variant: 'body',
      coverYawDeg: headYaw + side * headR * (BODY_RADIUS_MULTIPLIER + 0.3),
      colorHint: 'body',
      shape: 'humanoid',
      groupId,
      ...(vx !== 0 ? { vxDegPerSec: vx } : {}),
    };
    enemies.set(groupId, { headId: headSpawn.targetId, bodyId: bodySpawn.targetId, lane });
    return [headSpawn, bodySpawn];
  }

  function eliminateEnemy(
    targetId: string
  ): { headId: string; bodyId: string; lane: number } | null {
    for (const [groupId, enemy] of enemies) {
      if (enemy.headId === targetId || enemy.bodyId === targetId) {
        enemies.delete(groupId);
        return enemy;
      }
    }
    return null;
  }

  function metrics(): Readonly<Record<string, unknown>> {
    const hits = headshots + bodyHits;
    return {
      headshots,
      bodyHits,
      headshotRate: hits > 0 ? headshots / hits : 0,
      enemiesEliminated,
      activeEnemies: enemies.size,
      difficulty,
      exposureMs,
      simultaneous,
      strafing,
    };
  }

  const definition = {
    modeId: 'valorant-practice',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      enemies = new Map();
      headshots = 0;
      bodyHits = 0;
      enemiesEliminated = 0;
      nextId = 0;
      const spawns: TargetSpawn[] = [];
      for (let i = 0; i < simultaneous; i += 1) {
        spawns.push(...spawnEnemy(rng));
      }
      return spawns;
    },
    onHit(
      targetId: string,
      _rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      const enemy = eliminateEnemy(targetId);
      if (!enemy) {
        return { remove: [], add: [] };
      }
      enemiesEliminated += 1;
      if (targetId === enemy.headId) {
        headshots += 1;
      } else {
        bodyHits += 1;
      }
      const rng = modeRng;
      if (!rng) {
        return { remove: [enemy.headId, enemy.bodyId], add: [] };
      }
      const fresh = spawnEnemy(rng);
      return { remove: [enemy.headId, enemy.bodyId], add: fresh };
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
      const enemy = eliminateEnemy(targetId);
      if (!enemy) {
        return { remove: [], add: [] };
      }
      // Timeout never counts as elimination; just refresh the exposure.
      const fresh = spawnEnemy(rng);
      return { remove: [enemy.headId, enemy.bodyId], add: fresh };
    },
    isComplete(activeMs: number, _durationMs: number, _stats?: AimModeStats): boolean {
      return activeMs >= DEFAULT_DURATION_MS;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
    onTick(ctx): {
      addTargets?: readonly TargetSpawn[];
      extraMetrics: Readonly<Record<string, unknown>>;
    } | void {
      const { rng } = ctx;
      while (enemies.size < simultaneous) {
        const fresh = spawnEnemy(rng);
        // onTick cannot add targets directly here without applyTargetDelta; return them as addTargets
        return {
          addTargets: fresh,
          extraMetrics: metrics(),
        };
      }
      return { extraMetrics: metrics() };
    },
  } as AimModeDefinition;
  return definition;
}

export const VALORANT_PRACTICE_MODE = createValorantPracticeMode();
