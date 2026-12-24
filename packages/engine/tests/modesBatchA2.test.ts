import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  REFLEX_MODE,
  TRACKING_MODE,
  createReflexMode,
  createTrackingMode,
  createCrosshairStabilityMode,
  TARGET_RADIUS_PRESETS,
  type SessionConfig,
} from '../src/index.js';
import { createRng, angularDistanceDeg } from '@valo-sens-lab/core';

const baseConfig: SessionConfig = {
  modeId: 'reflex',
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

function aimAt(
  engine: ReturnType<typeof createSessionEngine>,
  tMs: number,
  yawDeg: number,
  pitchDeg: number
): void {
  const state = engine.getState(tMs);
  const dx = (yawDeg - state.yawDeg) / DEG_PER_COUNT;
  const dy = -(pitchDeg - state.pitchDeg) / DEG_PER_COUNT;
  engine.handleInput({ type: 'move', t: tMs + 1, dx, dy });
}

function spawnReflexTarget(
  engine: ReturnType<typeof createSessionEngine>,
  fromT: number
): { t: number; yawDeg: number; pitchDeg: number; variant: string } {
  let t = fromT;
  for (let i = 0; i < 4000; i++) {
    engine.tick(t);
    const target = engine.getState(t).activeTargets.find(x => x.variant !== undefined);
    if (target) {
      return { t, yawDeg: target.yawDeg, pitchDeg: target.pitchDeg, variant: target.variant! };
    }
    t += 10;
  }
  throw new Error('reflex target never spawned');
}

function firstVariant(seed: number): 'standard' | 'decoy' {
  const mode = createReflexMode();
  const rng = createRng(seed);
  mode.spawnInitial(rng, baseConfig, 0);
  const res = mode.onTick({
    activeMs: 100000,
    tMs: 0,
    yawDeg: 0,
    pitchDeg: 0,
    dtActiveMs: 0,
    targets: [],
    rng,
    config: baseConfig,
  });
  return res.addTargets![0]!.variant!;
}

function reflexDecoySeed(): number {
  for (let s = 0; s < 2000; s++) {
    if (firstVariant(s) === 'decoy') return s;
  }
  throw new Error('no decoy seed found');
}

function reflexPrimarySeed(): number {
  for (let s = 0; s < 2000; s++) {
    if (firstVariant(s) === 'standard') return s;
  }
  throw new Error('no primary seed found');
}

describe('reflex mode', () => {
  it('spawns a target within 3 deg of origin with correct variant/shape/color', () => {
    for (let s = 0; s < 50; s++) {
      const mode = createReflexMode();
      const rng = createRng(s);
      mode.spawnInitial(rng, baseConfig, 0);
      const res = mode.onTick({
        activeMs: 100000,
        tMs: 0,
        yawDeg: 0,
        pitchDeg: 0,
        dtActiveMs: 0,
        targets: [],
        rng,
        config: baseConfig,
      });
      const spawn = res.addTargets![0]!;
      const d = angularDistanceDeg({ yawDeg: 0, pitchDeg: 0 }, spawn);
      expect(d).toBeLessThanOrEqual(3);
      expect(spawn.rDeg).toBe(3);
      expect(spawn.timeoutMs).toBe(spawn.variant === 'decoy' ? 1500 : 2000);
      expect(spawn.shape).toBe(spawn.variant === 'decoy' ? 'diamond' : 'circle');
      expect(spawn.colorHint).toBe(spawn.variant === 'decoy' ? 'decoy' : 'primary');
    }
  });

  it('spawns roughly 25% decoys over many seeds', () => {
    let decoys = 0;
    let total = 0;
    for (let s = 0; s < 400; s++) {
      if (firstVariant(s) === 'decoy') decoys++;
      total++;
    }
    expect(total).toBe(400);
    const share = decoys / total;
    expect(share).toBeGreaterThanOrEqual(0.15);
    expect(share).toBeLessThanOrEqual(0.4);
  });

  it('click during wait is a false start miss (engine)', () => {
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'reflex', seed: reflexDecoySeed() },
      REFLEX_MODE
    );
    startAndRender(engine);
    engine.handleInput({ type: 'down', t: 3001, button: 0 });
    expect(engine.getState(3001).misses).toBe(1);
    expect(engine.getState(3001).phase).toBe('running');
  });

  it('decoy click is a miss (engine)', () => {
    const seed = reflexDecoySeed();
    const engine = createSessionEngine({ ...baseConfig, modeId: 'reflex', seed }, REFLEX_MODE);
    startAndRender(engine);
    const { t, yawDeg, pitchDeg } = spawnReflexTarget(engine, 3000);
    engine.markRendered(t);
    aimAndClick(engine, t, yawDeg, pitchDeg);
    expect(engine.getState(t + 5).misses).toBe(1);
    const trial = engine.getSummary().trials.find(tr => tr.outcome === 'miss');
    expect(trial).toBeDefined();
  });

  it('decoy timeout logs invalid and does not count as a miss (engine)', () => {
    const seed = reflexDecoySeed();
    const engine = createSessionEngine({ ...baseConfig, modeId: 'reflex', seed }, REFLEX_MODE);
    startAndRender(engine);
    const { t } = spawnReflexTarget(engine, 3000);
    engine.markRendered(t);
    engine.tick(t + 1600);
    expect(engine.getState(t + 1600).misses).toBe(0);
    const invalid = engine.getSummary().trials.filter(tr => tr.outcome === 'invalid');
    expect(invalid.length).toBe(1);
  });

  it('RT under 100 ms is flagged isAnticipation and excluded from validReactionTimesMs (engine)', () => {
    const seed = reflexPrimarySeed();
    const engine = createSessionEngine({ ...baseConfig, modeId: 'reflex', seed }, REFLEX_MODE);
    startAndRender(engine);
    const { t, yawDeg, pitchDeg } = spawnReflexTarget(engine, 3000);
    engine.markRendered(t);
    aimAndClick(engine, t, yawDeg, pitchDeg);
    const hit = engine.getSummary().trials.find(tr => tr.outcome === 'hit');
    expect(hit).toBeDefined();
    expect(hit!.metrics.isAnticipation).toBe(true);
    expect(engine.getState(t + 5).extraMetrics.validReactionTimesMs).toEqual([]);
    expect(engine.getState(t + 5).extraMetrics.meanValidRTMs).toBe(0);
  });

  it('completes after 30 trials (engine)', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'reflex', seed: 11 }, REFLEX_MODE);
    startAndRender(engine);
    let hits = 0;
    let t = 3000;
    for (let i = 0; i < 30; i++) {
      const { t: spawnT, yawDeg, pitchDeg } = spawnReflexTarget(engine, t);
      engine.markRendered(spawnT);
      aimAndClick(engine, spawnT, yawDeg, pitchDeg);
      hits++;
      t = spawnT + 5;
    }
    engine.tick(t);
    expect(hits).toBeGreaterThanOrEqual(0);
    expect(engine.getState(t).phase).toBe('finished');
    expect(engine.getSummary().trials.length).toBe(30);
    expect(engine.getSummary().score).toBeGreaterThanOrEqual(0);
  });
});

