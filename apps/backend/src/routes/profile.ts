import type { FastifyInstance } from 'fastify';
import { SlugConflictError } from '../repositories/types.js';
import type { PublicProfileRecord } from '../repositories/types.js';
import {
  DEFAULT_VISIBILITY,
  MOCK_DISCLAIMER,
  parseWithSchema,
  ProfileSettingsUpdateSchema,
  PublicSlugParamsSchema,
} from '../schemas.js';
import { generateId } from '../security/crypto.js';
import { applyVisibilityFilter, buildFictionalSnapshot } from '../services/mockRsoData.js';
import type { RouteContext } from './types.js';

function defaultSlugForUser(userId: string): string {
  return `player-${userId.replaceAll('-', '').slice(0, 12).toLowerCase()}`;
}

async function getOrInitProfile(ctx: RouteContext, userId: string): Promise<PublicProfileRecord> {
  const existing = await ctx.repo.getPublicProfileByUserId(userId);
  if (existing) {
    return existing;
  }
  const nowIso = new Date(ctx.nowMs()).toISOString();
  return ctx.repo.upsertPublicProfile({
    userId,
    slug: defaultSlugForUser(userId),
    isPublished: false,
    visibility: { ...DEFAULT_VISIBILITY },
    publishedAt: null,
    unpublishedAt: null,
    nowIso,
  });
}

export function registerProfileRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/profile/settings', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const profile = await getOrInitProfile(ctx, auth.user.id);
    const snapshot = buildFictionalSnapshot(auth.user.displayName);
    const preview = applyVisibilityFilter(
      profile.slug,
      profile.publishedAt,
      profile.visibility,
      snapshot
    );

    return reply.code(200).send({
      isMock: true,
      disclaimer: MOCK_DISCLAIMER,
      profile,
      preview,
    });
  });

  app.put('/profile/settings', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const parsed = parseWithSchema(ProfileSettingsUpdateSchema, request.body ?? {});
    if (!parsed.ok) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.message,
      });
    }

    const current = await getOrInitProfile(ctx, auth.user.id);
    const nowIso = new Date(ctx.nowMs()).toISOString();

    try {
      const updated = await ctx.repo.upsertPublicProfile({
        userId: auth.user.id,
        slug: parsed.data.slug ?? current.slug,
        isPublished: current.isPublished,
        visibility: parsed.data.visibility ?? current.visibility,
        publishedAt: current.publishedAt,
        unpublishedAt: current.unpublishedAt,
        nowIso,
      });

      await ctx.repo.recordAuditEvent({
        id: generateId(),
        userId: auth.user.id,
        subjectRef: null,
        eventType: 'profile.settings_updated',
        outcome: 'success',
        metadata: { slug: updated.slug, isPublished: updated.isPublished },
        nowIso,
      });

      const preview = applyVisibilityFilter(
        updated.slug,
        updated.publishedAt,
        updated.visibility,
        buildFictionalSnapshot(auth.user.displayName)
      );

      return reply.code(200).send({
        isMock: true,
        disclaimer: MOCK_DISCLAIMER,
        profile: updated,
        preview,
      });
    } catch (err) {
      if (err instanceof SlugConflictError) {
        return reply.code(409).send({
          error: 'SLUG_CONFLICT',
          message: err.message,
        });
      }
      throw err;
    }
  });

  app.post('/profile/publish', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const nowIso = new Date(ctx.nowMs()).toISOString();
    const consents = await ctx.repo.getLatestConsentMap(auth.user.id);

    if (!consents.public_profile?.granted) {
      await ctx.repo.recordAuditEvent({
        id: generateId(),
        userId: auth.user.id,
        subjectRef: null,
        eventType: 'profile.publish',
        outcome: 'denied',
        metadata: { reason: 'missing_consent_public_profile' },
        nowIso,
      });
      return reply.code(403).send({
        error: 'CONSENT_REQUIRED',
        requiredScope: 'public_profile',
        message: 'Explicit consent for "public_profile" is required before publishing.',
      });
    }

    const current = await getOrInitProfile(ctx, auth.user.id);
    const updated = await ctx.repo.upsertPublicProfile({
      userId: auth.user.id,
      slug: current.slug,
      isPublished: true,
      visibility: current.visibility,
      publishedAt: nowIso,
      unpublishedAt: current.unpublishedAt,
      nowIso,
    });

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'profile.published',
      outcome: 'success',
      metadata: { slug: updated.slug },
      nowIso,
    });

    const preview = applyVisibilityFilter(
      updated.slug,
      updated.publishedAt,
      updated.visibility,
      buildFictionalSnapshot(auth.user.displayName)
    );

    return reply.code(200).send({
      isMock: true,
      disclaimer: MOCK_DISCLAIMER,
      profile: updated,
      preview,
      publicUrl: `/u/${updated.slug}`,
    });
  });

  app.post('/profile/unpublish', { preHandler: ctx.requireAuth }, async (request, reply) => {
    const auth = request.auth!;
    const nowIso = new Date(ctx.nowMs()).toISOString();
    const current = await getOrInitProfile(ctx, auth.user.id);

    const updated = await ctx.repo.upsertPublicProfile({
      userId: auth.user.id,
      slug: current.slug,
      isPublished: false,
      visibility: current.visibility,
      publishedAt: current.publishedAt,
      unpublishedAt: nowIso,
      nowIso,
    });

    await ctx.repo.recordAuditEvent({
      id: generateId(),
      userId: auth.user.id,
      subjectRef: null,
      eventType: 'profile.unpublished',
      outcome: 'success',
      metadata: { slug: updated.slug },
      nowIso,
    });

    return reply.code(200).send({
      isMock: true,
      profile: updated,
    });
  });

  app.get('/u/:slug', async (request, reply) => {
    const parsed = parseWithSchema(PublicSlugParamsSchema, request.params ?? {});
    if (!parsed.ok) {
      return reply.code(404).send({
        error: 'PROFILE_NOT_FOUND',
        message: 'Public profile not found.',
      });
    }

    const profile = await ctx.repo.getPublishedProfileBySlug(parsed.data.slug);
    if (!profile) {
      return reply.code(404).send({
        error: 'PROFILE_NOT_FOUND',
        message: 'Public profile not found.',
      });
    }

    const user = await ctx.repo.getUserById(profile.userId);
    if (!user) {
      return reply.code(404).send({
        error: 'PROFILE_NOT_FOUND',
        message: 'Public profile not found.',
      });
    }

    const filtered = applyVisibilityFilter(
      profile.slug,
      profile.publishedAt,
      profile.visibility,
      buildFictionalSnapshot(user.displayName)
    );

    return reply.code(200).send({
      ...filtered,
      disclaimer: MOCK_DISCLAIMER,
    });
  });
}
