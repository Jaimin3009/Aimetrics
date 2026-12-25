import { cv, mean, median, sd } from './stats.js';
import {
  MIN_TREND_SESSIONS,
  type AnalyticsMetricKey,
  type AnalyticsSessionRecord,
  type ModePerformanceSummary,
  type PersonalBestItem,
  type PersonalBestSummary,
  type RollingStatPoint,
  type TimeSeriesOptions,
  type TimeSeriesPoint,
  type TimeSeriesResult,
  type TrendDirection,
  type TrendOptions,
  type TrendSummary,
} from './analyticsTypes.js';

export * from './analyticsTypes.js';

const LOWER_IS_BETTER_METRICS: ReadonlySet<AnalyticsMetricKey> = new Set([
  'meanTtkMs',
  'normalizedFinalError',
  'rmsRadialDeg',
  'jitterRmsDeg',
  'driftRmsDeg',
  'lagMs',
  'lostTargetEvents',
  'meanReacquisitionMs',
  'meanRtMs',
  'bestRtMs',
  'anticipationCount',
  'falseClicks',
  'consistencyCv',
]);

/** Returns true when smaller numeric values mean better performance. */
export function isLowerBetterMetric(key: AnalyticsMetricKey): boolean {
  return LOWER_IS_BETTER_METRICS.has(key);
}

/** Extracts a finite numeric metric value from a session record, or null if absent/invalid. */
export function extractMetricValue(
  session: AnalyticsSessionRecord,
  key: AnalyticsMetricKey
): number | null {
  const raw =
    key === 'score'
      ? session.score
      : key === 'accuracyPct'
        ? session.accuracyPct
        : session.metrics?.[key];
  return raw !== undefined && Number.isFinite(raw) ? raw : null;
}

/** Extracts a UTC YYYY-MM-DD calendar day key from an ISO timestamp, or null if invalid. */
export function utcDayKey(isoTimestamp: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(isoTimestamp.trim());
  if (match?.[1] && Number.isFinite(Date.parse(`${match[1]}T00:00:00.000Z`))) {
    return match[1];
  }
  const parsed = Date.parse(isoTimestamp);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : null;
}

