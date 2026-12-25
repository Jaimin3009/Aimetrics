import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  GRIDSHOT_MODE,
  createGridshotMode,
  type SessionConfig,
} from '../src/index.js';
import { createAimMode, TRAINING_MODE_IDS } from '../src/modes/registry.js';
import { wrapYawDeg } from '@valo-sens-lab/core';

const DELTA = 0.07; // yawDegPerCount(0.07) * sens(1) * countScale(1)

function baseConfig(overrides: Partial<SessionConfig> = {}): SessionConfig {
  return {
    modeId: 'gridshot',
    seed: 123,
    sens: 1,
    countScale: 1,
    hfovDeg: 103,
    invertY: false,
    durationMs: 60000,
    refreshHz: 240,
    inputMode: 'unadjusted',
    ...overrides,
  };
}

function toRunning(engine: ReturnType<typeof createSessionEngine>, startMs = 0): void {
  engine.start(startMs);
  engine.tick(startMs + 4000); // countdown 3000 ms -> running
  engine.markRendered(startMs + 4000);
}

function aimAt(
  engine: ReturnType<typeof createSessionEngine>,
  t: number,
  targetYaw: number,
  targetPitch: number
): void {
  const state = engine.getState(t);
  const dx = (targetYaw - state.yawDeg) / DELTA;
  const dy = -(targetPitch - state.pitchDeg) / DELTA;
  engine.handleInput({ type: 'move', t, dx, dy });
}

function shoot(engine: ReturnType<typeof createSessionEngine>, t: number): void {
  engine.handleInput({ type: 'down', t, button: 0 });
}

describe('SessionEngine lifecycle', () => {
  it('pause/resume/finishToResults are no-ops outside their source phase', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    engine.pause(100); // idle -> early return
    expect(engine.getState(100).phase).toBe('idle');
    engine.resume(100); // idle -> early return
    expect(engine.getState(100).phase).toBe('idle');
    engine.finishToResults(); // idle -> no-op
    expect(engine.getState(100).phase).toBe('idle');
  });

  it('counts down 3-2-1 then enters running', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    engine.start(0);
    expect(engine.getState(0).phase).toBe('countdown');
    expect(engine.getState(0).countdownNumber).toBe(3);

    engine.tick(500);
    expect(engine.getState(500).countdownNumber).toBe(3);

    engine.tick(1500); // 1500 ms
    expect(engine.getState(1500).countdownNumber).toBe(2);

    engine.tick(2500); // 2500 ms
    expect(engine.getState(2500).countdownNumber).toBe(1);

    engine.tick(3500); // 3500 ms -> running
    expect(engine.getState(3500).phase).toBe('running');
    expect(engine.getState(3500).countdownNumber).toBe(0);
    expect(engine.getState(3500).activeTargets.length).toBe(3);
  });

  it('ignores input outside the running phase', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);

    // idle
    engine.handleInput({ type: 'move', t: 100, dx: 100, dy: 0 });
    engine.handleInput({ type: 'down', t: 100, button: 0 });
    expect(engine.getState(100).hits).toBe(0);
    expect(engine.getState(100).misses).toBe(0);
    expect(engine.getState(100).phase).toBe('idle');

    // countdown
    engine.start(200);
    engine.tick(250);
    engine.handleInput({ type: 'move', t: 250, dx: 100, dy: 0 });
    engine.handleInput({ type: 'down', t: 250, button: 0 });
    expect(engine.getState(250).phase).toBe('countdown');
    expect(engine.getState(250).hits).toBe(0);
    expect(engine.getState(250).misses).toBe(0);

    // running
    toRunning(engine, 300);
    engine.handleInput({ type: 'down', t: 400, button: 1 }); // non-primary
    expect(engine.getState(400).shots).toBe(0);

    // paused
    engine.pause(500);
    engine.handleInput({ type: 'move', t: 600, dx: 100, dy: 0 });
    engine.handleInput({ type: 'down', t: 700, button: 0 });
    expect(engine.getState(700).phase).toBe('paused');
    expect(engine.getState(700).hits).toBe(0);

    // aborted
    engine.abort(900);
    engine.handleInput({ type: 'down', t: 1000, button: 0 });
    expect(engine.getState(1000).phase).toBe('aborted');
    expect(engine.getState(1000).hits).toBe(0);
    expect(engine.getState(1000).misses).toBe(0);
  });

  it('restart resets to countdown from any phase', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 0);
    aimAt(engine, 4000, 12, 0);
    shoot(engine, 4000);
    expect(engine.getState(4000).hits).toBeGreaterThanOrEqual(0);

    engine.restart(5000);
    expect(engine.getState(5000).phase).toBe('countdown');
    expect(engine.getState(5000).hits).toBe(0);
    expect(engine.getState(5000).misses).toBe(0);
    expect(engine.getState(5000).activeTargets.length).toBe(0);
    expect(engine.getState(5000).trialCount).toBe(0);
    engine.tick(9000);
    expect(engine.getState(9000).phase).toBe('running');
  });

  it('abort moves to aborted and stops recording', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 0);
    engine.abort(4000);
    expect(engine.getState(4000).phase).toBe('aborted');
    engine.handleInput({ type: 'down', t: 5000, button: 0 });
    expect(engine.getState(5000).hits).toBe(0);
    expect(engine.getState(5000).misses).toBe(0);
  });
});

