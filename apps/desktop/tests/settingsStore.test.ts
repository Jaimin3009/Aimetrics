import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  useSettingsStore,
  getTargetColor,
  isPerformanceModeActive,
} from '../src/state/useSettingsStore';

describe('useSettingsStore', () => {
  beforeEach(() => {
    useSettingsStore.setState(useSettingsStore.getInitialState());
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('should have correct default values', () => {
    const state = useSettingsStore.getState();
    expect(state.crosshair.style).toBe('both');
    expect(state.crosshair.size).toBe(2);
    expect(state.crosshair.color).toBe('#8B5CF6');
    expect(state.target.color).toBe('red');
    expect(state.target.colorblindSafe).toBe(false);
    expect(state.hfov).toBe(103);
    expect(state.invertY).toBe(false);
    expect(state.soundEnabled).toBe(true);
    expect(state.soundVolume).toBe(0.4);
    expect(state.arenaTheme).toBe('daylight');
    expect(state.debugOverlay).toBe(false);
    expect(state.theme).toBe('dark');
  });

  it('should update crosshair style', () => {
    useSettingsStore.getState().setCrosshairStyle('dot');
    expect(useSettingsStore.getState().crosshair.style).toBe('dot');

    useSettingsStore.getState().setCrosshairStyle('cross');
    expect(useSettingsStore.getState().crosshair.style).toBe('cross');
  });

  it('should clamp crosshair size between 1 and 10', () => {
    useSettingsStore.getState().setCrosshairSize(0);
    expect(useSettingsStore.getState().crosshair.size).toBe(1);

    useSettingsStore.getState().setCrosshairSize(15);
    expect(useSettingsStore.getState().crosshair.size).toBe(10);

    useSettingsStore.getState().setCrosshairSize(5);
    expect(useSettingsStore.getState().crosshair.size).toBe(5);
  });

  it('should update crosshair color', () => {
    useSettingsStore.getState().setCrosshairColor('#FF0000');
    expect(useSettingsStore.getState().crosshair.color).toBe('#FF0000');
  });

  it('should update target color', () => {
    useSettingsStore.getState().setTargetColor('blue');
    expect(useSettingsStore.getState().target.color).toBe('blue');

    useSettingsStore.getState().setTargetColor('green');
    expect(useSettingsStore.getState().target.color).toBe('green');
  });

  it('should toggle colorblind safe mode', () => {
    useSettingsStore.getState().setTargetColorblindSafe(true);
    expect(useSettingsStore.getState().target.colorblindSafe).toBe(true);

    useSettingsStore.getState().setTargetColorblindSafe(false);
    expect(useSettingsStore.getState().target.colorblindSafe).toBe(false);
  });

  it('should clamp HFOV between 60 and 130', () => {
    useSettingsStore.getState().setHfov(50);
    expect(useSettingsStore.getState().hfov).toBe(60);

    useSettingsStore.getState().setHfov(150);
    expect(useSettingsStore.getState().hfov).toBe(130);

    useSettingsStore.getState().setHfov(90);
    expect(useSettingsStore.getState().hfov).toBe(90);
  });

  it('should toggle invert Y', () => {
    useSettingsStore.getState().setInvertY(true);
    expect(useSettingsStore.getState().invertY).toBe(true);

    useSettingsStore.getState().setInvertY(false);
    expect(useSettingsStore.getState().invertY).toBe(false);
  });

  it('should toggle sound enabled', () => {
    useSettingsStore.getState().setSoundEnabled(false);
    expect(useSettingsStore.getState().soundEnabled).toBe(false);

    useSettingsStore.getState().setSoundEnabled(true);
    expect(useSettingsStore.getState().soundEnabled).toBe(true);
  });

  it('should toggle debug overlay', () => {
    useSettingsStore.getState().setDebugOverlay(true);
    expect(useSettingsStore.getState().debugOverlay).toBe(true);

    useSettingsStore.getState().setDebugOverlay(false);
    expect(useSettingsStore.getState().debugOverlay).toBe(false);
  });

  it('should update and clamp soundVolume and switch arenaTheme', () => {
    useSettingsStore.getState().setSoundVolume(1.5);
    expect(useSettingsStore.getState().soundVolume).toBe(1);
    useSettingsStore.getState().setSoundVolume(-0.2);
    expect(useSettingsStore.getState().soundVolume).toBe(0);
    useSettingsStore.getState().setSoundVolume(0.75);
    expect(useSettingsStore.getState().soundVolume).toBe(0.75);

    useSettingsStore.getState().setArenaTheme('dark');
    expect(useSettingsStore.getState().arenaTheme).toBe('dark');
    useSettingsStore.getState().resetToDefaults();
    expect(useSettingsStore.getState().arenaTheme).toBe('daylight');
    expect(useSettingsStore.getState().soundVolume).toBe(0.4);
  });

  it('should reset to defaults', () => {
    useSettingsStore.getState().setCrosshairStyle('dot');
    useSettingsStore.getState().setCrosshairSize(10);
    useSettingsStore.getState().setHfov(90);
    useSettingsStore.getState().setInvertY(true);

    useSettingsStore.getState().resetToDefaults();

    const state = useSettingsStore.getState();
    expect(state.crosshair.style).toBe('both');
    expect(state.crosshair.size).toBe(2);
    expect(state.hfov).toBe(103);
    expect(state.invertY).toBe(false);
  });

  it('should persist to localStorage', () => {
    useSettingsStore.getState().setCrosshairStyle('dot');
    useSettingsStore.getState().setHfov(90);

    const stored = localStorage.getItem('valo-sens-lab-settings');
    expect(stored).toBeTruthy();

    const parsed = JSON.parse(stored!);
    expect(parsed.state.crosshair.style).toBe('dot');
    expect(parsed.state.hfov).toBe(90);
  });

  it('should hydrate from localStorage on init', async () => {
    const testState = {
      crosshair: { style: 'dot' as const, size: 3, color: '#FF0000' },
      target: { color: 'blue' as const, colorblindSafe: true },
      hfov: 90,
      invertY: true,
      soundEnabled: false,
      debugOverlay: true,
      theme: 'dark' as const,
    };
    localStorage.setItem(
      'valo-sens-lab-settings',
      JSON.stringify({ state: testState, version: 1 })
    );

    // Re-import the store to test hydration
    vi.resetModules();
    const { useSettingsStore: freshStore } = await import('../src/state/useSettingsStore');
    const state = freshStore.getState();
    expect(state.crosshair.style).toBe('dot');
    expect(state.crosshair.size).toBe(3);
    expect(state.hfov).toBe(90);
  });
});

describe('getTargetColor', () => {
  it('should return standard color when colorblindSafe is false', () => {
    const color = getTargetColor({ target: { color: 'red', colorblindSafe: false } });
    expect(color).toBe('#ff453a');
  });

  it('should return colorblind-safe color when colorblindSafe is true', () => {
    const color = getTargetColor({ target: { color: 'red', colorblindSafe: true } });
    expect(color).toBe('#64d2ff');
  });

  it('should return different colors for different target colors', () => {
    const red = getTargetColor({ target: { color: 'red', colorblindSafe: false } });
    const green = getTargetColor({ target: { color: 'green', colorblindSafe: false } });
    const blue = getTargetColor({ target: { color: 'blue', colorblindSafe: false } });

    expect(red).not.toBe(green);
    expect(green).not.toBe(blue);
    expect(red).not.toBe(blue);
  });
});

describe('performanceMode', () => {
  it('defaults to auto and toggles explicit on/off accurately', () => {
    expect(useSettingsStore.getState().performanceMode).toBe('auto');
    expect(isPerformanceModeActive('on')).toBe(true);
    expect(isPerformanceModeActive('off')).toBe(false);

    useSettingsStore.getState().setPerformanceMode('on');
    expect(useSettingsStore.getState().performanceMode).toBe('on');
    useSettingsStore.getState().setPerformanceMode('off');
    expect(useSettingsStore.getState().performanceMode).toBe('off');
  });
});
