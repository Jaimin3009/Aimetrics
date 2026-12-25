import * as v from 'valibot';
import type {
  AnalyticsSessionMetrics,
  AnalyticsSessionRecord,
  SensLabOutcomeInput,
} from '@valo-sens-lab/core';
import type { DataService, SavedSensRun } from '../../data/appData';
import {
  PersonalBestRecordSchema,
  SessionRecordSchema,
  SessionResultSchema,
  TrialRecordSchema,
  type ExportBundleV1,
  type PersonalBestRecord,
  type SessionRecord,
  type SessionResult,
  type TrialRecord,
} from '../../data/schemas';

export interface SensitivityChartPoint {
  readonly sens: number;
  readonly composite: number;
  readonly se: number;
  readonly stability: number;
  readonly flick: number;
  readonly micro: number;
  readonly tracking: number;
  readonly isWinner: boolean;
  readonly inPlateau: boolean;
}

export interface LatestSensitivitySnapshot {
  readonly runId: number;
  readonly completedAt: string | null;
  readonly confidence: 'High' | 'Medium' | 'Low';
  readonly winner: number;
  readonly runnerUp: number | null;
  readonly plateau: readonly number[];
  readonly algorithmVersion: string;
  readonly points: readonly SensitivityChartPoint[];
  readonly coachOutcome: SensLabOutcomeInput;
}

export interface StabilityPoint {
  readonly tMs: number;
  readonly xDeg: number;
  readonly yDeg: number;
}

export interface StabilityTrajectorySnapshot {
  readonly sessionId: number;
  readonly targetRadiusDeg: number;
  readonly points: readonly StabilityPoint[];
}

export interface AnalyticsDataset {
  readonly profileId: number;
  readonly sessions: readonly AnalyticsSessionRecord[];
  readonly sessionRecordsById: ReadonlyMap<number, SessionRecord>;
  readonly personalBests: readonly PersonalBestRecord[];
  readonly latestSensitivity: LatestSensitivitySnapshot | null;
  readonly latestStabilityTrajectory: StabilityTrajectorySnapshot | null;
  readonly warnings: readonly string[];
}

const LS_SESSIONS_KEY = 'valo-sens-lab-sessions';
const LS_SESSION_RESULTS_KEY = 'valo-sens-lab-session-results';
const LS_TRIALS_KEY = 'valo-sens-lab-trials';
const LS_PERSONAL_BESTS_KEY = 'valo-sens-lab-personal-bests';

function readValidatedArray<T>(
  key: string,
  itemSchema: v.BaseSchema<unknown, T, v.BaseIssue<unknown>>
): T[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: T[] = [];
    for (const item of parsed) {
      const checked = v.safeParse(itemSchema, item);
      if (checked.success) out.push(checked.output);
    }
    return out;
  } catch {
    return [];
  }
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * Resolves sessions, results, trials, and personal bests from `exportAll()`,
 * falling back to the validated browser `localStorage` keys when running in
 * non-Tauri mode (where `localStorageDataService.exportAll()` returns empty
 * arrays for those four tables).
 */
function resolveBundleTables(bundle: ExportBundleV1): {
  sessions: readonly SessionRecord[];
  sessionResults: readonly SessionResult[];
  trials: readonly TrialRecord[];
  personalBests: readonly PersonalBestRecord[];
} {
  if (isTauriRuntime()) {
    return {
      sessions: bundle.sessions,
      sessionResults: bundle.session_results,
      trials: bundle.trials,
      personalBests: bundle.personal_bests,
    };
  }
  return {
    sessions:
      bundle.sessions.length > 0
        ? bundle.sessions
        : readValidatedArray(
            LS_SESSIONS_KEY,
            SessionRecordSchema as unknown as v.BaseSchema<
              unknown,
              SessionRecord,
              v.BaseIssue<unknown>
            >
          ),
    sessionResults:
      bundle.session_results.length > 0
        ? bundle.session_results
        : readValidatedArray(
            LS_SESSION_RESULTS_KEY,
            SessionResultSchema as unknown as v.BaseSchema<
              unknown,
              SessionResult,
              v.BaseIssue<unknown>
            >
          ),
    trials:
      bundle.trials.length > 0
        ? bundle.trials
        : readValidatedArray(
            LS_TRIALS_KEY,
            TrialRecordSchema as unknown as v.BaseSchema<unknown, TrialRecord, v.BaseIssue<unknown>>
          ),
    personalBests:
      bundle.personal_bests.length > 0
        ? bundle.personal_bests
        : readValidatedArray(
            LS_PERSONAL_BESTS_KEY,
            PersonalBestRecordSchema as unknown as v.BaseSchema<
              unknown,
              PersonalBestRecord,
              v.BaseIssue<unknown>
            >
          ),
  };
}

