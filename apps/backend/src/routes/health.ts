import type { FastifyInstance } from 'fastify';
import { MOCK_DISCLAIMER } from '../schemas.js';
import type { RouteContext } from './types.js';

export function registerHealthRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/health', async (_request, reply) => {
    let dbHealthy: boolean;
    try {
      dbHealthy = await ctx.repo.ping();
    } catch {
      dbHealthy = false;
    }

    const statusCode = dbHealthy ? 200 : 503;
    return reply.code(statusCode).send({
      status: dbHealthy ? 'ok' : 'degraded',
      mode: 'mock',
      mockOnly: true,
      db: dbHealthy ? 'ok' : 'error',
      disclaimer: MOCK_DISCLAIMER,
      timestamp: new Date(ctx.nowMs()).toISOString(),
    });
  });
}
