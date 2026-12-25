import { formatMetricValue, type AggregatedTrackerSummary } from '@valo-sens-lab/metric-registry';
import type { VerifiedAccount } from '@valo-sens-lab/riot-adapter';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import type { PublicProfileSettings } from './trackerService';

interface PublicProfilePreviewProps {
  readonly settings: PublicProfileSettings;
  readonly account: VerifiedAccount | null;
  readonly summary: AggregatedTrackerSummary;
  readonly onChange: (next: PublicProfileSettings) => void;
}

export function PublicProfilePreview({
  settings,
  account,
  summary,
  onChange,
}: PublicProfilePreviewProps) {
  const toggles: {
    readonly key: keyof Pick<
      PublicProfileSettings,
      | 'showDisplayName'
      | 'showKdRatio'
      | 'showWinRate'
      | 'showAgentPool'
      | 'showRecentMatches'
      | 'showRank'
    >;
    readonly label: string;
  }[] = [
    { key: 'showDisplayName', label: 'Display name' },
    { key: 'showKdRatio', label: 'K/D ratio' },
    { key: 'showWinRate', label: 'Win rate' },
    { key: 'showAgentPool', label: 'Agent breakdown' },
    { key: 'showRecentMatches', label: 'Recent match count' },
    { key: 'showRank', label: 'Competitive rank (gated)' },
  ];

  return (
    <Card data-testid="public-profile-preview">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Public Profile Preview (Mock / Local Only)</CardTitle>
            <CardDescription>
              Private by default. Nothing is published online in Stage 2; this previews what
              field-level toggles expose when the backend is enabled.
            </CardDescription>
          </div>
          <Badge variant={settings.isPublished ? 'info' : 'neutral'}>
            {settings.isPublished ? 'Preview: Published (Mock)' : 'Private'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={settings.isPublished ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => onChange({ ...settings, isPublished: !settings.isPublished })}
          >
            {settings.isPublished ? 'Unpublish instantly' : 'Enable preview publish'}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {toggles.map(t => (
            <label
              key={t.key}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <input
                type="checkbox"
                checked={settings[t.key]}
                onChange={e => onChange({ ...settings, [t.key]: e.target.checked })}
              />
              <span>{t.label}</span>
            </label>
          ))}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 text-xs">
          <p className="mb-2 font-semibold text-[var(--text-secondary)]">
            Visible payload preview ({settings.isPublished ? 'visible' : 'hidden — 404 private'}):
          </p>
          {!settings.isPublished ? (
            <p className="text-[var(--text-secondary)]">
              Profile is private. External requests return 404.
            </p>
          ) : (
            <ul className="space-y-1 font-mono text-[var(--text-primary)]">
              {settings.showDisplayName && (
                <li>
                  displayName: {account ? `${account.gameName}#${account.tagLine}` : 'Unavailable'}
                </li>
              )}
              {settings.showKdRatio && (
                <li>
                  kdRatio:{' '}
                  {summary.kd.value !== null
                    ? formatMetricValue('kd_ratio', summary.kd.value)
                    : 'Unavailable'}
                </li>
              )}
              {settings.showWinRate && (
                <li>
                  winRatePct:{' '}
                  {summary.winRatePct.value !== null
                    ? formatMetricValue('win_rate_pct', summary.winRatePct.value)
                    : 'Unavailable'}
                </li>
              )}
              {settings.showAgentPool && (
                <li>agents: {summary.agentBreakdown.map(a => a.key).join(', ') || 'None'}</li>
              )}
              {settings.showRecentMatches && <li>matchCount: {summary.matchCount}</li>}
              {settings.showRank && <li>rank: Not authorized — requires approved Riot access</li>}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
