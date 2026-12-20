import { describe, it, expect } from 'vitest';
import {
  analyzeIdleNoise,
  measuredDpiFromSwipe,
  analyzeSwipeDistance,
  analyzeAccelerationCheck,
  analyzeEventRate,
  analyzeMovementSmoothness,
  ACCELERATION_WARNING,
  SWIPE_DEVIATION_THRESHOLD_PCT,
} from '../src/calibration.js';

const dpi = 800;
const distanceCm = 10;
const countsFor800Dpi = dpi * (distanceCm / 2.54);

describe('analyzeIdleNoise', () => {
  it('zero counts -> countsPerSec 0, hasNoise false', () => {
    const result = analyzeIdleNoise([], 3000);
    expect(result.totalCountsX).toBe(0);
    expect(result.totalCountsY).toBe(0);
    expect(result.totalCounts).toBe(0);
    expect(result.countsPerSec).toBe(0);
    expect(result.hasNoise).toBe(false);
  });

  it('non-zero drift counts -> exact countsPerSec, hasNoise true', () => {
    const moves = [
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 3, dy: 4 },
    ];
    const result = analyzeIdleNoise(moves, 2000);
    expect(result.totalCountsX).toBe(4);
    expect(result.totalCountsY).toBe(5);
    expect(result.totalCounts).toBe(7); // hypot(1,0) + hypot(0,1) + hypot(3,4)
    expect(result.countsPerSec).toBe(3.5); // 7 counts / 2 s
    expect(result.hasNoise).toBe(true);
  });

  it('zero duration -> countsPerSec 0, no division by zero', () => {
    const result = analyzeIdleNoise([{ dx: 5, dy: 0 }], 0);
    expect(result.totalCounts).toBe(5);
    expect(result.countsPerSec).toBe(0);
    expect(result.hasNoise).toBe(true);
  });
});

describe('measuredDpiFromSwipe', () => {
  it('exact 800 DPI on 10 cm', () => {
    expect(measuredDpiFromSwipe(countsFor800Dpi, distanceCm)).toBeCloseTo(800, 6);
  });

  it('zero counts on positive distance -> 0 DPI', () => {
    expect(measuredDpiFromSwipe(0, 10)).toBe(0);
  });

  it('rejects distanceCm <= 0', () => {
    expect(() => measuredDpiFromSwipe(100, 0)).toThrow(RangeError);
    expect(() => measuredDpiFromSwipe(100, -5)).toThrow(RangeError);
  });

  it('rejects counts < 0', () => {
    expect(() => measuredDpiFromSwipe(-1, 10)).toThrow(RangeError);
  });

  it('rejects non-finite inputs', () => {
    expect(() => measuredDpiFromSwipe(NaN, 10)).toThrow(RangeError);
    expect(() => measuredDpiFromSwipe(100, Infinity)).toThrow(RangeError);
    expect(() => measuredDpiFromSwipe(100, '10' as unknown as number)).toThrow(RangeError);
  });
});

