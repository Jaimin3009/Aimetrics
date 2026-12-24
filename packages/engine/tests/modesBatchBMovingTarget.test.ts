import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  MOVING_TARGET_MODE,
  createMovingTargetMode,
  TARGET_RADIUS_PRESETS,
  type SessionConfig,
} from '../src/index.js';
import { createRng } from '@valo-sens-lab/core';

const baseConfig: SessionConfig = {
  modeId: 'moving-target',
  seed: 1,
  sens: 1,
  countScale: 1,
  hfovDeg: 103,
  invertY: false,
  durationMs: 60000,
  refreshHz: 240,
  inputMode: 'unadjusted',
};

const DEG_PER_COUNT = 0.07;

function startAndRender(engine: ReturnType<typeof createSessionEngine>, tMs = 0): void {
  engine.start(tMs);
  engine.tick(tMs + 3000);
  engine.markRendered(tMs + 3000);
}

function aimAndClick(
  engine: ReturnType<typeof createSessionEngine>,
  tMs: number,
  yawDeg: number,
  pitchDeg: number
): void {
  const state = engine.getState(tMs);
  const dx = (yawDeg - state.yawDeg) / DEG_PER_COUNT;
  const dy = -(pitchDeg - state.pitchDeg) / DEG_PER_COUNT;
  engine.handleInput({ type: 'move', t: tMs + 1, dx, dy });
  engine.handleInput({ type: 'down', t: tMs + 2, button: 0 });
}

