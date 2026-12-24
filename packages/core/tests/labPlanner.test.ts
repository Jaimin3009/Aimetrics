import { describe, expect, it } from 'vitest';
import { createLabPlan, DEFAULT_WEIGHTS, presetCandidates } from '../src/labPlanner.js';

interface Weights {
  flick: number;
  micro: number;
  stability: number;
  tracking: number;
  firstShot: number;
  consistency: number;
}

describe('presetCandidates', () => {
  describe('quick', () => {
    it('returns standard minus only the rounded current, keeping ±1 and ±2 steps', () => {
      expect(presetCandidates('quick', 0.1)).toEqual([0.08, 0.09, 0.11, 0.12]);
      expect(presetCandidates('quick', 0.01)).toEqual([0.02, 0.03, 0.04, 0.05]);
      expect(presetCandidates('quick', 0.02)).toEqual([0.01, 0.03, 0.04, 0.05]);
      expect(presetCandidates('quick', 0.15)).toEqual([0.13, 0.14, 0.16, 0.17]);
    });

    it('returns exactly four sorted ascending positive values', () => {
      for (const current of [0.01, 0.02, 0.1, 0.25, 0.5]) {
        const result = presetCandidates('quick', current);
        expect(result).toHaveLength(4);
        expect(result).toEqual([...result].sort((a, b) => a - b));
        expect(result.every(value => value > 0)).toBe(true);
      }
    });

    it('rounds current to the nearest hundredth before planning', () => {
      expect(presetCandidates('quick', 0.104)).toEqual(presetCandidates('quick', 0.1));
      expect(presetCandidates('quick', 0.106)).toEqual(presetCandidates('quick', 0.11));
    });
  });

  describe('standard', () => {
    it('returns five candidates including current', () => {
      expect(presetCandidates('standard', 0.1)).toEqual([0.08, 0.09, 0.1, 0.11, 0.12]);
    });

    it('includes the rounded current near zero', () => {
      expect(presetCandidates('standard', 0.01)).toEqual([0.01, 0.02, 0.03, 0.04, 0.05]);
    });

    it('is sorted ascending with five values', () => {
      const result = presetCandidates('standard', 0.3);
      expect(result).toHaveLength(5);
      expect(result).toEqual([...result].sort((a, b) => a - b));
    });
  });

  describe('full', () => {
    it('always returns 0.14 to 0.21 inclusive, independent of current', () => {
      const full = [0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21];
      expect(presetCandidates('full', 0.05)).toEqual(full);
      expect(presetCandidates('full', 0.5)).toEqual(full);
    });
  });

  describe('invalid current', () => {
    it.each([-1, -0.01, 0, NaN, Infinity, -Infinity])('rejects current %p', current => {
      expect(() => presetCandidates('quick', current as number)).toThrow();
      expect(() => presetCandidates('standard', current as number)).toThrow();
      expect(() => presetCandidates('full', current as number)).toThrow();
    });
  });
});