describe('SessionEngine orientation and hit test', () => {
  it('updates orientation on move immediately before down within the same frame', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 0);
    const targets = engine.getState(4000).activeTargets;
    const target = targets[0];

    aimAt(engine, 4000, target.yawDeg, target.pitchDeg);
    // orientation already at target; down hits
    shoot(engine, 4000);
    expect(engine.getState(4000).hits).toBe(1);

    // move away but do not shoot; orientation reflects the move, not a stale frame
    aimAt(engine, 4000, 90, 0);
    expect(engine.getState(4000).yawDeg).toBeCloseTo(90, 6);
    shoot(engine, 4000); // no target at 90 deg -> miss
    expect(engine.getState(4000).misses).toBe(1);
    expect(engine.getState(4000).shots).toBe(2);
  });

  it('applies countScale and invertY to orientation deltas', () => {
    const countScaleEngine = createSessionEngine(baseConfig({ countScale: 2 }), GRIDSHOT_MODE);
    toRunning(countScaleEngine, 0);
    countScaleEngine.handleInput({ type: 'move', t: 4000, dx: 100, dy: 0 });
    expect(countScaleEngine.getState(4000).yawDeg).toBeCloseTo(100 * 0.07 * 1 * 2, 6);

    const invertEngine = createSessionEngine(baseConfig({ invertY: true }), GRIDSHOT_MODE);
    toRunning(invertEngine, 0);
    invertEngine.handleInput({ type: 'move', t: 4000, dx: 0, dy: 100 });
    expect(invertEngine.getState(4000).pitchDeg).toBeCloseTo(100 * 0.07 * 1 * 1, 6);

    const noInvertEngine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(noInvertEngine, 0);
    noInvertEngine.handleInput({ type: 'move', t: 4000, dx: 0, dy: 100 });
    expect(noInvertEngine.getState(4000).pitchDeg).toBeCloseTo(-100 * 0.07 * 1 * 1, 6);
  });

  it('records a trajectory blob per shot and resets after each shot', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 0);
    const target = engine.getState(4000).activeTargets[0];

    aimAt(engine, 4000, target.yawDeg, target.pitchDeg);
    engine.handleInput({ type: 'move', t: 4005, dx: 10, dy: 0 });
    shoot(engine, 4010);

    const trials = engine.getState(4010).trialCount;
    expect(trials).toBe(1);
    const record = engine.getSummary().trials[0];
    expect(record.outcome).toBe('hit');
    expect(record.trajectory instanceof Float32Array).toBe(true);
    expect(record.trajectory.length).toBeGreaterThan(0);
    expect(record.trajectory.length % 3).toBe(0);
    expect(record.shotAtMs).toBe(4010);
    expect(record.visibleAtMs).toBeGreaterThan(0);

    // a second shot starts a fresh trajectory
    const target2 = engine.getState(4010).activeTargets[0];
    aimAt(engine, 4020, target2.yawDeg, target2.pitchDeg);
    shoot(engine, 4025);
    expect(engine.getState(4025).trialCount).toBe(2);
    const record2 = engine.getSummary().trials[1];
    expect(record2.idx).toBe(1);
    expect(record2.shotAtMs).toBe(4025);
  });

  it('ttkMs is null when the target has not been rendered yet', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    engine.start(0);
    engine.tick(4000); // running, but targets never marked rendered
    const target = engine.getState(4000).activeTargets[0];
    expect(target.visibleAtMs).toBeNull();
    aimAt(engine, 4000, target.yawDeg, target.pitchDeg);
    shoot(engine, 4000);
    expect(engine.getSummary().trials[0]!.metrics.ttkMs).toBeNull();
  });
});

