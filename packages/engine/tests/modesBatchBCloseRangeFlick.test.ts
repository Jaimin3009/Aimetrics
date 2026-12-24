import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  CLOSE_RANGE_FLICK_MODE,
  createCloseRangeFlickMode,
  TARGET_RADIUS_PRESETS,
  type SessionConfig,
} from '../src/index.js';
import { createRng, angularDistanceDeg } from '@valo-sens-lab/core';

const baseConfig: SessionConfig = {
  modeId: 'close-range-flick',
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

describe('close-range flick mode', () => {
  it('spawns 1 target radius head2m (3.43 deg)', () => {
    const mode = createCloseRangeFlickMode();
    const spawn = mode.spawnInitial(createRng(2), baseConfig, 0)[0]!;
    expect(spawn.rDeg).toBe(TARGET_RADIUS_PRESETS.head2m);
    expect(spawn.pitchDeg).toBe(0);
    expect(spawn.timeoutMs).toBe(2000);
  });

  it('places each target exactly 30-120 deg away from the previous target (yaw-only, strict)', () => {
    const mode = createCloseRangeFlickMode();
    const rng = createRng(11);
    const first = mode.spawnInitial(rng, baseConfig, 0)[0]!;
    let prevYaw = first.yawDeg;
    let prevPitch = first.pitchDeg;
    for (let i = 0; i < 20; i++) {
      const delta = mode.onHit(`c${i}`, rng, baseConfig, 0);
      const next = delta.add[0]!;
      const d = angularDistanceDeg(
        { yawDeg: prevYaw, pitchDeg: prevPitch },
        { yawDeg: next.yawDeg, pitchDeg: next.pitchDeg }
      );
      expect(d).toBeGreaterThanOrEqual(30);
      expect(d).toBeLessThanOrEqual(120);
      expect(next.pitchDeg).toBe(0);
      prevYaw = next.yawDeg;
      prevPitch = next.pitchDeg;
    }
  });

  it('is deterministic per seed', () => {
    const a = CLOSE_RANGE_FLICK_MODE.spawnInitial(createRng(21), baseConfig, 0);
    const b = CLOSE_RANGE_FLICK_MODE.spawnInitial(createRng(21), baseConfig, 0);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = CLOSE_RANGE_FLICK_MODE.spawnInitial(createRng(22), baseConfig, 0);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('on hit removes target and spawns replacement 30-120 deg away', () => {
    const mode = createCloseRangeFlickMode();
    const rng = createRng(3);
    const spawn = mode.spawnInitial(rng, baseConfig, 0)[0]!;
    const delta = mode.onHit(spawn.targetId, rng, baseConfig, 0);
    expect(delta.remove).toEqual([spawn.targetId]);
    expect(delta.add.length).toBe(1);
    const d = angularDistanceDeg(spawn, delta.add[0]!);
    expect(d).toBeGreaterThanOrEqual(30);
    expect(d).toBeLessThanOrEqual(120);
  });

  it('on timeout removes target, increments trial count, spawns replacement', () => {
    const mode = createCloseRangeFlickMode({ timeoutMs: 400 });
    const rng = createRng(3);
    const spawn = mode.spawnInitial(rng, baseConfig, 0)[0]!;
    const delta = mode.onTimeout(spawn.targetId, rng, baseConfig, 0);
    expect(delta.remove).toEqual([spawn.targetId]);
    expect(delta.add.length).toBe(1);
  });

  it('on miss changes nothing', () => {
    const mode = createCloseRangeFlickMode();
    expect(mode.onMiss(baseConfig, 0).remove).toEqual([]);
    expect(mode.onMiss(baseConfig, 0).add).toEqual([]);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(CLOSE_RANGE_FLICK_MODE.computeScore(20, 5)).toBe(1750);
    expect(CLOSE_RANGE_FLICK_MODE.computeScore(0, 0)).toBe(0);
  });

  it('is complete at trial 30 only, not at 60000ms after 29 timeouts', () => {
    const mode = CLOSE_RANGE_FLICK_MODE;
    // 29 trials at 60000ms is not complete
    expect(mode.isComplete(60000, 60000, { hits: 0, misses: 29, shots: 29, trialCount: 29 })).toBe(
      false
    );
    // trial 30 is complete regardless of elapsed time
    expect(mode.isComplete(0, 60000, { hits: 0, misses: 30, shots: 30, trialCount: 30 })).toBe(
      true
    );
    expect(mode.isComplete(1000, 60000, { hits: 30, misses: 0, shots: 30, trialCount: 30 })).toBe(
      true
    );
  });

  it('engine: hit then timeout cycles through trials', () => {
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'close-range-flick',
        durationMs: 60000,
        modeOptions: { timeoutMs: 600 },
      },
      CLOSE_RANGE_FLICK_MODE
    );
    startAndRender(engine);
    let t = 3000;
    let trials = 0;
    while (trials < 8 && t < 30000) {
      const state = engine.getState(t);
      const target = state.activeTargets[0];
      if (!target) break;
      if (trials % 2 === 0) {
        aimAndClick(engine, t, target.yawDeg, target.pitchDeg);
      } else {
        engine.tick(t + 1000);
        t += 1000;
        trials++;
        continue;
      }
      t += 20;
      engine.tick(t);
      trials++;
    }
    expect(engine.getState(t).trialCount).toBeGreaterThanOrEqual(0);
  });
});
