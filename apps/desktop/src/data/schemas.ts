import * as v from 'valibot';
import type { BaseSchema, BaseIssue, InferOutput } from 'valibot';
import { edpi, cmPer360 } from '@valo-sens-lab/core';

/**
 * valibot 1.x primitive creators (`v.integer`, `v.number`, `v.string`,
 * `v.boolean`, `v.literal`, `v.pipe`) return action objects that lack the
 * Standard Schema `~standard` property required by `BaseSchema`, so they
 * cannot be used directly as `v.object` entries under strict TypeScript.
 * These helpers cast them to properly-typed `BaseSchema`s so `InferOutput`
 * keeps specific types (e.g. `dpi: number`) instead of degrading to
 * `unknown`. The cast is sound: every valibot schema is a valid Standard
 * Schema at runtime.
 */
function int(): BaseSchema<number, number, BaseIssue<unknown>> {
  return v.integer() as unknown as BaseSchema<number, number, BaseIssue<unknown>>;
}
function num(): BaseSchema<number, number, BaseIssue<unknown>> {
  return v.number() as unknown as BaseSchema<number, number, BaseIssue<unknown>>;
}
function bool(): BaseSchema<boolean, boolean, BaseIssue<unknown>> {
  return v.boolean() as unknown as BaseSchema<boolean, boolean, BaseIssue<unknown>>;
}
function lit<T extends string>(value: T): BaseSchema<T, T, BaseIssue<unknown>> {
  return v.literal(value) as unknown as BaseSchema<T, T, BaseIssue<unknown>>;
}
function minLenStr(): BaseSchema<string, string, BaseIssue<unknown>> {
  return v.pipe(v.string(), v.minLength(1)) as unknown as BaseSchema<
    string,
    string,
    BaseIssue<unknown>
  >;
}

/* ------------------------------------------------------------------ */
/* Reusable primitives                                                */
/* ------------------------------------------------------------------ */

export const IdSchema = int();
export type Id = InferOutput<typeof IdSchema>;

export const NonEmptyString = minLenStr();
export type NonEmptyString = InferOutput<typeof NonEmptyString>;

export const ISO8601String = minLenStr();
export type ISO8601String = InferOutput<typeof ISO8601String>;

export const OutcomeSchema = v.union([lit('hit'), lit('miss'), lit('timeout'), lit('invalid')]);
export type Outcome = InferOutput<typeof OutcomeSchema>;

export const SessionKindSchema = v.union([lit('training'), lit('sens_block'), lit('diagnostic')]);
export type SessionKind = InferOutput<typeof SessionKindSchema>;

export const WeaknessesSchema = v.array(NonEmptyString);
export type Weaknesses = InferOutput<typeof WeaknessesSchema>;

/**
 * Validates a JSON column that was already parsed with JSON.parse.
 * Most JSON columns hold arbitrary structured data, so `v.unknown()` is the
 * correct, type-safe choice here (not TypeScript `any`).
 */
export const JsonSchema = v.unknown();

/* ------------------------------------------------------------------ */
/* Profile                                                            */
/* ------------------------------------------------------------------ */

export const ProfileSchema = v.object({
  id: IdSchema,
  name: NonEmptyString,
  game: NonEmptyString,
  dpi: int(),
  sens: num(),
  count_scale: num(),
  mousepad: v.nullable(NonEmptyString),
  aim_style: v.nullable(NonEmptyString),
  agent: v.nullable(NonEmptyString),
  playstyle: v.nullable(NonEmptyString),
  weaknesses: WeaknessesSchema,
  hfov_deg: num(),
  is_active: bool(),
  created_at: ISO8601String,
  updated_at: ISO8601String,
});
export type Profile = InferOutput<typeof ProfileSchema>;

export const CreateProfileInputSchema = v.object({
  name: NonEmptyString,
  game: v.optional(NonEmptyString),
  dpi: int(),
  sens: num(),
  count_scale: v.optional(num()),
  mousepad: v.optional(v.nullable(NonEmptyString)),
  aim_style: v.optional(v.nullable(NonEmptyString)),
  agent: v.optional(v.nullable(NonEmptyString)),
  playstyle: v.optional(v.nullable(NonEmptyString)),
  weaknesses: v.optional(WeaknessesSchema),
  hfov_deg: v.optional(num()),
  is_active: v.optional(bool()),
});
export type CreateProfileInput = InferOutput<typeof CreateProfileInputSchema>;

export const UpdateProfileInputSchema = v.partial(CreateProfileInputSchema);
export type UpdateProfileInput = InferOutput<typeof UpdateProfileInputSchema>;

/**
 * Computed (never stored) helpers, sourced from @valo-sens-lab/core so the
 * database never duplicates eDPI.
 */
export function computedProfileFields(profile: Pick<Profile, 'dpi' | 'sens'>) {
  return {
    eDPI: edpi(profile.dpi, profile.sens),
    cmPer360: cmPer360(profile.dpi, profile.sens),
  };
}

/* ------------------------------------------------------------------ */
/* App settings                                                       */
/* ------------------------------------------------------------------ */

export const AppSettingsRowSchema = v.object({
  key: NonEmptyString,
  value_json: JsonSchema,
});
export type AppSettingsRow = InferOutput<typeof AppSettingsRowSchema>;

/* ------------------------------------------------------------------ */
/* Calibration                                                        */
/* ------------------------------------------------------------------ */

