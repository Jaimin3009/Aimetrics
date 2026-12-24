import { useState } from 'react';
import type { PersonalBestRecord } from '../../data/schemas';
import type { HoldTrajectory } from '@valo-sens-lab/engine';
import { StabilityTrajectoryPlot } from './StabilityTrajectoryPlot';

export interface ResultsScreenProps {
  readonly mode: string;
  readonly score: number;
  readonly accuracy: number;
  readonly hits: number;
  readonly misses: number;
  readonly durationMs: number;
  readonly inputMode: 'unadjusted' | 'adjusted';
  readonly refreshHz: number;
  readonly lowFps: boolean;
  readonly saveStatus: 'saved' | 'error' | null;
  readonly personalBest: PersonalBestRecord | null;
  readonly personalBestUpdated: boolean;
  readonly holdTrajectories?: readonly HoldTrajectory[];
  readonly onPlayAgain: () => void;
  readonly onBackToTraining: () => void;
  readonly onViewDashboard: () => void;
}

function formatMs(ms: number): string {
  const totalMs = Math.max(0, Math.round(ms));
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function ResultsScreen({
  mode,
  score,
  accuracy,
  hits,
  misses,
  durationMs,
  inputMode,
  refreshHz,
  lowFps,
  saveStatus,
  personalBest,
  personalBestUpdated,
  holdTrajectories,
  onPlayAgain,
  onBackToTraining,
  onViewDashboard,
}: ResultsScreenProps) {
  const [selected, setSelected] = useState(0);
  const hold = holdTrajectories?.[selected];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Session results"
      data-testid="results-screen"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-bg)]/90 p-6 backdrop-blur-sm"
    >
      <div className="modal-content w-full max-w-md text-center">
        <h2
          className="mb-2 text-xl font-semibold text-[var(--color-text)]"
          data-testid="results-title"
        >
          {mode
            .split('-')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ')}{' '}
          — Results
        </h2>

        <div
          className="mb-6 font-mono text-4xl font-bold text-[var(--color-accent)]"
          data-testid="results-score"
        >
          {score}
        </div>

        <div className="mb-6 grid grid-cols-2 gap-4 text-sm text-[var(--color-muted)]">
          <div className="flex justify-between">
            <span>Accuracy</span>
            <span data-testid="results-accuracy">{accuracy.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between">
            <span>Hits</span>
            <span data-testid="results-hits">{hits}</span>
          </div>
          <div className="flex justify-between">
            <span>Misses</span>
            <span data-testid="results-misses">{misses}</span>
          </div>
          <div className="flex justify-between">
            <span>Duration</span>
            <span data-testid="results-duration">{formatMs(durationMs)}</span>
          </div>
        </div>

        <div className="mb-6 space-y-3 text-xs text-[var(--color-muted)]">
          <div className="flex justify-between">
            <span>Input mode</span>
            <span data-testid="results-input-mode">{inputMode}</span>
          </div>
          <div className="flex justify-between">
            <span>Refresh Hz</span>
            <span data-testid="results-refresh-hz">{refreshHz === 0 ? '…' : refreshHz}</span>
          </div>
          {lowFps && (
            <div
              className="flex items-center gap-2 font-medium text-[var(--color-danger)]"
              data-testid="results-low-fps-warning"
            >
              <span>⚠</span>
              <span>Low FPS warning — results may be less precise</span>
            </div>
          )}
        </div>

        {personalBestUpdated && personalBest ? (
          <div
            className="mb-6 rounded-lg border border-[var(--color-ok)] bg-[var(--color-ok)]/10 p-3 text-sm text-[var(--color-ok)]"
            data-testid="results-personal-best"
          >
            🎯 New personal best: {personalBest.best_score} ({personalBest.mode} /{' '}
            {personalBest.config_hash})
          </div>
        ) : null}

        <div className="mb-6" data-testid="results-save-status">
          {saveStatus === 'saved' ? (
            <p className="text-xs text-[var(--color-ok)]">Session saved to database</p>
          ) : saveStatus === 'error' ? (
            <p className="text-xs text-[var(--color-danger)]">Failed to save session</p>
          ) : null}
        </div>

        {mode === 'crosshair-stability' && holdTrajectories && hold ? (
          <div className="mb-6" data-testid="results-stability-trajectory">
            <h3 className="mb-3 text-sm font-semibold text-[var(--color-text)]">Hold trajectory</h3>
            <div className="mb-3 flex justify-center gap-2" role="group" aria-label="Select hold">
              {holdTrajectories.map((item, i) => (
                <button
                  type="button"
                  key={item.holdIdx}
                  aria-pressed={selected === i}
                  onClick={() => setSelected(i)}
                  className="rounded-md bg-[var(--bg-tertiary)] px-3 py-1 aria-pressed:bg-[var(--accent-blue)] aria-pressed:text-black"
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <StabilityTrajectoryPlot hold={hold} />
          </div>
        ) : mode === 'crosshair-stability' ? (
          <div className="mb-6" data-testid="results-stability-empty">
            <p className="text-xs text-[var(--color-muted)]">
              Trajectory unavailable. No completed holds.
            </p>
          </div>
        ) : null}

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onPlayAgain}
            data-testid="btn-play-again"
            className="btn btn-primary w-full sm:w-auto"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onBackToTraining}
            data-testid="btn-back-to-training"
            className="btn btn-secondary w-full sm:w-auto"
          >
            Back to Training
          </button>
          <button
            type="button"
            onClick={onViewDashboard}
            data-testid="btn-view-dashboard"
            className="btn btn-ghost w-full sm:w-auto"
          >
            View Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
