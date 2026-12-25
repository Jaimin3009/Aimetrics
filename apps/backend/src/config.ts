import * as v from 'valibot';

const BooleanEnvSchema = v.pipe(
  v.optional(v.string(), 'false'),
  v.transform(val => val.toLowerCase() === 'true' || val === '1')
);

const IntEnvSchema = (defaultVal: number, min: number, max: number) =>
  v.pipe(
    v.optional(v.string(), String(defaultVal)),
    v.transform(val => Number.parseInt(val, 10)),
    v.number(),
    v.integer(),
    v.minValue(min),
    v.maxValue(max)
  );

const ConfigSchema = v.object({
  NODE_ENV: v.optional(v.picklist(['development', 'test', 'production']), 'development'),
  HOST: v.optional(v.pipe(v.string(), v.minLength(1)), '127.0.0.1'),
  PORT: IntEnvSchema(3001, 1, 65535),
  LOG_LEVEL: v.optional(
    v.picklist(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']),
    'info'
  ),
  MOCK_MODE: v.optional(v.string(), 'true'),
  DATABASE_URL: v.optional(v.string(), ''),
  COOKIE_SECURE: BooleanEnvSchema,
  SESSION_TTL_SECONDS: IntEnvSchema(3600, 60, 86400),
  STATE_TTL_SECONDS: IntEnvSchema(300, 30, 1800),
  ALLOWED_ORIGIN: v.optional(v.string(), ''),
  RATE_LIMIT_MAX: IntEnvSchema(100, 1, 10000),
  RATE_LIMIT_WINDOW_MS: IntEnvSchema(60000, 1000, 3600000),
});

export interface BackendConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly host: string;
  readonly port: number;
  readonly logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  readonly mockMode: true;
  readonly databaseUrl: string;
  readonly cookieSecure: boolean;
  readonly sessionTtlSeconds: number;
  readonly stateTtlSeconds: number;
  readonly allowedOrigin: string | null;
  readonly rateLimitMax: number;
  readonly rateLimitWindowMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): BackendConfig {
  const parsed = v.safeParse(ConfigSchema, env);
  if (!parsed.success) {
    const summary = parsed.issues.map(issue => issue.message).join('; ');
    throw new Error(`Invalid backend configuration: ${summary}`);
  }

  const raw = parsed.output;
  if (raw.MOCK_MODE.toLowerCase() !== 'true' && raw.MOCK_MODE !== '1') {
    throw new Error(
      'Stage 2 backend supports MOCK_MODE=true only until official Riot approval is granted.'
    );
  }

  const allowedOrigin = raw.ALLOWED_ORIGIN.trim();

  return {
    nodeEnv: raw.NODE_ENV,
    host: raw.HOST,
    port: raw.PORT,
    logLevel: raw.LOG_LEVEL,
    mockMode: true,
    databaseUrl: raw.DATABASE_URL.trim(),
    cookieSecure: raw.COOKIE_SECURE,
    sessionTtlSeconds: raw.SESSION_TTL_SECONDS,
    stateTtlSeconds: raw.STATE_TTL_SECONDS,
    allowedOrigin: allowedOrigin.length > 0 ? allowedOrigin : null,
    rateLimitMax: raw.RATE_LIMIT_MAX,
    rateLimitWindowMs: raw.RATE_LIMIT_WINDOW_MS,
  };
}
