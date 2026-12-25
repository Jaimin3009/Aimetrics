import type { Pool, PoolClient, QueryResultRow } from 'pg';
import type { ConsentScope, PublicProfileVisibility } from '../schemas.js';
import { SlugConflictError } from './types.js';
import type {
  AppSessionRecord,
  AuditEventRecord,
  BackendRepository,
  ConsentRecord,
  MockRsoAccountRecord,
  OAuthStateRecord,
  PublicProfileRecord,
  SyncJobRecord,
  UserDataExport,
  UserRecord,
} from './types.js';

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toIsoOrNull(value: Date | string | null): string | null {
  return value === null ? null : toIso(value);
}

function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === '23505'
  );
}

interface UserRow extends QueryResultRow {
  id: string;
  display_name: string;
  is_mock: true;
  created_at: Date | string;
  updated_at: Date | string;
}

interface OAuthStateRow extends QueryResultRow {
  state_hash: string;
  csrf_hash: string;
  redirect_path: string;
  expires_at: Date | string;
  consumed_at: Date | string | null;
  created_at: Date | string;
}

interface MockAccountRow extends QueryResultRow {
  id: string;
  user_id: string;
  mock_subject: string;
  game_name: string;
  tag_line: string;
  region: MockRsoAccountRecord['region'];
  shard: MockRsoAccountRecord['shard'];
  is_mock: true;
  linked_at: Date | string;
  updated_at: Date | string;
}

interface SessionRow extends QueryResultRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date | string;
  revoked_at: Date | string | null;
  created_at: Date | string;
  last_seen_at: Date | string;
}

interface ConsentRow extends QueryResultRow {
  id: string;
  user_id: string;
  scope: ConsentScope;
  granted: boolean;
  policy_version: string;
  recorded_at: Date | string;
}

interface SyncJobRow extends QueryResultRow {
  id: string;
  user_id: string;
  mock_account_id: string | null;
  job_type: SyncJobRecord['jobType'];
  status: SyncJobRecord['status'];
  is_mock: true;
  matches_synced: number;
  error_code: string | null;
  requested_at: Date | string;
  completed_at: Date | string | null;
}

interface PublicProfileRow extends QueryResultRow {
  user_id: string;
  slug: string;
  is_published: boolean;
  is_mock: true;
  visibility: PublicProfileVisibility;
  published_at: Date | string | null;
  unpublished_at: Date | string | null;
  updated_at: Date | string;
}

interface AuditRow extends QueryResultRow {
  id: string;
  user_id: string | null;
  subject_ref: string | null;
  event_type: string;
  outcome: AuditEventRecord['outcome'];
  metadata: Record<string, string | number | boolean | null>;
  created_at: Date | string;
}

function mapUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    displayName: row.display_name,
    isMock: true,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapState(row: OAuthStateRow): OAuthStateRecord {
  return {
    stateHash: row.state_hash,
    csrfHash: row.csrf_hash,
    redirectPath: row.redirect_path,
    expiresAt: toIso(row.expires_at),
    consumedAt: toIsoOrNull(row.consumed_at),
    createdAt: toIso(row.created_at),
  };
}

