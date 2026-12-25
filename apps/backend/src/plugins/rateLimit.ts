import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

export interface RateLimitOptions {
  readonly max: number;
  readonly windowMs: number;
  readonly nowMs: () => number;
  readonly exemptPaths?: readonly string[];
}

interface Bucket {
  count: number;
  resetAtMs: number;
}

export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): void {
  const buckets = new Map<string, Bucket>();
  const exempt = new Set(options.exemptPaths ?? ['/health']);

  app.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    const pathname = request.url.split('?')[0] ?? request.url;
    if (exempt.has(pathname)) {
      return;
    }

    const now = options.nowMs();
    const key = request.ip || 'unknown';

    // Periodic lazy prune when map grows large.
    if (buckets.size > 5000) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAtMs <= now) {
          buckets.delete(k);
        }
      }
    }

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAtMs <= now) {
      bucket = { count: 0, resetAtMs: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, options.max - bucket.count);
    const resetSeconds = Math.ceil(Math.max(0, bucket.resetAtMs - now) / 1000);

    reply.header('X-RateLimit-Limit', String(options.max));
    reply.header('X-RateLimit-Remaining', String(remaining));
    reply.header('X-RateLimit-Reset', String(Math.ceil(bucket.resetAtMs / 1000)));

    if (bucket.count > options.max) {
      reply.header('Retry-After', String(Math.max(1, resetSeconds)));
      await reply.code(429).send({
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please retry after the indicated interval.',
        retryAfterSeconds: Math.max(1, resetSeconds),
      });
    }
  });
}