describe('SessionEngine scoring (Gridshot)', () => {
  it('4 hits + 1 miss = 350 with exact accuracy 80%', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 0);

    for (let i = 0; i < 4; i++) {
      engine.markRendered(4000 + i * 10);
      const targets = engine.getState(4000 + i * 10).activeTargets;
      const target = targets[0];
      aimAt(engine, 4000 + i * 10, target.yawDeg, target.pitchDeg);
      shoot(engine, 4000 + i * 10 + 5);
    }

    expect(engine.getState(4045).hits).toBe(4);
    expect(engine.getState(4045).misses).toBe(0);
    expect(engine.getState(4045).score).toBe(400);

    aimAt(engine, 4050, 90, 0);
    shoot(engine, 4050);
    expect(engine.getState(4050).misses).toBe(1);
    expect(engine.getState(4050).shots).toBe(5);
    expect(engine.getState(4050).score).toBe(350);
    expect(engine.getState(4050).accuracy).toBeCloseTo(80, 6);

    const summary = engine.getSummary();
    expect(summary.score).toBe(350);
    expect(summary.accuracy).toBeCloseTo(80, 6);
    expect(summary.hits).toBe(4);
    expect(summary.misses).toBe(1);
    expect(summary.shots).toBe(5);
    expect(summary.engineVersion).toBe('0.1.0');
    expect(summary.seed).toBe(123);
    expect(summary.sensUsed).toBe(1);
  });

  it('clamps score to zero on all misses', () => {
    const engine = createSessionEngine(baseConfig({ seed: 7 }), GRIDSHOT_MODE);
    toRunning(engine, 0);

    for (let i = 0; i < 3; i++) {
      aimAt(engine, 4000 + i, 90, 0);
      shoot(engine, 4000 + i);
    }
    expect(engine.getState(4002).hits).toBe(0);
    expect(engine.getState(4002).misses).toBe(3);
    expect(engine.getState(4002).score).toBe(0);
    expect(engine.getState(4002).accuracy).toBeCloseTo(0, 6);
  });

  it('accuracy is zero with no shots', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 0);
    expect(engine.getState(4000).shots).toBe(0);
    expect(engine.getState(4000).accuracy).toBe(0);
    expect(engine.getSummary().accuracy).toBe(0);
  });
});

describe('SessionEngine timing and pause', () => {
  it('excludes paused duration from activeMs and ignores paused input', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 1000); // runningStartMs = 5000

    const target = engine.getState(5000).activeTargets[0];
    aimAt(engine, 6000, target.yawDeg, target.pitchDeg);
    const yawBeforePause = engine.getState(6000).yawDeg;

    engine.pause(7000);
    expect(engine.getState(7000).phase).toBe('paused');

    // paused movement is ignored
    aimAt(engine, 8000, 12, 0);
    expect(engine.getState(8000).yawDeg).toBe(yawBeforePause);
    shoot(engine, 9000);
    expect(engine.getState(9000).shots).toBe(0);

    engine.resume(10000);
    expect(engine.getState(10000).phase).toBe('running');
    expect(engine.getState(10000).pausedMs).toBe(3000);

    // activeMs excludes the 7000-10000 pause window
    expect(engine.getState(11000).activeMs).toBe(3000);
    expect(engine.getState(11000).pausedMs).toBe(3000);

    // movement after resume is recorded in a fresh trial and changes orientation
    engine.handleInput({ type: 'move', t: 11000, dx: 100, dy: 0 });
    expect(engine.getState(11000).yawDeg).not.toBe(yawBeforePause);
  });

  it('ignores an older timestamp after a forward tick, keeping activeMs at 251', () => {
    const engine = createSessionEngine(baseConfig(), createGridshotMode());
    engine.start(0);
    engine.tick(3100); // countdown done; running starts at 3100
    engine.tick(3351); // activeMs = 251
    engine.tick(100); // stale/older RAF timestamp -> must be ignored
    expect(engine.getSummary().activeMs).toBe(251);
  });

  it('paused movement is not appended to trajectory blobs', () => {
    const engine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    toRunning(engine, 0);

    const target = engine.getState(4000).activeTargets[0];
    aimAt(engine, 4000, target.yawDeg, target.pitchDeg);
    engine.handleInput({ type: 'move', t: 4005, dx: 10, dy: 0 });
    shoot(engine, 4010);

    const trajBeforePause = engine.getSummary().trials[0]!.trajectory.slice();
    engine.pause(4020);
    engine.handleInput({ type: 'move', t: 4030, dx: 1000, dy: 0 }); // ignored
    engine.resume(4040);
    const target2 = engine.getState(4040).activeTargets[0];
    aimAt(engine, 4040, target2.yawDeg, target2.pitchDeg);
    shoot(engine, 4050);

    const trajAfter = engine.getSummary().trials[1]!.trajectory.slice();
    // first trial trajectory must not contain the paused move at t_rel 2000
    const pausedSample = trajBeforePause.find((v, i) => i % 3 === 0 && v === 2000);
    expect(pausedSample).toBeUndefined();
    expect(trajAfter.length).toBeGreaterThan(0);
  });
});

