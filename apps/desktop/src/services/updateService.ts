/**
 * Lightweight GitHub Releases auto-updater service (zero extra dependencies).
 * Queries `releases/latest` only when VITE_GITHUB_OWNER & VITE_GITHUB_REPO are set.
 * Fails silently when offline or unreachable so gameplay is never interrupted.
 */

export interface UpdateConfig {
  readonly owner: string;
  readonly repo: string;
  readonly currentVersion: string;
}

export interface ReleaseAsset {
  readonly name: string;
  readonly browserDownloadUrl: string;
  readonly sizeBytes: number;
}

export interface UpdateRelease {
  readonly version: string;
  readonly tagName: string;
  readonly name: string;
  readonly changelog: string;
  readonly htmlUrl: string;
  readonly isCritical: boolean;
  readonly asset: ReleaseAsset | null;
}

export interface DownloadProgress {
  readonly percent: number;
  readonly loadedBytes: number;
  readonly totalBytes: number;
  readonly speedBytesPerSec: number;
}

const DEFAULT_VERSION = '0.0.0';

export function getUpdateConfig(): UpdateConfig {
  const owner = String(import.meta.env?.['VITE_GITHUB_OWNER'] ?? '').trim();
  const repo = String(import.meta.env?.['VITE_GITHUB_REPO'] ?? '').trim();
  const currentVersion =
    String(import.meta.env?.['VITE_APP_VERSION'] ?? '').trim() || DEFAULT_VERSION;
  return { owner, repo, currentVersion };
}

export function isUpdaterConfigured(config: UpdateConfig = getUpdateConfig()): boolean {
  return config.owner.length > 0 && config.repo.length > 0;
}

/**
 * Compares two semantic version strings (e.g. "v1.0.0" vs "1.2.3").
 * Returns true strictly when `candidate` is newer than `current`.
 */
export function isNewerVersion(current: string, candidate: string): boolean {
  const parse = (v: string): [number, number, number] => {
    const clean = v.trim().replace(/^v/i, '').split('-')[0] ?? '0.0.0';
    const parts = clean.split('.').map(n => {
      const parsed = Number.parseInt(n, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    });
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };
  const [cMaj, cMin, cPat] = parse(current);
  const [nMaj, nMin, nPat] = parse(candidate);
  if (nMaj !== cMaj) return nMaj > cMaj;
  if (nMin !== cMin) return nMin > cMin;
  return nPat > cPat;
}

export function isCriticalRelease(tagName: string, body: string): boolean {
  return /\[CRITICAL\]/i.test(tagName) || /\[CRITICAL\]/i.test(body);
}

function pickInstallerAsset(assets: readonly Record<string, unknown>[]): ReleaseAsset | null {
  const mapped: ReleaseAsset[] = assets
    .map(a => ({
      name: typeof a['name'] === 'string' ? a['name'] : '',
      browserDownloadUrl:
        typeof a['browser_download_url'] === 'string' ? a['browser_download_url'] : '',
      sizeBytes: typeof a['size'] === 'number' ? a['size'] : 0,
    }))
    .filter(a => a.name && a.browserDownloadUrl);

  if (mapped.length === 0) return null;
  // Prefer Windows installer (.exe / .msi), otherwise first asset.
  const winSetup = mapped.find(a => /setup.*\.exe$/i.test(a.name) || /\.msi$/i.test(a.name));
  if (winSetup) return winSetup;
  const anyExe = mapped.find(a => /\.exe$/i.test(a.name));
  return anyExe ?? mapped[0] ?? null;
}

export async function checkLatestRelease(
  config: UpdateConfig = getUpdateConfig()
): Promise<UpdateRelease | null> {
  if (!isUpdaterConfigured(config)) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  try {
    const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/releases/latest`;
    const res = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, unknown>;
    const tagName = typeof json['tag_name'] === 'string' ? json['tag_name'] : '';
    if (!tagName || !isNewerVersion(config.currentVersion, tagName)) return null;
    const body = typeof json['body'] === 'string' ? json['body'] : '';
    const rawAssets = Array.isArray(json['assets'])
      ? (json['assets'] as Record<string, unknown>[])
      : [];
    return {
      version: tagName.replace(/^v/i, ''),
      tagName,
      name: typeof json['name'] === 'string' && json['name'] ? json['name'] : tagName,
      changelog: body || 'No release notes provided.',
      htmlUrl: typeof json['html_url'] === 'string' ? json['html_url'] : '',
      isCritical: isCriticalRelease(tagName, body),
      asset: pickInstallerAsset(rawAssets),
    };
  } catch {
    // Offline or GitHub unreachable — fail silently per requirements.
    return null;
  }
}

export async function downloadReleaseAsset(
  asset: ReleaseAsset,
  onProgress: (progress: DownloadProgress) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const res = await fetch(asset.browserDownloadUrl, signal ? { signal } : undefined);
  if (!res.ok) {
    throw new Error(`Download failed (HTTP ${res.status})`);
  }
  const contentLen = Number(res.headers.get('content-length') ?? 0);
  const totalBytes = contentLen > 0 ? contentLen : asset.sizeBytes;
  const startedAt = performance.now();

  if (!res.body) {
    const blob = await res.blob();
    onProgress({
      percent: 100,
      loadedBytes: blob.size,
      totalBytes: blob.size,
      speedBytesPerSec: 0,
    });
    return blob;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loadedBytes += value.byteLength;
      const elapsedSec = Math.max((performance.now() - startedAt) / 1000, 0.05);
      const speedBytesPerSec = loadedBytes / elapsedSec;
      const percent =
        totalBytes > 0 ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100)) : 0;
      onProgress({ percent, loadedBytes, totalBytes, speedBytesPerSec });
    }
  }

  const blob = new Blob(chunks as BlobPart[], { type: 'application/octet-stream' });
  const elapsedSec = Math.max((performance.now() - startedAt) / 1000, 0.05);
  onProgress({
    percent: 100,
    loadedBytes: blob.size,
    totalBytes: totalBytes || blob.size,
    speedBytesPerSec: blob.size / elapsedSec,
  });
  return blob;
}

export function triggerInstallerSave(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
