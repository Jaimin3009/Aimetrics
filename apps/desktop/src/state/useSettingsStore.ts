import { resolveTargetColor } from '../render/targetColors';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { DataService } from '../data/appData';

export type CrosshairStyle = 'dot' | 'cross' | 'both';
export type TargetColor =
  'red' | 'green' | 'blue' | 'yellow' | 'purple' | 'orange' | 'cyan' | 'white';
export type Theme = 'dark';
export type ArenaTheme = 'daylight' | 'dark';
export type PerformanceMode = 'auto' | 'on' | 'off';

export function detectLowEndHardware(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory;
  return (typeof cores === 'number' && cores <= 4) || (typeof mem === 'number' && mem <= 4);
}

export function isPerformanceModeActive(mode: PerformanceMode): boolean {
  return mode === 'on' || (mode === 'auto' && detectLowEndHardware());
}

export interface SettingsState {
  crosshair: {
    style: CrosshairStyle;
    size: number;
    color: string;
  };
  target: {
    color: TargetColor;
    colorblindSafe: boolean;
  };
  hfov: number;
  invertY: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  arenaTheme: ArenaTheme;
  performanceMode: PerformanceMode;
  debugOverlay: boolean;
  theme: Theme;
  setCrosshairStyle: (style: CrosshairStyle) => void;
  setCrosshairSize: (size: number) => void;
  setCrosshairColor: (color: string) => void;
  setTargetColor: (color: TargetColor) => void;
  setTargetColorblindSafe: (enabled: boolean) => void;
  setHfov: (hfov: number) => void;
  setInvertY: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setArenaTheme: (theme: ArenaTheme) => void;
  setPerformanceMode: (mode: PerformanceMode) => void;
  setDebugOverlay: (enabled: boolean) => void;
  resetToDefaults: () => void;
  playTestBeep: () => void;
  setDataService: (service: DataService) => void;
}

const DEFAULT_SETTINGS = {
  crosshair: {
    style: 'both' as CrosshairStyle,
    size: 2,
    color: '#8B5CF6',
  },
  target: {
    color: 'red' as TargetColor,
    colorblindSafe: false,
  },
  hfov: 103,
  invertY: false,
  soundEnabled: true,
  soundVolume: 0.4,
  arenaTheme: 'daylight' as ArenaTheme,
  performanceMode: 'auto' as PerformanceMode,
  debugOverlay: false,
  theme: 'dark' as Theme,
};

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    try {
      audioContext = new (
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      )();
    } catch {
      return null;
    }
  }
  return audioContext;
}

function playBeep(frequency: number, duration: number, volume: number) {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(_e => {
      // Ignore resume errors in test/headless environments
    });
  }

  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gainNode.gain.value = volume;

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  const now = ctx.currentTime;
  oscillator.start(now);
  oscillator.stop(now + duration / 1000);
}

let _dataService: DataService | null = null;

export function setSettingsStoreDataService(service: DataService): void {
  _dataService = service;
  // Hydrate store from data service (source of truth in Tauri / localStorage in browser).
  void (async () => {
    const storedCrosshair = await _dataService!.getSetting<{
      style: CrosshairStyle;
      size: number;
      color: string;
    }>('ui.crosshair');
    if (storedCrosshair) {
      useSettingsStore.setState({
        crosshair: storedCrosshair,
      });
    }
    const storedTarget = await _dataService!.getSetting<{
      color: TargetColor;
      colorblindSafe: boolean;
    }>('ui.target');
    if (storedTarget) {
      useSettingsStore.setState({ target: storedTarget });
    }
    const storedHfov = await _dataService!.getSetting<number>('ui.hfov');
    if (storedHfov !== null) {
      useSettingsStore.setState({ hfov: storedHfov });
    }
    const storedInvertY = await _dataService!.getSetting<boolean>('ui.invertY');
    if (storedInvertY !== null) {
      useSettingsStore.setState({ invertY: storedInvertY });
    }
    const storedSound = await _dataService!.getSetting<boolean>('ui.soundEnabled');
    if (storedSound !== null) {
      useSettingsStore.setState({ soundEnabled: storedSound });
    }
    const storedVolume = await _dataService!.getSetting<number>('ui.soundVolume');
    if (storedVolume !== null && Number.isFinite(storedVolume)) {
      useSettingsStore.setState({ soundVolume: Math.max(0, Math.min(1, storedVolume)) });
    }
    const storedArenaTheme = await _dataService!.getSetting<ArenaTheme>('ui.arenaTheme');
    if (storedArenaTheme === 'daylight' || storedArenaTheme === 'dark') {
      useSettingsStore.setState({ arenaTheme: storedArenaTheme });
    }
    const storedPerfMode = await _dataService!.getSetting<PerformanceMode>('ui.performanceMode');
    if (storedPerfMode === 'auto' || storedPerfMode === 'on' || storedPerfMode === 'off') {
      useSettingsStore.setState({ performanceMode: storedPerfMode });
    }
    const storedDebug = await _dataService!.getSetting<boolean>('ui.debugOverlay');
    if (storedDebug !== null) {
      useSettingsStore.setState({ debugOverlay: storedDebug });
    }
    const storedTheme = await _dataService!.getSetting<Theme>('ui.theme');
    if (storedTheme) {
      useSettingsStore.setState({ theme: storedTheme });
    }
  })();
}