describe('tracking mode', () => {
  it('uses L radius by default and head15m when requested', () => {
    const def = createTrackingMode(undefined);
    const spawn = def.spawnInitial(createRng(1), baseConfig, 0)[0]!;
    expect(spawn.rDeg).toBe(TARGET_RADIUS_PRESETS.L);
    const head = createTrackingMode({ radius: 'head15m' });
    expect(head.spawnInitial(createRng(1), baseConfig, 0)[0]!.rDeg).toBe(
      TARGET_RADIUS_PRESETS.head15m
    );
  });

  it('moves at distinct slow / medium / fast speeds', () => {
    const crosshair = { yawDeg: 1000, pitchDeg: 1000 };
    const distances: number[] = [];
    for (const speed of ['slow', 'medium', 'fast'] as const) {
      const mode = createTrackingMode({ speed, radius: 'L' });
      const spawn = mode.spawnInitial(createRng(3), baseConfig, 0)[0]!;
      let yaw = spawn.yawDeg;
      let pitch = spawn.pitchDeg;
      for (let i = 0; i < 12; i++) {
        const res = mode.onTick({
          activeMs: i * 500,
          tMs: i * 500,
          yawDeg: crosshair.yawDeg,
          pitchDeg: crosshair.pitchDeg,
          dtActiveMs: 500,
          targets: [{ targetId: 'track1', yawDeg: yaw, pitchDeg: pitch, rDeg: spawn.rDeg }],
          rng: createRng(3),
          config: baseConfig,
        });
        const next = res.add![0];
        yaw = next!.yawDeg;
        pitch = next!.pitchDeg;
      }
      distances.push(Math.hypot(spawn.yawDeg - yaw, spawn.pitchDeg - pitch));
    }
    expect(distances[0]).toBeGreaterThan(0);
    expect(distances[1]).toBeGreaterThan(distances[0]);
    expect(distances[2]).toBeGreaterThan(distances[1]);
  });

  it('path stays within bounds and changes direction', () => {
    const mode = createTrackingMode({ speed: 'fast', radius: 'L' });
    const spawn = mode.spawnInitial(createRng(4), baseConfig, 0)[0]!;
    let yaw = spawn.yawDeg;
    let pitch = spawn.pitchDeg;
    let lastDyaw = 0;
    let lastDpitch = 0;
    let directionChanges = 0;
    for (let i = 0; i < 60; i++) {
      const res = mode.onTick({
        activeMs: i * 200,
        tMs: i * 200,
        yawDeg: 0,
        pitchDeg: 0,
        dtActiveMs: 200,
        targets: [{ targetId: 'track1', yawDeg: yaw, pitchDeg: pitch, rDeg: spawn.rDeg }],
        rng: createRng(4),
        config: baseConfig,
      });
      const next = res.add![0];
      const dyaw = next!.yawDeg - yaw;
      const dpitch = next!.pitchDeg - pitch;
      if (i > 0 && (dyaw > 0 !== lastDyaw > 0 || dpitch > 0 !== lastDpitch > 0)) {
        directionChanges++;
      }
      lastDyaw = dyaw;
      lastDpitch = dpitch;
      yaw = next!.yawDeg;
      pitch = next!.pitchDeg;
      expect(yaw).toBeGreaterThanOrEqual(-25);
      expect(yaw).toBeLessThanOrEqual(25);
      expect(pitch).toBeGreaterThanOrEqual(-15);
      expect(pitch).toBeLessThanOrEqual(15);
    }
    expect(directionChanges).toBeGreaterThan(0);
  });

  it('no-click tracking accumulates time on target only when aimed at it (engine)', () => {
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'tracking', durationMs: 30000, modeOptions: { speed: 'slow' } },
      TRACKING_MODE
    );
    startAndRender(engine);
    engine.markRendered(3000);
    let t = 3000;
    for (let i = 0; i < 10; i++) {
      const state = engine.getState(t);
      const target = state.activeTargets[0]!;
      aimAt(engine, t, target.yawDeg, target.pitchDeg);
      engine.tick(t + 50);
      t += 50;
    }
    const onTargetMs = engine.getState(t).trackingTimeOnTargetMs;
    expect(onTargetMs).toBeGreaterThan(0);
    expect(engine.getState(t).hits).toBe(0);
    expect(engine.getState(t).misses).toBe(0);
  });

  it('tracking score is 0 when aimed away (engine)', () => {
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'tracking', durationMs: 30000 },
      TRACKING_MODE
    );
    startAndRender(engine);
    engine.markRendered(3000);
    let t = 3000;
    for (let i = 0; i < 6; i++) {
      aimAt(engine, t, 1000, 1000);
      engine.tick(t + 500);
      t += 500;
    }
    expect(engine.getState(t).trackingTimeOnTargetMs).toBe(0);
    const summary = engine.getSummary();
    expect(summary.extraMetrics.onTargetPercent).toBe(0);
    expect(summary.score).toBe(0);
  });

  it('completes at the 30 s default duration (engine)', () => {
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'tracking', durationMs: 30000 },
      TRACKING_MODE
    );
    startAndRender(engine);
    engine.tick(33000);
    expect(engine.getState(33000).phase).toBe('finished');
    expect(engine.getSummary().durationMs).toBe(30000);
  });
});

