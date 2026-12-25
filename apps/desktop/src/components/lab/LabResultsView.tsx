import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LabPlan } from '@valo-sens-lab/core';
import type { SavedSensRun } from '../../data/appData';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import type { LabAnalysisResult } from './labAnalysis';
import {
  buildCandidateSummaries,
  buildConfidenceRuleSummary,
  buildDriverExplanation,
  buildLabExportCsv,
  buildLabExportJson,
  downloadTextFile,
} from './labResultsModel';
import { LabMetricChart } from './LabMetricChart';
import { PastRunsCompare, TwoSettingCompare } from './LabComparisonView';
import { LabCandidateTables } from './LabCandidateTables';
import { LabValidationPlan } from './LabValidationPlan';

interface LabResultsViewProps {
  readonly plan: LabPlan;
  readonly result: LabAnalysisResult;
  readonly profileId: number;
  readonly dpi: number;
  readonly padAssumed?: boolean;
  readonly saveStatus?: 'saved' | 'saving' | 'error' | null;
  readonly pastRuns?: readonly SavedSensRun[];
  readonly onRetest: () => void;
  readonly onApplySens?: (sens: number) => Promise<void> | void;
  readonly onSelectPastRun?: (run: SavedSensRun) => void;
}

function confidenceBadgeVariant(confidence: 'High' | 'Medium' | 'Low'): BadgeVariant {
  if (confidence === 'High') return 'ok';
  if (confidence === 'Medium') return 'info';
  return 'warn';
}

