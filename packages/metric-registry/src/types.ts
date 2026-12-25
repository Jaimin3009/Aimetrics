export type MetricSource = 'official_api_field' | 'locally_calculated' | 'unavailable';

export type AvailabilityState =
  'AVAILABLE' | 'DERIVED' | 'PARTIAL' | 'UNAVAILABLE' | 'NOT_AUTHORIZED' | 'NOT_YET_SYNCED';

export interface MetricValidationRule {
  readonly kind: 'min' | 'max' | 'non_negative' | 'integer' | 'finite' | 'percentage';
  readonly value?: number;
  readonly message: string;
}

export interface MetricDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly source: MetricSource;
  readonly requiredFields: readonly string[];
  readonly formula: string;
  readonly unit: string;
  readonly precision: number;
  readonly validationRules: readonly MetricValidationRule[];
  readonly version: string;
  readonly availabilityState: AvailabilityState;
}

export interface MetricValueResult<T = number | string | null> {
  readonly metricId: string;
  readonly value: T;
  readonly source: MetricSource;
  readonly availabilityState: AvailabilityState;
  readonly sampleSize?: number;
  readonly isConclusive?: boolean;
  readonly reason?: string;
}

export interface MatchStatsInput {
  readonly kills?: number | null;
  readonly deaths?: number | null;
  readonly assists?: number | null;
  readonly score?: number | null;
  readonly roundsPlayed?: number | null;
  readonly won?: boolean | null;
  readonly completed?: boolean | null;
  readonly damageDealt?: number | null;
  readonly headshots?: number | null;
  readonly totalHits?: number | null;
  readonly agent?: string | null;
  readonly map?: string | null;
}

export interface GroupBreakdownItem {
  readonly key: string;
  readonly matches: number;
  readonly completedMatches: number;
  readonly wins: number;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly kd: MetricValueResult<number | null>;
  readonly winRatePct: MetricValueResult<number | null>;
  readonly sampleSize: number;
  readonly isConclusive: boolean;
}

export interface AggregatedTrackerSummary {
  readonly matchCount: number;
  readonly completedMatches: number;
  readonly wins: number;
  readonly kd: MetricValueResult<number | null>;
  readonly winRatePct: MetricValueResult<number | null>;
  readonly killsPerMatch: MetricValueResult<number | null>;
  readonly deathsPerMatch: MetricValueResult<number | null>;
  readonly assistsPerMatch: MetricValueResult<number | null>;
  readonly acs: MetricValueResult<number | null>;
  readonly damagePerRound: MetricValueResult<number | null>;
  readonly headshotPct: MetricValueResult<number | null>;
  readonly agentBreakdown: readonly GroupBreakdownItem[];
  readonly mapBreakdown: readonly GroupBreakdownItem[];
}
