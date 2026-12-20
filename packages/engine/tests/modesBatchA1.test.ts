import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  MICROSHOT_MODE,
  FLICK_MODE,
  PRECISION_MODE,
  HEADSHOT_MODE,
  TARGET_RADIUS_PRESETS,
  type SessionConfig,
} from '../src/index.js';
import { createMicroshotMode } from '../src/modes/microshot.js';
import { createFlickMode } from '../src/modes/flick.js';
import { createPrecisionMode } from '../src/modes/precision.js';
import { createHeadshotMode } from '../src/modes/headshot.js';
import { createRng, angularDistanceDeg } from '@valo-sens-lab/core';

const baseConfig: SessionConfig = {
  modeId: 'flick',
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
  engine.handleMove({ type: 'move', t: tMs + 1, dx, dy });
  engine.handleDown({ type: 'down', t: tMs + 2, button: 0 });
}

describe('microshot mode', () => {
  it('spawns 3 targets with default S radius inside a 6 deg cluster with separation', () => {
    const rng = createRng(11);
    const spawns = MICROSHOT_MODE.spawnInitial(rng, baseConfig, 0);
    expect(spawns.length).toBe(3);
    for (const s of spawns) {
      expect(s.rDeg).toBe(TARGET_RADIUS_PRESETS.S);
    }
    let maxDist = 0;
    let minDist = Infinity;
    for (let i = 0; i < spawns.length; i++) {
      for (let j = i + 1; j < spawns.length; j++) {
        const d = angularDistanceDeg(spawns[i], spawns[j]);
        maxDist = Math.max(maxDist, d);
        minDist = Math.min(minDist, d);
      }
    }
    expect(maxDist).toBeLessThanOrEqual(12);
    expect(minDist).toBeGreaterThanOrEqual(TARGET_RADIUS_PRESETS.S * 2.2);
  });

  it('uses XS radius when requested', () => {
    const mode = createMicroshotMode({ radius: 'XS' });
    const spawns = mode.spawnInitial(createRng(3), baseConfig, 0);
    expect(spawns.length).toBe(3);
    for (const s of spawns) {
      expect(s.rDeg).toBe(TARGET_RADIUS_PRESETS.XS);
    }
  });

  it('is deterministic per seed', () => {
    const a = MICROSHOT_MODE.spawnInitial(createRng(41), baseConfig, 0);
    const b = MICROSHOT_MODE.spawnInitial(createRng(41), baseConfig, 0);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = MICROSHOT_MODE.spawnInitial(createRng(42), baseConfig, 0);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('on hit removes target and spawns 1 replacement', () => {
    const spawns = MICROSHOT_MODE.spawnInitial(createRng(7), baseConfig, 0);
    const delta = MICROSHOT_MODE.onHit(spawns[0].targetId, createRng(7), baseConfig, 0);
    expect(delta.remove).toEqual([spawns[0].targetId]);
    expect(delta.add.length).toBe(1);
  });

  it('on timeout removes target and spawns 1 replacement', () => {
    const spawns = MICROSHOT_MODE.spawnInitial(createRng(7), baseConfig, 0);
    const delta = MICROSHOT_MODE.onTimeout(spawns[0].targetId, baseConfig, 0);
    expect(delta.remove).toEqual([spawns[0].targetId]);
    expect(delta.add.length).toBe(1);
  });

  it('on miss changes nothing', () => {
    const delta = MICROSHOT_MODE.onMiss(baseConfig, 0);
    expect(delta.remove).toEqual([]);
    expect(delta.add).toEqual([]);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(MICROSHOT_MODE.computeScore(4, 1)).toBe(350);
    expect(MICROSHOT_MODE.computeScore(0, 3)).toBe(0);
    expect(MICROSHOT_MODE.computeScore(0, 0)).toBe(0);
  });

  it('is time-based complete at 60s', () => {
    expect(MICROSHOT_MODE.isComplete(60000, 60000)).toBe(true);
    expect(MICROSHOT_MODE.isComplete(59999, 60000)).toBe(false);
  });
});

describe('flick mode', () => {
  it('spawns first target within the short distance band horizontally', () => {
    const mode = createFlickMode({ distanceBand: 'short', direction: 'horizontal' });
    const spawns = mode.spawnInitial(createRng(5), baseConfig, 0);
    expect(spawns.length).toBe(1);
    const t = spawns[0]!;
    expect(t.pitchDeg).toBe(0);
    const d = Math.abs(t.yawDeg);
    expect(d).toBeGreaterThanOrEqual(5);
    expect(d).toBeLessThanOrEqual(15);
  });

  it('vertical direction keeps yaw at 0', () => {
    const mode = createFlickMode({ distanceBand: 'short', direction: 'vertical' });
    const spawns = mode.spawnInitial(createRng(5), baseConfig, 0);
    expect(spawns[0]!.yawDeg).toBe(0);
    expect(Math.abs(spawns[0]!.pitchDeg)).toBeGreaterThanOrEqual(4);
  });

  it('diagonal direction has both yaw and pitch offset', () => {
    const mode = createFlickMode({ distanceBand: 'short', direction: 'diagonal' });
    let both = false;
    for (let s = 0; s < 20; s++) {
      const spawns = mode.spawnInitial(createRng(100 + s), baseConfig, 0);
      const t = spawns[0]!;
      if (t.yawDeg !== 0 && t.pitchDeg !== 0) both = true;
    }
    expect(both).toBe(true);
  });

  it('uses M radius by default and S when requested', () => {
    const def = createFlickMode(undefined).spawnInitial(createRng(1), baseConfig, 0)[0]!;
    expect(def.rDeg).toBe(TARGET_RADIUS_PRESETS.M);
    const sm = createFlickMode({ radius: 'S' }).spawnInitial(createRng(1), baseConfig, 0)[0]!;
    expect(sm.rDeg).toBe(TARGET_RADIUS_PRESETS.S);
  });

  it('timeout counts as miss and respawns next target (engine)', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'flick' }, FLICK_MODE);
    startAndRender(engine);
    expect(engine.getState(3000).activeTargets.length).toBe(1);
    engine.tick(4600);
    const state = engine.getState(4600);
    expect(state.misses).toBe(1);
    expect(state.activeTargets.length).toBe(1);
    expect(engine.getSummary().trials.filter(tr => tr.outcome === 'timeout')).toHaveLength(1);
  });

  it('completes after 40 hit trials (engine)', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'flick' }, FLICK_MODE);
    startAndRender(engine);
    let hits = 0;
    for (let i = 0; i < 40; i++) {
      const tgt = engine.getState(3000 + i).activeTargets[0]!;
      aimAndClick(engine, 3000 + i, tgt.yawDeg, tgt.pitchDeg);
      hits++;
    }
    engine.tick(3045);
    expect(hits).toBe(40);
    expect(engine.getState(3045).phase).toBe('finished');
    expect(engine.getState(3045).hits).toBe(40);
  });
});

