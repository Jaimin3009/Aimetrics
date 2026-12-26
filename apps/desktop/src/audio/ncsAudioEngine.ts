import type { MusicTrack } from '../state/useMusicStore';
import { OFFICIAL_NCS_PLAYLIST_ID } from '../state/useMusicStore';

interface YtPlayerInstance {
  loadVideoById: (videoId: string) => void;
  loadPlaylist: (opts: { list: string; listType: 'playlist'; index?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  setVolume: (volumePct: number) => void;
  nextVideo: () => void;
  previousVideo: () => void;
  destroy: () => void;
}

interface YtNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YtPlayerInstance;
  PlayerState?: { ENDED: number; PLAYING: number; PAUSED: number };
}

declare global {
  interface Window {
    YT?: YtNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface NcsAudioCallbacks {
  readonly onEnded: () => void;
  readonly onError: (reason: string) => void;
  readonly onPlayingChange: (playing: boolean) => void;
}

const FADE_DURATION_MS = 500;
const FADE_STEP_MS = 25;
const YT_IDLE_DESTROY_MS = 60_000;

let ytScriptPromise: Promise<YtNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YtNamespace> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('YouTube API unavailable outside browser'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytScriptPromise) return ytScriptPromise;

  ytScriptPromise = new Promise<YtNamespace>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      ytScriptPromise = null;
      reject(new Error('Timed out loading YouTube IFrame API (offline or blocked)'));
    }, 8000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      prevReady?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytScriptPromise = null;
        reject(new Error('YouTube IFrame API did not initialize'));
      }
    };

    const existing = document.querySelector('script[data-ncs-yt-api="true"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset['ncsYtApi'] = 'true';
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytScriptPromise = null;
        reject(new Error('Offline or YouTube script blocked'));
      };
      document.head.appendChild(script);
    }
  });

  return ytScriptPromise;
}

/**
 * Pure controller running outside React & requestAnimationFrame so music
 * playback never competes with aim-drill frame pacing or hit-marker SFX.
 */
