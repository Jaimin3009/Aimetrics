import { getMetricDefinition, MIN_CONCLUSIVE_SAMPLE_SIZE } from './registry.js';
import type {
  AggregatedTrackerSummary,
  AvailabilityState,
  GroupBreakdownItem,
  MatchStatsInput,
  MetricValueResult,
} from './types.js';

function isFiniteNum(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function unavailableResult(
  metricId: string,
  reason: string,
  state: AvailabilityState = 'UNAVAILABLE',
  sampleSize?: number
): MetricValueResult<number | null> {
  return {
    metricId,
    value: null,
    source: getMetricDefinition(metricId)?.source ?? 'unavailable',
    availabilityState: state,
    reason,
    ...(sampleSize !== undefined ? { sampleSize } : {}),
  };
}

/** Returns true when sample size meets the threshold for conclusive statements. */
export function isConclusiveSample(
  sampleSize: number,
  minSample = MIN_CONCLUSIVE_SAMPLE_SIZE
): boolean {
  return Number.isFinite(sampleSize) && sampleSize >= minSample;
}

/** Validates a numeric metric value against its registered validation rules. */
export function validateMetricNumber(
  metricId: string,
  value: number
): { readonly valid: boolean; readonly errors: readonly string[] } {
  const def = getMetricDefinition(metricId);
  if (!def) return { valid: false, errors: [`Unknown metric: ${metricId}`] };
  const errors: string[] = [];
  for (const rule of def.validationRules) {
    if (rule.kind === 'finite' && !Number.isFinite(value)) errors.push(rule.message);
    else if (rule.kind === 'non_negative' && value < 0) errors.push(rule.message);
    else if (rule.kind === 'integer' && !Number.isInteger(value)) errors.push(rule.message);
    else if (rule.kind === 'percentage' && (value < 0 || value > 100)) errors.push(rule.message);
    else if (rule.kind === 'min' && rule.value !== undefined && value < rule.value) {
      errors.push(rule.message);
    } else if (rule.kind === 'max' && rule.value !== undefined && value > rule.value) {
      errors.push(rule.message);
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Computes K/D = kills / deaths with explicit division-by-zero and missing-field guards. */
export function computeKdRatio(
  kills: number | null | undefined,
  deaths: number | null | undefined,
  sampleSize?: number
): MetricValueResult<number | null> {
  if (!isFiniteNum(kills) || !isFiniteNum(deaths)) {
    return unavailableResult(
      'kd_ratio',
      'Requires both kills and deaths.',
      'UNAVAILABLE',
      sampleSize
    );
  }
  if (kills < 0 || deaths < 0) {
    return unavailableResult(
      'kd_ratio',
      'Kills and deaths must be non-negative.',
      'UNAVAILABLE',
      sampleSize
    );
  }
  if (deaths === 0) {
    return unavailableResult('kd_ratio', 'Division by zero: deaths is 0.', 'PARTIAL', sampleSize);
  }
  return {
    metricId: 'kd_ratio',
    value: kills / deaths,
    source: 'locally_calculated',
    availabilityState: 'DERIVED',
    ...(sampleSize !== undefined
      ? { sampleSize, isConclusive: isConclusiveSample(sampleSize) }
      : {}),
  };
}

/** Computes win rate = (wins / completedMatches) * 100. */
export function computeWinRatePct(
  wins: number | null | undefined,
  completedMatches: number | null | undefined
): MetricValueResult<number | null> {
  if (!isFiniteNum(wins) || !isFiniteNum(completedMatches)) {
    return unavailableResult('win_rate_pct', 'Requires wins and completedMatches.');
  }
  if (completedMatches <= 0) {
    return unavailableResult('win_rate_pct', 'No completed matches recorded.', 'UNAVAILABLE', 0);
  }
  if (wins < 0 || wins > completedMatches) {
    return unavailableResult('win_rate_pct', 'Wins must be between 0 and completed matches.');
  }
  return {
    metricId: 'win_rate_pct',
    value: (wins / completedMatches) * 100,
    source: 'locally_calculated',
    availabilityState: 'DERIVED',
    sampleSize: completedMatches,
    isConclusive: isConclusiveSample(completedMatches),
  };
}

/** Computes a per-match mean metric with zero-match safety. */
export function computePerMatchAverage(
  metricId: 'kills_per_match' | 'deaths_per_match' | 'assists_per_match',
  total: number | null | undefined,
  matchCount: number | null | undefined
): MetricValueResult<number | null> {
  if (!isFiniteNum(total) || !isFiniteNum(matchCount) || matchCount <= 0) {
    return unavailableResult(metricId, 'No matches with required field.', 'UNAVAILABLE', 0);
  }
  return {
    metricId,
    value: total / matchCount,
    source: 'locally_calculated',
    availabilityState: 'DERIVED',
    sampleSize: matchCount,
    isConclusive: isConclusiveSample(matchCount),
  };
}

/** Computes Average Combat Score = score / roundsPlayed. */
export function computeAcs(
  score: number | null | undefined,
  roundsPlayed: number | null | undefined,
  sampleSize?: number
): MetricValueResult<number | null> {
  if (!isFiniteNum(score) || !isFiniteNum(roundsPlayed) || roundsPlayed <= 0) {
    return unavailableResult(
      'acs',
      'Requires score and roundsPlayed > 0.',
      'UNAVAILABLE',
      sampleSize
    );
  }
  return {
    metricId: 'acs',
    value: score / roundsPlayed,
    source: 'locally_calculated',
    availabilityState: 'DERIVED',
    ...(sampleSize !== undefined
      ? { sampleSize, isConclusive: isConclusiveSample(sampleSize) }
      : {}),
  };
}

/** Computes Damage per Round = damageDealt / roundsPlayed. */
export function computeDamagePerRound(
  damageDealt: number | null | undefined,
  roundsPlayed: number | null | undefined,
  sampleSize?: number
): MetricValueResult<number | null> {
  if (!isFiniteNum(damageDealt) || !isFiniteNum(roundsPlayed) || roundsPlayed <= 0) {
    return unavailableResult(
      'damage_per_round',
      'Requires damageDealt and roundsPlayed > 0.',
      'UNAVAILABLE',
      sampleSize
    );
  }
  return {
    metricId: 'damage_per_round',
    value: damageDealt / roundsPlayed,
    source: 'locally_calculated',
    availabilityState: 'DERIVED',
    ...(sampleSize !== undefined
      ? { sampleSize, isConclusive: isConclusiveSample(sampleSize) }
      : {}),
  };
}

/**
 * Computes Headshot % = (headshots / totalHits) * 100.
 * Strictly returns UNAVAILABLE unless both headshots and totalHits exist.
 */
export function computeHeadshotPct(
  headshots: number | null | undefined,
  totalHits: number | null | undefined,
  sampleSize?: number
): MetricValueResult<number | null> {
  if (!isFiniteNum(headshots) || !isFiniteNum(totalHits)) {
    return unavailableResult(
      'headshot_pct',
      'Requires both headshot and total hit fields.',
      'UNAVAILABLE',
      sampleSize
    );
  }
  if (totalHits <= 0 || headshots < 0 || headshots > totalHits) {
    return unavailableResult(
      'headshot_pct',
      'Invalid or zero total hits count.',
      'UNAVAILABLE',
      sampleSize
    );
  }
  return {
    metricId: 'headshot_pct',
    value: (headshots / totalHits) * 100,
    source: 'locally_calculated',
    availabilityState: 'DERIVED',
    ...(sampleSize !== undefined
      ? { sampleSize, isConclusive: isConclusiveSample(sampleSize) }
      : {}),
  };
}

/** Resolves availability state honestly for competitive rank fields. */
export function resolveRankMetric<T extends string | number>(
  metricId: 'rank_tier' | 'rank_rr',
  value: T | null | undefined,
  options: { readonly authorized: boolean; readonly synced: boolean }
): MetricValueResult<T | null> {
  if (!options.authorized) {
    return {
      metricId,
      value: null,
      source: 'official_api_field',
      availabilityState: 'NOT_AUTHORIZED',
      reason: 'Requires approved Riot API access.',
    };
  }
  if (!options.synced) {
    return {
      metricId,
      value: null,
      source: 'official_api_field',
      availabilityState: 'NOT_YET_SYNCED',
      reason: 'No competitive sync completed yet.',
    };
  }
  if (
    value === null ||
    value === undefined ||
    (typeof value === 'number' && !Number.isFinite(value))
  ) {
    return {
      metricId,
      value: null,
      source: 'official_api_field',
      availabilityState: 'UNAVAILABLE',
      reason: 'Rank field not present in data.',
    };
  }
  return {
    metricId,
    value,
    source: 'official_api_field',
    availabilityState: 'AVAILABLE',
  };
}

function buildGroupBreakdown(
  matches: readonly MatchStatsInput[],
  keyOf: (m: MatchStatsInput) => string | null | undefined,
  minSample: number
): GroupBreakdownItem[] {
  const buckets = new Map<
    string,
    {
      matches: number;
      completed: number;
      wins: number;
      kills: number;
      deaths: number;
      assists: number;
    }
  >();
  for (const m of matches) {
    const rawKey = keyOf(m);
    const key = rawKey?.trim();
    if (!key) continue;
    const entry = buckets.get(key) ?? {
      matches: 0,
      completed: 0,
      wins: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
    };
    entry.matches++;
    if (m.completed === true) {
      entry.completed++;
      if (m.won === true) entry.wins++;
    }
    if (isFiniteNum(m.kills)) entry.kills += m.kills;
    if (isFiniteNum(m.deaths)) entry.deaths += m.deaths;
    if (isFiniteNum(m.assists)) entry.assists += m.assists;
    buckets.set(key, entry);
  }
  return [...buckets.entries()]
    .map(([key, b]) => ({
      key,
      matches: b.matches,
      completedMatches: b.completed,
      wins: b.wins,
      kills: b.kills,
      deaths: b.deaths,
      assists: b.assists,
      kd: computeKdRatio(b.kills, b.deaths, b.matches),
      winRatePct: computeWinRatePct(b.wins, b.completed),
      sampleSize: b.matches,
      isConclusive: isConclusiveSample(b.matches, minSample),
    }))
    .sort((a, b) => (b.matches !== a.matches ? b.matches - a.matches : a.key.localeCompare(b.key)));
}

/** Aggregates a set of matches into derived tracker metrics and group breakdowns. */
export function summarizeMatches(
  matches: readonly MatchStatsInput[],
  options: { readonly minConclusiveSample?: number } = {}
): AggregatedTrackerSummary {
  const minSample = options.minConclusiveSample ?? MIN_CONCLUSIVE_SAMPLE_SIZE;
  let completedMatches = 0;
  let wins = 0;
  let killsSum = 0;
  let killsN = 0;
  let deathsSum = 0;
  let deathsN = 0;
  let assistsSum = 0;
  let assistsN = 0;
  let scoreSum = 0;
  let scoreRounds = 0;
  let scoreN = 0;
  let dmgSum = 0;
  let dmgRounds = 0;
  let dmgN = 0;
  let hsSum = 0;
  let hitsSum = 0;
  let hsN = 0;

  for (const m of matches) {
    if (m.completed === true) {
      completedMatches++;
      if (m.won === true) wins++;
    }
    if (isFiniteNum(m.kills)) {
      killsSum += m.kills;
      killsN++;
    }
    if (isFiniteNum(m.deaths)) {
      deathsSum += m.deaths;
      deathsN++;
    }
    if (isFiniteNum(m.assists)) {
      assistsSum += m.assists;
      assistsN++;
    }
    if (isFiniteNum(m.score) && isFiniteNum(m.roundsPlayed) && m.roundsPlayed > 0) {
      scoreSum += m.score;
      scoreRounds += m.roundsPlayed;
      scoreN++;
    }
    if (isFiniteNum(m.damageDealt) && isFiniteNum(m.roundsPlayed) && m.roundsPlayed > 0) {
      dmgSum += m.damageDealt;
      dmgRounds += m.roundsPlayed;
      dmgN++;
    }
    if (isFiniteNum(m.headshots) && isFiniteNum(m.totalHits) && m.totalHits > 0) {
      hsSum += m.headshots;
      hitsSum += m.totalHits;
      hsN++;
    }
  }

  const baseHs = computeHeadshotPct(hsN > 0 ? hsSum : null, hsN > 0 ? hitsSum : null, hsN);
  const headshotPct: MetricValueResult<number | null> =
    hsN > 0 && hsN < matches.length
      ? {
          ...baseHs,
          availabilityState: 'PARTIAL',
          isConclusive: isConclusiveSample(hsN, minSample),
          reason: `Computed from ${hsN}/${matches.length} matches containing both headshot and hit fields.`,
        }
      : {
          ...baseHs,
          ...(hsN > 0 ? { isConclusive: isConclusiveSample(hsN, minSample) } : {}),
        };

  return {
    matchCount: matches.length,
    completedMatches,
    wins,
    kd: computeKdRatio(
      killsN > 0 ? killsSum : null,
      deathsN > 0 ? deathsSum : null,
      Math.min(killsN, deathsN)
    ),
    winRatePct: computeWinRatePct(wins, completedMatches),
    killsPerMatch: computePerMatchAverage('kills_per_match', killsN > 0 ? killsSum : null, killsN),
    deathsPerMatch: computePerMatchAverage(
      'deaths_per_match',
      deathsN > 0 ? deathsSum : null,
      deathsN
    ),
    assistsPerMatch: computePerMatchAverage(
      'assists_per_match',
      assistsN > 0 ? assistsSum : null,
      assistsN
    ),
    acs: computeAcs(scoreN > 0 ? scoreSum : null, scoreRounds > 0 ? scoreRounds : null, scoreN),
    damagePerRound: computeDamagePerRound(
      dmgN > 0 ? dmgSum : null,
      dmgRounds > 0 ? dmgRounds : null,
      dmgN
    ),
    headshotPct,
    agentBreakdown: buildGroupBreakdown(matches, m => m.agent, minSample),
    mapBreakdown: buildGroupBreakdown(matches, m => m.map, minSample),
  };
}
