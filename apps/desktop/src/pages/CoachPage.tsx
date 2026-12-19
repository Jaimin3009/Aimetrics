import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const DAILY_PLAN_TEMPLATE = [
  { activity: 'Gridshot warm-up', baseMinutes: 2, adaptedMinutes: 2 },
  { activity: 'Microshot', baseMinutes: 3, adaptedMinutes: 3 },
  { activity: 'Flick', baseMinutes: 3, adaptedMinutes: 3 },
  { activity: 'Tracking', baseMinutes: 3, adaptedMinutes: 3 },
  { activity: 'Crosshair Stability', baseMinutes: 2, adaptedMinutes: 2 },
  { activity: 'Headshot', baseMinutes: 2, adaptedMinutes: 2 },
];

const COACH_RULES = [
  {
    id: 'stability-trend',
    name: 'Stability Trend',
    description: 'Detects improvement or decline in stability RMS over last 5+ sessions.',
    minSessions: 5,
    status: 'Waiting for data',
  },
  {
    id: 'flick-comparison',
    name: 'Flick Range Comparison',
    description: 'Compares close-range vs medium-range flick performance.',
    minSessions: 3,
    status: 'Waiting for data',
  },
  {
    id: 'consistency-check',
    name: 'Consistency Check',
    description: 'Flags high CV (coefficient of variation) in TTK or normalized error.',
    minSessions: 3,
    status: 'Waiting for data',
  },
  {
    id: 'weakness-targeting',
    name: 'Weakness Targeting',
    description: 'Recommends daily plan adjustments based on weakest module over last 7 days.',
    minSessions: 7,
    status: 'Waiting for data',
  },
];

export function CoachPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6" data-testid="coach-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Coach</h1>
        <p className="text-[var(--color-muted)]">
          Rule-based coaching based on your measured training data. No cloud AI, no invented causes.
          Minimum 3 sessions before any trend claim; below that shows "not enough data yet".
        </p>
      </header>

      <section aria-labelledby="daily-plan-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="daily-plan-heading" className="text-xl font-semibold text-[var(--color-text)]">
            Today's Daily Plan
          </h2>
          <Button variant="ghost" size="sm" disabled>
            View Full Plan
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>15-Minute Adaptive Plan</CardTitle>
            <CardDescription>
              Template: 2 min Gridshot, 3 min Microshot, 3 min Flick, 3 min Tracking, 2 min
              Stability, 2 min Headshot. Adapts by moving up to 4 minutes from strongest to weakest
              area (never below 1 min). If "shaky crosshair" is your main problem, +1 min Stability
              by default.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {DAILY_PLAN_TEMPLATE.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between rounded-lg bg-[var(--color-surface-2)] p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded bg-[var(--color-bg)] text-sm font-medium">
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-medium text-[var(--color-text)]">{item.activity}</p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {item.baseMinutes} min base → {item.adaptedMinutes} min adapted
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" disabled>
                    Start
                  </Button>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-[var(--color-muted)]">
              Daily plan adaptation will be implemented in Phase 7. Streak tracking without dark
              patterns (no guilt messaging).
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="coach-insights-heading" className="space-y-4">
        <h2 id="coach-insights-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Coach Insights
        </h2>
        <div className="space-y-3">
          {COACH_RULES.map(rule => (
            <Card key={rule.id}>
              <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between">
                <div className="flex-1">
                  <h3 className="font-medium text-[var(--color-text)]">{rule.name}</h3>
                  <p className="mt-1 text-sm text-[var(--color-muted)]">{rule.description}</p>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    Minimum sessions: {rule.minSessions}
                  </p>
                </div>
                <Badge variant="neutral">{rule.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="llm-heading" className="space-y-4">
        <h2 id="llm-heading" className="text-xl font-semibold text-[var(--color-text)]">
          LLM Explanation (Stub)
        </h2>
        <Card variant="outlined">
          <CardContent className="space-y-3">
            <p className="text-sm text-[var(--color-muted)]">
              An optional LLM explanation feature may exist only as a disabled stub with an explicit
              consent dialog and no network permission in Stage 1.
            </p>
            <Button variant="ghost" disabled>
              Enable LLM Explanations (disabled)
            </Button>
          </CardContent>
        </Card>
      </section>

      <section
        aria-labelledby="notes-heading"
        className="space-y-4 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="notes-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Coaching Principles
        </h2>
        <Card variant="outlined">
          <CardContent className="space-y-2 text-sm text-[var(--color-muted)]">
            <p>
              • Each rule outputs: &#123; fact, evidence (numbers + sample size), suggestion,
              severity &#125;
            </p>
            <p>• Facts are measured; suggestions are labeled as suggestions</p>
            <p>• Do not invent causes. Do not claim knowledge of in-game positioning.</p>
            <p>
              • Minimum sample size before any trend claim: 3 sessions; below that say "not enough
              data yet"
            </p>
            <p>
              • Examples: "Stability RMS improved from X° to Y° over your last 5 sessions (n = 5)."
            </p>
            <p>• "Your close-range flick score is lower than medium range (X vs Y)."</p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
