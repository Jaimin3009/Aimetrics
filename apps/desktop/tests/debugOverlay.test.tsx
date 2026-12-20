import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DebugOverlay } from '../src/components/arena/DebugOverlay';

describe('DebugOverlay', () => {
  it('renders debug fields when visible', () => {
    render(
      <DebugOverlay
        visible
        inputMode="unadjusted"
        countsPerSec={120}
        eventRateHz={118.5}
        refreshHz={240}
        yawDeg={12.5}
        pitchDeg={-3.25}
        lastFrameTimeMs={4.5}
        lowFps={false}
      />
    );
    const overlay = screen.getByTestId('debug-overlay');
    expect(overlay).toBeInTheDocument();
    expect(screen.getByText('unadjusted')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('118.5')).toBeInTheDocument();
    expect(screen.getByText('240')).toBeInTheDocument();
    expect(screen.getByText('12.50°')).toBeInTheDocument();
    expect(screen.getByText('-3.25°')).toBeInTheDocument();
    expect(screen.getByText('4.50')).toBeInTheDocument();
    expect(screen.getByText('no')).toBeInTheDocument();
  });

  it('renders low FPS flag as yes', () => {
    render(
      <DebugOverlay
        visible
        inputMode="adjusted"
        countsPerSec={0}
        eventRateHz={0}
        refreshHz={0}
        yawDeg={0}
        pitchDeg={0}
        lastFrameTimeMs={0}
        lowFps={true}
      />
    );
    expect(screen.getByText('adjusted')).toBeInTheDocument();
    expect(screen.getByText('yes')).toBeInTheDocument();
  });

  it('renders nothing when not visible', () => {
    render(
      <DebugOverlay
        visible={false}
        inputMode="unadjusted"
        countsPerSec={0}
        eventRateHz={0}
        refreshHz={0}
        yawDeg={0}
        pitchDeg={0}
        lastFrameTimeMs={0}
        lowFps={false}
      />
    );
    expect(screen.queryByTestId('debug-overlay')).not.toBeInTheDocument();
  });
});
