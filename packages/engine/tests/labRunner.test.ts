import { describe, expect, test } from 'vitest';
import { createLabPlan } from '@valo-sens-lab/core';
import type { LabPlan } from '@valo-sens-lab/core';
import type { LabStep } from '../src/labRunner.js';
import { advance, startRun, stepFor, type LabRunState } from '../src/labRunner.js';

const plan: LabPlan = createLabPlan('quick', [0.15, 0.17], 42);
const SEEDS: number[] = [42, 42, 43, 43];
const SENS: number[] = [0.15, 0.17, 0.17, 0.15];
const BLOCKS = 4;
const STEPS = 66;

const KINDS = [
  'practice',
  ...Array(20).fill('flick'),
  ...Array(20).fill('micro'),
  ...Array(3).fill('stability'),
  ...Array(2).fill('tracking'),
  ...Array(20).fill('headshot'),
];

function finishStep(state: LabRunState): LabRunState {
  const s = stepFor(state)!;
  let n = advance(state, { type: 'finish', elapsedMs: s.durationMs });
  if (n.phase === 'rest') {
    n = advance(n, { type: 'rest', elapsedMs: 10000 });
    n = advance(n, { type: 'skip' });
  }
  return n;
}

function toRest(): LabRunState {
  let st = startRun(plan);
  for (let i = 0; i < STEPS; i++)
    st = advance(st, { type: 'finish', elapsedMs: stepFor(st)!.durationMs });
  return st;
}

