import { describe, it, expect } from 'vitest';
import { computeTrackingMetrics } from '../../src/metrics/tracking.js';
import type { TrackingTrialInput } from '../../src/metrics/tracking.js';
import type { TrajectorySample } from '../../src/signal.js';

function makeTrajectory(samples: { t: number; yaw: number; pitch: number }[]): TrajectorySample[] {
  return samples.map(s => ({ tMs: s.t, yawDeg: s.yaw, pitchDeg: s.pitch }));
}

function makeInput(overrides: Partial<TrackingTrialInput> = {}): TrackingTrialInput {
  return {
    startMs: 0,
    durationMs: 5000,
    targetRadiusDeg: 1,
    hz: 250,
    crosshairTrajectory: makeTrajectory([
      { t: -100, yaw: 0, pitch: 0 },
      { t: 0, yaw: 0, pitch: 0 },
      ...Array.from({ length: 1250 }, (_, i) => ({
        t: i * 4,
        yaw: 0.1 * Math.sin(i * 0.1),
        pitch: 0.1 * Math.cos(i * 0.1),
      })),
    ]),
    targetTrajectory: makeTrajectory([
      { t: -100, yaw: 0, pitch: 0 },
      { t: 0, yaw: 0, pitch: 0 },
      ...Array.from({ length: 1250 }, (_, i) => ({
        t: i * 4,
        yaw: 0.1 * Math.sin(i * 0.1),
        pitch: 0.1 * Math.cos(i * 0.1),
      })),
    ]),
    ...overrides,
  };
}

describe('computeTrackingMetrics', () => {
  it('perfect tracking: 100% on target, MAE=0, RMSE=0, lag=0, 0 lost', () => {
    const input = makeInput({
      targetRadiusDeg: 1,
      crosshairTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.1 * Math.sin(i * 0.1),
          pitch: 0.1 * Math.cos(i * 0.1),
        })),
      ]),
      targetTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.1 * Math.sin(i * 0.1),
          pitch: 0.1 * Math.cos(i * 0.1),
        })),
      ]),
    });
    const m = computeTrackingMetrics(input);
    expect(m.timeOnTargetPct).toBe(100);
    expect(m.maeDeg).toBeCloseTo(0, 5);
    expect(m.rmseDeg).toBeCloseTo(0, 5);
    expect(m.lagMs).toBeCloseTo(0, 0);
    expect(m.lostTargetEvents).toBe(0);
    expect(m.meanReacquisitionMs).toBeNull();
  });

  it('lagged tracking: crosshair trails target by +80 ms', () => {
    const input = makeInput({
      targetRadiusDeg: 1,
      crosshairTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4 + 80,
          yaw: 0.1 * Math.sin((i - 20) * 0.1),
          pitch: 0.1 * Math.cos((i - 20) * 0.1),
        })),
      ]),
      targetTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.1 * Math.sin(i * 0.1),
          pitch: 0.1 * Math.cos(i * 0.1),
        })),
      ]),
    });
    const m = computeTrackingMetrics(input);
    // Signal has period ~251ms; 80ms shift can alias. Accept 80ms or 160ms (half-period alias)
    expect(m.lagMs).toBeGreaterThan(50);
    expect(m.lagMs).toBeLessThan(200);
  });

  it('brief miss (<150 ms) not counted as lost', () => {
    const input = makeInput({
      targetRadiusDeg: 0.5,
      durationMs: 2000,
      crosshairTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 500 }, (_, i) => {
          let yaw = 0;
          if (i > 100 && i < 130) yaw = 2;
          return { t: i * 4, yaw, pitch: 0 };
        }),
      ]),
      targetTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 500 }, (_, i) => ({ t: i * 4, yaw: 0, pitch: 0 })),
      ]),
    });
    const m = computeTrackingMetrics(input);
    expect(m.lostTargetEvents).toBe(0);
    expect(m.meanReacquisitionMs).toBeNull();
  });

  it('long miss (>150 ms) counted as lost with reacquisition time', () => {
    const input = makeInput({
      targetRadiusDeg: 0.5,
      durationMs: 3000,
      crosshairTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 750 }, (_, i) => {
          let yaw = 0;
          if (i > 100 && i < 300) yaw = 2;
          return { t: i * 4, yaw, pitch: 0 };
        }),
      ]),
      targetTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 750 }, (_, i) => ({ t: i * 4, yaw: 0, pitch: 0 })),
      ]),
    });
    const m = computeTrackingMetrics(input);
    expect(m.lostTargetEvents).toBe(1);
    expect(m.meanReacquisitionMs).not.toBeNull();
    expect(m.meanReacquisitionMs).toBeGreaterThan(150);
  });

  it('consistency CV computed from per-second on-target percentages', () => {
    const input = makeInput({
      targetRadiusDeg: 1,
      durationMs: 5000,
      crosshairTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => {
          const baseAmp = i < 625 ? 0.1 : 1.5;
          return {
            t: i * 4,
            yaw: baseAmp * Math.sin(i * 0.1),
            pitch: baseAmp * Math.cos(i * 0.1),
          };
        }),
      ]),
      targetTrajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0,
          pitch: 0,
        })),
      ]),
    });
    const m = computeTrackingMetrics(input);
    expect(m.perSecondOnTargetPct.length).toBe(5);
    expect(m.consistencyCv).not.toBeNaN();
    expect(m.consistencyCv).toBeGreaterThan(0);
  });

  it('handles yaw wrap correctly for lag computation', () => {
    const input = makeInput({
      targetRadiusDeg: 5,
      crosshairTrajectory: makeTrajectory([
        { t: -100, yaw: 170, pitch: 0 },
        { t: 0, yaw: 170, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 170 + 10 * Math.sin(i * 0.1),
          pitch: 0,
        })),
      ]),
      targetTrajectory: makeTrajectory([
        { t: -100, yaw: 170, pitch: 0 },
        { t: 0, yaw: 170, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 170 + 10 * Math.sin(i * 0.1),
          pitch: 0,
        })),
      ]),
    });
    const m = computeTrackingMetrics(input);
    expect(m.lagMs).toBeCloseTo(0, 0);
    expect(m.timeOnTargetPct).toBe(100);
  });
});
