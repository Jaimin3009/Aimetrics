import { useMemo, useState } from 'react';
import type { LabWeights } from '@valo-sens-lab/core';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { LAB_MODULE_KEYS, LAB_MODULE_LABELS, type CandidateModuleSummary } from './labResultsModel';

type SortKey =
  | 'sens'
  | 'eDpi'
  | 'cm360'
  | 'composite'
  | 'se'
  | 'flick'
  | 'micro'
  | 'stability'
  | 'tracking'
  | 'firstShot'
  | 'consistency';

function valueForSort(row: CandidateModuleSummary, key: SortKey): number {
  if (key === 'sens' || key === 'eDpi' || key === 'cm360' || key === 'composite' || key === 'se') {
    return row[key];
  }
  return row.modules[key];
}

interface LabCandidateTablesProps {
  readonly summaries: readonly CandidateModuleSummary[];
  readonly winner: number;
  readonly plateau: readonly number[];
  readonly counts: Record<number, Record<keyof LabWeights, number>>;
  readonly appliedSens: number | null;
  readonly onApplySens?: (sens: number) => Promise<void> | void;
}

export function LabCandidateTables({
  summaries,
  winner,
  plateau,
  counts,
  appliedSens,
  onApplySens,
}: LabCandidateTablesProps) {
  const [sortKey, setSortKey] = useState<SortKey>('composite');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const sortedRows = useMemo(() => {
    const copy = [...summaries];
    copy.sort((a, b) => {
      const diff = valueForSort(a, sortKey) - valueForSort(b, sortKey);
      return sortDir === 'asc' ? diff : -diff;
    });
    return copy;
  }, [summaries, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(
        key === 'sens' || key === 'eDpi' || key === 'cm360' || key === 'se' ? 'asc' : 'desc'
      );
    }
  };

  const sortArrow = (key: SortKey) => (sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '');

  return (
    <>
      <section className="lab-card" aria-label="Candidate comparison table">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Candidate Comparison Table
          </h3>
          {appliedSens !== null && (
            <span role="status" className="text-xs text-[var(--color-green)]">
              Active profile updated to {appliedSens.toFixed(2)} (Valorant is never modified).
            </span>
          )}
        </div>
        <div className="lab-table-wrap">
          <table className="lab-table">
            <thead>
              <tr>
                <th>
                  <button type="button" className="lab-sort-btn" onClick={() => toggleSort('sens')}>
                    Sens{sortArrow('sens')}
                  </button>
                </th>
                <th className="text-right">
                  <button type="button" className="lab-sort-btn" onClick={() => toggleSort('eDpi')}>
                    eDPI{sortArrow('eDpi')}
                  </button>
                </th>
                <th className="text-right">
                  <button
                    type="button"
                    className="lab-sort-btn"
                    onClick={() => toggleSort('cm360')}
                  >
                    cm/360{sortArrow('cm360')}
                  </button>
                </th>
                <th className="text-right">
                  <button
                    type="button"
                    className="lab-sort-btn"
                    onClick={() => toggleSort('composite')}
                  >
                    Composite{sortArrow('composite')}
                  </button>
                </th>
                <th className="text-right">
                  <button type="button" className="lab-sort-btn" onClick={() => toggleSort('se')}>
                    SE{sortArrow('se')}
                  </button>
                </th>
                {LAB_MODULE_KEYS.map(key => (
                  <th key={key} className="text-right">
                    <button type="button" className="lab-sort-btn" onClick={() => toggleSort(key)}>
                      {LAB_MODULE_LABELS[key]}
                      {sortArrow(key)}
                    </button>
                  </th>
                ))}
                {onApplySens && <th className="text-right">Choose</th>}
              </tr>
            </thead>
            <tbody>
              {sortedRows.map(row => {
                const isWinner = row.sens === winner;
                const inPlateau = plateau.includes(row.sens);
                return (
                  <tr key={row.sens} className={isWinner ? 'lab-row-winner' : undefined}>
                    <td className="font-mono font-semibold">
                      {row.sens.toFixed(2)}{' '}
                      {isWinner ? (
                        <Badge variant="ok" size="sm">
                          Best
                        </Badge>
                      ) : inPlateau ? (
                        <Badge variant="info" size="sm">
                          Plateau
                        </Badge>
                      ) : null}
                    </td>
                    <td className="text-right font-mono">{row.eDpi.toFixed(0)}</td>
                    <td className="text-right font-mono">{row.cm360.toFixed(2)}</td>
                    <td className="text-right font-mono font-semibold">
                      {row.composite.toFixed(2)}
                    </td>
                    <td className="text-right font-mono">{row.se.toFixed(2)}</td>
                    {LAB_MODULE_KEYS.map(key => (
                      <td key={key} className="text-right font-mono">
                        {row.modules[key].toFixed(1)}
                      </td>
                    ))}
                    {onApplySens && (
                      <td className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void onApplySens(row.sens)}
                        >
                          Use {row.sens.toFixed(2)}
                        </Button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="lab-card" aria-label="Sample counts">
        <h3 className="mb-2 text-base font-semibold text-[var(--text-primary)]">
          Valid Sample Counts (per Candidate &amp; Module)
        </h3>
        <div className="lab-table-wrap">
          <table className="lab-table">
            <thead>
              <tr>
                <th>Sens</th>
                {LAB_MODULE_KEYS.map(key => (
                  <th key={key} className="text-right">
                    {LAB_MODULE_LABELS[key]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summaries.map(row => {
                const c = counts[row.sens];
                return (
                  <tr key={row.sens}>
                    <td className="font-mono">{row.sens.toFixed(2)}</td>
                    {LAB_MODULE_KEYS.map(key => (
                      <td key={key} className="text-right font-mono">
                        {c ? c[key] : 'Unavailable'}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
