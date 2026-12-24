import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  TARGET_SWITCHING_MODE,
  createTargetSwitchingMode,
  type SessionConfig,
} from '../src/index.js';
import { createRng, angularDistanceDeg } from '@valo-sens-lab/core';

const baseConfig: SessionConfig = {
  modeId: 'target-switching',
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

describe('target switching mode', () => {
  it('spawns 2 targets radius M with min separation 25 deg', () => {
    const mode = createTargetSwitchingMode();
    const spawns = mode.spawnInitial(createRng(4), baseConfig, 0);
    expect(spawns.length).toBe(2);
    for (const s of spawns) {
      expect(s.rDeg).toBe(0.9);
      expect(Math.abs(s.yawDeg)).toBeLessThanOrEqual(90);
      expect(Math.abs(s.pitchDeg)).toBeLessThanOrEqual(45);
    }
    const d = angularDistanceDeg(spawns[0]!, spawns[1]!);
    expect(d).toBeGreaterThanOrEqual(25);
  });

  it('is deterministic per seed', () => {
    const a = TARGET_SWITCHING_MODE.spawnInitial(createRng(31), baseConfig, 0);
    const b = TARGET_SWITCHING_MODE.spawnInitial(createRng(31), baseConfig, 0);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = TARGET_SWITCHING_MODE.spawnInitial(createRng(32), baseConfig, 0);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('on hit: first hit removes one target; second hit clears pair and spawns new pair', () => {
    const mode = createTargetSwitchingMode();
    const rng = createRng(6);
    const spawns = mode.spawnInitial(rng, baseConfig, 0);
    const ids = spawns.map(s => s.targetId);

    const delta1 = mode.onHit(ids[0], rng, baseConfig, 0);
    expect(delta1.remove).toEqual([ids[0]]);
    expect(delta1.add.length).toBe(0);

    const delta2 = mode.onHit(ids[1], rng, baseConfig, 0);
    expect(delta2.remove).toEqual([ids[1]]);
    expect(delta2.add.length).toBe(2);
    for (const s of delta2.add) {
      expect(s.rDeg).toBe(0.9);
    }
  });

  it('on timeout replaces timed-out target with a new one at least 25 deg from the survivor', () => {
    const mode = createTargetSwitchingMode();
    const rng = createRng(8);
    const spawns = mode.spawnInitial(rng, baseConfig, 0);
    const [first, second] = spawns;

    mode.onHit(first.targetId, rng, baseConfig, 0);

    const delta = mode.onTimeout(second.targetId, rng, baseConfig, 0);
    expect(delta.remove).toEqual([second.targetId]);
    expect(delta.add.length).toBe(1);
    const replacement = delta.add[0]!;
    expect(replacement.rDeg).toBe(0.9);
    const d = angularDistanceDeg(first, replacement);
    expect(d).toBeGreaterThanOrEqual(25);
  });

  it('on miss changes nothing', () => {
    const mode = createTargetSwitchingMode();
    expect(mode.onMiss(baseConfig, 0).remove).toEqual([]);
    expect(mode.onMiss(baseConfig, 0).add).toEqual([]);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(TARGET_SWITCHING_MODE.computeScore(10, 3)).toBe(850);
    expect(TARGET_SWITCHING_MODE.computeScore(0, 0)).toBe(0);
  });

  it('is time-based complete at 60s', () => {
    expect(TARGET_SWITCHING_MODE.isComplete(60000, 60000)).toBe(true);
    expect(TARGET_SWITCHING_MODE.isComplete(59999, 60000)).toBe(false);
  });

  it('engine: pair clear increments switchesCompleted and spawns new pair', () => {
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'target-switching', durationMs: 60000 },
      TARGET_SWITCHING_MODE
    );
    startAndRender(engine);
    let t = 3000;
    for (let pair = 0; pair < 2; pair++) {
      for (let i = 0; i < 2; i++) {
        const state = engine.getState(t);
        const target = state.activeTargets[0];
        expect(target).toBeDefined();
        aimAndClick(engine, t, target.yawDeg, target.pitchDeg);
        t += 20;
        engine.tick(t);
      }
      expect(engine.getState(t).extraMetrics.switchesCompleted).toBe(pair + 1);
      expect(engine.getState(t).activeTargets.length).toBe(2);
    }
    expect(engine.getState(t).hits).toBe(4);
  });
});
