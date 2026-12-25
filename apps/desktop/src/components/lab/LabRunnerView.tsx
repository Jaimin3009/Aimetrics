import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  advance,
  startRun,
  stepFor,
  type LabRunState,
  type SessionSummary,
} from '@valo-sens-lab/engine';
import type { LabPlan } from '@valo-sens-lab/core';
import { ArenaSession } from '../arena/ArenaSession';
import { Button } from '../ui/Button';
import { getDataService, type SavedSensRun } from '../../data/appData';
import { analyzeLab, type LabAnalysisResult } from './labAnalysis';
import { toPadSize } from './labResultsModel';
import { LabResultsView } from './LabResultsView';
import { labStepConfig } from './labStepConfig';

interface Checkpoint {
  readonly run: LabRunState;
  readonly summaries: readonly SessionSummary[];
  readonly savedRunId?: number;
}

interface Props {
  readonly plan: LabPlan;
  readonly profileId: number;
  readonly dpi: number;
  readonly mousepad?: string | null;
  readonly onApplySens?: (sens: number) => Promise<void> | void;
  readonly onClose: () => void;
}

export function LabRunnerView({ plan, profileId, dpi, mousepad, onApplySens, onClose }: Props) {
  const key = `lab-runner:${profileId}`;
  const [checkpoint, setCheckpoint] = useState<Checkpoint | null>(null);
  const [arenaOpen, setArenaOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Checkpoint | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error' | null>(null);
  const [pastRuns, setPastRuns] = useState<SavedSensRun[]>([]);
  const [viewedPastRun, setViewedPastRun] = useState<{
    readonly plan: LabPlan;
    readonly result: LabAnalysisResult;
  } | null>(null);
  const persistedRef = useRef(false);

  const { padSize, assumed: padAssumed } = useMemo(() => toPadSize(mousepad), [mousepad]);

  useEffect(() => {
    let cancelled = false;
    const initial: Checkpoint = { run: startRun(plan), summaries: [] };
    void getDataService()
      .getSetting<Checkpoint>(key)
      .then(saved => {
        if (cancelled) return;
        if (
          saved?.run &&
          JSON.stringify(saved.run.plan) === JSON.stringify(plan) &&
          Array.isArray(saved.summaries) &&
          saved.run.phase !== 'abandoned'
        ) {
          setCheckpoint(saved);
          if (saved.savedRunId !== undefined) {
            persistedRef.current = true;
            setSaveStatus('saved');
          }
        } else {
          setCheckpoint(initial);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Could not load saved Lab progress.');
      });
    return () => {
      cancelled = true;
    };
  }, [key, plan]);

  const loadPastRuns = useCallback(async () => {
    try {
      const runs = await getDataService().listSensRuns(profileId);
      setPastRuns(runs);
    } catch {
      // keep existing list
    }
  }, [profileId]);

  const save = useCallback(
    async (next: Checkpoint) => {
      setBusy(true);
      setError(null);
      try {
        await getDataService().setSetting(key, next);
        setCheckpoint(next);
        return true;
      } catch {
        setError('Could not save Lab progress. Retry before continuing.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [key]
  );

  useEffect(() => {
    if (checkpoint?.run.phase !== 'rest' || busy) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsedMs = now - previous;
      previous = now;
      const run = advance(checkpoint.run, { type: 'rest', elapsedMs });
      void save({ ...checkpoint, run });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [checkpoint, busy, save]);

  const analysisResult = useMemo(() => {
    if (checkpoint?.run.phase !== 'completed') return null;
    return analyzeLab(plan, checkpoint.summaries, dpi, padSize);
  }, [checkpoint, plan, dpi, padSize]);

  useEffect(() => {
    if (checkpoint?.run.phase !== 'completed') return;
    let cancelled = false;
    void getDataService()
      .listSensRuns(profileId)
      .then(runs => {
        if (!cancelled) setPastRuns(runs);
      })
      .catch(() => {
        // keep existing list
      });
    return () => {
      cancelled = true;
    };
  }, [checkpoint?.run.phase, profileId]);

  useEffect(() => {
    if (
      checkpoint?.run.phase !== 'completed' ||
      !analysisResult ||
      persistedRef.current ||
      checkpoint.savedRunId !== undefined
    ) {
      return;
    }
    persistedRef.current = true;
    setSaveStatus('saving');

    const blocks = plan.schedule.flatMap((row, round) =>
      row.map((candidateIdx, position) => {
        const candidateSens = plan.candidates[candidateIdx]!;
        const label = plan.blind
          ? (Object.entries(plan.labelMap).find(([, v]) => v === candidateSens)?.[0] ?? null)
          : null;
        return { candidateSens, label, round, position, status: 'completed' };
      })
    );

    void getDataService()
      .saveSensRunResult({
        profileId,
        preset: plan.preset,
        candidates: plan.candidates,
        blind: plan.blind,
        rounds: plan.rounds,
        weights: plan.weights,
        order: plan.schedule,
        labelMap: plan.labelMap,
        status: 'completed',
        progress: { totalBlocks: blocks.length, completedBlocks: blocks.length },
        blocks,
        analysis: {
          composite: analysisResult,
          confidence: analysisResult.analysis.confidence,
          recommendation: {
            winner: analysisResult.analysis.winner,
            runnerUp: analysisResult.analysis.runnerUp,
            plateau: analysisResult.analysis.plateau,
            headerText: analysisResult.analysis.headerText,
            message: analysisResult.analysis.message,
          },
          warnings: analysisResult.analysis.warnings,
          algorithmVersion: analysisResult.analysis.algorithmVersion,
        },
      })
      .then(saved => {
        setSaveStatus('saved');
        void save({ ...checkpoint, savedRunId: saved.run.id });
        void loadPastRuns();
      })
      .catch(() => {
        persistedRef.current = false;
        setSaveStatus('error');
      });
  }, [checkpoint, analysisResult, plan, profileId, save, loadPastRuns]);

  const finish = (summary: SessionSummary) => {
    if (!checkpoint || busy) return;
    const step = stepFor(checkpoint.run);
    if (!step) return;
    const run = advance(checkpoint.run, { type: 'finish', elapsedMs: summary.activeMs });
    if (run === checkpoint.run) {
      setArenaOpen(false);
      return;
    }
    const next: Checkpoint = {
      run,
      summaries: step.record ? [...checkpoint.summaries, summary] : checkpoint.summaries,
    };
    setPending(next);
    setArenaOpen(false);
    void save(next).then(ok => {
      if (ok) setPending(null);
    });
  };

  const handleSelectPastRun = (saved: SavedSensRun) => {
    const composite = saved.analysis?.composite as LabAnalysisResult | undefined;
    if (!composite?.analysis || !Array.isArray(composite.roundScores)) return;
    const savedPlan: LabPlan = {
      preset: saved.run.preset as LabPlan['preset'],
      candidates: saved.run.candidates,
      rounds: saved.run.rounds,
      seed: 0,
      blind: saved.run.blind,
      weights: (saved.run.weights as LabPlan['weights']) ?? plan.weights,
      schedule: (saved.run.order as LabPlan['schedule']) ?? [],
      labelMap: (saved.run.label_map as LabPlan['labelMap']) ?? {},
      roundSeeds: [],
    };
    setViewedPastRun({ plan: savedPlan, result: composite });
  };

  if (!checkpoint) return <p role="status">{error ?? 'Loading Lab progress…'}</p>;
  const { run } = checkpoint;

  if (viewedPastRun) {
    return (
      <div className="space-y-3">
        <Button variant="secondary" size="sm" onClick={() => setViewedPastRun(null)}>
          Back to current results
        </Button>
        <LabResultsView
          plan={viewedPastRun.plan}
          result={viewedPastRun.result}
          profileId={profileId}
          dpi={dpi}
          padAssumed={padAssumed}
          saveStatus="saved"
          pastRuns={pastRuns}
          onRetest={onClose}
          {...(onApplySens ? { onApplySens } : {})}
          onSelectPastRun={handleSelectPastRun}
        />
      </div>
    );
  }

  if (run.phase === 'completed') {
    if (!analysisResult) {
      return (
        <section className="lab-card" aria-label="Lab results unavailable">
          <h2>Run complete</h2>
          <p>
            Run complete. {checkpoint.summaries.length} scored exercises saved. Analysis is
            unavailable for this dataset.
          </p>
          <Button onClick={onClose}>Back to Lab</Button>
        </section>
      );
    }
    return (
      <div className="space-y-3">
        <p className="mb-0 text-xs text-[var(--text-secondary)]">
          Run complete. {checkpoint.summaries.length} scored exercises saved.
        </p>
        <LabResultsView
          plan={plan}
          result={analysisResult}
          profileId={profileId}
          dpi={dpi}
          padAssumed={padAssumed}
          saveStatus={saveStatus}
          pastRuns={pastRuns}
          onRetest={onClose}
          {...(onApplySens ? { onApplySens } : {})}
          onSelectPastRun={handleSelectPastRun}
        />
      </div>
    );
  }

  const step = stepFor(run);
  if (arenaOpen && step) {
    const config = labStepConfig(step);
    return (
      <ArenaSession
        key={`${run.blockIndex}-${run.stepIndex}`}
        modeId={config.modeId}
        modeOptions={config.options}
        {...(step.durationMs > 0 ? { durationMs: step.durationMs } : {})}
        labConfig={{
          seed: (step.seed + Math.imul(step.stepIndex, 0x9e3779b9)) >>> 0,
          sens: step.sens,
          finishAfterTrial: ['flick', 'micro', 'headshot'].includes(step.kind),
        }}
        onLabComplete={finish}
        onExit={() => setArenaOpen(false)}
      />
    );
  }

  const round = Math.floor(run.blockIndex / plan.candidates.length) + 1;
  const totalBlocks = plan.schedule.length * plan.candidates.length;
  const completedBlocks = run.blockIndex;
  const remainingBlocks = totalBlocks - completedBlocks;
  const change = (type: 'pause' | 'resume' | 'skip' | 'abandon') => {
    void save({ ...checkpoint, run: advance(run, { type }) }).then(ok => {
      if (ok && type === 'abandon') onClose();
    });
  };
  return (
    <section className="lab-card" aria-label="Lab run">
      <h2>Sensitivity Lab run</h2>
      <p>
        Round {Math.min(round, plan.rounds)} of {plan.rounds} · {completedBlocks} completed ·{' '}
        {remainingBlocks} remaining
      </p>
      {error && <p role="alert">{error}</p>}
      {pending && !busy && (
        <Button onClick={() => void save(pending).then(ok => ok && setPending(null))}>
          Retry saving
        </Button>
      )}
      {!pending && run.phase === 'active' && step && (
        <>
          <p>
            {plan.blind
              ? `Setting ${
                  Object.entries(plan.labelMap).find(([, value]) => value === step.sens)?.[0] ?? '?'
                }`
              : `Sensitivity ${step.sens.toFixed(2)}`}{' '}
            · Block {run.blockIndex + 1} of {totalBlocks} · Step {run.stepIndex + 1} / 66 ·{' '}
            {step.kind}
          </p>
          <Button
            disabled={busy}
            onClick={() => void save(checkpoint).then(ok => ok && setArenaOpen(true))}
          >
            Start exercise
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => change('pause')}>
            Pause
          </Button>
        </>
      )}
      {run.phase === 'rest' && (
        <>
          <p>Rest · {Math.ceil((20000 - run.restMs) / 1000)}s remaining</p>
          <Button disabled={busy || run.restMs < 10000} onClick={() => change('skip')}>
            Continue
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => change('pause')}>
            Pause
          </Button>
        </>
      )}
      {run.phase === 'paused' && (
        <Button disabled={busy} onClick={() => change('resume')}>
          Resume
        </Button>
      )}
      {run.phase === 'abandoned' ? (
        <Button onClick={onClose}>Back to Lab</Button>
      ) : (
        <Button variant="secondary" disabled={busy} onClick={() => change('abandon')}>
          Abandon
        </Button>
      )}
      <Button variant="secondary" disabled={busy} onClick={onClose}>
        Leave Lab
      </Button>
    </section>
  );
}
