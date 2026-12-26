import { useEffect } from 'react';
import { formatMegabytes } from '../../services/updateService';
import { useUpdateStore } from '../../state/useUpdateStore';

export function UpdateModal() {
  const {
    modalOpen,
    status,
    currentVersion,
    release,
    progress,
    error,
    startDownload,
    restartAndInstall,
    dismissModal,
  } = useUpdateStore();

  useEffect(() => {
    if (!modalOpen || !release || release.isCritical) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, release, dismissModal]);

  if (!modalOpen || !release) return null;

  const pct = progress?.percent ?? 0;
  const loadedMb = progress ? formatMegabytes(progress.loadedBytes) : '0.0 MB';
  const totalMb = progress && progress.totalBytes > 0 ? formatMegabytes(progress.totalBytes) : '—';
  const speedMb =
    progress && progress.speedBytesPerSec > 0
      ? `${formatMegabytes(progress.speedBytesPerSec)}/s`
      : '—';

  return (
    <div
      className="auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Update available"
      data-testid="update-modal"
    >
      <div className="auth-card update-card">
        <div className="auth-card-header">
          <div>
            <p className="auth-eyebrow">
              {release.isCritical ? 'Critical Update Required' : 'Update Available'}
            </p>
            <h2 className="auth-title">{release.name}</h2>
            <p className="update-versions" data-testid="update-version-diff">
              v{currentVersion.replace(/^v/i, '')} → v{release.version}
            </p>
          </div>
          {release.isCritical && (
            <span className="update-critical-badge" data-testid="update-critical-badge">
              CRITICAL
            </span>
          )}
        </div>

        <div className="update-changelog" data-testid="update-changelog">
          <p className="update-changelog-label">Patch Notes</p>
          <pre className="update-changelog-body">{release.changelog}</pre>
        </div>

        {status === 'downloading' && (
          <div className="update-progress" data-testid="update-progress">
            <div className="update-progress-track">
              <div className="update-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="update-progress-meta">
              <span>{pct}%</span>
              <span>
                {loadedMb} / {totalMb}
              </span>
              <span>{speedMb}</span>
            </div>
          </div>
        )}

        {error && (
          <p className="auth-feedback auth-feedback--error" role="alert">
            {error}
          </p>
        )}

        <div className="update-actions">
          {status === 'ready' ? (
            <button
              type="button"
              className="auth-submit-btn"
              onClick={restartAndInstall}
              data-testid="update-restart-btn"
            >
              Restart &amp; Install
            </button>
          ) : (
            <button
              type="button"
              className="auth-submit-btn"
              onClick={() => void startDownload()}
              disabled={status === 'downloading'}
              data-testid="update-now-btn"
            >
              {status === 'downloading' ? 'Downloading...' : 'Update Now'}
            </button>
          )}

          {!release.isCritical && status !== 'downloading' && (
            <button
              type="button"
              className="auth-guest-btn"
              onClick={dismissModal}
              data-testid="update-later-btn"
            >
              Remind Me Later
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
