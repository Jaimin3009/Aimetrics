import { useState, useCallback, useEffect } from 'react';
import {
  useSettingsStore,
  getTargetColor,
  detectLowEndHardware,
  isPerformanceModeActive,
} from '../state/useSettingsStore';
import type {
  ArenaTheme,
  CrosshairStyle,
  PerformanceMode,
  TargetColor,
} from '../state/useSettingsStore';
import { useMusicStore } from '../state/useMusicStore';
import { useUpdateStore } from '../state/useUpdateStore';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select, type SelectOption } from '../components/ui/Select';
import { Toggle } from '../components/ui/Toggle';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ProfileEditorModal } from '../components/ProfileEditorModal';
import { getDataService, initDataService } from '../data/appData';
import { useProfileStore } from '../state/useProfileStore';
import { edpi, cmPer360, inPer360 } from '@valo-sens-lab/core';

const CROSSHAIR_STYLES: SelectOption[] = [
  { value: 'dot', label: 'Dot only' },
  { value: 'cross', label: 'Cross only' },
  { value: 'both', label: 'Dot + Cross' },
];

const TARGET_COLORS: SelectOption[] = [
  { value: 'red', label: 'Red' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'purple', label: 'Purple' },
  { value: 'orange', label: 'Orange' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'white', label: 'White' },
];

