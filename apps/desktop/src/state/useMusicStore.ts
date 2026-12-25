import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import catalogData from '../data/ncs_catalog.json';

export type NcsGenre =
  | 'All'
  | 'Electronic'
  | 'House'
  | 'Trap'
  | 'Drum & Bass'
  | 'Melodic Dubstep'
  | 'Phonk / Gaming'
  | 'Local';

export type NcsMood = 'All' | 'High BPM / Flicking' | 'Chill / Tracking' | 'Hype / Warmup';

export interface MusicTrack {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly genre: Exclude<NcsGenre, 'All'>;
  readonly mood: Exclude<NcsMood, 'All'> | 'Local Offline';
  readonly bpm: number | null;
  readonly source: 'youtube' | 'local';
  readonly youtubeId?: string;
  readonly localUrl?: string;
  readonly attribution: string;
}

export const NCS_GENRES: readonly NcsGenre[] = [
  'All',
  'Electronic',
  'House',
  'Trap',
  'Drum & Bass',
  'Melodic Dubstep',
  'Phonk / Gaming',
  'Local',
];

export const NCS_MOODS: readonly NcsMood[] = [
  'All',
  'High BPM / Flicking',
  'Chill / Tracking',
  'Hype / Warmup',
];

export const OFFICIAL_NCS_PLAYLIST_ID = catalogData.officialPlaylistId;

export const NCS_STARTER_TRACKS: readonly MusicTrack[] = catalogData.tracks.map(t => ({
  id: t.id,
  title: t.title,
  artist: t.artist,
  genre: t.genre as Exclude<NcsGenre, 'All'>,
  mood: t.mood as Exclude<NcsMood, 'All'>,
  bpm: t.bpm,
  source: 'youtube' as const,
  youtubeId: t.youtubeId,
  attribution: t.attribution,
}));

export const DEFAULT_MUSIC_VOLUME = 0.5;

export interface MusicState {
  volume: number;
  shuffle: boolean;
  loop: boolean;
  autoPlayOnDrill: boolean;
  seamlessAcrossScreens: boolean;
  softFade: boolean;
  showDrillHud: boolean;
  showVisualizer: boolean;
  selectedGenre: NcsGenre;
  selectedMood: NcsMood;
  searchQuery: string;
  lastPlaylist: string;
  currentTrackId: string | null;
  isPlaying: boolean;
  drawerOpen: boolean;
  inDrill: boolean;
  localTracks: MusicTrack[];
  failedTrackIds: string[];
  statusMessage: string | null;

