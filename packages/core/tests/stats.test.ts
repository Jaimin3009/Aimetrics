import { describe, it, expect } from 'vitest';
import {
  mean,
  variance,
  sd,
  se,
  median,
  mad,
  cv,
  spearman,
  robustZScore,
  robustNormalize,
  quantile,
} from '../src/stats.js';

describe('mean', () => {
  it('returns NaN for empty array', () => {
    expect(mean([])).toBeNaN();
  });
  it('computes mean correctly', () => {
    expect(mean([1, 2, 3, 4, 5])).toBe(3);
    expect(mean([10])).toBe(10);
    expect(mean([-2, -1, 0, 1, 2])).toBe(0);
    expect(mean([1.5, 2.5, 3.0])).toBeCloseTo(7 / 3, 10);
  });
});

describe('variance', () => {
  it('returns NaN for empty array', () => {
    expect(variance([])).toBeNaN();
  });
  it('returns NaN for sample variance with n < 2', () => {
    expect(variance([5], true)).toBeNaN();
  });
  it('returns 0 for population variance with n = 1', () => {
    expect(variance([5], false)).toBe(0);
  });
  it('computes sample variance correctly', () => {
    // [1, 2, 3] mean=2, sum((x-2)^2)=2, sample var=2/(3-1)=1
    expect(variance([1, 2, 3], true)).toBe(1);
    // [2, 4, 4, 4, 5, 5, 7, 9] mean=5, sum((x-5)^2)=32, sample var=32/7≈4.5714
    expect(variance([2, 4, 4, 4, 5, 5, 7, 9], true)).toBeCloseTo(32 / 7, 10);
  });
  it('computes population variance correctly', () => {
    // [1, 2, 3] mean=2, sum((x-2)^2)=2, pop var=2/3≈0.6667
    expect(variance([1, 2, 3], false)).toBeCloseTo(2 / 3, 10);
  });
  it('returns 0 for constant array (population)', () => {
    expect(variance([5, 5, 5, 5], false)).toBe(0);
  });
  it('returns 0 for constant array (sample, n>1)', () => {
    expect(variance([5, 5, 5, 5], true)).toBe(0);
  });
});

describe('sd', () => {
  it('returns NaN for empty array', () => {
    expect(sd([])).toBeNaN();
  });
  it('computes sample standard deviation', () => {
    // [1, 2, 3] sample var=1, sd=1
    expect(sd([1, 2, 3], true)).toBe(1);
    expect(sd([2, 4, 4, 4, 5, 5, 7, 9], true)).toBeCloseTo(Math.sqrt(32 / 7), 10);
  });
  it('computes population standard deviation', () => {
    expect(sd([1, 2, 3], false)).toBeCloseTo(Math.sqrt(2 / 3), 10);
  });
  it('returns 0 for constant array', () => {
    expect(sd([5, 5, 5], true)).toBe(0);
    expect(sd([5, 5, 5], false)).toBe(0);
  });
});

describe('se', () => {
  it('returns NaN for empty array', () => {
    expect(se([])).toBeNaN();
  });
  it('computes standard error correctly', () => {
    // [1, 2, 3] sd=1, n=3, se=1/sqrt(3)
    expect(se([1, 2, 3])).toBeCloseTo(1 / Math.sqrt(3), 10);
    // [10, 12, 23, 23, 16, 23, 21, 16] sample sd≈5.237, n=8, se≈1.852
    const vals = [10, 12, 23, 23, 16, 23, 21, 16];
    expect(se(vals)).toBeCloseTo(sd(vals, true) / Math.sqrt(8), 10);
  });
});

describe('median', () => {
  it('returns NaN for empty array', () => {
    expect(median([])).toBeNaN();
  });
  it('computes median for odd length', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([5, 1, 9, 3, 7])).toBe(5);
  });
  it('computes median for even length', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([10, 20])).toBe(15);
  });
  it('does not mutate input array', () => {
    const arr = [3, 1, 2];
    const original = [...arr];
    median(arr);
    expect(arr).toEqual(original);
  });
  it('handles unsorted input', () => {
    expect(median([9, 1, 5, 3, 7])).toBe(5);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
  it('single element returns that element', () => {
    expect(median([42])).toBe(42);
  });
});

describe('mad', () => {
  it('returns NaN for empty array', () => {
    expect(mad([])).toBeNaN();
  });
  it('computes MAD correctly', () => {
    // [1, 2, 3, 4, 5] median=3, deviations=[2,1,0,1,2], sorted=[0,1,1,2,2], median=1
    expect(mad([1, 2, 3, 4, 5])).toBe(1);
    // [1, 2, 3, 4] median=2.5, deviations=[1.5,0.5,0.5,1.5], sorted=[0.5,0.5,1.5,1.5], median=1.0
    expect(mad([1, 2, 3, 4])).toBe(1);
  });
  it('returns 0 for constant array', () => {
    expect(mad([5, 5, 5, 5])).toBe(0);
  });
  it('single element returns 0', () => {
    expect(mad([42])).toBe(0);
  });
});

