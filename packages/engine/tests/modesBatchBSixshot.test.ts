import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  SIXSHOT_MODE,
  createSixshotMode,
  TARGET_RADIUS_PRESETS,
  type SessionConfig,
} from '../src/index.js';
import { createRng, angularDistanceDeg } from '@valo-sens-lab/core';

const baseConfig: SessionConfig = {
  modeId: 'sixshot',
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

describe('sixshot mode', () => {
  it('spawns 6 targets radius S with min separation 4 deg within 30 deg field', () => {
    const spawns = SIXSHOT_MODE.spawnInitial(createRng(1), baseConfig, 0);
    expect(spawns.length).toBe(6);
    for (const s of spawns) {
      expect(s.rDeg).toBe(TARGET_RADIUS_PRESETS.S);
      expect(Math.abs(s.yawDeg)).toBeLessThanOrEqual(15);
      expect(Math.abs(s.pitchDeg)).toBeLessThanOrEqual(12);
    }
    for (let i = 0; i < spawns.length; i++) {
      for (let j = i + 1; j < spawns.length; j++) {
        const d = angularDistanceDeg(spawns[i], spawns[j]);
        expect(d).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('is deterministic per seed', () => {
    const a = SIXSHOT_MODE.spawnInitial(createRng(41), baseConfig, 0);
    const b = SIXSHOT_MODE.spawnInitial(createRng(41), baseConfig, 0);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = SIXSHOT_MODE.spawnInitial(createRng(42), baseConfig, 0);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('on hit removes one target; on round clear spawns new round and increments rounds', () => {
    const mode = createSixshotMode();
    const rng = createRng(5);
    const spawns = mode.spawnInitial(rng, baseConfig, 0);
    expect(spawns.length).toBe(6);

    let remaining = [...spawns];
    for (let i = 0; i < 5; i++) {
      const delta = mode.onHit(remaining[0]!.targetId, createRng(5 + i), baseConfig, 0);
      expect(delta.remove).toEqual([remaining[0]!.targetId]);
      expect(delta.add.length).toBe(0);
      remaining = remaining.slice(1);
    }

    const delta = mode.onHit(remaining[0]!.targetId, createRng(10), baseConfig, 0);
    expect(delta.remove).toEqual([remaining[0]!.targetId]);
    expect(delta.add.length).toBe(6);
    for (const s of delta.add) {
      expect(s.rDeg).toBe(TARGET_RADIUS_PRESETS.S);
    }
  });

  it('on miss and on timeout change nothing', () => {
    const mode = createSixshotMode();
    expect(mode.onMiss(baseConfig, 0).remove).toEqual([]);
    expect(mode.onMiss(baseConfig, 0).add).toEqual([]);
    expect(mode.onTimeout('s0', createRng(1), baseConfig, 0).remove).toEqual([]);
    expect(mode.onTimeout('s0', createRng(1), baseConfig, 0).add).toEqual([]);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(SIXSHOT_MODE.computeScore(6, 0)).toBe(600);
    expect(SIXSHOT_MODE.computeScore(0, 3)).toBe(0);
    expect(SIXSHOT_MODE.computeScore(0, 0)).toBe(0);
  });

  it('is time-based complete at 60s', () => {
    expect(SIXSHOT_MODE.isComplete(60000, 60000)).toBe(true);
    expect(SIXSHOT_MODE.isComplete(59999, 60000)).toBe(false);
  });

  it('engine: round clear spawns new round and tracks roundsCompleted', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'sixshot' }, SIXSHOT_MODE);
    startAndRender(engine);
    let t = 3000;
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 6; i++) {
        const state = engine.getState(t);
        const target = state.activeTargets.find(x => x.rDeg === TARGET_RADIUS_PRESETS.S);
        expect(target).toBeDefined();
        aimAndClick(engine, t, target!.yawDeg, target!.pitchDeg);
        t += 10;
        engine.tick(t);
      }
      expect(engine.getState(t).extraMetrics.roundsCompleted).toBe(r + 1);
    }
    expect(engine.getState(t).hits).toBe(12);
    expect(engine.getState(t).phase).toBe('running');
  });

  it('engine: timeout does not count as a miss and does not respawn', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'sixshot' }, SIXSHOT_MODE);
    startAndRender(engine);
    const t0 = 3000;
    engine.tick(t0 + 10000);
    const state = engine.getState(t0 + 10000);
    expect(state.misses).toBe(0);
    expect(state.activeTargets.length).toBe(6);
  });
});