/** Returns a new array sorted ascending by startedAt timestamp, tie-breaking deterministically on id. */
export function sortSessionsChronologically(
  sessions: readonly AnalyticsSessionRecord[]
): AnalyticsSessionRecord[] {
  return [...sessions].sort((a, b) => {
    const ta = Date.parse(a.startedAt);
    const tb = Date.parse(b.startedAt);
    const aValid = Number.isFinite(ta);
    const bValid = Number.isFinite(tb);
    if (aValid && bValid && ta !== tb) return ta - tb;
    if (aValid !== bValid) return aValid ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Computes trailing rolling mean, sd, and median over finite entries of a numeric sequence. */
export function computeRollingStats(
  values: readonly number[],
  windowSize: number
): RollingStatPoint[] {
  if (!Number.isInteger(windowSize) || windowSize < 1) {
    throw new RangeError('windowSize must be a positive integer');
  }
  const out: RollingStatPoint[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - windowSize + 1);
    const windowValid: number[] = [];
    for (let j = start; j <= i; j++) {
      const v = values[j];
      if (v !== undefined && Number.isFinite(v)) windowValid.push(v);
    }
    const raw = values[i];
    const current = raw !== undefined && Number.isFinite(raw) ? raw : null;
    out.push(
      windowValid.length === 0
        ? { index: i, value: current, sampleSize: 0, mean: null, sd: null, median: null }
        : {
            index: i,
            value: current,
            sampleSize: windowValid.length,
            mean: mean(windowValid),
            sd: windowValid.length >= 2 ? sd(windowValid, true) : null,
            median: median(windowValid),
          }
    );
  }
  return out;
}

function ordinaryLeastSquaresSlope(values: readonly number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = mean(values);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    num += dx * (values[i]! - meanY);
    den += dx * dx;
  }
  return den === 0 ? 0 : num / den;
}

function toFiniteOrNull(val: number): number | null {
  return Number.isFinite(val) ? val : null;
}

/**
 * Summarizes a metric's trend across sessions while strictly enforcing the
 * minimum sample size guard (default 3 sessions).
 */
export function summarizeTrend(
  sessions: readonly AnalyticsSessionRecord[],
  metric: AnalyticsMetricKey,
  options: TrendOptions = {}
): TrendSummary {
  const {
    mode,
    minSessions = MIN_TREND_SESSIONS,
    flatThresholdPct = 2,
    flatThresholdAbs = 1e-6,
    lowerIsBetter = isLowerBetterMetric(metric),
    recentLimit,
  } = options;

  const filtered = sortSessionsChronologically(
    mode !== undefined ? sessions.filter(s => s.mode === mode) : sessions
  );
  const allValues: number[] = [];
  for (const session of filtered) {
    const value = extractMetricValue(session, metric);
    if (value !== null) allValues.push(value);
  }
  const values =
    recentLimit !== undefined && recentLimit > 0 && allValues.length > recentLimit
      ? allValues.slice(allValues.length - recentLimit)
      : allValues;
  const n = values.length;

  if (n === 0) {
    return {
      metric,
      mode: mode ?? null,
      status: 'unavailable',
      direction: 'insufficient_data',
      label: 'Unavailable',
      lowerIsBetter,
      sampleSize: 0,
      minSessions,
      firstValue: null,
      lastValue: null,
      delta: null,
      percentChange: null,
      slopePerSession: null,
      mean: null,
      median: null,
      sd: null,
      cv: null,
      min: null,
      max: null,
    };
  }

  const firstValue = values[0]!;
  const lastValue = values[n - 1]!;
  const avg = mean(values);
  const med = median(values);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const sdVal = n >= 2 ? toFiniteOrNull(sd(values, true)) : null;
  const cvVal = n >= 2 ? toFiniteOrNull(cv(values)) : null;

  if (n < minSessions) {
    return {
      metric,
      mode: mode ?? null,
      status: 'insufficient_data',
      direction: 'insufficient_data',
      label: 'not enough data yet',
      lowerIsBetter,
      sampleSize: n,
      minSessions,
      firstValue,
      lastValue,
      delta: null,
      percentChange: null,
      slopePerSession: null,
      mean: avg,
      median: med,
      sd: sdVal,
      cv: cvVal,
      min: minVal,
      max: maxVal,
    };
  }

  const delta = lastValue - firstValue;
  const percentChange = firstValue !== 0 ? (delta / Math.abs(firstValue)) * 100 : null;
  const slopePerSession = ordinaryLeastSquaresSlope(values);
  const projectedChange = slopePerSession * (n - 1);
  const threshold = Math.max(
    flatThresholdAbs,
    (Math.max(Math.abs(firstValue), Math.abs(avg)) * flatThresholdPct) / 100
  );
  const direction: TrendDirection =
    Math.abs(projectedChange) <= threshold
      ? 'flat'
      : projectedChange > 0 === !lowerIsBetter
        ? 'improving'
        : 'declining';

  return {
    metric,
    mode: mode ?? null,
    status: 'ready',
    direction,
    label: direction,
    lowerIsBetter,
    sampleSize: n,
    minSessions,
    firstValue,
    lastValue,
    delta,
    percentChange,
    slopePerSession,
    mean: avg,
    median: med,
    sd: sdVal,
    cv: cvVal,
    min: minVal,
    max: maxVal,
  };
}

/** Aggregates a metric into session-level or daily time-series points for charts. */
export function aggregateTimeSeries(
  sessions: readonly AnalyticsSessionRecord[],
  metric: AnalyticsMetricKey,
  options: TimeSeriesOptions = {}
): TimeSeriesResult {
  const { mode, bucket = 'session' } = options;
  const sorted = sortSessionsChronologically(
    mode !== undefined ? sessions.filter(s => s.mode === mode) : sessions
  );
  const points: TimeSeriesPoint[] = [];

  if (bucket === 'session') {
    for (const session of sorted) {
      const value = extractMetricValue(session, metric);
      if (value === null) continue;
      points.push({
        key: session.id,
        label: utcDayKey(session.startedAt) ?? session.id,
        timestamp: session.startedAt,
        mode: session.mode,
        value,
        min: value,
        max: value,
        sampleSize: 1,
      });
    }
  } else {
    const byDay = new Map<string, { values: number[]; firstTimestamp: string }>();
    for (const session of sorted) {
      const value = extractMetricValue(session, metric);
      const day = utcDayKey(session.startedAt);
      if (value === null || day === null) continue;
      const entry = byDay.get(day);
      if (entry) entry.values.push(value);
      else byDay.set(day, { values: [value], firstTimestamp: session.startedAt });
    }
    for (const day of [...byDay.keys()].sort()) {
      const entry = byDay.get(day)!;
      points.push({
        key: day,
        label: day,
        timestamp: entry.firstTimestamp,
        value: mean(entry.values),
        min: Math.min(...entry.values),
        max: Math.max(...entry.values),
        sampleSize: entry.values.length,
      });
    }
  }

  return {
    metric,
    mode: mode ?? null,
    bucket,
    isAvailable: points.length > 0,
    emptyLabel: 'Unavailable',
    points,
  };
}

/** Builds a canonical personal-best key so comparisons remain strictly like-for-like. */
export function buildPersonalBestKey(mode: string, configHash: string): string {
  return `${mode}::${configHash}`;
}

/** Summarizes personal bests grouped strictly by mode + configHash (Section 11.4). */
export function summarizePersonalBests(
  sessions: readonly AnalyticsSessionRecord[]
): PersonalBestSummary {
  const groups = new Map<string, PersonalBestItem>();
  let skippedWithoutConfigHash = 0;

  for (const session of sortSessionsChronologically(sessions)) {
    if (!Number.isFinite(session.score)) continue;
    const hash = session.configHash?.trim();
    if (!hash) {
      skippedWithoutConfigHash++;
      continue;
    }
    const key = buildPersonalBestKey(session.mode, hash);
    const accuracyPct =
      session.accuracyPct !== undefined && Number.isFinite(session.accuracyPct)
        ? session.accuracyPct
        : null;
    const sensUsed =
      session.sensUsed !== undefined && Number.isFinite(session.sensUsed) ? session.sensUsed : null;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        key,
        mode: session.mode,
        configHash: hash,
        bestScore: session.score,
        sessionId: session.id,
        achievedAt: session.startedAt,
        attempts: 1,
        accuracyPct,
        sensUsed,
      });
    } else {
      existing.attempts++;
      if (session.score > existing.bestScore) {
        existing.bestScore = session.score;
        existing.sessionId = session.id;
        existing.achievedAt = session.startedAt;
        existing.accuracyPct = accuracyPct;
        existing.sensUsed = sensUsed;
      }
    }
  }

  const items = [...groups.values()].sort((a, b) =>
    a.mode !== b.mode
      ? a.mode < b.mode
        ? -1
        : 1
      : a.configHash < b.configHash
        ? -1
        : a.configHash > b.configHash
          ? 1
          : 0
  );
  return { items, skippedWithoutConfigHash };
}

