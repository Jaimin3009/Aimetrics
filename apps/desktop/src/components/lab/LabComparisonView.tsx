import { useState } from 'react';
import type { SavedSensRun } from '../../data/appData';
import { LAB_MODULE_KEYS, LAB_MODULE_LABELS, type CandidateModuleSummary } from './labResultsModel';

interface TwoSettingCompareProps {
  readonly summaries: readonly CandidateModuleSummary[];
  readonly winner: number;
  readonly runnerUp: number | null;
}

export function TwoSettingCompare({ summaries, winner, runnerUp }: TwoSettingCompareProps) {
  const [sensA, setSensA] = useState<number>(winner);
  const [sensB, setSensB] = useState<number>(
    runnerUp ?? summaries.find(s => s.sens !== winner)?.sens ?? winner
  );

  const a = summaries.find(s => s.sens === sensA) ?? summaries[0];
  const b = summaries.find(s => s.sens === sensB) ?? summaries[1] ?? summaries[0];
  if (!a || !b) return null;

  const rows: {
    readonly label: string;
    readonly valA: number;
    readonly valB: number;
    readonly format: (n: number) => string;
  }[] = [
    { label: 'eDPI', valA: a.eDpi, valB: b.eDpi, format: n => n.toFixed(0) },
    { label: 'cm/360', valA: a.cm360, valB: b.cm360, format: n => `${n.toFixed(2)} cm` },
    { label: 'in/360', valA: a.in360, valB: b.in360, format: n => `${n.toFixed(2)} in` },
    {
      label: 'Composite',
      valA: a.composite,
      valB: b.composite,
      format: n => n.toFixed(2),
    },
    { label: 'SE (±)', valA: a.se, valB: b.se, format: n => n.toFixed(2) },
    ...LAB_MODULE_KEYS.map(key => ({
      label: LAB_MODULE_LABELS[key],
      valA: a.modules[key],
      valB: b.modules[key],
      format: (n: number) => n.toFixed(1),
    })),
  ];

  return (
    <section className="lab-card" aria-label="Two-setting compare">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Two-Setting Compare
          </h3>
          <p className="mb-0 text-xs text-[var(--text-secondary)]">
            Compare any two tested candidates side by side.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            Setting 1
            <select
              aria-label="Compare setting 1"
              className="lab-select"
              value={a.sens}
              onChange={e => setSensA(Number(e.target.value))}
            >
              {summaries.map(s => (
                <option key={s.sens} value={s.sens}>
                  {s.sens.toFixed(2)}
                </option>
              ))}
            </select>
          </label>
          <span className="text-[var(--text-tertiary)]">vs</span>
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            Setting 2
            <select
              aria-label="Compare setting 2"
              className="lab-select"
              value={b.sens}
              onChange={e => setSensB(Number(e.target.value))}
            >
              {summaries.map(s => (
                <option key={s.sens} value={s.sens}>
                  {s.sens.toFixed(2)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="lab-table-wrap">
        <table className="lab-table">
          <thead>
            <tr>
              <th>Metric</th>
              <th className="text-right font-mono">{a.sens.toFixed(2)}</th>
              <th className="text-right font-mono">{b.sens.toFixed(2)}</th>
              <th className="text-right">Delta (1 − 2)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const delta = row.valA - row.valB;
              const isPhysical = ['eDPI', 'cm/360', 'in/360', 'SE (±)'].includes(row.label);
              const tone =
                isPhysical || Math.abs(delta) < 0.05
                  ? 'text-[var(--text-secondary)]'
                  : delta > 0
                    ? 'text-[var(--color-green)]'
                    : 'text-[var(--color-orange)]';
              return (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td className="text-right font-mono">{row.format(row.valA)}</td>
                  <td className="text-right font-mono">{row.format(row.valB)}</td>
                  <td className={`text-right font-mono ${tone}`}>
                    {delta >= 0 ? '+' : ''}
                    {row.label === 'eDPI' ? delta.toFixed(0) : delta.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface PastRunsCompareProps {
  readonly runs: readonly SavedSensRun[];
  readonly currentCandidates: readonly number[];
  readonly onSelectRun?: (run: SavedSensRun) => void;
}

export function PastRunsCompare({ runs, currentCandidates, onSelectRun }: PastRunsCompareProps) {
  const [combineMatching, setCombineMatching] = useState(false);

  if (runs.length === 0) return null;

  const targetKey = [...currentCandidates].sort((a, b) => a - b).join(',');
  const matching = runs.filter(r => {
    const key = [...r.run.candidates].sort((a, b) => a - b).join(',');
    return key === targetKey && r.analysis !== null;
  });

  const combinedMeans = new Map<number, number[]>();
  if (combineMatching && matching.length >= 2) {
    for (const saved of matching) {
      const rec = saved.analysis?.composite as
        { analysis?: { perCandidate?: { sens: number; mean: number }[] } } | undefined;
      for (const pc of rec?.analysis?.perCandidate ?? []) {
        const list = combinedMeans.get(pc.sens) ?? [];
        list.push(pc.mean);
        combinedMeans.set(pc.sens, list);
      }
    }
  }

  return (
    <section className="lab-card" aria-label="Saved lab runs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Run History &amp; Cross-Session Reliability
          </h3>
          <p className="mb-0 text-xs text-[var(--text-secondary)]">
            {runs.length} saved run{runs.length === 1 ? '' : 's'} for this profile.
          </p>
        </div>
        {matching.length >= 2 && (
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={combineMatching}
              onChange={e => setCombineMatching(e.target.checked)}
            />
            Combine {matching.length} matching runs (same candidates)
          </label>
        )}
      </div>

      <div className="lab-table-wrap">
        <table className="lab-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Preset</th>
              <th>Candidates</th>
              <th>Winner</th>
              <th>Confidence</th>
              {onSelectRun && <th className="text-right">Action</th>}
            </tr>
          </thead>
          <tbody>
            {runs.map(saved => {
              const rec = saved.analysis?.recommendation as { winner?: number } | undefined;
              const winnerText =
                typeof rec?.winner === 'number' ? rec.winner.toFixed(2) : 'Unavailable';
              return (
                <tr key={saved.run.id}>
                  <td className="font-mono text-xs">{saved.run.created_at.slice(0, 10)}</td>
                  <td className="capitalize">{saved.run.preset}</td>
                  <td className="font-mono text-xs">
                    {saved.run.candidates.map(c => c.toFixed(2)).join(', ')}
                  </td>
                  <td className="font-mono">{winnerText}</td>
                  <td>{saved.analysis?.confidence ?? 'Unavailable'}</td>
                  {onSelectRun && (
                    <td className="text-right">
                      <button
                        type="button"
                        className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
                        onClick={() => onSelectRun(saved)}
                      >
                        View
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {combineMatching && combinedMeans.size > 0 && (
        <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3">
          <p className="mb-2 text-xs font-medium text-[var(--text-primary)]">
            Combined Mean Composite Across {matching.length} Matching Runs (opt-in)
          </p>
          <div className="flex flex-wrap gap-3 font-mono text-xs text-[var(--text-secondary)]">
            {[...combinedMeans.entries()]
              .map(([sens, vals]) => ({
                sens,
                mean: vals.reduce((a, b) => a + b, 0) / vals.length,
                n: vals.length,
              }))
              .sort((a, b) => b.mean - a.mean)
              .map(item => (
                <span key={item.sens}>
                  {item.sens.toFixed(2)}:{' '}
                  <strong className="text-[var(--text-primary)]">{item.mean.toFixed(2)}</strong> (n=
                  {item.n})
                </span>
              ))}
          </div>
        </div>
      )}
    </section>
  );
}
