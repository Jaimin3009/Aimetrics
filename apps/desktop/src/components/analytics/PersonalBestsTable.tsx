import { EmptyState } from '../ui/EmptyState';
import { Badge } from '../ui/Badge';
import type { PersonalBestRecord } from '../../data/schemas';

export interface PersonalBestsTableProps {
  readonly records: readonly PersonalBestRecord[];
}

function formatConfigHash(hash: string): string {
  if (hash.startsWith('training:')) {
    try {
      const parsed = JSON.parse(hash.slice('training:'.length)) as Record<string, unknown>;
      const durationMs = typeof parsed['durationMs'] === 'number' ? parsed['durationMs'] : null;
      const sens = typeof parsed['sens'] === 'number' ? parsed['sens'] : null;
      const opts = parsed['modeOptions'];
      const parts: string[] = [];
      if (durationMs !== null) parts.push(`${Math.round(durationMs / 1000)}s`);
      if (sens !== null) parts.push(`sens ${sens}`);
      if (opts && typeof opts === 'object') {
        for (const [k, val] of Object.entries(opts as Record<string, unknown>)) {
          parts.push(`${k}: ${String(val)}`);
        }
      }
      return parts.length > 0 ? parts.join(' · ') : hash;
    } catch {
      return hash;
    }
  }
  const gridMatch = /^gridshot:([^:]+):(\d+):(.+)$/.exec(hash);
  if (gridMatch) {
    return `size ${gridMatch[1]} · ${Math.round(Number(gridMatch[2]) / 1000)}s · sens ${gridMatch[3]}`;
  }
  return hash;
}

/** Like-for-like personal bests table keyed by mode + config hash (Section 11.4). */
export function PersonalBestsTable({ records }: PersonalBestsTableProps) {
  if (records.length === 0) {
    return (
      <EmptyState
        title="No personal bests yet"
        description="Complete training sessions to set personal bests. Bests are tracked strictly per mode + config hash (size, speed, duration, sensitivity)."
      />
    );
  }

  const sorted = [...records].sort((a, b) => {
    if (a.mode !== b.mode) return a.mode < b.mode ? -1 : 1;
    return b.best_score - a.best_score;
  });

  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
      <table className="w-full text-left text-sm" data-testid="personal-bests-table">
        <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-tertiary)] text-xs text-[var(--text-secondary)] uppercase">
          <tr>
            <th className="px-4 py-3 font-medium">Mode</th>
            <th className="px-4 py-3 font-medium">Config (like-for-like key)</th>
            <th className="px-4 py-3 text-right font-medium">Best Score</th>
            <th className="px-4 py-3 text-right font-medium">Session</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {sorted.map(record => (
            <tr
              key={`${record.mode}::${record.config_hash}`}
              className="bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)]"
            >
              <td className="px-4 py-3">
                <Badge variant="neutral" size="sm">
                  {record.mode}
                </Badge>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                {formatConfigHash(record.config_hash)}
              </td>
              <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--text-primary)]">
                {record.best_score.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </td>
              <td className="px-4 py-3 text-right font-mono text-xs text-[var(--text-secondary)]">
                {record.session_id !== null ? `#${record.session_id}` : 'Unavailable'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
