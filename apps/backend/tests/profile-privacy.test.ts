import { afterEach, describe, expect, it } from 'vitest';
import { authHeader, createTestHarness, loginMockUser, type TestHarness } from './helpers.js';

describe('Consent, account link, sync, public profile & privacy', () => {
  let harness: TestHarness | undefined;

  afterEach(async () => {
    if (harness) {
      await harness.close();
      harness = undefined;
    }
  });

  it('enforces explicit consent before linking, syncing, and publishing', async () => {
    harness = createTestHarness({ disableLogger: true });
    const { sessionCookie } = await loginMockUser(harness.app);
    const headers = authHeader(sessionCookie);

    const linkDenied = await harness.app.inject({
      method: 'POST',
      url: '/account/link-mock',
      headers,
      payload: { personaId: 'fictional-duelist' },
    });
    expect(linkDenied.statusCode).toBe(403);
    expect(linkDenied.json<{ error: string }>().error).toBe('CONSENT_REQUIRED');

    const syncDenied = await harness.app.inject({
      method: 'POST',
      url: '/sync/jobs',
      headers,
      payload: { jobType: 'initial' },
    });
    expect(syncDenied.statusCode).toBe(403);

    const publishDenied = await harness.app.inject({
      method: 'POST',
      url: '/profile/publish',
      headers,
    });
    expect(publishDenied.statusCode).toBe(403);
  });

  it('rejects password or secret fields on mock account link and supports link/sync/unlink', async () => {
    harness = createTestHarness({ disableLogger: true });
    const { sessionCookie } = await loginMockUser(harness.app);
    const headers = authHeader(sessionCookie);

    await harness.app.inject({
      method: 'POST',
      url: '/consent',
      headers,
      payload: { scope: 'riot_account_link', granted: true },
    });
    await harness.app.inject({
      method: 'POST',
      url: '/consent',
      headers,
      payload: { scope: 'match_sync', granted: true },
    });

    const badLink = await harness.app.inject({
      method: 'POST',
      url: '/account/link-mock',
      headers,
      payload: { gameName: 'TestPlayer', tagLine: 'MOCK', password: 'should-be-rejected' },
    });
    expect(badLink.statusCode).toBe(400);

    const syncUnlinked = await harness.app.inject({
      method: 'POST',
      url: '/sync/jobs',
      headers,
      payload: { jobType: 'initial' },
    });
    expect(syncUnlinked.statusCode).toBe(409);

    const linkOk = await harness.app.inject({
      method: 'POST',
      url: '/account/link-mock',
      headers,
      payload: { gameName: 'DemoPlayer', tagLine: 'MOCK', region: 'americas', shard: 'na' },
    });
    expect(linkOk.statusCode).toBe(200);
    expect(linkOk.json<{ account: { isMock: boolean } }>().account.isMock).toBe(true);

    const syncOk = await harness.app.inject({
      method: 'POST',
      url: '/sync/jobs',
      headers,
      payload: { jobType: 'initial' },
    });
    expect(syncOk.statusCode).toBe(201);

    const listJobs = await harness.app.inject({
      method: 'GET',
      url: '/sync/jobs?limit=5',
      headers,
    });
    expect(listJobs.statusCode).toBe(200);
    expect(listJobs.json<{ jobs: unknown[] }>().jobs).toHaveLength(1);

    const unlinkOk = await harness.app.inject({
      method: 'DELETE',
      url: '/account/link',
      headers,
    });
    expect(unlinkOk.statusCode).toBe(200);
    expect(unlinkOk.json<{ removed: boolean }>().removed).toBe(true);
  });

  it('keeps public profiles private by default, filters fields strictly, and unpublishes instantly', async () => {
    harness = createTestHarness({ disableLogger: true });
    const userA = await loginMockUser(harness.app, 'fictional-duelist');
    const userB = await loginMockUser(harness.app, 'fictional-controller');

    const settingsA = await harness.app.inject({
      method: 'GET',
      url: '/profile/settings',
      headers: authHeader(userA.sessionCookie),
    });
    expect(settingsA.statusCode).toBe(200);
    const defaultProfile = settingsA.json<{
      profile: { slug: string; isPublished: boolean; visibility: Record<string, boolean> };
    }>().profile;
    expect(defaultProfile.isPublished).toBe(false);
    expect(Object.values(defaultProfile.visibility).every(v => v === false)).toBe(true);

    // Private profile returns 404 on /u/:slug
    const privateFetch = await harness.app.inject({
      method: 'GET',
      url: `/u/${defaultProfile.slug}`,
    });
    expect(privateFetch.statusCode).toBe(404);

    // Reserved slug rejected
    const reservedRes = await harness.app.inject({
      method: 'PUT',
      url: '/profile/settings',
      headers: authHeader(userA.sessionCookie),
      payload: { slug: 'admin' },
    });
    expect(reservedRes.statusCode).toBe(400);

    // Update slug + enable only kd & sensitivity
    const updateRes = await harness.app.inject({
      method: 'PUT',
      url: '/profile/settings',
      headers: authHeader(userA.sessionCookie),
      payload: {
        slug: 'sample-player-one',
        visibility: {
          showDisplayName: false,
          showRank: false,
          showKd: true,
          showWinRate: false,
          showMatchCount: false,
          showTopAgents: false,
          showTopMaps: false,
          showRecentMatches: false,
          showSensitivity: true,
        },
      },
    });
    expect(updateRes.statusCode).toBe(200);

    // Slug conflict for userB
    const conflictRes = await harness.app.inject({
      method: 'PUT',
      url: '/profile/settings',
      headers: authHeader(userB.sessionCookie),
      payload: { slug: 'sample-player-one' },
    });
    expect(conflictRes.statusCode).toBe(409);

    // Grant consent & publish
    await harness.app.inject({
      method: 'POST',
      url: '/consent',
      headers: authHeader(userA.sessionCookie),
      payload: { scope: 'public_profile', granted: true },
    });
    const publishRes = await harness.app.inject({
      method: 'POST',
      url: '/profile/publish',
      headers: authHeader(userA.sessionCookie),
    });
    expect(publishRes.statusCode).toBe(200);

    const publicRes = await harness.app.inject({
      method: 'GET',
      url: '/u/sample-player-one',
    });
    expect(publicRes.statusCode).toBe(200);
    const body = publicRes.json<Record<string, unknown>>();
    expect(body['isMock']).toBe(true);
    expect(body['sampleLabel']).toBe('FICTIONAL SAMPLE DATA');
    expect(body['kd']).toBe(1.18);
    expect(body['sensitivity']).toBeDefined();
    // Verify hidden fields are strictly omitted server-side
    expect(body['displayName']).toBeUndefined();
    expect(body['rank']).toBeUndefined();
    expect(body['winRatePct']).toBeUndefined();
    expect(body['matchCount']).toBeUndefined();
    expect(body['topAgents']).toBeUndefined();
    expect(body['topMaps']).toBeUndefined();
    expect(body['recentMatches']).toBeUndefined();

    // Instant unpublish -> 404 immediately
    const unpublishRes = await harness.app.inject({
      method: 'POST',
      url: '/profile/unpublish',
      headers: authHeader(userA.sessionCookie),
    });
    expect(unpublishRes.statusCode).toBe(200);

    const afterUnpublish = await harness.app.inject({
      method: 'GET',
      url: '/u/sample-player-one',
    });
    expect(afterUnpublish.statusCode).toBe(404);
  });

  it('exports user data without secrets and cascades deletion with pseudonymous audit event', async () => {
    harness = createTestHarness({ disableLogger: true });
    const { sessionCookie, userId } = await loginMockUser(harness.app);
    const headers = authHeader(sessionCookie);

    await harness.app.inject({
      method: 'POST',
      url: '/consent',
      headers,
      payload: { scope: 'riot_account_link', granted: true },
    });
    await harness.app.inject({
      method: 'POST',
      url: '/account/link-mock',
      headers,
      payload: { personaId: 'fictional-duelist' },
    });
    await harness.app.inject({
      method: 'PUT',
      url: '/profile/settings',
      headers,
      payload: { slug: 'export-delete-test' },
    });

    const exportRes = await harness.app.inject({
      method: 'GET',
      url: '/privacy/export',
      headers,
    });
    expect(exportRes.statusCode).toBe(200);
    expect(exportRes.headers['content-disposition']).toContain('attachment');
    expect(exportRes.body).not.toContain('tokenHash');
    expect(exportRes.body).not.toContain(sessionCookie);

    const exportData = exportRes.json<{
      data: {
        user: { id: string };
        mockRsoAccount: { isMock: boolean } | null;
        consentRecords: unknown[];
        publicProfile: { slug: string } | null;
      };
    }>().data;
    expect(exportData.user.id).toBe(userId);
    expect(exportData.mockRsoAccount?.isMock).toBe(true);
    expect(exportData.consentRecords.length).toBe(1);
    expect(exportData.publicProfile?.slug).toBe('export-delete-test');

    const deleteRes = await harness.app.inject({
      method: 'DELETE',
      url: '/privacy/delete',
      headers,
    });
    expect(deleteRes.statusCode).toBe(200);
    const deleteBody = deleteRes.json<{ deleted: boolean; auditRef: string }>();
    expect(deleteBody.deleted).toBe(true);
    expect(deleteBody.auditRef).toMatch(/^deleted:/);

    // Session invalidated and all user rows cascaded
    const meAfter = await harness.app.inject({ method: 'GET', url: '/auth/me', headers });
    expect(meAfter.statusCode).toBe(401);
    expect(await harness.repo.getUserById(userId)).toBeNull();
    expect(await harness.repo.getMockAccountByUserId(userId)).toBeNull();
    expect(await harness.repo.getPublicProfileByUserId(userId)).toBeNull();
    expect(await harness.repo.listConsentRecords(userId)).toHaveLength(0);

    // Audit event preserved pseudonymously with userId = null
    const allAudits = await harness.repo.listAllAuditEvents();
    const deleteAudit = allAudits.find(e => e.eventType === 'privacy.user_deleted');
    expect(deleteAudit).toBeDefined();
    expect(deleteAudit?.userId).toBeNull();
    expect(deleteAudit?.subjectRef).toBe(deleteBody.auditRef);
  });
});
