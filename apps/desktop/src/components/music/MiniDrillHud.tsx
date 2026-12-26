import { useMusicStore, type MusicTrack } from '../../state/useMusicStore';
import { TrackCover } from './TrackCover';

export interface MiniDrillHudProps {
  readonly currentTrack: MusicTrack | null;
  readonly skipDir?: 1 | -1;
}

/**
 * Ultra-minimal, click-through bottom-right corner status pill during active drills.
 * Visualizer is strictly OFF during drills, and pointer-events-none ensures zero
 * interference with aim flicks or clicks. Hotkeys control playback (Alt+P/Arrows).
 */
export function MiniDrillHud({ currentTrack, skipDir = 1 }: MiniDrillHudProps) {
  const { inDrill, showDrillHud, isPlaying } = useMusicStore();

  if (!inDrill || !showDrillHud || !currentTrack) return null;

  return (
    <div
      className="ncs-drill-hud"
      role="status"
      aria-label="Current music track"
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
        <p className="truncate text-[11px] leading-tight font-semibold text-[var(--text)]">
          {currentTrack.title}
        </p>
        <p className="truncate text-[10px] leading-tight text-[var(--muted)]">
          {currentTrack.artist} · {isPlaying ? 'Playing' : 'Paused'} · Alt+P / →
        </p>
      </div>
    </div>
  );
}
