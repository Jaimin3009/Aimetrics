import { describe, expect, it } from 'vitest';
import { presetCandidates } from '../src/labPlanner.js';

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
