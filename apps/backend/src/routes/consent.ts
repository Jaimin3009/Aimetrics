import type { FastifyInstance } from 'fastify';
import {
  ALL_CONSENT_SCOPES,
  ConsentUpdateSchema,
  parseWithSchema,
  POLICY_VERSION,
} from '../schemas.js';
import { generateId } from '../security/crypto.js';
import type { RouteContext } from './types.js';

export function registerConsentRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/consent', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const [latest, history] = await Promise.all([
      ctx.repo.getLatestConsentMap(auth.user.id),
      ctx.repo.listConsentRecords(auth.user.id),
    ]);

    return reply.code(200).send({
      policyVersion: POLICY_VERSION,
      scopes: ALL_CONSENT_SCOPES.map(scope => ({
        scope,
        granted: latest[scope]?.granted ?? false,
        policyVersion: latest[scope]?.policyVersion ?? null,
        recordedAt: latest[scope]?.recordedAt ?? null,
      })),
      history,
    });
  });

  app.post('/consent', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const parsed = parseWithSchema(ConsentUpdateSchema, request.body ?? {});
    if (!parsed.ok) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.message,
      });
    }

    const nowIso = new Date(ctx.nowMs()).toISOString();
    const record = await ctx.repo.recordConsent({
      id: generateId(),
      userId: auth.user.id,
      scope: parsed.data.scope,
      granted: parsed.data.granted,
      policyVersion: parsed.data.policyVersion ?? POLICY_VERSION,
      nowIso,
    });

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'consent.updated',
      outcome: 'success',
      metadata: {
        scope: record.scope,
        granted: record.granted,
        policyVersion: record.policyVersion,
      },
      nowIso,
    });

    return reply.code(200).send({ record });
  });
}
