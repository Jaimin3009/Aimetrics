import { describe, it, expect } from 'vitest';
import {
  createSessionEngine,
  createTrackingMode,
  createCrosshairStabilityMode,
  type SessionConfig,
} from '../src/index.js';

function labConfig(overrides: Partial<SessionConfig> = {}): SessionConfig {
  return {
    modeId: 'tracking',
    seed: 42,
    sens: 0.17,
    countScale: 1,
    hfovDeg: 103,
    invertY: false,
    durationMs: 10000,
    refreshHz: 60,
    inputMode: 'unadjusted',
    countdownMs: 0,
    ...overrides,
  };
}

function runToDuration(engine: ReturnType<typeof createSessionEngine>, durationMs: number): void {
  engine.start(0);
  engine.tick(0);
  engine.markRendered(0);
  for (let t = 20; t <= durationMs; t += 20) {
    engine.tick(t);
  }
}

function labMetricsOf(extraMetrics: Readonly<Record<string, unknown>>): unknown {
  return extraMetrics['labMetrics'];
}

describe('labMetrics', () => {
  it('crosshair stability 5000 ms: rmsRadialDeg = 0, timeInTargetPct = 100', () => {
    const engine = createSessionEngine(
      labConfig({ modeId: 'crosshair-stability', durationMs: 5000 }),
      createCrosshairStabilityMode()
    );
    runToDuration(engine, 5000);
    const state = engine.getState(5000);
    expect(state.phase).toBe('finished');
    const raw = labMetricsOf(state.extraMetrics);
    expect(raw).toBeDefined();
    const metrics = raw as {
      readonly rmsRadialDeg: number;
      readonly timeInTargetPct: number;
    };
    expect(metrics.rmsRadialDeg).toBe(0);
    expect(metrics.timeInTargetPct).toBe(100);
  });

  it('tracking 10000 ms: maeDeg > 0', () => {
    const engine = createSessionEngine(labConfig({ durationMs: 10000 }), createTrackingMode());
    runToDuration(engine, 10000);
    const state = engine.getState(10000);
    expect(state.phase).toBe('finished');
    const raw = labMetricsOf(state.extraMetrics);
    expect(raw).toBeDefined();
    const metrics = raw as { readonly maeDeg: number };
    expect(metrics.maeDeg).toBeGreaterThan(0);
  });
});