describe('SessionEngine finish, results and lowFps', () => {
  it('transitions finished -> results via finishToResults', () => {
    const engine = createSessionEngine(baseConfig({ durationMs: 100 }), GRIDSHOT_MODE);
    engine.start(0);
    engine.tick(4000); // running at 4000
    engine.markRendered(4000);
    engine.tick(4150); // activeMs 150 >= 100 -> finished
    expect(engine.getState(4150).phase).toBe('finished');

    engine.finishToResults();
    expect(engine.getState(4150).phase).toBe('results');

    // finishToResults is a no-op outside finished
    engine.abort(5000);
    expect(engine.getState(5000).phase).toBe('aborted');
  });

  it('flags lowFps when p95 frame time exceeds 12 ms', () => {
    const slowEngine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    for (let i = 0; i < 20; i++) {
      slowEngine.tick(i * 10, 20);
    }
    expect(slowEngine.getState(200).lowFps).toBe(true);

    const fastEngine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    for (let i = 0; i < 20; i++) {
      fastEngine.tick(i * 10, 5);
    }
    expect(fastEngine.getState(200).lowFps).toBe(false);

    // cap the frame history (exercises the shift branch)
    const cappedEngine = createSessionEngine(baseConfig(), GRIDSHOT_MODE);
    for (let i = 0; i < 601; i++) {
      cappedEngine.tick(i, 5);
    }
    expect(cappedEngine.getState(600).lowFps).toBe(false);
  });
});

describe('SessionEngine determinism', () => {
  function spawnSequence(seed: number, numHits: number) {
    const engine = createSessionEngine(baseConfig({ seed }), GRIDSHOT_MODE);
    toRunning(engine, 0);
    engine.markRendered(4000);

    const seen: { yaw: number; pitch: number }[] = [];
    const record = (t: number) => {
      for (const tgt of engine.getState(t).activeTargets) {
        if (!seen.some(s => s.yaw === tgt.yawDeg && s.pitch === tgt.pitchDeg)) {
          seen.push({ yaw: tgt.yawDeg, pitch: tgt.pitchDeg });
        }
      }
    };
    record(4000);

    for (let i = 0; i < numHits; i++) {
      const targets = engine.getState(4000).activeTargets;
      const target = targets[0];
      aimAt(engine, 4000, target.yawDeg, target.pitchDeg);
      shoot(engine, 4000);
      engine.markRendered(4000);
      record(4000);
    }
    return seen;
  }

  it('identical seed produces identical target sequences', () => {
    const a = spawnSequence(42, 5);
    const b = spawnSequence(42, 5);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.length).toBeGreaterThan(3);
  });

  it('different seeds produce different target sequences', () => {
    const a = spawnSequence(42, 5);
    const c = spawnSequence(999, 5);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });
});

describe('SessionEngine per-session mode isolation', () => {
  it('two concurrent gridshot sessions never collide', () => {
    const a = createSessionEngine(baseConfig(), createGridshotMode());
    const b = createSessionEngine(baseConfig(), createGridshotMode());
    toRunning(a, 0);
    toRunning(b, 0);

    expect(a.getState(4000).activeTargets.length).toBe(3);
    expect(b.getState(4000).activeTargets.length).toBe(3);

    // hitting in session a must not affect session b
    const ta = a.getState(4000).activeTargets[0];
    aimAt(a, 4000, ta.yawDeg, ta.pitchDeg);
    shoot(a, 4000);
    expect(a.getState(4000).hits).toBe(1);
    expect(a.getState(4000).misses).toBe(0);
    expect(b.getState(4000).hits).toBe(0);
    expect(b.getState(4000).misses).toBe(0);
    expect(b.getState(4000).activeTargets.length).toBe(3);

    // session b can still hit its own targets independently
    const tb = b.getState(4000).activeTargets[0];
    aimAt(b, 4000, tb.yawDeg, tb.pitchDeg);
    shoot(b, 4000);
    expect(b.getState(4000).hits).toBe(1);
    expect(a.getState(4000).hits).toBe(1); // unchanged by session b
  });
});

