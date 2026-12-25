import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  analyzeSensitivityRun,
  createLabPlan,
  type CandidateRoundScores,
  type LabPlan,
} from '@valo-sens-lab/core';
import type { LabAnalysisResult } from '../src/components/lab/labAnalysis';
import {
  buildCandidateSummaries,
  buildConfidenceRuleSummary,
  buildDriverExplanation,
  buildLabExportCsv,
  buildLabExportJson,
  toPadSize,
} from '../src/components/lab/labResultsModel';
import { LabResultsView } from '../src/components/lab/LabResultsView';
import {
  createLocalStorageDataService,
  initDataService,
  resetDataServiceForTesting,
} from '../src/data/appData';

const PLAN: LabPlan = createLabPlan('standard', [0.15, 0.17, 0.19], 7);

function makeResult(confidence: 'High' | 'Medium' | 'Low'): LabAnalysisResult {
  const candidates = [0.15, 0.17, 0.19];
  const rounds = confidence === 'Low' ? 2 : 3;
  const roundScores: CandidateRoundScores[] = [];

  for (let r = 0; r < rounds; r++) {
    for (const sens of candidates) {
      let composite: number;
      let stability = 50;
      let flick = 50;
      if (confidence === 'High') {
        composite = sens === 0.17 ? 72 + r * 0.1 : sens === 0.15 ? 55 + r * 0.1 : 40 + r * 0.1;
        stability = sens === 0.17 ? 80 : 48;
        flick = sens === 0.17 ? 70 : 52;
      } else if (confidence === 'Medium') {
        composite = sens === 0.17 ? 60 + (r === 2 ? -2 : 2) : 54 + (r === 2 ? 2 : -1);
        stability = sens === 0.17 ? 64 : 52;
        flick = sens === 0.17 ? 59 : 55;
      } else {
        // Flip winner across rounds so SE > gap and win rate < 60% -> Low confidence.
        composite = r === 0 ? (sens === 0.17 ? 52 : 50) : sens === 0.17 ? 49 : 51;
      }
      roundScores.push({
        candidateSens: sens,
        round: r,
        flick,
        micro: composite,
        stability,
        tracking: composite,
        firstShot: composite,
        consistency: composite,
        composite,
      });
    }
  }

  const analysis = analyzeSensitivityRun({
    candidates,
    rounds,
    dpi: 800,
    padSize: 'xl',
    roundScores,
    weights: PLAN.weights,
  });

  return {
    analysis,
    roundScores,
    counts: {
      0.15: { flick: 40, micro: 40, stability: 6, tracking: 4, firstShot: 40, consistency: 120 },
      0.17: { flick: 40, micro: 40, stability: 6, tracking: 4, firstShot: 40, consistency: 120 },
      0.19: { flick: 40, micro: 40, stability: 6, tracking: 4, firstShot: 40, consistency: 120 },
    },
  };
}

describe('labResultsModel', () => {
  it('maps mousepad strings accurately and flags unknown values as assumed', () => {
    expect(toPadSize('Small')).toEqual({ padSize: 'small', assumed: false });
    expect(toPadSize('Medium')).toEqual({ padSize: 'medium', assumed: false });
    expect(toPadSize('Large')).toEqual({ padSize: 'large', assumed: false });
    expect(toPadSize('Extra Large')).toEqual({ padSize: 'xl', assumed: false });
    expect(toPadSize('XXL')).toEqual({ padSize: 'xxl', assumed: false });
    expect(toPadSize(null)).toEqual({ padSize: 'medium', assumed: true });
    expect(toPadSize('Custom')).toEqual({ padSize: 'medium', assumed: true });
  });

  it('computes exact eDPI, cm/360 and in/360 (never 41563.2)', () => {
    const res = makeResult('High');
    const summaries = buildCandidateSummaries(res, 800);
    const s17 = summaries.find(s => s.sens === 0.17)!;
    expect(s17.eDpi).toBeCloseTo(136, 4);
    expect(s17.cm360).toBeCloseTo(914.4 / (0.07 * 136), 4);
    expect(s17.in360).toBeCloseTo(s17.cm360 / 2.54, 4);
  });

  it('builds measured driver explanation and confidence rule summary', () => {
    const res = makeResult('High');
    const summaries = buildCandidateSummaries(res, 800);
    const driver = buildDriverExplanation(summaries, res.analysis.winner, res.analysis.runnerUp);
    expect(driver).toContain('Stability');
    expect(driver).toContain('0.17');

    const rule = buildConfidenceRuleSummary(res);
    expect(rule).toContain('High rule met');
  });

  it('exports valid JSON and RFC-4180 CSV with real calculated values', () => {
    const res = makeResult('High');
    const json = JSON.parse(buildLabExportJson(PLAN, res, 800, '2026-12-25T00:00:00Z'));
    expect(json.algorithmVersion).toBe('v1');
    expect(json.analysis.winner).toBe(0.17);
    expect(json.candidateSummaries).toHaveLength(3);

    const csv = buildLabExportCsv(PLAN, res, 800);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('cm_per_360');
    expect(csv).not.toContain('41563.2');
    expect(csv).toContain('0.17,136,96.05');
  });
});

