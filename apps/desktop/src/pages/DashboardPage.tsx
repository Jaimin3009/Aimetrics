import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import {
  EmptyState,
  DashboardEmptyIcon,
  SensitivityLabEmptyIcon,
  DiagnosticsEmptyIcon,
} from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';
import { useSettingsStore } from '../state/useSettingsStore';
import { useNavigate } from 'react-router-dom';

export function DashboardPage() {
  const navigate = useNavigate();
  const { crosshair, target, hfov, invertY, soundEnabled, debugOverlay } = useSettingsStore();

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6" data-testid="dashboard-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Dashboard</h1>
        <p className="text-[var(--color-muted)]">
          Overview of your aim training progress and current settings.
        </p>
      </header>

      <section aria-labelledby="profile-heading" className="space-y-4">
        <h2 id="profile-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Active Profile
        </h2>
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <p className="text-sm text-[var(--color-muted)]">Game</p>
              <p className="font-medium text-[var(--color-text)]">Valorant</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-[var(--color-muted)]">DPI</p>
              <p className="font-medium text-[var(--color-text)]">800</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-[var(--color-muted)]">Sensitivity</p>
              <p className="font-medium text-[var(--color-text)]">0.17</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-[var(--color-muted)]">eDPI</p>
              <p className="font-medium text-[var(--color-text)]">136</p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="current-settings-heading" className="space-y-4">
        <h2
          id="current-settings-heading"
          className="text-xl font-semibold text-[var(--color-text)]"
        >
          Current Settings
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Crosshair</CardTitle>
              <CardDescription>
                Style: {crosshair.style}, Size: {crosshair.size}px
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Badge variant="info">{crosshair.style}</Badge>
                <Badge variant="neutral">{crosshair.size}px</Badge>
                <div
                  className="ml-2 h-6 w-6 rounded border border-[var(--color-border)]"
                  style={{ backgroundColor: crosshair.color }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Targets</CardTitle>
              <CardDescription>
                Color: {target.color}
                {target.colorblindSafe ? ' (colorblind-safe)' : ''}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Badge variant="neutral">{target.color}</Badge>
                {target.colorblindSafe && <Badge variant="ok">Colorblind-safe</Badge>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Gameplay</CardTitle>
              <CardDescription>
                HFOV: {hfov}° • Invert Y: {invertY ? 'On' : 'Off'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">{hfov}°</Badge>
                <Badge variant={invertY ? 'info' : 'neutral'}>
                  Invert Y: {invertY ? 'On' : 'Off'}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Audio & Debug</CardTitle>
              <CardDescription>
                Sound: {soundEnabled ? 'On' : 'Off'} • Debug: {debugOverlay ? 'On' : 'Off'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={soundEnabled ? 'ok' : 'neutral'}>
                  Sound: {soundEnabled ? 'On' : 'Off'}
                </Badge>
                <Badge variant={debugOverlay ? 'info' : 'neutral'}>
                  Debug: {debugOverlay ? 'On' : 'Off'}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-labelledby="recent-sessions-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="recent-sessions-heading"
            className="text-xl font-semibold text-[var(--color-text)]"
          >
            Recent Sessions
          </h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/analytics')}>
            View All
          </Button>
        </div>
        <EmptyState
          icon={<DashboardEmptyIcon />}
          title="No sessions yet"
          description="Complete your first training session to see it appear here."
        />
      </section>

      <section aria-labelledby="sensitivity-lab-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="sensitivity-lab-heading"
            className="text-xl font-semibold text-[var(--color-text)]"
          >
            Sensitivity Lab
          </h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/sensitivity-lab')}>
            Open Lab
          </Button>
        </div>
        <EmptyState
          icon={<SensitivityLabEmptyIcon />}
          title="No sensitivity runs yet"
          description="Run a Sensitivity Lab session to find your optimal sensitivity."
        />
      </section>

      <section aria-labelledby="calibration-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="calibration-heading" className="text-xl font-semibold text-[var(--color-text)]">
            Calibration Status
          </h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/diagnostics')}>
            Run Calibration
          </Button>
        </div>
        <EmptyState
          icon={<DiagnosticsEmptyIcon />}
          title="Not calibrated"
          description="Run the calibration wizard to verify your DPI and check for acceleration."
        />
      </section>
    </div>
  );
}
