import { useState, useCallback, useMemo, useEffect } from 'react';
import '../styles/lab.css';
import { CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useProfileStore } from '../state/useProfileStore';
import { LabRunnerView } from '../components/lab/LabRunnerView';
import { PastRunsCompare } from '../components/lab/LabComparisonView';
import { LabResultsView } from '../components/lab/LabResultsView';
import { toPadSize } from '../components/lab/labResultsModel';
import type { LabAnalysisResult } from '../components/lab/labAnalysis';
import { getDataService, type SavedSensRun } from '../data/appData';
import type { LabRunState } from '@valo-sens-lab/engine';
import {
  presetCandidates,
  createLabPlan,
  DEFAULT_WEIGHTS,
  type Preset,
  type LabPlan,
  type LabWeights,
} from '@valo-sens-lab/core';

const WEIGHT_KEYS: (keyof LabWeights)[] = [
  'flick',
  'micro',
  'stability',
  'tracking',
  'firstShot',
  'consistency',
];

export function SensitivityLabPage() {
  const activeProfile = useProfileStore(s => s.activeProfile);
  const profile =
    activeProfile && Number.isFinite(activeProfile.sens) && activeProfile.sens >= 0.005
      ? activeProfile
      : null;

  if (!profile) {
    return (
      <div className="lab-page" data-testid="sensitivity-lab-page">
        <h1 className="font-display text-4xl font-bold tracking-wide text-[var(--color-text)] uppercase">
          Sensitivity Lab
        </h1>
        <p className="text-[var(--text-secondary)]">
          Sensitivity Lab unavailable for this profile.
        </p>
      </div>
    );
  }

  return <Editor key={profile.id + '-' + profile.sens} profile={profile} />;
}

