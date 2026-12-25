import { extractMetricValue, type AnalyticsSessionRecord, type TrendSummary } from './analytics.js';
import type { CoachCard, CoachRuleId, SensLabOutcomeInput } from './coach.js';
import { fatigueCheck } from './protocol.js';
import { mean } from './stats.js';

export function fmtCoachValue(value: number, decimals = 2): string {
  return value.toFixed(decimals);
}

function finiteValues(
  sessions: readonly AnalyticsSessionRecord[],
  key: Parameters<typeof extractMetricValue>[1]
): number[] {
  const out: number[] = [];
  for (const s of sessions) {
    const v = extractMetricValue(s, key);
    if (v !== null) out.push(v);
  }
  return out;
}

export function buildTrendCard(
  id: CoachRuleId,
  title: string,
  metricLabel: string,
  unit: string,
  trend: TrendSummary,
  positiveSuggestion: string,
  decliningSuggestion: string,
  recommendedModeId: string
): CoachCard | null {
  if (trend.status !== 'ready' || trend.firstValue === null || trend.lastValue === null) {
    return null;
  }
  if (trend.direction === 'flat') return null;

  const improving = trend.direction === 'improving';
  const verb = improving ? 'improved' : 'worsened';
  return {
    id,
    title,
    fact: `${metricLabel} ${verb} from ${fmtCoachValue(trend.firstValue)}${unit} to ${fmtCoachValue(trend.lastValue)}${unit} over your last ${trend.sampleSize} sessions (n = ${trend.sampleSize}).`,
    evidence: {
      sampleSize: trend.sampleSize,
      metrics: {
        firstValue: trend.firstValue,
        lastValue: trend.lastValue,
        delta: trend.delta ?? 0,
        slopePerSession: trend.slopePerSession ?? 0,
      },
    },
    suggestion: improving ? positiveSuggestion : decliningSuggestion,
    severity: improving ? 'positive' : 'warning',
    priority: improving ? 45 : 70,
    recommendedModeId,
  };
}

export function evaluateFlickErrors(sessions: readonly AnalyticsSessionRecord[]): CoachCard[] {
  const flickSessions = sessions.filter(
    s => s.mode === 'flick' || s.mode === 'close-range-flick' || s.mode === 'target-switching'
  );
  const over = finiteValues(flickSessions, 'overshootRatio');
  const under = finiteValues(flickSessions, 'undershootRatio');
  const cards: CoachCard[] = [];

  if (over.length > 0) {
    const overMean = mean(over);
    const underMean = under.length > 0 ? mean(under) : 0;
    if (overMean >= 0.45 && overMean - underMean >= 0.15) {
      cards.push({
        id: 'overshoot-bias',
        title: 'Frequent flick overshoots',
        fact: `Primary flick landings overshot the target on ${fmtCoachValue(overMean * 100, 1)}% of trials versus ${fmtCoachValue(underMean * 100, 1)}% undershoots (n = ${over.length}).`,
        evidence: {
          sampleSize: over.length,
          metrics: { overshootPct: overMean * 100, undershootPct: underMean * 100 },
        },
        suggestion:
          'Suggestion: Practice deliberate stops in Microshot or Flick, and consider comparing slightly lower sensitivities in the Sensitivity Lab.',
        severity: 'warning',
        priority: 82,
        recommendedModeId: 'flick',
      });
    }
  }

  if (under.length > 0) {
    const underMean = mean(under);
    const overMean = over.length > 0 ? mean(over) : 0;
    if (underMean >= 0.45 && underMean - overMean >= 0.15) {
      cards.push({
        id: 'undershoot-bias',
        title: 'Frequent flick undershoots',
        fact: `Primary flick landings stopped short on ${fmtCoachValue(underMean * 100, 1)}% of trials versus ${fmtCoachValue(overMean * 100, 1)}% overshoots (n = ${under.length}).`,
        evidence: {
          sampleSize: under.length,
          metrics: { undershootPct: underMean * 100, overshootPct: overMean * 100 },
        },
        suggestion:
          'Suggestion: Run Flick with longer target distances and check whether a slightly higher sensitivity scores better in the Sensitivity Lab.',
        severity: 'warning',
        priority: 80,
        recommendedModeId: 'flick',
      });
    }
  }
  return cards;
}