describe('cv', () => {
  it('returns NaN for empty array', () => {
    expect(cv([])).toBeNaN();
  });
  it('returns NaN when mean is 0', () => {
    expect(cv([-1, 0, 1])).toBeNaN();
    expect(cv([0, 0, 0])).toBeNaN();
  });
  it('computes coefficient of variation correctly', () => {
    // [1, 2, 3] mean=2, sd=1, cv=0.5
    expect(cv([1, 2, 3])).toBeCloseTo(0.5, 10);
    // [10, 12, 23, 23, 16, 23, 21, 16] mean=18, sd≈5.237, cv≈0.291
    const vals = [10, 12, 23, 23, 16, 23, 21, 16];
    expect(cv(vals)).toBeCloseTo(sd(vals, true) / 18, 10);
  });
  it('handles negative mean (uses absolute value)', () => {
    // [-3, -2, -1] mean=-2, sd=1, cv=1/2=0.5
    expect(cv([-3, -2, -1])).toBeCloseTo(0.5, 10);
  });
  it('returns NaN for single element (sample sd NaN)', () => {
    expect(cv([5])).toBeNaN();
  });
});

describe('spearman', () => {
  it('throws RangeError for different lengths', () => {
    expect(() => spearman([1, 2, 3], [1, 2])).toThrow(RangeError);
    expect(() => spearman([], [1])).toThrow(RangeError);
  });
  it('returns NaN for n < 2', () => {
    expect(spearman([], [])).toBeNaN();
    expect(spearman([5], [5])).toBeNaN();
  });
  it('returns 1 for perfect positive monotonic', () => {
    expect(spearman([1, 2, 3, 4, 5], [10, 20, 30, 40, 50])).toBe(1);
    expect(spearman([5, 4, 3, 2, 1], [1, 2, 3, 4, 5])).toBe(-1);
    expect(spearman([1, 3, 5, 7, 9], [2, 4, 6, 8, 10])).toBe(1);
  });
  it('returns -1 for perfect negative monotonic', () => {
    expect(spearman([1, 2, 3, 4, 5], [50, 40, 30, 20, 10])).toBe(-1);
    expect(spearman([1, 2, 3, 4, 5], [5, 4, 3, 2, 1])).toBe(-1);
  });
  it('handles ties with average ranks', () => {
    // x = [1, 2, 2, 3], y = [1, 2, 2, 3]
    // ranks: x = [1, 2.5, 2.5, 4], y = [1, 2.5, 2.5, 4] -> correlation = 1
    expect(spearman([1, 2, 2, 3], [1, 2, 2, 3])).toBe(1);
    // x = [1, 1, 2, 2], y = [1, 1, 2, 2]
    expect(spearman([1, 1, 2, 2], [1, 1, 2, 2])).toBe(1);
  });
  it('returns NaN for constant series (zero variance in ranks)', () => {
    expect(spearman([5, 5, 5, 5], [1, 2, 3, 4])).toBeNaN();
    expect(spearman([1, 2, 3, 4], [5, 5, 5, 5])).toBeNaN();
    expect(spearman([5, 5, 5], [5, 5, 5])).toBeNaN();
  });
  it('computes correct value for known dataset', () => {
    // From known example: x=[1,2,3,4,5], y=[5,6,7,8,7] -> rho≈0.9
    const x = [1, 2, 3, 4, 5];
    const y = [5, 6, 7, 8, 7];
    const rho = spearman(x, y);
    expect(rho).toBeGreaterThan(0.8);
    expect(rho).toBeLessThan(1);
  });
});

describe('robustZScore', () => {
  it('uses MAD when MAD > 0', () => {
    // x=5, med=3, mad=1, fallbackSd=2 -> (5-3)/(1.4826*1) = 2/1.4826
    expect(robustZScore(5, 3, 1, 2)).toBeCloseTo(2 / 1.4826, 10);
  });
  it('falls back to sd when MAD = 0', () => {
    // x=5, med=3, mad=0, fallbackSd=2 -> (5-3)/2 = 1
    expect(robustZScore(5, 3, 0, 2)).toBe(1);
  });
  it('returns 0 when both MAD and fallbackSd are 0', () => {
    expect(robustZScore(5, 3, 0, 0)).toBe(0);
    expect(robustZScore(5, 5, 0, 0)).toBe(0);
  });
  it('handles negative values', () => {
    expect(robustZScore(-1, 0, 1, 1)).toBeCloseTo(-1 / 1.4826, 10);
  });
});

