import { ALL_CONSENT_SCOPES } from '../schemas.js';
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

function cloneVisibility(vis: PublicProfileVisibility): PublicProfileVisibility {
  return { ...vis };
}

export class MemoryRepository implements BackendRepository {
  private readonly users = new Map<string, UserRecord>();
  private readonly oauthStates = new Map<string, OAuthStateRecord>();
  private readonly sessionsById = new Map<string, AppSessionRecord>();
  private readonly sessionIdByTokenHash = new Map<string, string>();
  private readonly mockAccountsByUser = new Map<string, MockRsoAccountRecord>();
  private readonly consentRecords: ConsentRecord[] = [];
  private readonly syncJobs: SyncJobRecord[] = [];
  private readonly publicProfilesByUser = new Map<string, PublicProfileRecord>();
  private readonly auditEvents: AuditEventRecord[] = [];

  async ping(): Promise<boolean> {
    return true;
  }

  async createUser(input: {
    id: string;
    displayName: string;
    nowIso: string;
  }): Promise<UserRecord> {
    const record: UserRecord = {
      id: input.id,
      displayName: input.displayName,
      isMock: true,
      createdAt: input.nowIso,
      updatedAt: input.nowIso,
    };
    this.users.set(record.id, record);
    return { ...record };
  }

  async getUserById(userId: string): Promise<UserRecord | null> {
    const user = this.users.get(userId);
    return user ? { ...user } : null;
  }

  async createOAuthState(input: {
    stateHash: string;
    csrfHash: string;
    redirectPath: string;
    expiresAt: string;
    nowIso: string;
  }): Promise<OAuthStateRecord> {
    const record: OAuthStateRecord = {
      stateHash: input.stateHash,
      csrfHash: input.csrfHash,
      redirectPath: input.redirectPath,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt: input.nowIso,
    };
    this.oauthStates.set(record.stateHash, record);
    return { ...record };
  }

  async consumeOAuthState(input: {
    stateHash: string;
    nowIso: string;
  }): Promise<OAuthStateRecord | null> {
    const existing = this.oauthStates.get(input.stateHash);
    if (!existing) {
      return null;
    }
    if (existing.consumedAt !== null) {
      return null;
    }
    if (Date.parse(existing.expiresAt) <= Date.parse(input.nowIso)) {
      return null;
    }
    const consumed: OAuthStateRecord = { ...existing, consumedAt: input.nowIso };
    this.oauthStates.set(input.stateHash, consumed);
    return { ...consumed };
  }

