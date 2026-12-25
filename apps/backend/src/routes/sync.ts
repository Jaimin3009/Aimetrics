import type { FastifyInstance } from 'fastify';
import {
  MOCK_DISCLAIMER,
  parseWithSchema,
  SyncJobCreateSchema,
  SyncJobListQuerySchema,
} from '../schemas.js';
import { generateId } from '../security/crypto.js';
import type { RouteContext } from './types.js';

export function registerSyncRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.post('/sync/jobs', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const parsed = parseWithSchema(SyncJobCreateSchema, request.body ?? {});
    if (!parsed.ok) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.message,
      });
    }

    const nowIso = new Date(ctx.nowMs()).toISOString();
    const consents = await ctx.repo.getLatestConsentMap(auth.user.id);
    if (!consents.match_sync?.granted) {
      await ctx.repo.recordAuditEvent({
        id: generateId(),
        userId: auth.user.id,
        subjectRef: null,
        eventType: 'sync.job_created',
        outcome: 'denied',
        metadata: { reason: 'missing_consent_match_sync' },
        nowIso,
      });
      return reply.code(403).send({
        error: 'CONSENT_REQUIRED',
        requiredScope: 'match_sync',
        message: 'Explicit consent for "match_sync" is required before creating a sync job.',
      });
    }

    const linkedAccount = await ctx.repo.getMockAccountByUserId(auth.user.id);
    if (!linkedAccount) {
      return reply.code(409).send({
        error: 'ACCOUNT_NOT_LINKED',
        message: 'Link a mock account before running a sync job.',
      });
    }

    const mockMatchesSynced = parsed.data.jobType === 'initial' ? 5 : 2;
    const job = await ctx.repo.createSyncJob({
      id: generateId(),
      userId: auth.user.id,
      mockAccountId: linkedAccount.id,
      jobType: parsed.data.jobType,
      status: 'completed',
      matchesSynced: mockMatchesSynced,
      errorCode: null,
      nowIso,
      completedAt: nowIso,
    });

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'sync.job_created',
      outcome: 'success',
      metadata: {
        jobId: job.id,
        jobType: job.jobType,
        matchesSynced: job.matchesSynced,
        isMock: true,
      },
      nowIso,
    });

    return reply.code(201).send({
      isMock: true,
      sampleLabel: 'FICTIONAL SAMPLE DATA',
      disclaimer: MOCK_DISCLAIMER,
      job,
    });
  });

  app.get('/sync/jobs', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const parsed = parseWithSchema(SyncJobListQuerySchema, request.query ?? {});
    if (!parsed.ok) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.message,
      });
    }

    const limit = parsed.data.limit ?? 20;
    const jobs = await ctx.repo.listSyncJobs(auth.user.id, limit);

    return reply.code(200).send({
      isMock: true,
      sampleLabel: 'FICTIONAL SAMPLE DATA',
      jobs,
    });
  });
}