describe('analyzeSwipeDistance', () => {
  it('exact 800 DPI -> 0% deviation, no adjustment', () => {
    const reps = [
      { distanceCm: 10, counts: countsFor800Dpi },
      { distanceCm: 10, counts: countsFor800Dpi },
      { distanceCm: 10, counts: countsFor800Dpi },
    ];
    const result = analyzeSwipeDistance(dpi, reps);
    expect(result.meanMeasuredDpi).toBeCloseTo(800, 6);
    expect(result.deviationPct).toBeCloseTo(0, 6);
    expect(result.needsScaleAdjustment).toBe(false);
    expect(result.suggestedCountScale).toBe(1);
    expect(result.warning).toBeNull();
    expect(result.reps.length).toBe(3);
  });

  it('10% high measured DPI -> adjustment suggested with scale entered/mean', () => {
    const counts880 = 880 * (distanceCm / 2.54);
    const reps = [
      { distanceCm: 10, counts: counts880 },
      { distanceCm: 10, counts: counts880 },
    ];
    const result = analyzeSwipeDistance(dpi, reps);
    expect(result.meanMeasuredDpi).toBeCloseTo(880, 6);
    expect(result.deviationPct).toBeCloseTo(10, 6);
    expect(result.needsScaleAdjustment).toBe(true);
    expect(result.suggestedCountScale).toBeCloseTo(dpi / 880, 6);
    expect(result.warning).not.toBeNull();
  });

  it('within 5% (3.75%) -> no adjustment', () => {
    const counts830 = 830 * (distanceCm / 2.54);
    const reps = [{ distanceCm: 10, counts: counts830 }];
    const result = analyzeSwipeDistance(dpi, reps);
    expect(result.deviationPct).toBeCloseTo(3.75, 6);
    expect(result.needsScaleAdjustment).toBe(false);
    expect(result.suggestedCountScale).toBe(1);
  });

  it('threshold is 5% per spec', () => {
    expect(SWIPE_DEVIATION_THRESHOLD_PCT).toBe(5);
  });

  it('rejects enteredDpi <= 0', () => {
    expect(() => analyzeSwipeDistance(0, [{ distanceCm: 10, counts: 100 }])).toThrow(RangeError);
    expect(() => analyzeSwipeDistance(-100, [{ distanceCm: 10, counts: 100 }])).toThrow(RangeError);
  });

  it('rejects rep distanceCm <= 0 and counts < 0', () => {
    expect(() => analyzeSwipeDistance(dpi, [{ distanceCm: 0, counts: 100 }])).toThrow(RangeError);
    expect(() => analyzeSwipeDistance(dpi, [{ distanceCm: 10, counts: -1 }])).toThrow(RangeError);
  });

  it('rejects non-finite and empty reps', () => {
    expect(() => analyzeSwipeDistance(NaN, [{ distanceCm: 10, counts: 100 }])).toThrow(RangeError);
    expect(() => analyzeSwipeDistance(dpi, [])).toThrow(RangeError);
  });
});

describe('analyzeAccelerationCheck', () => {
  it('<= 3% difference is not flagged', () => {
    const result = analyzeAccelerationCheck([100, 100, 100], [103, 103, 103]);
    expect(result.slowMean).toBe(100);
    expect(result.fastMean).toBe(103);
    expect(result.diffPct).toBeCloseTo(3, 6);
    expect(result.flagged).toBe(false);
    expect(result.warning).toBeNull();
  });

  it('identical means -> diffPct 0, not flagged', () => {
    const result = analyzeAccelerationCheck([100, 100, 100], [100, 100, 100]);
    expect(result.diffPct).toBe(0);
    expect(result.flagged).toBe(false);
  });

  it('> 3% difference flagged with exact Windows warning', () => {
    const result = analyzeAccelerationCheck([100, 100, 100], [104, 104, 104]);
    expect(result.diffPct).toBeCloseTo(4, 6);
    expect(result.flagged).toBe(true);
    expect(result.warning).toBe(ACCELERATION_WARNING);
    expect(result.warning).toBe(
      "possible pointer acceleration or smoothing; disable 'Enhance pointer precision' in Windows."
    );
  });

  it('zero slow mean is handled safely (no division by zero)', () => {
    const result = analyzeAccelerationCheck([0, 0, 0], [50, 50, 50]);
    expect(result.slowMean).toBe(0);
    expect(result.diffPct).toBe(0);
    expect(result.flagged).toBe(false);
  });
});