function Editor({
  profile,
}: {
  profile: { id: number; sens: number; dpi: number; mousepad: string | null };
}) {
  const updateProfile = useProfileStore(s => s.updateProfile);
  const [preset, setPreset] = useState<Preset>('quick');
  const [candidateStrings, setCandidateStrings] = useState<string[]>(() =>
    presetCandidates('quick', profile.sens).map(v => v.toFixed(2))
  );
  const [blind, setBlind] = useState(true);
  const [weightStrings, setWeightStrings] = useState<Record<keyof LabWeights, string>>(() => {
    const w: Record<keyof LabWeights, string> = {} as Record<keyof LabWeights, string>;
    for (const key of WEIGHT_KEYS) {
      w[key] = String(DEFAULT_WEIGHTS[key]);
    }
    return w;
  });
  const [plan, setPlan] = useState<LabPlan | null>(null);
  const [running, setRunning] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [pastRuns, setPastRuns] = useState<SavedSensRun[]>([]);
  const [viewingRun, setViewingRun] = useState<{
    readonly plan: LabPlan;
    readonly result: LabAnalysisResult;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getDataService()
      .listSensRuns(profile.id)
      .then(runs => {
        if (!cancelled) setPastRuns(runs);
      })
      .catch(() => {
        // leave empty when unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [profile.id, running]);

  const handleSelectSavedRun = useCallback((saved: SavedSensRun) => {
    const composite = saved.analysis?.composite as LabAnalysisResult | undefined;
    if (!composite?.analysis || !Array.isArray(composite.roundScores)) return;
    setViewingRun({
      plan: {
        preset: saved.run.preset as Preset,
        candidates: saved.run.candidates,
        rounds: saved.run.rounds,
        seed: 0,
        blind: saved.run.blind,
        weights: (saved.run.weights as LabWeights) ?? DEFAULT_WEIGHTS,
        schedule: (saved.run.order as number[][]) ?? [],
        labelMap: (saved.run.label_map as Record<string, number>) ?? {},
        roundSeeds: [],
      },
      result: composite,
    });
  }, []);

  const handleApplySens = useCallback(
    async (sens: number) => {
      await updateProfile(profile.id, { sens });
    },
    [profile.id, updateProfile]
  );

  const { assumed: padAssumed } = useMemo(() => toPadSize(profile.mousepad), [profile.mousepad]);

  const resumeSaved = async () => {
    try {
      const saved = await getDataService().getSetting<{ run: LabRunState }>(
        `lab-runner:${profile.id}`
      );
      if (!saved?.run?.plan || ['completed', 'abandoned'].includes(saved.run.phase)) {
        setResumeError('No unfinished Lab run found.');
        return;
      }
      setPlan(saved.run.plan);
      setRunning(true);
      setResumeError(null);
    } catch {
      setResumeError('Could not load saved Lab progress.');
    }
  };

  const currentSens = profile.sens;

  const weightTotal = WEIGHT_KEYS.reduce((sum, key) => sum + Number(weightStrings[key] ?? 0), 0);

  const validationError = useMemo(() => {
    const nums: number[] = [];
    for (const s of candidateStrings) {
      const n = Number(s);
      if (!s.trim() || !Number.isFinite(n) || n <= 0) {
        return 'All candidates must be positive numbers';
      }
      if (Math.round(n * 100) / 100 !== n) {
        return 'Candidates must use two decimal places (step 0.01)';
      }
      nums.push(n);
    }
    if (new Set(nums.map(n => Math.round(n * 100))).size !== nums.length) {
      return 'Candidates must be distinct';
    }
    const w: Record<keyof LabWeights, number> = {} as Record<keyof LabWeights, number>;
    let total = 0;
    for (const key of WEIGHT_KEYS) {
      const s = weightStrings[key] ?? '';
      if (!s.trim()) {
        return 'All weights are required';
      }
      const n = Number(s);
      if (!Number.isFinite(n) || n < 0) {
        return 'All weights must be nonnegative numbers';
      }
      w[key] = n;
      total += n;
    }
    if (Math.abs(total - 100) > 1e-6) {
      return 'Weights must total 100';
    }
    try {
      createLabPlan(preset, nums, 0, blind, w);
    } catch (err) {
      return err instanceof Error ? err.message.replace(/^createLabPlan:\s*/, '') : 'Invalid plan';
    }
    return null;
  }, [candidateStrings, weightStrings, preset, blind]);

  const handlePreset = useCallback(
    (next: Preset) => {
      setPlan(null);
      setPreset(next);
      const vals = presetCandidates(next, currentSens);
      setCandidateStrings(vals.map(v => v.toFixed(2)));
    },
    [currentSens]
  );

  const handleAdd = useCallback(() => {
    setPlan(null);
    setCandidateStrings(prev => {
      if (prev.length >= 10) return prev;
      const nums = prev.map(s => Number(s));
      const nextMax = Math.max(...nums);
      return [...prev, (nextMax + 0.01).toFixed(2)];
    });
  }, []);

  const handleRemove = useCallback((index: number) => {
    setPlan(null);
    setCandidateStrings(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleCandidateChange = useCallback((index: number, value: string) => {
    setPlan(null);
    setCandidateStrings(prev => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const handleWeightChange = useCallback((key: keyof LabWeights, value: string) => {
    setPlan(null);
    setWeightStrings(prev => ({ ...prev, [key]: value }));
  }, []);

  const handlePreview = useCallback(() => {
    if (validationError) return;
    const nums = candidateStrings.map(s => Number(s));
    const w = {} as Record<keyof LabWeights, number>;
    for (const key of WEIGHT_KEYS) {
      w[key] = Number(weightStrings[key] ?? '0');
    }
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
    try {
      const p = createLabPlan(preset, nums, seed, blind, w);
      setPlan(p);
    } catch {
      // validationError already covers this
    }
  }, [candidateStrings, weightStrings, preset, blind, validationError]);

  const handleEdit = useCallback(() => {
    setPlan(null);
  }, []);

  function labelFor(v: number): string {
    if (plan?.blind) {
      const entry = Object.entries(plan.labelMap).find(([, val]) => val === v);
      return entry ? `Setting ${entry[0]}` : 'Unavailable';
    }
    return v.toFixed(2);
  }

  const PRESET_LABELS: Record<Preset, { label: string; time: string }> = {
    quick: { label: 'Quick', time: '~20 min' },
    standard: { label: 'Standard', time: '~45 min' },
    full: { label: 'Full', time: 'Multiple sittings' },
  };

  if (running && plan) {
    return (
      <LabRunnerView
        plan={plan}
        profileId={profile.id}
        dpi={profile.dpi}
        mousepad={profile.mousepad}
        onApplySens={handleApplySens}
        onClose={() => {
          setRunning(false);
          setPlan(null);
        }}
      />
    );
  }

  if (viewingRun) {
    return (
      <div className="lab-page" data-testid="sensitivity-lab-page">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="font-display text-4xl font-bold tracking-wide text-[var(--color-text)] uppercase">
            Sensitivity Lab Results
          </h1>
          <Button variant="secondary" size="sm" onClick={() => setViewingRun(null)}>
            Back to planner
          </Button>
        </div>
        <LabResultsView
          plan={viewingRun.plan}
          result={viewingRun.result}
          profileId={profile.id}
          dpi={profile.dpi}
          padAssumed={padAssumed}
          saveStatus="saved"
          pastRuns={pastRuns}
          onRetest={() => setViewingRun(null)}
          onApplySens={handleApplySens}
          onSelectPastRun={handleSelectSavedRun}
        />
      </div>
    );
  }

  return (
    <div className="lab-page" data-testid="sensitivity-lab-page">
      <h1 className="font-display text-4xl font-bold tracking-wide text-[var(--color-text)] uppercase">
        Sensitivity Lab
      </h1>
      {plan ? (
        <section className="lab-preview">
          <h2>Preview Schedule</h2>
          <p>
            Preset: {PRESET_LABELS[plan.preset].label} · {plan.rounds} rounds ·
            {plan.candidates.length} candidates
          </p>
          <div data-testid="lab-schedule" className="lab-schedule">
            {plan.schedule.map((row, r) => (
              <div key={r} className="lab-round">
                <h3>Round {r + 1}</h3>
                <div className="lab-blocks">
                  {row.map((ci, k) => {
                    const sens = plan.candidates[ci]!;
                    return (
                      <span key={k} className="lab-chip">
                        {labelFor(sens)}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="lab-actions">
            <Button onClick={() => setRunning(true)}>Start Lab run</Button>
            <Button variant="secondary" onClick={handleEdit}>
              Edit plan
            </Button>
          </div>
        </section>
      ) : (
        <>
          <section className="lab-card">
            <CardHeader>
              <CardTitle>Run Preset</CardTitle>
              <CardDescription>Choose a preset or customize your run below.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="preset-group" role="group" aria-label="Preset">
                {Object.entries(PRESET_LABELS).map(([presetKey, info]) => (
                  <Button
                    key={presetKey}
                    variant={preset === presetKey ? 'primary' : 'secondary'}
                    onClick={() => handlePreset(presetKey as Preset)}
                    className="preset-btn"
                    aria-pressed={preset === presetKey}
                  >
                    {info.label} ({info.time})
                  </Button>
                ))}
              </div>
            </CardContent>
          </section>

          <div className="lab-grid">
            <section className="lab-card">
              <CardHeader>
                <CardTitle>Candidate Sensitivities</CardTitle>
                <CardDescription>
                  Minimum 2, maximum 10 candidates. Step size: 0.01. Current sensitivity (
                  {currentSens.toFixed(2)}) is used as the reference.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="candidates-list">
                  {candidateStrings.map((val, i) => (
                    <div key={i} className="candidate-row">
                      <Input
                        id={`candidate-${i}`}
                        label={`Candidate ${i + 1}`}
                        type="number"
                        step="0.01"
                        value={val}
                        onChange={e => handleCandidateChange(i, e.target.value)}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleRemove(i)}
                        disabled={candidateStrings.length <= 2}
                        aria-label={`Remove candidate ${i + 1}`}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                  <div className="candidate-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleAdd}
                      disabled={candidateStrings.length >= 10}
                    >
                      Add candidate
                    </Button>
                  </div>
                </div>
              </CardContent>
            </section>

            <section className="lab-card">
              <CardHeader>
                <CardTitle>Blind Mode &amp; Weights</CardTitle>
                <CardDescription>
                  Blind mode ON by default: candidates shown as "Setting A, B, C…" with random
                  mapping. Sensitivity numbers hidden until results.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                  <input
                    id="blind-mode"
                    type="checkbox"
                    checked={blind}
                    onChange={e => setBlind(e.target.checked)}
                  />
                  <label htmlFor="blind-mode" className="text-[var(--text-secondary)]">
                    Blind mode (recommended)
                  </label>
                </div>
                <div className="weights-grid">
                  {WEIGHT_KEYS.map(wk => {
                    const label =
                      wk === 'firstShot' ? 'First shot' : wk.charAt(0).toUpperCase() + wk.slice(1);
                    return (
                      <Input
                        key={wk}
                        id={`weight-${wk}`}
                        label={label + ' Weight'}
                        type="number"
                        step="1"
                        value={weightStrings[wk] ?? '0'}
                        onChange={e => handleWeightChange(wk, e.target.value)}
                      />
                    );
                  })}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Weights total: {weightTotal} / 100
                </p>
              </CardContent>
            </section>
          </div>

          {validationError && (
            <div role="alert" className="lab-alert">
              {validationError}
            </div>
          )}

          <div className="lab-action-bar">
            <Button onClick={handlePreview} disabled={!!validationError}>
              Preview schedule
            </Button>
            <Button variant="secondary" onClick={() => void resumeSaved()}>
              Resume saved run
            </Button>
            {resumeError && <p role="alert">{resumeError}</p>}
          </div>

          {pastRuns.length > 0 && (
            <div className="mt-4">
              <PastRunsCompare
                runs={pastRuns}
                currentCandidates={candidateStrings.map(Number).filter(Number.isFinite)}
                onSelectRun={handleSelectSavedRun}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