export function LabResultsView({
  plan,
  result,
  profileId,
  dpi,
  padAssumed = false,
  saveStatus = null,
  pastRuns = [],
  onRetest,
  onApplySens,
  onSelectPastRun,
}: LabResultsViewProps) {
  const navigate = useNavigate();
  const [appliedSens, setAppliedSens] = useState<number | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const { analysis, counts } = result;
  const summaries = useMemo(() => buildCandidateSummaries(result, dpi), [result, dpi]);
  const winnerSummary = summaries.find(s => s.sens === analysis.winner);
  const driverText = useMemo(
    () => buildDriverExplanation(summaries, analysis.winner, analysis.runnerUp),
    [summaries, analysis.winner, analysis.runnerUp]
  );
  const ruleText = useMemo(() => buildConfidenceRuleSummary(result), [result]);

  const handleExportJson = () => {
    const content = buildLabExportJson(plan, result, dpi);
    downloadTextFile(`valo-sens-lab-${plan.preset}-results.json`, content, 'application/json');
    setExportNotice('Exported JSON.');
  };

  const handleExportCsv = () => {
    const content = buildLabExportCsv(plan, result, dpi);
    downloadTextFile(`valo-sens-lab-${plan.preset}-results.csv`, content, 'text/csv');
    setExportNotice('Exported CSV.');
  };

  const handleChoose = async (sens: number) => {
    if (!onApplySens) return;
    await onApplySens(sens);
    setAppliedSens(sens);
  };

  const showClearHeader = analysis.confidence === 'Medium' || analysis.confidence === 'High';
  const headerText = showClearHeader
    ? 'WE FOUND YOUR BEST-PERFORMING SENSITIVITY.'
    : 'NO CLEAR WINNER YET.';

  return (
    <div className="lab-results" data-testid="lab-results-view">
      <section className="lab-card">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge variant={confidenceBadgeVariant(analysis.confidence)}>
                {analysis.confidence} confidence
              </Badge>
              <Badge variant="neutral" size="sm">
                Algorithm {analysis.algorithmVersion}
              </Badge>
              {saveStatus === 'saved' && (
                <Badge variant="ok" size="sm">
                  Saved locally
                </Badge>
              )}
              {saveStatus === 'saving' && (
                <Badge variant="neutral" size="sm">
                  Saving…
                </Badge>
              )}
              {saveStatus === 'error' && (
                <Badge variant="danger" size="sm">
                  Save failed
                </Badge>
              )}
            </div>
            <h2
              className="text-2xl font-bold tracking-tight text-[var(--text-primary)]"
              data-testid="lab-results-header"
            >
              {headerText}
            </h2>
            <p
              className="mt-1 mb-0 text-sm text-[var(--text-secondary)]"
              data-testid="lab-results-message"
            >
              {analysis.message}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={onRetest}>RETEST MY SENSITIVITY</Button>
            <Button variant="secondary" onClick={() => navigate('/analytics')}>
              VIEW MY PROGRESS
            </Button>
          </div>
        </div>

        <div className="lab-kpi-grid">
          <div className="lab-kpi">
            <span className="lab-kpi-label">Recommended Sensitivity</span>
            <span className="lab-kpi-value font-mono" data-testid="lab-winner-sens">
              {winnerSummary ? winnerSummary.sens.toFixed(2) : 'Unavailable'}
            </span>
          </div>
          <div className="lab-kpi">
            <span className="lab-kpi-label">eDPI</span>
            <span className="lab-kpi-value font-mono">
              {winnerSummary ? winnerSummary.eDpi.toFixed(0) : 'Unavailable'}
            </span>
          </div>
          <div className="lab-kpi">
            <span className="lab-kpi-label">cm/360</span>
            <span className="lab-kpi-value font-mono">
              {winnerSummary ? `${winnerSummary.cm360.toFixed(2)} cm` : 'Unavailable'}
            </span>
          </div>
          <div className="lab-kpi">
            <span className="lab-kpi-label">in/360</span>
            <span className="lab-kpi-value font-mono">
              {winnerSummary ? `${winnerSummary.in360.toFixed(2)} in` : 'Unavailable'}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
          <p className="mb-0">
            <strong className="text-[var(--text-primary)]">Plateau range</strong> (these performed
            similarly, within 1 SE of leader):{' '}
            <span className="font-mono text-[var(--text-primary)]" data-testid="lab-plateau-range">
              {analysis.plateau.map(p => p.toFixed(2)).join(', ')}
            </span>
          </p>
          <p className="mb-0">
            <strong className="text-[var(--text-primary)]">Confidence rule:</strong> {ruleText}
          </p>
          <p className="mb-0">
            <strong className="text-[var(--text-primary)]">Measured driver:</strong> {driverText}
          </p>
          <p className="mb-0">
            <strong className="text-[var(--text-primary)]">Round wins (leader vs others):</strong>{' '}
            {analysis.winCounts.vsEach.length > 0
              ? analysis.winCounts.vsEach
                  .map(
                    entry =>
                      `${entry.sens.toFixed(2)}: ${entry.winnerWins}W-${entry.otherWins}L${entry.ties > 0 ? `-${entry.ties}T` : ''}`
                  )
                  .join(' · ')
              : 'Unavailable'}
          </p>
          {padAssumed && (
            <p className="mb-0 text-xs text-[var(--color-orange)]">
              Mousepad size not recognized; feasibility check used Medium (32 cm).
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportJson}>
            Export JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            Export CSV
          </Button>
          {exportNotice && (
            <span role="status" className="text-xs text-[var(--text-secondary)]">
              {exportNotice}
            </span>
          )}
        </div>
      </section>

      {analysis.warnings.length > 0 && (
        <section className="lab-card lab-warning-card" aria-label="Warnings">
          <h3 className="mb-2 text-base font-semibold text-[var(--color-orange)]">
            Warnings &amp; Bias Checks
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text-primary)]">
            {analysis.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
          {analysis.fatigueCheck.flagged && (
            <p className="mt-2 mb-0 text-xs text-[var(--text-secondary)]">
              Spearman ρ = {analysis.fatigueCheck.rho.toFixed(2)} across block index vs composite.
              Consider retesting in a fresh session.
            </p>
          )}
        </section>
      )}

      <section className="lab-charts-grid" aria-label="Sensitivity charts">
        <LabMetricChart
          title="Composite vs Sensitivity"
          metricLabel="Score"
          data={summaries}
          getValue={r => r.composite}
          getSe={r => r.se}
          winner={analysis.winner}
          plateau={analysis.plateau}
          accentColor="var(--accent-blue)"
        />
        <LabMetricChart
          title="Stability vs Sensitivity"
          metricLabel="Score"
          data={summaries}
          getValue={r => r.modules.stability}
          winner={analysis.winner}
          plateau={analysis.plateau}
          accentColor="var(--color-green)"
        />
        <LabMetricChart
          title="Flick vs Sensitivity"
          metricLabel="Score"
          data={summaries}
          getValue={r => r.modules.flick}
          winner={analysis.winner}
          plateau={analysis.plateau}
          accentColor="var(--color-teal)"
        />
        <LabMetricChart
          title="Micro-adjustment vs Sensitivity"
          metricLabel="Score"
          data={summaries}
          getValue={r => r.modules.micro}
          winner={analysis.winner}
          plateau={analysis.plateau}
          accentColor="var(--color-orange)"
        />
        <LabMetricChart
          title="Tracking vs Sensitivity"
          metricLabel="Score"
          data={summaries}
          getValue={r => r.modules.tracking}
          winner={analysis.winner}
          plateau={analysis.plateau}
          accentColor="var(--color-purple)"
        />
      </section>

      <LabCandidateTables
        summaries={summaries}
        winner={analysis.winner}
        plateau={analysis.plateau}
        counts={counts}
        appliedSens={appliedSens}
        {...(onApplySens ? { onApplySens: handleChoose } : {})}
      />

      <TwoSettingCompare
        summaries={summaries}
        winner={analysis.winner}
        runnerUp={analysis.runnerUp}
      />

      <LabValidationPlan
        profileId={profileId}
        candidates={plan.candidates}
        winner={analysis.winner}
        runnerUp={analysis.runnerUp}
        plateau={analysis.plateau}
      />

      <PastRunsCompare
        runs={pastRuns}
        currentCandidates={plan.candidates}
        {...(onSelectPastRun ? { onSelectRun: onSelectPastRun } : {})}
      />
    </div>
  );
}
