import { cmPer360, edpi, inPer360, type LabPlan, type PadSize } from '@valo-sens-lab/core';
import type { LabAnalysisResult, LabModuleName } from './labAnalysis';

export const LAB_MODULE_LABELS: Record<LabModuleName, string> = {
  flick: 'Flick',
  micro: 'Micro-adjustment',
  stability: 'Stability',
  tracking: 'Tracking',
  firstShot: 'First-shot',
  consistency: 'Consistency',
};

export const LAB_MODULE_KEYS: readonly LabModuleName[] = [
  'flick',
  'micro',
  'stability',
  'tracking',
  'firstShot',
  'consistency',
];

export function toPadSize(mousepad: string | null | undefined): {
  readonly padSize: PadSize;
  readonly assumed: boolean;
} {
  const key = (mousepad ?? '').trim().toLowerCase();
  if (key === 'small') return { padSize: 'small', assumed: false };
  if (key === 'medium') return { padSize: 'medium', assumed: false };
  if (key === 'large') return { padSize: 'large', assumed: false };
  if (key === 'extra large' || key === 'xl') return { padSize: 'xl', assumed: false };
  if (key === 'xxl') return { padSize: 'xxl', assumed: false };
  return { padSize: 'medium', assumed: true };
}

export interface CandidateModuleSummary {
  readonly sens: number;
  readonly eDpi: number;
  readonly cm360: number;
  readonly in360: number;
  readonly composite: number;
  readonly sd: number;
  readonly se: number;
  readonly rounds: number;
  readonly modules: Record<LabModuleName, number>;
  readonly winsVsWinner: number;
  readonly winnerWinsAgainst: number;
  readonly tiesWithWinner: number;
}

function meanOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export function buildCandidateSummaries(
  result: LabAnalysisResult,
  dpi: number
): CandidateModuleSummary[] {
  const { analysis, roundScores } = result;
  return analysis.perCandidate.map(pc => {
    const rows = roundScores.filter(r => r.candidateSens === pc.sens);
    const modules: Record<LabModuleName, number> = {
      flick: meanOf(rows.map(r => r.flick)),
      micro: meanOf(rows.map(r => r.micro)),
      stability: meanOf(rows.map(r => r.stability)),
      tracking: meanOf(rows.map(r => r.tracking)),
      firstShot: meanOf(rows.map(r => r.firstShot)),
      consistency: meanOf(rows.map(r => r.consistency)),
    };
    const vs = analysis.winCounts.vsEach.find(entry => entry.sens === pc.sens);
    return {
      sens: pc.sens,
      eDpi: edpi(dpi, pc.sens),
      cm360: cmPer360(dpi, pc.sens),
      in360: inPer360(dpi, pc.sens),
      composite: pc.mean,
      sd: pc.sd,
      se: pc.se,
      rounds: pc.rounds,
      modules,
      winsVsWinner: vs?.otherWins ?? 0,
      winnerWinsAgainst: vs?.winnerWins ?? 0,
      tiesWithWinner: vs?.ties ?? 0,
    };
  });
}