export function resetSettingsStoreDataServiceForTesting(): void {
  _dataService = null;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,

      setCrosshairStyle: style => set(state => ({ crosshair: { ...state.crosshair, style } })),
      setCrosshairSize: size =>
        set(state => ({
          crosshair: { ...state.crosshair, size: Math.max(1, Math.min(10, size)) },
        })),
      setCrosshairColor: color => set(state => ({ crosshair: { ...state.crosshair, color } })),
      setTargetColor: color => set(state => ({ target: { ...state.target, color } })),
      setTargetColorblindSafe: colorblindSafe =>
        set(state => ({ target: { ...state.target, colorblindSafe } })),
      setHfov: hfov => set({ hfov: Math.max(60, Math.min(130, hfov)) }),
      setInvertY: invertY => set({ invertY }),
      setSoundEnabled: soundEnabled => set({ soundEnabled }),
      setSoundVolume: soundVolume =>
        set({
          soundVolume: Math.max(0, Math.min(1, Number.isFinite(soundVolume) ? soundVolume : 0.4)),
        }),
      setArenaTheme: arenaTheme => set({ arenaTheme }),
      setPerformanceMode: performanceMode => set({ performanceMode }),
      setDebugOverlay: debugOverlay => set({ debugOverlay }),

      resetToDefaults: () => set(DEFAULT_SETTINGS),

      playTestBeep: () => {
        const { soundEnabled, soundVolume } = get();
        if (!soundEnabled) return;
        playBeep(880, 150, Math.max(0, Math.min(1, soundVolume)) * 0.5);
      },

      setDataService: (service: DataService) => {
        setSettingsStoreDataService(service);
      },
    }),
    {
      name: 'valo-sens-lab-settings',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      migrate: (persistedState: unknown, version: number) => {
        if (version === 0) {
          return { ...DEFAULT_SETTINGS, ...(persistedState as Partial<SettingsState>) };
        }
        return persistedState as SettingsState;
      },
    }
  )
);

// Subscribe to store changes and write to data service when configured.
useSettingsStore.subscribe((state, prevState) => {
  if (!_dataService) return;
  if (state.crosshair !== prevState.crosshair) {
    void _dataService.setSetting('ui.crosshair', state.crosshair);
  }
  if (state.target !== prevState.target) {
    void _dataService.setSetting('ui.target', state.target);
  }
  if (state.hfov !== prevState.hfov) {
    void _dataService.setSetting('ui.hfov', state.hfov);
  }
  if (state.invertY !== prevState.invertY) {
    void _dataService.setSetting('ui.invertY', state.invertY);
  }
  if (state.soundEnabled !== prevState.soundEnabled) {
    void _dataService.setSetting('ui.soundEnabled', state.soundEnabled);
  }
  if (state.soundVolume !== prevState.soundVolume) {
    void _dataService.setSetting('ui.soundVolume', state.soundVolume);
  }
  if (state.arenaTheme !== prevState.arenaTheme) {
    void _dataService.setSetting('ui.arenaTheme', state.arenaTheme);
  }
  if (state.performanceMode !== prevState.performanceMode) {
    void _dataService.setSetting('ui.performanceMode', state.performanceMode);
  }
  if (state.debugOverlay !== prevState.debugOverlay) {
    void _dataService.setSetting('ui.debugOverlay', state.debugOverlay);
  }
  if (state.theme !== prevState.theme) {
    void _dataService.setSetting('ui.theme', state.theme);
  }
});

export function getTargetColor(settings: Pick<SettingsState, 'target'>): string {
  const { color, colorblindSafe } = settings.target;
  return resolveTargetColor(color, colorblindSafe);
}

export function getCrosshairColor(settings: Pick<SettingsState, 'crosshair'>): string {
  return settings.crosshair.color;
}
