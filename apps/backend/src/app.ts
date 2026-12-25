import type { Writable } from 'node:stream';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import type { BackendConfig } from './config.js';
import { createRequireAuth } from './plugins/auth.js';
import { registerRateLimit } from './plugins/rateLimit.js';
import type { BackendRepository } from './repositories/types.js';
import { registerAccountRoutes } from './routes/account.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerConsentRoutes } from './routes/consent.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerPrivacyRoutes } from './routes/privacy.js';
import { registerProfileRoutes } from './routes/profile.js';
import { registerSyncRoutes } from './routes/sync.js';
import type { RouteContext } from './routes/types.js';

export interface BuildAppOptions {
  readonly config: BackendConfig;
  readonly repo: BackendRepository;
  readonly nowMs?: () => number;
  readonly loggerStream?: Writable;
  readonly disableLogger?: boolean;
}

function sanitizeUrlForLog(rawUrl: string): string {
  const qIdx = rawUrl.indexOf('?');
  if (qIdx === -1) {
    return rawUrl;
  }
  return `${rawUrl.slice(0, qIdx)}?[REDACTED]`;
}

export function buildApp(options: BuildAppOptions): FastifyInstance {
  const nowMs = options.nowMs ?? (() => Date.now());
  const loggerConfig = options.disableLogger
    ? false
    : {
        level: options.config.logLevel,
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]',
            '*.token',
            '*.tokenHash',
            '*.csrfNonce',
            '*.state',
            '*.code',
            '*.password',
            '*.secret',
            '*.apiKey',
          ],
          censor: '[REDACTED]',
        },
        serializers: {
          req(request: { method: string; url: string; host: string; ip: string }) {
            return {
              method: request.method,
              url: sanitizeUrlForLog(request.url),
              remoteAddress: request.ip,
            };
          },
          res(reply: { statusCode: number }) {
            return {
              statusCode: reply.statusCode,
            };
          },
        },
        ...(options.loggerStream ? { stream: options.loggerStream } : {}),
      };

  const app = Fastify({
    logger: loggerConfig,
    trustProxy: false,
    bodyLimit: 65536,
  });

  app.decorateRequest('auth', null);

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('Cross-Origin-Resource-Policy', 'same-origin');

    const pathname = request.url.split('?')[0] ?? request.url;
    if (pathname.startsWith('/auth/') || pathname.startsWith('/privacy/')) {
      reply.header('Cache-Control', 'no-store');
    }

    if (options.config.allowedOrigin) {
      const origin = request.headers.origin;
      if (origin === options.config.allowedOrigin) {
        reply.header('Access-Control-Allow-Origin', origin);
        reply.header('Access-Control-Allow-Credentials', 'true');
        reply.header('Vary', 'Origin');
      }
    }

    return payload;
  });

  if (options.config.allowedOrigin) {
    app.options('/*', async (request, reply) => {
      const origin = request.headers.origin;
      if (origin === options.config.allowedOrigin) {
        reply.header('Access-Control-Allow-Origin', origin);
        reply.header('Access-Control-Allow-Credentials', 'true');
        reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
        reply.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
        reply.header('Vary', 'Origin');
      }
      return reply.code(204).send();
    });
  }

  registerRateLimit(app, {
    max: options.config.rateLimitMax,
    windowMs: options.config.rateLimitWindowMs,
    nowMs,
    exemptPaths: ['/health'],
  });

  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;

    if (statusCode >= 500) {
      request.log.error(
        { errName: error instanceof Error ? error.name : 'UnknownError', statusCode },
        'Unhandled server error'
      );
      return reply.code(500).send({
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      });
    }

    return reply.code(statusCode).send({
      error: 'REQUEST_ERROR',
      message: error instanceof Error ? error.message : 'Request could not be processed.',
    });
  });

  const requireAuth = createRequireAuth(options.repo, nowMs);
  const ctx: RouteContext = {
    config: options.config,
    repo: options.repo,
    nowMs,
    requireAuth,
  };

  registerHealthRoutes(app, ctx);
  registerAuthRoutes(app, ctx);
  registerConsentRoutes(app, ctx);
  registerAccountRoutes(app, ctx);
  registerSyncRoutes(app, ctx);
  registerProfileRoutes(app, ctx);
  registerPrivacyRoutes(app, ctx);

  return app;
}