describe('analyzeEventRate', () => {
  it('1 ms deltas -> 1000 Hz', () => {
    const timestamps = [0, 1, 2, 3, 4, 5];
    const result = analyzeEventRate(timestamps);
    expect(result.medianIntervalMs).toBe(1);
    expect(result.estimatedEventRateHz).toBe(1000);
    expect(result.sampleCount).toBe(5);
    expect(result.note).toBe('Browser estimate, not a hardware polling-rate reading');
  });

  it('8 ms deltas -> 125 Hz', () => {
    const timestamps = [0, 8, 16, 24, 32];
    const result = analyzeEventRate(timestamps);
    expect(result.medianIntervalMs).toBe(8);
    expect(result.estimatedEventRateHz).toBe(125);
    expect(result.sampleCount).toBe(4);
  });

  it('irregular intervals -> median of positive deltas only', () => {
    const timestamps = [0, 4, 4, 12, 20]; // deltas: 4, 0(skip), 8, 8 -> median of [4,8,8] = 8
    const result = analyzeEventRate(timestamps);
    expect(result.medianIntervalMs).toBe(8);
    expect(result.estimatedEventRateHz).toBe(125);
    expect(result.sampleCount).toBe(3);
  });

  it('empty -> sampleCount 0, rate 0, median 0', () => {
    const result = analyzeEventRate([]);
    expect(result.sampleCount).toBe(0);
    expect(result.medianIntervalMs).toBe(0);
    expect(result.estimatedEventRateHz).toBe(0);
    expect(result.note).toBe('Browser estimate, not a hardware polling-rate reading');
  });
});

describe('analyzeMovementSmoothness', () => {
  it('smooth constant-velocity horizontal sweep yields near-zero jerk', () => {
    const samples: { tMs: number; yawDeg: number; pitchDeg: number }[] = [];
    for (let i = 0; i < 21; i += 1) {
      samples.push({ tMs: i * 10, yawDeg: i * 1, pitchDeg: 0 });
    }
    const result = analyzeMovementSmoothness(samples);
    expect(result.durationMs).toBe(200);
    expect(result.meanSpeedDegPerSec).toBeCloseTo(100, 6);
    expect(result.pitchDriftDeg).toBe(0);
    expect(result.jerkRmsDegPerSec3).toBeLessThan(1);
    expect(result.normalizedJerk).toBeLessThan(1);
  });

  it('jerky oscillating sweep yields significantly higher jerk and normalizedJerk', () => {
    const smooth: { tMs: number; yawDeg: number; pitchDeg: number }[] = [];
    const jerky: { tMs: number; yawDeg: number; pitchDeg: number }[] = [];
    for (let i = 0; i < 21; i += 1) {
      smooth.push({ tMs: i * 10, yawDeg: i * 1, pitchDeg: 0 });
      // alternating 1 deg and 3 deg steps -> speed oscillates 100 vs 300 deg/s
      jerky.push({
        tMs: i * 10,
        yawDeg: i % 2 === 0 ? i * 1 : i * 1 + (i > 0 ? 2 : 0),
        pitchDeg: 0,
      });
    }
    const smoothResult = analyzeMovementSmoothness(smooth);
    const jerkyResult = analyzeMovementSmoothness(jerky);
    expect(jerkyResult.jerkRmsDegPerSec3).toBeGreaterThan(smoothResult.jerkRmsDegPerSec3 + 1000);
    expect(jerkyResult.normalizedJerk).toBeGreaterThan(smoothResult.normalizedJerk + 1000);
    expect(jerkyResult.meanSpeedDegPerSec).toBeGreaterThan(0);
  });

  it('fewer than 2 samples returns zeros', () => {
    expect(analyzeMovementSmoothness([])).toEqual({
      jerkRmsDegPerSec3: 0,
      normalizedJerk: 0,
      meanSpeedDegPerSec: 0,
      pitchDriftDeg: 0,
      durationMs: 0,
    });
    expect(analyzeMovementSmoothness([{ tMs: 0, yawDeg: 0, pitchDeg: 0 }])).toEqual({
      jerkRmsDegPerSec3: 0,
      normalizedJerk: 0,
      meanSpeedDegPerSec: 0,
      pitchDriftDeg: 0,
      durationMs: 0,
    });
  });
});
