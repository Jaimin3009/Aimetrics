import { Writable } from 'node:stream';
import type { Pool } from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import { PostgresRepository } from '../src/repositories/postgresRepository.js';
import { authHeader, createTestHarness, loginMockUser, type TestHarness } from './helpers.js';

describe('Security, rate limiting, logging & Postgres repository', () => {
  let harness: TestHarness | undefined;

  afterEach(async () => {
    if (harness) {
      await harness.close();
      harness = undefined;
    }
  });

  it('enforces in-memory rate limiting and exempts /health', async () => {
    harness = createTestHarness({
      disableLogger: true,
      config: { rateLimitMax: 2, rateLimitWindowMs: 60_000 },
    });

    const health1 = await harness.app.inject({ method: 'GET', url: '/health' });
    const health2 = await harness.app.inject({ method: 'GET', url: '/health' });
    const health3 = await harness.app.inject({ method: 'GET', url: '/health' });
    expect(health1.statusCode).toBe(200);
    expect(health2.statusCode).toBe(200);
    expect(health3.statusCode).toBe(200);
    expect(health1.json<{ mode: string }>().mode).toBe('mock');

    const r1 = await harness.app.inject({ method: 'GET', url: '/u/does-not-exist' });
    const r2 = await harness.app.inject({ method: 'GET', url: '/u/does-not-exist' });
    const r3 = await harness.app.inject({ method: 'GET', url: '/u/does-not-exist' });

    expect(r1.statusCode).toBe(404);
    expect(r2.statusCode).toBe(404);
    expect(r3.statusCode).toBe(429);
    expect(r3.headers['retry-after']).toBeDefined();
    expect(r3.headers['x-ratelimit-remaining']).toBe('0');

    // Window resets after advancing clock
    harness.advanceMs(61_000);
    const r4 = await harness.app.inject({ method: 'GET', url: '/u/does-not-exist' });
    expect(r4.statusCode).toBe(404);
  });

  it('emits structured JSON logs without leaking tokens, cookies, states, or secrets', async () => {
    const chunks: string[] = [];
    const loggerStream = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(String(chunk));
        callback();
      },
    });

    harness = createTestHarness({ loggerStream });

    const { sessionCookie, csrfCookie, state } = await loginMockUser(harness.app);
    const meRes = await harness.app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: authHeader(sessionCookie),
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.headers['x-content-type-options']).toBe('nosniff');
    expect(meRes.headers['x-frame-options']).toBe('DENY');
    expect(meRes.headers['cache-control']).toBe('no-store');

    const allLogs = chunks.join('');
    expect(allLogs.length).toBeGreaterThan(0);
    // Validate JSON lines
    for (const line of allLogs.trim().split('\n')) {
      expect(() => JSON.parse(line)).not.toThrow();
    }

    expect(allLogs).not.toContain(sessionCookie);
    expect(allLogs).not.toContain(csrfCookie);
    expect(allLogs).not.toContain(state);
    expect(allLogs).not.toContain('mock-code-1234');
  });

  it('PostgresRepository runs parameterized cascade delete inside a transaction', async () => {
    const queries: { text: string; values?: readonly unknown[] }[] = [];
    const fakeClient = {
      async query(text: string, values?: readonly unknown[]) {
        queries.push(values ? { text, values } : { text });
        if (text.startsWith('DELETE FROM users')) {
          return { rowCount: 1, rows: [] };
        }
        return { rowCount: 1, rows: [] };
      },
      release() {
        // noop
      },
    };
    const fakePool = {
      async connect() {
        return fakeClient;
      },
      async query() {
        return { rowCount: 1, rows: [{ '?column?': 1 }] };
      },
    } as unknown as Pool;

    const repo = new PostgresRepository(fakePool);
    const ok = await repo.deleteUserCascade({
      userId: '00000000-0000-0000-0000-000000000001',
      auditEventId: '00000000-0000-0000-0000-000000000002',
      subjectRef: 'deleted:abcdef0123456789',
      nowIso: '2026-12-25T10:00:00.000Z',
    });

    expect(ok).toBe(true);
    expect(queries.map(q => q.text.trim().split(' ')[0])).toEqual([
      'BEGIN',
      'DELETE',
      'INSERT',
      'COMMIT',
    ]);
    expect(queries[1]?.values).toEqual(['00000000-0000-0000-0000-000000000001']);
    expect(queries[2]?.text).toContain('privacy.user_deleted');
  });
});
