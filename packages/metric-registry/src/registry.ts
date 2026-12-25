import type { AvailabilityState, MetricDefinition, MetricSource } from './types.js';

export const METRIC_REGISTRY_VERSION = 'v1';

/** Minimum match sample size before labeling group breakdowns as conclusive. */
export const MIN_CONCLUSIVE_SAMPLE_SIZE = 5;

const FINITE_NON_NEG = [
  { kind: 'finite', message: 'Value must be finite.' },
  { kind: 'non_negative', message: 'Value cannot be negative.' },
] as const;

const FINITE_PERCENT = [
  { kind: 'finite', message: 'Value must be finite.' },
  { kind: 'percentage', message: 'Value must be between 0 and 100.' },
] as const;

export const METRIC_DEFINITIONS: readonly MetricDefinition[] = [
  {
    id: 'kills',
    name: 'Kills',
    description: 'Total eliminations recorded in the match.',
    source: 'official_api_field',
    requiredFields: ['kills'],
    formula: 'kills',
    unit: 'count',
    precision: 0,
    validationRules: [...FINITE_NON_NEG, { kind: 'integer', message: 'Must be an integer.' }],
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'AVAILABLE',
  },
  {
    id: 'deaths',
    name: 'Deaths',
    description: 'Total deaths recorded in the match.',
    source: 'official_api_field',
    requiredFields: ['deaths'],
    formula: 'deaths',
    unit: 'count',
    precision: 0,
    validationRules: [...FINITE_NON_NEG, { kind: 'integer', message: 'Must be an integer.' }],
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'AVAILABLE',
  },
  {
    id: 'assists',
    name: 'Assists',
    description: 'Total assists recorded in the match.',
    source: 'official_api_field',
    requiredFields: ['assists'],
    formula: 'assists',
    unit: 'count',
    precision: 0,
    validationRules: [...FINITE_NON_NEG, { kind: 'integer', message: 'Must be an integer.' }],
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'AVAILABLE',
  },
  {
    id: 'match_score',
    name: 'Combat Score',
    description: 'Total match combat score reported in match player stats.',
    source: 'official_api_field',
    requiredFields: ['score'],
    formula: 'score',
    unit: 'pts',
    precision: 0,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'AVAILABLE',
  },
  {
    id: 'kd_ratio',
    name: 'K/D Ratio',
    description: 'Kills divided by deaths; unavailable when deaths is missing or zero.',
    source: 'locally_calculated',
    requiredFields: ['kills', 'deaths'],
    formula: 'kills / deaths',
    unit: 'ratio',
    precision: 2,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'win_rate_pct',
    name: 'Win Rate',
    description: 'Wins divided by completed matches multiplied by 100.',
    source: 'locally_calculated',
    requiredFields: ['won', 'completed'],
    formula: '(wins / completedMatches) * 100',
    unit: '%',
    precision: 1,
    validationRules: FINITE_PERCENT,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'kills_per_match',
    name: 'Kills / Match',
    description: 'Mean kills across matches containing the kills field.',
    source: 'locally_calculated',
    requiredFields: ['kills'],
    formula: 'sum(kills) / matchCount',
    unit: 'kills',
    precision: 1,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'deaths_per_match',
    name: 'Deaths / Match',
    description: 'Mean deaths across matches containing the deaths field.',
    source: 'locally_calculated',
    requiredFields: ['deaths'],
    formula: 'sum(deaths) / matchCount',
    unit: 'deaths',
    precision: 1,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'assists_per_match',
    name: 'Assists / Match',
    description: 'Mean assists across matches containing the assists field.',
    source: 'locally_calculated',
    requiredFields: ['assists'],
    formula: 'sum(assists) / matchCount',
    unit: 'assists',
    precision: 1,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'acs',
    name: 'Average Combat Score',
    description: 'Combat score divided by rounds played.',
    source: 'locally_calculated',
    requiredFields: ['score', 'roundsPlayed'],
    formula: 'score / roundsPlayed',
    unit: 'pts/rd',
    precision: 0,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'damage_per_round',
    name: 'Damage / Round',
    description: 'Total damage dealt divided by rounds played.',
    source: 'locally_calculated',
    requiredFields: ['damageDealt', 'roundsPlayed'],
    formula: 'damageDealt / roundsPlayed',
    unit: 'dmg/rd',
    precision: 1,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'headshot_pct',
    name: 'Headshot %',
    description:
      'Headshots divided by total hits × 100. Reported as UNAVAILABLE unless both fields exist.',
    source: 'locally_calculated',
    requiredFields: ['headshots', 'totalHits'],
    formula: '(headshots / totalHits) * 100',
    unit: '%',
    precision: 1,
    validationRules: FINITE_PERCENT,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'rank_tier',
    name: 'Competitive Rank',
    description: 'Competitive rank tier (shown only when authorized and synced).',
    source: 'official_api_field',
    requiredFields: ['tier'],
    formula: 'tier',
    unit: 'tier',
    precision: 0,
    validationRules: [],
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'NOT_AUTHORIZED',
  },
  {
    id: 'rank_rr',
    name: 'Rank Rating (RR)',
    description: 'Current rank rating inside the competitive tier.',
    source: 'official_api_field',
    requiredFields: ['rr'],
    formula: 'rr',
    unit: 'RR',
    precision: 0,
    validationRules: FINITE_NON_NEG,
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'NOT_AUTHORIZED',
  },
  {
    id: 'agent_breakdown',
    name: 'Agent Breakdown',
    description: 'Per-agent K/D and win rate with sample size and conclusiveness label.',
    source: 'locally_calculated',
    requiredFields: ['agent', 'kills', 'deaths', 'won', 'completed'],
    formula: 'groupBy(agent)',
    unit: 'group',
    precision: 2,
    validationRules: [],
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
  {
    id: 'map_breakdown',
    name: 'Map Breakdown',
    description: 'Per-map K/D and win rate with sample size and conclusiveness label.',
    source: 'locally_calculated',
    requiredFields: ['map', 'kills', 'deaths', 'won', 'completed'],
    formula: 'groupBy(map)',
    unit: 'group',
    precision: 2,
    validationRules: [],
    version: METRIC_REGISTRY_VERSION,
    availabilityState: 'DERIVED',
  },
] as const;

const METRIC_MAP = new Map<string, MetricDefinition>(METRIC_DEFINITIONS.map(def => [def.id, def]));

/** Returns a registered metric definition by ID, or null if unknown. */
export function getMetricDefinition(metricId: string): MetricDefinition | null {
  return METRIC_MAP.get(metricId) ?? null;
}

/** Returns all registered metric definitions in canonical order. */
export function listMetricDefinitions(): readonly MetricDefinition[] {
  return METRIC_DEFINITIONS;
}

/** Filters registered metrics by their declared data source. */
export function listMetricsBySource(source: MetricSource): MetricDefinition[] {
  return METRIC_DEFINITIONS.filter(def => def.source === source);
}

/** Filters registered metrics by their default availability state. */
export function listMetricsByAvailability(state: AvailabilityState): MetricDefinition[] {
  return METRIC_DEFINITIONS.filter(def => def.availabilityState === state);
}

/** Formats a numeric metric value using its registered precision and unit, or "Unavailable". */
export function formatMetricValue(metricId: string, value: number | string | null): string {
  if (value === null || value === undefined) return 'Unavailable';
  if (typeof value === 'string') return value.trim().length > 0 ? value : 'Unavailable';
  if (!Number.isFinite(value)) return 'Unavailable';
  const def = getMetricDefinition(metricId);
  if (!def) return String(value);
  const formatted = value.toFixed(def.precision);
  return def.unit === '%' ? `${formatted}%` : formatted;
}