describe('labRunner', () => {
  test('initial state is active and JSON-safe', () => {
    const st = startRun(plan);
    expect(st.phase).toBe('active');
    expect(st.blockIndex).toBe(0);
    expect(st.stepIndex).toBe(0);
    expect(st.restMs).toBe(0);
    expect(JSON.parse(JSON.stringify(st))).toEqual(st);
  });

  test('4 blocks of 66 steps: order, seed, sens, record', () => {
    let st = startRun(plan);
    for (let b = 0; b < BLOCKS; b++) {
      for (let i = 0; i < STEPS; i++) {
        const s = stepFor(st)!;
        expect(s.kind).toBe(KINDS[i]);
        expect(s.blockIndex).toBe(b);
        expect(s.stepIndex).toBe(i);
        expect(s.seed).toBe(SEEDS[b]);
        expect(s.sens).toBe(SENS[b]);
        expect(s.record).toBe(i !== 0);
        st = finishStep(st);
      }
      if (b < BLOCKS - 1) {
        expect(st.phase).toBe('active');
        expect(st.blockIndex).toBe(b + 1);
        expect(st.stepIndex).toBe(0);
      }
    }
    expect(st.phase).toBe('completed');
    expect(st.blockIndex).toBe(BLOCKS);
    expect(stepFor(st)).toBeNull();
  });

  test('264 finishes, three inter-block rests, no rest after last', () => {
    let st = startRun(plan);
    let n = 0;
    while (st.phase === 'active') {
      st = finishStep(st);
      n++;
    }
    expect(n).toBe(BLOCKS * STEPS);
    expect(st.phase).toBe('completed');
  });

  test('mode-specific parameters across one block', () => {
    let st = startRun(plan);
    const flickSizes: string[] = [];
    const flickBands: string[] = [];
    const microSizes: string[] = [];
    const headshotDistances: string[] = [];
    for (let i = 0; i < STEPS; i++) {
      const s = stepFor(st)!;
      expect(s.blockIndex).toBe(0);
      expect(s.stepIndex).toBe(i);
      expect(s.seed).toBe(SEEDS[0]);
      expect(s.sens).toBe(SENS[0]);
      expect(s.record).toBe(i !== 0);
      if (i === 0) {
        expect(s.kind).toBe('practice');
        const p = s as Extract<LabStep, { kind: 'practice' }>;
        expect(p.distanceBand).toBe('short');
        expect(p.size).toBe('M');
        expect(p.direction).toBe('any');
        expect(s.durationMs).toBe(8000);
      } else if (i <= 20) {
        expect(s.kind).toBe('flick');
        const f = s as Extract<LabStep, { kind: 'flick' }>;
        expect(f.direction).toBe('any');
        expect(['M', 'S']).toContain(f.size);
        expect(['short', 'medium', 'long']).toContain(f.distanceBand);
        flickSizes.push(f.size);
        flickBands.push(f.distanceBand);
      } else if (i <= 40) {
        expect(s.kind).toBe('micro');
        const m = s as Extract<LabStep, { kind: 'micro' }>;
        expect(['XS', 'S']).toContain(m.size);
        expect(m.clusterRadiusDeg).toBe(6);
        microSizes.push(m.size);
      } else if (i <= 43) {
        expect(s.kind).toBe('stability');
        const t = s as Extract<LabStep, { kind: 'stability' }>;
        expect(t.distance).toBe('head15m');
        expect(s.durationMs).toBe(5000);
      } else if (i <= 45) {
        expect(s.kind).toBe('tracking');
        const k = s as Extract<LabStep, { kind: 'tracking' }>;
        expect(k.speed).toBe('medium');
        expect(k.radiusDeg).toBe(0.9);
        expect(s.durationMs).toBe(10000);
      } else {
        expect(s.kind).toBe('headshot');
        const h = s as Extract<LabStep, { kind: 'headshot' }>;
        expect(['5m', '15m', '30m']).toContain(h.distance);
        headshotDistances.push(h.distance);
      }
      st = finishStep(st);
    }
    expect(flickSizes.filter(x => x === 'M')).toHaveLength(10);
    expect(flickSizes.filter(x => x === 'S')).toHaveLength(10);
    expect([...new Set(flickBands)]).toEqual(['short', 'medium', 'long']);
    expect(microSizes.filter(x => x === 'XS')).toHaveLength(10);
    expect(microSizes.filter(x => x === 'S')).toHaveLength(10);
    expect([...new Set(headshotDistances)]).toEqual(['5m', '15m', '30m']);
  });

  test('durations: practice 8000, stability 5000, tracking 10000, untimed = 0', () => {
    let st = startRun(plan);
    expect(stepFor(st)).toMatchObject({ kind: 'practice', durationMs: 8000, record: false });
    for (let i = 0; i < 41; i++) st = finishStep(st);
    for (let i = 41; i <= 43; i++) {
      expect(stepFor(st)).toMatchObject({ kind: 'stability', durationMs: 5000 });
      st = finishStep(st);
    }
    for (let i = 44; i <= 45; i++) {
      expect(stepFor(st)).toMatchObject({ kind: 'tracking', durationMs: 10000 });
      st = finishStep(st);
    }
    expect(stepFor(st)!.durationMs).toBe(0);
  });

  test('finish requires full duration; nonfinite, negative and invalid no-op', () => {
    const st = startRun(plan);
    const s = stepFor(st)!;
    expect(advance(st, { type: 'finish', elapsedMs: s.durationMs - 1 })).toEqual(st);
    expect(advance(st, { type: 'finish', elapsedMs: -1 })).toEqual(st);
    expect(advance(st, { type: 'finish', elapsedMs: NaN })).toEqual(st);
    expect(advance(st, { type: 'finish', elapsedMs: Infinity })).toEqual(st);
    expect(advance(st, { type: 'bogus' } as never)).toEqual(st);
    expect(stepFor(st)!.stepIndex).toBe(0);
  });

  test('rest boundaries 9999/10000 and 19999/20000', () => {
    let st = toRest();
    expect(st.phase).toBe('rest');
    expect(st.restMs).toBe(0);
    expect(advance(st, { type: 'skip' })).toEqual(st);
    st = advance(st, { type: 'rest', elapsedMs: 9999 });
    expect(advance(st, { type: 'skip' })).toEqual(st);
    st = advance(st, { type: 'rest', elapsedMs: 1 });
    st = advance(st, { type: 'skip' });
    expect(st.phase).toBe('active');

    st = toRest();
    st = advance(st, { type: 'rest', elapsedMs: 19999 });
    expect(st.phase).toBe('rest');
    st = advance(st, { type: 'skip' });
    expect(st.phase).toBe('active');

    st = toRest();
    st = advance(st, { type: 'rest', elapsedMs: 19999 });
    st = advance(st, { type: 'rest', elapsedMs: 1 });
    expect(st.phase).toBe('active');
    expect(st.restMs).toBe(0);
  });

  test('negative rest is a no-op', () => {
    const st = toRest();
    expect(advance(st, { type: 'rest', elapsedMs: -1 })).toEqual(st);
    expect(st.phase).toBe('rest');
    expect(st.restMs).toBe(0);
  });

  test('pause/resume preserve progress and survive JSON round trip', () => {
    let st = advance(startRun(plan), { type: 'pause' });
    expect(st.phase).toBe('paused');
    expect(stepFor(st)).toBeNull();
    st = advance(st, { type: 'resume' });
    expect(st.phase).toBe('active');
    expect(
      advance(JSON.parse(JSON.stringify(advance(startRun(plan), { type: 'pause' }))), {
        type: 'resume',
      }).phase
    ).toBe('active');
    let r = toRest();
    r = advance(r, { type: 'rest', elapsedMs: 4000 });
    r = advance(r, { type: 'pause' });
    expect(r.restMs).toBe(4000);
    r = advance(r, { type: 'resume' });
    expect(r.phase).toBe('rest');
    expect(r.restMs).toBe(4000);
  });

  test('abandon is terminal', () => {
    let st = toRest();
    st = advance(st, { type: 'abandon' });
    expect(st.phase).toBe('abandoned');
    expect(stepFor(st)).toBeNull();
    expect(advance(st, { type: 'finish', elapsedMs: 99999 })).toEqual(st);
    expect(advance(advance(startRun(plan), { type: 'pause' }), { type: 'abandon' }).phase).toBe(
      'abandoned'
    );
  });
});
