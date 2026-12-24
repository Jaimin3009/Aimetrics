import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { HoldTrajectory } from '@valo-sens-lab/engine';
import { StabilityTrajectoryPlot } from '../src/components/arena/StabilityTrajectoryPlot';

const baseHold: HoldTrajectory = {
  holdIdx: 0,
  targetYawDeg: 0,
  targetPitchDeg: 0,
  targetRDeg: 0.46,
  holdDurationMs: 5000,
  meanDeviationDeg: 0.12,
  maxDeviationDeg: 0.34,
  points: [
    { tMs: 0, yawDeg: 0.05, pitchDeg: -0.02, deviationDeg: 0.054 },
    { tMs: 1000, yawDeg: 0.1, pitchDeg: 0.03, deviationDeg: 0.104 },
    { tMs: 2000, yawDeg: 0.2, pitchDeg: -0.1, deviationDeg: 0.224 },
    { tMs: 3000, yawDeg: 0.15, pitchDeg: 0.05, deviationDeg: 0.158 },
    { tMs: 4000, yawDeg: -0.02, pitchDeg: -0.04, deviationDeg: 0.045 },
    { tMs: 5000, yawDeg: 0.08, pitchDeg: 0.06, deviationDeg: 0.1 },
  ],
};

afterEach(() => {
  vi.restoreAllMocks();
});
describe('StabilityTrajectoryPlot', () => {
  it('handles missing data without inventing values', () => {
    render(<StabilityTrajectoryPlot hold={{ ...baseHold, points: [] }} />);
    expect(screen.getByRole('status')).toHaveTextContent(/Unavailable/i);
    expect(screen.queryByRole('img')).toBeNull();
  });
  it('draws target-relative endpoints and colors each segment by measured error', () => {
    const colors: string[] = [];
    const ctx = {
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      strokeStyle: '',
      stroke() {
        colors.push(this.strokeStyle);
      },
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D
    );
    render(
      <StabilityTrajectoryPlot
        hold={{
          ...baseHold,
          targetYawDeg: 25,
          points: baseHold.points.map(p => ({ ...p, yawDeg: p.yawDeg + 25 })),
        }}
      />
    );
    const chart = screen.getByRole('img', {
      name: /Hold 1.*mean deviation 0.12.*max deviation 0.34/i,
    });
    expect(chart.tagName).toBe('CANVAS');
    expect(ctx.arc).toHaveBeenCalledTimes(3);
    const [[x, y, r], [sx, sy], [ex, ey]] = ctx.arc.mock.calls;
    expect(sx).toBeCloseTo(x + (0.05 * r) / 0.46);
    expect(sy).toBeCloseTo(y + (0.02 * r) / 0.46);
    expect(ex).toBeCloseTo(x + (0.08 * r) / 0.46);
    expect(ey).toBeCloseTo(y - (0.06 * r) / 0.46);
    expect(new Set(colors.slice(1, 6)).size).toBeGreaterThan(1);
    expect(ctx.lineTo).toHaveBeenCalledTimes(5);
  });
});
