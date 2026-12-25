import type {
  AuditOutcome,
  ConsentScope,
  PublicProfileVisibility,
  Region,
  Shard,
  SyncJobStatus,
  SyncJobType,
} from '../schemas.js';

export interface UserRecord {
  readonly id: string;
  readonly displayName: string;
  readonly isMock: true;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface OAuthStateRecord {
  readonly stateHash: string;
  readonly csrfHash: string;
  readonly redirectPath: string;
  readonly expiresAt: string;
  readonly consumedAt: string | null;
  readonly createdAt: string;
}

export interface MockRsoAccountRecord {
  readonly id: string;
  readonly userId: string;
  readonly mockSubject: string;
  readonly gameName: string;
  readonly tagLine: string;
  readonly region: Region;
  readonly shard: Shard;
  readonly isMock: true;
  readonly linkedAt: string;
  readonly updatedAt: string;
}

export interface AppSessionRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly expiresAt: string;
  readonly revokedAt: string | null;
  readonly createdAt: string;
  readonly lastSeenAt: string;
}

export interface ConsentRecord {
  readonly id: string;
  readonly userId: string;
  readonly scope: ConsentScope;
  readonly granted: boolean;
  readonly policyVersion: string;
  readonly recordedAt: string;
}

export interface SyncJobRecord {
  readonly id: string;
  readonly userId: string;
  readonly mockAccountId: string | null;
  readonly jobType: SyncJobType;
  readonly status: SyncJobStatus;
  readonly isMock: true;
  readonly matchesSynced: number;
  readonly errorCode: string | null;
  readonly requestedAt: string;
  readonly completedAt: string | null;
}

export interface PublicProfileRecord {
  readonly userId: string;
  readonly slug: string;
  readonly isPublished: boolean;
  readonly isMock: true;
  readonly visibility: PublicProfileVisibility;
  readonly publishedAt: string | null;
  readonly unpublishedAt: string | null;
  readonly updatedAt: string;
}

export interface AuditEventRecord {
  readonly id: string;
  readonly userId: string | null;
  readonly subjectRef: string | null;
  readonly eventType: string;
  readonly outcome: AuditOutcome;
  readonly metadata: Record<string, string | number | boolean | null>;
  readonly createdAt: string;
}

export interface UserDataExport {
  readonly user: UserRecord;
  readonly mockRsoAccount: MockRsoAccountRecord | null;
  readonly consentRecords: readonly ConsentRecord[];
  readonly syncJobs: readonly SyncJobRecord[];
  readonly publicProfile: PublicProfileRecord | null;
  readonly auditEvents: readonly AuditEventRecord[];
}

export class SlugConflictError extends Error {
  readonly code = 'SLUG_CONFLICT';
  constructor(slug: string) {
    super(`Profile slug "${slug}" is already in use.`);
    this.name = 'SlugConflictError';
  }
}

export interface BackendRepository {
  ping(): Promise<boolean>;

  createUser(input: { id: string; displayName: string; nowIso: string }): Promise<UserRecord>;
  getUserById(userId: string): Promise<UserRecord | null>;

  createOAuthState(input: {
    stateHash: string;
    csrfHash: string;
    redirectPath: string;
    expiresAt: string;
    nowIso: string;
  }): Promise<OAuthStateRecord>;
  consumeOAuthState(input: { stateHash: string; nowIso: string }): Promise<OAuthStateRecord | null>;

  createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    nowIso: string;
  }): Promise<AppSessionRecord>;
  getSessionByTokenHash(tokenHash: string): Promise<AppSessionRecord | null>;
  touchSession(sessionId: string, nowIso: string): Promise<void>;
  revokeSession(sessionId: string, nowIso: string): Promise<void>;

  getMockAccountByUserId(userId: string): Promise<MockRsoAccountRecord | null>;
  getMockAccountBySubject(mockSubject: string): Promise<MockRsoAccountRecord | null>;
  upsertMockAccount(input: {
    id: string;
    userId: string;
    mockSubject: string;
    gameName: string;
    tagLine: string;
    region: Region;
    shard: Shard;
    nowIso: string;
  }): Promise<MockRsoAccountRecord>;
  deleteMockAccountByUserId(userId: string): Promise<boolean>;

  recordConsent(input: {
    id: string;
    userId: string;
    scope: ConsentScope;
    granted: boolean;
    policyVersion: string;
    nowIso: string;
  }): Promise<ConsentRecord>;
  listConsentRecords(userId: string): Promise<readonly ConsentRecord[]>;
  getLatestConsentMap(userId: string): Promise<Record<ConsentScope, ConsentRecord | null>>;

  createSyncJob(input: {
    id: string;
    userId: string;
    mockAccountId: string | null;
    jobType: SyncJobType;
    status: SyncJobStatus;
    matchesSynced: number;
    errorCode: string | null;
    nowIso: string;
    completedAt: string | null;
  }): Promise<SyncJobRecord>;
  listSyncJobs(userId: string, limit: number): Promise<readonly SyncJobRecord[]>;

  getPublicProfileByUserId(userId: string): Promise<PublicProfileRecord | null>;
  getPublishedProfileBySlug(slug: string): Promise<PublicProfileRecord | null>;
  upsertPublicProfile(input: {
    userId: string;
    slug: string;
    isPublished: boolean;
    visibility: PublicProfileVisibility;
    publishedAt: string | null;
    unpublishedAt: string | null;
    nowIso: string;
  }): Promise<PublicProfileRecord>;

  recordAuditEvent(input: {
    id: string;
    userId: string | null;
    subjectRef: string | null;
    eventType: string;
    outcome: AuditOutcome;
    metadata: Record<string, string | number | boolean | null>;
    nowIso: string;
  }): Promise<AuditEventRecord>;
  listAuditEventsByUserId(userId: string, limit?: number): Promise<readonly AuditEventRecord[]>;

  exportUserData(userId: string): Promise<UserDataExport | null>;
  deleteUserCascade(input: {
    userId: string;
    auditEventId: string;
    subjectRef: string;
    nowIso: string;
  }): Promise<boolean>;
}
