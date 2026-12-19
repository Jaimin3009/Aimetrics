import type { InputMode } from '../../input/pointerLockShell';

export interface InputStatusBannerProps {
  inputMode: InputMode;
}

export function InputStatusBanner({ inputMode }: InputStatusBannerProps) {
  if (inputMode === 'unadjusted') return null;
  return (
    <div
      role="status"
      aria-label="Input mode warning"
      data-testid="input-fallback-banner"
      className="fixed top-4 left-4 z-50 rounded-lg border border-[var(--color-warn)] bg-[var(--color-warn)]/10 px-3 py-2 text-sm text-[var(--color-warn)] shadow-md"
    >
      OS pointer acceleration may affect measurements.
    </div>
  );
}

export interface PauseOverlayProps {
  paused: boolean;
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export function PauseOverlay({ paused, onResume, onRestart, onExit }: PauseOverlayProps) {
  if (!paused) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paused"
      data-testid="pause-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="modal-content text-center">
        <h2 className="mb-2 text-lg font-semibold text-[var(--color-text)]">Paused</h2>
        <p data-testid="pause-message" className="mb-6 text-[var(--color-muted)]">
          Click to resume
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onResume}
            data-testid="btn-resume"
            className="btn btn-primary"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            data-testid="btn-restart"
            className="btn btn-secondary"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onExit}
            data-testid="btn-exit"
            className="btn btn-secondary"
          >
            Exit
          </button>
        </div>
      </div>
    </div>
  );
}
