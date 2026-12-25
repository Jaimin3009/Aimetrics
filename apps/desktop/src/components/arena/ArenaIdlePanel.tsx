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
  readonly onBack?: () => void;
}

export function ArenaIdlePanel({
  modeId,
  name,
  difficulty,
  durationLabel,
  modeOptions,
  onModeOptionsChange,
  onStart,
  onBack,
}: ArenaIdlePanelProps) {
  const valorantDifficulty = (modeOptions?.['difficulty'] ?? 'medium') as string;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center p-6 text-center"
      data-testid="arena-idle"
    >
      <p
        className="mb-2 text-xs font-semibold tracking-[0.26em] text-[var(--muted)] uppercase"
        data-testid="arena-idle-title"
      >
        {name} · {difficulty} · {durationLabel}
      </p>

      <button
        type="button"
        onClick={() => onStart(modeOptions ?? {})}
        data-testid={`btn-start-${modeId}`}
        className="group cursor-pointer border border-[var(--crimson)] bg-[rgba(9,9,11,0.72)] px-12 py-6 transition-colors duration-150 hover:bg-[var(--crimson)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--crimson)]"
      >
        <span className="font-display block text-4xl font-bold tracking-[0.06em] text-[#ECEAE6] uppercase sm:text-5xl">
          Click to start
        </span>
        <span className="mt-2 block text-xs tracking-[0.2em] text-[#ECEAE6]/75 uppercase">
          Locks mouse · Press Esc to pause
        </span>
      </button>

      {modeId === 'valorant-practice' && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <span className="self-center text-xs text-[var(--muted)]">Difficulty</span>
          {VALORANT_PRACTICE_DIFFICULTIES.map(value => (
            <button
              key={value}
              type="button"
              onClick={() => onModeOptionsChange({ difficulty: value })}
              data-testid={`difficulty-${value}`}
              className={`border px-3 py-1.5 text-xs font-semibold uppercase transition-colors ${
                valorantDifficulty === value
                  ? 'border-[var(--crimson)] bg-[var(--crimson)] text-[#ECEAE6]'
                  : 'border-white/20 bg-black/40 text-[#ECEAE6] hover:border-white/40'
              }`}
            >
              {valorantPracticeDifficultyLabel(value)}
            </button>
          ))}
        </div>
      )}

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          data-testid="btn-idle-back"
          className="mt-6 cursor-pointer text-xs font-medium tracking-[0.18em] text-[#ECEAE6]/75 uppercase underline-offset-4 transition-colors hover:text-[#ECEAE6] hover:underline"
        >
          Back to training
        </button>
      )}
    </div>
  );
}
