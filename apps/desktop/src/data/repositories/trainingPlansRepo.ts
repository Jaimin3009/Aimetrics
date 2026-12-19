import type { SqlExecutor } from '../db';
import * as v from 'valibot';
import { TrainingPlanRecordSchema, type TrainingPlanRecord } from '../schemas';

export function createTrainingPlansRepo(db: SqlExecutor) {
  async function listByProfile(profileId: number): Promise<TrainingPlanRecord[]> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM training_plans WHERE profile_id = $1 ORDER BY plan_date DESC, id DESC',
      [profileId]
    );
    return rows.map(row =>
      v.parse(TrainingPlanRecordSchema, {
        id: row['id'],
        profile_id: row['profile_id'],
        plan_date: row['plan_date'],
        plan: JSON.parse(String(row['plan_json'])),
        completed: row['completed_json'] ? JSON.parse(String(row['completed_json'])) : undefined,
      })
    );
  }

  async function getById(id: number): Promise<TrainingPlanRecord | null> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM training_plans WHERE id = $1',
      [id]
    );
    const row = rows[0];
    if (!row) return null;
    return v.parse(TrainingPlanRecordSchema, {
      id: row['id'],
      profile_id: row['profile_id'],
      plan_date: row['plan_date'],
      plan: JSON.parse(String(row['plan_json'])),
      completed: row['completed_json'] ? JSON.parse(String(row['completed_json'])) : undefined,
    });
  }

  async function create(input: {
    profileId: number;
    planDate: string;
    plan: unknown;
    completed?: unknown;
  }): Promise<TrainingPlanRecord> {
    const result = await db.execute(
      `INSERT INTO training_plans (profile_id, plan_date, plan_json, completed_json)
       VALUES ($1, $2, $3, $4)`,
      [
        input.profileId,
        input.planDate,
        JSON.stringify(input.plan),
        input.completed !== undefined ? JSON.stringify(input.completed) : null,
      ]
    );
    const created = await getById(Number(result.lastInsertId ?? 0));
    if (!created) {
      throw new Error('Failed to read back newly created training plan');
    }
    return created;
  }

  async function del(id: number): Promise<void> {
    await db.execute('DELETE FROM training_plans WHERE id = $1', [id]);
  }

  return { listByProfile, getById, create, delete: del };
}
