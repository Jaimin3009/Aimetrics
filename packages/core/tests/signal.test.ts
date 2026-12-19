import { describe, it, expect } from 'vitest';
import {
  computeSpeed,
  findOnset,
  findPrimarySubmovement,
  countCorrectionPeaks,
  resampleUniform,
  lowPassFirstOrder,
  highPassFirstOrder,
  crossCorrelationLagMs,
} from '../src/signal.js';
import type { TrajectorySample, SpeedSample } from '../src/signal.js';

describe('computeSpeed', () => {
  it('constant angular velocity produces exact deg/s', () => {
    const samples: TrajectorySample[] = [];
    const speedDegPerSec = 100;
    const dtMs = 4;
    for (let i = 0; i < 20; i++) {
      const angle = (speedDegPerSec * i * dtMs) / 1000;
      samples.push({ tMs: i * dtMs, yawDeg: angle, pitchDeg: 0 });
    }

    const speeds = computeSpeed(samples);
    for (let i = 2; i < speeds.length - 2; i++) {
      expect(speeds[i].speedDegPerSec).toBeCloseTo(speedDegPerSec, 1);
    }
  });

  it('stationary produces 0', () => {
    const samples: TrajectorySample[] = [];
    for (let i = 0; i < 10; i++) {
      samples.push({ tMs: i * 4, yawDeg: 0, pitchDeg: 0 });
    }

    const speeds = computeSpeed(samples);
    for (const s of speeds) {
      expect(s.speedDegPerSec).toBeCloseTo(0, 5);
    }
  });

  it('short array < 5 samples handled gracefully', () => {
    const samples: TrajectorySample[] = [
      { tMs: 0, yawDeg: 0, pitchDeg: 0 },
      { tMs: 4, yawDeg: 1, pitchDeg: 0 },
      { tMs: 8, yawDeg: 2, pitchDeg: 0 },
    ];

    const speeds = computeSpeed(samples);
    expect(speeds.length).toBe(3);
    expect(speeds[1].speedDegPerSec).toBeGreaterThan(0);
  });

  it('empty array returns empty', () => {
    const speeds = computeSpeed([]);
    expect(speeds).toEqual([]);
  });

  it('single sample returns empty', () => {
    const speeds = computeSpeed([{ tMs: 0, yawDeg: 0, pitchDeg: 0 }]);
    expect(speeds).toEqual([]);
  });

  it('pitch movement contributes to speed', () => {
    const samples: TrajectorySample[] = [];
    for (let i = 0; i < 10; i++) {
      samples.push({ tMs: i * 4, yawDeg: 0, pitchDeg: i * 2 });
    }

    const speeds = computeSpeed(samples);
    for (let i = 2; i < speeds.length - 2; i++) {
      expect(speeds[i].speedDegPerSec).toBeCloseTo(500, 1);
    }
  });
});

