import {
  MIN_TREND_SESSIONS,
  extractMetricValue,
  sortSessionsChronologically,
  summarizeTrend,
  type AnalyticsSessionRecord,
} from './analytics.js';
import {
  buildTrendCard,
  evaluateCloseVsMediumFlick,
  evaluateFatigue,
  evaluateFlickErrors,
  evaluateReaction,
  evaluateSensLabOutcome,
  evaluateStability,
  evaluateTracking,
  fmtCoachValue,
} from './coachRules.js';

export type CoachSeverity = 'info' | 'warning' | 'critical' | 'positive';

export type CoachRuleId =
  | 'insufficient-data'
  | 'stability-trend'
  | 'flick-trend'
  | 'precision-trend'
  | 'close-vs-medium-flick'
  | 'overshoot-bias'
  | 'undershoot-bias'
  | 'tracking-lag'
  | 'tracking-reacquisition'
  | 'stability-jitter'
  | 'stability-drift'
  | 'shaky-crosshair-focus'
  | 'reaction-anticipation'
  | 'reaction-false-clicks'
  | 'fatigue-detected'
  | 'inconsistency'
  | 'plateau'
  | 'sens-lab-outcome';

export interface CoachEvidence {
  sampleSize: number;
  metrics: Record<string, number | string>;
}

/** Output structure required by Section 11.2: measured fact separated from suggestion. */
export interface CoachCard {
  id: CoachRuleId;
  title: string;
  fact: string;
  evidence: CoachEvidence;
  suggestion: string;
  severity: CoachSeverity;
  priority: number;
  recommendedModeId?: string;
}

export interface SensLabOutcomeInput {
  confidence: 'High' | 'Medium' | 'Low';
  winner: number;
  runnerUp: number | null;
  gap: number;
  pooledSe: number;
  rounds: number;
  plateau?: readonly number[];
  warnings?: readonly string[];
  fatigueFlagged?: boolean;
}

export interface CoachInput {
  sessions: readonly AnalyticsSessionRecord[];
  weaknesses?: readonly string[];
  sensLabOutcome?: SensLabOutcomeInput | null;
  recentLimit?: number;
  minTrendSessions?: number;
}

export interface LlmExplanationStubStatus {
  enabled: false;
  requiresExplicitConsent: true;
  networkAllowed: false;
  reason: string;
}

export interface CoachReport {
  cards: CoachCard[];
  hasEnoughDataForTrends: boolean;
  totalSessions: number;
  minTrendSessions: number;
  llmStub: LlmExplanationStubStatus;
}

/** Returns the disabled Stage 1 LLM explanation stub descriptor (no network permission). */
export function getLlmExplanationStubStatus(): LlmExplanationStubStatus {
  return {
    enabled: false,
    requiresExplicitConsent: true,
    networkAllowed: false,
    reason: 'Disabled in Stage 1: offline-only rule-based coach.',
  };
}

function hasShakyCrosshairWeakness(weaknesses: readonly string[] | undefined): boolean {
  return weaknesses ? weaknesses.some(w => w.toLowerCase().includes('shaky crosshair')) : false;
}

/**
 * Rule-based offline coach (Section 11.2).
 * Produces prioritized, deterministic coaching cards separating measured facts
 * from labeled suggestions, with zero trend claims below minTrendSessions (default 3).
 */
