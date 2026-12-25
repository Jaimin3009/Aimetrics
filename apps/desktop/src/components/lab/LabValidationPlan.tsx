import { useEffect, useState } from 'react';
import { getDataService } from '../../data/appData';
import { Button } from '../ui/Button';

interface LabValidationPlanProps {
  readonly profileId: number;
  readonly candidates: readonly number[];
  readonly winner: number;
  readonly runnerUp: number | null;
  readonly plateau: readonly number[];
}

export function LabValidationPlan({
  profileId,
  candidates,
  winner,
  runnerUp,
  plateau,
}: LabValidationPlanProps) {
  const pair: readonly number[] =
    plateau.length >= 2
      ? [Math.min(...plateau), Math.max(...plateau)]
      : runnerUp !== null
        ? [winner, runnerUp]
        : [winner, candidates[0] ?? winner];

  const diaryKey = `lab-validation-diary:${profileId}:${pair[0]?.toFixed(2)}-${pair[1]?.toFixed(2)}`;
  const [notes, setNotes] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getDataService()
      .getSetting<string>(diaryKey)
      .then(val => {
        if (!cancelled && typeof val === 'string') setNotes(val);
      })
      .catch(() => {
        // leave empty if unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [diaryKey]);

  const handleSaveNotes = async () => {
    try {
      await getDataService().setSetting(diaryKey, notes);
      setSavedNotice('Diary saved locally.');
    } catch {
      setSavedNotice('Could not save diary note.');
    }
  };

  return (
    <section className="lab-card" aria-label="Real-game validation plan">
      <h3 className="mb-2 text-base font-semibold text-[var(--text-primary)]">
        Real-Game Validation Plan
      </h3>
      <p className="mb-3 text-sm text-[var(--text-secondary)]">
        This lab measures mouse control in the app&apos;s own arena, not live Valorant performance.
        Validate your top two settings in real Deathmatch before settling on one:
      </p>
      <ol className="mb-4 list-decimal space-y-1.5 pl-5 text-sm text-[var(--text-primary)]">
        <li>
          Test <strong className="font-mono">{pair[0]?.toFixed(2)}</strong> and{' '}
          <strong className="font-mono">{pair[1]?.toFixed(2)}</strong> (
          {plateau.length >= 2 ? 'plateau edges' : 'top two candidates'}).
        </li>
        <li>
          Play Deathmatch for <strong>three sessions each</strong> in alternating order (e.g., A, B,
          A, B, A, B).
        </li>
        <li>After each session, note comfort, stability on head holds, and close-range flicks.</li>
        <li>Never claim a single perfect sensitivity from one short test.</li>
      </ol>
      <div className="space-y-2">
        <label
          htmlFor="lab-validation-diary"
          className="block text-xs font-medium text-[var(--text-secondary)]"
        >
          Optional Deathmatch diary (saved locally)
        </label>
        <textarea
          id="lab-validation-diary"
          className="lab-textarea"
          rows={3}
          value={notes}
          onChange={e => {
            setNotes(e.target.value);
            setSavedNotice(null);
          }}
          placeholder={`Session 1 (${pair[0]?.toFixed(2)}): comfort, head holds, close-range flicks...`}
        />
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => void handleSaveNotes()}>
            Save notes
          </Button>
          {savedNotice && (
            <span role="status" className="text-xs text-[var(--text-secondary)]">
              {savedNotice}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
