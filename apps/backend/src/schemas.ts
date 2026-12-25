import * as v from 'valibot';

export const POLICY_VERSION = '2026-12-stage2-mock-v1';
export const MOCK_DISCLAIMER =
  'FICTIONAL MOCK DATA ONLY — Not affiliated with or endorsed by Riot Games. No real Riot authentication or API access is active in Stage 2.';

export const ConsentScopeSchema = v.picklist(['riot_account_link', 'match_sync', 'public_profile']);
export type ConsentScope = v.InferOutput<typeof ConsentScopeSchema>;

export const ALL_CONSENT_SCOPES: readonly ConsentScope[] = [
  'riot_account_link',
  'match_sync',
  'public_profile',
];

export const RegionSchema = v.picklist(['americas', 'europe', 'asia']);
export type Region = v.InferOutput<typeof RegionSchema>;

export const ShardSchema = v.picklist(['na', 'eu', 'ap', 'kr']);
export type Shard = v.InferOutput<typeof ShardSchema>;

export const SyncJobTypeSchema = v.picklist(['initial', 'incremental']);
export type SyncJobType = v.InferOutput<typeof SyncJobTypeSchema>;

export const SyncJobStatusSchema = v.picklist(['queued', 'running', 'completed', 'failed']);
export type SyncJobStatus = v.InferOutput<typeof SyncJobStatusSchema>;

export const AuditOutcomeSchema = v.picklist(['success', 'denied', 'error']);
export type AuditOutcome = v.InferOutput<typeof AuditOutcomeSchema>;

export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'auth',
  'consent',
  'health',
  'login',
  'logout',
  'privacy',
  'profile',
  'riot',
  'rso',
  'settings',
  'support',
  'sync',
  'terms',
  'u',
]);

export const SlugSchema = v.pipe(
  v.string(),
  v.trim(),
  v.toLowerCase(),
  v.minLength(3),
  v.maxLength(40),
  v.regex(
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/,
    'Slug must use lowercase letters, digits, and single internal hyphens.'
  ),
  v.check(slug => !slug.includes('--'), 'Slug must not contain consecutive hyphens.'),
  v.check(slug => !RESERVED_SLUGS.has(slug), 'Slug is reserved.')
);

export const PublicProfileVisibilitySchema = v.strictObject({
  showDisplayName: v.boolean(),
  showRank: v.boolean(),
  showKd: v.boolean(),
  showWinRate: v.boolean(),
  showMatchCount: v.boolean(),
  showTopAgents: v.boolean(),
  showTopMaps: v.boolean(),
  showRecentMatches: v.boolean(),
  showSensitivity: v.boolean(),
});
export type PublicProfileVisibility = v.InferOutput<typeof PublicProfileVisibilitySchema>;

export const DEFAULT_VISIBILITY: PublicProfileVisibility = {
  showDisplayName: false,
  showRank: false,
  showKd: false,
  showWinRate: false,
  showMatchCount: false,
  showTopAgents: false,
  showTopMaps: false,
  showRecentMatches: false,
  showSensitivity: false,
};

export const MockStartQuerySchema = v.strictObject({
  redirectPath: v.optional(
    v.pipe(
      v.string(),
      v.maxLength(120),
      v.regex(/^\/(?!\/)[A-Za-z0-9\-._~/?=&%]*$/, 'redirectPath must be a safe relative path.')
    )
  ),
});

export const MockCallbackSchema = v.strictObject({
  state: v.pipe(v.string(), v.minLength(16), v.maxLength(256)),
  code: v.pipe(v.string(), v.minLength(4), v.maxLength(128)),
  mockPersona: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(64))),
});

export const ConsentUpdateSchema = v.strictObject({
  scope: ConsentScopeSchema,
  granted: v.boolean(),
  policyVersion: v.optional(v.literal(POLICY_VERSION)),
});

export const MockAccountLinkSchema = v.strictObject({
  personaId: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(64))),
  gameName: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.minLength(2),
      v.maxLength(24),
      v.regex(/^[A-Za-z0-9 _-]+$/, 'gameName contains unsupported characters.')
    )
  ),
  tagLine: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.minLength(2),
      v.maxLength(8),
      v.regex(/^[A-Za-z0-9]+$/, 'tagLine must be alphanumeric.')
    )
  ),
  region: v.optional(RegionSchema),
  shard: v.optional(ShardSchema),
});

export const SyncJobCreateSchema = v.strictObject({
  jobType: v.optional(SyncJobTypeSchema, 'incremental'),
});

export const SyncJobListQuerySchema = v.strictObject({
  limit: v.optional(
    v.pipe(
      v.string(),
      v.transform(val => Number.parseInt(val, 10)),
      v.number(),
      v.integer(),
      v.minValue(1),
      v.maxValue(100)
    )
  ),
});

export const ProfileSettingsUpdateSchema = v.strictObject({
  slug: v.optional(SlugSchema),
  visibility: v.optional(PublicProfileVisibilitySchema),
});

export const PublicSlugParamsSchema = v.strictObject({
  slug: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.minLength(1), v.maxLength(64)),
});

export function parseWithSchema<TSchema extends v.GenericSchema>(
  schema: TSchema,
  input: unknown
):
  | { readonly ok: true; readonly data: v.InferOutput<TSchema> }
  | { readonly ok: false; readonly message: string } {
  const result = v.safeParse(schema, input);
  if (!result.success) {
    const message = result.issues
      .map(issue => {
        const path = issue.path?.map(p => String(p.key)).join('.');
        return path ? `${path}: ${issue.message}` : issue.message;
      })
      .join('; ');
    return { ok: false, message };
  }
  return { ok: true, data: result.output };
}
