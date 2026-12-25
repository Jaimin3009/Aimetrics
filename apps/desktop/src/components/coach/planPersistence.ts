import * as v from 'valibot';
import type { DailyCompletionRecord } from '@valo-sens-lab/core';
import type { DataService } from '../../data/appData';

export interface StoredDailyPlanState {
  readonly completionByDate: Record<string, string[]>;
  readonly completedDays: Record<string, boolean>;
}

const StoredDailyPlanStateSchema = v.object({
  completionByDate: v.record(v.string(), v.array(v.string())),
  completedDays: v.record(v.string(), v.boolean()),
});

export function dailyPlanSettingKey(profileId: number): string {
  return `coach.dailyPlan.v1.${profileId}`;
}

export function emptyDailyPlanState(): StoredDailyPlanState {
  return {
    completionByDate: {},
    completedDays: {},
  };
}

/** Loads persisted daily-plan completion state via DataService (SQLite or localStorage). */
export async function loadDailyPlanState(
  dataService: DataService,
  profileId: number
): Promise<StoredDailyPlanState> {
  const raw = await dataService.getSetting<unknown>(dailyPlanSettingKey(profileId));
  if (!raw) return emptyDailyPlanState();
  const parsed = v.safeParse(StoredDailyPlanStateSchema, raw);
  if (!parsed.success) return emptyDailyPlanState();
  return parsed.output;
}

/** Saves daily-plan completion state for the given profile. */
export async function saveDailyPlanState(
  dataService: DataService,
  profileId: number,
  state: StoredDailyPlanState
): Promise<void> {
  await dataService.setSetting(dailyPlanSettingKey(profileId), state);
}

/** Converts stored completed-day map into core `DailyCompletionRecord[]`. */
export function toCompletionHistory(state: StoredDailyPlanState): DailyCompletionRecord[] {
  return Object.entries(state.completedDays).map(([date, completed]) => ({ date, completed }));
}

/** Pure updater recording a day's completed block IDs and overall completion flag. */
export function updateDailyPlanState(
  state: StoredDailyPlanState,
  planDate: string,
  completedBlockIds: readonly string[],
  isComplete: boolean
): StoredDailyPlanState {
  return {
    completionByDate: {
      ...state.completionByDate,
      [planDate]: [...completedBlockIds],
    },
    completedDays: {
      ...state.completedDays,
      [planDate]: isComplete,
    },
  };
}
