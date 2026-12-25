/** Minimum number of sessions required before making any trend claim (Section 11.2). */
export const MIN_TREND_SESSIONS = 3;

/** Optional extracted metrics attached to a session record. */
export interface AnalyticsSessionMetrics {
  /** Fraction (0..1) of flick trials that overshot the target. */
  overshootRatio?: number;
  /** Fraction (0..1) of flick trials that undershot the target. */
  undershootRatio?: number;
  /** Mean time-to-kill in milliseconds. */
  meanTtkMs?: number;
  /** Mean normalized final error in target radii. */
  normalizedFinalError?: number;
  /** Stability radial RMS error in degrees. */
  rmsRadialDeg?: number;
  /** High-frequency crosshair jitter RMS in degrees. */
  jitterRmsDeg?: number;
  /** Low-frequency crosshair drift RMS in degrees. */
  driftRmsDeg?: number;
  /** Composite stability score (0..100). */
  stabilityScore?: number;
  /** Percentage of hold time inside the target (0..100). */
  timeInTargetPct?: number;
  /** Tracking time-on-target percentage (0..100). */
  timeOnTargetPct?: number;
  /** Tracking lag in milliseconds (positive = lagging behind target). */
  lagMs?: number;
  /** Number of lost-target events during tracking. */
  lostTargetEvents?: number;
  /** Mean time to reacquire a lost tracking target in milliseconds. */
  meanReacquisitionMs?: number;
  /** Mean valid reaction time in milliseconds. */
  meanRtMs?: number;
  /** Best valid reaction time in milliseconds. */
  bestRtMs?: number;
  /** Count of anticipation clicks (reaction < threshold). */
  anticipationCount?: number;
  /** Count of false/decoy clicks. */
  falseClicks?: number;
  /** Count of valid reaction trials. */
  validReactionCount?: number;
  /** First-shot hit rate percentage (0..100). */
  firstShotHitRatePct?: number;
  /** Within-session consistency coefficient of variation. */
  consistencyCv?: number;
}

/** Pure session snapshot consumed by analytics, coach, and daily plan modules. */
export interface AnalyticsSessionRecord {
  id: string;
  mode: string;
  kind?: 'training' | 'sens_block' | 'diagnostic';
  /** ISO-8601 UTC timestamp when the session started. */
  startedAt: string;
  durationMs?: number;
  sensUsed?: number;
  /** Hash of mode config (size, speed, duration, sens) for like-for-like PB comparisons. */
  configHash?: string;
  /** Primary numeric session score (higher is better). */
  score: number;
  /** Accuracy percentage in [0, 100], if recorded for this mode. */
  accuracyPct?: number;
  /** Optional detailed metrics extracted from the session summary JSON. */
  metrics?: AnalyticsSessionMetrics;
}

export type AnalyticsMetricKey = 'score' | 'accuracyPct' | keyof AnalyticsSessionMetrics;
export type TrendStatus = 'unavailable' | 'insufficient_data' | 'ready';
export type TrendDirection = 'improving' | 'declining' | 'flat' | 'insufficient_data';

export interface TrendOptions {
  mode?: string;
  minSessions?: number;
  flatThresholdPct?: number;
  flatThresholdAbs?: number;
  lowerIsBetter?: boolean;
  recentLimit?: number;
}

export interface TrendSummary {
  metric: AnalyticsMetricKey;
  mode: string | null;
  status: TrendStatus;
  direction: TrendDirection;
  label: string;
  lowerIsBetter: boolean;
  sampleSize: number;
  minSessions: number;
  firstValue: number | null;
  lastValue: number | null;
  delta: number | null;
  percentChange: number | null;
  slopePerSession: number | null;
  mean: number | null;
  median: number | null;
  sd: number | null;
  cv: number | null;
  min: number | null;
  max: number | null;
}

export interface RollingStatPoint {
  index: number;
  value: number | null;
  sampleSize: number;
  mean: number | null;
  sd: number | null;
  median: number | null;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  timestamp: string;
  mode?: string;
  value: number;
  min: number;
  max: number;
  sampleSize: number;
}

export interface TimeSeriesOptions {
  mode?: string;
  bucket?: 'session' | 'day';
}

export interface TimeSeriesResult {
  metric: AnalyticsMetricKey;
  mode: string | null;
  bucket: 'session' | 'day';
  isAvailable: boolean;
  emptyLabel: string;
  points: TimeSeriesPoint[];
}

export interface PersonalBestItem {
  key: string;
  mode: string;
  configHash: string;
  bestScore: number;
  sessionId: string;
  achievedAt: string;
  attempts: number;
  accuracyPct: number | null;
  sensUsed: number | null;
}

export interface PersonalBestSummary {
  items: PersonalBestItem[];
  skippedWithoutConfigHash: number;
}

export interface ModePerformanceSummary {
  mode: string;
  sessionCount: number;
  meanScore: number | null;
  medianScore: number | null;
  sdScore: number | null;
  bestScore: number | null;
  latestScore: number | null;
  meanAccuracyPct: number | null;
  trend: TrendSummary;
}
