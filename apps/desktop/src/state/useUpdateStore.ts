import { create } from 'zustand';
import {
  checkLatestRelease,
  downloadReleaseAsset,
  getUpdateConfig,
  isUpdaterConfigured,
  triggerInstallerSave,
  type DownloadProgress,
  type UpdateRelease,
} from '../services/updateService';

export type UpdateStatus =
  'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'up-to-date' | 'error';

interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  configured: boolean;
  release: UpdateRelease | null;
  progress: DownloadProgress | null;
  downloadedBlob: Blob | null;
  error: string | null;
  modalOpen: boolean;

  checkForUpdates: (opts?: { manual?: boolean }) => Promise<void>;
  startDownload: () => Promise<void>;
  restartAndInstall: () => void;
  dismissModal: () => void;
}

const DISMISSED_KEY = 'aimetrics-update-dismissed-version';

function getDismissedVersion(): string | null {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

function setDismissedVersion(version: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, version);
  } catch {
    // ignore storage errors
  }
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: 'idle',
  currentVersion: getUpdateConfig().currentVersion,
  configured: isUpdaterConfigured(),
  release: null,
  progress: null,
  downloadedBlob: null,
  error: null,
  modalOpen: false,

  checkForUpdates: async opts => {
    const manual = opts?.manual === true;
    // Never interrupt an active aim drill with automatic update checks.
    if (
      !manual &&
      typeof document !== 'undefined' &&
      document.body.classList.contains('arena-active')
    ) {
      return;
    }
    const cfg = getUpdateConfig();
    if (!isUpdaterConfigured(cfg)) {
      if (manual) {
        set({
          status: 'idle',
          configured: false,
          currentVersion: cfg.currentVersion,
          error: 'Updater not configured. Set VITE_GITHUB_OWNER & VITE_GITHUB_REPO in .env.',
        });
      }
      return;
    }
    set({ status: 'checking', error: null, currentVersion: cfg.currentVersion, configured: true });
    const latest = await checkLatestRelease(cfg);
    if (!latest) {
      // Fail silently on startup; only report "Up to date" when manually clicked.
      set({ status: manual ? 'up-to-date' : 'idle', release: null, modalOpen: false });
      return;
    }
    if (!manual && !latest.isCritical && getDismissedVersion() === latest.version) {
      set({ status: 'available', release: latest, modalOpen: false });
      return;
    }
    set({ status: 'available', release: latest, modalOpen: true, error: null });
  },

  startDownload: async () => {
    const { release } = get();
    if (!release) return;
    if (!release.asset) {
      if (release.htmlUrl) {
        window.open(release.htmlUrl, '_blank', 'noopener,noreferrer');
      }
      set({ status: 'ready', error: null });
      return;
    }
    set({
      status: 'downloading',
      error: null,
      progress: {
        percent: 0,
        loadedBytes: 0,
        totalBytes: release.asset.sizeBytes,
        speedBytesPerSec: 0,
      },
    });
    try {
      const blob = await downloadReleaseAsset(release.asset, progress => {
        set({ progress });
      });
      set({ status: 'ready', downloadedBlob: blob, error: null });
    } catch (err) {
      set({
        status: 'error',
        error: err instanceof Error ? err.message : 'Download failed. Please try again.',
      });
    }
  },

  restartAndInstall: () => {
    const { downloadedBlob, release } = get();
    if (downloadedBlob && release?.asset) {
      triggerInstallerSave(downloadedBlob, release.asset.name);
    } else if (release?.htmlUrl) {
      window.open(release.htmlUrl, '_blank', 'noopener,noreferrer');
    }
    set({ modalOpen: false });
  },

  dismissModal: () => {
    const { release } = get();
    if (release?.isCritical) return;
    if (release) setDismissedVersion(release.version);
    set({ modalOpen: false });
  },
}));
