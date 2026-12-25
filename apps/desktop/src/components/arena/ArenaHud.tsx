export interface ArenaHudProps {
  visible: boolean;
  remainingMs: number;
  totalDurationMs?: number;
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

export function ArenaHud({
  visible,
  remainingMs,
  totalDurationMs = 60000,
  score,
  accuracy,
  hits,
  misses,
}: ArenaHudProps) {
  if (!visible) return null;
  const pct =
    totalDurationMs > 0 ? Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100)) : 0;

  return (
    <div
      className="pointer-events-none fixed top-4 left-1/2 z-50 -translate-x-1/2"
      data-testid="arena-hud"
    >
      <div className="flex items-center gap-6 border border-white/15 bg-[rgba(9,9,11,0.78)] px-6 py-2.5 text-[#ECEAE6]">
        <div className="text-center" data-testid="hud-score">
          <div className="text-[10px] font-semibold tracking-[0.18em] text-[#9A9DA6] uppercase">
            Score
          </div>
          <div className="font-display text-2xl leading-tight font-bold tabular-nums">{score}</div>
        </div>

        <div className="min-w-[116px] text-center" data-testid="hud-timer">
          <div className="font-display text-4xl leading-none font-bold tracking-wider tabular-nums">
            {formatMs(remainingMs)}
          </div>
          <div className="mt-1.5 h-[3px] w-full overflow-hidden bg-white/15">
            <div className="h-full bg-[#C8363F]" style={{ width: `${pct.toFixed(1)}%` }} />
          </div>
        </div>

        <div className="text-center" data-testid="hud-accuracy">
          <div className="text-[10px] font-semibold tracking-[0.18em] text-[#9A9DA6] uppercase">
            Accuracy
          </div>
          <div className="font-display text-2xl leading-tight font-bold tabular-nums">
            {accuracy.toFixed(1)}%
          </div>
        </div>

        <span className="sr-only" data-testid="hud-hits">
          {hits}
        </span>
        <span className="sr-only" data-testid="hud-misses">
          {misses}
        </span>
      </div>
    </div>
  );
}
