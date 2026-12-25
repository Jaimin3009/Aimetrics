import { computeHeadshotPct, computeKdRatio } from '@valo-sens-lab/metric-registry';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import type { StoredTrackerMatch } from './trackerService';

interface MatchDetailsModalProps {
  readonly match: StoredTrackerMatch | null;
  readonly onClose: () => void;
}

export function MatchDetailsModal({ match, onClose }: MatchDetailsModalProps) {
  if (!match) return null;
  const p = match.player;
  const kd = computeKdRatio(p.kills, p.deaths);
  const hs = computeHeadshotPct(p.headshots ?? null, p.totalHits ?? null);

  const fields: { readonly label: string; readonly value: string; readonly note?: string }[] = [
    { label: 'Match ID', value: match.matchId },
    { label: 'Queue', value: match.queue },
    { label: 'Map', value: match.map },
    { label: 'Agent', value: p.agent },
    { label: 'Outcome', value: p.won ? 'Win' : 'Loss' },
    { label: 'Rounds Played', value: String(match.roundsPlayed) },
    { label: 'Kills / Deaths / Assists', value: `${p.kills} / ${p.deaths} / ${p.assists}` },
    {
      label: 'K/D Ratio',
      value: kd.value !== null ? kd.value.toFixed(2) : 'Unavailable',
      ...(kd.reason ? { note: kd.reason } : {}),
    },
    { label: 'Combat Score', value: String(p.score) },
    {
      label: 'Damage Dealt',
      value:
        p.damageDealt !== undefined && p.damageDealt !== null
          ? String(p.damageDealt)
          : 'Unavailable',
    },
    {
      label: 'Headshots',
      value:
        p.headshots !== undefined && p.headshots !== null ? String(p.headshots) : 'Unavailable',
    },
    {
      label: 'Total Hits',
      value:
        p.totalHits !== undefined && p.totalHits !== null ? String(p.totalHits) : 'Unavailable',
    },
    {
      label: 'Headshot %',
      value: hs.value !== null ? `${hs.value.toFixed(1)}%` : 'Unavailable',
      ...(hs.reason ? { note: hs.reason } : {}),
    },
  ];

  return (
    <Modal isOpen={true} onClose={onClose} title={`Match Details · ${match.map}`} size="lg">
      <div className="space-y-4" data-testid="match-details-modal">
        {match.isMock && (
          <div className="flex items-center gap-2 rounded-lg border border-[var(--color-orange)]/40 bg-[var(--color-orange)]/10 px-3 py-2 text-xs text-[var(--color-orange)]">
            <Badge variant="warn" size="sm">
              Fictional
            </Badge>
            <span>{match.sampleLabel ?? 'FICTIONAL SAMPLE DATA'} — not real Riot match data.</span>
          </div>
        )}
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {fields.map(field => (
            <div
              key={field.label}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3"
            >
              <dt className="text-xs text-[var(--text-secondary)]">{field.label}</dt>
              <dd
                className={`mt-1 font-mono text-sm font-semibold ${
                  field.value === 'Unavailable'
                    ? 'text-[var(--text-secondary)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {field.value}
              </dd>
              {field.note && (
                <p className="mt-0.5 text-[11px] text-[var(--color-orange)]">{field.note}</p>
              )}
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