/** Aggregates session counts, score statistics, accuracy, and guarded trends per mode. */
export function summarizePerformanceByMode(
  sessions: readonly AnalyticsSessionRecord[],
  minSessions = MIN_TREND_SESSIONS
): ModePerformanceSummary[] {
  const byMode = new Map<string, AnalyticsSessionRecord[]>();
  for (const session of sortSessionsChronologically(sessions)) {
    const list = byMode.get(session.mode);
    if (list) list.push(session);
    else byMode.set(session.mode, [session]);
  }
  const summaries: ModePerformanceSummary[] = [];
  for (const [mode, modeSessions] of byMode) {
    const scores = modeSessions.map(s => s.score).filter(v => Number.isFinite(v));
    const accuracies = modeSessions
      .map(s => s.accuracyPct)
      .filter((v): v is number => v !== undefined && Number.isFinite(v));
    summaries.push({
      mode,
      sessionCount: modeSessions.length,
      meanScore: scores.length > 0 ? mean(scores) : null,
      medianScore: scores.length > 0 ? median(scores) : null,
      sdScore: scores.length >= 2 ? toFiniteOrNull(sd(scores, true)) : null,
      bestScore: scores.length > 0 ? Math.max(...scores) : null,
      latestScore: scores.length > 0 ? scores[scores.length - 1]! : null,
      meanAccuracyPct: accuracies.length > 0 ? mean(accuracies) : null,
      trend: summarizeTrend(modeSessions, 'score', { mode, minSessions }),
    });
  }
  return summaries.sort((a, b) => (a.mode < b.mode ? -1 : a.mode > b.mode ? 1 : 0));
}

/** Convenience wrapper returning the daily average score series for dashboard charts. */
export function buildDailyScoreSeries(
  sessions: readonly AnalyticsSessionRecord[]
): TimeSeriesResult {
  return aggregateTimeSeries(sessions, 'score', { bucket: 'day' });
}
