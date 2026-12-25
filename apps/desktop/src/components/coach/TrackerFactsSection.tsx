import { useMemo } from 'react';
import {
  buildTrackerCoachFacts,
  type MatchStatsInput,
  type TrackerCoachFact,
} from '@valo-sens-lab/metric-registry';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { loadTrackerSnapshot } from '../tracker/trackerService';

interface TrackerFactsSectionProps {
  readonly profileId: number | null;
  readonly onOpenTracker: () => void;
}

function severityBadgeVariant(severity: TrackerCoachFact['severity']): 'ok' | 'warn' | 'neutral' {
  if (severity === 'positive') return 'ok';
  if (severity === 'warning') return 'warn';
  return 'neutral';
}

export function TrackerFactsSection({ profileId, onOpenTracker }: TrackerFactsSectionProps) {
  const { facts, isMock, matchCount } = useMemo(() => {
    if (profileId === null) {
      return {
        facts: buildTrackerCoachFacts({ matches: [], isMock: true }),
        isMock: true,
        matchCount: 0,
      };
    }
    const snapshot = loadTrackerSnapshot(profileId);
    const matches: MatchStatsInput[] = snapshot.matches.map(m => ({
      kills: m.player.kills,
      deaths: m.player.deaths,
      assists: m.player.assists,
      score: m.player.score,
      roundsPlayed: m.roundsPlayed,
      won: m.player.won,
      completed: m.player.completed,
      damageDealt: m.player.damageDealt ?? null,
      headshots: m.player.headshots ?? null,
      totalHits: m.player.totalHits ?? null,
      agent: m.player.agent,
      map: m.map,
    }));
    const mock = snapshot.matches.length === 0 || snapshot.matches.some(m => m.isMock);
    return {
      facts: buildTrackerCoachFacts({ matches, isMock: mock }),
      isMock: mock,
      matchCount: matches.length,
    };
  }, [profileId]);

  return (
    <section
      aria-labelledby="tracker-facts-heading"
      className="space-y-3"
      data-testid="coach-tracker-facts"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="tracker-facts-heading"
            className="text-xl font-semibold text-[var(--text-primary)]"
          >
            Tracker Facts
          </h2>
          <Badge variant={isMock ? 'warn' : 'neutral'} size="sm">
            {isMock ? 'SAMPLE / FICTIONAL DATA' : 'Verified data'}
          </Badge>
          <span className="text-xs text-[var(--text-secondary)]">
            {matchCount} match{matchCount === 1 ? '' : 'es'} synced
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={onOpenTracker}>
          Open Tracker
        </Button>
      </div>

      <div className="space-y-3">
        {facts.map(item => (
          <Card key={item.id} variant="outlined" data-testid={`tracker-fact-${item.id}`}>
            <CardContent className="space-y-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-[var(--text-primary)]">{item.title}</h3>
                <Badge variant={severityBadgeVariant(item.severity)} size="sm">
                  {item.evidence.isConclusive
                    ? `n = ${item.evidence.sampleSize}`
                    : 'Not conclusive'}
                </Badge>
              </div>
              <p className="text-sm text-[var(--text-primary)]">
                <span className="font-medium text-[var(--text-secondary)]">Measured Fact:</span>{' '}
                {item.fact}
              </p>
              <p className="text-sm text-[var(--text-secondary)]">{item.suggestion}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