export function evaluateCloseVsMediumFlick(
  sessions: readonly AnalyticsSessionRecord[]
): CoachCard | null {
  const closeScores = finiteValues(
    sessions.filter(s => s.mode === 'close-range-flick'),
    'score'
  );
  const mediumScores = finiteValues(
    sessions.filter(s => s.mode === 'flick'),
    'score'
  );
  if (closeScores.length === 0 || mediumScores.length === 0) return null;
  const closeMean = mean(closeScores);
  const mediumMean = mean(mediumScores);
  if (mediumMean <= 0 || closeMean >= mediumMean * 0.9) return null;
  return {
    id: 'close-vs-medium-flick',
    title: 'Close-range flick trails medium range',
    fact: `Your close-range flick score is lower than medium range (${fmtCoachValue(closeMean, 1)} vs ${fmtCoachValue(mediumMean, 1)}; n = ${closeScores.length} and ${mediumScores.length}).`,
    evidence: {
      sampleSize: closeScores.length + mediumScores.length,
      metrics: {
        closeRangeMean: closeMean,
        mediumRangeMean: mediumMean,
        closeRangeN: closeScores.length,
        mediumRangeN: mediumScores.length,
      },
    },
    suggestion:
      'Suggestion: Add dedicated Close-range Flick reps and verify 180° turn comfort on your mousepad in the Sensitivity Lab.',
    severity: 'info',
    priority: 62,
    recommendedModeId: 'close-range-flick',
  };
}

export function evaluateTracking(sessions: readonly AnalyticsSessionRecord[]): CoachCard[] {
  const trackingSessions = sessions.filter(s => s.mode === 'tracking');
  const cards: CoachCard[] = [];
  const lags = finiteValues(trackingSessions, 'lagMs');
  if (lags.length > 0 && mean(lags) >= 140) {
    const avgLag = mean(lags);
    cards.push({
      id: 'tracking-lag',
      title: 'High tracking lag',
      fact: `Mean tracking lag measured ${fmtCoachValue(avgLag, 0)} ms behind target direction changes (n = ${lags.length}).`,
      evidence: { sampleSize: lags.length, metrics: { meanLagMs: avgLag } },
      suggestion:
        'Suggestion: Focus on smooth continuous Tracking sessions at slow-to-medium speed before progressing to faster strafes.',
      severity: 'warning',
      priority: 76,
      recommendedModeId: 'tracking',
    });
  }
  const reacq = finiteValues(trackingSessions, 'meanReacquisitionMs');
  const lost = finiteValues(trackingSessions, 'lostTargetEvents');
  if (reacq.length > 0) {
    const avgReacq = mean(reacq);
    const avgLost = lost.length > 0 ? mean(lost) : 0;
    if (avgReacq >= 350 || avgLost >= 5) {
      cards.push({
        id: 'tracking-reacquisition',
        title: 'Slow tracking reacquisition',
        fact: `Mean target reacquisition took ${fmtCoachValue(avgReacq, 0)} ms with ${fmtCoachValue(avgLost, 1)} lost-target events per session (n = ${reacq.length}).`,
        evidence: {
          sampleSize: reacq.length,
          metrics: { meanReacquisitionMs: avgReacq, meanLostTargetEvents: avgLost },
        },
        suggestion:
          'Suggestion: Pair Tracking with Target Switching drills to practice regaining contact smoothly after losing the target.',
        severity: 'warning',
        priority: 72,
        recommendedModeId: 'tracking',
      });
    }
  }
  return cards;
}