export const CalibrationResultSchema = v.object({
  id: IdSchema,
  profile_id: IdSchema,
  kind: NonEmptyString,
  result: JsonSchema,
  created_at: ISO8601String,
});
export type CalibrationResult = InferOutput<typeof CalibrationResultSchema>;

/* ------------------------------------------------------------------ */
/* Session                                                            */
/* ------------------------------------------------------------------ */

export const SessionRecordSchema = v.object({
  id: IdSchema,
  profile_id: IdSchema,
  kind: SessionKindSchema,
  mode: NonEmptyString,
  sens_used: num(),
  hfov_deg: num(),
  input_mode: NonEmptyString,
  refresh_hz: int(),
  seed: int(),
  started_at: ISO8601String,
  ended_at: v.nullable(ISO8601String),
  duration_ms: int(),
  paused_ms: int(),
  low_fps: bool(),
  engine_version: NonEmptyString,
  app_version: NonEmptyString,
  params: v.optional(JsonSchema),
});
export type SessionRecord = InferOutput<typeof SessionRecordSchema>;

export const TrialRecordSchema = v.object({
  id: IdSchema,
  session_id: IdSchema,
  idx: int(),
  outcome: OutcomeSchema,
  metrics: v.optional(JsonSchema),
  trajectory: v.nullable(JsonSchema),
});
export type TrialRecord = InferOutput<typeof TrialRecordSchema>;

export const SessionResultSchema = v.object({
  session_id: IdSchema,
  score: num(),
  accuracy: num(),
  summary: v.optional(JsonSchema),
});
export type SessionResult = InferOutput<typeof SessionResultSchema>;

/* ------------------------------------------------------------------ */
/* Sensitivity Lab                                                    */
/* ------------------------------------------------------------------ */

export const SensRunRecordSchema = v.object({
  id: IdSchema,
  profile_id: IdSchema,
  preset: NonEmptyString,
  candidates: v.array(num()),
  blind: bool(),
  rounds: int(),
  weights: v.optional(JsonSchema),
  order: v.optional(JsonSchema),
  label_map: v.optional(JsonSchema),
  status: NonEmptyString,
  progress: v.optional(JsonSchema),
  created_at: ISO8601String,
  completed_at: v.nullable(ISO8601String),
});
export type SensRunRecord = InferOutput<typeof SensRunRecordSchema>;

export const SensBlockRecordSchema = v.object({
  id: IdSchema,
  run_id: IdSchema,
  candidate_sens: num(),
  label: v.nullable(NonEmptyString),
  round: int(),
  position: int(),
  session_id: v.nullable(IdSchema),
  status: NonEmptyString,
});
export type SensBlockRecord = InferOutput<typeof SensBlockRecordSchema>;

export const SensAnalysisRecordSchema = v.object({
  run_id: IdSchema,
  composite: JsonSchema,
  confidence: NonEmptyString,
  recommendation: v.optional(JsonSchema),
  warnings: v.optional(JsonSchema),
  algorithm_version: NonEmptyString,
  created_at: ISO8601String,
});
export type SensAnalysisRecord = InferOutput<typeof SensAnalysisRecordSchema>;

/* ------------------------------------------------------------------ */
/* Personal bests / training plans / diagnostics                      */
/* ------------------------------------------------------------------ */

export const PersonalBestRecordSchema = v.object({
  profile_id: IdSchema,
  mode: NonEmptyString,
  config_hash: NonEmptyString,
  best_score: num(),
  session_id: v.nullable(IdSchema),
});
export type PersonalBestRecord = InferOutput<typeof PersonalBestRecordSchema>;

export const TrainingPlanRecordSchema = v.object({
  id: IdSchema,
  profile_id: IdSchema,
  plan_date: ISO8601String,
  plan: JsonSchema,
  completed: v.optional(JsonSchema),
});
export type TrainingPlanRecord = InferOutput<typeof TrainingPlanRecordSchema>;

export const DiagnosticRecordSchema = v.object({
  id: IdSchema,
  profile_id: IdSchema,
  kind: NonEmptyString,
  result: JsonSchema,
  created_at: ISO8601String,
});
export type DiagnosticRecord = InferOutput<typeof DiagnosticRecordSchema>;

/* ------------------------------------------------------------------ */
/* Export bundle                                                      */
/* ------------------------------------------------------------------ */

export const ExportBundleV1Schema = v.object({
  version: lit('1'),
  exported_at: ISO8601String,
  app_settings: v.array(AppSettingsRowSchema),
  profiles: v.array(ProfileSchema),
  calibrations: v.array(CalibrationResultSchema),
  sessions: v.array(SessionRecordSchema),
  trials: v.array(TrialRecordSchema),
  session_results: v.array(SessionResultSchema),
  sens_runs: v.array(SensRunRecordSchema),
  sens_blocks: v.array(SensBlockRecordSchema),
  sens_analysis: v.array(SensAnalysisRecordSchema),
  personal_bests: v.array(PersonalBestRecordSchema),
  training_plans: v.array(TrainingPlanRecordSchema),
  diagnostics: v.array(DiagnosticRecordSchema),
});
export type ExportBundleV1 = InferOutput<typeof ExportBundleV1Schema>;

export function parseExportBundle(input: unknown): ExportBundleV1 {
  return v.parse(ExportBundleV1Schema, input);
}

export function safeParseExportBundle(input: unknown) {
  return v.safeParse(ExportBundleV1Schema, input);
}
