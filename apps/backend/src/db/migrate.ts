import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { loadConfig } from '../config.js';

const { Pool } = pg;

export async function runMigrations(
  databaseUrl: string,
  migrationsDir?: string
): Promise<string[]> {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const dir = migrationsDir ?? resolve(currentDir, '../../migrations');
  const pool = new Pool({ connectionString: databaseUrl });
  const applied: string[] = [];

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const files = (await readdir(dir)).filter(f => f.endsWith('.sql')).sort();
    for (const file of files) {
      const existing = await pool.query<{ version: string }>(
        `SELECT version FROM schema_migrations WHERE version = $1`,
        [file]
      );
      if (existing.rows.length > 0) {
        continue;
      }

      const sql = await readFile(join(dir, file), 'utf8');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query(`INSERT INTO schema_migrations (version) VALUES ($1)`, [file]);
        await client.query('COMMIT');
        applied.push(file);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }

  return applied;
}

const isEntrypoint =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const config = loadConfig();
  if (!config.databaseUrl) {
    process.stderr.write('DATABASE_URL is required to run migrations.\n');
    process.exit(1);
  }
  runMigrations(config.databaseUrl)
    .then(applied => {
      process.stdout.write(
        applied.length > 0
          ? `Applied migrations: ${applied.join(', ')}\n`
          : 'No pending migrations.\n'
      );
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      process.stderr.write(`Migration failed: ${message}\n`);
      process.exit(1);
    });
}