  setVolume: (volume: number) => void;
  nudgeVolume: (delta: number) => void;
  setShuffle: (shuffle: boolean) => void;
  setLoop: (loop: boolean) => void;
  setAutoPlayOnDrill: (enabled: boolean) => void;
  setSeamlessAcrossScreens: (enabled: boolean) => void;
  setSoftFade: (enabled: boolean) => void;
  setShowDrillHud: (enabled: boolean) => void;
  setShowVisualizer: (enabled: boolean) => void;
  setSelectedGenre: (genre: NcsGenre) => void;
  setSelectedMood: (mood: NcsMood) => void;
  setSearchQuery: (query: string) => void;
  setLastPlaylist: (playlist: string) => void;
  setCurrentTrackId: (id: string | null) => void;
  setIsPlaying: (playing: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  setInDrill: (inDrill: boolean) => void;
  setLocalTracks: (tracks: MusicTrack[]) => void;
  markTrackFailed: (id: string, message?: string) => void;
  clearFailedTracks: () => void;
  setStatusMessage: (message: string | null) => void;
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MUSIC_VOLUME;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

export function getAllAvailableTracks(localTracks: readonly MusicTrack[]): MusicTrack[] {
  return [...localTracks, ...NCS_STARTER_TRACKS];
}

export function filterMusicTracks(
  tracks: readonly MusicTrack[],
  genre: NcsGenre,
  mood: NcsMood,
  query: string
): MusicTrack[] {
  const q = query.trim().toLowerCase();
  return tracks.filter(track => {
    if (genre !== 'All' && track.genre !== genre) return false;
    if (mood !== 'All' && track.mood !== mood) return false;
    if (q) {
      const hay = `${track.title} ${track.artist} ${track.genre} ${track.mood}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function pickNextTrackId(
  queue: readonly MusicTrack[],
  currentId: string | null,
  failedIds: ReadonlySet<string>,
  shuffle: boolean,
  direction: 1 | -1 = 1
): string | null {
  const playable = queue.filter(t => !failedIds.has(t.id));
  if (playable.length === 0) return null;
  if (playable.length === 1) return playable[0]!.id;

  if (shuffle) {
    const others = playable.filter(t => t.id !== currentId);
    const pool = others.length > 0 ? others : playable;
    const idx = Math.floor(Math.random() * pool.length);
    return pool[idx]!.id;
  }

  const curIdx = currentId ? playable.findIndex(t => t.id === currentId) : -1;
  if (curIdx === -1) return direction === 1 ? playable[0]!.id : playable[playable.length - 1]!.id;
  const nextIdx = (curIdx + direction + playable.length) % playable.length;
  return playable[nextIdx]!.id;
}

export const useMusicStore = create<MusicState>()(
  persist(
    (set, get) => ({
      volume: DEFAULT_MUSIC_VOLUME,
      shuffle: true,
      loop: false,
      autoPlayOnDrill: true,
      seamlessAcrossScreens: true,
      softFade: true,
      showDrillHud: true,
      showVisualizer: true,
      selectedGenre: 'All',
      selectedMood: 'All',
      searchQuery: '',
      lastPlaylist: 'all',
      currentTrackId: NCS_STARTER_TRACKS[0]?.id ?? null,
      isPlaying: false,
      drawerOpen: false,
      inDrill: false,
      localTracks: [],
      failedTrackIds: [],
      statusMessage: null,

      setVolume: volume => set({ volume: clampVolume(volume) }),
      nudgeVolume: delta => set({ volume: clampVolume(get().volume + delta) }),
      setShuffle: shuffle => set({ shuffle }),
      setLoop: loop => set({ loop }),
      setAutoPlayOnDrill: autoPlayOnDrill => set({ autoPlayOnDrill }),
      setSeamlessAcrossScreens: seamlessAcrossScreens => set({ seamlessAcrossScreens }),
      setSoftFade: softFade => set({ softFade }),
      setShowDrillHud: showDrillHud => set({ showDrillHud }),
      setShowVisualizer: showVisualizer => set({ showVisualizer }),
      setSelectedGenre: selectedGenre => set({ selectedGenre }),
      setSelectedMood: selectedMood => set({ selectedMood }),
      setSearchQuery: searchQuery => set({ searchQuery }),
      setLastPlaylist: lastPlaylist => set({ lastPlaylist }),
      setCurrentTrackId: currentTrackId => set({ currentTrackId }),
      setIsPlaying: isPlaying => set({ isPlaying }),
      setDrawerOpen: drawerOpen => set({ drawerOpen }),
      setInDrill: inDrill => set({ inDrill }),
      setLocalTracks: localTracks => set({ localTracks }),
      markTrackFailed: (id, message) => {
        const cur = get().failedTrackIds;
        const next = cur.includes(id) ? cur : [...cur, id];
        set({
          failedTrackIds: next,
          ...(message ? { statusMessage: message } : {}),
        });
      },
      clearFailedTracks: () => set({ failedTrackIds: [], statusMessage: null }),
      setStatusMessage: statusMessage => set({ statusMessage }),
    }),
    {
      name: 'valo-sens-lab-music',
      version: 1,
      partialize: state => ({
        volume: state.volume,
        shuffle: state.shuffle,
        loop: state.loop,
        autoPlayOnDrill: state.autoPlayOnDrill,
        seamlessAcrossScreens: state.seamlessAcrossScreens,
        softFade: state.softFade,
        showDrillHud: state.showDrillHud,
        showVisualizer: state.showVisualizer,
        selectedGenre: state.selectedGenre,
        selectedMood: state.selectedMood,
        lastPlaylist: state.lastPlaylist,
        currentTrackId: state.currentTrackId,
      }),
    }
  )
);
