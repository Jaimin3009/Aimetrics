import { describe, it, expect } from 'vitest';
import { GRIDSHOT_MODE, TARGET_RADIUS_PRESETS, type SessionConfig } from '../src/index.js';
import { createRng } from '@valo-sens-lab/core';

const config: SessionConfig = {
  modeId: 'gridshot',
  seed: 1,
  sens: 1,
  countScale: 1,
  hfovDeg: 103,
  invertY: false,
  durationMs: 60000,
  refreshHz: 240,
  inputMode: 'unadjusted',
};

const VALID_CELLS = new Set([
  '-12,-12',
  '0,-12',
  '12,-12',
  '-12,0',
  '0,0',
  '12,0',
  '-12,12',
  '0,12',
  '12,12',
]);

function keyOf(yaw: number, pitch: number): string {
  return `${yaw},${pitch}`;
}

describe('Gridshot mode scoring', () => {
  it('computes max(0, 100*hits - 50*misses)', () => {
    expect(GRIDSHOT_MODE.computeScore(4, 1)).toBe(350);
    expect(GRIDSHOT_MODE.computeScore(0, 3)).toBe(0);
    expect(GRIDSHOT_MODE.computeScore(0, 0)).toBe(0);
    expect(GRIDSHOT_MODE.computeScore(2, 2)).toBe(100);
    expect(GRIDSHOT_MODE.computeScore(10, 0)).toBe(1000);
    expect(GRIDSHOT_MODE.computeScore(0, 100)).toBe(0);
  });
});

describe('Gridshot mode spawning', () => {
  it('spawns 3 targets in distinct valid cells with radius L', () => {
    const rng = createRng(7);
    const spawns = GRIDSHOT_MODE.spawnInitial(rng, config, 0);
    expect(spawns.length).toBe(3);
    const cells = new Set(spawns.map(s => keyOf(s.yawDeg, s.pitchDeg)));
    expect(cells.size).toBe(3);
    for (const cell of cells) {
      expect(VALID_CELLS.has(cell)).toBe(true);
    }
    for (const s of spawns) {
      expect(s.rDeg).toBe(TARGET_RADIUS_PRESETS.L);
      expect(typeof s.targetId).toBe('string');
    }
  });

  it('deterministic: same seed yields same initial spawn order', () => {
    const a = GRIDSHOT_MODE.spawnInitial(createRng(11), config, 0);
    const b = GRIDSHOT_MODE.spawnInitial(createRng(11), config, 0);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));

    const c = GRIDSHOT_MODE.spawnInitial(createRng(22), config, 0);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('on hit removes target and spawns 1 in a free cell, keeping 3 active', () => {
    const rng = createRng(3);
    const spawns = GRIDSHOT_MODE.spawnInitial(rng, config, 0);
    const hitId = spawns[0].targetId;
    const remainingCells = spawns.slice(1).map(s => keyOf(s.yawDeg, s.pitchDeg));

    const delta = GRIDSHOT_MODE.onHit(hitId, createRng(3), config, 0);
    expect(delta.remove).toEqual([hitId]);
    expect(delta.add.length).toBe(1);

    const newCell = keyOf(delta.add[0]!.yawDeg, delta.add[0]!.pitchDeg);
    expect(VALID_CELLS.has(newCell)).toBe(true);
    expect(remainingCells).not.toContain(newCell);

    // a second hit keeps 3 active and spawns in another free cell
    const spawns2 = [...spawns.slice(1), delta.add[0]!];
    const hitId2 = spawns2[0].targetId;
    const remainingCells2 = spawns2.slice(1).map(s => keyOf(s.yawDeg, s.pitchDeg));
    const delta2 = GRIDSHOT_MODE.onHit(hitId2, createRng(3), config, 0);
    expect(delta2.remove).toEqual([hitId2]);
    expect(delta2.add.length).toBe(1);
    const newCell2 = keyOf(delta2.add[0]!.yawDeg, delta2.add[0]!.pitchDeg);
    expect(remainingCells2).not.toContain(newCell2);
  });

  it('on miss and on timeout change nothing', () => {
    const rng = createRng(5);
    const spawns = GRIDSHOT_MODE.spawnInitial(rng, config, 0);

    const missDelta = GRIDSHOT_MODE.onMiss(config, 0);
    expect(missDelta.remove).toEqual([]);
    expect(missDelta.add).toEqual([]);

    const timeoutDelta = GRIDSHOT_MODE.onTimeout(spawns[0].targetId, config, 0);
    expect(timeoutDelta.remove).toEqual([]);
    expect(timeoutDelta.add).toEqual([]);
  });

  it('onHit with an unknown target id removes nothing but still spawns', () => {
    GRIDSHOT_MODE.spawnInitial(createRng(3), config, 0);
    const delta = GRIDSHOT_MODE.onHit('does-not-exist', createRng(3), config, 0);
    expect(delta.remove).toEqual([]);
    expect(delta.add.length).toBe(1);
  });
});

describe('Gridshot mode completion', () => {
  it('isComplete when activeMs reaches durationMs', () => {
    expect(GRIDSHOT_MODE.isComplete(60000, 60000)).toBe(true);
    expect(GRIDSHOT_MODE.isComplete(90000, 60000)).toBe(true);
    expect(GRIDSHOT_MODE.isComplete(59999, 60000)).toBe(false);
    expect(GRIDSHOT_MODE.isComplete(30000, 60000)).toBe(false);
    expect(GRIDSHOT_MODE.isComplete(0, 60000)).toBe(false);
  });
});
