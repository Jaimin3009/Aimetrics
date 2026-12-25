import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  NCS_GENRES,
  NCS_MOODS,
  filterMusicTracks,
  getAllAvailableTracks,
  useMusicStore,
  type MusicTrack,
} from '../../state/useMusicStore';
import { TrackCover } from './TrackCover';

const DRAWER_CLOSE_MS = 190;

export interface MusicDrawerProps {
  readonly currentTrack: MusicTrack | null;
  readonly skipDir?: 1 | -1;
  readonly onTogglePlay: () => void;
  readonly onNext: () => void;
  readonly onPrev: () => void;
  readonly onSelectTrack: (track: MusicTrack) => void;
  readonly onLoadLocalFolder: (files: FileList | null) => void;
  readonly onPlayOfficialPlaylist: () => void;
}

export function MusicDrawer({
  currentTrack,
  skipDir = 1,
  onTogglePlay,
  onNext,
  onPrev,
  onSelectTrack,
  onLoadLocalFolder,
  onPlayOfficialPlaylist,
}: MusicDrawerProps) {
  const {
    drawerOpen,
    setDrawerOpen,
    volume,
    setVolume,
    shuffle,
    setShuffle,
    loop,
    setLoop,
    autoPlayOnDrill,
    setAutoPlayOnDrill,
    seamlessAcrossScreens,
    setSeamlessAcrossScreens,
    softFade,
    setSoftFade,
    showDrillHud,
    setShowDrillHud,
    showVisualizer,
    setShowVisualizer,
    selectedGenre,
    setSelectedGenre,
    selectedMood,
    setSelectedMood,
    searchQuery,
    setSearchQuery,
    isPlaying,
    localTracks,
    failedTrackIds,
    statusMessage,
    clearFailedTracks,
  } = useMusicStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [prevOpen, setPrevOpen] = useState(drawerOpen);
  const [rendered, setRendered] = useState(drawerOpen);
  const [closing, setClosing] = useState(false);

  if (drawerOpen !== prevOpen) {
    setPrevOpen(drawerOpen);
    if (drawerOpen) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
    }
  }

  useEffect(() => {
    if (!closing) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(
      () => {
        setRendered(false);
        setClosing(false);
      },
      reduceMotion ? 0 : DRAWER_CLOSE_MS
    );
    return () => clearTimeout(timer);
  }, [closing]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawerOpen]);

  if (!rendered) return null;

  const allTracks = getAllAvailableTracks(localTracks);
  const filtered = filterMusicTracks(allTracks, selectedGenre, selectedMood, searchQuery);
  const failedSet = new Set(failedTrackIds);

  return (
    <div
      className={closing ? 'ncs-backdrop is-closing' : 'ncs-backdrop'}
      role="presentation"
      onClick={e => {
        if (e.target === e.currentTarget) setDrawerOpen(false);
      }}
      data-testid="music-drawer-backdrop"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="NCS Background Music Player"
        data-testid="music-drawer"
        className={closing ? 'ncs-drawer is-closing' : 'ncs-drawer'}
      >
        <div
          className="ncs-stagger flex items-center justify-between border-b border-white/10 px-5 py-4"
          style={{ '--ncs-i': 0 } as CSSProperties}
        >
          <div>
            <p className="text-[10px] font-semibold tracking-[0.22em] text-[var(--steel)] uppercase">
              NCS Music System
            </p>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[var(--text)] uppercase">
              Background Audio
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close music drawer"
            data-testid="music-drawer-close"
            className="btn btn-ghost ncs-ctrl-btn px-2 py-1 text-lg leading-none"
          >
            ×
          </button>
        </div>

        {/* Now Playing */}
        <div
          className="ncs-stagger border-b border-white/10 bg-black/40 px-5 py-4"
          style={{ '--ncs-i': 1 } as CSSProperties}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div key={`cov-${currentTrack?.id ?? 'none'}`} className="ncs-cover-pop shrink-0">
              <TrackCover track={currentTrack} size="lg" />
            </div>
            <div
              key={`meta-${currentTrack?.id ?? 'none'}`}
              className={
                skipDir < 0
                  ? 'ncs-track-swap-prev min-w-0 flex-1'
                  : 'ncs-track-swap-next min-w-0 flex-1'
              }
            >
              <div className="flex items-center gap-2">
                {showVisualizer && (
                  <div className={isPlaying ? 'ncs-eq is-playing' : 'ncs-eq'} aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                )}
                <p
                  className="truncate text-sm font-semibold text-[var(--text)]"
                  data-testid="music-now-playing"
                >
                  {currentTrack ? currentTrack.title : 'No track selected'}
                </p>
              </div>
              <p className="truncate text-xs font-medium text-[var(--text)]/80">
                {currentTrack ? currentTrack.artist : 'Offline / Ready'}
              </p>
              <p className="truncate text-[11px] text-[var(--muted)]">
                {currentTrack ? currentTrack.attribution : 'Pick a track or load /music/ncs/'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              className="btn btn-secondary ncs-ctrl-btn ncs-ctrl-btn--prev px-3 py-1.5 text-xs"
              aria-label="Previous track"
              data-testid="music-prev"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className={
                isPlaying
                  ? 'btn btn-primary ncs-ctrl-btn ncs-ctrl-btn--play is-playing flex-1 py-1.5 text-xs font-semibold tracking-wider uppercase'
                  : 'btn btn-primary ncs-ctrl-btn ncs-ctrl-btn--play flex-1 py-1.5 text-xs font-semibold tracking-wider uppercase'
              }
              data-testid="music-toggle-play"
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={onNext}
              className="btn btn-secondary ncs-ctrl-btn ncs-ctrl-btn--next px-3 py-1.5 text-xs"
              aria-label="Next track"
              data-testid="music-next"
            >
              Next
            </button>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <label
              htmlFor="ncs-volume-slider"
              className="text-[11px] font-semibold tracking-wider text-[var(--muted)] uppercase"
            >
              Music Vol
            </label>
            <input
              id="ncs-volume-slider"
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={e => setVolume(Number(e.target.value) / 100)}
              className="flex-1"
              aria-label="Music volume"
              data-testid="music-volume-slider"
            />
            <span
              className="w-10 text-right font-mono text-xs text-[var(--text)] tabular-nums"
              data-testid="music-volume-value"
            >
              {Math.round(volume * 100)}%
            </span>
          </div>

          <p className="mt-2 text-[10px] text-[var(--muted)]">
            Independent from SFX volume · Alt+P Play/Pause · Alt+←/→ Skip · Alt+↑/↓ Vol ±5%
          </p>

          {statusMessage && (
            <p
              role="status"
              data-testid="music-status"
              className="mt-2 border border-[var(--ember)]/40 bg-[var(--ember)]/10 px-2.5 py-1 text-[11px] text-[var(--ember)]"
            >
              {statusMessage}
            </p>
          )}
        </div>

        <div className="ncs-drawer-scroll space-y-5">
          {/* Quick 3-tier sources */}
          <div
            className="ncs-stagger flex flex-wrap gap-2"
            style={{ '--ncs-i': 2 } as CSSProperties}
          >
            <button
              type="button"
              onClick={onPlayOfficialPlaylist}
              className="btn btn-secondary ncs-ctrl-btn flex-1 py-1.5 text-xs"
              data-testid="music-official-playlist"
            >
              Official NCS Playlist
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn btn-secondary ncs-ctrl-btn flex-1 py-1.5 text-xs"
              data-testid="music-load-local"
            >
              Load /music/ncs/ ({localTracks.length})
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".mp3,.wav,.ogg,.m4a,.flac,audio/*"
              className="sr-only"
              onChange={e => onLoadLocalFolder(e.target.files)}
            />
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="flex items-center justify-between border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span>Shuffle All NCS</span>
              <input
                type="checkbox"
                checked={shuffle}
                onChange={e => setShuffle(e.target.checked)}
                data-testid="music-shuffle-toggle"
              />
            </label>
            <label className="flex items-center justify-between border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span>Loop Track</span>
              <input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span>Auto-play Drill</span>
              <input
                type="checkbox"
                checked={autoPlayOnDrill}
                onChange={e => setAutoPlayOnDrill(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span>Seamless Playback</span>
              <input
                type="checkbox"
                checked={seamlessAcrossScreens}
                onChange={e => setSeamlessAcrossScreens(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span>500ms Soft Fade</span>
              <input
                type="checkbox"
                checked={softFade}
                onChange={e => setSoftFade(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span>Drill Corner HUD</span>
              <input
                type="checkbox"
                checked={showDrillHud}
                onChange={e => setShowDrillHud(e.target.checked)}
              />
            </label>
            <label className="col-span-2 flex items-center justify-between border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span>Mini Equalizer Visualizer (low CPU)</span>
              <input
                type="checkbox"
                checked={showVisualizer}
                onChange={e => setShowVisualizer(e.target.checked)}
              />
            </label>
          </div>

          {/* Search & Filters */}
          <div className="space-y-3">
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search NCS tracks, artists, genres…"
              aria-label="Search NCS tracks"
              data-testid="music-search-input"
              className="input"
            />

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by genre">
              {NCS_GENRES.map(genre => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={selectedGenre === genre ? 'ncs-chip is-active' : 'ncs-chip'}
                >
                  {genre}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by mood">
              {NCS_MOODS.map(mood => (
                <button
                  key={mood}
                  type="button"
                  onClick={() => setSelectedMood(mood)}
                  className={selectedMood === mood ? 'ncs-chip is-active' : 'ncs-chip'}
                >
                  {mood}
                </button>
              ))}
            </div>
          </div>

          {/* Track Queue */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--muted)] uppercase">
                Catalog Queue ({filtered.length})
              </p>
              {failedTrackIds.length > 0 && (
                <button
                  type="button"
                  onClick={clearFailedTracks}
                  className="text-[11px] text-[var(--steel)] underline"
                >
                  Retry failed ({failedTrackIds.length})
                </button>
              )}
            </div>

            <div className="space-y-1" data-testid="music-track-list">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--muted)]">
                  No tracks match your filter.
                </p>
              ) : (
                filtered.map(track => {
                  const active = currentTrack?.id === track.id;
                  const failed = failedSet.has(track.id);
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => onSelectTrack(track)}
                      className={active ? 'ncs-track-row is-active' : 'ncs-track-row'}
                    >
                      <TrackCover track={track} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--text)]">
                          {track.title}
                        </p>
                        <p className="truncate text-[11px] text-[var(--muted)]">
                          {track.artist} · {track.genre}
                          {track.bpm ? ` · ${track.bpm} BPM` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] font-semibold tracking-wider text-[var(--muted)] uppercase">
                        {failed
                          ? 'Skipped'
                          : track.source === 'local'
                            ? 'Local'
                            : track.mood.split(' ')[0]}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
