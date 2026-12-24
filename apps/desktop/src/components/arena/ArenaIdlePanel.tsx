import {
  VALORANT_PRACTICE_DIFFICULTIES,
  valorantPracticeDifficultyLabel,
} from '../training/modeCatalog';

export interface ArenaIdlePanelProps {
  readonly modeId: string;
  readonly name: string;
  readonly description: string;
  readonly difficulty: string;
  readonly durationLabel: string;
  readonly modeOptions: Record<string, unknown> | null;
  readonly onModeOptionsChange: (options: Record<string, unknown>) => void;
  readonly onStart: (options: Record<string, unknown>) => void;
}

export function ArenaIdlePanel({
  modeId,
  name,
  description,
  difficulty,
  durationLabel,
  modeOptions,
  onModeOptionsChange,
  onStart,
}: ArenaIdlePanelProps) {
  const valorantDifficulty = (modeOptions?.['difficulty'] ?? 'medium') as string;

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
        {modeId === 'valorant-practice' && (
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            <span className="self-center text-xs text-[var(--text-tertiary)]">Difficulty</span>
            {VALORANT_PRACTICE_DIFFICULTIES.map(value => (
              <button
                key={value}
                type="button"
                onClick={() => onModeOptionsChange({ difficulty: value })}
                data-testid={`difficulty-${value}`}
                className={`border-color-[var(--border-subtle)] rounded-md border bg-[var(--bg-tertiary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${
                  valorantDifficulty === value
                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-[var(--bg-base)]'
                    : ''
                }`}
              >
                {valorantPracticeDifficultyLabel(value)}
              </button>
            ))}
          </div>
        )}
        <div className="mb-6 flex items-center justify-center gap-3 text-xs sm:text-sm">
          <span className={`difficulty-chip difficulty-chip--${difficulty.toLowerCase()}`}>
            {difficulty}
          </span>
          <span className="text-[var(--text-tertiary)]">⏱ {durationLabel}</span>
        </div>
        <button
          type="button"
          onClick={() => onStart(modeOptions ?? {})}
          data-testid={`btn-start-${modeId}`}
          className="btn btn-primary w-full"
        >
          Start {name}
        </button>
      </div>
    </div>
  );
}