export function evaluateStability(
  sessions: readonly AnalyticsSessionRecord[],
  shakyWeakness: boolean
): CoachCard[] {
  const stabilitySessions = sessions.filter(s => s.mode === 'crosshair-stability');
  const jitters = finiteValues(stabilitySessions, 'jitterRmsDeg');
  const drifts = finiteValues(stabilitySessions, 'driftRmsDeg');
  const cards: CoachCard[] = [];
  const hasJitter = jitters.length > 0;
  const hasDrift = drifts.length > 0;

  if (hasJitter || hasDrift) {
    const avgJitter = hasJitter ? mean(jitters) : 0;
    const avgDrift = hasDrift ? mean(drifts) : 0;
    const sampleSize = Math.max(jitters.length, drifts.length);
    if (hasJitter && (avgJitter >= 0.08 || (hasDrift && avgJitter > avgDrift * 1.3))) {
      cards.push({
        id: 'stability-jitter',
        title: 'Elevated high-frequency jitter',
        fact: `Stability holds showed jitter RMS of ${fmtCoachValue(avgJitter, 3)}° compared with drift RMS of ${fmtCoachValue(avgDrift, 3)}° (n = ${sampleSize}).`,
        evidence: { sampleSize, metrics: { jitterRmsDeg: avgJitter, driftRmsDeg: avgDrift } },
        suggestion:
          'Suggestion: Train Crosshair Stability focusing on relaxed grip tension, and inspect the angular step per count for your sensitivity candidates.',
        severity: 'warning',
        priority: 85,
        recommendedModeId: 'crosshair-stability',
      });
    }
    if (hasDrift && (avgDrift >= 0.15 || (hasJitter && avgDrift > avgJitter * 1.3))) {
      cards.push({
        id: 'stability-drift',
        title: 'Elevated slow crosshair drift',
        fact: `Stability holds showed drift RMS of ${fmtCoachValue(avgDrift, 3)}° compared with jitter RMS of ${fmtCoachValue(avgJitter, 3)}° (n = ${sampleSize}).`,
        evidence: { sampleSize, metrics: { driftRmsDeg: avgDrift, jitterRmsDeg: avgJitter } },
        suggestion:
          'Suggestion: Use longer Crosshair Stability holds (10–15 s) and review the trajectory plot to spot slow off-center creep.',
        severity: 'warning',
        priority: 79,
        recommendedModeId: 'crosshair-stability',
      });
    }
  } else if (shakyWeakness) {
    cards.push({
      id: 'shaky-crosshair-focus',
      title: 'Shaky crosshair focus enabled',
      fact: 'Your profile lists "Shaky crosshair" as a main problem, and no stability hold measurements exist yet (n = 0).',
      evidence: { sampleSize: 0, metrics: { shakyCrosshairDeclared: 1 } },
      suggestion:
        'Suggestion: Run a Crosshair Stability session to measure high-frequency jitter separately from slow drift.',
      severity: 'info',
      priority: 65,
      recommendedModeId: 'crosshair-stability',
    });
  }
  return cards;
}

export function evaluateReaction(sessions: readonly AnalyticsSessionRecord[]): CoachCard[] {
  const reflexSessions = sessions.filter(s => s.mode === 'reflex');
  const cards: CoachCard[] = [];
  const anticipations = finiteValues(reflexSessions, 'anticipationCount');
  if (anticipations.length > 0) {
    const avgAnt = mean(anticipations);
    const totalAnt = anticipations.reduce((a, b) => a + b, 0);
    if (avgAnt >= 2 || totalAnt >= 5) {
      cards.push({
        id: 'reaction-anticipation',
        title: 'High anticipation click rate',
        fact: `Reflex sessions recorded ${totalAnt} anticipation clicks (<100 ms), averaging ${fmtCoachValue(avgAnt, 1)} per session (n = ${anticipations.length}).`,
        evidence: {
          sampleSize: anticipations.length,
          metrics: { totalAnticipations: totalAnt, meanAnticipations: avgAnt },
        },
        suggestion:
          'Suggestion: Wait strictly for visual target onset in Reflex before clicking so reaction averages reflect true stimulus response.',
        severity: 'warning',
        priority: 74,
        recommendedModeId: 'reflex',
      });
    }
  }
  const falseClicks = finiteValues(reflexSessions, 'falseClicks');
  if (falseClicks.length > 0 && mean(falseClicks) >= 2) {
    const avgFalse = mean(falseClicks);
    cards.push({
      id: 'reaction-false-clicks',
      title: 'Elevated decoy false clicks',
      fact: `Reflex sessions averaged ${fmtCoachValue(avgFalse, 1)} false clicks on decoys per session (n = ${falseClicks.length}).`,
      evidence: { sampleSize: falseClicks.length, metrics: { meanFalseClicks: avgFalse } },
      suggestion:
        'Suggestion: Slow your confirmation step slightly in Reflex and prioritize zero decoy clicks over raw speed.',
      severity: 'info',
      priority: 60,
      recommendedModeId: 'reflex',
    });
  }
  return cards;
}

