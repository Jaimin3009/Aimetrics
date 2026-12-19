import { useSettingsStore, getTargetColor } from '../state/useSettingsStore';
import type { CrosshairStyle, TargetColor } from '../state/useSettingsStore';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select, type SelectOption } from '../components/ui/Select';
import { Toggle } from '../components/ui/Toggle';
import { Badge } from '../components/ui/Badge';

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

export function SettingsPage() {
  const {
    crosshair,
    target,
    hfov,
    invertY,
    soundEnabled,
    debugOverlay,
    setCrosshairStyle,
    setCrosshairSize,
    setCrosshairColor,
    setTargetColor,
    setTargetColorblindSafe,
    setHfov,
    setInvertY,
    setSoundEnabled,
    setDebugOverlay,
    playTestBeep,
    resetToDefaults,
  } = useSettingsStore();

  const currentTargetColor = getTargetColor({ target });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6" data-testid="settings-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Settings</h1>
        <p className="text-[var(--color-muted)]">
          Configure your aim trainer experience. All settings are stored locally.
        </p>
      </header>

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
          <CardContent className="flex items-center gap-4">
            <Input
              id="crosshair-size"
              label="Crosshair Size"
              type="number"
              min={1}
              max={10}
              value={crosshair.size}
              onChange={e => setCrosshairSize(Number(e.target.value))}
              className="w-24"
            />
            <input
              type="range"
              min={1}
              max={10}
              value={crosshair.size}
              onChange={e => setCrosshairSize(Number(e.target.value))}
              className="flex-1"
              aria-label="Crosshair size slider"
            />
            <span className="w-12 text-right text-sm text-[var(--color-muted)]">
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
              Field of view in degrees. Default 103° — this is an approximation of the game's view,
              not official Riot data.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <Input
              id="hfov"
              label="Horizontal FOV"
              type="number"
              min={60}
              max={130}
              value={hfov}
              onChange={e => setHfov(Number(e.target.value))}
              className="w-28"
            />
            <input
              type="range"
              min={60}
              max={130}
              value={hfov}
              onChange={e => setHfov(Number(e.target.value))}
              className="flex-1"
              aria-label="Horizontal FOV slider"
            />
            <span className="w-16 text-right text-sm text-[var(--color-muted)]">{hfov}°</span>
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
              Enable synthesized beep sounds for UI feedback and training events.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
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
      </section>

      <section aria-labelledby="data-heading" className="space-y-6">
        <h2 id="data-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Data Storage
        </h2>

        <Card>
          <CardHeader>
            <CardTitle>Local Data</CardTitle>
            <CardDescription>
              All training data, profiles, and settings are stored locally in SQLite. No cloud sync,
              no telemetry.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-[var(--color-text)]">Database</p>
                <p className="text-sm text-[var(--color-muted)]">SQLite (local file)</p>
              </div>
              <Badge variant="neutral">Offline</Badge>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-[var(--color-text)]">Export Data</p>
                <p className="text-sm text-[var(--color-muted)]">
                  Export all data as JSON (coming in next task)
                </p>
              </div>
              <Button variant="ghost" disabled>
                Export (coming soon)
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-[var(--color-text)]">Delete All Data</p>
                <p className="text-sm text-[var(--color-muted)]">
                  Permanently delete all local data (coming in next task)
                </p>
              </div>
              <Button variant="ghost" disabled>
                Delete (coming soon)
              </Button>
            </div>
            <p className="text-sm text-[var(--color-muted)]">
              <strong>Note:</strong> SQLite storage, export, and delete actions will be enabled in
              the next database task. No fake database size numbers or dead buttons.
            </p>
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
    </div>
  );
}
