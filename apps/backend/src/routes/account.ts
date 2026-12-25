import type { FastifyInstance } from 'fastify';
import { MOCK_DISCLAIMER, MockAccountLinkSchema, parseWithSchema } from '../schemas.js';
import { generateId } from '../security/crypto.js';
import { resolveMockPersona } from '../services/mockRsoData.js';
import type { RouteContext } from './types.js';

export function registerAccountRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.post('/account/link-mock', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const parsed = parseWithSchema(MockAccountLinkSchema, request.body ?? {});
    if (!parsed.ok) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.message,
      });
    }

    const nowIso = new Date(ctx.nowMs()).toISOString();
    const consents = await ctx.repo.getLatestConsentMap(auth.user.id);
    if (!consents.riot_account_link?.granted) {
      await ctx.repo.recordAuditEvent({
        id: generateId(),
        userId: auth.user.id,
        subjectRef: null,
        eventType: 'account.link_mock',
        outcome: 'denied',
        metadata: { reason: 'missing_consent_riot_account_link' },
        nowIso,
      });
      return reply.code(403).send({
        error: 'CONSENT_REQUIRED',
        requiredScope: 'riot_account_link',
        message: 'Explicit consent for "riot_account_link" is required before linking an account.',
      });
    }

    const persona = resolveMockPersona(parsed.data.personaId);
    const mockSubject = `mock-rso:${persona.personaId}:${auth.user.id}`;
    const account = await ctx.repo.upsertMockAccount({
      id: generateId(),
      userId: auth.user.id,
      mockSubject,
      gameName: parsed.data.gameName ?? persona.gameName,
      tagLine: parsed.data.tagLine ?? persona.tagLine,
      region: parsed.data.region ?? persona.region,
      shard: parsed.data.shard ?? persona.shard,
      nowIso,
    });

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'account.link_mock',
      outcome: 'success',
      metadata: { isMock: true, region: account.region, shard: account.shard },
      nowIso,
    });

    return reply.code(200).send({
      isMock: true,
      sampleLabel: 'FICTIONAL SAMPLE DATA',
      disclaimer: MOCK_DISCLAIMER,
      account,
    });
  });

  app.delete('/account/link', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const nowIso = new Date(ctx.nowMs()).toISOString();
    const deleted = await ctx.repo.deleteMockAccountByUserId(auth.user.id);

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'account.unlink',
      outcome: 'success',
      metadata: { removed: deleted },
      nowIso,
    });

    return reply.code(200).send({ ok: true, removed: deleted });
  });
}