export function generateCoachReport(input: CoachInput): CoachReport {
  const {
    sessions,
    weaknesses,
    sensLabOutcome = null,
    recentLimit = 10,
    minTrendSessions = MIN_TREND_SESSIONS,
  } = input;

  const sorted = sortSessionsChronologically(sessions);
  const recent = sorted.length <= recentLimit ? [...sorted] : sorted.slice(-recentLimit);
  const hasEnoughDataForTrends = sorted.length >= minTrendSessions;
  const shakyWeakness = hasShakyCrosshairWeakness(weaknesses);
  const cards: CoachCard[] = [];

  if (!hasEnoughDataForTrends) {
    cards.push({
      id: 'insufficient-data',
      title: 'Not enough data yet',
      fact: `Only ${sorted.length} session(s) recorded; trend claims require at least ${minTrendSessions} sessions (n = ${sorted.length}).`,
      evidence: { sampleSize: sorted.length, metrics: { requiredSessions: minTrendSessions } },
      suggestion: `Suggestion: Complete ${minTrendSessions - sorted.length} more training session(s) to unlock trend comparisons.`,
      severity: 'info',
      priority: 100,
      recommendedModeId: 'gridshot',
    });
  } else {
    const stabilityRms = sorted.filter(s => extractMetricValue(s, 'rmsRadialDeg') !== null);
    const stabilityTrend =
      stabilityRms.length >= minTrendSessions
        ? summarizeTrend(stabilityRms, 'rmsRadialDeg', {
            minSessions: minTrendSessions,
            recentLimit,
          })
        : summarizeTrend(sorted, 'stabilityScore', {
            minSessions: minTrendSessions,
            recentLimit,
          });
    const stabCard = buildTrendCard(
      'stability-trend',
      stabilityTrend.direction === 'improving' ? 'Stability improving' : 'Stability slipping',
      stabilityTrend.metric === 'rmsRadialDeg' ? 'Stability RMS' : 'Stability score',
      stabilityTrend.metric === 'rmsRadialDeg' ? '°' : '',
      stabilityTrend,
      'Suggestion: Keep a short Crosshair Stability block in your daily routine to maintain steadiness.',
      'Suggestion: Add extra Crosshair Stability holds and review jitter versus drift separately.',
      'crosshair-stability'
    );
    if (stabCard) cards.push(stabCard);

    const flickTrend = summarizeTrend(sorted, 'score', {
      mode: 'flick',
      minSessions: minTrendSessions,
      recentLimit,
    });
    const flickCard = buildTrendCard(
      'flick-trend',
      flickTrend.direction === 'improving' ? 'Flick score improving' : 'Flick score declining',
      'Flick score',
      '',
      flickTrend,
      'Suggestion: Maintain your current Flick volume and test harder target sizes when ready.',
      'Suggestion: Review overshoot/undershoot ratios and pair Flick with brief Microshot warm-ups.',
      'flick'
    );
    if (flickCard) cards.push(flickCard);

    const precTrend = summarizeTrend(sorted, 'score', {
      mode: 'precision',
      minSessions: minTrendSessions,
      recentLimit,
    });
    const precCard = buildTrendCard(
      'precision-trend',
      precTrend.direction === 'improving'
        ? 'Precision score improving'
        : 'Precision score declining',
      'Precision score',
      '',
      precTrend,
      'Suggestion: Keep Precision reps focused on first-click accuracy.',
      'Suggestion: Slow down slightly in Precision and prioritize small final error over speed.',
      'precision'
    );
    if (precCard) cards.push(precCard);

    const overallTrend = summarizeTrend(sorted, 'score', {
      minSessions: minTrendSessions,
      recentLimit,
    });
    if (overallTrend.status === 'ready') {
      if (overallTrend.cv !== null && overallTrend.cv >= 0.18) {
        cards.push({
          id: 'inconsistency',
          title: 'High score variability',
          fact: `Session scores varied widely with a coefficient of variation of ${fmtCoachValue(overallTrend.cv * 100, 1)}% (n = ${overallTrend.sampleSize}).`,
          evidence: {
            sampleSize: overallTrend.sampleSize,
            metrics: { cvPct: overallTrend.cv * 100, sd: overallTrend.sd ?? 0 },
          },
          suggestion:
            'Suggestion: Use a consistent warm-up block (Gridshot) before scoring drills to reduce session-to-session swing.',
          severity: 'info',
          priority: 55,
          recommendedModeId: 'gridshot',
        });
      } else if (overallTrend.sampleSize >= 5 && overallTrend.direction === 'flat') {
        cards.push({
          id: 'plateau',
          title: 'Recent score plateau',
          fact: `Scores stayed flat across your last ${overallTrend.sampleSize} sessions (from ${fmtCoachValue(overallTrend.firstValue ?? 0, 1)} to ${fmtCoachValue(overallTrend.lastValue ?? 0, 1)}, n = ${overallTrend.sampleSize}).`,
          evidence: {
            sampleSize: overallTrend.sampleSize,
            metrics: {
              firstValue: overallTrend.firstValue ?? 0,
              lastValue: overallTrend.lastValue ?? 0,
              slopePerSession: overallTrend.slopePerSession ?? 0,
            },
          },
          suggestion:
            'Suggestion: Shift daily-plan minutes toward your weakest module or run a fresh Sensitivity Lab check.',
          severity: 'info',
          priority: 50,
        });
      }
    }

    const fatigueCard = evaluateFatigue(recent);
    if (fatigueCard) cards.push(fatigueCard);
  }

  cards.push(...evaluateFlickErrors(recent));
  const closeVsMed = evaluateCloseVsMediumFlick(recent);
  if (closeVsMed) cards.push(closeVsMed);
  cards.push(...evaluateTracking(recent));
  cards.push(...evaluateStability(recent, shakyWeakness));
  cards.push(...evaluateReaction(recent));
  if (sensLabOutcome) cards.push(evaluateSensLabOutcome(sensLabOutcome));

  cards.sort((a, b) =>
    b.priority !== a.priority ? b.priority - a.priority : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  );

  return {
    cards,
    hasEnoughDataForTrends,
    totalSessions: sorted.length,
    minTrendSessions,
    llmStub: getLlmExplanationStubStatus(),
  };
}
