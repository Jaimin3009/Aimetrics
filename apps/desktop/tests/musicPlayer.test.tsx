import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  DEFAULT_MUSIC_VOLUME,
  NCS_STARTER_TRACKS,
  filterMusicTracks,
  pickNextTrackId,
  useMusicStore,
} from '../src/state/useMusicStore';
import { useSettingsStore } from '../src/state/useSettingsStore';
import { MusicDrawer } from '../src/components/music/MusicDrawer';
import { MiniDrillHud } from '../src/components/music/MiniDrillHud';
import { TrackCover } from '../src/components/music/TrackCover';
import { SettingsPage } from '../src/pages/SettingsPage';

describe('NCS Music Store & Starter Catalog', () => {
  beforeEach(() => {
    localStorage.clear();
    useMusicStore.setState(useMusicStore.getInitialState());
    useSettingsStore.setState(useSettingsStore.getInitialState());
  });

  it('initializes music volume at 50% (0.5) independently from SFX volume', () => {
    expect(DEFAULT_MUSIC_VOLUME).toBe(0.5);
    expect(useMusicStore.getState().volume).toBe(0.5);
    expect(useSettingsStore.getState().soundVolume).toBe(0.4);

    useMusicStore.getState().setVolume(0.8);
    expect(useMusicStore.getState().volume).toBe(0.8);
    expect(useSettingsStore.getState().soundVolume).toBe(0.4);

    const saved = JSON.parse(localStorage.getItem('valo-sens-lab-music')!);
    expect(saved.state.volume).toBe(0.8);
  });

  it('ships 50+ verified NCS tracks with valid 11-char YouTube IDs and attribution', () => {
    expect(NCS_STARTER_TRACKS.length).toBeGreaterThanOrEqual(50);
    const seen = new Set<string>();
    for (const track of NCS_STARTER_TRACKS) {
      expect(track.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(seen.has(track.youtubeId!)).toBe(false);
      seen.add(track.youtubeId!);
      expect(track.attribution).toContain('[NCS Release]');
    }
  });

  it('filters by genre, mood, and search query', () => {
    const dnb = filterMusicTracks(NCS_STARTER_TRACKS, 'Drum & Bass', 'All', '');
    expect(dnb.length).toBeGreaterThan(0);
    expect(dnb.every(t => t.genre === 'Drum & Bass')).toBe(true);

    const byQuery = filterMusicTracks(NCS_STARTER_TRACKS, 'All', 'All', 'elektronomia');
    expect(byQuery.length).toBeGreaterThanOrEqual(3);
  });

  it('skips failed streams gracefully and returns null when all fail', () => {
    const subset = NCS_STARTER_TRACKS.slice(0, 3);
    const next = pickNextTrackId(subset, subset[0]!.id, new Set([subset[1]!.id]), false, 1);
    expect(next).toBe(subset[2]!.id);

    const none = pickNextTrackId(subset, subset[0]!.id, new Set(subset.map(t => t.id)), false, 1);
    expect(none).toBeNull();
  });

  it('nudges volume cleanly by ±5% clamped between 0 and 1', () => {
    useMusicStore.getState().nudgeVolume(0.05);
    expect(useMusicStore.getState().volume).toBe(0.55);
    useMusicStore.getState().setVolume(0.98);
    useMusicStore.getState().nudgeVolume(0.05);
    expect(useMusicStore.getState().volume).toBe(1);
    useMusicStore.getState().setVolume(0.02);
    useMusicStore.getState().nudgeVolume(-0.05);
    expect(useMusicStore.getState().volume).toBe(0);
  });
});

describe('MusicDrawer & MiniDrillHud', () => {
  beforeEach(() => {
    localStorage.clear();
    useMusicStore.setState(useMusicStore.getInitialState());
  });

  it('renders drawer with 50% volume, cover art, artist, proper active classes, and closes on Esc', () => {
    useMusicStore.setState({
      drawerOpen: true,
      isPlaying: true,
      currentTrackId: NCS_STARTER_TRACKS[0]!.id,
    });
    render(
      <MusicDrawer
        currentTrack={NCS_STARTER_TRACKS[0]!}
        onTogglePlay={vi.fn()}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onSelectTrack={vi.fn()}
        onLoadLocalFolder={vi.fn()}
        onPlayOfficialPlaylist={vi.fn()}
      />
    );

    expect(screen.getByTestId('music-drawer')).toBeInTheDocument();
    expect(screen.getByTestId('music-volume-value')).toHaveTextContent('50%');
    expect(screen.getByText(NCS_STARTER_TRACKS[0]!.attribution)).toBeInTheDocument();
    expect(screen.getAllByText(NCS_STARTER_TRACKS[0]!.artist).length).toBeGreaterThanOrEqual(1);
    expect(document.querySelector('.ncs-eq.is-playing')).not.toBeNull();
    expect(document.querySelector('.ncs-chip.is-active')).not.toBeNull();
    expect(document.querySelector('.ncs-track-row.is-active')).not.toBeNull();
    const coverImg = document.querySelector('img[src*="i.ytimg.com/vi/"]');
    expect(coverImg).not.toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useMusicStore.getState().drawerOpen).toBe(false);
  });

  it('adjusts Drill SFX volume slider inside MusicDrawer independently of Music volume', () => {
    useSettingsStore.setState(useSettingsStore.getInitialState());
    useMusicStore.setState({
      drawerOpen: true,
      currentTrackId: NCS_STARTER_TRACKS[0]!.id,
    });
    render(
      <MusicDrawer
        currentTrack={NCS_STARTER_TRACKS[0]!}
        onTogglePlay={vi.fn()}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onSelectTrack={vi.fn()}
        onLoadLocalFolder={vi.fn()}
        onPlayOfficialPlaylist={vi.fn()}
      />
    );

    const sfxSlider = screen.getByTestId('music-sfx-volume-slider');
    expect(sfxSlider).toBeInTheDocument();
    fireEvent.change(sfxSlider, { target: { value: '85' } });
    expect(useSettingsStore.getState().soundVolume).toBe(0.85);
    expect(useMusicStore.getState().volume).toBe(0.5);
  });

  it('TrackCover shows offline fallback placeholder on local tracks or image error', () => {
    const { rerender } = render(<TrackCover track={NCS_STARTER_TRACKS[0]!} size="sm" />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute(
      'src',
      `https://i.ytimg.com/vi/${NCS_STARTER_TRACKS[0]!.youtubeId}/mqdefault.jpg`
    );
    fireEvent.error(img);
    expect(screen.getByTestId('track-cover-fallback')).toBeInTheDocument();

    rerender(
      <TrackCover
        track={{
          ...NCS_STARTER_TRACKS[0]!,
          id: 'local-1',
          source: 'local',
          localUrl: 'blob:mock',
        }}
      />
    );
    expect(screen.getByTestId('track-cover-fallback')).toBeInTheDocument();
  });

  it('shows MiniDrillHud click-through with visualizer OFF only during active drills when enabled', () => {
    const { rerender } = render(<MiniDrillHud currentTrack={NCS_STARTER_TRACKS[0]!} />);
    expect(screen.queryByTestId('music-drill-hud')).toBeNull();

    useMusicStore.setState({ inDrill: true, showDrillHud: true, isPlaying: true });
    rerender(<MiniDrillHud currentTrack={NCS_STARTER_TRACKS[0]!} />);
    expect(screen.getByTestId('music-drill-hud')).toBeInTheDocument();
    expect(screen.getByText(NCS_STARTER_TRACKS[0]!.artist, { exact: false })).toBeInTheDocument();
    expect(document.querySelector('.ncs-eq')).toBeNull();

    useMusicStore.setState({ showDrillHud: false });
    rerender(<MiniDrillHud currentTrack={NCS_STARTER_TRACKS[0]!} />);
    expect(screen.queryByTestId('music-drill-hud')).toBeNull();
  });

  it('SettingsPage exposes Music Player controls synced with useMusicStore independently of SFX', () => {
    useSettingsStore.setState(useSettingsStore.getInitialState());
    render(<SettingsPage />);
    expect(screen.getByTestId('settings-music-card')).toBeInTheDocument();
    expect(screen.getByTestId('settings-music-volume-value')).toHaveTextContent('50%');

    fireEvent.change(screen.getByTestId('settings-music-volume-slider'), {
      target: { value: '75' },
    });
    expect(useMusicStore.getState().volume).toBe(0.75);
    expect(useSettingsStore.getState().soundVolume).toBe(0.4);

    fireEvent.click(screen.getByTestId('settings-open-music-drawer'));
    expect(useMusicStore.getState().drawerOpen).toBe(true);
  });
});
