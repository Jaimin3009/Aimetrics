import type { SensAnalysisRecord, SensBlockRecord, SensRunRecord } from './schemas';

export interface SaveSensRunBlockInput {
  readonly candidateSens: number;
  readonly label: string | null;
  readonly round: number;
  readonly position: number;
  readonly status: string;
}

export interface SaveSensRunResultInput {
  readonly profileId: number;
  readonly preset: string;
  readonly candidates: readonly number[];
  readonly blind: boolean;
  readonly rounds: number;
  readonly weights: unknown;
  readonly order: unknown;
  readonly labelMap: unknown;
  readonly status: string;
  readonly progress?: unknown;
  readonly blocks: readonly SaveSensRunBlockInput[];
  readonly analysis: {
    readonly composite: unknown;
    readonly confidence: string;
    readonly recommendation?: unknown;
    readonly warnings?: unknown;
    readonly algorithmVersion: string;
  };
}

export interface SavedSensRun {
  readonly run: SensRunRecord;
  readonly blocks: readonly SensBlockRecord[];
  readonly analysis: SensAnalysisRecord | null;
}
