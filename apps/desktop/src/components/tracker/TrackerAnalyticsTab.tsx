import {
  MIN_CONCLUSIVE_SAMPLE_SIZE,
  formatMetricValue,
  type AggregatedTrackerSummary,
  type GroupBreakdownItem,
} from '@valo-sens-lab/metric-registry';
import { Badge } from '../ui/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

interface TrackerAnalyticsTabProps {
  readonly summary: AggregatedTrackerSummary;
}

function BreakdownTable({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly GroupBreakdownItem[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          Groups with fewer than {MIN_CONCLUSIVE_SAMPLE_SIZE} matches are labeled &ldquo;Not
          conclusive&rdquo;.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">Unavailable — no synced matches.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3 text-right">Matches (n)</th>
                  <th className="py-2 pr-3 text-right">K/D</th>
                  <th className="py-2 pr-3 text-right">Win Rate</th>
                  <th className="py-2 text-right">Reliability</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr
                    key={item.key}
                    className="border-b border-[var(--border-subtle)]/60 text-[var(--text-primary)]"
                  >
                    <td className="py-2 pr-3 font-medium">{item.key}</td>
                    <td className="py-2 pr-3 text-right font-mono">{item.sampleSize}</td>
                    <td className="py-2 pr-3 text-right font-mono">
                      {item.kd.value !== null
                        ? formatMetricValue('kd_ratio', item.kd.value)
                        : 'Unavailable'}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono">
                      {item.winRatePct.value !== null
                        ? formatMetricValue('win_rate_pct', item.winRatePct.value)
                        : 'Unavailable'}
                    </td>
                    <td className="py-2 text-right">
                      <Badge variant={item.isConclusive ? 'ok' : 'warn'} size="sm">
                        {item.isConclusive ? 'Conclusive' : 'Not conclusive'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TrackerAnalyticsTab({ summary }: TrackerAnalyticsTabProps) {
  const averages = [
    { label: 'K/D Ratio', id: 'kd_ratio', value: summary.kd.value },
    { label: 'Win Rate', id: 'win_rate_pct', value: summary.winRatePct.value },
    { label: 'Kills / Match', id: 'kills_per_match', value: summary.killsPerMatch.value },
    { label: 'Deaths / Match', id: 'deaths_per_match', value: summary.deathsPerMatch.value },
    { label: 'Assists / Match', id: 'assists_per_match', value: summary.assistsPerMatch.value },
    { label: 'ACS', id: 'acs', value: summary.acs.value },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Per-Match Averages</CardTitle>
          <CardDescription>
            Computed locally from synced matches (n={summary.matchCount}).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {averages.map(item => (
              <div
                key={item.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3"
              >
                <p className="text-xs text-[var(--text-secondary)]">{item.label}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                  {item.value !== null ? formatMetricValue(item.id, item.value) : 'Unavailable'}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BreakdownTable title="Agent Breakdown" items={summary.agentBreakdown} />
        <BreakdownTable title="Map Breakdown" items={summary.mapBreakdown} />
      </div>
    </div>
  );
}
