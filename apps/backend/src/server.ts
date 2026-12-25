import pg from 'pg';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { MemoryRepository } from './repositories/memoryRepository.js';
import { PostgresRepository } from './repositories/postgresRepository.js';
import type { BackendRepository } from './repositories/types.js';

const { Pool } = pg;

async function main(): Promise<void> {
  const config = loadConfig();

  let repo: BackendRepository;
  let closeDb: (() => Promise<void>) | null = null;

  if (config.databaseUrl.length > 0) {
    const pool = new Pool({ connectionString: config.databaseUrl });
    repo = new PostgresRepository(pool);
    closeDb = async () => {
      await pool.end();
    };
  } else {
    if (config.nodeEnv === 'production') {
      throw new Error('DATABASE_URL is required when NODE_ENV=production.');
    }
    repo = new MemoryRepository();
  }

  const app = buildApp({ config, repo });

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'Shutting down backend');
    try {
      await app.close();
      if (closeDb) {
        await closeDb();
      }
      process.exit(0);
    } catch (err) {
      app.log.error(
        { errName: err instanceof Error ? err.name : 'UnknownError' },
        'Error during shutdown'
      );
      process.exit(1);
    }
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  await app.listen({ host: config.host, port: config.port });
  app.log.info(
    {
      host: config.host,
      port: config.port,
      mode: 'mock',
      storage: closeDb ? 'postgres' : 'memory',
    },
    'Valo Sens Lab Stage 2 mock backend started'
  );
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Fatal startup error: ${message}\n`);
  process.exit(1);
});
