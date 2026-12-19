export interface ArenaHudProps {
  visible: boolean;
  remainingMs: number;
  score: number;
  accuracy: number;
  hits: number;
  misses: number;
}

export function shouldUpdateHud(lastUpdateMs: number, nowMs: number, minIntervalMs = 100): boolean {
  return nowMs - lastUpdateMs >= minIntervalMs;
}

function formatMs(ms: number): string {
  const totalMs = Math.max(0, Math.round(ms));
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function ArenaHud({ visible, remainingMs, score, accuracy, hits, misses }: ArenaHudProps) {
  if (!visible) return null;
  return (
    <div className="fixed top-6 right-6 z-50 flex flex-col gap-3" data-testid="arena-hud">
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[var(--color-text)] shadow-lg">
        <div className="text-xs font-semibold tracking-wider text-[var(--color-muted)] uppercase">
          Arena
        </div>
        <div className="mt-2 space-y-2 font-mono text-sm">
          <div className="flex justify-between" data-testid="hud-timer">
            <span>Time</span>
            <span>{formatMs(remainingMs)}</span>
          </div>
          <div className="flex justify-between" data-testid="hud-score">
            <span>Score</span>
            <span>{score}</span>
          </div>
          <div className="flex justify-between" data-testid="hud-accuracy">
            <span>Accuracy</span>
            <span>{accuracy.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between" data-testid="hud-hits">
            <span>Hits</span>
            <span>{hits}</span>
          </div>
          <div className="flex justify-between" data-testid="hud-misses">
            <span>Misses</span>
            <span>{misses}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
