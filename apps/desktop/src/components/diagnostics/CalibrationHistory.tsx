import { useEffect, useState } from 'react';
import { getDataService } from '../../data/appData';
import type { CalibrationResult, DiagnosticRecord } from '../../data/schemas';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';

export interface CalibrationHistoryProps {
  readonly profileId: number;
}

export function CalibrationHistory({ profileId }: CalibrationHistoryProps) {
  const [calibrations, setCalibrations] = useState<CalibrationResult[]>([]);
  const [diagnostics, setDiagnostics] = useState<DiagnosticRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const ds = getDataService();
        const [cals, diags] = await Promise.all([
          ds.listCalibrations(profileId),
          ds.listDiagnostics(profileId),
        ]);
        if (!cancelled) {
          setCalibrations(cals);
          setDiagnostics(diags);
        }
      } catch (knownError) {
        if (!cancelled) {
          setError(knownError instanceof Error ? knownError.message : 'Failed to load history');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  const latestCalibration = calibrations.length > 0 ? calibrations[0] : null;
  const latestDiagnostic = diagnostics.length > 0 ? diagnostics[0] : null;

  return (
    <section className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Calibration history</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-sm text-[var(--color-muted)]">Loading history…</p>
          ) : error ? (
            <p className="text-sm text-[var(--color-danger)]">{error}</p>
          ) : calibrations.length === 0 ? (
            <EmptyState
              title="No calibration history yet"
              description="Run the Calibration Wizard to record DPI verification, idle noise, acceleration check, and event-rate results."
            />
          ) : (
            <>
              {latestCalibration && (
                <>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Latest calibration
                  </h3>
                  <div className="space-y-2 rounded border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3">
                    <p className="text-sm text-[var(--color-text)]">
                      <span className="font-mono">{latestCalibration.kind}</span> saved{' '}
                      <span className="font-mono">
                        {new Date(latestCalibration.created_at).toLocaleString()}
                      </span>
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      Result stored in result_json blob. Re-run the wizard to update.
                    </p>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-[var(--color-text)]">
                    All calibrations
                  </h3>
                  <div className="space-y-2">
                    {calibrations.map(c => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded border border-[var(--color-border)] p-2 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[var(--color-text)]">{c.kind}</p>
                          <p className="text-xs text-[var(--color-muted)]">
                            {new Date(c.created_at).toLocaleString()}
                          </p>
                        </div>
                        <Badge variant="neutral">profile {c.profile_id}</Badge>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Diagnostic history</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? null : error ? (
            <p className="text-sm text-[var(--color-danger)]">{error}</p>
          ) : diagnostics.length === 0 ? (
            <EmptyState
              title="No diagnostic history yet"
              description="Run Movement Smoothness, Click-Response, and Stability Hold tests to build a history."
            />
          ) : (
            <>
              {latestDiagnostic && (
                <>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Latest diagnostic
                  </h3>
                  <div className="space-y-2 rounded border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3">
                    <p className="text-sm text-[var(--color-text)]">
                      <span className="font-mono">{latestDiagnostic.kind}</span> saved{' '}
                      <span className="font-mono">
                        {new Date(latestDiagnostic.created_at).toLocaleString()}
                      </span>
                    </p>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-[var(--color-text)]">
                    All diagnostics
                  </h3>
                  <div className="space-y-2">
                    {diagnostics.map(d => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded border border-[var(--color-border)] p-2 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[var(--color-text)]">{d.kind}</p>
                          <p className="text-xs text-[var(--color-muted)]">
                            {new Date(d.created_at).toLocaleString()}
                          </p>
                        </div>
                        <Badge variant="neutral">profile {d.profile_id}</Badge>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
