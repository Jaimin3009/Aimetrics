import { afterEach, describe, expect, it } from 'vitest';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '../src/security/crypto.js';
import { authHeader, createTestHarness, extractCookie, type TestHarness } from './helpers.js';

describe('Mock-RSO auth flow', () => {
  let harness: TestHarness | undefined;

  afterEach(async () => {
    if (harness) {
      await harness.close();
      harness = undefined;
    }
  });

  it('completes start -> callback -> /auth/me -> logout cleanly with mock notice', async () => {
    harness = createTestHarness({ disableLogger: true });

    const startRes = await harness.app.inject({
      method: 'GET',
      url: '/auth/mock-rso/start?redirectPath=/tracker',
    });
    expect(startRes.statusCode).toBe(200);
    const startBody = startRes.json<{ isMock: boolean; label: string; state: string }>();
    expect(startBody.isMock).toBe(true);
    expect(startBody.label).toContain('MOCK');
    expect(startBody.label).toContain('FICTIONAL');

    const csrfCookie = extractCookie(startRes, CSRF_COOKIE_NAME);
    expect(csrfCookie).toBeTruthy();

    const callbackRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/mock-rso/callback',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${csrfCookie}` },
      payload: {
        state: startBody.state,
        code: 'mock-auth-code',
      },
    });
    expect(callbackRes.statusCode).toBe(200);
    const callbackBody = callbackRes.json<{
      isMock: boolean;
      redirectPath: string;
      user: { id: string; isMock: boolean };
    }>();
    expect(callbackBody.isMock).toBe(true);
    expect(callbackBody.redirectPath).toBe('/tracker');

    const sessionCookie = extractCookie(callbackRes, SESSION_COOKIE_NAME);
    expect(sessionCookie).toBeTruthy();

    const meRes = await harness.app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: authHeader(sessionCookie!),
    });
    expect(meRes.statusCode).toBe(200);
    const meRaw = meRes.body;
    expect(meRaw).not.toContain('tokenHash');
    expect(meRaw).not.toContain(sessionCookie!);
    expect(meRes.json<{ user: { id: string } }>().user.id).toBe(callbackBody.user.id);

    const logoutRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: authHeader(sessionCookie!),
    });
    expect(logoutRes.statusCode).toBe(200);

    const afterLogout = await harness.app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: authHeader(sessionCookie!),
    });
    expect(afterLogout.statusCode).toBe(401);
  });

  it('supports GET callback with valid state and CSRF cookie', async () => {
    harness = createTestHarness({ disableLogger: true });

    const startRes = await harness.app.inject({ method: 'GET', url: '/auth/mock-rso/start' });
    const csrfCookie = extractCookie(startRes, CSRF_COOKIE_NAME);
    const { state } = startRes.json<{ state: string }>();

    const cbRes = await harness.app.inject({
      method: 'GET',
      url: `/auth/mock-rso/callback?state=${encodeURIComponent(state)}&code=mock-get-code`,
      headers: { cookie: `${CSRF_COOKIE_NAME}=${csrfCookie}` },
    });
    expect(cbRes.statusCode).toBe(200);
    expect(extractCookie(cbRes, SESSION_COOKIE_NAME)).toBeTruthy();
  });

  it('rejects callback when CSRF cookie is missing or mismatched', async () => {
    harness = createTestHarness({ disableLogger: true });

    const startRes = await harness.app.inject({ method: 'GET', url: '/auth/mock-rso/start' });
    const { state } = startRes.json<{ state: string }>();

    const missingCookieRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/mock-rso/callback',
      payload: { state, code: 'mock-code' },
    });
    expect(missingCookieRes.statusCode).toBe(403);
    expect(missingCookieRes.json<{ error: string }>().error).toBe('CSRF_MISMATCH');

    const wrongCookieRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/mock-rso/callback',
      headers: { cookie: `${CSRF_COOKIE_NAME}=not-the-right-nonce` },
      payload: { state, code: 'mock-code' },
    });
    expect(wrongCookieRes.statusCode).toBe(403);
    expect(wrongCookieRes.json<{ error: string }>().error).toBe('CSRF_MISMATCH');
  });

  it('rejects expired and reused OAuth state tokens', async () => {
    harness = createTestHarness({
      disableLogger: true,
      config: { stateTtlSeconds: 60 },
    });

    const startRes1 = await harness.app.inject({ method: 'GET', url: '/auth/mock-rso/start' });
    const csrf1 = extractCookie(startRes1, CSRF_COOKIE_NAME)!;
    const { state: state1 } = startRes1.json<{ state: string }>();

    harness.advanceMs(61_000);
    const expiredRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/mock-rso/callback',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${csrf1}` },
      payload: { state: state1, code: 'mock-code' },
    });
    expect(expiredRes.statusCode).toBe(403);
    expect(expiredRes.json<{ error: string }>().error).toBe('INVALID_STATE');

    const startRes2 = await harness.app.inject({ method: 'GET', url: '/auth/mock-rso/start' });
    const csrf2 = extractCookie(startRes2, CSRF_COOKIE_NAME)!;
    const { state: state2 } = startRes2.json<{ state: string }>();

    const okRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/mock-rso/callback',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${csrf2}` },
      payload: { state: state2, code: 'mock-code' },
    });
    expect(okRes.statusCode).toBe(200);

    const replayRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/mock-rso/callback',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${csrf2}` },
      payload: { state: state2, code: 'mock-code' },
    });
    expect(replayRes.statusCode).toBe(403);
    expect(replayRes.json<{ error: string }>().error).toBe('INVALID_STATE');
  });

  it('rejects expired sessions', async () => {
    harness = createTestHarness({
      disableLogger: true,
      config: { sessionTtlSeconds: 120 },
    });

    const startRes = await harness.app.inject({ method: 'GET', url: '/auth/mock-rso/start' });
    const csrf = extractCookie(startRes, CSRF_COOKIE_NAME)!;
    const { state } = startRes.json<{ state: string }>();
    const cbRes = await harness.app.inject({
      method: 'POST',
      url: '/auth/mock-rso/callback',
      headers: { cookie: `${CSRF_COOKIE_NAME}=${csrf}` },
      payload: { state, code: 'mock-code' },
    });
    const session = extractCookie(cbRes, SESSION_COOKIE_NAME)!;

    harness.advanceMs(121_000);
    const meRes = await harness.app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: authHeader(session),
    });
    expect(meRes.statusCode).toBe(401);
    expect(meRes.json<{ error: string }>().error).toBe('SESSION_EXPIRED');
  });
});