/** Returns local calendar date formatted as YYYY-MM-DD. */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function setIfFinite<K extends keyof AnalyticsSessionMetrics>(
  target: AnalyticsSessionMetrics,
  key: K,
  value: unknown
): void {
  const num = finiteNumber(value);
  if (num !== undefined) {
    target[key] = num;
  }
}

function extractSummaryMetrics(summary: unknown): AnalyticsSessionMetrics | undefined {
  const obj = asRecord(summary);
  if (!obj) return undefined;
  const metrics: AnalyticsSessionMetrics = {};
  const keys: readonly (keyof AnalyticsSessionMetrics)[] = [
    'overshootRatio',
    'undershootRatio',
    'meanTtkMs',
    'normalizedFinalError',
    'rmsRadialDeg',
    'jitterRmsDeg',
    'driftRmsDeg',
    'stabilityScore',
    'timeInTargetPct',
    'timeOnTargetPct',
    'lagMs',
    'lostTargetEvents',
    'meanReacquisitionMs',
    'meanRtMs',
    'bestRtMs',
    'anticipationCount',
    'falseClicks',
    'validReactionCount',
    'firstShotHitRatePct',
    'consistencyCv',
  ];
  for (const key of keys) {
    setIfFinite(metrics, key, obj[key]);
  }
  return Object.keys(metrics).length > 0 ? metrics : undefined;
}

function parseConfigHashFromSession(session: SessionRecord): string | undefined {
  const params = asRecord(session.params);
  const hash = params?.['configHash'];
  if (typeof hash === 'string' && hash.trim().length > 0) return hash.trim();
  return undefined;
}

function mapSessions(
  sessionRows: readonly SessionRecord[],
  sessionResults: readonly SessionResult[],
  pbRows: readonly PersonalBestRecord[],
  profileId: number
): {
  sessions: AnalyticsSessionRecord[];
  sessionRecordsById: Map<number, SessionRecord>;
} {
  const resultsBySession = new Map<number, SessionResult>();
  for (const res of sessionResults) resultsBySession.set(res.session_id, res);

  const pbHashBySession = new Map<number, string>();
  for (const pb of pbRows) {
    if (pb.profile_id === profileId && pb.session_id !== null) {
      pbHashBySession.set(pb.session_id, pb.config_hash);
    }
  }

  const sessions: AnalyticsSessionRecord[] = [];
  const sessionRecordsById = new Map<number, SessionRecord>();
  for (const row of sessionRows) {
    if (row.profile_id !== profileId) continue;
    sessionRecordsById.set(row.id, row);
    const result = resultsBySession.get(row.id);
    if (!result || !Number.isFinite(result.score)) continue;
    const accuracyPct = finiteNumber(result.accuracy);
    const configHash = parseConfigHashFromSession(row) ?? pbHashBySession.get(row.id);
    const metrics = extractSummaryMetrics(result.summary);
    sessions.push({
      id: String(row.id),
      mode: row.mode,
      kind: row.kind,
      startedAt: row.started_at,
      durationMs: row.duration_ms,
      sensUsed: row.sens_used,
      score: result.score,
      ...(configHash !== undefined ? { configHash } : {}),
      ...(accuracyPct !== undefined ? { accuracyPct } : {}),
      ...(metrics !== undefined ? { metrics } : {}),
    });
  }
  return { sessions, sessionRecordsById };
}

function normalizeConfidence(raw: string): 'High' | 'Medium' | 'Low' {
  return raw === 'High' || raw === 'Medium' || raw === 'Low' ? raw : 'Low';
}

function meanOf(nums: readonly number[]): number {
  let sum = 0;
  for (const n of nums) sum += n;
  return nums.length > 0 ? sum / nums.length : 0;
}