export function buildDriverExplanation(
  summaries: readonly CandidateModuleSummary[],
  winner: number,
  runnerUp: number | null
): string {
  const w = summaries.find(s => s.sens === winner);
  const r = runnerUp === null ? undefined : summaries.find(s => s.sens === runnerUp);
  if (!w || !r) {
    return 'Only one candidate available; no pairwise module difference can be computed.';
  }
  const diffs = LAB_MODULE_KEYS.map(key => ({
    key,
    label: LAB_MODULE_LABELS[key],
    wVal: w.modules[key],
    rVal: r.modules[key],
    delta: w.modules[key] - r.modules[key],
  })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const top = diffs[0]!;
  if (Math.abs(top.delta) < 0.05) {
    return `Module scores between ${w.sens.toFixed(2)} and ${r.sens.toFixed(2)} differed by less than 0.05 points across all modules.`;
  }
  const direction = top.delta > 0 ? 'ahead of' : 'behind';
  const secondary = diffs[1];
  const primaryText = `Largest measured gap vs ${r.sens.toFixed(2)}: ${top.label} (${w.sens.toFixed(2)} scored ${top.wVal.toFixed(1)} vs ${top.rVal.toFixed(1)}, ${Math.abs(top.delta).toFixed(1)} pts ${direction}).`;
  if (secondary && Math.abs(secondary.delta) >= 0.05) {
    const dir2 = secondary.delta > 0 ? 'ahead' : 'behind';
    return `${primaryText} Next: ${secondary.label} (${secondary.wVal.toFixed(1)} vs ${secondary.rVal.toFixed(1)}, ${Math.abs(secondary.delta).toFixed(1)} pts ${dir2}).`;
  }
  return primaryText;
}

export function buildConfidenceRuleSummary(result: LabAnalysisResult): string {
  const { confidence, gap, pooledSe, winCounts, summaryNumbers } = result.analysis;
  const rounds = summaryNumbers.rounds;
  const wins = winCounts.vsRunnerUp.winnerWins;
  const winPct = rounds > 0 ? Math.round((wins / rounds) * 100) : 0;
  const ratio = pooledSe > 0 ? `${(gap / pooledSe).toFixed(2)}× pooled SE` : 'SE unavailable';
  const rule =
    confidence === 'High'
      ? 'High rule met: rounds ≥ 3, gap ≥ 1.5× pooled SE, and won all but at most 1 round.'
      : confidence === 'Medium'
        ? 'Medium rule met: gap ≥ 1.0× pooled SE and won at least 60% of rounds.'
        : 'Low rule: did not meet Medium (gap ≥ 1.0× pooled SE and ≥ 60% round wins) or High criteria.';
  return `Measured gap ${gap.toFixed(2)} (${ratio}), ${wins}/${rounds} round wins (${winPct}%). ${rule}`;
}

function escapeCsvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildLabExportJson(
  plan: LabPlan,
  result: LabAnalysisResult,
  dpi: number,
  exportedAt = new Date().toISOString()
): string {
  const summaries = buildCandidateSummaries(result, dpi);
  return JSON.stringify(
    {
      exportedAt,
      algorithmVersion: result.analysis.algorithmVersion,
      dpi,
      plan,
      analysis: result.analysis,
      candidateSummaries: summaries,
      sampleCounts: result.counts,
      roundScores: result.roundScores,
    },
    null,
    2
  );
}

export function buildLabExportCsv(plan: LabPlan, result: LabAnalysisResult, dpi: number): string {
  const summaries = buildCandidateSummaries(result, dpi);
  const header = [
    'sens',
    'edpi',
    'cm_per_360',
    'in_per_360',
    'composite_mean',
    'composite_sd',
    'composite_se',
    'rounds',
    'flick',
    'micro',
    'stability',
    'tracking',
    'first_shot',
    'consistency',
    'trials_flick',
    'trials_micro',
    'trials_stability',
    'trials_tracking',
    'trials_first_shot',
    'trials_consistency',
    'in_plateau',
    'is_winner',
    'algorithm_version',
    'confidence',
    'preset',
  ];
  const rows = summaries.map(s => {
    const c = result.counts[s.sens];
    return [
      s.sens.toFixed(2),
      s.eDpi.toFixed(0),
      s.cm360.toFixed(2),
      s.in360.toFixed(2),
      s.composite.toFixed(3),
      s.sd.toFixed(3),
      s.se.toFixed(3),
      s.rounds,
      s.modules.flick.toFixed(2),
      s.modules.micro.toFixed(2),
      s.modules.stability.toFixed(2),
      s.modules.tracking.toFixed(2),
      s.modules.firstShot.toFixed(2),
      s.modules.consistency.toFixed(2),
      c?.flick ?? 0,
      c?.micro ?? 0,
      c?.stability ?? 0,
      c?.tracking ?? 0,
      c?.firstShot ?? 0,
      c?.consistency ?? 0,
      result.analysis.plateau.includes(s.sens) ? 'true' : 'false',
      result.analysis.winner === s.sens ? 'true' : 'false',
      result.analysis.algorithmVersion,
      result.analysis.confidence,
      plan.preset,
    ].map(escapeCsvCell);
  });
  return [header.join(','), ...rows.map(r => r.join(','))].join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