describe('findOnset', () => {
  it('ignores brief spike < 15 ms', () => {
    const speed: SpeedSample[] = [
      { tMs: 0, speedDegPerSec: 0 },
      { tMs: 4, speedDegPerSec: 0 },
      { tMs: 8, speedDegPerSec: 50 },
      { tMs: 12, speedDegPerSec: 0 },
      { tMs: 16, speedDegPerSec: 0 },
    ];

    const onset = findOnset(speed, { visibleAtMs: 0 });
    expect(onset).toBeNull();
  });

  it('detects sustained >= 10 deg/s for >= 15 ms', () => {
    const speed: SpeedSample[] = [
      { tMs: 0, speedDegPerSec: 0 },
      { tMs: 4, speedDegPerSec: 0 },
      { tMs: 8, speedDegPerSec: 12 },
      { tMs: 12, speedDegPerSec: 15 },
      { tMs: 16, speedDegPerSec: 18 },
      { tMs: 20, speedDegPerSec: 20 },
      { tMs: 24, speedDegPerSec: 22 },
    ];

    const onset = findOnset(speed, { visibleAtMs: 0 });
    expect(onset).toBe(8);
  });

  it('respects visibleAtMs', () => {
    const speed: SpeedSample[] = [
      { tMs: 0, speedDegPerSec: 0 },
      { tMs: 4, speedDegPerSec: 0 },
      { tMs: 8, speedDegPerSec: 0 },
      { tMs: 12, speedDegPerSec: 20 },
      { tMs: 16, speedDegPerSec: 20 },
      { tMs: 20, speedDegPerSec: 20 },
      { tMs: 24, speedDegPerSec: 20 },
      { tMs: 28, speedDegPerSec: 20 },
    ];

    const onset = findOnset(speed, { visibleAtMs: 10 });
    expect(onset).toBe(12);
  });

  it('returns null if never reaches threshold', () => {
    const speed: SpeedSample[] = [
      { tMs: 0, speedDegPerSec: 5 },
      { tMs: 4, speedDegPerSec: 5 },
      { tMs: 8, speedDegPerSec: 5 },
    ];

    const onset = findOnset(speed, { visibleAtMs: 0, thresholdDegPerSec: 10 });
    expect(onset).toBeNull();
  });

  it('custom threshold and minDuration', () => {
    const speed: SpeedSample[] = [
      { tMs: 0, speedDegPerSec: 0 },
      { tMs: 10, speedDegPerSec: 30 },
      { tMs: 20, speedDegPerSec: 30 },
      { tMs: 30, speedDegPerSec: 30 },
    ];

    const onset = findOnset(speed, { visibleAtMs: 0, thresholdDegPerSec: 25, minDurationMs: 15 });
    expect(onset).toBe(10);
  });
});

describe('findPrimarySubmovement', () => {
  it('clean single bell-shaped flick', () => {
    const speed: SpeedSample[] = [];
    for (let i = 0; i <= 50; i++) {
      const t = i * 4;
      let v = 0;
      if (t >= 20 && t <= 220) {
        v = 50 * Math.sin(((t - 20) / 200) * Math.PI);
      }
      speed.push({ tMs: t, speedDegPerSec: v });
    }

    const sub = findPrimarySubmovement(speed, 20);
    expect(sub).not.toBeNull();
    expect(sub!.onsetMs).toBe(20);
    expect(sub!.peakSpeedDegPerSec).toBeCloseTo(50, 0);
    expect(sub!.endMs).toBeGreaterThan(sub!.peakMs);
    expect(sub!.endIndex).toBeGreaterThan(0);
  });

  it('overshoot + corrective second peak', () => {
    const speed: SpeedSample[] = [];
    for (let i = 0; i <= 50; i++) {
      const t = i * 4;
      let v = 0;
      if (t >= 20 && t <= 100) {
        v = 60 * Math.sin(((t - 20) / 80) * Math.PI);
      }
      if (t >= 120 && t <= 180) {
        v += 20 * Math.sin(((t - 120) / 60) * Math.PI);
      }
      speed.push({ tMs: t, speedDegPerSec: v });
    }

    const sub = findPrimarySubmovement(speed, 20);
    expect(sub).not.toBeNull();
    expect(sub!.peakSpeedDegPerSec).toBeCloseTo(60, 1);
    expect(sub!.endMs).toBeLessThan(120);
  });

  it('returns null if peak speed below minFloor', () => {
    const speed: SpeedSample[] = [];
    for (let i = 0; i <= 10; i++) {
      speed.push({ tMs: i * 4, speedDegPerSec: 5 });
    }

    const sub = findPrimarySubmovement(speed, 0, { minFloorDegPerSec: 10 });
    expect(sub).toBeNull();
  });

  it('uses peakFraction for threshold', () => {
    const speed: SpeedSample[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i * 4;
      let v = 0;
      if (t >= 20 && t <= 220) {
        v = 100 * Math.sin(((t - 20) / 200) * Math.PI);
      }
      speed.push({ tMs: t, speedDegPerSec: v });
    }

    const sub = findPrimarySubmovement(speed, 20, { peakFraction: 0.2 });
    expect(sub).not.toBeNull();
    const threshold = Math.max(10, 0.2 * 100);
    expect(speed[sub!.endIndex].speedDegPerSec).toBeLessThanOrEqual(threshold + 1);
  });
});

