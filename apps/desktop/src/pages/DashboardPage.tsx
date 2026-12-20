import { useState, useCallback, useEffect } from 'react';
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
import { useProfileStore } from '../state/useProfileStore';
import { ProfileEditorModal } from '../components/ProfileEditorModal';
import { edpi, cmPer360, inPer360 } from '@valo-sens-lab/core';
import type { Profile } from '../data/schemas';
import { useNavigate } from 'react-router-dom';
import { getDataService, gridshotConfigHash } from '../data/appData';
import type { SessionRecord, PersonalBestRecord, CalibrationResult } from '../data/schemas';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    profiles,
    activeProfile,
    isLoading,
    error,
    createProfile,
    deleteProfile,
    setActiveProfile,
  } = useProfileStore();
  const { crosshair, target, hfov, invertY, soundEnabled, debugOverlay } = useSettingsStore();

  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [creating, setCreating] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  const profile = activeProfile;
  const computedEdpi = profile ? edpi(profile.dpi, profile.sens) : 0;
  const computedCm360 = profile ? cmPer360(profile.dpi, profile.sens) : 0;
  const computedIn360 = profile ? inPer360(profile.dpi, profile.sens) : 0;

  const [recentSessions, setRecentSessions] = useState<SessionRecord[]>([]);
  const [personalBest, setPersonalBest] = useState<PersonalBestRecord | null>(null);
  const [calibration, setCalibration] = useState<CalibrationResult | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const ds = getDataService();
        const prof = await ds.getActiveProfile();
        if (!prof || !mounted) return;
        const configHash = gridshotConfigHash(30000, prof.sens);
        const [sessions, pb, cals] = await Promise.all([
          ds.listRecentSessions(prof.id, 5),
          ds.getPersonalBest(prof.id, 'gridshot', configHash),
          ds.listCalibrations(prof.id),
        ]);
        if (!mounted) return;
        setRecentSessions(sessions);
        setPersonalBest(pb);
        setCalibration(cals[0] ?? null);
      } catch {
        // data service not ready or read failed; leave empty states
      } finally {
        if (mounted) setStatsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleEditProfile = useCallback((p: Profile) => {
    setEditingProfile(p);
  }, []);

  const handleCreateProfile = useCallback(async () => {
    if (!newProfileName.trim()) return;
    await createProfile({
      name: newProfileName.trim(),
      game: 'VALORANT',
      dpi: 800,
      sens: 0.17,
      count_scale: 1.0,
      mousepad: 'Extra Large',
      agent: 'Phoenix',
      playstyle: 'Aggressive, entry-fragging',
      weaknesses: ['Shaky crosshair', 'Close-range flicks'],
      hfov_deg: 103.0,
      is_active: true,
    });
    setCreating(false);
    setNewProfileName('');
  }, [createProfile, newProfileName]);

  const handleSwitchProfile = useCallback(
    async (id: number) => {
      await setActiveProfile(id);
    },
    [setActiveProfile]
  );

  const handleDeleteProfile = useCallback(
    async (id: number) => {
      if (profiles.length <= 1) return;
      if (!window.confirm('Delete this profile? This cannot be undone.')) return;
      await deleteProfile(id);
    },
    [profiles.length, deleteProfile]
  );

  const handleNewProfileNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setNewProfileName(e.target.value);
  }, []);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl p-6" data-testid="dashboard-page">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Dashboard</h1>
        <p className="text-[var(--color-muted)]">Loading profile data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-6xl p-6" data-testid="dashboard-page">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Dashboard</h1>
        <p className="text-[var(--color-danger)]">{error}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6" data-testid="dashboard-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Dashboard</h1>
        <p className="text-[var(--color-muted)]">
          Overview of your aim training progress and current settings.
        </p>
      </header>

      {profile && (
        <section aria-labelledby="profile-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 id="profile-heading" className="text-xl font-semibold text-[var(--color-text)]">
              Active Profile
            </h2>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleEditProfile(profile)}
                data-testid="dashboard-edit-profile"
              >
                Edit
              </Button>
              {profiles.length > 1 && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleDeleteProfile(profile.id)}
                  data-testid="dashboard-delete-profile"
                >
                  Delete
                </Button>
              )}
            </div>
          </div>
          <Card>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">Game</p>
                <p className="font-medium text-[var(--color-text)]">{profile.game}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">DPI</p>
                <p className="font-medium text-[var(--color-text)]">{profile.dpi}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">Sensitivity</p>
                <p className="font-medium text-[var(--color-text)]">{profile.sens}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">eDPI</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {computedEdpi.toFixed(0)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">cm/360</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {computedCm360.toFixed(2)} cm
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">in/360</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {computedIn360.toFixed(2)} in
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">Mousepad</p>
                <p className="font-medium text-[var(--color-text)]">
                  {profile.mousepad ?? 'Not set'}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">Agent</p>
                <p className="font-medium text-[var(--color-text)]">{profile.agent ?? 'Not set'}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-[var(--color-muted)]">Playstyle</p>
                <p className="font-medium text-[var(--color-text)]">
                  {profile.playstyle ?? 'Not set'}
                </p>
              </div>
              <div className="col-span-full space-y-1">
                <p className="text-sm text-[var(--color-muted)]">Weaknesses</p>
                <p className="font-medium text-[var(--color-text)]">
                  {(profile.weaknesses ?? []).length > 0
                    ? (profile.weaknesses as string[]).join(', ')
                    : 'None specified'}
                </p>
              </div>
            </CardContent>
          </Card>

          {profiles.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-[var(--color-muted)]">Switch profile:</span>
              {profiles.map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSwitchProfile(p.id)}
                  className={`rounded-md border px-3 py-1 text-sm ${
                    p.id === profile.id
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="profile-management-heading" className="space-y-4">
        <h2
          id="profile-management-heading"
          className="text-xl font-semibold text-[var(--color-text)]"
        >
          Profile Management
        </h2>
        <Card>
          <CardContent className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newProfileName}
                  onChange={handleNewProfileNameChange}
                  placeholder="New profile name"
                  className="input w-48"
                  aria-label="New profile name"
                />
                <Button onClick={handleCreateProfile} disabled={!newProfileName.trim()}>
                  Create
                </Button>
              </div>
              <Button variant="secondary" onClick={() => setCreating(!creating)}>
                {creating ? 'Cancel' : 'Create New Profile'}
              </Button>
            </div>
            <p className="text-sm text-[var(--color-muted)]">
              {profiles.length} profile{profiles.length !== 1 ? 's' : ''} total
            </p>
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
          <Button variant="ghost" size="sm" onClick={() => navigate('/training')}>
            Start Session
          </Button>
        </div>
        {!statsLoading && recentSessions.length > 0 ? (
          <div className="space-y-2">
            {recentSessions.map(s => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-[var(--color-text)]">{s.mode}</p>
                  <p className="text-xs text-[var(--color-muted)]">
                    {s.duration_ms / 1000}s • {new Date(s.started_at).toLocaleDateString()}
                  </p>
                </div>
                <span className="font-mono text-[var(--color-muted)]">{s.input_mode}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<DashboardEmptyIcon />}
            title="No sessions yet"
            description={
              statsLoading
                ? 'Loading sessions…'
                : 'Complete your first training session to see it appear here.'
            }
            action={{
              label: 'Start Training',
              onClick: () => navigate('/training'),
              variant: 'primary',
            }}
          />
        )}
      </section>

      <section aria-labelledby="trends-heading" className="space-y-4">
        <h2 id="trends-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Aim Trends
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <h3 className="mb-2 text-sm font-semibold text-[var(--color-text)]">
                Stability Trend
              </h3>
              <p className="text-center text-sm text-[var(--color-muted)]">Not enough data yet</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <h3 className="mb-2 text-sm font-semibold text-[var(--color-text)]">Flick Trend</h3>
              <p className="text-center text-sm text-[var(--color-muted)]">Not enough data yet</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <h3 className="mb-2 text-sm font-semibold text-[var(--color-text)]">
                Precision Trend
              </h3>
              <p className="text-center text-sm text-[var(--color-muted)]">Not enough data yet</p>
            </CardContent>
          </Card>
        </div>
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
          action={{
            label: 'Open Sensitivity Lab',
            onClick: () => navigate('/sensitivity-lab'),
            variant: 'primary',
          }}
        />
      </section>

      <section aria-labelledby="personal-bests-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="personal-bests-heading"
            className="text-xl font-semibold text-[var(--color-text)]"
          >
            Personal Bests
          </h2>
        </div>
        {!statsLoading && personalBest ? (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-[var(--color-muted)]">
                    Gridshot ({personalBest.config_hash})
                  </p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {personalBest.best_score}
                  </p>
                </div>
                <Badge variant="ok">Personal best</Badge>
              </div>
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            icon={<DashboardEmptyIcon />}
            title="No personal bests yet"
            description={
              statsLoading
                ? 'Loading personal bests…'
                : 'Complete training sessions to set personal bests by mode and config.'
            }
          />
        )}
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
        {statsLoading ? (
          <p className="text-sm text-[var(--color-muted)]">Loading calibration…</p>
        ) : calibration ? (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Latest calibration</p>
                  <p className="text-sm text-[var(--color-muted)]">
                    {new Date(calibration.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="space-y-1 text-right">
                  <p className="text-xs text-[var(--color-muted)]">count_scale</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {(
                      calibration.result as { readonly count_scale?: number }
                    )?.count_scale?.toFixed(2) ?? '—'}
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-1 text-sm">
                <p className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Measured eDPI</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {(calibration.result as { readonly eDPI?: number })?.eDPI?.toFixed(0) ?? '—'}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span className="text-[var(--color-muted)]">Acceleration check</span>
                  <span
                    className={`font-mono ${
                      (
                        calibration.result as {
                          readonly acceleration?: { readonly flagged?: boolean };
                        }
                      )?.acceleration?.flagged
                        ? 'text-[var(--color-warn)]'
                        : 'text-[var(--color-ok)]'
                    }`}
                  >
                    {(
                      calibration.result as {
                        readonly acceleration?: { readonly flagged?: boolean };
                      }
                    )?.acceleration?.flagged === true
                      ? 'Possible acceleration'
                      : 'No significant acceleration'}
                  </span>
                </p>
              </div>
              <p className="mt-2 text-xs text-[var(--color-muted)]">
                Run the wizard again to redo calibration. count_scale is only applied when
                explicitly confirmed in the wizard.
              </p>
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            icon={<DiagnosticsEmptyIcon />}
            title="Not calibrated"
            description="Run the calibration wizard to verify your DPI and check for acceleration."
            action={{
              label: 'Run Calibration',
              onClick: () => navigate('/diagnostics'),
              variant: 'primary',
            }}
          />
        )}
      </section>

      <section aria-labelledby="tracker-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="tracker-heading" className="text-xl font-semibold text-[var(--color-text)]">
            Valorant Tracker
          </h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/tracker')}>
            Open Tracker
          </Button>
        </div>
        <Card variant="outlined">
          <CardContent className="p-6 text-center">
            <Badge variant="warn">Coming Soon — Stage 2</Badge>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              The Valorant Tracker will connect to Riot&rsquo;s APIs after Stage 2 approval. No
              matches, no network calls, no synthetic data shown here.
            </p>
          </CardContent>
        </Card>
      </section>

      {editingProfile && (
        <ProfileEditorModal
          isOpen={!!editingProfile}
          onClose={() => setEditingProfile(null)}
          profile={editingProfile}
        />
      )}
    </div>
  );
}
