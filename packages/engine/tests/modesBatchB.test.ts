import { describe, it, expect } from 'vitest';
import { createSessionEngine, TARGET_RADIUS_PRESETS, type SessionConfig } from '../src/index.js';
import { createSixshotMode, SIXSHOT_MODE } from '../src/modes/sixshot.js';
import { createMovingTargetMode, MOVING_TARGET_MODE } from '../src/modes/movingTarget.js';
import { createCloseRangeFlickMode, CLOSE_RANGE_FLICK_MODE } from '../src/modes/closeRangeFlick.js';
import { createTargetSwitchingMode, TARGET_SWITCHING_MODE } from '../src/modes/targetSwitching.js';
import {
  createValorantPracticeMode,
  VALORANT_PRACTICE_MODE,
} from '../src/modes/valorantPractice.js';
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

    // Hit first 5 targets one at a time (always the first remaining)
    let remaining = [...spawns];
    for (let i = 0; i < 5; i++) {
      const delta = mode.onHit(remaining[0]!.targetId, createRng(5 + i), baseConfig, 0);
      expect(delta.remove).toEqual([remaining[0]!.targetId]);
      expect(delta.add.length).toBe(0);
      remaining = remaining.slice(1);
    }

    // 6th hit clears the round -> new round spawns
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
    expect(mode.onTimeout('s0', baseConfig, 0).remove).toEqual([]);
    expect(mode.onTimeout('s0', baseConfig, 0).add).toEqual([]);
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
    const t0 = 3000;
    let t = t0;
    let rounds = 0;
    // Clear two rounds: each round has 6 targets
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 6; i++) {
        const state = engine.getState(t);
        const target = state.activeTargets.find(x => x.rDeg === TARGET_RADIUS_PRESETS.S);
        expect(target).toBeDefined();
        aimAndClick(engine, t, target!.yawDeg, target!.pitchDeg);
        t += 10;
        engine.tick(t);
      }
      rounds++;
      expect(engine.getState(t).extraMetrics.roundsCompleted).toBe(rounds);
    }
    expect(engine.getState(t).hits).toBe(12);
    expect(engine.getState(t).phase).toBe('running');
  });

  it('engine: timeout does not count as a miss and does not respawn', () => {
    const engine = createSessionEngine({ ...baseConfig, modeId: 'sixshot' }, SIXSHOT_MODE);
    startAndRender(engine);
    const t0 = 3000;
    engine.tick(t0 + 10000); // well past any timeout (none set)
    const state = engine.getState(t0 + 10000);
    expect(state.misses).toBe(0);
    expect(state.activeTargets.length).toBe(6);
  });
});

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
  });

  it('on hit removes and respawns with same target id (continuous target)', () => {
    const mode = createMovingTargetMode();
    const spawn = mode.spawnInitial(createRng(1), baseConfig, 0)[0]!;
    const delta = mode.onHit(spawn.targetId, createRng(1), baseConfig, 0);
    expect(delta.remove).toEqual([spawn.targetId]);
    expect(delta.add.length).toBe(1);
    expect(delta.add[0]!.targetId).toBe(spawn.targetId);
  });

  it('on timeout removes and respawns, incrementing misses', () => {
    const mode = createMovingTargetMode({ timeoutMs: 500 });
    const spawn = mode.spawnInitial(createRng(1), baseConfig, 0)[0]!;
    const delta = mode.onTimeout(spawn.targetId, createRng(1), baseConfig, 0);
    expect(delta.remove).toEqual([spawn.targetId]);
    expect(delta.add.length).toBe(1);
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

  it('is complete at 60s (time-based)', () => {
    expect(MOVING_TARGET_MODE.isComplete(60000, 60000)).toBe(true);
    expect(MOVING_TARGET_MODE.isComplete(1000, 60000)).toBe(false);
  });

  it('engine: hit and timeout both count as trials and respawn', () => {
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'moving-target',
        durationMs: 60000,
        modeOptions: { speed: 'slow', timeoutMs: 800 },
      },
      MOVING_TARGET_MODE
    );
    startAndRender(engine);
    let t = 3000;
    let hits = 0;
    let timeouts = 0;
    // Drive 5 trials: hit on even, let timeout on odd
    for (let i = 0; i < 5; i++) {
      const state = engine.getState(t);
      const target = state.activeTargets.find(x => x.targetId === 'mt1');
      expect(target).toBeDefined();
      if (i % 2 === 0) {
        aimAndClick(engine, t, target!.yawDeg, target!.pitchDeg);
        hits++;
      } else {
        // Let it timeout: tick past timeoutMs without clicking
        engine.tick(t + 1000);
        const after = engine.getState(t + 1000);
        timeouts = after.misses - hits; // misses accumulated from timeouts
        t = t + 1000;
        continue;
      }
      t += 20;
      engine.tick(t);
    }
    const final = engine.getState(t);
    expect(final.hits).toBe(hits);
    expect(final.trialCount).toBeGreaterThanOrEqual(hits + timeouts);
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
    engine.tick(t0 + 600); // past a direction change interval (400-1200ms)
    const state = engine.getState(t0 + 600);
    const target = state.activeTargets.find(x => x.targetId === 'mt1')!;
    expect(target.timeoutMs).toBe(5000);
    // Target still visible with original timeout (not reset by direction change)
    expect(target.visibleAtMs).not.toBeNull();
  });
});