describe('crosshair-stability mode', () => {
  it('supports hold durations 3000 / 5000 / 10000 / 15000 ms', () => {
    for (const hold of [3000, 5000, 10000, 15000] as const) {
      const mode = createCrosshairStabilityMode({ holdDurationMs: hold });
      const engine = createSessionEngine(
        { ...baseConfig, modeId: 'crosshair-stability', durationMs: 60000 },
        mode
      );
      engine.start(0);
      engine.tick(4000);
      engine.markRendered(4000);
      // one tick to start the hold, one tick holdDurationMs later to complete it
      engine.tick(4000);
      engine.tick(4000 + hold);
      const trajs = engine.getState(4000 + hold).extraMetrics.holdTrajectories as unknown[];
      expect(trajs.length).toBe(1);
      expect((trajs[0] as { holdDurationMs: number }).holdDurationMs).toBe(hold);
    }
  });

  it('hold timer starts only after entering 2 * rDeg (engine)', () => {
    const mode = createCrosshairStabilityMode({ holdDurationMs: 5000 });
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'crosshair-stability', durationMs: 60000 },
      mode
    );
    startAndRender(engine);
    engine.markRendered(3000);
    aimAt(engine, 3000, 50, 0);
    engine.tick(4000);
    engine.tick(5000);
    expect(engine.getState(5000).extraMetrics.holdTimerMs).toBe(0);
    aimAt(engine, 5000, 0, 0);
    engine.tick(5000); // start hold (timer 0 this tick)
    engine.tick(6000); // accumulate 1000 ms
    expect(engine.getState(6000).extraMetrics.holdTimerMs).toBeGreaterThan(0);
  });

  it('holdThenShoot requires a click after the hold (engine)', () => {
    const mode = createCrosshairStabilityMode({ holdDurationMs: 3000, holdThenShoot: true });
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'crosshair-stability', durationMs: 60000 },
      mode
    );
    startAndRender(engine);
    engine.markRendered(3000);
    engine.tick(3000); // start hold
    engine.tick(6000); // timer completes -> awaitingShoot
    expect(engine.getState(6000).extraMetrics.holdsCompleted).toBe(0);
    const target = engine.getState(6000).activeTargets[0]!;
    aimAndClick(engine, 6000, target.yawDeg, target.pitchDeg);
    engine.tick(6100);
    expect(engine.getState(6100).extraMetrics.holdsCompleted).toBe(1);
  });

  it('records trajectory points with target and deviationDeg per hold', () => {
    const mode = createCrosshairStabilityMode({ holdDurationMs: 3000 });
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'crosshair-stability', durationMs: 60000 },
      mode
    );
    startAndRender(engine);
    engine.markRendered(3000);
    engine.tick(3000); // start hold
    engine.tick(6000); // complete hold
    const trajs = engine.getState(6000).extraMetrics.holdTrajectories as unknown[];
    const t = trajs[0] as {
      holdIdx: number;
      targetYawDeg: number;
      targetPitchDeg: number;
      targetRDeg: number;
      meanDeviationDeg: number;
      maxDeviationDeg: number;
      points: { tMs: number; yawDeg: number; pitchDeg: number; deviationDeg: number }[];
    };
    expect(t.holdIdx).toBe(0);
    expect(typeof t.targetYawDeg).toBe('number');
    expect(typeof t.targetPitchDeg).toBe('number');
    expect(typeof t.targetRDeg).toBe('number');
    expect(typeof t.meanDeviationDeg).toBe('number');
    expect(typeof t.maxDeviationDeg).toBe('number');
    expect(t.points.length).toBeGreaterThan(0);
    expect(t.points[0].tMs).toBeGreaterThanOrEqual(0);
    expect(typeof t.points[0].deviationDeg).toBe('number');
  });

  it('completes after 6 holds (engine)', () => {
    const mode = createCrosshairStabilityMode({ holdDurationMs: 3000 });
    const engine = createSessionEngine(
      { ...baseConfig, modeId: 'crosshair-stability', durationMs: 60000 },
      mode
    );
    startAndRender(engine);
    engine.markRendered(3000);
    let t = 3000;
    for (let i = 0; i < 6; i++) {
      engine.tick(t); // (re)start hold
      engine.tick(t + 3000); // complete hold
      t = t + 3000;
    }
    expect(engine.getState(t).phase).toBe('finished');
    expect(engine.getState(t).extraMetrics.holdsCompleted).toBe(6);
    const trajs = engine.getState(t).extraMetrics.holdTrajectories as unknown[];
    expect(trajs.length).toBe(6);
    expect(trajs.map(h => (h as { holdIdx: number }).holdIdx)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(engine.getSummary().score).toBeGreaterThanOrEqual(0);
  });
});
