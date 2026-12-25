import { useState } from 'react';
import type { InputMode } from '../../input/pointerLockShell';
import {
  useSettingsStore,
  type ArenaTheme,
  type CrosshairStyle,
  type TargetColor,
} from '../../state/useSettingsStore';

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
      className="pointer-events-none fixed bottom-4 left-4 z-50 border border-[var(--ember)]/70 bg-[rgba(9,9,11,0.84)] px-3 py-1.5 text-xs font-medium text-[var(--ember)]"
    >
      Adjusted mouse input — OS pointer acceleration may affect results.
    </div>
  );
}

export interface PauseOverlayProps {
  paused: boolean;
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}

const TARGET_COLOR_OPTIONS: readonly TargetColor[] = [
  'red',
  'green',
  'blue',
  'yellow',
  'orange',
  'cyan',
  'purple',
  'white',
];

export function PauseOverlay({ paused, onResume, onRestart, onExit }: PauseOverlayProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    crosshair,
    target,
    arenaTheme,
    soundEnabled,
    soundVolume,
    setCrosshairStyle,
    setCrosshairSize,
    setCrosshairColor,
    setTargetColor,
    setArenaTheme,
    setSoundEnabled,
    setSoundVolume,
  } = useSettingsStore();

  if (!paused) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paused"
      data-testid="pause-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="modal-content relative z-10 w-full max-w-md border border-[var(--border-crimson)] bg-[var(--surface)] p-7 text-center">
        <h2 className="font-display mb-1 text-4xl font-bold tracking-wide text-[var(--text)] uppercase">
          Paused
        </h2>
        <p data-testid="pause-message" className="mb-6 text-sm text-[var(--muted)]">
          Choose an option below to continue
        </p>

        {settingsOpen ? (
          <div className="mb-6 space-y-4 text-left text-sm" data-testid="pause-settings-panel">
            <div>
              <label className="mb-1 block text-xs font-semibold tracking-wider text-[var(--muted)] uppercase">
                Background
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['daylight', 'dark'] as ArenaTheme[]).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setArenaTheme(mode)}
                    className={`border px-3 py-1.5 text-xs font-semibold uppercase ${
                      arenaTheme === mode
                        ? 'border-[var(--crimson)] bg-[var(--crimson)] text-[#ECEAE6]'
                        : 'border-[var(--border-hairline)] bg-black/30 text-[var(--text)]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold tracking-wider text-[var(--muted)] uppercase">
                  Crosshair
                </label>
                <select
                  value={crosshair.style}
                  onChange={e => setCrosshairStyle(e.target.value as CrosshairStyle)}
                  className="select"
                >
                  <option value="dot">Dot</option>
                  <option value="cross">Cross</option>
                  <option value="both">Dot + Cross</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold tracking-wider text-[var(--muted)] uppercase">
                  Target color
                </label>
                <select
                  value={target.color}
                  onChange={e => setTargetColor(e.target.value as TargetColor)}
                  className="select"
                >
                  {TARGET_COLOR_OPTIONS.map(c => (
                    <option key={c} value={c}>
                      {c.charAt(0).toUpperCase() + c.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold tracking-wider text-[var(--muted)] uppercase">
                  Size ({crosshair.size}px)
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={crosshair.size}
                  onChange={e => setCrosshairSize(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold tracking-wider text-[var(--muted)] uppercase">
                  Crosshair color
                </label>
                <input
                  type="color"
                  value={crosshair.color}
                  onChange={e => setCrosshairColor(e.target.value)}
                  className="h-9 w-full cursor-pointer border border-[var(--border-hairline)] bg-transparent"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-semibold tracking-wider text-[var(--muted)] uppercase">
                <span>
                  Sound volume ({soundEnabled ? `${Math.round(soundVolume * 100)}%` : 'Off'})
                </span>
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={e => setSoundEnabled(e.target.checked)}
                />
              </label>
              <input
                type="range"
                min={0}
                max={100}
                disabled={!soundEnabled}
                value={Math.round(soundVolume * 100)}
                onChange={e => setSoundVolume(Number(e.target.value) / 100)}
                className="w-full"
              />
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="btn btn-secondary w-full"
            >
              Done
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onResume}
            data-testid="btn-resume"
            className="btn btn-primary relative z-10"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            data-testid="btn-restart"
            className="btn btn-secondary relative z-10"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(v => !v)}
            data-testid="btn-pause-settings"
            className="btn btn-secondary relative z-10"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onExit}
            data-testid="btn-exit"
            className="btn btn-secondary relative z-10"
          >
            Exit
          </button>
        </div>
      </div>
    </div>
  );
}
