import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppSessionRecord, BackendRepository, UserRecord } from '../repositories/types.js';
import { hashToken, parseCookies, SESSION_COOKIE_NAME } from '../security/crypto.js';

export interface AuthContext {
  readonly session: AppSessionRecord;
  readonly user: UserRecord;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}

export function extractSessionToken(request: FastifyRequest): string | null {
  const cookies = parseCookies(request.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = request.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }
  return null;
}

export function createRequireAuth(repo: BackendRepository, nowMs: () => number) {
  return async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const rawToken = extractSessionToken(request);
    if (!rawToken) {
      await reply.code(401).send({
        error: 'UNAUTHENTICATED',
        message: 'Valid session required.',
      });
      return;
    }

    const tokenHash = hashToken(rawToken);
    const session = await repo.getSessionByTokenHash(tokenHash);
    if (!session || session.revokedAt !== null) {
      await reply.code(401).send({
        error: 'UNAUTHENTICATED',
        message: 'Session is invalid or has been revoked.',
      });
      return;
    }

    const now = nowMs();
    if (Date.parse(session.expiresAt) <= now) {
      await reply.code(401).send({
        error: 'SESSION_EXPIRED',
        message: 'Session has expired. Please sign in again.',
      });
      return;
    }

    const user = await repo.getUserById(session.userId);
    if (!user) {
      await reply.code(401).send({
        error: 'UNAUTHENTICATED',
        message: 'Session user no longer exists.',
      });
      return;
    }

    await repo.touchSession(session.id, new Date(now).toISOString());
    request.auth = { session, user };
  };
}
