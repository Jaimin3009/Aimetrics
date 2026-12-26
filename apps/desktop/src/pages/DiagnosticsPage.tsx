import { useState } from 'react';
import { Card, CardDescription, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useProfileStore } from '../state/useProfileStore';
import {
  CalibrationWizard,
  MovementSmoothnessTest,
  ClickResponseTest,
  StabilityHoldTest,
  CalibrationHistory,
} from '../components/diagnostics';

export function DiagnosticsPage() {
  const { activeProfile } = useProfileStore();
  const [wizardOpen, setWizardOpen] = useState(false);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6" data-testid="diagnostics-page">
      <header className="space-y-2">
        <h1 className="font-display text-4xl font-bold tracking-wide text-[var(--color-text)] uppercase">
          Mouse Diagnostics
        </h1>
        <p className="text-[var(--color-muted)]">
          Verify your mouse setup, run the guided calibration wizard, and check for acceleration and
          sensor noise. All measurements are made locally in the browser; nothing is sent anywhere.
        </p>
      </header>

      {!activeProfile && (
        <Card>
          <CardContent className="p-4">
            <EmptyState
              title="No active profile"
              description="Create or select a profile on the Dashboard before running diagnostics."
            />
          </CardContent>
        </Card>
      )}

      {activeProfile && (
        <>
          <section aria-labelledby="calibration-wizard-heading" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="calibration-wizard-heading"
                className="text-xl font-semibold text-[var(--color-text)]"
              >
                Calibration Wizard
              </h2>
              <Button
                variant="primary"
                onClick={() => setWizardOpen(true)}
                data-testid="start-calibration"
              >
                Launch Calibration Wizard
              </Button>
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Guided Calibration</CardTitle>
                <CardDescription>
                  Six steps: profile check → idle noise → swipe distance → acceleration → event rate
                  → summary. count_scale is only applied to your profile if you explicitly confirm
                  it.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                <p className="text-sm text-[var(--color-muted)]">
                  Can be launched from here, skipped at any time, and redone later. Results are
                  saved to your calibration history.
                </p>
              </CardContent>
            </Card>
            {wizardOpen && (
              <Card className="mt-3">
                <CardContent className="p-4">
                  <CalibrationWizard onClose={() => setWizardOpen(false)} />
                </CardContent>
              </Card>
            )}
          </section>

          <section aria-labelledby="diagnostic-tests-heading" className="space-y-4">
            <h2
              id="diagnostic-tests-heading"
              className="text-xl font-semibold text-[var(--color-text)]"
            >
              Diagnostic Tests
            </h2>
            <div className="space-y-4">
              <MovementSmoothnessTest />
              <ClickResponseTest />
              <StabilityHoldTest />
            </div>
          </section>

          <section aria-labelledby="history-heading" className="space-y-4">
            <h2 id="history-heading" className="text-xl font-semibold text-[var(--color-text)]">
              Calibration & Diagnostic History
            </h2>
            <CalibrationHistory profileId={activeProfile.id} />
          </section>

          <section
            aria-labelledby="notes-heading"
            className="space-y-4 border-t border-[var(--color-border)] pt-4"
          >
            <h2 id="notes-heading" className="text-xl font-semibold text-[var(--color-text)]">
              Important Notes
            </h2>
            <Card variant="outlined">
              <CardContent className="space-y-2 text-sm text-[var(--color-muted)]">
                <p>
                  • This app cannot detect hardware information that Windows or the browser does not
                  expose (no hardware polling-rate reading, no OS settings detection).
                </p>
                <p>movement jitter measured by this test; not a medical assessment.</p>
                <p>• We do not change any Windows settings. Only guidance text is shown.</p>
                <p>• Event rate is a browser estimate, not a hardware polling-rate reading.</p>
                <p>
                  • To disable pointer acceleration on Windows: open Mouse Settings → Additional
                  mouse options → Pointer Options → uncheck "Enhance pointer precision".
                </p>
                <p>
                  • Measured DPI may differ from marketed DPI due to sensor implementation and
                  surface. count_scale is only applied when you explicitly confirm it in the wizard.
                </p>
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