describe('moving target mode', () => {
  it('spawns 1 target radius M with velocity', () => {
    const mode = createMovingTargetMode({ speed: 'medium' });
    const spawn = mode.spawnInitial(createRng(1), baseConfig, 0)[0]!;
    expect(spawn.rDeg).toBe(TARGET_RADIUS_PRESETS.M);
    expect(spawn.vxDegPerSec).toBeDefined();
    expect(spawn.vyDegPerSec).toBeDefined();
    expect(Math.hypot(spawn.vxDegPerSec!, spawn.vyDegPerSec!)).toBeCloseTo(30, 1);
  });

  it('uses slow / medium / fast speeds', () => {
    for (const [speed, expected] of [
      ['slow', 15],
      ['medium', 30],
      ['fast', 55],
    ] as const) {
      const mode = createMovingTargetMode({ speed });
      const spawn = mode.spawnInitial(createRng(3), baseConfig, 0)[0]!;
      const mag = Math.hypot(spawn.vxDegPerSec!, spawn.vyDegPerSec!);
      expect(mag).toBeCloseTo(expected, 1);
    }
  });

  it('is deterministic per seed', () => {
    const a = MOVING_TARGET_MODE.spawnInitial(createRng(7), baseConfig, 0);
    const b = MOVING_TARGET_MODE.spawnInitial(createRng(7), baseConfig, 0);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = MOVING_TARGET_MODE.spawnInitial(createRng(8), baseConfig, 0);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('on hit removes and respawns with same target id (continuous target)', () => {
    const mode = createMovingTargetMode();
    const spawn = mode.spawnInitial(createRng(1), baseConfig, 0)[0]!;
    const delta = mode.onHit(spawn.targetId, createRng(1), baseConfig, 0);
    expect(delta.remove).toEqual([spawn.targetId]);
    expect(delta.add.length).toBe(1);
    expect(delta.add[0]!.targetId).toBe(spawn.targetId);
  });

  it('on timeout removes and respawns with same target id', () => {
    const mode = createMovingTargetMode({ timeoutMs: 500 });
    const spawn = mode.spawnInitial(createRng(1), baseConfig, 0)[0]!;
    const delta = mode.onTimeout(spawn.targetId, createRng(1), baseConfig, 0);
    expect(delta.remove).toEqual([spawn.targetId]);
    expect(delta.add.length).toBe(1);
    expect(delta.add[0]!.targetId).toBe(spawn.targetId);
  });

  it('on miss changes nothing', () => {
    const mode = createMovingTargetMode();
    expect(mode.onMiss(baseConfig, 0).remove).toEqual([]);
    expect(mode.onMiss(baseConfig, 0).add).toEqual([]);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(MOVING_TARGET_MODE.computeScore(5, 2)).toBe(400);
    expect(MOVING_TARGET_MODE.computeScore(0, 0)).toBe(0);
  });

  it('is complete at 40 trials (trial-count gated, no 60s cutoff)', () => {
    expect(
      MOVING_TARGET_MODE.isComplete(0, 60000, { hits: 0, misses: 0, shots: 0, trialCount: 40 })
    ).toBe(true);
    expect(
      MOVING_TARGET_MODE.isComplete(0, 60000, { hits: 0, misses: 0, shots: 0, trialCount: 39 })
    ).toBe(false);
    expect(
      MOVING_TARGET_MODE.isComplete(60000, 60000, { hits: 0, misses: 0, shots: 0, trialCount: 0 })
    ).toBe(false);
  });

  it('engine: hits increment trialCount and respawn the moving target', () => {
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'moving-target',
        durationMs: 60000,
        modeOptions: { speed: 'slow', timeoutMs: 800 },
      },
      createMovingTargetMode
    );
    startAndRender(engine);
    let t = 3000;
    for (let i = 0; i < 4; i++) {
      const state = engine.getState(t);
      const target = state.activeTargets.find(x => x.targetId === 'mt1');
      expect(target).toBeDefined();
      aimAndClick(engine, t, target!.yawDeg, target!.pitchDeg);
      engine.markRendered(t + 1);
      t += 30;
      engine.tick(t);
    }
    expect(engine.getState(t).hits).toBe(4);
    expect(engine.getState(t).trialCount).toBe(4);
  });

  it('engine: timeouts increment trialCount and respawn the moving target', () => {
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'moving-target',
        durationMs: 60000,
        modeOptions: { speed: 'slow', timeoutMs: 400 },
      },
      createMovingTargetMode
    );
    startAndRender(engine);
    let t = 3000;
    for (let i = 0; i < 3; i++) {
      const state = engine.getState(t);
      const target = state.activeTargets.find(x => x.targetId === 'mt1');
      expect(target).toBeDefined();
      engine.tick(t + 1000);
      t += 1000;
      engine.markRendered(t);
      engine.tick(t);
    }
    expect(engine.getState(t).trialCount).toBeGreaterThanOrEqual(3);
    expect(engine.getState(t).misses).toBeGreaterThanOrEqual(0);
  });

  it('engine: direction changes preserve the moving target timeout', () => {
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'moving-target',
        durationMs: 60000,
        modeOptions: { speed: 'fast', timeoutMs: 5000 },
      },
      createMovingTargetMode
    );
    startAndRender(engine);
    const t0 = 3000;
    engine.tick(t0 + 600);
    const state = engine.getState(t0 + 600);
    const target = state.activeTargets.find(x => x.targetId === 'mt1')!;
    expect(target.timeoutMs).toBe(5000);
    expect(target.visibleAtMs).not.toBeNull();
  });

  it('engine: completes after 40 trials without a premature 60s cutoff', () => {
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'moving-target',
        durationMs: 60000,
        modeOptions: { speed: 'slow', timeoutMs: 5000 },
      },
      createMovingTargetMode
    );
    startAndRender(engine);
    let t = 3000;
    let trials = 0;
    while (trials < 40 && t < 120000) {
      const state = engine.getState(t);
      const target = state.activeTargets.find(x => x.targetId === 'mt1');
      expect(target).toBeDefined();
      aimAndClick(engine, t, target!.yawDeg, target!.pitchDeg);
      trials++;
      t += 30;
      engine.tick(t);
    }
    expect(trials).toBe(40);
    expect(engine.getState(t).phase).toBe('finished');
    expect(engine.getState(t).hits).toBe(40);
  });
});
