export const IDLE_DURATIONS: readonly number[] = [30000, 60000, 90000] as const;

export interface ArenaIdleOverlayProps {
  readonly durationMs: number;
  readonly setDurationMs: (ms: number) => void;
  readonly onStart: () => void;
}

export function ArenaIdleOverlay({ durationMs, setDurationMs, onStart }: ArenaIdleOverlayProps) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <div
        className="w-full max-w-md rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-2xl"
        data-testid="arena-idle"
      >
        <h2 className="mb-2 text-2xl font-bold text-[var(--color-text)]">Gridshot</h2>
        <p className="mb-6 text-sm leading-relaxed text-[var(--color-muted)]">
          3×3 grid, cell spacing 12°, 3 targets active, radius L. New target appears in a random
          free cell after each hit. Score: max(0, 100×hits − 50×misses). Click Start to lock the
          pointer and begin.
        </p>
        <div className="mb-6 flex justify-center gap-3">
          {IDLE_DURATIONS.map(d => (
            <button
              key={d}
              type="button"
              onClick={() => setDurationMs(d)}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                d === durationMs
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
              }`}
            >
              {d / 1000}s
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onStart}
          data-testid="btn-start-gridshot"
          className="btn btn-primary w-full"
        >
          Start Gridshot
        </button>
      </div>
    </div>
  );
}
