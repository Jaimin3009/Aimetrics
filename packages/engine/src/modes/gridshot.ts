import { type SeededRng } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- required by the AimModeDefinition interface signature
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const RADIUS_DEG = TARGET_RADIUS_PRESETS.L;

export interface GridshotModeOptions {
  readonly timeoutMs?: number;
  readonly vxDegPerSec?: number;
  readonly vyDegPerSec?: number;
  readonly singleClickPerExposure?: boolean;
}

interface GridCell {
  readonly index: number;
  readonly yaw: number;
  readonly pitch: number;
}

const CELLS: readonly GridCell[] = [
  { index: 0, yaw: -12, pitch: -12 },
  { index: 1, yaw: 0, pitch: -12 },
  { index: 2, yaw: 12, pitch: -12 },
  { index: 3, yaw: -12, pitch: 0 },
  { index: 4, yaw: 0, pitch: 0 },
  { index: 5, yaw: 12, pitch: 0 },
  { index: 6, yaw: -12, pitch: 12 },
  { index: 7, yaw: 0, pitch: 12 },
  { index: 8, yaw: 12, pitch: 12 },
];

const cellIndexByKey = new Map<string, number>();
for (const cell of CELLS) {
  cellIndexByKey.set(`${cell.yaw},${cell.pitch}`, cell.index);
}

function cellIndex(yaw: number, pitch: number): number {
  return cellIndexByKey.get(`${yaw},${pitch}`)!;
}

export function createGridshotMode(options?: GridshotModeOptions): AimModeDefinition {
  let modeRng: SeededRng | null = null;
  const occupied = new Set<number>();
  const targetCell = new Map<string, number>();
  let nextId = 0;

  function spawnTarget(yaw: number, pitch: number): TargetSpawn {
    const targetId = `g${nextId++}`;
    targetCell.set(targetId, cellIndex(yaw, pitch));
    return {
      targetId,
      yawDeg: yaw,
      pitchDeg: pitch,
      rDeg: RADIUS_DEG,
      ...(options?.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
      ...(options?.vxDegPerSec !== undefined ? { vxDegPerSec: options.vxDegPerSec } : {}),
      ...(options?.vyDegPerSec !== undefined ? { vyDegPerSec: options.vyDegPerSec } : {}),
      ...(options?.singleClickPerExposure ? { singleClickPerExposure: true } : {}),
    };
  }

  return {
    modeId: 'gridshot',
    defaultDurationMs: 60000,
    ...(options !== undefined ? { modeOptions: options as Record<string, unknown> } : {}),
    spawnInitial(rng, _config, _nowActiveMs) {
      modeRng = rng;
      occupied.clear();
      targetCell.clear();
      nextId = 0;

      const picked = rng.shuffle([...CELLS]).slice(0, 3);
      return picked.map(cell => {
        occupied.add(cell.index);
        return spawnTarget(cell.yaw, cell.pitch);
      });
    },
    onHit(targetId, rng, _config, _nowActiveMs) {
      modeRng = rng;
      const cell = targetCell.get(targetId);
      if (cell !== undefined) {
        occupied.delete(cell);
        targetCell.delete(targetId);
      }

      const free = CELLS.filter(cell => !occupied.has(cell.index));
      const chosen = free[modeRng!.int(0, free.length - 1)]!;
      occupied.add(chosen.index);

      return {
        remove: cell !== undefined ? [targetId] : [],
        add: [spawnTarget(chosen.yaw, chosen.pitch)],
      };
    },
    onMiss() {
      return { remove: [], add: [] };
    },
    onTimeout() {
      return { remove: [], add: [] };
    },
    isComplete(activeMs, durationMs) {
      return activeMs >= durationMs;
    },
    computeScore(hits, misses) {
      return Math.max(0, 100 * hits - 50 * misses);
    },
  };
}

export const GRIDSHOT_MODE = createGridshotMode();