describe('countCorrectionPeaks', () => {
  it('counts peaks >= 12 deg/s strictly between afterMs and beforeMs', () => {
    const speed: SpeedSample[] = [];
    for (let i = 0; i <= 100; i++) {
      const t = i * 4;
      let v = 0;
      if (t >= 20 && t <= 80) {
        v = 40 * Math.sin(((t - 20) / 60) * Math.PI);
      }
      if (t >= 100 && t <= 140) {
        v += 15 * Math.sin(((t - 100) / 40) * Math.PI);
      }
      if (t >= 160 && t <= 200) {
        v += 10 * Math.sin(((t - 160) / 40) * Math.PI);
      }
      speed.push({ tMs: t, speedDegPerSec: v });
    }

    const count = countCorrectionPeaks(speed, 80, 220);
    expect(count).toBe(1);
  });

  it('ignores peaks below minPeakDegPerSec', () => {
    const speed: SpeedSample[] = [];
    for (let i = 0; i <= 50; i++) {
      const t = i * 4;
      let v = 0;
      if (t >= 50 && t <= 90) {
        v = 10 * Math.sin(((t - 50) / 40) * Math.PI);
      }
      speed.push({ tMs: t, speedDegPerSec: v });
    }

    const count = countCorrectionPeaks(speed, 0, 200, 12);
    expect(count).toBe(0);
  });

  it('counts peaks strictly after afterMs and before beforeMs', () => {
    const speed: SpeedSample[] = [
      { tMs: 0, speedDegPerSec: 0 },
      { tMs: 10, speedDegPerSec: 20 },
      { tMs: 20, speedDegPerSec: 0 },
      { tMs: 30, speedDegPerSec: 20 },
      { tMs: 40, speedDegPerSec: 0 },
    ];

    const count = countCorrectionPeaks(speed, 0, 40);
    expect(count).toBe(2);
  });
});

describe('resampleUniform', () => {
  it('uniform step = 1000 / hz', () => {
    const samples: TrajectorySample[] = [
      { tMs: 0, yawDeg: 0, pitchDeg: 0 },
      { tMs: 100, yawDeg: 10, pitchDeg: 0 },
    ];

    const resampled = resampleUniform(samples, 250, 0, 100);
    const expectedDt = 1000 / 250;
    for (let i = 1; i < resampled.length; i++) {
      expect(resampled[i].tMs - resampled[i - 1].tMs).toBeCloseTo(expectedDt, 5);
    }
  });

  it('exact linear interpolation at midpoints', () => {
    const samples: TrajectorySample[] = [
      { tMs: 0, yawDeg: 0, pitchDeg: 0 },
      { tMs: 100, yawDeg: 10, pitchDeg: 5 },
    ];

    const resampled = resampleUniform(samples, 100, 0, 100);
    const mid = resampled.find(s => Math.abs(s.tMs - 50) < 1);
    expect(mid).toBeDefined();
    expect(mid!.yawDeg).toBeCloseTo(5, 5);
    expect(mid!.pitchDeg).toBeCloseTo(2.5, 5);
  });

  it('yaw wrap-around (-179 to +179)', () => {
    const samples: TrajectorySample[] = [
      { tMs: 0, yawDeg: -179, pitchDeg: 0 },
      { tMs: 100, yawDeg: 179, pitchDeg: 0 },
    ];

    const resampled = resampleUniform(samples, 100, 0, 100);
    const mid = resampled.find(s => Math.abs(s.tMs - 50) < 1);
    expect(mid).toBeDefined();
    // Midpoint wraps to -180 (equivalent to 180)
    expect(Math.abs(mid!.yawDeg) >= 179).toBe(true);
  });

  it('handles empty array', () => {
    const resampled = resampleUniform([], 250);
    expect(resampled).toEqual([]);
  });

  it('handles single sample', () => {
    const resampled = resampleUniform([{ tMs: 0, yawDeg: 5, pitchDeg: 2 }], 250, 0, 50);
    expect(resampled.length).toBeGreaterThan(0);
    for (const s of resampled) {
      expect(s.yawDeg).toBe(5);
      expect(s.pitchDeg).toBe(2);
    }
  });

  it('startMs and durationMs work correctly', () => {
    const samples: TrajectorySample[] = [
      { tMs: 100, yawDeg: 0, pitchDeg: 0 },
      { tMs: 200, yawDeg: 10, pitchDeg: 0 },
    ];

    const resampled = resampleUniform(samples, 100, 100, 50);
    expect(resampled[0].tMs).toBeCloseTo(100, 5);
    expect(resampled[resampled.length - 1].tMs).toBeCloseTo(150, 5);
  });
});

