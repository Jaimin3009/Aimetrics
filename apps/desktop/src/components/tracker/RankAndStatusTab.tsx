import { resolveRankMetric } from '@valo-sens-lab/metric-registry';
import type { ContentCatalog, PlatformStatus } from '@valo-sens-lab/riot-adapter';
import { Badge } from '../ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

interface RankAndStatusTabProps {
  readonly rankAuthorized: boolean;
  readonly content: ContentCatalog | null;
  readonly platformStatus: PlatformStatus | null;
}

export function RankAndStatusTab({
  rankAuthorized,
  content,
  platformStatus,
}: RankAndStatusTabProps) {
  const rank = resolveRankMetric('rank_tier', null, {
    authorized: rankAuthorized,
    synced: Boolean(content),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Competitive Rank</CardTitle>
            <Badge variant={rankAuthorized ? 'neutral' : 'warn'}>{rank.availabilityState}</Badge>
          </div>
          <CardDescription>
            Rank tier and RR are shown only when authorized official Riot data exists.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rank.value === null ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-4 text-sm text-[var(--text-secondary)]">
              <p className="font-medium text-[var(--text-primary)]">
                Not authorized — requires approved Riot access
              </p>
              <p className="mt-1 text-xs">
                {rank.reason ?? 'Rank data is gated until Stage 3 approval.'}
              </p>
            </div>
          ) : (
            <p className="font-mono text-lg font-bold text-[var(--text-primary)]">{rank.value}</p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Content Catalog</CardTitle>
            <CardDescription>
              {content
                ? `${content.sampleLabel ?? 'FICTIONAL SAMPLE DATA'} · version ${content.version}`
                : 'No content cached yet.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-[var(--text-secondary)]">
            {content ? (
              <>
                <p>
                  <strong className="text-[var(--text-primary)]">Agents:</strong>{' '}
                  {content.agents.join(', ')}
                </p>
                <p>
                  <strong className="text-[var(--text-primary)]">Maps:</strong>{' '}
                  {content.maps.join(', ')}
                </p>
                <p>
                  <strong className="text-[var(--text-primary)]">Queues:</strong>{' '}
                  {content.queues.join(', ')}
                </p>
              </>
            ) : (
              <p>Unavailable — run a manual sample sync to load content.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Platform Status</CardTitle>
              <Badge variant={platformStatus?.operational ? 'ok' : 'neutral'}>
                {platformStatus
                  ? platformStatus.operational
                    ? 'Operational (Mock)'
                    : 'Degraded (Mock)'
                  : 'Unavailable'}
              </Badge>
            </div>
            <CardDescription>
              {platformStatus
                ? `${platformStatus.sampleLabel ?? 'FICTIONAL SAMPLE DATA'} · shard ${platformStatus.shard.toUpperCase()}`
                : 'No status snapshot yet.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            {platformStatus ? (
              platformStatus.incidents.length === 0 ? (
                <p>No active sample incidents reported.</p>
              ) : (
                <ul className="list-disc space-y-1 pl-4">
                  {platformStatus.incidents.map(inc => (
                    <li key={inc.id}>
                      <span className="font-medium text-[var(--text-primary)]">{inc.title}</span> (
                      {inc.severity} · {inc.status})
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <p>Unavailable — zero live network checks in Stage 2.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
