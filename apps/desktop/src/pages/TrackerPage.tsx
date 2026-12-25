import { useMemo, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useProfileStore } from '../state/useProfileStore';
import {
  clearTrackerSnapshot,
  loadPublicProfileSettings,
  loadTrackerSnapshot,
  savePublicProfileSettings,
  summarizeStoredMatches,
  syncMockTracker,
  type PublicProfileSettings,
  type TrackerSnapshot,
} from '../components/tracker/trackerService';
import { TrackerOverviewTab } from '../components/tracker/TrackerOverviewTab';
import { MatchHistoryTab } from '../components/tracker/MatchHistoryTab';
import { TrackerAnalyticsTab } from '../components/tracker/TrackerAnalyticsTab';
import { RankAndStatusTab } from '../components/tracker/RankAndStatusTab';
import { PublicProfilePreview } from '../components/tracker/PublicProfilePreview';

type TrackerTab = 'overview' | 'history' | 'analytics' | 'rank' | 'public';

const TABS: readonly { readonly id: TrackerTab; readonly label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'history', label: 'Match History' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'rank', label: 'Rank & Status' },
  { id: 'public', label: 'Public Profile' },
];

export function TrackerPage() {
  const activeProfile = useProfileStore(s => s.activeProfile);
  const profileId = activeProfile?.id ?? 1;
  const [tab, setTab] = useState<TrackerTab>('overview');
  const [snapshot, setSnapshot] = useState<TrackerSnapshot>(() => loadTrackerSnapshot(profileId));
  const [publicSettings, setPublicSettings] = useState<PublicProfileSettings>(() =>
    loadPublicProfileSettings(profileId)
  );
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const summary = useMemo(() => summarizeStoredMatches(snapshot.matches), [snapshot.matches]);

  const handleSync = async () => {
    setSyncing(true);
    setNotice(null);
    try {
      const mode = snapshot.matches.length === 0 ? 'initial' : 'incremental';
      const result = await syncMockTracker(profileId, mode);
      setSnapshot(result.snapshot);
      setNotice(
        `Mock sync complete (${result.status}): ${result.inserted} inserted, ${result.skipped} skipped.`
      );
    } catch {
      setNotice('Mock sync failed. Local trainer data is unaffected.');
    } finally {
      setSyncing(false);
    }
  };

  const handleClear = () => {
    setSnapshot(clearTrackerSnapshot(profileId));
    setNotice('Cleared local mock tracker data.');
  };

  const handlePublicSettingsChange = (next: PublicProfileSettings) => {
    setPublicSettings(savePublicProfileSettings(profileId, next));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6" data-testid="tracker-page">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold text-[var(--text-primary)]">Valorant Tracker</h1>
            <Badge variant="warn">Stage 2 · Mock Only</Badge>
            <Badge variant={snapshot.syncState.state === 'Up to date' ? 'ok' : 'neutral'}>
              {snapshot.syncState.state}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Optional tracker using fictional fixtures until Riot approves official API &amp; RSO
            access. The aim trainer stays 100% offline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void handleSync()} isLoading={syncing}>
            Sync Sample Data
          </Button>
          {snapshot.matches.length > 0 && (
            <Button variant="secondary" size="sm" onClick={handleClear}>
              Clear Tracker Data
            </Button>
          )}
        </div>
      </header>

      <div
        role="note"
        data-testid="mock-data-banner"
        className="rounded-lg border border-[var(--color-orange)]/50 bg-[var(--color-orange)]/10 px-4 py-2.5 text-sm text-[var(--color-orange)]"
      >
        <strong>SAMPLE / FICTIONAL DATA</strong> — Stage 2 makes zero real Riot API calls and stores
        no API keys or credentials. Live integration requires official Riot approval (Stage 3).
      </div>

      {notice && (
        <p role="status" className="text-xs text-[var(--text-secondary)]">
          {notice}
        </p>
      )}

      <nav
        aria-label="Tracker sections"
        className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2"
      >
        {TABS.map(item => (
          <Button
            key={item.id}
            variant={tab === item.id ? 'primary' : 'ghost'}
            size="sm"
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </nav>

      {tab === 'overview' && <TrackerOverviewTab account={snapshot.account} summary={summary} />}
      {tab === 'history' && <MatchHistoryTab matches={snapshot.matches} />}
      {tab === 'analytics' && <TrackerAnalyticsTab summary={summary} />}
      {tab === 'rank' && (
        <RankAndStatusTab
          rankAuthorized={snapshot.rankAuthorized}
          content={snapshot.content}
          platformStatus={snapshot.platformStatus}
        />
      )}
      {tab === 'public' && (
        <PublicProfilePreview
          settings={publicSettings}
          account={snapshot.account}
          summary={summary}
          onChange={handlePublicSettingsChange}
        />
      )}
    </div>
  );
}
