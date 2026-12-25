import type { FastifyInstance } from 'fastify';
import { MOCK_DISCLAIMER } from '../schemas.js';
import {
  generateId,
  hashSubjectForAudit,
  serializeClearCookie,
  SESSION_COOKIE_NAME,
} from '../security/crypto.js';
import type { RouteContext } from './types.js';

export function registerPrivacyRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/privacy/export', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const nowIso = new Date(ctx.nowMs()).toISOString();

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'privacy.export_requested',
      outcome: 'success',
      metadata: { isMock: true },
      nowIso,
    });

    const exported = await ctx.repo.exportUserData(auth.user.id);
    if (!exported) {
      return reply.code(404).send({
        error: 'USER_NOT_FOUND',
        message: 'User record could not be found.',
      });
    }

    reply.header('Content-Disposition', 'attachment; filename="valo-sens-lab-export.json"');
    reply.header('Cache-Control', 'no-store');

    return reply.code(200).send({
      exportedAt: nowIso,
      isMock: true,
      disclaimer: MOCK_DISCLAIMER,
      data: exported,
    });
  });

  app.delete('/privacy/delete', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const nowIso = new Date(ctx.nowMs()).toISOString();
    const subjectRef = hashSubjectForAudit(auth.user.id);

    const deleted = await ctx.repo.deleteUserCascade({
      userId: auth.user.id,
      auditEventId: generateId(),
      subjectRef,
      nowIso,
    });

    reply.header('Set-Cookie', serializeClearCookie(SESSION_COOKIE_NAME, ctx.config.cookieSecure));
    reply.header('Cache-Control', 'no-store');

    if (!deleted) {
      return reply.code(404).send({
        error: 'USER_NOT_FOUND',
        message: 'User record could not be found.',
      });
    }

    return reply.code(200).send({
      deleted: true,
      auditRef: subjectRef,
      deletedAt: nowIso,
    });
  });
}
