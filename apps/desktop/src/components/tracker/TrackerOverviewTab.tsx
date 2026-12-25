import {
  METRIC_DEFINITIONS,
  formatMetricValue,
  type AggregatedTrackerSummary,
  type AvailabilityState,
  type MetricSource,
} from '@valo-sens-lab/metric-registry';
import type { VerifiedAccount } from '@valo-sens-lab/riot-adapter';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

interface TrackerOverviewTabProps {
  readonly account: VerifiedAccount | null;
  readonly summary: AggregatedTrackerSummary;
}

function sourceLabel(source: MetricSource): string {
  if (source === 'official_api_field') return 'Official API field';
  if (source === 'locally_calculated') return 'Locally calculated';
  return 'Unavailable';
}

function stateVariant(state: AvailabilityState): BadgeVariant {
  if (state === 'AVAILABLE' || state === 'DERIVED') return 'ok';
  if (state === 'PARTIAL' || state === 'NOT_YET_SYNCED') return 'warn';
  return 'neutral';
}

function formatResult(metricId: string, value: number | null): string {
  if (value === null) return 'Unavailable';
  return formatMetricValue(metricId, value);
}

export function TrackerOverviewTab({ account, summary }: TrackerOverviewTabProps) {
  const kpis = [
    { label: 'K/D Ratio', metricId: 'kd_ratio', result: summary.kd },
    { label: 'Win Rate', metricId: 'win_rate_pct', result: summary.winRatePct },
    { label: 'Kills / Match', metricId: 'kills_per_match', result: summary.killsPerMatch },
    { label: 'Headshot %', metricId: 'headshot_pct', result: summary.headshotPct },
    { label: 'ACS', metricId: 'acs', result: summary.acs },
    { label: 'Damage / Round', metricId: 'damage_per_round', result: summary.damagePerRound },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>
                {account ? `${account.gameName}#${account.tagLine}` : 'No Account Linked'}
              </CardTitle>
              <CardDescription>
                {account
                  ? `Region: ${account.region.toUpperCase()} · Shard: ${account.shard.toUpperCase()} · ${summary.matchCount} synced sample matches`
                  : 'Run a manual sample sync to preview tracker metrics with fictional fixtures.'}
              </CardDescription>
            </div>
            {account?.isMock && <Badge variant="warn">Fictional Sample Account</Badge>}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {kpis.map(item => (
              <div
                key={item.metricId}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs text-[var(--text-secondary)]">{item.label}</span>
                  <Badge variant={stateVariant(item.result.availabilityState)} size="sm">
                    {item.result.availabilityState}
                  </Badge>
                </div>
                <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                  {formatResult(item.metricId, item.result.value)}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  Source: {sourceLabel(item.result.source)}
                  {item.result.sampleSize !== undefined ? ` · n=${item.result.sampleSize}` : ''}
                </p>
                {item.result.reason && (
                  <p className="mt-0.5 text-[11px] text-[var(--color-orange)]">
                    {item.result.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Metric Registry Definitions</CardTitle>
          <CardDescription>
            Every tracker metric reads its source, formula, unit, and availability state directly
            from <code>@valo-sens-lab/metric-registry</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-3">Metric</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3">Formula</th>
                  <th className="py-2 pr-3">Unit</th>
                  <th className="py-2">State</th>
                </tr>
              </thead>
              <tbody>
                {METRIC_DEFINITIONS.map(def => (
                  <tr
                    key={def.id}
                    className="border-b border-[var(--border-subtle)]/60 text-[var(--text-primary)]"
                  >
                    <td className="py-2 pr-3 font-medium">{def.name}</td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">
                      {sourceLabel(def.source)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[var(--text-secondary)]">
                      {def.formula}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[var(--text-secondary)]">{def.unit}</td>
                    <td className="py-2">
                      <Badge variant={stateVariant(def.availabilityState)} size="sm">
                        {def.availabilityState}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
