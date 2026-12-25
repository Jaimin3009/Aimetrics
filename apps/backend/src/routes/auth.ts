import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  MOCK_DISCLAIMER,
  MockCallbackSchema,
  MockStartQuerySchema,
  parseWithSchema,
} from '../schemas.js';
import {
  CSRF_COOKIE_NAME,
  generateId,
  generateOpaqueToken,
  hashToken,
  parseCookies,
  serializeClearCookie,
  serializeCookie,
  SESSION_COOKIE_NAME,
  timingSafeEqualHex,
} from '../security/crypto.js';
import { resolveMockPersona } from '../services/mockRsoData.js';
import type { RouteContext } from './types.js';

async function handleMockCallback(
  request: FastifyRequest,
  reply: FastifyReply,
  ctx: RouteContext,
  rawInput: unknown
): Promise<unknown> {
  const parsed = parseWithSchema(MockCallbackSchema, rawInput);
  if (!parsed.ok) {
    return reply.code(400).send({
      error: 'VALIDATION_ERROR',
      message: parsed.message,
    });
  }

  const now = ctx.nowMs();
  const nowIso = new Date(now).toISOString();
  const cookies = parseCookies(request.headers.cookie);
  const csrfCookie = cookies[CSRF_COOKIE_NAME];

  // Clear single-use CSRF cookie regardless of outcome.
  reply.header('Set-Cookie', serializeClearCookie(CSRF_COOKIE_NAME, ctx.config.cookieSecure));

  if (!csrfCookie || csrfCookie.length === 0) {
    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: null,
      subjectRef: null,
      eventType: 'auth.mock_rso_callback',
      outcome: 'denied',
      metadata: { reason: 'missing_csrf_cookie' },
      nowIso,
    });
    return reply.code(403).send({
      error: 'CSRF_MISMATCH',
      message: 'Missing CSRF cookie for mock-RSO callback.',
    });
  }

  const stateHash = hashToken(parsed.data.state);
  const consumed = await ctx.repo.consumeOAuthState({ stateHash, nowIso });
  if (!consumed) {
    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: null,
      subjectRef: null,
      eventType: 'auth.mock_rso_callback',
      outcome: 'denied',
      metadata: { reason: 'invalid_or_expired_state' },
      nowIso,
    });
    return reply.code(403).send({
      error: 'INVALID_STATE',
      message: 'OAuth state is invalid, expired, or already used.',
    });
  }

  const csrfHash = hashToken(csrfCookie);
  if (!timingSafeEqualHex(csrfHash, consumed.csrfHash)) {
    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: null,
      subjectRef: null,
      eventType: 'auth.mock_rso_callback',
      outcome: 'denied',
      metadata: { reason: 'csrf_token_mismatch' },
      nowIso,
    });
    return reply.code(403).send({
      error: 'CSRF_MISMATCH',
      message: 'CSRF token does not match the initiated mock-RSO flow.',
    });
  }

  const persona = resolveMockPersona(parsed.data.mockPersona);
  const user = await ctx.repo.createUser({
    id: generateId(),
    displayName: persona.displayName,
    nowIso,
  });

  const rawSessionToken = generateOpaqueToken(32);
  const sessionTokenHash = hashToken(rawSessionToken);
  const expiresAt = new Date(now + ctx.config.sessionTtlSeconds * 1000).toISOString();

  const session = await ctx.repo.createSession({
    id: generateId(),
    userId: user.id,
    tokenHash: sessionTokenHash,
    expiresAt,
    nowIso,
  });

  await ctx.repo.recordAuditEvent({
    id: generateId(),
    userId: user.id,
    subjectRef: null,
    eventType: 'auth.mock_rso_login',
    outcome: 'success',
    metadata: { isMock: true, sessionId: session.id },
    nowIso,
  });

  reply.header('Set-Cookie', [
    serializeClearCookie(CSRF_COOKIE_NAME, ctx.config.cookieSecure),
    serializeCookie(SESSION_COOKIE_NAME, rawSessionToken, {
      maxAgeSeconds: ctx.config.sessionTtlSeconds,
      secure: ctx.config.cookieSecure,
      sameSite: 'Lax',
      path: '/',
    }),
  ]);

  return reply.code(200).send({
    isMock: true,
    notice: 'FICTIONAL MOCK SESSION — NOT RIOT SIGN ON',
    disclaimer: MOCK_DISCLAIMER,
    redirectPath: consumed.redirectPath,
    user: {
      id: user.id,
      displayName: user.displayName,
      isMock: true,
      createdAt: user.createdAt,
    },
    session: {
      id: session.id,
      expiresAt: session.expiresAt,
    },
  });
}