describe('createLabPlan', () => {
  const quickCandidates = [0.08, 0.09, 0.11, 0.12];
  const standardCandidates = [0.08, 0.09, 0.1, 0.11, 0.12];
  const fullCandidates = [0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21];

  const invalidCandidates = [
    [0.08, 0.08, 0.11, 0.12],
    [0.08, NaN, 0.11, 0.12],
    [0, 0.09, 0.11, 0.12],
    [-0.01, 0.09, 0.11, 0.12],
    [0.101, 0.09, 0.11, 0.12],
    [0.005, 0.09, 0.11, 0.12],
    [Infinity, 0.09, 0.11, 0.12],
  ];

  for (const candidates of invalidCandidates) {
    it(`rejects invalid candidates ${JSON.stringify(candidates)}`, () => {
      expect(() => createLabPlan('quick', candidates, 1)).toThrow(RangeError);
    });
  }

  for (const candidates of [[], [0.1]]) {
    it(`rejects fewer than 2 candidates ${JSON.stringify(candidates)}`, () => {
      expect(() => createLabPlan('quick', candidates, 1)).toThrow(RangeError);
    });
  }

  it('rejects more than 10 candidates', () => {
    const eleven = [0.1, 0.11, 0.12, 0.13, 0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2];
    expect(() => createLabPlan('full', eleven, 1)).toThrow(RangeError);
  });

  describe('return shape', () => {
    it('returns preset, candidates, seed, blind, weights, rounds, schedule, labelMap and roundSeeds', () => {
      const plan = createLabPlan('quick', quickCandidates, 42);
      expect(Object.keys(plan).sort()).toEqual([
        'blind',
        'candidates',
        'labelMap',
        'preset',
        'roundSeeds',
        'rounds',
        'schedule',
        'seed',
        'weights',
      ]);
      expect(plan.preset).toBe('quick');
      expect(plan.candidates).toEqual(quickCandidates);
      expect(plan.seed).toBe(42);
      expect(plan.blind).toBe(true);
      expect(plan.rounds).toBe(2);
      expect(Array.isArray(plan.schedule)).toBe(true);
      expect(Array.isArray(plan.roundSeeds)).toBe(true);
      expect(typeof plan.labelMap).toBe('object');
    });
  });

  describe('rounds by preset', () => {
    it('plans 2 rounds for Quick', () => {
      expect(createLabPlan('quick', quickCandidates, 1).rounds).toBe(2);
    });

    it('plans 3 rounds for Standard', () => {
      expect(createLabPlan('standard', standardCandidates, 1).rounds).toBe(3);
    });

    it('plans 3 rounds for Full', () => {
      expect(createLabPlan('full', fullCandidates, 1).rounds).toBe(3);
    });
  });

  describe('schedule', () => {
    it('has one row per round, each a permutation of the candidate indices', () => {
      const plan = createLabPlan('standard', standardCandidates, 7);
      expect(plan.schedule).toHaveLength(plan.rounds);
      for (const row of plan.schedule) {
        expect(row).toHaveLength(standardCandidates.length);
        expect([...row].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);
      }
    });

    it('maps every candidate index exactly once per round for Full', () => {
      const plan = createLabPlan('full', fullCandidates, 11);
      expect(plan.schedule).toHaveLength(3);
      for (const row of plan.schedule) {
        expect([...row].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      }
    });

    it('accepts the minimum of two candidates', () => {
      const plan = createLabPlan('quick', [0.1, 0.12], 3);
      expect(plan.rounds).toBe(2);
      expect(plan.schedule).toHaveLength(2);
      for (const row of plan.schedule) {
        expect([...row].sort((a, b) => a - b)).toEqual([0, 1]);
      }
    });

    it('is deterministic per seed', () => {
      const a = createLabPlan('full', fullCandidates, 99).schedule;
      const b = createLabPlan('full', fullCandidates, 99).schedule;
      expect(b).toEqual(a);
    });
  });

  describe('determinism and independence', () => {
    it('produces an identical plan for the same inputs', () => {
      const a = createLabPlan('standard', standardCandidates, 12345);
      const b = createLabPlan('standard', standardCandidates, 12345);
      expect(b).toEqual(a);
    });

    it('returns independent objects on every call', () => {
      const a = createLabPlan('standard', standardCandidates, 12345);
      const b = createLabPlan('standard', standardCandidates, 12345);
      expect(b).not.toBe(a);
      expect(b.schedule).not.toBe(a.schedule);
      expect(b.schedule[0]).not.toBe(a.schedule[0]);
      expect(b.roundSeeds).not.toBe(a.roundSeeds);
      expect(b.labelMap).not.toBe(a.labelMap);
      expect(b.weights).not.toBe(a.weights);
    });

    it('keeps an independent snapshot after the inputs are mutated', () => {
      const candidates = [...standardCandidates];
      const weights = { ...DEFAULT_WEIGHTS };
      const plan = createLabPlan('standard', candidates, 12345, true, weights);
      candidates.push(0.13);
      weights.flick = 999;
      expect(plan.candidates).toEqual(standardCandidates);
      expect(plan.candidates).not.toBe(candidates);
      expect(plan.weights).toEqual(DEFAULT_WEIGHTS);
      expect(plan.weights).not.toBe(weights);
    });
  });

  describe('blind mode', () => {
    it('defaults to blind on', () => {
      expect(createLabPlan('quick', quickCandidates, 1).blind).toBe(true);
      expect(createLabPlan('quick', quickCandidates, 1, true).blind).toBe(true);
    });

    it('can be switched off', () => {
      const plan = createLabPlan('quick', quickCandidates, 1, false);
      expect(plan.blind).toBe(false);
      expect(plan.labelMap).toEqual({});
    });
  });

  describe('label map', () => {
    it('saves a bijective letter-to-candidate mapping in blind mode', () => {
      const plan = createLabPlan('standard', standardCandidates, 7);
      const entries = Object.entries(plan.labelMap);
      expect(entries).toHaveLength(standardCandidates.length);
      for (const [label] of entries) {
        expect(/^[A-Z]$/.test(label)).toBe(true);
      }
      const values = entries.map(([, value]) => value);
      expect([...values].sort((a, b) => a - b)).toEqual(
        [...standardCandidates].sort((a, b) => a - b)
      );
      expect(new Set(values).size).toBe(values.length);
    });

    it('is deterministic per seed', () => {
      const a = createLabPlan('quick', quickCandidates, 555).labelMap;
      const b = createLabPlan('quick', quickCandidates, 555).labelMap;
      expect(b).toEqual(a);
    });
  });

  describe('round seeds', () => {
    it('returns one unique integer seed per round', () => {
      const plan = createLabPlan('standard', standardCandidates, 7);
      expect(plan.roundSeeds).toHaveLength(plan.rounds);
      for (const roundSeed of plan.roundSeeds) {
        expect(Number.isInteger(roundSeed)).toBe(true);
        expect(roundSeed).toBeGreaterThanOrEqual(0);
      }
      expect(new Set(plan.roundSeeds).size).toBe(plan.roundSeeds.length);
    });

    it('is deterministic per seed', () => {
      const a = createLabPlan('quick', quickCandidates, 31337).roundSeeds;
      const b = createLabPlan('quick', quickCandidates, 31337).roundSeeds;
      expect(b).toEqual(a);
    });

    it('differs when the seed differs', () => {
      const a = createLabPlan('quick', quickCandidates, 1).roundSeeds;
      const b = createLabPlan('quick', quickCandidates, 2).roundSeeds;
      expect(b).not.toEqual(a);
    });
  });

  describe('weights', () => {
    it('defines the exact default weights', () => {
      expect(DEFAULT_WEIGHTS).toEqual({
        flick: 20,
        micro: 20,
        stability: 25,
        tracking: 15,
        firstShot: 15,
        consistency: 5,
      });
      expect(Object.keys(DEFAULT_WEIGHTS)).toEqual([
        'flick',
        'micro',
        'stability',
        'tracking',
        'firstShot',
        'consistency',
      ]);
      const sum = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
      expect(sum).toBe(100);
      for (const value of Object.values(DEFAULT_WEIGHTS)) {
        expect(Number.isInteger(value) && value >= 0).toBe(true);
      }
    });

    it('uses DEFAULT_WEIGHTS when weights are omitted', () => {
      expect(createLabPlan('quick', quickCandidates, 1).weights).toEqual(DEFAULT_WEIGHTS);
    });

    it('accepts valid custom weights totaling 100', () => {
      const custom: Weights = {
        flick: 30,
        micro: 20,
        stability: 20,
        tracking: 10,
        firstShot: 10,
        consistency: 10,
      };
      const plan = createLabPlan('quick', quickCandidates, 1, true, custom);
      expect(plan.weights).toEqual(custom);
      expect(plan.weights).not.toBe(custom);
    });

    it.each([
      { flick: -5, micro: 25, stability: 25, tracking: 15, firstShot: 15, consistency: 5 },
      { flick: 20, micro: 20, stability: 25, tracking: 15, firstShot: 15, consistency: 101 },
      { flick: 20, micro: 20, stability: 25, tracking: 15, firstShot: 15, consistency: NaN },
    ])('rejects invalid weights %p', weights => {
      expect(() => createLabPlan('quick', quickCandidates, 1, true, weights as Weights)).toThrow(
        RangeError
      );
    });

    it('rejects extra weight keys', () => {
      const weights = { ...DEFAULT_WEIGHTS, bogus: 5 } as unknown as Weights;
      expect(() => createLabPlan('quick', quickCandidates, 1, true, weights)).toThrow(RangeError);
    });

    it('rejects missing weight keys', () => {
      const weights = { ...DEFAULT_WEIGHTS } as Record<string, number>;
      delete weights.consistency;
      expect(() => createLabPlan('quick', quickCandidates, 1, true, weights as Weights)).toThrow(
        RangeError
      );
    });
  });
});