describe('lowPassFirstOrder', () => {
  it('attenuates high-frequency sine (20 Hz at 2 Hz cutoff)', () => {
    const hz = 1000;
    const duration = 1;
    const n = hz * duration;
    const input: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / hz;
      input.push(Math.sin(2 * Math.PI * 20 * t));
    }

    const output = lowPassFirstOrder(input, hz, 2);

    const inputPower = input.reduce((sum, v) => sum + v * v, 0) / n;
    const outputPower = output.reduce((sum, v) => sum + v * v, 0) / n;

    expect(outputPower / inputPower).toBeLessThan(0.1);
  });

  it('preserves low-frequency / DC signal', () => {
    const hz = 1000;
    const n = 1000;
    const input: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / hz;
      input.push(5 + Math.sin(2 * Math.PI * 0.5 * t));
    }

    const output = lowPassFirstOrder(input, hz, 10);

    const inputMean = input.reduce((a, b) => a + b, 0) / n;
    const outputMean = output.reduce((a, b) => a + b, 0) / n;
    expect(outputMean).toBeCloseTo(inputMean, 1);
  });

  it('empty array returns empty', () => {
    expect(lowPassFirstOrder([], 100, 10)).toEqual([]);
  });

  it('single value returns same', () => {
    expect(lowPassFirstOrder([42], 100, 10)).toEqual([42]);
  });
});

describe('highPassFirstOrder', () => {
  it('passes high-frequency jitter (12 Hz at 6 Hz cutoff)', () => {
    const hz = 1000;
    const n = 1000;
    const input: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / hz;
      input.push(Math.sin(2 * Math.PI * 12 * t));
    }

    const output = highPassFirstOrder(input, hz, 6);

    const highFreqPower = output.reduce((sum, v) => sum + v * v, 0) / n;
    expect(highFreqPower).toBeGreaterThan(0.1);
  });

  it('attenuates slow drift / DC (0.5 Hz)', () => {
    const hz = 1000;
    const n = 2000;
    const input: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / hz;
      input.push(Math.sin(2 * Math.PI * 0.5 * t) + 10);
    }

    const output = highPassFirstOrder(input, hz, 2);

    const outputMean = output.reduce((a, b) => a + b, 0) / n;
    expect(Math.abs(outputMean)).toBeLessThan(0.5);
  });

  it('empty array returns empty', () => {
    expect(highPassFirstOrder([], 100, 10)).toEqual([]);
  });

  it('single value returns 0', () => {
    expect(highPassFirstOrder([42], 100, 10)).toEqual([0]);
  });
});

describe('crossCorrelationLagMs', () => {
  it('shifted sine by +80 ms returns ~80 ms (crosshair trails target)', () => {
    const hz = 250;
    const n = 500;
    const target: number[] = [];
    const crosshair: number[] = [];

    for (let i = 0; i < n; i++) {
      const t = i / hz;
      target.push(Math.sin(2 * Math.PI * 5 * t));
    }

    const shiftSamples = Math.round(0.08 * hz);
    for (let i = 0; i < n; i++) {
      const j = i - shiftSamples;
      crosshair.push(j >= 0 ? target[j] : 0);
    }

    const lag = crossCorrelationLagMs(crosshair, target, hz, 300);
    expect(lag).toBeCloseTo(80, 10);
  });

  it('shifted by -60 ms returns ~-60 ms (crosshair leads target)', () => {
    const hz = 250;
    const n = 500;
    const target: number[] = [];
    const crosshair: number[] = [];

    for (let i = 0; i < n; i++) {
      const t = i / hz;
      target.push(Math.sin(2 * Math.PI * 5 * t));
    }

    const shiftSamples = Math.round(0.06 * hz);
    for (let i = 0; i < n; i++) {
      const j = i + shiftSamples;
      crosshair.push(j < n ? target[j] : 0);
    }

    const lag = crossCorrelationLagMs(crosshair, target, hz, 300);
    expect(lag).toBeCloseTo(-60, 10);
  });

  it('identical signals return 0 ms', () => {
    const hz = 250;
    const n = 250;
    const signal: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / hz;
      signal.push(Math.sin(2 * Math.PI * 3 * t) + 0.5 * Math.sin(2 * Math.PI * 7 * t));
    }

    const lag = crossCorrelationLagMs(signal, signal, hz, 300);
    expect(Math.abs(lag)).toBeLessThan(5);
  });

  it('pulse shifted by +50 ms returns ~50 ms', () => {
    const hz = 1000;
    const n = 1000;
    const target = new Array(n).fill(0);
    const crosshair = new Array(n).fill(0);
    target[200] = 1;
    crosshair[250] = 1;

    const lag = crossCorrelationLagMs(crosshair, target, hz, 300);
    expect(lag).toBeCloseTo(50, 10);
  });

  it('empty arrays return 0', () => {
    expect(crossCorrelationLagMs([], [], 250)).toBe(0);
    expect(crossCorrelationLagMs([1, 2], [], 250)).toBe(0);
  });

  it('constant signals return 0', () => {
    const lag = crossCorrelationLagMs([5, 5, 5, 5], [5, 5, 5, 5], 250);
    expect(lag).toBe(0);
  });
});

