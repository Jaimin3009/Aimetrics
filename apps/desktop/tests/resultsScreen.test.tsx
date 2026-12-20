import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { PersonalBestRecord } from '../src/data/schemas';
import { ResultsScreen } from '../src/components/arena/ResultsScreen';

const pb: PersonalBestRecord = {
  profile_id: 1,
  mode: 'gridshot',
  config_hash: 'gridshot:L:30000:0.17',
  best_score: 400,
  session_id: 5,
};

function renderResults(overrides: Partial<Parameters<typeof ResultsScreen>[0]> = {}) {
  const props = {
    mode: 'Gridshot',
    score: 350,
    accuracy: 80,
    hits: 4,
    misses: 1,
    durationMs: 30000,
    inputMode: 'unadjusted' as const,
    refreshHz: 240,
    lowFps: false,
    saveStatus: 'saved' as const,
    personalBest: pb,
    personalBestUpdated: true,
    onPlayAgain: vi.fn(),
    onBackToTraining: vi.fn(),
    onViewDashboard: vi.fn(),
    ...overrides,
  };
  return render(<ResultsScreen {...props} />);
}

describe('ResultsScreen', () => {
  it('shows score, accuracy, hits, misses, duration and input mode', () => {
    renderResults();
    expect(screen.getByTestId('results-score')).toHaveTextContent('350');
    expect(screen.getByTestId('results-accuracy')).toHaveTextContent('80.0%');
    expect(screen.getByTestId('results-hits')).toHaveTextContent('4');
    expect(screen.getByTestId('results-misses')).toHaveTextContent('1');
    expect(screen.getByTestId('results-duration')).toHaveTextContent('00:30');
    expect(screen.getByTestId('results-input-mode')).toHaveTextContent('unadjusted');
    expect(screen.getByTestId('results-refresh-hz')).toHaveTextContent('240');
  });

  it('shows new personal best banner', () => {
    renderResults();
    expect(screen.getByTestId('results-personal-best')).toHaveTextContent('400');
  });

  it('shows low FPS warning when lowFps is true', () => {
    renderResults({ lowFps: true });
    expect(screen.getByTestId('results-low-fps-warning')).toBeInTheDocument();
  });

  it('does not show low FPS warning when lowFps is false', () => {
    renderResults();
    expect(screen.queryByTestId('results-low-fps-warning')).not.toBeInTheDocument();
  });

  it('shows save status saved', () => {
    renderResults();
    expect(screen.getByTestId('results-save-status')).toHaveTextContent(
      'Session saved to database'
    );
  });

  it('calls onPlayAgain, onBackToTraining, onViewDashboard', () => {
    const onPlayAgain = vi.fn();
    const onBackToTraining = vi.fn();
    const onViewDashboard = vi.fn();
    renderResults({ onPlayAgain, onBackToTraining, onViewDashboard });
    fireEvent.click(screen.getByTestId('btn-play-again'));
    fireEvent.click(screen.getByTestId('btn-back-to-training'));
    fireEvent.click(screen.getByTestId('btn-view-dashboard'));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(onBackToTraining).toHaveBeenCalledTimes(1);
    expect(onViewDashboard).toHaveBeenCalledTimes(1);
  });
});