export function evaluateFatigue(sessions: readonly AnalyticsSessionRecord[]): CoachCard | null {
  const scored = sessions.filter(s => Number.isFinite(s.score));
  if (scored.length < 4) return null;
  const fc = fatigueCheck(
    scored.map((_, i) => i),
    scored.map(s => s.score)
  );
  if (!fc.flagged || fc.rho >= -0.7) return null;
  return {
    id: 'fatigue-detected',
    title: 'Possible fatigue trend',
    fact: `Scores declined steadily across your last ${scored.length} sessions (Spearman rho = ${fmtCoachValue(fc.rho, 2)}, n = ${scored.length}).`,
    evidence: { sampleSize: scored.length, metrics: { spearmanRho: fc.rho } },
    suggestion:
      'Suggestion: Consider a short rest or a lighter warm-up block before running high-intensity tests or Sensitivity Lab rounds.',
    severity: 'warning',
    priority: 88,
  };
}

export function evaluateSensLabOutcome(outcome: SensLabOutcomeInput): CoachCard {
  const plateauText =
    outcome.plateau && outcome.plateau.length > 1
      ? ` Plateau: ${outcome.plateau.map(p => fmtCoachValue(p, 2)).join(', ')}.`
      : '';
  const baseEvidence = {
    sampleSize: outcome.rounds,
    metrics: {
      confidence: outcome.confidence,
      winner: outcome.winner,
      gap: outcome.gap,
      pooledSe: outcome.pooledSe,
    },
  };
  const runnerText = outcome.runnerUp !== null ? fmtCoachValue(outcome.runnerUp, 2) : 'the field';
  if (outcome.confidence === 'High') {
    return {
      id: 'sens-lab-outcome',
      title: 'Sensitivity Lab: High confidence result',
      fact: `Winner ${fmtCoachValue(outcome.winner, 2)} led ${runnerText} by ${fmtCoachValue(outcome.gap, 2)} (pooled SE ${fmtCoachValue(outcome.pooledSe, 2)}, ${outcome.rounds} rounds).${plateauText}`,
      evidence: baseEvidence,
      suggestion:
        'Suggestion: Validate the winner against the runner-up across alternating Deathmatch sessions before locking it in.',
      severity: 'positive',
      priority: 90,
    };
  }
  if (outcome.confidence === 'Medium') {
    return {
      id: 'sens-lab-outcome',
      title: 'Sensitivity Lab: Medium confidence result',
      fact: `Winner ${fmtCoachValue(outcome.winner, 2)} led ${runnerText} by ${fmtCoachValue(outcome.gap, 2)} (pooled SE ${fmtCoachValue(outcome.pooledSe, 2)}, ${outcome.rounds} rounds).${plateauText}`,
      evidence: baseEvidence,
      suggestion:
        'Suggestion: Run additional rounds or test the top two candidates in alternating Deathmatch sessions to confirm the gap.',
      severity: 'info',
      priority: 75,
    };
  }
  return {
    id: 'sens-lab-outcome',
    title: 'Sensitivity Lab: Low confidence result',
    fact: `No clear winner yet across ${outcome.rounds} rounds (gap ${fmtCoachValue(outcome.gap, 2)} vs pooled SE ${fmtCoachValue(outcome.pooledSe, 2)}).${plateauText}`,
    evidence: baseEvidence,
    suggestion:
      'Suggestion: Re-run with more rounds or narrow candidates around the plateau; avoid changing sensitivity from noisy results alone.',
    severity: 'warning',
    priority: 78,
  };
}
