import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import type { Writable } from 'node:stream';
import { buildApp } from '../src/app.js';
import type { BackendConfig } from '../src/config.js';
import { MemoryRepository } from '../src/repositories/memoryRepository.js';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '../src/security/crypto.js';

export function makeTestConfig(overrides: Partial<BackendConfig> = {}): BackendConfig {
  return {
    nodeEnv: 'test',
    host: '127.0.0.1',
    port: 3001,
    logLevel: 'info',
    mockMode: true,
    databaseUrl: '',
    cookieSecure: false,
    sessionTtlSeconds: 3600,
    stateTtlSeconds: 300,
    allowedOrigin: null,
    rateLimitMax: 100,
    rateLimitWindowMs: 60000,
    ...overrides,
  };
}

export interface TestHarness {
  readonly app: FastifyInstance;
  readonly repo: MemoryRepository;
  readonly config: BackendConfig;
  getTimeMs(): number;
  advanceMs(deltaMs: number): void;
  close(): Promise<void>;
}

export function createTestHarness(options?: {
  config?: Partial<BackendConfig>;
  loggerStream?: Writable;
  disableLogger?: boolean;
}): TestHarness {
  let currentMs = Date.parse('2026-12-25T10:00:00.000Z');
  const repo = new MemoryRepository();
  const config = makeTestConfig(options?.config);
  const app = buildApp({
    config,
    repo,
    nowMs: () => currentMs,
    ...(options?.loggerStream ? { loggerStream: options.loggerStream } : {}),
    ...(options?.disableLogger !== undefined ? { disableLogger: options.disableLogger } : {}),
  });

  return {
    app,
    repo,
    config,
    getTimeMs: () => currentMs,
    advanceMs: deltaMs => {
      currentMs += deltaMs;
    },
    close: () => app.close(),
  };
}

export function extractCookie(res: LightMyRequestResponse, name: string): string | null {
  const raw = res.headers['set-cookie'];
  if (!raw) {
    return null;
  }
  const list = Array.isArray(raw) ? raw : [raw];
  for (const entry of list) {
    const firstPart = entry.split(';')[0] ?? '';
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0 && firstPart.slice(0, eqIdx).trim() === name) {
      return decodeURIComponent(firstPart.slice(eqIdx + 1));
    }
  }
  return null;
}

export async function loginMockUser(
  app: FastifyInstance,
  persona = 'fictional-duelist'
): Promise<{
  sessionCookie: string;
  userId: string;
  csrfCookie: string;
  state: string;
}> {
  const startRes = await app.inject({
    method: 'GET',
    url: '/auth/mock-rso/start?redirectPath=/tracker',
  });
  const csrfCookie = extractCookie(startRes, CSRF_COOKIE_NAME);
  if (!csrfCookie) {
    throw new Error('Expected CSRF cookie from /auth/mock-rso/start');
  }
  const startBody = startRes.json<{ state: string }>();

  const callbackRes = await app.inject({
    method: 'POST',
    url: '/auth/mock-rso/callback',
    headers: {
      cookie: `${CSRF_COOKIE_NAME}=${csrfCookie}`,
    },
    payload: {
      state: startBody.state,
      code: 'mock-code-1234',
      mockPersona: persona,
    },
  });

  if (callbackRes.statusCode !== 200) {
    throw new Error(
      `Expected 200 from callback, got ${callbackRes.statusCode}: ${callbackRes.body}`
    );
  }

  const sessionCookie = extractCookie(callbackRes, SESSION_COOKIE_NAME);
  if (!sessionCookie) {
    throw new Error('Expected session cookie from /auth/mock-rso/callback');
  }
  const callbackBody = callbackRes.json<{ user: { id: string } }>();

  return {
    sessionCookie,
    userId: callbackBody.user.id,
    csrfCookie,
    state: startBody.state,
  };
}

export function authHeader(sessionCookie: string): Record<string, string> {
  return { cookie: `${SESSION_COOKIE_NAME}=${sessionCookie}` };
}