describe('integration: computeSpeed + findOnset + findPrimarySubmovement + countCorrectionPeaks', () => {
  it('scripted trajectory: perfect landing', () => {
    const samples: TrajectorySample[] = [];
    for (let i = 0; i <= 100; i++) {
      const t = i * 4;
      let yaw = 0;
      if (t >= 50 && t <= 150) {
        yaw = 10 * Math.sin(((t - 50) / 100) * Math.PI);
      }
      samples.push({ tMs: t, yawDeg: yaw, pitchDeg: 0 });
    }

    const speeds = computeSpeed(samples);
    const onset = findOnset(speeds, { visibleAtMs: 0 });
    expect(onset).not.toBeNull();

    const sub = findPrimarySubmovement(speeds, onset!);
    expect(sub).not.toBeNull();
    expect(sub!.peakSpeedDegPerSec).toBeGreaterThan(50);

    const corrections = countCorrectionPeaks(speeds, sub!.endMs, 400);
    expect(corrections).toBe(0);
  });

  it('scripted trajectory: overshoot + correction', () => {
    const samples: TrajectorySample[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = i * 4;
      let yaw = 0;
      if (t >= 50 && t <= 150) {
        yaw = 12 * Math.sin(((t - 50) / 100) * Math.PI);
      }
      if (t >= 180 && t <= 250) {
        yaw += 2 * Math.sin(((t - 180) / 70) * Math.PI);
      }
      samples.push({ tMs: t, yawDeg: yaw, pitchDeg: 0 });
    }

    const speeds = computeSpeed(samples);
    const onset = findOnset(speeds, { visibleAtMs: 0 });
    expect(onset).not.toBeNull();

    const sub = findPrimarySubmovement(speeds, onset!);
    expect(sub).not.toBeNull();

    const corrections = countCorrectionPeaks(speeds, sub!.endMs, 800, 12);
    expect(corrections).toBe(3);
  });

  it('scripted trajectory: multi-correction', () => {
    const samples: TrajectorySample[] = [];
    for (let i = 0; i <= 300; i++) {
      const t = i * 4;
      let yaw = 0;
      if (t >= 50 && t <= 150) {
        yaw = 10 * Math.sin(((t - 50) / 100) * Math.PI);
      }
      if (t >= 180 && t <= 230) {
        yaw += 1.5 * Math.sin(((t - 180) / 50) * Math.PI);
      }
      if (t >= 260 && t <= 300) {
        yaw += 1.2 * Math.sin(((t - 260) / 40) * Math.PI);
      }
      samples.push({ tMs: t, yawDeg: yaw, pitchDeg: 0 });
    }

    const speeds = computeSpeed(samples);
    const onset = findOnset(speeds, { visibleAtMs: 0 });
    const sub = findPrimarySubmovement(speeds, onset!);
    const corrections = countCorrectionPeaks(speeds, sub!.endMs, 1200, 12);
    expect(corrections).toBe(4);
  });
});