describe('robustNormalize', () => {
  it('returns empty array for empty input', () => {
    expect(robustNormalize([])).toEqual([]);
  });
  it('returns [50] for single element', () => {
    expect(robustNormalize([42])).toEqual([50]);
    expect(robustNormalize([0])).toEqual([50]);
    expect(robustNormalize([-100])).toEqual([50]);
  });
  it('returns all 50 for all equal values', () => {
    expect(robustNormalize([5, 5, 5, 5])).toEqual([50, 50, 50, 50]);
    expect(robustNormalize([0, 0, 0])).toEqual([50, 50, 50]);
  });
  it('normalizes normal spread correctly', () => {
    // [10, 20, 30, 40, 50] median=30, mad=10, sd(pop)=14.14
    // z = (x-30)/(1.4826*10) = (x-30)/14.826
    // 10: z=-1.349, score=50+15*(-1.349)=29.77 -> 29.77
    // 50: z=1.349, score=50+15*1.349=70.23 -> 70.23
    const result = robustNormalize([10, 20, 30, 40, 50]);
    expect(result[0]).toBeLessThan(50);
    expect(result[2]).toBeCloseTo(50, 5);
    expect(result[4]).toBeGreaterThan(50);
    expect(result[0]).toBeGreaterThan(0);
    expect(result[4]).toBeLessThan(100);
  });
  it('falls back to sd when MAD = 0 but values not all equal', () => {
    // This case is tricky since MAD=0 means all values equal to median
    // But if we have [1, 1, 1, 2] median=1, deviations=[0,0,0,1], sorted=[0,0,0,1], median=0 -> MAD=0
    // Actually MAD=0 only when >50% values equal median
    // So fallback is tested indirectly
    const result = robustNormalize([1, 1, 1, 2]);
    // Should not throw, should produce reasonable values
    expect(result).toHaveLength(4);
    expect(result.every(v => v >= 0 && v <= 100)).toBe(true);
  });
  it('lowerIsBetter flips direction', () => {
    const values = [10, 20, 30, 40, 50];
    const normal = robustNormalize(values, { lowerIsBetter: false });
    const inverted = robustNormalize(values, { lowerIsBetter: true });
    // For lowerIsBetter, smaller values should get higher scores
    expect(inverted[0]).toBeGreaterThan(normal[0]);
    expect(inverted[4]).toBeLessThan(normal[4]);
    // Median should still be 50
    expect(normal[2]).toBeCloseTo(50, 5);
    expect(inverted[2]).toBeCloseTo(50, 5);
  });
  it('clips to [0, 100] for extreme outliers', () => {
    // Dataset with MAD=25, median=50: -200 is 6.74 MAD units below -> z=-6.74 -> score=-51 -> clips to 0
    // 1000000 is 26975 MAD units above -> clips to 100
    const result = robustNormalize([-200, 0, 0, 0, 50, 50, 50, 50, 50, 1000000]);
    expect(Math.min(...result)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...result)).toBeLessThanOrEqual(100);
    expect(result).toContain(0);
    expect(result).toContain(100);
  });
  it('two elements produces symmetric scores around 50', () => {
    const result = robustNormalize([10, 20]);
    expect(result[0] + result[1]).toBeCloseTo(100, 5);
  });
});

describe('quantile', () => {
  it('returns NaN for empty array', () => {
    expect(quantile([], 0.5)).toBeNaN();
  });
  it('returns min for q <= 0', () => {
    expect(quantile([3, 1, 2], 0)).toBe(1);
    expect(quantile([3, 1, 2], -0.5)).toBe(1);
  });
  it('returns max for q >= 1', () => {
    expect(quantile([3, 1, 2], 1)).toBe(3);
    expect(quantile([3, 1, 2], 1.5)).toBe(3);
  });
  it('returns NaN for non-finite q', () => {
    expect(quantile([1, 2, 3], NaN)).toBeNaN();
    expect(quantile([1, 2, 3], Infinity)).toBeNaN();
  });
  it('p0 returns min', () => {
    expect(quantile([10, 20, 30, 40, 50], 0)).toBe(10);
  });
  it('p50 equals median', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
  });
  it('p100 returns max', () => {
    expect(quantile([10, 20, 30, 40, 50], 1)).toBe(50);
  });
  it('p95 with linear interpolation', () => {
    // [1,2,3,4,5,6,7,8,9,10] n=10, pos=0.95*9=8.55, between index 8 (9) and 9 (10)
    // weight=0.55 -> 9*0.45 + 10*0.55 = 4.05 + 5.5 = 9.55
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.95)).toBeCloseTo(9.55, 10);
  });
  it('p25 (Q1) and p75 (Q3)', () => {
    // [1,2,3,4,5,6,7,8] n=8
    // Q1: pos=0.25*7=1.75 -> between 2 and 3, weight=0.75 -> 2*0.25+3*0.75=2.75
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8], 0.25)).toBeCloseTo(2.75, 10);
    // Q3: pos=0.75*7=5.25 -> between 6 and 7, weight=0.25 -> 6*0.75+7*0.25=6.25
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8], 0.75)).toBeCloseTo(6.25, 10);
  });
  it('single element returns that element for any q in (0,1)', () => {
    expect(quantile([42], 0.5)).toBe(42);
    expect(quantile([42], 0.25)).toBe(42);
    expect(quantile([42], 0.95)).toBe(42);
  });
  it('handles unsorted input', () => {
    expect(quantile([9, 1, 5, 3, 7], 0.5)).toBe(5);
  });
});
