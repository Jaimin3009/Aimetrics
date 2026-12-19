import type { SqlExecutor } from '../db';
import { nowIso } from '../db';
import * as v from 'valibot';
import {
  CreateProfileInputSchema,
  ProfileSchema,
  UpdateProfileInputSchema,
  type CreateProfileInput,
  type Profile,
  type UpdateProfileInput,
} from '../schemas';

const OWNER_NAME = 'Owner';

export function createProfilesRepo(db: SqlExecutor) {
  function rowToProfile(row: Record<string, unknown>): Profile {
    return v.parse(ProfileSchema, {
      id: row['id'],
      name: row['name'],
      game: row['game'],
      dpi: row['dpi'],
      sens: row['sens'],
      count_scale: row['count_scale'],
      mousepad: row['mousepad'],
      aim_style: row['aim_style'],
      agent: row['agent'],
      playstyle: row['playstyle'],
      weaknesses: JSON.parse(String(row['weaknesses_json'] ?? '[]')),
      hfov_deg: row['hfov_deg'],
      is_active: Boolean(row['is_active']),
      created_at: row['created_at'],
      updated_at: row['updated_at'],
    });
  }

  async function list(): Promise<Profile[]> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM profiles ORDER BY is_active DESC, name ASC'
    );
    return rows.map(rowToProfile);
  }

  async function getById(id: number): Promise<Profile | null> {
    const rows = await db.select<Record<string, unknown>>('SELECT * FROM profiles WHERE id = $1', [
      id,
    ]);
    const row = rows[0];
    if (!row) return null;
    return rowToProfile(row);
  }

  async function getActive(): Promise<Profile | null> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM profiles WHERE is_active = 1 ORDER BY id LIMIT 1'
    );
    const row = rows[0];
    if (!row) return null;
    return rowToProfile(row);
  }

  async function create(input: CreateProfileInput): Promise<Profile> {
    const payload = v.parse(CreateProfileInputSchema, input);
    const now = nowIso();
    const result = await db.execute(
      `INSERT INTO profiles (name, game, dpi, sens, count_scale, mousepad, aim_style, agent, playstyle, weaknesses_json, hfov_deg, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        payload.name,
        payload.game ?? 'VALORANT',
        payload.dpi,
        payload.sens,
        payload.count_scale ?? 1.0,
        payload.mousepad ?? null,
        payload.aim_style ?? null,
        payload.agent ?? null,
        payload.playstyle ?? null,
        JSON.stringify(payload.weaknesses ?? []),
        payload.hfov_deg ?? 103.0,
        (payload.is_active ?? false) ? 1 : 0,
        now,
        now,
      ]
    );
    const created = await getById(Number(result.lastInsertId ?? 0));
    if (!created) {
      throw new Error('Failed to read back newly created profile');
    }
    return created;
  }

  async function update(id: number, patch: UpdateProfileInput): Promise<Profile> {
    const payload = v.parse(UpdateProfileInputSchema, patch);
    const sets: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    const maybeSet = (column: string, value: unknown) => {
      if (value !== undefined) {
        sets.push(`${column} = $${paramIndex}`);
        params.push(value);
        paramIndex += 1;
      }
    };

    if (payload.name !== undefined) maybeSet('name', payload.name);
    if (payload.game !== undefined) maybeSet('game', payload.game);
    if (payload.dpi !== undefined) maybeSet('dpi', payload.dpi);
    if (payload.sens !== undefined) maybeSet('sens', payload.sens);
    if (payload.count_scale !== undefined) maybeSet('count_scale', payload.count_scale);
    if (payload.mousepad !== undefined) maybeSet('mousepad', payload.mousepad ?? null);
    if (payload.aim_style !== undefined) maybeSet('aim_style', payload.aim_style ?? null);
    if (payload.agent !== undefined) maybeSet('agent', payload.agent ?? null);
    if (payload.playstyle !== undefined) maybeSet('playstyle', payload.playstyle ?? null);
    if (payload.weaknesses !== undefined)
      maybeSet('weaknesses_json', JSON.stringify(payload.weaknesses));
    if (payload.hfov_deg !== undefined) maybeSet('hfov_deg', payload.hfov_deg);
    if (payload.is_active !== undefined) maybeSet('is_active', payload.is_active ? 1 : 0);

    sets.push(`updated_at = $${paramIndex}`);
    params.push(nowIso());
    params.push(id);

    await db.execute(
      `UPDATE profiles SET ${sets.join(', ')} WHERE id = $${paramIndex + 1}`,
      params
    );

    const updated = await getById(id);
    if (!updated) {
      throw new Error(`Profile ${id} not found`);
    }
    return updated;
  }

  async function setActive(id: number): Promise<Profile> {
    return db.transaction(async tx => {
      await tx.execute('UPDATE profiles SET is_active = 0');
      await tx.execute('UPDATE profiles SET is_active = 1, updated_at = $1 WHERE id = $2', [
        nowIso(),
        id,
      ]);
      const rows = await tx.select<Record<string, unknown>>(
        'SELECT * FROM profiles WHERE id = $1',
        [id]
      );
      const row = rows[0];
      if (!row) {
        throw new Error(`Profile ${id} not found`);
      }
      return rowToProfile(row);
    });
  }

  async function del(id: number): Promise<void> {
    await db.execute('DELETE FROM profiles WHERE id = $1', [id]);
  }

  async function ensureOwnerProfileSeeded(): Promise<{
    seeded: boolean;
    profile: Profile;
  }> {
    const existing = await list();
    if (existing.length > 0) {
      return { seeded: false, profile: existing[0]! };
    }

    const now = nowIso();
    const weaknesses: string[] = ['Shaky crosshair', 'Close-range flicks'];
    await db.execute(
      `INSERT INTO profiles (name, game, dpi, sens, count_scale, mousepad, aim_style, agent, playstyle, weaknesses_json, hfov_deg, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        OWNER_NAME,
        'VALORANT',
        800,
        0.17,
        1.0,
        'Extra Large',
        null,
        'Phoenix',
        'Aggressive, entry-fragging',
        JSON.stringify(weaknesses),
        103.0,
        1,
        now,
        now,
      ]
    );

    const profile = await getActive();
    if (!profile) {
      throw new Error('Failed to read back seeded owner profile');
    }

    await db.execute('INSERT OR IGNORE INTO app_settings (key, value_json) VALUES ($1, $2)', [
      'sens_lab.candidates',
      JSON.stringify([0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21]),
    ]);
    await db.execute('INSERT OR IGNORE INTO app_settings (key, value_json) VALUES ($1, $2)', [
      'owner.goal',
      JSON.stringify(
        'Stable micro-adjustments, accurate flicks, consistent headshots, comfortable control'
      ),
    ]);

    return { seeded: true, profile };
  }

  return {
    list,
    getById,
    getActive,
    create,
    update,
    setActive,
    delete: del,
    ensureOwnerProfileSeeded,
  };
}