  async createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    nowIso: string;
  }): Promise<AppSessionRecord> {
    const record: AppSessionRecord = {
      id: input.id,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
      createdAt: input.nowIso,
      lastSeenAt: input.nowIso,
    };
    this.sessionsById.set(record.id, record);
    this.sessionIdByTokenHash.set(record.tokenHash, record.id);
    return { ...record };
  }

  async getSessionByTokenHash(tokenHash: string): Promise<AppSessionRecord | null> {
    const sessionId = this.sessionIdByTokenHash.get(tokenHash);
    if (!sessionId) {
      return null;
    }
    const session = this.sessionsById.get(sessionId);
    return session ? { ...session } : null;
  }

  async touchSession(sessionId: string, nowIso: string): Promise<void> {
    const session = this.sessionsById.get(sessionId);
    if (session) {
      this.sessionsById.set(sessionId, { ...session, lastSeenAt: nowIso });
    }
  }

  async revokeSession(sessionId: string, nowIso: string): Promise<void> {
    const session = this.sessionsById.get(sessionId);
    if (session) {
      this.sessionsById.set(sessionId, { ...session, revokedAt: nowIso });
    }
  }

  async getMockAccountByUserId(userId: string): Promise<MockRsoAccountRecord | null> {
    const account = this.mockAccountsByUser.get(userId);
    return account ? { ...account } : null;
  }

  async getMockAccountBySubject(mockSubject: string): Promise<MockRsoAccountRecord | null> {
    for (const account of this.mockAccountsByUser.values()) {
      if (account.mockSubject === mockSubject) {
        return { ...account };
      }
    }
    return null;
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
    const existing = this.mockAccountsByUser.get(input.userId);
    const record: MockRsoAccountRecord = {
      id: existing?.id ?? input.id,
      userId: input.userId,
      mockSubject: input.mockSubject,
      gameName: input.gameName,
      tagLine: input.tagLine,
      region: input.region,
      shard: input.shard,
      isMock: true,
      linkedAt: existing?.linkedAt ?? input.nowIso,
      updatedAt: input.nowIso,
    };
    this.mockAccountsByUser.set(input.userId, record);
    return { ...record };
  }

  async deleteMockAccountByUserId(userId: string): Promise<boolean> {
    return this.mockAccountsByUser.delete(userId);
  }

  async recordConsent(input: {
    id: string;
    userId: string;
    scope: ConsentScope;
    granted: boolean;
    policyVersion: string;
    nowIso: string;
  }): Promise<ConsentRecord> {
    const record: ConsentRecord = {
      id: input.id,
      userId: input.userId,
      scope: input.scope,
      granted: input.granted,
      policyVersion: input.policyVersion,
      recordedAt: input.nowIso,
    };
    this.consentRecords.push(record);
    return { ...record };
  }

  async listConsentRecords(userId: string): Promise<readonly ConsentRecord[]> {
    return this.consentRecords
      .filter(r => r.userId === userId)
      .slice()
      .reverse()
      .map(r => ({ ...r }));
  }

  async getLatestConsentMap(userId: string): Promise<Record<ConsentScope, ConsentRecord | null>> {
    const map: Record<ConsentScope, ConsentRecord | null> = {
      riot_account_link: null,
      match_sync: null,
      public_profile: null,
    };
    for (let i = this.consentRecords.length - 1; i >= 0; i -= 1) {
      const rec = this.consentRecords[i];
      if (!rec || rec.userId !== userId) {
        continue;
      }
      if (map[rec.scope] === null) {
        map[rec.scope] = { ...rec };
      }
      if (ALL_CONSENT_SCOPES.every(s => map[s] !== null)) {
        break;
      }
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
    const record: SyncJobRecord = {
      id: input.id,
      userId: input.userId,
      mockAccountId: input.mockAccountId,
      jobType: input.jobType,
      status: input.status,
      isMock: true,
      matchesSynced: input.matchesSynced,
      errorCode: input.errorCode,
      requestedAt: input.nowIso,
      completedAt: input.completedAt,
    };
    this.syncJobs.push(record);
    return { ...record };
  }

  async listSyncJobs(userId: string, limit: number): Promise<readonly SyncJobRecord[]> {
    return this.syncJobs
      .filter(j => j.userId === userId)
      .slice()
      .reverse()
      .slice(0, limit)
      .map(j => ({ ...j }));
  }

  async getPublicProfileByUserId(userId: string): Promise<PublicProfileRecord | null> {
    const profile = this.publicProfilesByUser.get(userId);
    return profile ? { ...profile, visibility: cloneVisibility(profile.visibility) } : null;
  }

  async getPublishedProfileBySlug(slug: string): Promise<PublicProfileRecord | null> {
    for (const profile of this.publicProfilesByUser.values()) {
      if (profile.slug === slug && profile.isPublished) {
        return { ...profile, visibility: cloneVisibility(profile.visibility) };
      }
    }
    return null;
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
    for (const [ownerId, existing] of this.publicProfilesByUser.entries()) {
      if (existing.slug === input.slug && ownerId !== input.userId) {
        throw new SlugConflictError(input.slug);
      }
    }
    const record: PublicProfileRecord = {
      userId: input.userId,
      slug: input.slug,
      isPublished: input.isPublished,
      isMock: true,
      visibility: cloneVisibility(input.visibility),
      publishedAt: input.publishedAt,
      unpublishedAt: input.unpublishedAt,
      updatedAt: input.nowIso,
    };
    this.publicProfilesByUser.set(input.userId, record);
    return { ...record, visibility: cloneVisibility(record.visibility) };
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
    const record: AuditEventRecord = {
      id: input.id,
      userId: input.userId,
      subjectRef: input.subjectRef,
      eventType: input.eventType,
      outcome: input.outcome,
      metadata: { ...input.metadata },
      createdAt: input.nowIso,
    };
    this.auditEvents.push(record);
    return { ...record, metadata: { ...record.metadata } };
  }

  async listAuditEventsByUserId(userId: string, limit = 200): Promise<readonly AuditEventRecord[]> {
    return this.auditEvents
      .filter(e => e.userId === userId)
      .slice()
      .reverse()
      .slice(0, limit)
      .map(e => ({ ...e, metadata: { ...e.metadata } }));
  }

  async listAllAuditEvents(): Promise<readonly AuditEventRecord[]> {
    return this.auditEvents.map(e => ({ ...e, metadata: { ...e.metadata } }));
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
    if (!this.users.has(input.userId)) {
      return false;
    }

    this.users.delete(input.userId);
    this.mockAccountsByUser.delete(input.userId);
    this.publicProfilesByUser.delete(input.userId);

    for (const [sessionId, session] of this.sessionsById.entries()) {
      if (session.userId === input.userId) {
        this.sessionsById.delete(sessionId);
        this.sessionIdByTokenHash.delete(session.tokenHash);
      }
    }

    for (let i = this.consentRecords.length - 1; i >= 0; i -= 1) {
      if (this.consentRecords[i]?.userId === input.userId) {
        this.consentRecords.splice(i, 1);
      }
    }

    for (let i = this.syncJobs.length - 1; i >= 0; i -= 1) {
      if (this.syncJobs[i]?.userId === input.userId) {
        this.syncJobs.splice(i, 1);
      }
    }

    for (let i = this.auditEvents.length - 1; i >= 0; i -= 1) {
      const ev = this.auditEvents[i];
      if (ev && ev.userId === input.userId) {
        this.auditEvents[i] = { ...ev, userId: null };
      }
    }

    await this.recordAuditEvent({
      id: input.auditEventId,
      userId: null,
      subjectRef: input.subjectRef,
      eventType: 'privacy.user_deleted',
      outcome: 'success',
      metadata: { cascaded: true },
      nowIso: input.nowIso,
    });

    return true;
  }
}
