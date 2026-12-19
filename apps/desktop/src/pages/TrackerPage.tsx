import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { TrackerComingSoonIcon } from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';

export function TrackerPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6" data-testid="tracker-page">
      <header className="flex items-center gap-3 space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Valorant Tracker</h1>
        <Badge variant="warn">Coming Soon</Badge>
      </header>

      <Card>
        <CardContent className="py-12 text-center">
          <TrackerComingSoonIcon />
          <h3 className="empty-state-title mt-4">Valorant Tracker — Coming Soon (Stage 2)</h3>
          <div className="mx-auto mt-4 max-w-2xl space-y-4 text-left text-sm">
            <p>The Valorant Tracker is gated until Stage 2 and requires official Riot approval.</p>
            <p>
              Stage 1 is fully offline: aim trainer, Sensitivity Lab, mouse diagnostics, local
              analytics, and coaching. No network calls are made by this application in Stage 1.
            </p>
            <p>
              When Stage 2 begins (only after human says <code>START STAGE 2</code>), the tracker
              will be built using:
            </p>
            <ul className="mx-auto mb-4 max-w-md list-inside list-disc space-y-2 text-left">
              <li>
                Mock Riot adapter with clearly fictional fixtures (labeled as sample/fictional)
              </li>
              <li>Real Riot adapter as typed stubs throwing NOT_IMPLEMENTED_UNTIL_APPROVED</li>
              <li>Only officially approved Riot APIs and Riot Sign On (RSO)</li>
              <li>No Riot API keys or secrets in the desktop app</li>
              <li>Local DB additions for synced matches, cached content, sync state</li>
              <li>Backend with mock auth, consent, privacy enforcement, public profiles</li>
            </ul>
            <p>
              Stage 3 (real Riot integration) only after human confirms Riot approval and provides
              credentials through environment variables on the hosting side.
            </p>
            <p className="text-[var(--color-muted)]">
              This page makes zero network calls. All data shown here is static text.
            </p>
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby="stage2-heading" className="space-y-4">
        <h2 id="stage2-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Stage 2 Deliverables (Planned)
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Metric Registry</CardTitle>
              <CardDescription>
                Each metric has id, name, source, formula, validation rules, availability state.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 9</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Riot Adapter Interface</CardTitle>
              <CardDescription>
                MockRiotAdapter (fictional fixtures) + RealRiotAdapter (stubs).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 9</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Tracker UI</CardTitle>
              <CardDescription>
                Player Overview, Match History, Match Details, Performance Analytics, Rank,
                Content/Status.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 9</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Local DB Migration</CardTitle>
              <CardDescription>
                synced_matches, match_player_stats, cached_content, sync_state,
                local_metric_snapshots.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 9</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Sync Engine</CardTitle>
              <CardDescription>
                Initial/incremental sync, dedupe, idempotent writes, retries, rate limiting, manual
                refresh.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 9</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Backend</CardTitle>
              <CardDescription>
                Fastify + PostgreSQL, mock RSO auth, consent, public profiles, audit, Docker
                deployable.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 10</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Website</CardTitle>
              <CardDescription>
                Home, Features, Download, Docs, Privacy, Terms, Support, Contact, Riot application
                checklist.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 11</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Privacy Model</CardTitle>
              <CardDescription>
                Private by default, opt-in public profile, field-level toggles, instant unpublish,
                delete, export.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="neutral">Phase 10</Badge>
            </CardContent>
          </Card>
        </div>
      </section>

      <section
        aria-labelledby="principles-heading"
        className="space-y-4 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="principles-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Principles
        </h2>
        <Card variant="outlined">
          <CardContent className="space-y-2 text-sm text-[var(--color-muted)]">
            <p>
              • The tracker is optional and online; the trainer stays offline-capable and never
              depends on the backend.
            </p>
            <p>
              • Use only officially approved Riot APIs and Riot Sign On (RSO). Verify from Riot's
              current official developer documentation.
            </p>
            <p>
              • Riot production access and RSO require registering the product with Riot and
              approval; personal VALORANT API keys are not offered.
            </p>
            <p>
              • NEVER place a Riot API key or RSO client secret in the desktop app, the website
              bundle, logs, or the repository.
            </p>
            <p>
              • Do not request Riot passwords. Do not imitate Riot's login. Do not scrape unofficial
              sites. Do not reverse-engineer private endpoints.
            </p>
            <p>
              • Label every metric by source. Show explicit "unavailable" states for missing data.
            </p>
            <p>
              • Training data stays local unless explicitly shared. No public leaderboards by
              default.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
