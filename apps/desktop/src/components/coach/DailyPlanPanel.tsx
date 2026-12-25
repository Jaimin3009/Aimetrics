import type { DailyPlan } from '@valo-sens-lab/core';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface DailyPlanPanelProps {
  readonly plan: DailyPlan;
  readonly selectedBudget: number | null;
  readonly onBudgetChange: (budget: number | null) => void;
  readonly onToggleBlock: (blockId: string, completed: boolean) => void;
  readonly onLaunchMode: (modeId: string) => void;
}

const BUDGET_OPTIONS: readonly { readonly label: string; readonly value: number | null }[] = [
  { label: 'Default', value: null },
  { label: '10m', value: 10 },
  { label: '15m', value: 15 },
  { label: '20m', value: 20 },
  { label: '30m', value: 30 },
];

/** Adaptive daily plan checklist with neutral, non-guilt streak tracking (Section 11.3). */
export function DailyPlanPanel({
  plan,
  selectedBudget,
  onBudgetChange,
  onToggleBlock,
  onLaunchMode,
}: DailyPlanPanelProps) {
  return (
    <Card data-testid="daily-plan-panel">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{plan.totalMinutes}-Minute Adaptive Plan</CardTitle>
            <CardDescription>
              Date: {plan.planDate} · Template adapts up to 4 min from strongest to weakest module
              over the last 7 days (never below 1 min per block).
            </CardDescription>
          </div>
          <Badge
            variant={plan.streak.currentDays > 0 ? 'ok' : 'neutral'}
            size="sm"
            data-testid="daily-streak-badge"
          >
            {plan.streak.message}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Time budget">
            <span className="text-xs text-[var(--text-secondary)]">Duration:</span>
            {BUDGET_OPTIONS.map(opt => {
              const active = selectedBudget === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onBudgetChange(opt.value)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-[var(--bg-base)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {plan.adaptation.shakyCrosshairBonusApplied && (
              <Badge variant="info" size="sm">
                +1m Stability focus
              </Badge>
            )}
            {plan.adaptation.fatigueAdjusted && (
              <Badge variant="warn" size="sm">
                Recovery duration
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              Progress: {plan.completedCount}/{plan.blocks.length} blocks
            </span>
            <span className="font-mono">{Math.round(plan.completionPct)}%</span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]"
            role="progressbar"
            aria-valuenow={Math.round(plan.completionPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Daily plan completion"
          >
            <div
              className="h-full rounded-full bg-[var(--color-green)] transition-all duration-150"
              style={{ width: `${Math.round(plan.completionPct)}%` }}
            />
          </div>
        </div>

        <div className="space-y-2">
          {plan.blocks.map(block => (
            <div
              key={block.id}
              className={`flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between ${
                block.completed
                  ? 'border-[var(--color-green)] bg-[var(--bg-tertiary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-tertiary)]'
              }`}
              data-testid={`plan-block-${block.modeId}`}
            >
              <label className="flex flex-1 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={block.completed}
                  onChange={e => onToggleBlock(block.id, e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--accent-blue)]"
                  aria-label={`Mark ${block.label} complete`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-medium ${
                        block.completed
                          ? 'text-[var(--text-secondary)] line-through'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {block.label}
                    </span>
                    <span className="font-mono text-xs text-[var(--text-primary)]">
                      {block.minutes} min
                    </span>
                    {block.deltaMinutes !== 0 && (
                      <Badge variant={block.deltaMinutes > 0 ? 'info' : 'neutral'} size="sm">
                        {block.deltaMinutes > 0
                          ? `+${block.deltaMinutes}m`
                          : `${block.deltaMinutes}m`}
                      </Badge>
                    )}
                    {block.isWarmup && (
                      <Badge variant="neutral" size="sm">
                        Warm-up
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{block.reason}</p>
                </div>
              </label>
              <Button
                variant="secondary"
                size="sm"
                className="shrink-0"
                data-testid={`launch-plan-${block.modeId}`}
                onClick={() => onLaunchMode(block.modeId)}
              >
                Start
              </Button>
            </div>
          ))}
        </div>

        {plan.adaptation.notes.length > 0 && (
          <ul className="space-y-1 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
            {plan.adaptation.notes.map(note => (
              <li key={note}>• {note}</li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
