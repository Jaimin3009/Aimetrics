import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { LayeredBackground } from '../ui/LayeredBackground';
import {
  NCS_GENRES,
  NCS_MOODS,
  filterMusicTracks,
  getAllAvailableTracks,
  useMusicStore,
  type MusicTrack,
} from '../../state/useMusicStore';
import { useSettingsStore } from '../../state/useSettingsStore';
import { TrackCover } from './TrackCover';

const OPEN_MS = 700;
const CLOSE_MS = 500;
const REVEAL_EASING = 'cubic-bezier(0.76, 0, 0.24, 1)';

function getTriggerGeometry(button: HTMLElement | null) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rect = button?.getBoundingClientRect();
  const cx = rect ? rect.left + rect.width / 2 : vw - 140;
  const cy = rect ? rect.top + rect.height / 2 : 48;
  const maxX = Math.max(cx, vw - cx);
  const maxY = Math.max(cy, vh - cy);
  const radius = Math.hypot(maxX, maxY) + 16;
  return { cx, cy, radius };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export interface MusicDrawerProps {
  readonly currentTrack: MusicTrack | null;
  readonly skipDir?: 1 | -1;
  readonly triggerRef?: RefObject<HTMLButtonElement | null>;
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
  triggerRef,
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

  const { soundEnabled, soundVolume, setSoundVolume } = useSettingsStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const circleAnimRef = useRef<Animation | null>(null);
  const ringAnimRef = useRef<Animation | null>(null);
  const animDirRef = useRef<'open' | 'close'>('open');
  const isOpenRef = useRef(drawerOpen);

  const [prevOpen, setPrevOpen] = useState(drawerOpen);
  const [rendered, setRendered] = useState(drawerOpen);

  if (drawerOpen !== prevOpen) {
    setPrevOpen(drawerOpen);
    if (drawerOpen) {
      setRendered(true);
    }
  }

  const animateOverlay = useCallback(
    (open: boolean) => {
      const overlay = overlayRef.current;
      const ring = ringRef.current;
      if (!overlay) return;

      if (prefersReducedMotion() || typeof overlay.animate !== 'function') {
        circleAnimRef.current?.cancel();
        ringAnimRef.current?.cancel();
        circleAnimRef.current = null;
        ringAnimRef.current = null;
        if (!open) setRendered(false);
        return;
      }

      const { cx, cy, radius } = getTriggerGeometry(triggerRef?.current ?? null);
      if (ring) {
        ring.style.left = `${cx - 1}px`;
        ring.style.top = `${cy - 1}px`;
      }

      const existing = circleAnimRef.current;
      if (existing && existing.playState === 'running') {
        const rate =
          animDirRef.current === 'open'
            ? open
              ? 1
              : -(OPEN_MS / CLOSE_MS)
            : open
              ? -(CLOSE_MS / OPEN_MS)
              : 1;
        existing.playbackRate = rate;
        if (ringAnimRef.current && ringAnimRef.current.playState === 'running') {
          ringAnimRef.current.playbackRate = rate;
        }
        existing.onfinish = () => {
          overlay.style.clipPath = isOpenRef.current
            ? `circle(${radius}px at ${cx}px ${cy}px)`
            : '';
          existing.cancel();
          circleAnimRef.current = null;
          if (!isOpenRef.current) setRendered(false);
        };
        return;
      }

      animDirRef.current = open ? 'open' : 'close';
      const startClip = open
        ? `circle(0px at ${cx}px ${cy}px)`
        : `circle(${radius}px at ${cx}px ${cy}px)`;
      const endClip = open
        ? `circle(${radius}px at ${cx}px ${cy}px)`
        : `circle(0px at ${cx}px ${cy}px)`;
      const duration = open ? OPEN_MS : CLOSE_MS;

      const anim = overlay.animate([{ clipPath: startClip }, { clipPath: endClip }], {
        duration,
        easing: REVEAL_EASING,
        fill: 'forwards',
      });
      circleAnimRef.current = anim;

      anim.onfinish = () => {
        overlay.style.clipPath = isOpenRef.current ? `circle(${radius}px at ${cx}px ${cy}px)` : '';
        anim.cancel();
        circleAnimRef.current = null;
        if (!isOpenRef.current) setRendered(false);
      };

      if (ring && typeof ring.animate === 'function') {
        ringAnimRef.current?.cancel();
        const ringStart = open ? 'scale(1)' : `scale(${radius})`;
        const ringEnd = open ? `scale(${radius})` : 'scale(1)';
        const rAnim = ring.animate(
          [
            { transform: ringStart, opacity: open ? 0.85 : 0 },
            { transform: `scale(${radius * 0.55})`, opacity: 0.9 },
            { transform: ringEnd, opacity: 0 },
          ],
          { duration, easing: REVEAL_EASING, fill: 'none' }
        );
        ringAnimRef.current = rAnim;
        rAnim.onfinish = () => {
          ringAnimRef.current = null;
        };
      }
    },
    [triggerRef]
  );

  useEffect(() => {
    isOpenRef.current = drawerOpen;
    if (drawerOpen) {
      const id = requestAnimationFrame(() => animateOverlay(true));
      return () => cancelAnimationFrame(id);
    }
    if (rendered) {
      const id = requestAnimationFrame(() => animateOverlay(false));
      return () => cancelAnimationFrame(id);
    }
  }, [drawerOpen, rendered, animateOverlay]);

  useEffect(() => {
    if (!drawerOpen || prefersReducedMotion()) return;
    const handleResize = () => {
      const overlay = overlayRef.current;
      if (!overlay || circleAnimRef.current) return;
      const { cx, cy, radius } = getTriggerGeometry(triggerRef?.current ?? null);
      overlay.style.clipPath = `circle(${radius}px at ${cx}px ${cy}px)`;
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawerOpen, triggerRef]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setDrawerOpen(false);
        triggerRef?.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawerOpen, triggerRef]);

  if (!rendered) return null;

  const allTracks = getAllAvailableTracks(localTracks);
  const filtered = filterMusicTracks(allTracks, selectedGenre, selectedMood, searchQuery);
  const failedSet = new Set(failedTrackIds);

  return (
    <>
      <div
        ref={ringRef}
        className={rendered ? 'ncs-ring is-rendered' : 'ncs-ring'}
        aria-hidden="true"
      />

      <div
        ref={overlayRef}
        role="dialog"
        aria-modal="true"
        aria-label="NCS Background Music Player"
        data-testid="music-drawer"
        className={drawerOpen ? 'ncs-overlay is-rendered is-open' : 'ncs-overlay is-rendered'}
      >
        <LayeredBackground className="layered-bg--menu" />

        <div className="ncs-overlay-inner">
          <div className="ncs-overlay-grid">
            {/* Left column: Now Playing & Controls */}
            <section className="ncs-player-col">
              <div
                className="ncs-stagger flex items-start justify-between gap-4"
                style={{ '--ncs-i': 0 } as CSSProperties}
              >
                <div>
                  <p className="menu-eyebrow mb-2">NCS Music System</p>
                  <h2 className="font-display text-4xl leading-none font-bold tracking-wide text-[var(--text)] uppercase sm:text-5xl">
                    Background Audio
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    triggerRef?.current?.focus();
                  }}
                  aria-label="Close music drawer"
                  data-testid="music-drawer-close"
                  className="btn btn-ghost ncs-ctrl-btn px-2.5 py-1 text-2xl leading-none"
                >
                  ×
                </button>
              </div>

              <div
                className="ncs-glass-panel ncs-stagger mt-6 p-6"
                style={{ '--ncs-i': 1 } as CSSProperties}
              >
                <div className="flex items-center gap-4 overflow-hidden">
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
                        <div
                          className={isPlaying ? 'ncs-eq is-playing' : 'ncs-eq'}
                          aria-hidden="true"
                        >
                          <span />
                          <span />
                          <span />
                        </div>
                      )}
                      <p
                        className="font-display truncate text-2xl font-bold text-[var(--text)]"
                        data-testid="music-now-playing"
                      >
                        {currentTrack ? currentTrack.title : 'No track selected'}
                      </p>
                    </div>
                    <p className="truncate text-sm font-medium text-[var(--text)]/85">
                      {currentTrack ? currentTrack.artist : 'Offline / Ready'}
                    </p>
                    <p className="truncate text-xs text-[var(--muted)]">
                      {currentTrack ? currentTrack.attribution : 'Pick a track or load /music/ncs/'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onPrev}
                    className="btn btn-secondary ncs-ctrl-btn ncs-ctrl-btn--prev px-4 py-2 text-xs"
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
                        ? 'btn btn-primary ncs-ctrl-btn ncs-ctrl-btn--play is-playing flex-1 py-2 text-xs font-semibold tracking-wider uppercase'
                        : 'btn btn-primary ncs-ctrl-btn ncs-ctrl-btn--play flex-1 py-2 text-xs font-semibold tracking-wider uppercase'
                    }
                    data-testid="music-toggle-play"
                  >
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    className="btn btn-secondary ncs-ctrl-btn ncs-ctrl-btn--next px-4 py-2 text-xs"
                    aria-label="Next track"
                    data-testid="music-next"
                  >
                    Next
                  </button>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <label
                      htmlFor="ncs-volume-slider"
                      className="w-20 shrink-0 text-[11px] font-semibold tracking-wider text-[var(--muted)] uppercase"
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

                  <div className="flex items-center gap-3">
                    <label
                      htmlFor="ncs-sfx-volume-slider"
                      className="w-20 shrink-0 text-[11px] font-semibold tracking-wider text-[var(--muted)] uppercase"
                    >
                      Drill SFX
                    </label>
                    <input
                      id="ncs-sfx-volume-slider"
                      type="range"
                      min={0}
                      max={100}
                      disabled={!soundEnabled}
                      value={Math.round(soundVolume * 100)}
                      onChange={e => setSoundVolume(Number(e.target.value) / 100)}
                      className="flex-1"
                      aria-label="Drill sound effects volume"
                      data-testid="music-sfx-volume-slider"
                    />
                    <span
                      className="w-10 text-right font-mono text-xs text-[var(--text)] tabular-nums"
                      data-testid="music-sfx-volume-value"
                    >
                      {soundEnabled ? `${Math.round(soundVolume * 100)}%` : 'Off'}
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-[var(--muted)]">
                  Independent from SFX · Alt+P Play/Pause · Alt+←/→ Skip · Alt+↑/↓ Vol ±5%
                </p>

                {statusMessage && (
                  <p
                    role="status"
                    data-testid="music-status"
                    className="mt-3 border border-[var(--ember)]/40 bg-[var(--ember)]/10 px-2.5 py-1.5 text-xs text-[var(--ember)]"
                  >
                    {statusMessage}
                  </p>
                )}
              </div>

              <div
                className="ncs-stagger mt-4 flex flex-wrap gap-2"
                style={{ '--ncs-i': 2 } as CSSProperties}
              >
                <button
                  type="button"
                  onClick={onPlayOfficialPlaylist}
                  className="btn btn-secondary ncs-ctrl-btn flex-1 py-2 text-xs"
                  data-testid="music-official-playlist"
                >
                  Official NCS Playlist
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-secondary ncs-ctrl-btn flex-1 py-2 text-xs"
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

              <div
                className="ncs-stagger mt-4 grid grid-cols-2 gap-2 text-xs"
                style={{ '--ncs-i': 3 } as CSSProperties}
              >
                <label className="flex items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span>Shuffle All NCS</span>
                  <input
                    type="checkbox"
                    checked={shuffle}
                    onChange={e => setShuffle(e.target.checked)}
                    data-testid="music-shuffle-toggle"
                  />
                </label>
                <label className="flex items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span>Loop Track</span>
                  <input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} />
                </label>
                <label className="flex items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span>Auto-play Drill</span>
                  <input
                    type="checkbox"
                    checked={autoPlayOnDrill}
                    onChange={e => setAutoPlayOnDrill(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span>Seamless Playback</span>
                  <input
                    type="checkbox"
                    checked={seamlessAcrossScreens}
                    onChange={e => setSeamlessAcrossScreens(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span>500ms Soft Fade</span>
                  <input
                    type="checkbox"
                    checked={softFade}
                    onChange={e => setSoftFade(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span>Drill Corner HUD</span>
                  <input
                    type="checkbox"
                    checked={showDrillHud}
                    onChange={e => setShowDrillHud(e.target.checked)}
                  />
                </label>
                <label className="col-span-2 flex items-center justify-between border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span>Mini Equalizer Visualizer (low CPU)</span>
                  <input
                    type="checkbox"
                    checked={showVisualizer}
                    onChange={e => setShowVisualizer(e.target.checked)}
                  />
                </label>
              </div>
            </section>

            {/* Right column: Library Search, Filters & Queue */}
            <section
              className="ncs-library-col ncs-stagger"
              style={{ '--ncs-i': 2 } as CSSProperties}
            >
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

              <div className="mt-4 flex min-h-0 flex-1 flex-col">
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

                <div className="ncs-queue-scroll space-y-1" data-testid="music-track-list">
                  {filtered.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[var(--muted)]">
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
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
