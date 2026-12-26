import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NcsAudioEngine, buildLocalTracksFromFiles } from '../../audio/ncsAudioEngine';
import {
  filterMusicTracks,
  getAllAvailableTracks,
  pickNextTrackId,
  useMusicStore,
  type MusicTrack,
} from '../../state/useMusicStore';
import { MusicDrawer } from './MusicDrawer';
import { MiniDrillHud } from './MiniDrillHud';
import { TrackCover } from './TrackCover';

/**
 * Global persistent NCS music host mounted once inside Layout so music
 * continues seamlessly across menus, routes, and aim drills without restarting.
 */
export function MusicHost() {
  const {
    volume,
    shuffle,
    loop,
    autoPlayOnDrill,
    seamlessAcrossScreens,
    softFade,
    selectedGenre,
    selectedMood,
    searchQuery,
    currentTrackId,
    isPlaying,
    inDrill,
    localTracks,
    failedTrackIds,
    showVisualizer,
    drawerOpen,
    setDrawerOpen,
    setVolume,
    setIsPlaying,
    setLocalTracks,
    markTrackFailed,
    setStatusMessage,
    nudgeVolume,
  } = useMusicStore();

  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<NcsAudioEngine | null>(null);
  const prevInDrillRef = useRef(false);
  const [skipDir, setSkipDir] = useState<1 | -1>(1);

  const allTracks = useMemo(() => getAllAvailableTracks(localTracks), [localTracks]);
  const activeQueue = useMemo(
    () => filterMusicTracks(allTracks, selectedGenre, selectedMood, searchQuery),
    [allTracks, selectedGenre, selectedMood, searchQuery]
  );
  const currentTrack = useMemo(
    () => allTracks.find(t => t.id === currentTrackId) ?? activeQueue[0] ?? allTracks[0] ?? null,
    [allTracks, activeQueue, currentTrackId]
  );

  const playTrackByObj = useCallback((track: MusicTrack) => {
    const state = useMusicStore.getState();
    state.setCurrentTrackId(track.id);
    state.setStatusMessage(null);
    state.setIsPlaying(true);
    void engineRef.current?.playTrack(track, state.softFade);
  }, []);

  const skipTrack = useCallback(
    (direction: 1 | -1 = 1) => {
      setSkipDir(direction);
      const state = useMusicStore.getState();
      const tracks = getAllAvailableTracks(state.localTracks);
      const filtered = filterMusicTracks(
        tracks,
        state.selectedGenre,
        state.selectedMood,
        state.searchQuery
      );
      const pool = filtered.length > 0 ? filtered : tracks;
      const failedSet = new Set(state.failedTrackIds);
      const nextId = pickNextTrackId(
        pool,
        state.currentTrackId,
        failedSet,
        state.shuffle,
        direction
      );
      if (!nextId) {
        // Offline fallback: if local tracks exist and were not yet tried, switch to local.
        const fallbackLocal = state.localTracks.find(t => !failedSet.has(t.id));
        if (fallbackLocal) {
          playTrackByObj(fallbackLocal);
          return;
        }
        state.setIsPlaying(false);
        state.setStatusMessage(
          'All tracks unavailable (offline or blocked). Load local files in /music/ncs/.'
        );
        return;
      }
      const next = tracks.find(t => t.id === nextId);
      if (next) playTrackByObj(next);
    },
    [playTrackByObj]
  );

  const togglePlay = useCallback(() => {
    const state = useMusicStore.getState();
    const engine = engineRef.current;
    if (!engine) return;
    if (state.isPlaying) {
      state.setIsPlaying(false);
      engine.pause(state.softFade);
      return;
    }
    if (engine.hasActiveSource) {
      state.setIsPlaying(true);
      engine.resume(state.softFade);
      return;
    }
    const tracks = getAllAvailableTracks(state.localTracks);
    const chosen =
      tracks.find(t => t.id === state.currentTrackId) ??
      (state.shuffle ? tracks[Math.floor(Math.random() * tracks.length)] : tracks[0]);
    if (chosen) playTrackByObj(chosen);
  }, [playTrackByObj]);

  const handleLoadLocalFolder = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const prev = useMusicStore.getState().localTracks;
      for (const t of prev) {
        if (t.localUrl) URL.revokeObjectURL(t.localUrl);
      }
      const loaded = buildLocalTracksFromFiles(files);
      setLocalTracks(loaded);
      if (loaded.length > 0) {
        useMusicStore.getState().clearFailedTracks();
        setStatusMessage(`Loaded ${loaded.length} local offline track(s).`);
        playTrackByObj(loaded[0]!);
      } else {
        setStatusMessage('No supported audio files (.mp3/.wav/.ogg) found.');
      }
    },
    [playTrackByObj, setLocalTracks, setStatusMessage]
  );

  const handlePlayOfficialPlaylist = useCallback(() => {
    const state = useMusicStore.getState();
    state.setLastPlaylist('official');
    state.setStatusMessage('Streaming Official NCS Playlist');
    state.setIsPlaying(true);
    void engineRef.current?.playOfficialPlaylist(state.softFade);
  }, []);

  // Create engine once and dispose only on full app unmount.
  useEffect(() => {
    const engine = new NcsAudioEngine({
      onEnded: () => {
        const state = useMusicStore.getState();
        if (state.loop) {
          const tracks = getAllAvailableTracks(state.localTracks);
          const cur = tracks.find(t => t.id === state.currentTrackId);
          if (cur) {
            void engine.playTrack(cur, false);
            return;
          }
        }
        skipTrack(1);
      },
      onError: reason => {
        const state = useMusicStore.getState();
        if (state.currentTrackId) {
          markTrackFailed(state.currentTrackId, `Skipped unavailable track: ${reason}`);
        }
        skipTrack(1);
      },
      onPlayingChange: playing => {
        setIsPlaying(playing);
      },
    });
    engine.mountYouTubeContainer(ytMountRef.current);
    engine.setVolume(useMusicStore.getState().volume);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      for (const t of useMusicStore.getState().localTracks) {
        if (t.localUrl) URL.revokeObjectURL(t.localUrl);
      }
    };
  }, [markTrackFailed, setIsPlaying, skipTrack]);

  // Keep engine volume strictly synced with independent music volume (default 0.5).
  useEffect(() => {
    engineRef.current?.setVolume(volume);
  }, [volume]);

  // Auto-play on drill start & optional stop on drill exit.
  useEffect(() => {
    const wasInDrill = prevInDrillRef.current;
    prevInDrillRef.current = inDrill;
    if (!wasInDrill && inDrill && autoPlayOnDrill && !isPlaying) {
      togglePlay();
    } else if (wasInDrill && !inDrill && !seamlessAcrossScreens && isPlaying) {
      setIsPlaying(false);
      engineRef.current?.pause(softFade);
    }
  }, [
    inDrill,
    autoPlayOnDrill,
    seamlessAcrossScreens,
    isPlaying,
    softFade,
    setIsPlaying,
    togglePlay,
  ]);

  // Keep Media Session metadata updated for hardware media keys.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (currentTrack && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: 'NoCopyrightSounds (NCS)',
      });
    }
    try {
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('nexttrack', () => skipTrack(1));
      navigator.mediaSession.setActionHandler('previoustrack', () => skipTrack(-1));
    } catch {
      // mediaSession handlers unsupported in some environments
    }
  }, [currentTrack, togglePlay, skipTrack]);

  // Global aim-trainer music hotkeys (never steal normal typing or drill keys).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'MediaPlayPause') {
        e.preventDefault();
        togglePlay();
        return;
      }
      if (e.key === 'MediaTrackNext') {
        e.preventDefault();
        skipTrack(1);
        return;
      }
      if (e.key === 'MediaTrackPrevious') {
        e.preventDefault();
        skipTrack(-1);
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === 'p') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        skipTrack(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        skipTrack(-1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        nudgeVolume(0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        nudgeVolume(-0.05);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, skipTrack, nudgeVolume]);

  // Expose minimal count in data attr for quick debugging without affecting renders.
  void loop;
  void shuffle;
  void failedTrackIds;

  return (
    <>
      <div ref={ytMountRef} className="ncs-yt-hidden" aria-hidden="true" />

      <div
        className={
          drawerOpen
            ? 'ncs-fab ncs-mini-player is-hidden'
            : isPlaying
              ? 'ncs-fab ncs-mini-player is-playing'
              : 'ncs-fab ncs-mini-player'
        }
        role="region"
        aria-label="Compact music player"
        data-testid="music-mini-player"
      >
        <button
          ref={fabRef}
          type="button"
          onClick={() => setDrawerOpen(!drawerOpen)}
          aria-label="Open NCS music library"
          aria-expanded={drawerOpen}
          data-testid="music-fab"
          className="ncs-mini-expand"
        >
          {currentTrack && (
            <span key={`fab-cov-${currentTrack.id}`} className="ncs-cover-pop shrink-0">
              <TrackCover track={currentTrack} size="xs" />
            </span>
          )}
          <span
            key={`fab-meta-${currentTrack?.id ?? 'none'}`}
            className={
              skipDir < 0
                ? 'ncs-track-swap-prev min-w-0 text-left leading-tight'
                : 'ncs-track-swap-next min-w-0 text-left leading-tight'
            }
          >
            <span className="flex items-center gap-1.5">
              {showVisualizer && (
                <span className={isPlaying ? 'ncs-eq is-playing' : 'ncs-eq'} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              )}
              <span className="block max-w-[116px] truncate text-[11px] font-semibold tracking-normal text-[var(--text)] normal-case">
                {currentTrack ? currentTrack.title : 'Music'}
              </span>
            </span>
            {currentTrack && (
              <span className="block max-w-[116px] truncate text-[10px] font-normal tracking-normal text-[var(--muted)] normal-case">
                {currentTrack.artist}
              </span>
            )}
          </span>
        </button>

        <div className="ncs-mini-controls">
          <button
            type="button"
            onClick={() => skipTrack(-1)}
            aria-label="Previous track"
            data-testid="mini-prev"
            className="ncs-mini-btn ncs-ctrl-btn--prev"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause music' : 'Play music'}
            data-testid="mini-toggle-play"
            className="ncs-mini-btn ncs-mini-btn--primary"
          >
            {isPlaying ? '❚❚' : '▶'}
          </button>
          <button
            type="button"
            onClick={() => skipTrack(1)}
            aria-label="Next track"
            data-testid="mini-next"
            className="ncs-mini-btn ncs-ctrl-btn--next"
          >
            ›
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={e => setVolume(Number(e.target.value) / 100)}
            aria-label="Mini player volume"
            data-testid="mini-volume-slider"
            className="ncs-mini-vol"
          />
        </div>
      </div>

      <MusicDrawer
        currentTrack={currentTrack}
        skipDir={skipDir}
        triggerRef={fabRef}
        onTogglePlay={togglePlay}
        onNext={() => skipTrack(1)}
        onPrev={() => skipTrack(-1)}
        onSelectTrack={playTrackByObj}
        onLoadLocalFolder={handleLoadLocalFolder}
        onPlayOfficialPlaylist={handlePlayOfficialPlaylist}
      />

      <MiniDrillHud currentTrack={currentTrack} skipDir={skipDir} />
    </>
  );
}
