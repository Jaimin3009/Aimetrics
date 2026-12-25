import { describe, it, expect } from 'vitest';
import {
  METRIC_DEFINITIONS,
  METRIC_REGISTRY_VERSION,
  MIN_CONCLUSIVE_SAMPLE_SIZE,
  computeAcs,
  computeDamagePerRound,
  computeHeadshotPct,
  computeKdRatio,
  computePerMatchAverage,
  computeWinRatePct,
  formatMetricValue,
  getMetricDefinition,
  isConclusiveSample,
  listMetricDefinitions,
  listMetricsByAvailability,
  listMetricsBySource,
  resolveRankMetric,
  summarizeMatches,
  validateMetricNumber,
} from '../src/index.js';

describe('metric registry definitions', () => {
  it('registers complete definitions with unique IDs', () => {
    const defs = listMetricDefinitions();
    expect(defs.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(defs.map(d => d.id));
    expect(ids.size).toBe(defs.length);
    for (const def of defs) {
      expect(def.version).toBe(METRIC_REGISTRY_VERSION);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.formula.length).toBeGreaterThan(0);
    }
    expect(getMetricDefinition('kd_ratio')?.source).toBe('locally_calculated');
    expect(getMetricDefinition('unknown_metric')).toBeNull();
    expect(listMetricsBySource('official_api_field').length).toBeGreaterThan(0);
    expect(listMetricsByAvailability('NOT_AUTHORIZED').map(d => d.id)).toEqual([
      'rank_tier',
      'rank_rr',
    ]);
    expect(METRIC_DEFINITIONS).toBe(defs);
  });

  it('validates and formats metric values honestly', () => {
    expect(validateMetricNumber('kills', 12).valid).toBe(true);
    expect(validateMetricNumber('kills', -1).valid).toBe(false);
    expect(validateMetricNumber('kills', 1.5).valid).toBe(false);
    expect(validateMetricNumber('headshot_pct', 105).valid).toBe(false);
    expect(validateMetricNumber('missing', 1).valid).toBe(false);

    expect(formatMetricValue('kd_ratio', 1.256)).toBe('1.26');
    expect(formatMetricValue('win_rate_pct', 62.34)).toBe('62.3%');
    expect(formatMetricValue('kd_ratio', null)).toBe('Unavailable');
    expect(formatMetricValue('kd_ratio', Number.NaN)).toBe('Unavailable');
    expect(formatMetricValue('rank_tier', '   ')).toBe('Unavailable');
  });
});

describe('derived metric calculators and division-by-zero guards', () => {
  it('computes K/D and handles deaths = 0 and missing values', () => {
    expect(computeKdRatio(20, 10, 5)).toMatchObject({
      value: 2,
      availabilityState: 'DERIVED',
      isConclusive: true,
    });
    expect(computeKdRatio(10, 0)).toMatchObject({
      value: null,
      availabilityState: 'PARTIAL',
    });
    expect(computeKdRatio(null, 5)).toMatchObject({
      value: null,
      availabilityState: 'UNAVAILABLE',
    });
    expect(computeKdRatio(-1, 5).availabilityState).toBe('UNAVAILABLE');
  });

  it('computes win rate and handles zero completed matches and bounds', () => {
    expect(computeWinRatePct(3, 4)).toMatchObject({
      value: 75,
      availabilityState: 'DERIVED',
      isConclusive: false,
    });
    expect(computeWinRatePct(0, 0)).toMatchObject({
      value: null,
      availabilityState: 'UNAVAILABLE',
      sampleSize: 0,
    });
    expect(computeWinRatePct(5, 4).availabilityState).toBe('UNAVAILABLE');
  });

  it('computes ACS, DPR, and per-match averages safely', () => {
    expect(computePerMatchAverage('kills_per_match', 45, 3).value).toBe(15);
    expect(computePerMatchAverage('kills_per_match', 0, 0).availabilityState).toBe('UNAVAILABLE');
    expect(computeAcs(4800, 24).value).toBe(200);
    expect(computeAcs(4800, 0).availabilityState).toBe('UNAVAILABLE');
    expect(computeDamagePerRound(3200, 20).value).toBe(160);
    expect(computeDamagePerRound(null, 20).availabilityState).toBe('UNAVAILABLE');
  });

  it('gates headshot % strictly on both headshot and totalHits fields', () => {
    expect(computeHeadshotPct(10, 40)).toMatchObject({
      value: 25,
      availabilityState: 'DERIVED',
    });
    expect(computeHeadshotPct(10, null).availabilityState).toBe('UNAVAILABLE');
    expect(computeHeadshotPct(null, 40).availabilityState).toBe('UNAVAILABLE');
    expect(computeHeadshotPct(0, 0).availabilityState).toBe('UNAVAILABLE');
    expect(computeHeadshotPct(12, 10).availabilityState).toBe('UNAVAILABLE');
  });

  it('resolves rank availability states honestly', () => {
    expect(
      resolveRankMetric('rank_tier', 'Gold 2', { authorized: false, synced: false })
        .availabilityState
    ).toBe('NOT_AUTHORIZED');
    expect(
      resolveRankMetric('rank_tier', 'Gold 2', { authorized: true, synced: false })
        .availabilityState
    ).toBe('NOT_YET_SYNCED');
    expect(
      resolveRankMetric('rank_rr', null, { authorized: true, synced: true }).availabilityState
    ).toBe('UNAVAILABLE');
    expect(resolveRankMetric('rank_rr', 54, { authorized: true, synced: true })).toMatchObject({
      value: 54,
      availabilityState: 'AVAILABLE',
    });
  });

  it('summarizes matches with PARTIAL headshot coverage and agent/map sample conclusiveness', () => {
    expect(isConclusiveSample(MIN_CONCLUSIVE_SAMPLE_SIZE)).toBe(true);
    expect(isConclusiveSample(MIN_CONCLUSIVE_SAMPLE_SIZE - 1)).toBe(false);

    const summary = summarizeMatches([
      {
        kills: 18,
        deaths: 12,
        assists: 4,
        score: 4800,
        roundsPlayed: 24,
        damageDealt: 3600,
        won: true,
        completed: true,
        headshots: 8,
        totalHits: 32,
        agent: 'Phoenix',
        map: 'Ascent',
      },
      {
        kills: 14,
        deaths: 14,
        assists: 6,
        score: 3800,
        roundsPlayed: 20,
        damageDealt: 2800,
        won: false,
        completed: true,
        // Intentionally missing headshot/totalHits -> PARTIAL!
        agent: 'Phoenix',
        map: 'Bind',
      },
    ]);

    expect(summary.matchCount).toBe(2);
    expect(summary.kd.value).toBeCloseTo(32 / 26, 6);
    expect(summary.winRatePct.value).toBe(50);
    expect(summary.headshotPct.availabilityState).toBe('PARTIAL');
    expect(summary.headshotPct.value).toBeCloseTo(25, 6);
    expect(summary.agentBreakdown[0]).toMatchObject({
      key: 'Phoenix',
      matches: 2,
      isConclusive: false,
    });
    expect(summary.mapBreakdown.map(m => m.key)).toEqual(['Ascent', 'Bind']);
  });
});
