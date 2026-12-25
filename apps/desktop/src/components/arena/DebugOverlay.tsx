export interface DebugOverlayProps {
  readonly visible: boolean;
  readonly inputMode: 'unadjusted' | 'adjusted';
  readonly countsPerSec: number;
  readonly eventRateHz: number;
  readonly refreshHz: number;
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly lastFrameTimeMs: number;
  readonly lowFps: boolean;
}

function formatFixed(value: number, decimals: number): string {
  return value.toFixed(decimals);
}

export function DebugOverlay({
  visible,
  inputMode,
  countsPerSec,
  eventRateHz,
  refreshHz,
  yawDeg,
  pitchDeg,
  lastFrameTimeMs,
  lowFps,
}: DebugOverlayProps) {
  if (!visible) return null;
  return (
    <div
      role="region"
      aria-label="Debug overlay"
      data-testid="debug-overlay"
      className="pointer-events-none fixed top-4 left-4 z-50 max-w-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]/90 p-4 font-mono text-xs text-[var(--color-text)] shadow-lg backdrop-blur-sm"
    >
      <h3 className="mb-3 text-sm font-semibold tracking-wider text-[var(--color-accent)] uppercase">
        Debug
      </h3>
      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Input mode</span>
          <span>{inputMode}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Counts/sec</span>
          <span>{countsPerSec}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Event rate Hz</span>
          <span>{formatFixed(eventRateHz, 1)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Refresh Hz</span>
          <span>{refreshHz === 0 ? '…' : refreshHz}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Yaw</span>
          <span>{formatFixed(yawDeg, 2)}°</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Pitch</span>
          <span>{formatFixed(pitchDeg, 2)}°</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Frame ms</span>
          <span>{formatFixed(lastFrameTimeMs, 2)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-muted)]">Low FPS</span>
          <span className={lowFps ? 'text-[var(--color-danger)]' : 'text-[var(--color-ok)]'}>
            {lowFps ? 'yes' : 'no'}
          </span>
        </div>
      </div>
      <p className="mt-3 text-[var(--color-muted)]">Toggle with F3</p>
    </div>
  );
}