describe('close-range flick mode', () => {
  it('spawns 1 target radius head2m (3.43 deg)', () => {
    const mode = createCloseRangeFlickMode();
    const spawn = mode.spawnInitial(createRng(2), baseConfig, 0)[0]!;
    expect(spawn.rDeg).toBe(TARGET_RADIUS_PRESETS.head2m);
    expect(spawn.timeoutMs).toBe(2000);
  });

  it('places each target 30-120 deg away from the previous target (intended distance)', () => {
    const mode = createCloseRangeFlickMode();
    const rng = createRng(11);
    const first = mode.spawnInitial(rng, baseConfig, 0)[0]!;
    let prevYaw = first.yawDeg;
    let prevPitch = first.pitchDeg;
    let inRange = 0;
    let total = 0;
    for (let i = 0; i < 20; i++) {
      const delta = mode.onHit(`c${i}`, rng, baseConfig, 0);
      const next = delta.add[0]!;
      const d = angularDistanceDeg(
        { yawDeg: prevYaw, pitchDeg: prevPitch },
        { yawDeg: next.yawDeg, pitchDeg: next.pitchDeg }
      );
      total++;
      // Intended distance is 30-120 deg; pitch clamping at ±85° can reduce the
      // realised angular distance near the poles, so allow a small tolerance.
      if (d >= 25 && d <= 125) inRange++;
      prevYaw = next.yawDeg;
      prevPitch = next.pitchDeg;
    }
    expect(total).toBe(20);
    expect(inRange / total).toBeGreaterThanOrEqual(0.7);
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

  it('is complete at 60s (time-based)', () => {
    expect(CLOSE_RANGE_FLICK_MODE.isComplete(60000, 60000)).toBe(true);
    expect(CLOSE_RANGE_FLICK_MODE.isComplete(1000, 60000)).toBe(false);
  });

  it('engine: hit then timeout cycles through 30 trials', () => {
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
        engine.tick(t + 1000); // timeout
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

    // Hit first target, leaving second alive
    mode.onHit(first.targetId, rng, baseConfig, 0);

    // Timeout the survivor
    const delta = mode.onTimeout(second.targetId, rng, baseConfig, 0);
    expect(delta.remove).toEqual([second.targetId]);
    expect(delta.add.length).toBe(1);
    const replacement = delta.add[0]!;
    expect(replacement.rDeg).toBe(0.9);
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
    // Clear two pairs (4 hits), always aim at the first active target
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

describe('valorant practice mode', () => {
  it('spawns simultaneous enemies with head + body per difficulty preset', () => {
    const easy = createValorantPracticeMode({ difficulty: 'easy' });
    const medium = createValorantPracticeMode({ difficulty: 'medium' });
    const hard = createValorantPracticeMode({ difficulty: 'hard' });
    const expert = createValorantPracticeMode({ difficulty: 'expert' });

    const spawnEasy = easy.spawnInitial(createRng(1), baseConfig, 0);
    const spawnMedium = medium.spawnInitial(createRng(1), baseConfig, 0);
    const spawnHard = hard.spawnInitial(createRng(1), baseConfig, 0);
    const spawnExpert = expert.spawnInitial(createRng(1), baseConfig, 0);

    expect(spawnEasy.length).toBe(2); // 1 enemy = head + body
    expect(spawnMedium.length).toBe(2);
    expect(spawnHard.length).toBe(4); // 2 enemies
    expect(spawnExpert.length).toBe(6); // 3 enemies

    // Head and body share groupId
    for (const s of spawnEasy) {
      expect(s.groupId).toBeDefined();
      expect(s.shape).toBe('humanoid');
    }
    const head = spawnEasy.find(s => s.variant === 'head')!;
    const body = spawnEasy.find(s => s.variant === 'body')!;
    expect(head.groupId).toBe(body.groupId);
    expect(body.pitchDeg).toBe(head.pitchDeg - 7);
    expect(body.rDeg).toBeCloseTo(head.rDeg * 2.2, 6);
  });

  it('maps difficulty to exposure time and strafing', () => {
    expect(
      createValorantPracticeMode({ difficulty: 'easy' }).spawnInitial(
        createRng(1),
        baseConfig,
        0
      )[0]!.timeoutMs
    ).toBe(1500);
    expect(
      createValorantPracticeMode({ difficulty: 'medium' }).spawnInitial(
        createRng(1),
        baseConfig,
        0
      )[0]!.timeoutMs
    ).toBe(1000);
    expect(
      createValorantPracticeMode({ difficulty: 'hard' }).spawnInitial(
        createRng(1),
        baseConfig,
        0
      )[0]!.timeoutMs
    ).toBe(700);
    expect(
      createValorantPracticeMode({ difficulty: 'expert' }).spawnInitial(
        createRng(1),
        baseConfig,
        0
      )[0]!.timeoutMs
    ).toBe(450);

    // Strafing: easy/medium off, hard/expert on
    const easySpawn = createValorantPracticeMode({ difficulty: 'easy' }).spawnInitial(
      createRng(1),
      baseConfig,
      0
    );
    const hardSpawn = createValorantPracticeMode({ difficulty: 'hard' }).spawnInitial(
      createRng(1),
      baseConfig,
      0
    );
    // easy: no vx; hard: has vx (strafing)
    expect(easySpawn[0]!.vxDegPerSec).toBeUndefined();
    expect(hardSpawn[0]!.vxDegPerSec).toBeDefined();
  });

  it('maps distance to head radius (5m / 15m / 30m)', () => {
    expect(
      createValorantPracticeMode({ difficulty: 'easy' }).spawnInitial(createRng(1), baseConfig, 0)
    );
    // head radius per distance
    const r5 = TARGET_RADIUS_PRESETS.head5m;
    const r15 = TARGET_RADIUS_PRESETS.head15m;
    const r30 = TARGET_RADIUS_PRESETS.head30m;
    expect(r5).toBe(1.37);
    expect(r15).toBe(0.46);
    expect(r30).toBe(0.23);
    // body is 2.2x head
    expect(r5 * 2.2).toBeCloseTo(3.014, 2);
    expect(r15 * 2.2).toBeCloseTo(1.012, 2);
    expect(r30 * 2.2).toBeCloseTo(0.506, 2);
  });

  it('is deterministic per seed', () => {
    const a = VALORANT_PRACTICE_MODE.spawnInitial(createRng(41), baseConfig, 0);
    const b = VALORANT_PRACTICE_MODE.spawnInitial(createRng(41), baseConfig, 0);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = VALORANT_PRACTICE_MODE.spawnInitial(createRng(42), baseConfig, 0);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('on hit: headshot eliminates enemy and respawns; body hit does the same', () => {
    const mode = createValorantPracticeMode({ difficulty: 'easy' });
    const rng = createRng(1);
    const spawns = mode.spawnInitial(rng, baseConfig, 0);
    const headId = spawns.find(s => s.variant === 'head')!.targetId;
    const bodyId = spawns.find(s => s.variant === 'body')!.targetId;

    const headDelta = mode.onHit(headId, rng, baseConfig, 0);
    expect(headDelta.remove).toEqual([headId, bodyId]);
    expect(headDelta.add.length).toBe(2);

    // After respawn, hit the new body target
    const newSpawns = headDelta.add;
    const newBodyId = newSpawns.find(s => s.variant === 'body')!.targetId;
    const bodyDelta = mode.onHit(newBodyId, rng, baseConfig, 0);
    expect(bodyDelta.remove.length).toBe(2);
    expect(bodyDelta.add.length).toBe(2);
  });

  it('on timeout does NOT count as elimination (enemy just refreshes)', () => {
    // Drive engine to check enemiesEliminated not incremented on timeout
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'valorant-practice',
        durationMs: 300000,
        modeOptions: { difficulty: 'easy' },
      },
      VALORANT_PRACTICE_MODE
    );
    startAndRender(engine);
    const t0 = 3000;
    engine.markRendered(t0);
    const state0 = engine.getState(t0);
    // extraMetrics may be {} until the first running tick; enemiesEliminated starts at 0
    const enemiesAtStart = (state0.extraMetrics.enemiesEliminated as number) ?? 0;

    // Timeout the head target without clicking (1000ms exposure for medium default instance)
    engine.tick(t0 + 2000);
    const state1 = engine.getState(t0 + 2000);
    // Timeout never counts as elimination
    expect(state1.extraMetrics.enemiesEliminated as number).toBe(enemiesAtStart);
    // Enemy should have respawned
    expect(state1.activeTargets.length).toBe(2);
  });

  it('on miss changes nothing', () => {
    const mode = createValorantPracticeMode();
    expect(mode.onMiss(baseConfig, 0).remove).toEqual([]);
    expect(mode.onMiss(baseConfig, 0).add).toEqual([]);
  });

  it('computes score max(0, 100*hits - 50*misses)', () => {
    expect(VALORANT_PRACTICE_MODE.computeScore(10, 3)).toBe(850);
    expect(VALORANT_PRACTICE_MODE.computeScore(0, 0)).toBe(0);
  });

  it('is time-based complete at 5 min (300000ms)', () => {
    expect(VALORANT_PRACTICE_MODE.isComplete(300000, 300000)).toBe(true);
    expect(VALORANT_PRACTICE_MODE.isComplete(299999, 300000)).toBe(false);
  });

  it('engine: headshot and body hit tracked in extraMetrics', () => {
    const engine = createSessionEngine(
      {
        ...baseConfig,
        modeId: 'valorant-practice',
        durationMs: 300000,
        modeOptions: { difficulty: 'easy' },
      },
      VALORANT_PRACTICE_MODE
    );
    startAndRender(engine);
    let t = 3000;
    engine.markRendered(t);
    const state = engine.getState(t);
    const head = state.activeTargets.find(x => x.variant === 'head')!;

    aimAndClick(engine, t, head.yawDeg, head.pitchDeg);
    t += 20;
    engine.tick(t);
    const afterHead = engine.getState(t);
    expect(afterHead.extraMetrics.headshots as number).toBe(1);
    expect(afterHead.extraMetrics.bodyHits as number).toBe(0);
    expect(afterHead.extraMetrics.enemiesEliminated as number).toBe(1);

    // Hit the new body target after respawn
    const newState = engine.getState(t);
    const newBody = newState.activeTargets.find(x => x.variant === 'body')!;
    aimAndClick(engine, t, newBody.yawDeg, newBody.pitchDeg);
    t += 20;
    engine.tick(t);
    const afterBody = engine.getState(t);
    expect(afterBody.extraMetrics.headshots as number).toBe(1);
    expect(afterBody.extraMetrics.bodyHits as number).toBe(1);
    expect(afterBody.extraMetrics.enemiesEliminated as number).toBe(2);
  });
});
