import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MIN_TREND_SESSIONS,
  generateCoachReport,
  generateDailyPlan,
  getLlmExplanationStubStatus,
} from '@valo-sens-lab/core';
import { Card, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { getDataService } from '../data/appData';
import { useProfileStore } from '../state/useProfileStore';
import {
  loadAnalyticsDataset,
  localDateKey,
  type AnalyticsDataset,
} from '../components/analytics/analyticsAdapter';
import { CoachCardItem } from '../components/coach/CoachCardItem';
import { DailyPlanPanel } from '../components/coach/DailyPlanPanel';
import { TrackerFactsSection } from '../components/coach/TrackerFactsSection';
import {
  emptyDailyPlanState,
  loadDailyPlanState,
  saveDailyPlanState,
  toCompletionHistory,
  updateDailyPlanState,
  type StoredDailyPlanState,
} from '../components/coach/planPersistence';

export function CoachPage() {
  const navigate = useNavigate();
  const activeProfile = useProfileStore(s => s.activeProfile);
  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [weaknesses, setWeaknesses] = useState<readonly string[]>([]);
  const [planState, setPlanState] = useState<StoredDailyPlanState>(emptyDailyPlanState);
  const [selectedBudget, setSelectedBudget] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [planDate] = useState(() => localDateKey());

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
            setWeaknesses([]);
            setPlanState(emptyDailyPlanState());
            setLoading(false);
          }
          return;
        }
        const [loaded, storedPlan] = await Promise.all([
          loadAnalyticsDataset(dataService, profile.id),
          loadDailyPlanState(dataService, profile.id),
        ]);
        if (active) {
          setDataset(loaded);
          setWeaknesses(profile.weaknesses);
          setPlanState(storedPlan);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load coach data.');
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [activeProfile]);

  const completedToday = useMemo(
    () => planState.completionByDate[planDate] ?? [],
    [planState.completionByDate, planDate]
  );
  const completionHistory = useMemo(() => toCompletionHistory(planState), [planState]);

  const coachReport = useMemo(
    () =>
      generateCoachReport({
        sessions: dataset?.sessions ?? [],
        weaknesses,
        sensLabOutcome: dataset?.latestSensitivity?.coachOutcome ?? null,
        minTrendSessions: MIN_TREND_SESSIONS,
      }),
    [dataset, weaknesses]
  );

  const dailyPlan = useMemo(
    () =>
      generateDailyPlan({
        planDate,
        sessions: dataset?.sessions ?? [],
        weaknesses,
        completedBlockIds: completedToday,
        completionHistory,
        ...(selectedBudget !== null ? { timeBudgetMinutes: selectedBudget } : {}),
      }),
    [planDate, dataset, weaknesses, completedToday, completionHistory, selectedBudget]
  );

  const llmStub = useMemo(() => getLlmExplanationStubStatus(), []);

  const handleToggleBlock = useCallback(
    (blockId: string, completed: boolean) => {
      const nextIds = new Set(completedToday);
      if (completed) {
        nextIds.add(blockId);
      } else {
        nextIds.delete(blockId);
      }
      const nextIdList = [...nextIds];
      const allComplete =
        dailyPlan.blocks.length > 0 && dailyPlan.blocks.every(b => nextIds.has(b.id));
      const updated = updateDailyPlanState(planState, planDate, nextIdList, allComplete);
      setPlanState(updated);

      if (dataset) {
        void saveDailyPlanState(getDataService(), dataset.profileId, updated).catch(() => {
          // Non-fatal persistence failure; keep local UI state responsive.
        });
      }
    },
    [completedToday, dailyPlan.blocks, planState, planDate, dataset]
  );

  const handleLaunchMode = useCallback(
    (modeId: string) => {
      navigate(`/training?mode=${encodeURIComponent(modeId)}`, { state: { modeId } });
    },
    [navigate]
  );

  const handleOpenTracker = useCallback(() => {
    navigate('/tracker');
  }, [navigate]);

  if (loading) {
    return <LoadingState message="Loading coach insights..." />;
  }

  if (error) {
    return <ErrorState title="Could not load coach" description={error} />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6" data-testid="coach-page">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">Coach</h1>
          <Badge variant="neutral" size="sm">
            Offline rule-based
          </Badge>
        </div>
        <p className="text-[var(--text-secondary)]">
          Measured facts separated from labeled suggestions. No cloud AI, no invented causes. Trend
          claims require at least {MIN_TREND_SESSIONS} sessions.
        </p>
      </header>

      <section aria-labelledby="daily-plan-heading" className="space-y-3">
        <h2 id="daily-plan-heading" className="text-xl font-semibold text-[var(--text-primary)]">
          Today&apos;s Daily Plan
        </h2>
        <DailyPlanPanel
          plan={dailyPlan}
          selectedBudget={selectedBudget}
          onBudgetChange={setSelectedBudget}
          onToggleBlock={handleToggleBlock}
          onLaunchMode={handleLaunchMode}
        />
      </section>

      <section aria-labelledby="coach-insights-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="coach-insights-heading"
            className="text-xl font-semibold text-[var(--text-primary)]"
          >
            Coach Insights
          </h2>
          <Badge variant={coachReport.hasEnoughDataForTrends ? 'ok' : 'neutral'} size="sm">
            {coachReport.totalSessions} session{coachReport.totalSessions === 1 ? '' : 's'} analyzed
          </Badge>
        </div>

        <div className="space-y-3">
          {coachReport.cards.map(card => (
            <CoachCardItem key={card.id} card={card} onLaunchMode={handleLaunchMode} />
          ))}
        </div>
      </section>

      <TrackerFactsSection
        profileId={dataset?.profileId ?? activeProfile?.id ?? null}
        onOpenTracker={handleOpenTracker}
      />

      <section aria-labelledby="llm-heading" className="space-y-3">
        <h2 id="llm-heading" className="text-xl font-semibold text-[var(--text-primary)]">
          LLM Explanation (Stub)
        </h2>
        <Card variant="outlined" data-testid="llm-stub-card">
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral" size="sm">
                Disabled in Stage 1 — offline only
              </Badge>
              <span className="text-xs text-[var(--text-secondary)]">
                Network permission: {llmStub.networkAllowed ? 'Allowed' : 'None'} · Consent
                required: {llmStub.requiresExplicitConsent ? 'Yes' : 'No'}
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{llmStub.reason}</p>
            <Button variant="ghost" size="sm" disabled>
              Enable LLM Explanations (disabled)
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
