import { useEffect, useMemo, useState } from 'react';
import {
  MIN_TREND_SESSIONS,
  aggregateTimeSeries,
  computeRollingStats,
  summarizePerformanceByMode,
  summarizeTrend,
} from '@valo-sens-lab/core';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { getDataService } from '../data/appData';
import { useProfileStore } from '../state/useProfileStore';
import {
  loadAnalyticsDataset,
  type AnalyticsDataset,
} from '../components/analytics/analyticsAdapter';
import { BarChart, LineChart, Sparkline } from '../components/analytics/SvgCharts';
import { SensitivityChartsGrid } from '../components/analytics/SensitivityChartsGrid';
import { PersonalBestsTable } from '../components/analytics/PersonalBestsTable';

function trendBadgeVariant(status: string, direction: string): 'ok' | 'warn' | 'neutral' {
  if (status !== 'ready') return 'neutral';
  if (direction === 'improving') return 'ok';
  if (direction === 'declining') return 'warn';
  return 'neutral';
}

export function AnalyticsPage() {
  const activeProfile = useProfileStore(s => s.activeProfile);
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<string>('all');
  const [bucket, setBucket] = useState<'day' | 'session'>('day');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const dataService = getDataService();
        const profile = activeProfile ?? (await dataService.getActiveProfile());
        if (!profile) {
          if (active) {
            setDataset(null);
            setLoading(false);
          }
          return;
        }
        const loaded = await loadAnalyticsDataset(dataService, profile.id);
        if (active) {
          setDataset(loaded);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load analytics.');
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [activeProfile]);

  const modeFilter = selectedMode === 'all' ? undefined : selectedMode;

  const computed = useMemo(() => {
    const sessions = dataset?.sessions ?? [];
    const filtered = modeFilter ? sessions.filter(s => s.mode === modeFilter) : sessions;
    const availableModes = [...new Set(sessions.map(s => s.mode))].sort();

    const scoreSeries = aggregateTimeSeries(sessions, 'score', {
      bucket,
      ...(modeFilter ? { mode: modeFilter } : {}),
    });
    const scoreRolling = computeRollingStats(
      scoreSeries.points.map(p => p.value),
      3
    );

    const accuracySeries = aggregateTimeSeries(sessions, 'accuracyPct', {
      bucket,
      ...(modeFilter ? { mode: modeFilter } : {}),
    });
    const rtSeries = aggregateTimeSeries(sessions, 'meanRtMs', {
      bucket: 'session',
      ...(modeFilter ? { mode: modeFilter } : {}),
    });

    const modeSummaries = summarizePerformanceByMode(sessions);
    const scoreTrend = summarizeTrend(filtered, 'score', {
      minSessions: MIN_TREND_SESSIONS,
      ...(modeFilter ? { mode: modeFilter } : {}),
    });
    const accuracyTrend = summarizeTrend(filtered, 'accuracyPct', {
      minSessions: MIN_TREND_SESSIONS,
      ...(modeFilter ? { mode: modeFilter } : {}),
    });

    return {
      availableModes,
      totalFiltered: filtered.length,
      scoreSeries,
      scoreRolling,
      accuracySeries,
      rtSeries,
      modeSummaries,
      scoreTrend,
      accuracyTrend,
    };
  }, [dataset, modeFilter, bucket]);

  if (loading) {
    return <LoadingState message="Loading analytics..." />;
  }

  if (error) {
    return <ErrorState title="Could not load analytics" description={error} />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6" data-testid="analytics-page">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">Analytics</h1>
          <p className="text-[var(--text-secondary)]">
            Offline training progress and Sensitivity Lab curves. Trend claims require at least{' '}
            {MIN_TREND_SESSIONS} sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            Mode
            <select
              aria-label="Filter analytics by mode"
              value={selectedMode}
              onChange={e => setSelectedMode(e.target.value)}
              className="select w-auto py-1.5 text-xs"
            >
              <option value="all">All modes</option>
              {computed.availableModes.map(mode => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </label>
          <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
            {(['day', 'session'] as const).map(opt => (
              <button
                key={opt}
                type="button"
                onClick={() => setBucket(opt)}
                className={`rounded-md px-3 py-1 text-xs font-medium ${
                  bucket === opt
                    ? 'bg-[var(--accent-blue)] text-[var(--bg-base)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt === 'day' ? 'By day' : 'By session'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section
        aria-label="Summary metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-secondary)]">Sessions</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {computed.totalFiltered}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between gap-2 p-4">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Score Trend</p>
              <div className="mt-1.5">
                <Badge
                  variant={trendBadgeVariant(
                    computed.scoreTrend.status,
                    computed.scoreTrend.direction
                  )}
                  size="sm"
                  data-testid="score-trend-badge"
                >
                  {computed.scoreTrend.label}
                </Badge>
              </div>
            </div>
            <Sparkline label="Score" values={computed.scoreSeries.points.map(p => p.value)} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-secondary)]">Mean Accuracy</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {computed.accuracyTrend.mean !== null
                ? `${computed.accuracyTrend.mean.toFixed(1)}%`
                : 'Unavailable'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--text-secondary)]">Best Score</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {computed.scoreTrend.max !== null
                ? computed.scoreTrend.max.toLocaleString(undefined, { maximumFractionDigits: 1 })
                : 'Unavailable'}
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="training-charts-heading" className="space-y-4">
        <h2
          id="training-charts-heading"
          className="text-xl font-semibold text-[var(--text-primary)]"
        >
          Training Progress
        </h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {bucket === 'day' ? 'Daily Aim Score' : 'Session Aim Score'}
              </CardTitle>
              <CardDescription className="text-xs">
                Mean score with 3-point rolling average overlay.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LineChart
                title="Aim Score"
                unit="pts"
                xAxisLabel={bucket === 'day' ? 'Date (UTC)' : 'Session'}
                emptyLabel="Unavailable — complete training sessions to plot scores."
                data={computed.scoreSeries.points.map((p, i) => ({
                  label: p.label,
                  value: p.value,
                  rolling: computed.scoreRolling[i]?.mean ?? null,
                  detail: `n=${p.sampleSize}`,
                }))}
              />
            </CardContent>
            <CardFooter>
              <Badge
                variant={trendBadgeVariant(
                  computed.scoreTrend.status,
                  computed.scoreTrend.direction
                )}
                size="sm"
              >
                {computed.scoreTrend.label} (n = {computed.scoreTrend.sampleSize})
              </Badge>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Accuracy Over Time</CardTitle>
              <CardDescription className="text-xs">
                Hit rate percentage across sessions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LineChart
                title="Accuracy"
                unit="%"
                color="var(--color-green)"
                xAxisLabel={bucket === 'day' ? 'Date (UTC)' : 'Session'}
                emptyLabel="Unavailable — complete training sessions to plot accuracy."
                data={computed.accuracySeries.points.map(p => ({
                  label: p.label,
                  value: p.value,
                  detail: `n=${p.sampleSize}`,
                }))}
              />
            </CardContent>
            <CardFooter>
              <Badge
                variant={trendBadgeVariant(
                  computed.accuracyTrend.status,
                  computed.accuracyTrend.direction
                )}
                size="sm"
              >
                {computed.accuracyTrend.label} (n = {computed.accuracyTrend.sampleSize})
              </Badge>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reaction Time Over Time</CardTitle>
              <CardDescription className="text-xs">
                Mean valid reaction time (lower is faster).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LineChart
                title="Reaction Time"
                unit="ms"
                color="var(--color-orange)"
                xAxisLabel="Session"
                emptyLabel="Unavailable — complete Reflex sessions with reaction metrics to plot."
                data={computed.rtSeries.points.map(p => ({
                  label: p.label,
                  value: p.value,
                }))}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Performance by Mode</CardTitle>
              <CardDescription className="text-xs">
                Mean score per recorded training mode.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BarChart
                title="Performance by Mode"
                unit="pts"
                color="var(--color-purple)"
                emptyLabel="Unavailable — no completed modes recorded yet."
                data={computed.modeSummaries
                  .filter(m => m.meanScore !== null)
                  .map(m => ({
                    label: m.mode,
                    value: m.meanScore!,
                    detail: `n=${m.sessionCount}`,
                  }))}
              />
            </CardContent>
          </Card>
        </div>
      </section>

      <SensitivityChartsGrid
        latestSensitivity={dataset?.latestSensitivity ?? null}
        latestStabilityTrajectory={dataset?.latestStabilityTrajectory ?? null}
      />

      <section aria-labelledby="personal-bests-heading" className="space-y-4">
        <h2
          id="personal-bests-heading"
          className="text-xl font-semibold text-[var(--text-primary)]"
        >
          Personal Bests
        </h2>
        <PersonalBestsTable records={dataset?.personalBests ?? []} />
      </section>
    </div>
  );
}
