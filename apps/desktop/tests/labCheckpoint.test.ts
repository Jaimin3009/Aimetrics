import { describe, it, expect } from 'vitest';
import { readFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { NodeSqliteExecutor } from './helpers/nodeSqliteExecutor';
import { createTauriDataService } from '../src/data/appData';
import { createLabPlan } from '@valo-sens-lab/core';
import { startRun, advance, stepFor, type LabRunState } from '@valo-sens-lab/engine';

const migrationSql = readFileSync(
  resolve(process.cwd(), 'apps/desktop/src-tauri/migrations/001_initial.sql'),
  'utf8'
);

describe('lab runner checkpoint across SQLite close/reopen', () => {
  it('persists a paused Quick lab run after reopen', async () => {
    const projectRoot = resolve(process.cwd());
    const dbPath = resolve(projectRoot, `${randomUUID()}.db`);

    expect(dbPath.startsWith(projectRoot)).toBe(true);
    console.log(`Temporary owned test DB: ${dbPath}`);

    const db = await NodeSqliteExecutor.create(migrationSql, dbPath);
    const service = createTauriDataService(db);

    try {
      await service.ensureOwnerProfileSeeded();

      const plan = createLabPlan('quick', [0.15, 0.16, 0.18, 0.19], 42);
      let run = startRun(plan);

      // Run Quick: exactly one block of 66 steps, each finished by its own elapsed duration.
      for (let i = 0; i < 66; i++) {
        run = advance(run, { type: 'finish', elapsedMs: stepFor(run)!.durationMs });
      }

      // Advance the rest by 4000 ms, then pause.
      run = advance(run, { type: 'rest', elapsedMs: 4000 });
      run = advance(run, { type: 'pause' });

      // No fake data: an empty summaries array.
      await service.setSetting('lab-runner:1', { run, summaries: [] });

      await db.close();

      // Reopen the same file without re-applying the migration.
      const db2 = await NodeSqliteExecutor.create('', dbPath);
      const service2 = createTauriDataService(db2);

      try {
        const stored = await service2.getSetting<{ run: LabRunState }>('lab-runner:1');
        expect(stored).toBeDefined();
        expect(stored!.run.plan).toEqual(plan);
        expect(stored!.run.phase).toBe('paused');

        // Resume and skip ahead 6000 ms: the run should land on block 1, active.
        let resumed = advance(stored!.run, { type: 'resume' });
        resumed = advance(resumed, { type: 'rest', elapsedMs: 6000 });
        const skipped = advance(resumed, { type: 'skip' });

        expect(skipped.blockIndex).toBe(1);
        expect(skipped.phase).toBe('active');

        // Profile 2 must be missing: a non-existent setting key returns null.
        expect(await service2.getSetting('lab-runner:2')).toBeNull();
      } finally {
        try {
          await db2.close();
        } catch {
          // already closed
        }
      }
    } finally {
      try {
        await db.close();
      } catch {
        // already closed
      }
      // Unlink this one owned temporary test DB.
      try {
        unlinkSync(dbPath);
      } catch {
        // file may never have been created
      }
    }
  });
});