export class NcsAudioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private ytPlayer: YtPlayerInstance | null = null;
  private ytReady = false;
  private ytContainer: HTMLElement | null = null;
  private activeBackend: 'local' | 'youtube' | null = null;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  private ytIdleTimer: ReturnType<typeof setTimeout> | null = null;
  private currentGain = 0.5;
  private targetVolume = 0.5;
  private callbacks: NcsAudioCallbacks;
  private destroyed = false;

  constructor(callbacks: NcsAudioCallbacks) {
    this.callbacks = callbacks;
  }

  public mountYouTubeContainer(container: HTMLElement | null): void {
    this.ytContainer = container;
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private clearYtIdleTimer(): void {
    if (this.ytIdleTimer !== null) {
      clearTimeout(this.ytIdleTimer);
      this.ytIdleTimer = null;
    }
  }

  private destroyYtPlayer(): void {
    this.clearYtIdleTimer();
    if (this.ytPlayer) {
      try {
        this.ytPlayer.destroy();
      } catch {
        // ignore
      }
      this.ytPlayer = null;
      this.ytReady = false;
    }
    if (this.ytContainer) {
      this.ytContainer.innerHTML = '';
    }
  }

  private scheduleYtIdleDestroy(): void {
    this.clearYtIdleTimer();
    this.ytIdleTimer = setTimeout(() => {
      if (this.activeBackend === 'youtube') {
        this.destroyYtPlayer();
        this.activeBackend = null;
      }
    }, YT_IDLE_DESTROY_MS);
  }

  private applyRawVolume(gain: number): void {
    const clamped = Math.max(0, Math.min(1, gain));
    this.currentGain = clamped;
    if (this.audioEl) {
      this.audioEl.volume = clamped;
    }
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setVolume(Math.round(clamped * 100));
      } catch {
        // player may be transitioning states
      }
    }
  }

  private rampGain(toGain: number, softFade: boolean, onDone?: () => void): void {
    this.clearFade();
    const goal = Math.max(0, Math.min(1, toGain));
    if (!softFade) {
      this.applyRawVolume(goal);
      onDone?.();
      return;
    }
    const start = this.currentGain;
    const steps = Math.max(1, Math.round(FADE_DURATION_MS / FADE_STEP_MS));
    let step = 0;
    this.fadeTimer = setInterval(() => {
      step += 1;
      const t = step / steps;
      this.applyRawVolume(start + (goal - start) * t);
      if (step >= steps) {
        this.clearFade();
        onDone?.();
      }
    }, FADE_STEP_MS);
  }

  public setVolume(volume: number): void {
    this.targetVolume = Math.max(0, Math.min(1, volume));
    this.clearFade();
    this.applyRawVolume(this.targetVolume);
  }

  private ensureAudioEl(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = 'none';
      el.addEventListener('ended', () => {
        if (this.activeBackend === 'local') this.callbacks.onEnded();
      });
      el.addEventListener('error', () => {
        if (this.activeBackend === 'local') this.callbacks.onError('Local audio decode failed');
      });
      el.addEventListener('play', () => {
        if (this.activeBackend === 'local') this.callbacks.onPlayingChange(true);
      });
      el.addEventListener('pause', () => {
        if (this.activeBackend === 'local') this.callbacks.onPlayingChange(false);
      });
      this.audioEl = el;
    }
    return this.audioEl;
  }

  private async ensureYtPlayer(initialVideoId: string): Promise<YtPlayerInstance> {
    if (this.ytPlayer && this.ytReady) return this.ytPlayer;
    if (!this.ytContainer) {
      throw new Error('YouTube audio container not mounted');
    }
    const YT = await loadYouTubeIframeApi();
    if (this.destroyed) {
      throw new Error('Audio engine disposed');
    }
    return new Promise<YtPlayerInstance>((resolve, reject) => {
      const mount = document.createElement('div');
      this.ytContainer!.innerHTML = '';
      this.ytContainer!.appendChild(mount);

      let settled = false;
      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('YouTube player ready timeout'));
        }
      }, 9000);

      try {
        this.ytPlayer = new YT.Player(mount, {
          width: 1,
          height: 1,
          videoId: initialVideoId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
          },
          events: {
            onReady: () => {
              this.ytReady = true;
              this.applyRawVolume(0);
              if (!settled) {
                settled = true;
                window.clearTimeout(timeout);
                resolve(this.ytPlayer!);
              }
            },
            onStateChange: e => {
              if (this.activeBackend !== 'youtube') return;
              // 0 = ENDED, 1 = PLAYING, 2 = PAUSED
              if (e.data === 0) this.callbacks.onEnded();
              else if (e.data === 1) this.callbacks.onPlayingChange(true);
              else if (e.data === 2) this.callbacks.onPlayingChange(false);
            },
            onError: e => {
              if (this.activeBackend !== 'youtube') return;
              this.callbacks.onError(`Stream unavailable (code ${e.data})`);
            },
          },
        });
      } catch (err) {
        window.clearTimeout(timeout);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  public async playTrack(track: MusicTrack, softFade: boolean): Promise<void> {
    this.clearFade();
    if (track.source === 'local' && track.localUrl) {
      this.destroyYtPlayer();
      const el = this.ensureAudioEl();
      if (!el) {
        this.callbacks.onError('HTMLAudioElement unavailable');
        return;
      }
      this.activeBackend = 'local';
      el.src = track.localUrl;
      el.volume = softFade ? 0 : this.targetVolume;
      try {
        await el.play();
        this.rampGain(this.targetVolume, softFade);
      } catch (err) {
        this.callbacks.onError(err instanceof Error ? err.message : 'Local playback blocked');
      }
      return;
    }

    if (track.source === 'youtube' && track.youtubeId) {
      this.clearYtIdleTimer();
      if (this.audioEl) {
        this.audioEl.pause();
      }
      this.activeBackend = 'youtube';
      try {
        const player = await this.ensureYtPlayer(track.youtubeId);
        if (this.destroyed || this.activeBackend !== 'youtube') return;
        this.applyRawVolume(softFade ? 0 : this.targetVolume);
        player.loadVideoById(track.youtubeId);
        player.playVideo();
        this.rampGain(this.targetVolume, softFade);
      } catch (err) {
        this.callbacks.onError(err instanceof Error ? err.message : 'Stream unavailable');
      }
    }
  }

  public async playOfficialPlaylist(softFade: boolean): Promise<void> {
    this.clearYtIdleTimer();
    if (this.audioEl) this.audioEl.pause();
    this.activeBackend = 'youtube';
    try {
      const player = await this.ensureYtPlayer('K4DyBUG242c');
      if (this.destroyed || this.activeBackend !== 'youtube') return;
      this.applyRawVolume(softFade ? 0 : this.targetVolume);
      player.loadPlaylist({ list: OFFICIAL_NCS_PLAYLIST_ID, listType: 'playlist', index: 0 });
      this.rampGain(this.targetVolume, softFade);
    } catch (err) {
      this.callbacks.onError(err instanceof Error ? err.message : 'Playlist stream unavailable');
    }
  }

  public resume(softFade: boolean): void {
    if (this.activeBackend === 'local' && this.audioEl) {
      void this.audioEl
        .play()
        .then(() => this.rampGain(this.targetVolume, softFade))
        .catch(() => this.callbacks.onError('Local playback blocked'));
      return;
    }
    if (this.activeBackend === 'youtube' && this.ytPlayer && this.ytReady) {
      this.clearYtIdleTimer();
      try {
        this.ytPlayer.playVideo();
        this.rampGain(this.targetVolume, softFade);
      } catch {
        this.callbacks.onError('Resume failed');
      }
    }
  }

  public pause(softFade: boolean): void {
    const finishPause = () => {
      if (this.activeBackend === 'local' && this.audioEl) {
        this.audioEl.pause();
      } else if (this.activeBackend === 'youtube' && this.ytPlayer && this.ytReady) {
        try {
          this.ytPlayer.pauseVideo();
        } catch {
          // ignore
        }
        this.scheduleYtIdleDestroy();
      }
      this.callbacks.onPlayingChange(false);
    };
    if (softFade && this.activeBackend !== null) {
      this.rampGain(0, true, finishPause);
    } else {
      finishPause();
    }
  }

  public get hasActiveSource(): boolean {
    return this.activeBackend !== null;
  }

  public dispose(): void {
    this.destroyed = true;
    this.clearFade();
    this.destroyYtPlayer();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
  }
}

export function buildLocalTracksFromFiles(fileList: FileList | readonly File[]): MusicTrack[] {
  const accepted = Array.from(fileList).filter(f => /\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name));
  return accepted.map((file, idx) => {
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    const parts = cleanName.split(' - ');
    const artist = parts.length >= 2 ? parts[0]!.trim() : 'Local Library';
    const title = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : cleanName;
    return {
      id: `local-${idx}-${file.name}-${file.size}`,
      title,
      artist,
      genre: 'Local',
      mood: 'Local Offline',
      bpm: null,
      source: 'local',
      localUrl: URL.createObjectURL(file),
      attribution: `${title} - ${artist} [Local /music/ncs/]`,
    };
  });
}