describe('precision mode', () => {
  it('spawns 1 stationary XS target inside the central field', () => {
    const mode = createPrecisionMode(undefined);
    const rng = createRng(2);
    const spawns = mode.spawnInitial(rng, baseConfig, 0);
    expect(spawns.length).toBe(1);
    const t = spawns[0]!;
    expect(t.rDeg).toBe(TARGET_RADIUS_PRESETS.XS);
    expect(t.vxDegPerSec).toBeUndefined();
    expect(t.vyDegPerSec).toBeUndefined();
    expect(t.timeoutMs).toBe(2500);
    expect(Math.abs(t.yawDeg)).toBeLessThanOrEqual(20);
    expect(Math.abs(t.pitchDeg)).toBeLessThanOrEqual(12);
  });

  it('uses S radius when requested', () => {
    const mode = createPrecisionMode({ radius: 'S' });
    const t = mode.spawnInitial(createRng(2), baseConfig, 0)[0]!;
    expect(t.rDeg).toBe(TARGET_RADIUS_PRESETS.S);
  });

  it('timeout counts as miss and respawns (engine)', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'precision' }, PRECISION_MODE);
    startAndRender(engine);
    expect(engine.getState(3000).activeTargets.length).toBe(1);
    engine.tick(5600);
    const state = engine.getState(5600);
    expect(state.misses).toBe(1);
    expect(state.activeTargets.length).toBe(1);
    expect(engine.getSummary().trials.filter(tr => tr.outcome === 'timeout')).toHaveLength(1);
  });

  it('completes after 40 hit trials (engine)', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'precision' }, PRECISION_MODE);
    startAndRender(engine);
    let hits = 0;
    for (let i = 0; i < 40; i++) {
      const tgt = engine.getState(3000 + i).activeTargets[0]!;
      aimAndClick(engine, 3000 + i, tgt.yawDeg, tgt.pitchDeg);
      hits++;
    }
    engine.tick(3045);
    expect(hits).toBe(40);
    expect(engine.getState(3045).phase).toBe('finished');
    expect(engine.getState(3045).hits).toBe(40);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(PRECISION_MODE.computeScore(5, 2)).toBe(400);
    expect(PRECISION_MODE.computeScore(0, 0)).toBe(0);
  });
});

