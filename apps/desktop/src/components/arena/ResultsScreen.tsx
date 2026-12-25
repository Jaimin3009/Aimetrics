import { useState } from 'react';
import type { PersonalBestRecord } from '../../data/schemas';
import type { HoldTrajectory } from '@valo-sens-lab/engine';
import { StabilityTrajectoryPlot } from './StabilityTrajectoryPlot';

export interface PerformancePoint {
  readonly label: string;
  readonly accuracyPct: number;
}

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
  readonly performanceSeries?: readonly PerformancePoint[];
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

function PerformanceChart({ points }: { readonly points: readonly PerformancePoint[] }) {
  if (points.length < 2) {
    return (
      <p className="py-4 text-xs text-[var(--color-muted)]">
        Performance graph unavailable (need at least 2 recorded shots/trials).
      </p>
    );
  }
  const w = 380;
  const h = 88;
  const coords = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - 8 - (Math.max(0, Math.min(100, p.accuracyPct)) / 100) * (h - 16);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`Accuracy over drill progress across ${points.length} shots`}
      className="block"
    >
      <line x1="0" y1={h - 8} x2={w} y2={h - 8} stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <line
        x1="0"
        y1={h / 2}
        x2={w}
        y2={h / 2}
        stroke="rgba(255,255,255,0.08)"
        strokeDasharray="3 4"
      />
      <polyline
        fill="none"
        stroke="#7D89A6"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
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
  performanceSeries = [],
  onPlayAgain,
  onBackToTraining,
  onViewDashboard,
}: ResultsScreenProps) {
  const [selected, setSelected] = useState(0);
  const hold = holdTrajectories?.[selected];
  const displayTitle = mode
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Session results"
      data-testid="results-screen"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--color-bg)]/92 p-6"
    >
      <div className="modal-content w-full max-w-lg text-center">
        <p className="mb-1 text-xs font-semibold tracking-[0.2em] text-[var(--muted)] uppercase">
          Drill complete
        </p>
        <h2
          className="font-display mb-3 text-2xl font-bold tracking-wide text-[var(--color-text)] uppercase"
          data-testid="results-title"
        >
          {displayTitle}
        </h2>

        <div
          className="font-display mb-2 text-6xl leading-none font-bold text-[var(--crimson)] tabular-nums"
          data-testid="results-score"
        >
          {score}
        </div>

        {personalBestUpdated && personalBest ? (
          <div
            className="mx-auto mb-5 inline-flex items-center gap-2 border border-[var(--steel)] bg-[var(--steel)]/15 px-3 py-1 text-xs font-semibold tracking-wider text-[var(--text)] uppercase"
            data-testid="results-personal-best"
          >
            New personal best · {personalBest.best_score}
          </div>
        ) : (
          <div className="mb-5" />
        )}

        <div className="mb-5 grid grid-cols-4 gap-3 border-y border-white/10 py-3 text-sm">
          <div>
            <p className="text-[11px] tracking-wider text-[var(--color-muted)] uppercase">
              Accuracy
            </p>
            <p
              className="font-display text-xl font-bold tabular-nums"
              data-testid="results-accuracy"
            >
              {accuracy.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-wider text-[var(--color-muted)] uppercase">Hits</p>
            <p className="font-display text-xl font-bold tabular-nums" data-testid="results-hits">
              {hits}
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-wider text-[var(--color-muted)] uppercase">Misses</p>
            <p className="font-display text-xl font-bold tabular-nums" data-testid="results-misses">
              {misses}
            </p>
          </div>
          <div>
            <p className="text-[11px] tracking-wider text-[var(--color-muted)] uppercase">
              Duration
            </p>
            <p
              className="font-display text-xl font-bold tabular-nums"
              data-testid="results-duration"
            >
              {formatMs(durationMs)}
            </p>
          </div>
        </div>

        <div className="mb-5 border border-white/10 bg-black/25 px-3 py-2 text-left">
          <p className="mb-1 text-[11px] font-semibold tracking-wider text-[var(--color-muted)] uppercase">
            Accuracy over time
          </p>
          <PerformanceChart points={performanceSeries} />
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--color-muted)]">
          <span>
            Input: <strong data-testid="results-input-mode">{inputMode}</strong>
          </span>
          <span>
            Refresh:{' '}
            <strong data-testid="results-refresh-hz">
              {refreshHz === 0 ? '…' : `${refreshHz} Hz`}
            </strong>
          </span>
          <span data-testid="results-save-status">
            {saveStatus === 'saved' ? (
              <span className="text-[var(--steel)]">Saved locally</span>
            ) : saveStatus === 'error' ? (
              <span className="text-[var(--color-danger)]">Save failed</span>
            ) : null}
          </span>
        </div>

        {lowFps && (
          <div
            className="mb-4 border border-[var(--color-danger)]/50 bg-[var(--color-danger)]/10 p-2 text-xs text-[var(--color-danger)]"
            data-testid="results-low-fps-warning"
          >
            Low FPS warning — results may be less precise
          </div>
        )}

        {mode === 'crosshair-stability' && holdTrajectories && hold ? (
          <div className="mb-5" data-testid="results-stability-trajectory">
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-[var(--color-text)] uppercase">
              Hold trajectory
            </h3>
            <div className="mb-2 flex justify-center gap-2" role="group" aria-label="Select hold">
              {holdTrajectories.map((item, i) => (
                <button
                  type="button"
                  key={item.holdIdx}
                  aria-pressed={selected === i}
                  onClick={() => setSelected(i)}
                  className="bg-[var(--bg-tertiary)] px-3 py-1 text-xs aria-pressed:bg-[var(--crimson)] aria-pressed:text-[#ECEAE6]"
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <StabilityTrajectoryPlot hold={hold} />
          </div>
        ) : mode === 'crosshair-stability' ? (
          <div className="mb-5" data-testid="results-stability-empty">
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
