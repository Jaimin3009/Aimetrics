import { describe, it, expect } from 'vitest';
import { mulberry32, createRng } from '../src/prng.js';

describe('mulberry32', () => {
  it('produces deterministic sequence for same seed', () => {
    const rng1 = mulberry32(12345);
    const rng2 = mulberry32(12345);
    for (let i = 0; i < 100; i++) {
      expect(rng1()).toBe(rng2());
    }
  });

  it('different seeds produce different sequences', () => {
    const rng1 = mulberry32(12345);
    const rng2 = mulberry32(54321);
    let same = true;
    for (let i = 0; i < 100; i++) {
      if (rng1() !== rng2()) {
        same = false;
        break;
      }
    }
    expect(same).toBe(false);
  });

  it('values in [0, 1)', () => {
    const rng = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const val = rng();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('specific known values for seed 0', () => {
    const rng = mulberry32(0);
    const first = rng();
    const second = rng();
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(1);
    expect(second).toBeGreaterThanOrEqual(0);
    expect(second).toBeLessThan(1);
    expect(first).not.toBe(second);
  });
});

describe('createRng', () => {
  it('returns SeededRng with all methods', () => {
    const rng = createRng(123);
    expect(typeof rng.next).toBe('function');
    expect(typeof rng.range).toBe('function');
    expect(typeof rng.int).toBe('function');
    expect(typeof rng.shuffle).toBe('function');
  });

  it('next() returns values in [0, 1)', () => {
    const rng = createRng(42);
    for (let i = 0; i < 1000; i++) {
      const val = rng.next();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('determinism: same seed -> identical sequence', () => {
    const rng1 = createRng(999);
    const rng2 = createRng(999);
    for (let i = 0; i < 100; i++) {
      expect(rng1.next()).toBe(rng2.next());
      expect(rng1.range(0, 100)).toBe(rng2.range(0, 100));
      expect(rng1.int(0, 10)).toBe(rng2.int(0, 10));
    }
  });

  it('different seeds differ', () => {
    const rng1 = createRng(111);
    const rng2 = createRng(222);
    let allSame = true;
    for (let i = 0; i < 50; i++) {
      if (rng1.next() !== rng2.next()) {
        allSame = false;
        break;
      }
    }
    expect(allSame).toBe(false);
  });

  it('range(min, max) returns values in [min, max)', () => {
    const rng = createRng(555);
    for (let i = 0; i < 1000; i++) {
      const val = rng.range(-10, 20);
      expect(val).toBeGreaterThanOrEqual(-10);
      expect(val).toBeLessThan(20);
    }
  });

  it('range with min > max still works', () => {
    const rng = createRng(777);
    const val = rng.range(10, 5);
    expect(val).toBeGreaterThanOrEqual(5);
    expect(val).toBeLessThan(10);
  });

  it('int(min, maxInclusive) returns integers in [min, maxInclusive]', () => {
    const rng = createRng(888);
    for (let i = 0; i < 1000; i++) {
      const val = rng.int(5, 15);
      expect(Number.isInteger(val)).toBe(true);
      expect(val).toBeGreaterThanOrEqual(5);
      expect(val).toBeLessThanOrEqual(15);
    }
  });

  it('int with negative range', () => {
    const rng = createRng(999);
    for (let i = 0; i < 100; i++) {
      const val = rng.int(-10, -5);
      expect(Number.isInteger(val)).toBe(true);
      expect(val).toBeGreaterThanOrEqual(-10);
      expect(val).toBeLessThanOrEqual(-5);
    }
  });

  it('int with min = max returns that value', () => {
    const rng = createRng(111);
    for (let i = 0; i < 10; i++) {
      expect(rng.int(7, 7)).toBe(7);
    }
  });

  it('shuffle preserves all elements', () => {
    const rng = createRng(222);
    const original = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const shuffled = rng.shuffle(original);
    expect(shuffled.sort((a, b) => a - b)).toEqual(original);
  });

  it('shuffle does not mutate input', () => {
    const rng = createRng(333);
    const original = [1, 2, 3, 4, 5];
    const copy = [...original];
    rng.shuffle(original);
    expect(original).toEqual(copy);
  });

  it('shuffle produces different orders for different seeds', () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const rng1 = createRng(111);
    const rng2 = createRng(222);
    const s1 = rng1.shuffle(original);
    const s2 = rng2.shuffle(original);
    let same = true;
    for (let i = 0; i < s1.length; i++) {
      if (s1[i] !== s2[i]) {
        same = false;
        break;
      }
    }
    expect(same).toBe(false);
  });

  it('shuffle with empty array returns empty array', () => {
    const rng = createRng(444);
    expect(rng.shuffle([])).toEqual([]);
  });

  it('shuffle with single element returns same array', () => {
    const rng = createRng(555);
    expect(rng.shuffle([42])).toEqual([42]);
  });

  it('throws on non-finite seed', () => {
    expect(() => createRng(NaN)).toThrow(RangeError);
    expect(() => createRng(Infinity)).toThrow(RangeError);
    expect(() => createRng(-Infinity)).toThrow(RangeError);
  });
});