export function registerAuthRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/auth/mock-rso/start', async (request, reply) => {
    const parsed = parseWithSchema(MockStartQuerySchema, request.query ?? {});
    if (!parsed.ok) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.message,
      });
    }

    const now = ctx.nowMs();
    const nowIso = new Date(now).toISOString();
    const expiresAt = new Date(now + ctx.config.stateTtlSeconds * 1000).toISOString();
    const redirectPath = parsed.data.redirectPath ?? '/';

    const state = generateOpaqueToken(32);
    const csrfNonce = generateOpaqueToken(32);

    await ctx.repo.createOAuthState({
      stateHash: hashToken(state),
      csrfHash: hashToken(csrfNonce),
      redirectPath,
      expiresAt,
      nowIso,
    });

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: null,
      subjectRef: null,
      eventType: 'auth.mock_rso_start',
      outcome: 'success',
      metadata: { isMock: true },
      nowIso,
    });

    reply.header(
      'Set-Cookie',
      serializeCookie(CSRF_COOKIE_NAME, csrfNonce, {
        maxAgeSeconds: ctx.config.stateTtlSeconds,
        secure: ctx.config.cookieSecure,
        sameSite: 'Lax',
        path: '/',
      })
    );

    return reply.code(200).send({
      isMock: true,
      label: 'MOCK / FICTIONAL AUTHENTICATION — NOT RIOT GAMES',
      disclaimer: MOCK_DISCLAIMER,
      state,
      expiresAt,
      mockCallbackUrl: `/auth/mock-rso/callback?state=${encodeURIComponent(state)}&code=mock-demo-code`,
      warning: 'This endpoint does NOT connect to Riot Sign On and never asks for a Riot password.',
    });
  });

  app.get('/auth/mock-rso/callback', async (request, reply) => {
    return handleMockCallback(request, reply, ctx, request.query ?? {});
  });

  app.post('/auth/mock-rso/callback', async (request, reply) => {
    return handleMockCallback(request, reply, ctx, request.body ?? {});
  });

  app.post('/auth/logout', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const nowIso = new Date(ctx.nowMs()).toISOString();

    await ctx.repo.revokeSession(auth.session.id, nowIso);
    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'auth.logout',
      outcome: 'success',
      metadata: { sessionId: auth.session.id },
      nowIso,
    });

    reply.header('Set-Cookie', serializeClearCookie(SESSION_COOKIE_NAME, ctx.config.cookieSecure));
    return reply.code(200).send({ ok: true });
  });

  app.get('/auth/me', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const [mockAccount, consentMap] = await Promise.all([
      ctx.repo.getMockAccountByUserId(auth.user.id),
      ctx.repo.getLatestConsentMap(auth.user.id),
    ]);

    return reply.code(200).send({
      isMock: true,
      disclaimer: MOCK_DISCLAIMER,
      user: {
        id: auth.user.id,
        displayName: auth.user.displayName,
        isMock: true,
        createdAt: auth.user.createdAt,
      },
      session: {
        id: auth.session.id,
        expiresAt: auth.session.expiresAt,
        createdAt: auth.session.createdAt,
      },
      linkedAccount: mockAccount
        ? {
            id: mockAccount.id,
            gameName: mockAccount.gameName,
            tagLine: mockAccount.tagLine,
            region: mockAccount.region,
            shard: mockAccount.shard,
            isMock: true,
            linkedAt: mockAccount.linkedAt,
          }
        : null,
      consents: {
        riot_account_link: consentMap.riot_account_link?.granted ?? false,
        match_sync: consentMap.match_sync?.granted ?? false,
        public_profile: consentMap.public_profile?.granted ?? false,
      },
    });
  });
}
