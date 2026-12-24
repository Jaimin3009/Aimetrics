export interface ArenaIdlePanelProps {
  readonly modeId: string;
  readonly name: string;
  readonly description: string;
  readonly difficulty: string;
  readonly durationLabel: string;
  readonly onStart: () => void;
}

export function ArenaIdlePanel({
  modeId,
  name,
  description,
  difficulty,
  durationLabel,
  onStart,
}: ArenaIdlePanelProps) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6">
      <div
        className="glass-pane w-full max-w-md rounded-lg p-8 text-center shadow-2xl"
        data-testid="arena-idle"
      >
        <h2
          className="mb-2 text-2xl font-bold text-[var(--text-primary)]"
          data-testid="arena-idle-title"
        >
          {name}
        </h2>
        <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">{description}</p>
        <div className="mb-6 flex items-center justify-center gap-3 text-xs sm:text-sm">
          <span className={`difficulty-chip difficulty-chip--${difficulty.toLowerCase()}`}>
            {difficulty}
          </span>
          <span className="text-[var(--text-tertiary)]">⏱ {durationLabel}</span>
        </div>
        <button
          type="button"
          onClick={onStart}
          data-testid={`btn-start-${modeId}`}
          className="btn btn-primary w-full"
        >
          Start {name}
        </button>
      </div>
    </div>
  );
}