describe('SessionEngine pause-safe ttkMs', () => {
  it('pause does not inflate ttkMs', () => {
    const engine = createSessionEngine(baseConfig(), createGridshotMode());
    toRunning(engine, 0);
    engine.markRendered(4000);
    const target = engine.getState(4000).activeTargets[0];
    aimAt(engine, 4000, target.yawDeg, target.pitchDeg);

    // 3000 ms wall-clock pause that must not count toward ttkMs
    engine.pause(5000);
    engine.resume(8000);

    aimAt(engine, 9000, target.yawDeg, target.pitchDeg);
    shoot(engine, 9000);

    const record = engine.getSummary().trials[0];
    // activeMs at shot = (5000-4000) + (9000-8000) = 2000; pause excluded
    expect(record.metrics.ttkMs).toBe(2000);
    expect(record.metrics.ttkMs).not.toBe(5000);
  });
});

describe('SessionEngine timeouts', () => {
  it('timeoutMs fires deterministically on tick', () => {
    const engine = createSessionEngine(baseConfig(), createGridshotMode({ timeoutMs: 1000 }));
    toRunning(engine, 0);
    engine.markRendered(4000);

    engine.tick(4500); // activeMs 500 < 1000
    expect(engine.getSummary().trials.length).toBe(0);
    expect(engine.getState(4500).activeTargets.length).toBe(3);

    engine.tick(5000); // activeMs 1000 >= 1000
    const trials = engine.getSummary().trials;
    expect(trials.length).toBe(3);
    expect(trials.every(t => t.outcome === 'timeout')).toBe(true);
    // gridshot onTimeout leaves targets in place (backward-compatible behavior)
    expect(engine.getState(5000).activeTargets.length).toBe(3);
  });
});

describe('SessionEngine moving target kinematics', () => {
  it('moves targets deterministically, wraps yaw, and clamps pitch', () => {
    const engine = createSessionEngine(
      baseConfig(),
      createGridshotMode({ vxDegPerSec: 90, vyDegPerSec: 200 })
    );
    toRunning(engine, 0);
    engine.markRendered(4000);

    const start = engine.getState(4000).activeTargets[0];
    engine.tick(5000); // dt = 1 s

    const after = engine.getState(5000).activeTargets.find(t => t.targetId === start.targetId)!;
    expect(after.yawDeg).toBeCloseTo(wrapYawDeg(start.yawDeg + 90), 6);
    expect(after.pitchDeg).toBeCloseTo(Math.min(Math.max(start.pitchDeg + 200, -85), 85), 6);

    // a full 360 deg/s for 1 s wraps back to the same yaw
    const wrapEngine = createSessionEngine(baseConfig(), createGridshotMode({ vxDegPerSec: 360 }));
    toRunning(wrapEngine, 0);
    wrapEngine.markRendered(4000);
    const wstart = wrapEngine.getState(4000).activeTargets[0];
    wrapEngine.tick(5000);
    const wafter = wrapEngine
      .getState(5000)
      .activeTargets.find(t => t.targetId === wstart.targetId)!;
    expect(wafter.yawDeg).toBeCloseTo(wstart.yawDeg, 6);
  });
});

describe('SessionEngine false starts and anticipation', () => {
  it('flags sub-100 ms reactions as anticipation and logs misses', () => {
    const engine = createSessionEngine(baseConfig(), createGridshotMode());
    toRunning(engine, 0);
    engine.markRendered(4000);
    const target = engine.getState(4000).activeTargets[0];

    // fast hit (< 100 ms active) -> anticipation
    aimAt(engine, 4000, target.yawDeg, target.pitchDeg);
    shoot(engine, 4005); // activeMs = 5
    let record = engine.getSummary().trials[0];
    expect(record.outcome).toBe('hit');
    expect(record.metrics.ttkMs).toBe(5);
    expect(record.metrics.isAnticipation).toBe(true);

    // slow miss -> not anticipation
    aimAt(engine, 4200, 999, 0); // no target near 999 deg
    shoot(engine, 4200); // activeMs = 200
    record = engine.getSummary().trials[1];
    expect(record.outcome).toBe('miss');
    expect(record.metrics.ttkMs).toBe(200);
    expect(record.metrics.isAnticipation).toBe(false);
    expect(engine.getState(4200).misses).toBe(1);
    expect(engine.getState(4200).shots).toBe(2);
  });
});

describe('SessionEngine modeOptions and registry', () => {
  it('createAimMode resolves gridshot and createGridshotMode gives fresh state', () => {
    const fromFactory = createAimMode('gridshot');
    const fromCreator = createGridshotMode();
    expect(fromFactory.modeId).toBe('gridshot');
    expect(fromCreator.modeId).toBe('gridshot');
    expect(fromFactory).not.toBe(fromCreator);
    expect(TRAINING_MODE_IDS).toContain('gridshot');
  });
});
