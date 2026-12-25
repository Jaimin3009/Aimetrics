import { useCallback, useEffect, useState } from 'react';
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
import { getDataService } from '../../data/appData';
import { labStepConfig } from './labStepConfig';

interface Checkpoint {
  readonly run: LabRunState;
  readonly summaries: readonly SessionSummary[];
}

interface Props {
  readonly plan: LabPlan;
  readonly profileId: number;
  readonly onClose: () => void;
}

export function LabRunnerView({ plan, profileId, onClose }: Props) {
  const key = `lab-runner:${profileId}`;
  const [checkpoint, setCheckpoint] = useState<Checkpoint | null>(null);
  const [arenaOpen, setArenaOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Checkpoint | null>(null);

  useEffect(() => {
    let cancelled = false;
    const initial = { run: startRun(plan), summaries: [] };
    void getDataService()
      .getSetting<Checkpoint>(key)
      .then(saved => {
        if (cancelled) return;
        if (
          saved?.run &&
          JSON.stringify(saved.run.plan) === JSON.stringify(plan) &&
          Array.isArray(saved.summaries) &&
          saved.run.phase !== 'completed' &&
          saved.run.phase !== 'abandoned'
        ) {
          setCheckpoint(saved);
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

  const finish = (summary: SessionSummary) => {
    if (!checkpoint || busy) return;
    const step = stepFor(checkpoint.run);
    if (!step) return;
    const run = advance(checkpoint.run, { type: 'finish', elapsedMs: summary.activeMs });
    if (run === checkpoint.run) {
      // advance was a no-op (e.g. minimum duration not met): do not record a duplicate
      // summary and do not save. Close the arena so the exercise can be retried.
      setArenaOpen(false);
      return;
    }
    const next = {
      run,
      summaries: step.record ? [...checkpoint.summaries, summary] : checkpoint.summaries,
    };
    setPending(next);
    setArenaOpen(false);
    void save(next).then(ok => {
      if (ok) setPending(null);
    });
  };

  if (!checkpoint) return <p role="status">{error ?? 'Loading Lab progress…'}</p>;
  const { run } = checkpoint;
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
        Round {Math.min(round, plan.rounds)} of {plan.rounds} ·{completedBlocks} completed ·{' '}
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
              : `Sensitivity ${step.sens.toFixed(2)}`}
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
      {run.phase === 'completed' && (
        <p>Run complete. {checkpoint.summaries.length} scored exercises saved.</p>
      )}
      {run.phase === 'completed' || run.phase === 'abandoned' ? (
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
