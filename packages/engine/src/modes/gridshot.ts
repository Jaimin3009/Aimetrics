import { type SeededRng } from '@valo-sens-lab/core';
import {
  type AimModeDefinition,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- required by the AimModeDefinition interface signature
  type SessionConfig,
  type TargetSpawn,
  TARGET_RADIUS_PRESETS,
} from '../types.js';

const RADIUS_DEG = TARGET_RADIUS_PRESETS.L;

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

interface GridshotModeState {
  rng: SeededRng | null;
  occupied: Set<number>;
  targetCell: Map<string, number>;
  nextId: number;
}

const state: GridshotModeState = {
  rng: null,
  occupied: new Set(),
  targetCell: new Map(),
  nextId: 0,
};

function spawnTarget(yaw: number, pitch: number): TargetSpawn {
  const targetId = `g${state.nextId++}`;
  state.targetCell.set(targetId, cellIndex(yaw, pitch));
  return { targetId, yawDeg: yaw, pitchDeg: pitch, rDeg: RADIUS_DEG };
}

export const GRIDSHOT_MODE: AimModeDefinition = {
  modeId: 'gridshot',
  defaultDurationMs: 60000,
  spawnInitial(rng, _config, _nowActiveMs) {
    state.rng = rng;
    state.occupied = new Set();
    state.targetCell = new Map();
    state.nextId = 0;

    const picked = state.rng!.shuffle([...CELLS]).slice(0, 3);
    return picked.map(cell => {
      state.occupied.add(cell.index);
      return spawnTarget(cell.yaw, cell.pitch);
    });
  },
  onHit(targetId, rng, _config, _nowActiveMs) {
    state.rng = rng;
    const cell = state.targetCell.get(targetId);
    if (cell !== undefined) {
      state.occupied.delete(cell);
      state.targetCell.delete(targetId);
    }

    const free = CELLS.filter(cell => !state.occupied.has(cell.index));
    const chosen = free[state.rng!.int(0, free.length - 1)]!;
    state.occupied.add(chosen.index);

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