describe('headshot mode', () => {
  it('static variant spawns 1 stationary head target with medium timeout', () => {
    const mode = createHeadshotMode(undefined);
    const spawns = mode.spawnInitial(createRng(6), baseConfig, 0);
    expect(spawns.length).toBe(1);
    const t = spawns[0]!;
    expect(t.rDeg).toBe(TARGET_RADIUS_PRESETS.head15m);
    expect(t.vxDegPerSec).toBeUndefined();
    expect(t.variant).toBe('head');
    expect(t.shape).toBe('humanoid');
    expect(t.timeoutMs).toBe(800);
    expect(t.singleClickPerExposure).toBe(true);
  });

  it('maps distance to head radius', () => {
    expect(
      createHeadshotMode({ distance: '5m' }).spawnInitial(createRng(1), baseConfig, 0)[0]!.rDeg
    ).toBe(TARGET_RADIUS_PRESETS.head5m);
    expect(
      createHeadshotMode({ distance: '15m' }).spawnInitial(createRng(1), baseConfig, 0)[0]!.rDeg
    ).toBe(TARGET_RADIUS_PRESETS.head15m);
    expect(
      createHeadshotMode({ distance: '30m' }).spawnInitial(createRng(1), baseConfig, 0)[0]!.rDeg
    ).toBe(TARGET_RADIUS_PRESETS.head30m);
  });

  it('maps difficulty to timeoutMs', () => {
    expect(
      createHeadshotMode({ difficulty: 'easy' }).spawnInitial(createRng(1), baseConfig, 0)[0]!
        .timeoutMs
    ).toBe(1200);
    expect(
      createHeadshotMode({ difficulty: 'medium' }).spawnInitial(createRng(1), baseConfig, 0)[0]!
        .timeoutMs
    ).toBe(800);
    expect(
      createHeadshotMode({ difficulty: 'hard' }).spawnInitial(createRng(1), baseConfig, 0)[0]!
        .timeoutMs
    ).toBe(500);
  });

  it('moving variant uses lateral 4 m/s angular velocity formula', () => {
    const distanceMeters = 15;
    const expected = (Math.atan(4 / distanceMeters) * 180) / Math.PI;
    const mode = createHeadshotMode({ distance: '15m', variant: 'moving' });
    const signs = new Set<number>();
    for (let s = 0; s < 30; s++) {
      const spawns = mode.spawnInitial(createRng(200 + s), baseConfig, 0);
      const vx = spawns[0]!.vxDegPerSec;
      expect(vx).toBeDefined();
      expect(Math.abs(vx!)).toBeCloseTo(expected, 6);
      signs.add(Math.sign(vx!));
    }
    expect(signs.has(1)).toBe(true);
    expect(signs.has(-1)).toBe(true);
  });

  it('multi variant spawns 2 or 3 heads sharing groupId and singleClickPerExposure', () => {
    const mode = createHeadshotMode({ variant: 'multi' });
    const counts = new Set<number>();
    for (let s = 0; s < 20; s++) {
      const spawns = mode.spawnInitial(createRng(300 + s), baseConfig, 0);
      counts.add(spawns.length);
      const groupId = spawns[0]!.groupId;
      expect(spawns.every(t => t.groupId === groupId)).toBe(true);
      expect(spawns.every(t => t.singleClickPerExposure === true)).toBe(true);
    }
    expect(counts.has(2)).toBe(true);
    expect(counts.has(3)).toBe(true);
    for (const c of counts) {
      expect(c).toBeGreaterThanOrEqual(2);
      expect(c).toBeLessThanOrEqual(3);
    }
  });

  it('single click per exposure clears whole group on hit (multi)', () => {
    const mode = createHeadshotMode({ variant: 'multi' });
    const rng = createRng(9);
    const spawns = mode.spawnInitial(rng, baseConfig, 0);
    const groupIds = spawns.map(s => s.targetId);
    const delta = mode.onHit(spawns[0]!.targetId, rng, baseConfig, 0);
    expect(delta.remove.sort()).toEqual(groupIds.sort());
    expect(delta.add.length).toBeGreaterThanOrEqual(1);
    expect(delta.add.every(t => t.groupId && t.groupId !== spawns[0]!.groupId)).toBe(true);
  });

  it('onTimeout ignores targets not in the current exposure', () => {
    const mode = createHeadshotMode(undefined);
    mode.spawnInitial(createRng(9), baseConfig, 0);
    const delta = mode.onTimeout('does-not-exist', baseConfig, 0);
    expect(delta.remove).toEqual([]);
    expect(delta.add).toEqual([]);
  });

  it('completes after 40 exposures', () => {
    const mode = createHeadshotMode(undefined);
    const rng = createRng(12);
    let spawns = mode.spawnInitial(rng, baseConfig, 0);
    let exposures = 0;
    while (spawns.length > 0 && exposures < 50) {
      const delta = mode.onHit(spawns[0]!.targetId, rng, baseConfig, 0);
      spawns = delta.add;
      exposures++;
    }
    expect(exposures).toBe(40);
    expect(mode.isComplete(0, 60000)).toBe(true);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(HEADSHOT_MODE.computeScore(3, 1)).toBe(250);
    expect(HEADSHOT_MODE.computeScore(0, 0)).toBe(0);
  });
});