describe('LabResultsView', () => {
  beforeEach(() => {
    resetDataServiceForTesting();
    localStorage.clear();
    initDataService();
  });

  it('shows winner header, charts, table, validation plan, and export actions for High confidence', () => {
    const res = makeResult('High');
    render(
      <MemoryRouter>
        <LabResultsView
          plan={PLAN}
          result={res}
          profileId={1}
          dpi={800}
          saveStatus="saved"
          onRetest={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId('lab-results-header')).toHaveTextContent(
      'WE FOUND YOUR BEST-PERFORMING SENSITIVITY.'
    );
    expect(screen.getByTestId('lab-winner-sens')).toHaveTextContent('0.17');
    expect(screen.getByText('High confidence')).toBeInTheDocument();
    expect(screen.getByText('Algorithm v1')).toBeInTheDocument();
    expect(screen.getByText('Composite vs Sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Stability vs Sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Flick vs Sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Micro-adjustment vs Sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Tracking vs Sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Real-Game Validation Plan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'RETEST MY SENSITIVITY' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'VIEW MY PROGRESS' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export JSON' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeInTheDocument();

    // Sort button toggles order without crashing
    fireEvent.click(screen.getByRole('button', { name: /Sens/ }));
    expect(screen.getByTestId('lab-results-view')).toBeInTheDocument();
  });

  it('shows exact Low confidence wording and NO CLEAR WINNER YET header', () => {
    const res = makeResult('Low');
    render(
      <MemoryRouter>
        <LabResultsView plan={PLAN} result={res} profileId={1} dpi={800} onRetest={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByTestId('lab-results-header')).toHaveTextContent('NO CLEAR WINNER YET.');
    expect(screen.getByTestId('lab-results-message')).toHaveTextContent(
      'No clear winner. These settings performed similarly within the noise of this test'
    );
    expect(screen.getByText('Low confidence')).toBeInTheDocument();
  });
});

describe('saveSensRunResult and listSensRuns (localStorage)', () => {
  beforeEach(() => {
    resetDataServiceForTesting();
    localStorage.clear();
  });

  it('persists sens_runs, sens_blocks, sens_analysis and includes them in exportAll and stats', async () => {
    const service = createLocalStorageDataService();
    const { profile } = await service.ensureOwnerProfileSeeded();
    const res = makeResult('High');

    const saved = await service.saveSensRunResult({
      profileId: profile.id,
      preset: PLAN.preset,
      candidates: PLAN.candidates,
      blind: PLAN.blind,
      rounds: PLAN.rounds,
      weights: PLAN.weights,
      order: PLAN.schedule,
      labelMap: PLAN.labelMap,
      status: 'completed',
      blocks: [
        { candidateSens: 0.15, label: 'A', round: 0, position: 0, status: 'completed' },
        { candidateSens: 0.17, label: 'B', round: 0, position: 1, status: 'completed' },
      ],
      analysis: {
        composite: res,
        confidence: res.analysis.confidence,
        recommendation: { winner: res.analysis.winner },
        warnings: res.analysis.warnings,
        algorithmVersion: res.analysis.algorithmVersion,
      },
    });

    expect(saved.run.id).toBe(1);
    expect(saved.blocks).toHaveLength(2);
    expect(saved.analysis?.confidence).toBe('High');

    const list = await service.listSensRuns(profile.id);
    expect(list).toHaveLength(1);
    expect(list[0]!.blocks).toHaveLength(2);
    expect(list[0]!.analysis?.algorithm_version).toBe('v1');

    const stats = await service.getStorageStats();
    expect(stats.tables.sens_runs).toBe(1);
    expect(stats.tables.sens_blocks).toBe(2);
    expect(stats.tables.sens_analysis).toBe(1);

    const exported = await service.exportAll();
    expect(exported.sens_runs).toHaveLength(1);
    expect(exported.sens_blocks).toHaveLength(2);
    expect(exported.sens_analysis).toHaveLength(1);
  });
});
