import { summarizeMatches } from './calculators.js';
import { MIN_CONCLUSIVE_SAMPLE_SIZE } from './registry.js';
import type { MatchStatsInput } from './types.js';

export type TrackerCoachFactId =
  | 'tracker-no-matches'
  | 'tracker-recent-form'
  | 'tracker-agent-sample'
  | 'tracker-map-sample'
  | 'tracker-headshot-availability';

export interface TrackerCoachFact {
  readonly id: TrackerCoachFactId;
  readonly title: string;
  readonly fact: string;
  readonly evidence: {
    readonly sampleSize: number;
    readonly isConclusive: boolean;
    readonly isMock: boolean;
    readonly metrics: Readonly<Record<string, number | string>>;
  };
  readonly suggestion: string;
  readonly severity: 'info' | 'warning' | 'positive';
}

export interface TrackerCoachFactsInput {
  readonly matches: readonly MatchStatsInput[];
  readonly isMock: boolean;
  readonly minConclusiveSample?: number;
  readonly recentWindow?: number;
}

/**
 * Generates tracker-based coaching facts (Section 19.2) using the same strict
 * fact/suggestion separation as Stage 1. Never invents causes, explicitly tags
 * fictional mock data, and labels small samples as not conclusive.
 */
export function buildTrackerCoachFacts(input: TrackerCoachFactsInput): TrackerCoachFact[] {
  const {
    matches,
    isMock,
    minConclusiveSample = MIN_CONCLUSIVE_SAMPLE_SIZE,
    recentWindow = 5,
  } = input;
  const sourcePrefix = isMock ? '[FICTIONAL SAMPLE DATA] ' : '';
  const facts: TrackerCoachFact[] = [];

  if (matches.length === 0) {
    return [
      {
        id: 'tracker-no-matches',
        title: 'No tracker matches synced',
        fact: `${sourcePrefix}No match records are available yet (n = 0).`,
        evidence: { sampleSize: 0, isConclusive: false, isMock, metrics: {} },
        suggestion:
          'Suggestion: Trigger a manual sync to inspect recent form, agent, and map sample sizes.',
        severity: 'info',
      },
    ];
  }

  const recent = matches.slice(0, recentWindow);
  const recentSummary = summarizeMatches(recent, { minConclusiveSample });
  const recentConclusive = recentSummary.completedMatches >= minConclusiveSample;
  const kdText =
    recentSummary.kd.value !== null ? recentSummary.kd.value.toFixed(2) : 'Unavailable';
  const wrText =
    recentSummary.winRatePct.value !== null
      ? `${recentSummary.winRatePct.value.toFixed(1)}%`
      : 'Unavailable';

  facts.push({
    id: 'tracker-recent-form',
    title: recentConclusive ? 'Recent match form' : 'Recent match form (not conclusive)',
    fact: `${sourcePrefix}Across ${recentSummary.matchCount} recent match(es) (${recentSummary.wins}W in ${recentSummary.completedMatches} completed), K/D is ${kdText} and win rate is ${wrText}${recentConclusive ? '' : ' — sample too small to be conclusive'}.`,
    evidence: {
      sampleSize: recentSummary.completedMatches,
      isConclusive: recentConclusive,
      isMock,
      metrics: {
        matches: recentSummary.matchCount,
        wins: recentSummary.wins,
        kd: kdText,
        winRatePct: wrText,
      },
    },
    suggestion: recentConclusive
      ? 'Suggestion: Review per-map and per-agent breakdowns before drawing conclusions about specific strengths.'
      : `Suggestion: Collect at least ${minConclusiveSample} completed matches before treating recent form as conclusive.`,
    severity: 'info',
  });

  const fullSummary = summarizeMatches(matches, { minConclusiveSample });
  const topAgent = fullSummary.agentBreakdown[0];
  if (topAgent) {
    const aKd = topAgent.kd.value !== null ? topAgent.kd.value.toFixed(2) : 'Unavailable';
    const aWr =
      topAgent.winRatePct.value !== null
        ? `${topAgent.winRatePct.value.toFixed(1)}%`
        : 'Unavailable';
    facts.push({
      id: 'tracker-agent-sample',
      title: topAgent.isConclusive
        ? `Most played agent: ${topAgent.key}`
        : `Most played agent: ${topAgent.key} (not conclusive)`,
      fact: `${sourcePrefix}${topAgent.key} has n = ${topAgent.sampleSize} match(es) (K/D ${aKd}, win rate ${aWr})${topAgent.isConclusive ? '' : ' — not conclusive yet'}.`,
      evidence: {
        sampleSize: topAgent.sampleSize,
        isConclusive: topAgent.isConclusive,
        isMock,
        metrics: { agent: topAgent.key, matches: topAgent.matches, kd: aKd, winRatePct: aWr },
      },
      suggestion: topAgent.isConclusive
        ? 'Suggestion: Compare this agent sample size alongside your local aim-training metrics.'
        : `Suggestion: Gather at least ${minConclusiveSample} matches on ${topAgent.key} before drawing performance conclusions.`,
      severity: 'info',
    });
  }

  const topMap = fullSummary.mapBreakdown[0];
  if (topMap) {
    const mKd = topMap.kd.value !== null ? topMap.kd.value.toFixed(2) : 'Unavailable';
    const mWr =
      topMap.winRatePct.value !== null ? `${topMap.winRatePct.value.toFixed(1)}%` : 'Unavailable';
    facts.push({
      id: 'tracker-map-sample',
      title: topMap.isConclusive
        ? `Most played map: ${topMap.key}`
        : `Most played map: ${topMap.key} (not conclusive)`,
      fact: `${sourcePrefix}${topMap.key} has n = ${topMap.sampleSize} match(es) (K/D ${mKd}, win rate ${mWr})${topMap.isConclusive ? '' : ' — not conclusive yet'}.`,
      evidence: {
        sampleSize: topMap.sampleSize,
        isConclusive: topMap.isConclusive,
        isMock,
        metrics: { map: topMap.key, matches: topMap.matches, kd: mKd, winRatePct: mWr },
      },
      suggestion: topMap.isConclusive
        ? 'Suggestion: Track map-level trends using the same sample size standard across maps.'
        : `Suggestion: Gather at least ${minConclusiveSample} matches on ${topMap.key} before drawing conclusions.`,
      severity: 'info',
    });
  }

  if (fullSummary.headshotPct.availabilityState !== 'DERIVED') {
    facts.push({
      id: 'tracker-headshot-availability',
      title: `Headshot % is ${fullSummary.headshotPct.availabilityState}`,
      fact: `${sourcePrefix}Headshot % cannot be fully derived across all matches (${fullSummary.headshotPct.reason ?? 'missing headshot or total hit fields'}).`,
      evidence: {
        sampleSize: fullSummary.headshotPct.sampleSize ?? 0,
        isConclusive: Boolean(fullSummary.headshotPct.isConclusive),
        isMock,
        metrics: { availabilityState: fullSummary.headshotPct.availabilityState },
      },
      suggestion:
        'Suggestion: Rely on Headshot training mode for precision tracking until every match provides both headshot and total hit fields.',
      severity: 'warning',
    });
  }

  return facts;
}
