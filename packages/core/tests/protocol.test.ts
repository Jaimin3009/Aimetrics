import { describe, it, expect } from 'vitest';
import {
  williamsDesign,
  blockOrderForRound,
  generateBlockSchedule,
  fatigueCheck,
} from '../src/protocol.js';

describe('williamsDesign', () => {
  it('throws for n < 2', () => {
    expect(() => williamsDesign(1)).toThrow(RangeError);
    expect(() => williamsDesign(0)).toThrow(RangeError);
    expect(() => williamsDesign(-1)).toThrow(RangeError);
  });

  it('throws for non-integer n', () => {
    expect(() => williamsDesign(2.5)).toThrow(RangeError);
  });

  it('n=2: 2 rows, each candidate in each position once', () => {
    const d = williamsDesign(2);
    expect(d.length).toBe(2);
    expect(d[0]).toEqual([0, 1]);
    expect(d[1]).toEqual([1, 0]);
    checkBalance(d, 2);
  });

  it('n=3: 6 rows (design + reverse), each candidate in each position twice', () => {
    const d = williamsDesign(3);
    expect(d.length).toBe(6);
    checkBalance(d, 3);
  });

  it('n=4: 4 rows, standard Williams', () => {
    const d = williamsDesign(4);
    expect(d.length).toBe(4);
    checkBalance(d, 4);
  });

  it('n=5: 10 rows', () => {
    const d = williamsDesign(5);
    expect(d.length).toBe(10);
    checkBalance(d, 5);
  });

  it('n=6: 6 rows', () => {
    const d = williamsDesign(6);
    expect(d.length).toBe(6);
    checkBalance(d, 6);
  });

  it('n=7: 14 rows', () => {
    const d = williamsDesign(7);
    expect(d.length).toBe(14);
    checkBalance(d, 7);
  });

  it('n=8: 8 rows', () => {
    const d = williamsDesign(8);
    expect(d.length).toBe(8);
    checkBalance(d, 8);
  });

  it('each row is a permutation of 0..n-1', () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      const d = williamsDesign(n);
      for (const row of d) {
        const sorted = [...row].sort((a, b) => a - b);
        expect(sorted).toEqual(Array.from({ length: n }, (_, i) => i));
      }
    }
  });
});

function checkBalance(design: number[][], n: number) {
  const rows = design.length;
  const positions = Array.from({ length: n }, () => Array(n).fill(0));
  for (const row of design) {
    for (let pos = 0; pos < n; pos++) {
      positions[row[pos]][pos]++;
    }
  }
  const expectedPerPosition = rows / n;
  for (let cand = 0; cand < n; cand++) {
    for (let pos = 0; pos < n; pos++) {
      expect(positions[cand][pos]).toBe(expectedPerPosition);
    }
  }

  const pairs = Array.from({ length: n }, () => Array(n).fill(0));
  for (const row of design) {
    for (let i = 0; i < n - 1; i++) {
      const a = row[i];
      const b = row[i + 1];
      if (a !== b) {
        pairs[a][b]++;
      }
    }
  }
  const expectedPairs = (rows * (n - 1)) / (n * (n - 1));
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      if (a !== b) {
        expect(pairs[a][b]).toBe(expectedPairs);
      }
    }
  }
}

describe('blockOrderForRound', () => {
  it('returns correct row for round', () => {
    const design = [
      [0, 1, 2],
      [1, 2, 0],
      [2, 0, 1],
    ];
    expect(blockOrderForRound(design, 0)).toEqual([0, 1, 2]);
    expect(blockOrderForRound(design, 1)).toEqual([1, 2, 0]);
    expect(blockOrderForRound(design, 2)).toEqual([2, 0, 1]);
    expect(blockOrderForRound(design, 3)).toEqual([0, 1, 2]);
    expect(blockOrderForRound(design, 4)).toEqual([1, 2, 0]);
  });

  it('empty design returns empty array', () => {
    expect(blockOrderForRound([], 0)).toEqual([]);
  });
});

describe('generateBlockSchedule', () => {
  it('throws for < 2 candidates', () => {
    expect(() => generateBlockSchedule([0.5], 3, 123)).toThrow(RangeError);
  });

  it('returns schedule with correct length', () => {
    const candidates = [0.14, 0.15, 0.16, 0.17];
    const { schedule } = generateBlockSchedule(candidates, 3, 42);
    expect(schedule.length).toBe(3);
    for (const row of schedule) {
      expect(row.length).toBe(4);
    }
  });

  it('blind labels are deterministic with same seed', () => {
    const candidates = [0.14, 0.15, 0.16, 0.17];
    const r1 = generateBlockSchedule(candidates, 3, 42);
    const r2 = generateBlockSchedule(candidates, 3, 42);
    expect(r1.labelMap).toEqual(r2.labelMap);
    expect(r1.schedule).toEqual(r2.schedule);
  });

  it('different seeds produce different label maps (usually)', () => {
    const candidates = [0.14, 0.15, 0.16, 0.17];
    const r1 = generateBlockSchedule(candidates, 3, 42);
    const r2 = generateBlockSchedule(candidates, 3, 43);
    expect(r1.labelMap).not.toEqual(r2.labelMap);
  });

  it('labelMap maps each label to a unique candidate', () => {
    const candidates = [0.14, 0.15, 0.16, 0.17];
    const { labelMap } = generateBlockSchedule(candidates, 3, 42);
    const values = Object.values(labelMap);
    expect(new Set(values).size).toBe(candidates.length);
    for (const v of values) {
      expect(candidates).toContain(v);
    }
  });

  it('schedule uses williamsDesign rows', () => {
    const candidates = [0.14, 0.15, 0.16, 0.17];
    const { schedule } = generateBlockSchedule(candidates, 4, 42);
    const design = williamsDesign(4);
    for (let r = 0; r < 4; r++) {
      expect(schedule[r]).toEqual(design[r]);
    }
  });
});

describe('fatigueCheck', () => {
  it('flags when |rho| > 0.7', () => {
    const indices = [0, 1, 2, 3, 4];
    const composites = [50, 55, 60, 65, 70];
    const result = fatigueCheck(indices, composites);
    expect(result.flagged).toBe(true);
    expect(Math.abs(result.rho)).toBeGreaterThan(0.7);
    expect(result.message).toBe('possible practice or fatigue effect');
  });

  it('flags negative correlation > 0.7', () => {
    const indices = [0, 1, 2, 3, 4];
    const composites = [70, 65, 60, 55, 50];
    const result = fatigueCheck(indices, composites);
    expect(result.flagged).toBe(true);
    expect(result.rho).toBeLessThan(-0.7);
  });

  it('does not flag flat line', () => {
    const indices = [0, 1, 2, 3, 4];
    const composites = [60, 60, 60, 60, 60];
    const result = fatigueCheck(indices, composites);
    expect(result.flagged).toBe(false);
    expect(result.rho).toBe(0);
  });

  it('does not flag weak correlation', () => {
    const indices = [0, 1, 2, 3, 4];
    const composites = [60, 62, 58, 61, 59];
    const result = fatigueCheck(indices, composites);
    expect(result.flagged).toBe(false);
    expect(Math.abs(result.rho)).toBeLessThanOrEqual(0.7);
  });

  it('handles mismatched lengths gracefully', () => {
    const result = fatigueCheck([0, 1, 2], [50, 60]);
    expect(result.flagged).toBe(false);
    expect(result.rho).toBe(0);
  });

  it('handles single element gracefully', () => {
    const result = fatigueCheck([0], [50]);
    expect(result.flagged).toBe(false);
    expect(result.rho).toBe(0);
  });
});