function extractLatestSensitivity(runs: readonly SavedSensRun[]): LatestSensitivitySnapshot | null {
  const withAnalysis = runs.filter(r => r.analysis !== null);
  if (withAnalysis.length === 0) return null;
  const sorted = [...withAnalysis].sort((a, b) => {
    const ta = Date.parse(a.run.completed_at ?? a.run.created_at);
    const tb = Date.parse(b.run.completed_at ?? b.run.created_at);
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return tb - ta;
    return b.run.id - a.run.id;
  });
  const latest = sorted[0]!;
  const analysisRow = latest.analysis!;
  const compositeObj = asRecord(analysisRow.composite);
  const innerAnalysis = asRecord(compositeObj?.['analysis']) ?? compositeObj;
  const perCandidateRaw = Array.isArray(innerAnalysis?.['perCandidate'])
    ? (innerAnalysis['perCandidate'] as unknown[])
    : [];
  const roundScoresRaw = Array.isArray(compositeObj?.['roundScores'])
    ? (compositeObj['roundScores'] as unknown[])
    : [];

  const winner = finiteNumber(innerAnalysis?.['winner']) ?? latest.run.candidates[0] ?? 0;
  const runnerUp =
    innerAnalysis?.['runnerUp'] === null
      ? null
      : (finiteNumber(innerAnalysis?.['runnerUp']) ?? null);
  const plateau = Array.isArray(innerAnalysis?.['plateau'])
    ? (innerAnalysis['plateau'] as unknown[])
        .map(finiteNumber)
        .filter((n): n is number => n !== undefined)
    : [];

  const points: SensitivityChartPoint[] = [];
  for (const item of perCandidateRaw) {
    const row = asRecord(item);
    if (!row) continue;
    const sens = finiteNumber(row['sens']);
    const composite = finiteNumber(row['mean']);
    if (sens === undefined || composite === undefined) continue;
    const se = finiteNumber(row['se']) ?? 0;
    const matching = roundScoresRaw
      .map(asRecord)
      .filter(
        (rs): rs is Record<string, unknown> =>
          rs !== null && finiteNumber(rs['candidateSens']) === sens
      );
    const pickMean = (key: string): number => {
      const vals = matching
        .map(rs => finiteNumber(rs[key]))
        .filter((v): v is number => v !== undefined);
      return vals.length > 0 ? meanOf(vals) : composite;
    };
    points.push({
      sens,
      composite,
      se,
      stability: pickMean('stability'),
      flick: pickMean('flick'),
      micro: pickMean('micro'),
      tracking: pickMean('tracking'),
      isWinner: sens === winner,
      inPlateau: plateau.includes(sens),
    });
  }
  points.sort((a, b) => a.sens - b.sens);

  const gap = finiteNumber(innerAnalysis?.['gap']) ?? 0;
  const pooledSe = finiteNumber(innerAnalysis?.['pooledSe']) ?? 0;
  const confidence = normalizeConfidence(analysisRow.confidence);
  const warnings = Array.isArray(analysisRow.warnings)
    ? analysisRow.warnings.filter((w): w is string => typeof w === 'string')
    : [];
  const fatigueObj = asRecord(innerAnalysis?.['fatigueCheck']);

  return {
    runId: latest.run.id,
    completedAt: latest.run.completed_at,
    confidence,
    winner,
    runnerUp,
    plateau,
    algorithmVersion: analysisRow.algorithm_version,
    points,
    coachOutcome: {
      confidence,
      winner,
      runnerUp,
      gap,
      pooledSe,
      rounds: latest.run.rounds,
      plateau,
      warnings,
      fatigueFlagged: Boolean(fatigueObj?.['flagged']),
    },
  };
}

function extractStabilityTrajectory(
  sessionRows: readonly SessionRecord[],
  trialRows: readonly TrialRecord[],
  profileId: number
): StabilityTrajectorySnapshot | null {
  const stabilitySessions = sessionRows
    .filter(s => s.profile_id === profileId && s.mode === 'crosshair-stability')
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  for (const session of stabilitySessions) {
    const trial = trialRows.find(t => t.session_id === session.id && Array.isArray(t.trajectory));
    if (!trial || !Array.isArray(trial.trajectory)) continue;
    const raw = trial.trajectory.filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    if (raw.length < 6) continue;
    const points: StabilityPoint[] = [];
    for (let i = 0; i + 2 < raw.length; i += 3) {
      points.push({ tMs: raw[i]!, xDeg: raw[i + 1]!, yDeg: raw[i + 2]! });
    }
    if (points.length < 2) continue;
    const baseX = points[0]!.xDeg;
    const baseY = points[0]!.yDeg;
    return {
      sessionId: session.id,
      targetRadiusDeg: 0.5,
      points: points.map(p => ({ tMs: p.tMs, xDeg: p.xDeg - baseX, yDeg: p.yDeg - baseY })),
    };
  }
  return null;
}

/** Loads real profile analytics data through the existing DataService interface. */
export async function loadAnalyticsDataset(
  dataService: DataService,
  profileId: number
): Promise<AnalyticsDataset> {
  const warnings: string[] = [];
  const [bundle, sensRuns] = await Promise.all([
    dataService.exportAll(),
    dataService.listSensRuns(profileId).catch(() => {
      warnings.push('Could not load Sensitivity Lab history.');
      return [] as SavedSensRun[];
    }),
  ]);
  const tables = resolveBundleTables(bundle);
  const { sessions, sessionRecordsById } = mapSessions(
    tables.sessions,
    tables.sessionResults,
    tables.personalBests,
    profileId
  );
  return {
    profileId,
    sessions,
    sessionRecordsById,
    personalBests: tables.personalBests.filter(pb => pb.profile_id === profileId),
    latestSensitivity: extractLatestSensitivity(sensRuns),
    latestStabilityTrajectory: extractStabilityTrajectory(
      tables.sessions,
      tables.trials,
      profileId
    ),
    warnings,
  };
}
