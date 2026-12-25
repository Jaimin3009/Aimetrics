import type { FastifyReply, FastifyRequest } from 'fastify';
import type { BackendConfig } from '../config.js';
import type { BackendRepository } from '../repositories/types.js';

export interface RouteContext {
  readonly config: BackendConfig;
  readonly repo: BackendRepository;
  readonly nowMs: () => number;
  readonly requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
}
