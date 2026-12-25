import type { CoachCard, CoachSeverity } from '@valo-sens-lab/core';
import { Card, CardContent } from '../ui/Card';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface CoachCardItemProps {
  readonly card: CoachCard;
  readonly onLaunchMode?: (modeId: string) => void;
}

function severityVariant(severity: CoachSeverity): BadgeVariant {
  if (severity === 'positive') return 'ok';
  if (severity === 'warning') return 'warn';
  if (severity === 'critical') return 'danger';
  return 'info';
}

function formatMetricLabel(key: string): string {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());
}

function formatMetricValue(value: number | string): string {
  if (typeof value === 'string') return value;
  if (Number.isInteger(value)) return String(value);
  return Math.abs(value) < 1 ? value.toFixed(3) : value.toFixed(2);
}

/** Renders a single rule-based coaching card separating measured fact from suggestion. */
export function CoachCardItem({ card, onLaunchMode }: CoachCardItemProps) {
  const metricEntries = Object.entries(card.evidence.metrics);

  return (
    <Card data-testid={`coach-card-${card.id}`}>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{card.title}</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Sample size: n = {card.evidence.sampleSize}
            </p>
          </div>
          <Badge variant={severityVariant(card.severity)} size="sm">
            {card.severity}
          </Badge>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3">
          <p className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
            Measured Fact
          </p>
          <p className="mt-1 text-sm text-[var(--text-primary)]">{card.fact}</p>
        </div>

        {metricEntries.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {metricEntries.map(([key, value]) => (
              <span
                key={key}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2 py-1 font-mono text-xs text-[var(--text-secondary)]"
              >
                {formatMetricLabel(key)}: {formatMetricValue(value)}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--accent-blue)]">Suggestion: </span>
            {card.suggestion.replace(/^Suggestion:\s*/i, '')}
          </p>
          {card.recommendedModeId && onLaunchMode && (
            <Button
              variant="secondary"
              size="sm"
              className="shrink-0"
              onClick={() => onLaunchMode(card.recommendedModeId!)}
            >
              Train {card.recommendedModeId}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
