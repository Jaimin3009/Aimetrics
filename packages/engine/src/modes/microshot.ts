import { type SeededRng, angularDistanceDeg, clampPitchDeg, wrapYawDeg } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  type ModeTargetDelta,
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const DEFAULT_RADIUS: 'XS' | 'S' = 'S';
const CLUSTER_RADIUS_DEG = 6;
const MIN_SEP_FACTOR = 2.2;
const TARGET_COUNT = 3;
const PLACEMENT_ATTEMPTS = 80;
const DEFAULT_DURATION_MS = 60000;

export interface MicroshotModeOptions {
  readonly radius?: 'XS' | 'S';
}

function pickRadius(options: MicroshotModeOptions | undefined): number {
  return (options?.radius ?? DEFAULT_RADIUS) === 'XS'
    ? TARGET_RADIUS_PRESETS.XS
    : TARGET_RADIUS_PRESETS.S;
}

interface ClusterPoint {
  readonly yawDeg: number;
  readonly pitchDeg: number;
}

function placeCluster(
  rng: SeededRng,
  centerYaw: number,
  centerPitch: number,
  rDeg: number
): ClusterPoint[] {
  const points: ClusterPoint[] = [];
  const minSep = rDeg * MIN_SEP_FACTOR;
  for (let i = 0; i < TARGET_COUNT; i++) {
    let placed: ClusterPoint | null = null;
    for (let attempt = 0; attempt < PLACEMENT_ATTEMPTS && placed === null; attempt++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = CLUSTER_RADIUS_DEG * Math.sqrt(rng.range(0, 1));
      const yawDeg = wrapYawDeg(centerYaw + radius * Math.cos(angle));
      const pitchDeg = clampPitchDeg(centerPitch + radius * Math.sin(angle));
      const candidate: ClusterPoint = { yawDeg, pitchDeg };
      const ok = points.every(p => angularDistanceDeg(candidate, p) >= minSep);
      if (ok) placed = candidate;
    }
    points.push(placed ?? { yawDeg: centerYaw, pitchDeg: centerPitch });
  }
  return points;
}

export function createMicroshotMode(options?: MicroshotModeOptions): AimModeDefinition {
  const rDeg = pickRadius(options);
  let modeRng: SeededRng | null = null;
  let centerYaw = 0;
  let centerPitch = 0;
  let nextId = 0;

  function spawnInCluster(rng: SeededRng): TargetSpawn[] {
    const points = placeCluster(rng, centerYaw, centerPitch, rDeg);
    return points.map(p => {
      const targetId = `m${nextId++}`;
      return {
        targetId,
        yawDeg: p.yawDeg,
        pitchDeg: p.pitchDeg,
        rDeg,
      };
    });
  }

  const definition = {
    modeId: 'microshot',
    defaultDurationMs: DEFAULT_DURATION_MS,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): readonly TargetSpawn[] {
      modeRng = rng;
      nextId = 0;
      centerYaw = rng.range(-20, 20);
      centerPitch = rng.range(-12, 12);
      return spawnInCluster(rng);
    },
    onHit(
      targetId: string,
      rng: SeededRng,
      _config: SessionConfig,
      _nowActiveMs: number
    ): ModeTargetDelta {
      modeRng = rng;
      return {
        remove: [targetId],
        add: spawnInCluster(rng).slice(0, 1),
      };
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
      return {
        remove: [targetId],
        add: spawnInCluster(modeRng!).slice(0, 1),
      };
    },
    isComplete(activeMs: number, durationMs: number): boolean {
      return activeMs >= durationMs;
    },
    computeScore(hits: number, misses: number): number {
      return Math.max(0, 100 * hits - 50 * misses);
    },
  } as AimModeDefinition;
  return definition;
}

export const MICROSHOT_MODE = createMicroshotMode();