function mapMockAccount(row: MockAccountRow): MockRsoAccountRecord {
  return {
    id: row.id,
    userId: row.user_id,
    mockSubject: row.mock_subject,
    gameName: row.game_name,
    tagLine: row.tag_line,
    region: row.region,
    shard: row.shard,
    isMock: true,
    linkedAt: toIso(row.linked_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapSession(row: SessionRow): AppSessionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    expiresAt: toIso(row.expires_at),
    revokedAt: toIsoOrNull(row.revoked_at),
    createdAt: toIso(row.created_at),
    lastSeenAt: toIso(row.last_seen_at),
  };
}

function mapConsent(row: ConsentRow): ConsentRecord {
  return {
    id: row.id,
    userId: row.user_id,
    scope: row.scope,
    granted: row.granted,
    policyVersion: row.policy_version,
    recordedAt: toIso(row.recorded_at),
  };
}

function mapSyncJob(row: SyncJobRow): SyncJobRecord {
  return {
    id: row.id,
    userId: row.user_id,
    mockAccountId: row.mock_account_id,
    jobType: row.job_type,
    status: row.status,
    isMock: true,
    matchesSynced: row.matches_synced,
    errorCode: row.error_code,
    requestedAt: toIso(row.requested_at),
    completedAt: toIsoOrNull(row.completed_at),
  };
}

function mapPublicProfile(row: PublicProfileRow): PublicProfileRecord {
  return {
    userId: row.user_id,
    slug: row.slug,
    isPublished: row.is_published,
    isMock: true,
    visibility: { ...row.visibility },
    publishedAt: toIsoOrNull(row.published_at),
    unpublishedAt: toIsoOrNull(row.unpublished_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapAudit(row: AuditRow): AuditEventRecord {
  return {
    id: row.id,
    userId: row.user_id,
    subjectRef: row.subject_ref,
    eventType: row.event_type,
    outcome: row.outcome,
    metadata: { ...row.metadata },
    createdAt: toIso(row.created_at),
  };
}

export class PostgresRepository implements BackendRepository {
  constructor(private readonly pool: Pool) {}

  async ping(): Promise<boolean> {
    await this.pool.query('SELECT 1');
    return true;
  }

  async createUser(input: {
    id: string;
    displayName: string;
    nowIso: string;
  }): Promise<UserRecord> {
    const res = await this.pool.query<UserRow>(
      `INSERT INTO users (id, display_name, is_mock, created_at, updated_at)
       VALUES ($1, $2, TRUE, $3, $3)
       RETURNING id, display_name, is_mock, created_at, updated_at`,
      [input.id, input.displayName, input.nowIso]
    );
    return mapUser(res.rows[0]!);
  }

  async getUserById(userId: string): Promise<UserRecord | null> {
    const res = await this.pool.query<UserRow>(
      `SELECT id, display_name, is_mock, created_at, updated_at FROM users WHERE id = $1`,
      [userId]
    );
    const row = res.rows[0];
    return row ? mapUser(row) : null;
  }

  async createOAuthState(input: {
    stateHash: string;
    csrfHash: string;
    redirectPath: string;
    expiresAt: string;
    nowIso: string;
  }): Promise<OAuthStateRecord> {
    const res = await this.pool.query<OAuthStateRow>(
      `INSERT INTO oauth_states (state_hash, csrf_hash, redirect_path, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING state_hash, csrf_hash, redirect_path, expires_at, consumed_at, created_at`,
      [input.stateHash, input.csrfHash, input.redirectPath, input.expiresAt, input.nowIso]
    );
    return mapState(res.rows[0]!);
  }

  async consumeOAuthState(input: {
    stateHash: string;
    nowIso: string;
  }): Promise<OAuthStateRecord | null> {
    const res = await this.pool.query<OAuthStateRow>(
      `UPDATE oauth_states
       SET consumed_at = $2
       WHERE state_hash = $1 AND consumed_at IS NULL AND expires_at > $2
       RETURNING state_hash, csrf_hash, redirect_path, expires_at, consumed_at, created_at`,
      [input.stateHash, input.nowIso]
    );
    const row = res.rows[0];
    return row ? mapState(row) : null;
  }

  async createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    nowIso: string;
  }): Promise<AppSessionRecord> {
    const res = await this.pool.query<SessionRow>(
      `INSERT INTO app_sessions (id, user_id, token_hash, expires_at, created_at, last_seen_at)
       VALUES ($1, $2, $3, $4, $5, $5)
       RETURNING id, user_id, token_hash, expires_at, revoked_at, created_at, last_seen_at`,
      [input.id, input.userId, input.tokenHash, input.expiresAt, input.nowIso]
    );
    return mapSession(res.rows[0]!);
  }

  async getSessionByTokenHash(tokenHash: string): Promise<AppSessionRecord | null> {
    const res = await this.pool.query<SessionRow>(
      `SELECT id, user_id, token_hash, expires_at, revoked_at, created_at, last_seen_at
       FROM app_sessions
       WHERE token_hash = $1`,
      [tokenHash]
    );
    const row = res.rows[0];
    return row ? mapSession(row) : null;
  }

  async touchSession(sessionId: string, nowIso: string): Promise<void> {
    await this.pool.query(`UPDATE app_sessions SET last_seen_at = $2 WHERE id = $1`, [
      sessionId,
      nowIso,
    ]);
  }

  async revokeSession(sessionId: string, nowIso: string): Promise<void> {
    await this.pool.query(`UPDATE app_sessions SET revoked_at = $2 WHERE id = $1`, [
      sessionId,
      nowIso,
    ]);
  }

  async getMockAccountByUserId(userId: string): Promise<MockRsoAccountRecord | null> {
    const res = await this.pool.query<MockAccountRow>(
      `SELECT id, user_id, mock_subject, game_name, tag_line, region, shard, is_mock, linked_at, updated_at
       FROM mock_rso_accounts WHERE user_id = $1`,
      [userId]
    );
    const row = res.rows[0];
    return row ? mapMockAccount(row) : null;
  }

  async getMockAccountBySubject(mockSubject: string): Promise<MockRsoAccountRecord | null> {
    const res = await this.pool.query<MockAccountRow>(
      `SELECT id, user_id, mock_subject, game_name, tag_line, region, shard, is_mock, linked_at, updated_at
       FROM mock_rso_accounts WHERE mock_subject = $1`,
      [mockSubject]
    );
    const row = res.rows[0];
    return row ? mapMockAccount(row) : null;
  }

  async upsertMockAccount(input: {
    id: string;
    userId: string;
    mockSubject: string;
    gameName: string;
    tagLine: string;
    region: MockRsoAccountRecord['region'];
    shard: MockRsoAccountRecord['shard'];
    nowIso: string;
  }): Promise<MockRsoAccountRecord> {
    const res = await this.pool.query<MockAccountRow>(
      `INSERT INTO mock_rso_accounts (id, user_id, mock_subject, game_name, tag_line, region, shard, is_mock, linked_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, $8)
       ON CONFLICT (user_id) DO UPDATE SET
         mock_subject = EXCLUDED.mock_subject,
         game_name = EXCLUDED.game_name,
         tag_line = EXCLUDED.tag_line,
         region = EXCLUDED.region,
         shard = EXCLUDED.shard,
         updated_at = EXCLUDED.updated_at
       RETURNING id, user_id, mock_subject, game_name, tag_line, region, shard, is_mock, linked_at, updated_at`,
      [
        input.id,
        input.userId,
        input.mockSubject,
        input.gameName,
        input.tagLine,
        input.region,
        input.shard,
        input.nowIso,
      ]
    );
    return mapMockAccount(res.rows[0]!);
  }

  async deleteMockAccountByUserId(userId: string): Promise<boolean> {
    const res = await this.pool.query(`DELETE FROM mock_rso_accounts WHERE user_id = $1`, [userId]);
    return (res.rowCount ?? 0) > 0;
  }

  async recordConsent(input: {
    id: string;
    userId: string;
    scope: ConsentScope;
    granted: boolean;
    policyVersion: string;
    nowIso: string;
  }): Promise<ConsentRecord> {
    const res = await this.pool.query<ConsentRow>(
      `INSERT INTO consent_records (id, user_id, scope, granted, policy_version, recorded_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, scope, granted, policy_version, recorded_at`,
      [input.id, input.userId, input.scope, input.granted, input.policyVersion, input.nowIso]
    );
    return mapConsent(res.rows[0]!);
  }

  async listConsentRecords(userId: string): Promise<readonly ConsentRecord[]> {
    const res = await this.pool.query<ConsentRow>(
      `SELECT id, user_id, scope, granted, policy_version, recorded_at
       FROM consent_records
       WHERE user_id = $1
       ORDER BY recorded_at DESC`,
      [userId]
    );
    return res.rows.map(mapConsent);
  }

  async getLatestConsentMap(userId: string): Promise<Record<ConsentScope, ConsentRecord | null>> {
    const res = await this.pool.query<ConsentRow>(
      `SELECT DISTINCT ON (scope) id, user_id, scope, granted, policy_version, recorded_at
       FROM consent_records
       WHERE user_id = $1
       ORDER BY scope, recorded_at DESC`,
      [userId]
    );
    const map: Record<ConsentScope, ConsentRecord | null> = {
      riot_account_link: null,
      match_sync: null,
      public_profile: null,
    };
    for (const row of res.rows) {
      map[row.scope] = mapConsent(row);
    }
    return map;
  }

  async createSyncJob(input: {
    id: string;
    userId: string;
    mockAccountId: string | null;
    jobType: SyncJobRecord['jobType'];
    status: SyncJobRecord['status'];
    matchesSynced: number;
    errorCode: string | null;
    nowIso: string;
    completedAt: string | null;
  }): Promise<SyncJobRecord> {
    const res = await this.pool.query<SyncJobRow>(
      `INSERT INTO sync_jobs (id, user_id, mock_account_id, job_type, status, is_mock, matches_synced, error_code, requested_at, completed_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7, $8, $9)
       RETURNING id, user_id, mock_account_id, job_type, status, is_mock, matches_synced, error_code, requested_at, completed_at`,
      [
        input.id,
        input.userId,
        input.mockAccountId,
        input.jobType,
        input.status,
        input.matchesSynced,
        input.errorCode,
        input.nowIso,
        input.completedAt,
      ]
    );
    return mapSyncJob(res.rows[0]!);
  }

  async listSyncJobs(userId: string, limit: number): Promise<readonly SyncJobRecord[]> {
    const res = await this.pool.query<SyncJobRow>(
      `SELECT id, user_id, mock_account_id, job_type, status, is_mock, matches_synced, error_code, requested_at, completed_at
       FROM sync_jobs
       WHERE user_id = $1
       ORDER BY requested_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return res.rows.map(mapSyncJob);
  }

  async getPublicProfileByUserId(userId: string): Promise<PublicProfileRecord | null> {
    const res = await this.pool.query<PublicProfileRow>(
      `SELECT user_id, slug, is_published, is_mock, visibility, published_at, unpublished_at, updated_at
       FROM public_profiles WHERE user_id = $1`,
      [userId]
    );
    const row = res.rows[0];
    return row ? mapPublicProfile(row) : null;
  }

  async getPublishedProfileBySlug(slug: string): Promise<PublicProfileRecord | null> {
    const res = await this.pool.query<PublicProfileRow>(
      `SELECT user_id, slug, is_published, is_mock, visibility, published_at, unpublished_at, updated_at
       FROM public_profiles
       WHERE slug = $1 AND is_published = TRUE`,
      [slug]
    );
    const row = res.rows[0];
    return row ? mapPublicProfile(row) : null;
  }

  async upsertPublicProfile(input: {
    userId: string;
    slug: string;
    isPublished: boolean;
    visibility: PublicProfileVisibility;
    publishedAt: string | null;
    unpublishedAt: string | null;
    nowIso: string;
  }): Promise<PublicProfileRecord> {
    try {
      const res = await this.pool.query<PublicProfileRow>(
        `INSERT INTO public_profiles (user_id, slug, is_published, is_mock, visibility, published_at, unpublished_at, updated_at)
         VALUES ($1, $2, $3, TRUE, $4::jsonb, $5, $6, $7)
         ON CONFLICT (user_id) DO UPDATE SET
           slug = EXCLUDED.slug,
           is_published = EXCLUDED.is_published,
           visibility = EXCLUDED.visibility,
           published_at = EXCLUDED.published_at,
           unpublished_at = EXCLUDED.unpublished_at,
           updated_at = EXCLUDED.updated_at
         RETURNING user_id, slug, is_published, is_mock, visibility, published_at, unpublished_at, updated_at`,
        [
          input.userId,
          input.slug,
          input.isPublished,
          JSON.stringify(input.visibility),
          input.publishedAt,
          input.unpublishedAt,
          input.nowIso,
        ]
      );
      return mapPublicProfile(res.rows[0]!);
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new SlugConflictError(input.slug);
      }
      throw err;
    }
  }

  async recordAuditEvent(input: {
    id: string;
    userId: string | null;
    subjectRef: string | null;
    eventType: string;
    outcome: AuditEventRecord['outcome'];
    metadata: Record<string, string | number | boolean | null>;
    nowIso: string;
  }): Promise<AuditEventRecord> {
    const res = await this.pool.query<AuditRow>(
      `INSERT INTO audit_events (id, user_id, subject_ref, event_type, outcome, metadata, created_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
       RETURNING id, user_id, subject_ref, event_type, outcome, metadata, created_at`,
      [
        input.id,
        input.userId,
        input.subjectRef,
        input.eventType,
        input.outcome,
        JSON.stringify(input.metadata),
        input.nowIso,
      ]
    );
    return mapAudit(res.rows[0]!);
  }

  async listAuditEventsByUserId(userId: string, limit = 200): Promise<readonly AuditEventRecord[]> {
    const res = await this.pool.query<AuditRow>(
      `SELECT id, user_id, subject_ref, event_type, outcome, metadata, created_at
       FROM audit_events
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return res.rows.map(mapAudit);
  }

  async exportUserData(userId: string): Promise<UserDataExport | null> {
    const user = await this.getUserById(userId);
    if (!user) {
      return null;
    }
    const [mockRsoAccount, consentRecords, syncJobs, publicProfile, auditEvents] =
      await Promise.all([
        this.getMockAccountByUserId(userId),
        this.listConsentRecords(userId),
        this.listSyncJobs(userId, 500),
        this.getPublicProfileByUserId(userId),
        this.listAuditEventsByUserId(userId, 500),
      ]);
    return {
      user,
      mockRsoAccount,
      consentRecords,
      syncJobs,
      publicProfile,
      auditEvents,
    };
  }

  async deleteUserCascade(input: {
    userId: string;
    auditEventId: string;
    subjectRef: string;
    nowIso: string;
  }): Promise<boolean> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const deleted = await client.query(`DELETE FROM users WHERE id = $1`, [input.userId]);
      if ((deleted.rowCount ?? 0) === 0) {
        await client.query('ROLLBACK');
        return false;
      }
      await client.query(
        `INSERT INTO audit_events (id, user_id, subject_ref, event_type, outcome, metadata, created_at)
         VALUES ($1, NULL, $2, 'privacy.user_deleted', 'success', $3::jsonb, $4)`,
        [input.auditEventId, input.subjectRef, JSON.stringify({ cascaded: true }), input.nowIso]
      );
      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
