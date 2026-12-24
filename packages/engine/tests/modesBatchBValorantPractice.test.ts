import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  VALORANT_PRACTICE_MODE,
  createValorantPracticeMode,
  TARGET_RADIUS_PRESETS,
  type SessionConfig,
} from '../src/index.js';
import { createRng } from '@valo-sens-lab/core';

const baseConfig: SessionConfig = {
  modeId: 'valorant-practice',
  seed: 1,
  sens: 1,
  countScale: 1,
  hfovDeg: 103,
  invertY: false,
  durationMs: 300000,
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

function countByRange(
  spawns: { targetId: string; yawDeg: number; pitchDeg: number; rDeg: number }[],
  range: string
): number {
  const headR = TARGET_RADIUS_PRESETS[`head${range}` as keyof typeof TARGET_RADIUS_PRESETS];
  return spawns.filter(s => s.rDeg === headR).length;
}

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

    expect(spawnEasy.length).toBe(2);
    expect(spawnMedium.length).toBe(2);
    expect(spawnHard.length).toBe(4);
    expect(spawnExpert.length).toBe(6);

    const head = spawnEasy.find(s => s.variant === 'head')!;
    const body = spawnEasy.find(s => s.variant === 'body')!;
    expect(head.groupId).toBe(body.groupId);
    expect(body.shape).toBe('humanoid');
    expect(head.pitchDeg - body.pitchDeg).toBeCloseTo(head.rDeg + body.rDeg);
    expect(Math.abs(head.yawDeg) + body.rDeg).toBeLessThan(103 / 2);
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
    expect(easySpawn[0]!.vxDegPerSec).toBeUndefined();
    expect(hardSpawn[0]!.vxDegPerSec).toBeDefined();
  });

  it('maps distance to head radius (5m / 15m / 30m)', () => {
    expect(TARGET_RADIUS_PRESETS.head5m).toBe(1.37);
    expect(TARGET_RADIUS_PRESETS.head15m).toBe(0.46);
    expect(TARGET_RADIUS_PRESETS.head30m).toBe(0.23);
    expect(TARGET_RADIUS_PRESETS.head5m * 2.2).toBeCloseTo(3.014, 2);
    expect(TARGET_RADIUS_PRESETS.head15m * 2.2).toBeCloseTo(1.012, 2);
    expect(TARGET_RADIUS_PRESETS.head30m * 2.2).toBeCloseTo(0.506, 2);
  });

  it('distance mix varies with difficulty: easy favors 5m, expert favors 30m', () => {
    const easyCounts = { '5m': 0, '15m': 0, '30m': 0 };
    const expertCounts = { '5m': 0, '15m': 0, '30m': 0 };
    const samples = 200;
    for (let i = 0; i < samples; i++) {
      const easySpawn = createValorantPracticeMode({ difficulty: 'easy' }).spawnInitial(
        createRng(1000 + i),
        baseConfig,
        0
      );
      const expertSpawn = createValorantPracticeMode({ difficulty: 'expert' }).spawnInitial(
        createRng(1000 + i),
        baseConfig,
        0
      );
      easyCounts['5m'] += countByRange(easySpawn, '5m');
      easyCounts['15m'] += countByRange(easySpawn, '15m');
      easyCounts['30m'] += countByRange(easySpawn, '30m');
      expertCounts['5m'] += countByRange(expertSpawn, '5m');
      expertCounts['15m'] += countByRange(expertSpawn, '15m');
      expertCounts['30m'] += countByRange(expertSpawn, '30m');
    }
    // Easy: close range (5m) should dominate
    expect(easyCounts['5m']).toBeGreaterThan(easyCounts['30m']);
    // Expert: long range (30m) should be relatively more common than in easy
    expect(expertCounts['30m'] / samples).toBeGreaterThan(easyCounts['30m'] / samples);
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

    const newBodyId = headDelta.add.find(s => s.variant === 'body')!.targetId;
    const bodyDelta = mode.onHit(newBodyId, rng, baseConfig, 0);
    expect(bodyDelta.remove.length).toBe(2);
    expect(bodyDelta.add.length).toBe(2);
  });

  it('on timeout does NOT count as elimination (enemy just refreshes)', () => {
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
    const enemiesAtStart = (state0.extraMetrics.enemiesEliminated as number) ?? 0;

    engine.tick(t0 + 2000);
    const state1 = engine.getState(t0 + 2000);
    expect(state1.extraMetrics.enemiesEliminated as number).toBe(enemiesAtStart);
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