const COLORBLIND_SAFE_PALETTE_NOTE =
  'When enabled, uses a colorblind-safe palette (deuteranopia/protanopia/tritanopia friendly).';

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function SettingsPage() {
  const {
    crosshair,
    target,
    hfov,
    invertY,
    soundEnabled,
    soundVolume,
    arenaTheme,
    performanceMode,
    debugOverlay,
    setCrosshairStyle,
    setCrosshairSize,
    setCrosshairColor,
    setTargetColor,
    setTargetColorblindSafe,
    setHfov,
    setInvertY,
    setSoundEnabled,
    setSoundVolume,
    setArenaTheme,
    setPerformanceMode,
    setDebugOverlay,
    playTestBeep,
    resetToDefaults,
    setDataService,
  } = useSettingsStore();

  const {
    volume: musicVolume,
    shuffle: musicShuffle,
    loop: musicLoop,
    autoPlayOnDrill,
    seamlessAcrossScreens,
    softFade,
    showDrillHud,
    showVisualizer,
    setVolume: setMusicVolume,
    setShuffle: setMusicShuffle,
    setLoop: setMusicLoop,
    setAutoPlayOnDrill,
    setSeamlessAcrossScreens,
    setSoftFade,
    setShowDrillHud,
    setShowVisualizer,
    setDrawerOpen: setMusicDrawerOpen,
  } = useMusicStore();

  const {
    profiles,
    activeProfile,
    updateProfile,
    setDataService: setProfileService,
    setOnboardingCompleted,
  } = useProfileStore();
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [sensDraft, setSensDraft] = useState<{ dpi: string; sens: string } | null>(null);
  const [sensSavedMsg, setSensSavedMsg] = useState<string | null>(null);
  const [sensErrorMsg, setSensErrorMsg] = useState<string | null>(null);

  const quickDpi = sensDraft?.dpi ?? (activeProfile ? String(activeProfile.dpi) : '');
  const quickSens = sensDraft?.sens ?? (activeProfile ? String(activeProfile.sens) : '');

  const parsedQuickDpi = Number(quickDpi);
  const parsedQuickSens = Number(quickSens);
  const quickValid =
    Number.isFinite(parsedQuickDpi) &&
    parsedQuickDpi >= 100 &&
    parsedQuickDpi <= 32000 &&
    Number.isFinite(parsedQuickSens) &&
    parsedQuickSens >= 0.005 &&
    parsedQuickSens <= 10;

  const handleQuickSensSave = useCallback(async () => {
    if (!activeProfile) return;
    if (!quickValid) {
      setSensErrorMsg('Enter a valid DPI (100–32000) and sensitivity (0.005–10).');
      setSensSavedMsg(null);
      return;
    }
    try {
      await updateProfile(activeProfile.id, {
        dpi: parsedQuickDpi,
        sens: parsedQuickSens,
      });
      setSensDraft(null);
      setSensErrorMsg(null);
      setSensSavedMsg('Saved!');
      setTimeout(() => setSensSavedMsg(null), 2000);
    } catch (err) {
      setSensErrorMsg(err instanceof Error ? err.message : 'Failed to save sensitivity.');
      setSensSavedMsg(null);
    }
  }, [activeProfile, parsedQuickDpi, parsedQuickSens, quickValid, updateProfile]);
  const {
    status: updateStatus,
    currentVersion,
    error: updateError,
    checkForUpdates,
  } = useUpdateStore();

  const currentTargetColor = getTargetColor({ target });

  // Data storage state
  const [storageStats, setStorageStats] = useState<{
    tables: Record<string, number>;
    trajectoryBytes: number;
    databaseBytes: number;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const service = getDataService();
      const stats = await service.getStorageStats();
      setStorageStats(stats);
    } catch {
      // Stats unavailable in some environments
    }
  }, []);

  const handleExport = useCallback(async () => {
    try {
      setIsExporting(true);
      const service = getDataService();
      const json = await service.exportAllString();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aimetrics-export.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      await loadStats();
    } catch (error) {
      window.alert(`Export failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsExporting(false);
    }
  }, [loadStats]);

  const handleClearTrajectories = useCallback(async () => {
    try {
      setIsClearing(true);
      const service = getDataService();
      await service.clearCachedTrajectories();
      await loadStats();
    } catch (error) {
      window.alert(`Clear failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsClearing(false);
    }
  }, [loadStats]);

  const handleDeleteAll = useCallback(async () => {
    try {
      const service = getDataService();
      await service.deleteAll();
      // Re-seed default owner profile & reset onboarding state (reactive: reopens onboarding)
      await service.ensureOwnerProfileSeeded();
      await setOnboardingCompleted(false);
      // Reset stores
      const profileStore = useProfileStore.getState();
      // Force reload via data service by re-injecting
      void profileStore.load();
      useSettingsStore.getState().resetToDefaults();
      await loadStats();
      setDeleteConfirmOpen(false);
    } catch (error) {
      window.alert(`Delete failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, [loadStats, setOnboardingCompleted]);

  // Initialize data service and sync stores
  useEffect(() => {
    const service = initDataService();
    setDataService(service);
    setProfileService(service);
    void service.ensureOwnerProfileSeeded();
    void service.getStorageStats().then(stats => setStorageStats(stats));
  }, [setDataService, setProfileService]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6" data-testid="settings-page">
      <header className="space-y-2">
        <h1 className="font-display text-4xl font-bold tracking-wide text-[var(--color-text)] uppercase">
          Settings
        </h1>
        <p className="text-[var(--color-muted)]">
          Configure your aim trainer experience. All settings are stored locally.
        </p>
      </header>

      {activeProfile && (
        <section aria-labelledby="sensitivity-heading" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 id="sensitivity-heading" className="text-xl font-semibold text-[var(--color-text)]">
              Sensitivity &amp; Profile
            </h2>
            <Button
              variant="secondary"
              onClick={() => setProfileEditorOpen(true)}
              data-testid="edit-profile-button"
            >
              Edit Full Profile
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>DPI &amp; Sensitivity</CardTitle>
              <CardDescription>
                Active profile: <span className="font-medium">{activeProfile.name}</span>. Changes
                apply immediately across all aim training modes and Sensitivity Lab.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  id="settings-dpi"
                  label="Mouse DPI"
                  type="number"
                  min={100}
                  max={32000}
                  step={50}
                  value={quickDpi}
                  onChange={e => setSensDraft({ dpi: e.target.value, sens: quickSens })}
                />
                <Input
                  id="settings-sens"
                  label="In-Game Sensitivity"
                  type="number"
                  min={0.005}
                  max={10}
                  step={0.01}
                  value={quickSens}
                  onChange={e => setSensDraft({ dpi: quickDpi, sens: e.target.value })}
                />
                <div className="flex items-end">
                  <Button
                    onClick={() => void handleQuickSensSave()}
                    disabled={!quickValid}
                    data-testid="save-sensitivity-button"
                    className="w-full"
                  >
                    Save Sensitivity
                  </Button>
                </div>
              </div>

              {sensErrorMsg && (
                <p className="text-sm text-[var(--color-error)]" role="alert">
                  {sensErrorMsg}
                </p>
              )}
              {sensSavedMsg && (
                <p className="text-sm text-[var(--color-success)]" role="status">
                  {sensSavedMsg}
                </p>
              )}

              <div className="grid grid-cols-3 gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm">
                <div>
                  <div className="text-[var(--color-muted)]">eDPI</div>
                  <div className="font-mono text-base font-semibold text-[var(--color-text)] tabular-nums">
                    {quickValid ? edpi(parsedQuickDpi, parsedQuickSens).toFixed(1) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--color-muted)]">cm/360</div>
                  <div className="font-mono text-base font-semibold text-[var(--color-text)] tabular-nums">
                    {quickValid
                      ? `${cmPer360(parsedQuickDpi, parsedQuickSens).toFixed(2)} cm`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--color-muted)]">in/360</div>
                  <div className="font-mono text-base font-semibold text-[var(--color-text)] tabular-nums">
                    {quickValid
                      ? `${inPer360(parsedQuickDpi, parsedQuickSens).toFixed(2)} in`
                      : '—'}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      <section aria-labelledby="crosshair-heading" className="space-y-6">
        <h2 id="crosshair-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Crosshair
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Crosshair Style</CardTitle>
            <CardDescription>Choose the crosshair style used in training modes.</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              id="crosshair-style"
              label="Style"
              options={CROSSHAIR_STYLES}
              value={crosshair.style}
              onChange={e => setCrosshairStyle(e.target.value as CrosshairStyle)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Crosshair Size</CardTitle>
            <CardDescription>Size of the crosshair elements in pixels (1-10).</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-4">
            <div className="w-28 shrink-0">
              <Input
                id="crosshair-size"
                label="Size (px)"
                type="number"
                min={1}
                max={10}
                value={crosshair.size}
                onChange={e => setCrosshairSize(Number(e.target.value))}
              />
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={crosshair.size}
              onChange={e => setCrosshairSize(Number(e.target.value))}
              className="mb-2.5 min-w-[160px] flex-1"
              aria-label="Crosshair size slider"
            />
            <span className="mb-2 w-12 text-right font-mono text-sm text-[var(--color-muted)] tabular-nums">
              {crosshair.size}px
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Crosshair Color</CardTitle>
            <CardDescription>Color of the crosshair (hex format).</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-4">
            <Input
              id="crosshair-color"
              label="Crosshair Color"
              type="color"
              value={crosshair.color}
              onChange={e => setCrosshairColor(e.target.value)}
              className="h-12 w-12 cursor-pointer rounded-lg border border-[var(--color-border)]"
            />
            <Input
              type="text"
              value={crosshair.color}
              onChange={e => {
                if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value)) {
                  setCrosshairColor(e.target.value);
                }
              }}
              className="min-w-[140px] flex-1 font-mono"
              placeholder="#8B5CF6"
              aria-label="Crosshair color hex"
            />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="target-heading" className="space-y-6">
        <h2 id="target-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Targets
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Target Color</CardTitle>
            <CardDescription>Color of targets in training modes.</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              id="target-color"
              label="Color"
              options={TARGET_COLORS}
              value={target.color}
              onChange={e => setTargetColor(e.target.value as TargetColor)}
            />
            <div className="mt-4 flex items-center gap-3">
              <div
                className="h-8 w-8 rounded border border-[var(--color-border)]"
                style={{ backgroundColor: currentTargetColor }}
                aria-label={`Current target color: ${target.color}`}
              />
              <span className="font-mono text-sm text-[var(--color-muted)]">
                {currentTargetColor}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle id="target-colorblindSafe-heading">Colorblind-Safe Palette</CardTitle>
            <CardDescription>{COLORBLIND_SAFE_PALETTE_NOTE}</CardDescription>
          </CardHeader>
          <CardContent>
            <Toggle
              checked={target.colorblindSafe}
              onChange={setTargetColorblindSafe}
              label="Enable colorblind-safe palette"
            />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="gameplay-heading" className="space-y-6">
        <h2 id="gameplay-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Gameplay
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Horizontal FOV (HFOV)</CardTitle>
            <CardDescription>
              Field of view in degrees. Default 103° — this is an approximation of the game&rsquo;s
              view, not official Riot data.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-4">
            <div className="w-28 shrink-0">
              <Input
                id="hfov"
                label="HFOV (°)"
                type="number"
                min={60}
                max={130}
                value={hfov}
                onChange={e => setHfov(Number(e.target.value))}
              />
            </div>
            <input
              type="range"
              min={60}
              max={130}
              value={hfov}
              onChange={e => setHfov(Number(e.target.value))}
              className="mb-2.5 min-w-[160px] flex-1"
              aria-label="Horizontal FOV slider"
            />
            <span className="mb-2 w-14 text-right font-mono text-sm text-[var(--color-muted)] tabular-nums">
              {hfov}°
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invert Y Axis</CardTitle>
            <CardDescription>Invert vertical mouse movement (pitch direction).</CardDescription>
          </CardHeader>
          <CardContent>
            <Toggle
              checked={invertY}
              onChange={setInvertY}
              label="Invert Y axis (mouse up = look down)"
            />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="audio-heading" className="space-y-6">
        <h2 id="audio-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Audio
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Sound Effects</CardTitle>
            <CardDescription>
              Enable synthesized hit and miss cues for training events.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <Toggle
                checked={soundEnabled}
                onChange={setSoundEnabled}
                label="Enable sound effects"
              />
              <Button
                variant="secondary"
                onClick={playTestBeep}
                disabled={!soundEnabled}
                data-testid="test-beep-button"
              >
                Test Beep
              </Button>
            </div>
            <div className="flex items-center gap-4">
              <label
                htmlFor="sound-volume"
                className="min-w-[6rem] text-sm font-medium text-[var(--color-text)]"
              >
                Volume
              </label>
              <input
                id="sound-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(soundVolume * 100)}
                disabled={!soundEnabled}
                onChange={e => setSoundVolume(Number(e.target.value) / 100)}
                className="flex-1"
                aria-label="Sound volume slider"
                data-testid="sound-volume-slider"
              />
              <span className="w-12 text-right font-mono text-sm text-[var(--color-muted)] tabular-nums">
                {Math.round(soundVolume * 100)}%
              </span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="settings-music-card">
          <CardHeader>
            <CardTitle>NCS Background Music Player</CardTitle>
            <CardDescription>
              Independent from aim-trainer SFX volume. Defaults to 50% on first launch and saves
              locally across sessions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <label
                htmlFor="settings-music-volume"
                className="min-w-[6rem] text-sm font-medium text-[var(--color-text)]"
              >
                Music Vol
              </label>
              <input
                id="settings-music-volume"
                type="range"
                min={0}
                max={100}
                value={Math.round(musicVolume * 100)}
                onChange={e => setMusicVolume(Number(e.target.value) / 100)}
                className="flex-1"
                aria-label="Music volume slider"
                data-testid="settings-music-volume-slider"
              />
              <span
                className="w-12 text-right font-mono text-sm text-[var(--color-muted)] tabular-nums"
                data-testid="settings-music-volume-value"
              >
                {Math.round(musicVolume * 100)}%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Toggle checked={musicShuffle} onChange={setMusicShuffle} label="Shuffle All NCS" />
              <Toggle checked={musicLoop} onChange={setMusicLoop} label="Loop Track" />
              <Toggle
                checked={autoPlayOnDrill}
                onChange={setAutoPlayOnDrill}
                label="Auto-play on Drill Start"
              />
              <Toggle
                checked={seamlessAcrossScreens}
                onChange={setSeamlessAcrossScreens}
                label="Seamless Playback"
              />
              <Toggle checked={softFade} onChange={setSoftFade} label="500ms Soft Fade" />
              <Toggle
                checked={showDrillHud}
                onChange={setShowDrillHud}
                label="Show Drill Corner HUD"
              />
              <Toggle
                checked={showVisualizer}
                onChange={setShowVisualizer}
                label="Mini Equalizer Visualizer"
              />
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <p className="text-xs text-[var(--color-muted)]">
                Hotkeys: Alt+P Play/Pause · Alt+←/→ Skip · Alt+↑/↓ Vol ±5%
              </p>
              <Button
                variant="secondary"
                onClick={() => setMusicDrawerOpen(true)}
                data-testid="settings-open-music-drawer"
              >
                Open Music Drawer
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="debug-heading" className="space-y-6">
        <h2 id="debug-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Developer
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Debug Overlay</CardTitle>
            <CardDescription>
              Show debug information during training (F3 to toggle). Includes input mode, event
              rate, refresh rate, and frame timing.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Toggle
              checked={debugOverlay}
              onChange={setDebugOverlay}
              label="Enable debug overlay"
            />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="theme-heading" className="space-y-6">
        <h2 id="theme-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Appearance
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Drill Background</CardTitle>
            <CardDescription>
              Choose the static background used during aim training drills. Daylight adds soft warm
              sunlight from the top left over dark gray; Dark uses a solid dark canvas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Drill background">
              {(['daylight', 'dark'] as ArenaTheme[]).map(mode => {
                const selected = arenaTheme === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`arena-theme-${mode}`}
                    onClick={() => setArenaTheme(mode)}
                    className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                      selected
                        ? 'border-[var(--crimson)] bg-[var(--crimson)] text-[#ECEAE6]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)] hover:border-[var(--ember)]'
                    }`}
                  >
                    {mode === 'daylight' ? 'Daylight (Default)' : 'Dark'}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Theme</CardTitle>
            <CardDescription>Color theme for the application.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <Badge variant="info">Dark</Badge>
              <span className="text-sm text-[var(--color-muted)]">
                Only dark theme is available in Stage 1.
              </span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="settings-performance-card">
          <CardHeader>
            <CardTitle>Performance Mode (Low-End PCs)</CardTitle>
            <CardDescription>
              Uses a static background with no blur layers, particles, or heavy CSS animations to
              cut GPU memory and idle CPU.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select
              id="performance-mode"
              label="Performance Mode"
              options={[
                { value: 'auto', label: 'Auto (recommended)' },
                { value: 'on', label: 'On — Static background, no blur' },
                { value: 'off', label: 'Off — Full visual effects' },
              ]}
              value={performanceMode}
              onChange={e => setPerformanceMode(e.target.value as PerformanceMode)}
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
              <Badge variant={isPerformanceModeActive(performanceMode) ? 'info' : 'neutral'}>
                {isPerformanceModeActive(performanceMode) ? 'Active' : 'Standard'}
              </Badge>
              <span>
                {detectLowEndHardware()
                  ? `Low-end hardware detected (${navigator.hardwareConcurrency ?? '?'} CPU threads) — Performance Mode is recommended.`
                  : `Detected ${navigator.hardwareConcurrency ?? '?'} CPU threads. Switch to On if idle RAM or GPU usage feels high.`}
              </span>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="data-heading" className="space-y-6">
        <h2 id="data-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Data Storage
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Local Data</CardTitle>
            <CardDescription>
              All training data, profiles, and settings are stored locally in SQLite (Tauri) or
              localStorage (browser). No cloud sync, no telemetry.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-[var(--color-text)]">Database</p>
                <p className="text-sm text-[var(--color-muted)]">Local (SQLite / localStorage)</p>
              </div>
              <Badge variant="neutral">Offline</Badge>
            </div>

            {storageStats && (
              <div className="grid grid-cols-1 gap-4 rounded-lg bg-[var(--color-surface-2)] p-4 md:grid-cols-4">
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Profiles</p>
                  <p className="font-mono text-sm text-[var(--color-text)]">
                    {storageStats.tables['profiles'] ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Settings</p>
                  <p className="font-mono text-sm text-[var(--color-text)]">
                    {storageStats.tables['app_settings'] ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Trajectory Bytes</p>
                  <p className="font-mono text-sm text-[var(--color-text)]">
                    {formatBytes(storageStats.trajectoryBytes)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Database Size</p>
                  <p className="font-mono text-sm text-[var(--color-text)]">
                    {formatBytes(storageStats.databaseBytes)}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-[var(--color-text)]">Export All Data (JSON)</p>
                <p className="text-sm text-[var(--color-muted)]">
                  Export all profiles, settings, and training data as JSON
                </p>
              </div>
              <Button
                variant="primary"
                onClick={handleExport}
                disabled={isExporting}
                data-testid="export-all-button"
              >
                {isExporting ? 'Exporting...' : 'Export All Data (JSON)'}
              </Button>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-[var(--color-text)]">Clear Cached Trajectories</p>
                <p className="text-sm text-[var(--color-muted)]">
                  Remove cached trajectory blobs for training sessions (keeps stability holds)
                </p>
              </div>
              <Button
                variant="secondary"
                onClick={handleClearTrajectories}
                disabled={isClearing}
                data-testid="clear-trajectories-button"
              >
                {isClearing ? 'Clearing...' : 'Clear Cached Trajectories'}
              </Button>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-[var(--color-text)]">Delete All Data</p>
                <p className="text-sm text-[var(--color-muted)]">
                  Permanently delete all local data and reset onboarding
                </p>
              </div>
              <Button
                variant="danger"
                onClick={() => setDeleteConfirmOpen(true)}
                data-testid="delete-all-button"
              >
                Delete All Data
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      <section
        aria-labelledby="updates-heading"
        className="space-y-6 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="updates-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Updates
        </h2>

        <Card data-testid="settings-updates-card">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
            <div>
              <p className="font-medium text-[var(--color-text)]">
                Aimetrics v{currentVersion.replace(/^v/i, '')}
              </p>
              <p className="text-sm text-[var(--color-muted)]">
                {updateStatus === 'checking'
                  ? 'Checking GitHub Releases...'
                  : updateStatus === 'up-to-date'
                    ? 'You are on the latest version.'
                    : updateError
                      ? updateError
                      : 'Checks automatically 3s after launch (never during active drills).'}
              </p>
            </div>
            <Button
              variant="secondary"
              disabled={updateStatus === 'checking'}
              onClick={() => void checkForUpdates({ manual: true })}
              data-testid="settings-check-updates-btn"
            >
              {updateStatus === 'checking' ? 'Checking...' : 'Check for Updates'}
            </Button>
          </CardContent>
        </Card>
      </section>

      <section
        aria-labelledby="reset-heading"
        className="space-y-6 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="reset-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Reset
        </h2>

        <Card variant="outlined">
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="font-medium text-[var(--color-text)]">Reset All Settings</p>
              <p className="text-sm text-[var(--color-muted)]">
                Restore all settings to their default values.
              </p>
            </div>
            <Button variant="danger" onClick={resetToDefaults} data-testid="reset-settings-button">
              Reset to Defaults
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Delete confirmation modal */}
      <Modal
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete All Data"
        description="This will permanently delete all profiles, settings, sessions, and training data. The default owner profile will be re-seeded and onboarding will be reset. This action cannot be undone."
        size="md"
      >
        <div className="flex items-center justify-between gap-4 pt-4">
          <Button variant="ghost" onClick={() => setDeleteConfirmOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleDeleteAll}
            data-testid="confirm-delete-all-button"
          >
            Delete Everything
          </Button>
        </div>
      </Modal>

      {activeProfile && (
        <ProfileEditorModal
          key={`${activeProfile.id}-${activeProfile.dpi}-${activeProfile.sens}`}
          isOpen={profileEditorOpen}
          onClose={() => setProfileEditorOpen(false)}
          profile={activeProfile}
        />
      )}

      {profiles.length > 0 && activeProfile && (
        <div className="mt-4 text-sm text-[var(--color-muted)]">
          Active profile: <span className="font-medium">{activeProfile.name}</span> (
          {activeProfile.dpi} DPI / {activeProfile.sens} sens)
        </div>
      )}
    </div>
  );
}
