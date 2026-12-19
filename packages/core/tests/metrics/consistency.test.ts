import { describe, it, expect } from 'vitest';
import {
  computeBlockConsistency,
  computeCrossRoundConsistency,
} from '../../src/metrics/consistency.js';

describe('computeBlockConsistency', () => {
  it('TTK CV and error CV computed correctly', () => {
    const ttkValuesMs = [200, 220, 180, 210, 190];
    const normalizedErrors = [0.2, 0.3, 0.15, 0.25, 0.18];
    const result = computeBlockConsistency(ttkValuesMs, normalizedErrors);
    expect(result.ttkCv).toBeCloseTo(0.079, 2);
    expect(result.errorCv).toBeCloseTo(0.275, 2);
  });

  it('insufficient samples -> NaN', () => {
    const result1 = computeBlockConsistency([200], [0.2]);
    expect(result1.ttkCv).toBeNaN();
    expect(result1.errorCv).toBeNaN();

    const result2 = computeBlockConsistency([], []);
    expect(result2.ttkCv).toBeNaN();
    expect(result2.errorCv).toBeNaN();
  });

  it('all equal values -> CV = 0', () => {
    const result = computeBlockConsistency([200, 200, 200], [0.2, 0.2, 0.2]);
    expect(result.ttkCv).toBeCloseTo(0, 10);
    expect(result.errorCv).toBeCloseTo(0, 10);
  });
});

describe('computeCrossRoundConsistency', () => {
  it('round SD computed correctly', () => {
    const roundModuleScores = [70, 75, 68, 72, 74];
    const result = computeCrossRoundConsistency(roundModuleScores);
    expect(result.roundSd).toBeCloseTo(2.86, 1);
  });

  it('insufficient samples -> NaN', () => {
    const result1 = computeCrossRoundConsistency([70]);
    expect(result1.roundSd).toBeNaN();

    const result2 = computeCrossRoundConsistency([]);
    expect(result2.roundSd).toBeNaN();
  });

  it('all equal scores -> SD = 0', () => {
    const result = computeCrossRoundConsistency([70, 70, 70, 70]);
    expect(result.roundSd).toBe(0);
  });
});
