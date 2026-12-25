import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';

export function TrackerPage() {
  return (
    <div
      className="mx-auto flex min-h-[calc(100vh-140px)] max-w-2xl items-center justify-center p-6"
      data-testid="tracker-page"
    >
      <section
        className="w-full border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-10 text-center"
        aria-labelledby="tracker-coming-soon-title"
      >
        <div className="mb-4 flex justify-center">
          <Badge variant="warn">Coming Soon</Badge>
        </div>
        <h1
          id="tracker-coming-soon-title"
          className="font-display text-5xl font-bold tracking-wide text-[var(--text)] uppercase"
        >
          Coming Soon
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-[var(--muted)]">
          Match Tracker is coming soon. It will only use official, game-permitted APIs once access
          is approved. Your aim trainer, sensitivity lab, and mouse diagnostics remain 100% offline.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/training" className="btn btn-primary">
            Open Aim Trainer
          </Link>
          <Link to="/" className="btn btn-secondary">
            Back to Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
