import { useMusicStore, type MusicTrack } from '../../state/useMusicStore';
import { TrackCover } from './TrackCover';

export interface MiniDrillHudProps {
  readonly currentTrack: MusicTrack | null;
  readonly skipDir?: 1 | -1;
  readonly onTogglePlay: () => void;
  readonly onNext: () => void;
}

/**
 * Ultra-minimal floating bottom-right corner pill shown during active drills.
 * Tiny footprint keeps the aiming area and top-center HUD completely clear.
 */
export function MiniDrillHud({
  currentTrack,
  skipDir = 1,
  onTogglePlay,
  onNext,
}: MiniDrillHudProps) {
  const { inDrill, showDrillHud, isPlaying, volume, setVolume, showVisualizer } = useMusicStore();

  if (!inDrill || !showDrillHud || !currentTrack) return null;

  return (
    <div
      className="ncs-drill-hud"
      role="region"
      aria-label="Music quick controls"
      data-testid="music-drill-hud"
    >
      <div key={`hud-cov-${currentTrack.id}`} className="ncs-cover-pop shrink-0">
        <TrackCover track={currentTrack} size="sm" />
      </div>
      <div
        key={`hud-meta-${currentTrack.id}`}
        className={
          skipDir < 0 ? 'ncs-track-swap-prev min-w-0 flex-1' : 'ncs-track-swap-next min-w-0 flex-1'
        }
      >
        <div className="flex items-center gap-1.5">
          {showVisualizer && (
            <div className={isPlaying ? 'ncs-eq is-playing' : 'ncs-eq'} aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          )}
          <p className="truncate text-[11px] leading-tight font-semibold text-[var(--text)]">
            {currentTrack.title}
          </p>
        </div>
        <p className="truncate text-[10px] leading-tight text-[var(--muted)]">
          {currentTrack.artist}
        </p>
      </div>
      <button
        type="button"
        onClick={onTogglePlay}
        className="ncs-drill-hud-btn"
        aria-label={isPlaying ? 'Pause music' : 'Play music'}
      >
        {isPlaying ? '❚❚' : '▶'}
      </button>
      <button type="button" onClick={onNext} className="ncs-drill-hud-btn" aria-label="Skip track">
        »
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(volume * 100)}
        onChange={e => setVolume(Number(e.target.value) / 100)}
        aria-label="Mini music volume"
        className="w-16"
      />
    </div>
  );
}
