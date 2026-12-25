import { useMemo, useState } from 'react';
import { computeKdRatio } from '@valo-sens-lab/metric-registry';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import { MatchDetailsModal } from './MatchDetailsModal';
import type { StoredTrackerMatch } from './trackerService';

interface MatchHistoryTabProps {
  readonly matches: readonly StoredTrackerMatch[];
}

const PAGE_SIZE = 5;

export function MatchHistoryTab({ matches }: MatchHistoryTabProps) {
  const [mapFilter, setMapFilter] = useState('');
  const [agentFilter, setAgentFilter] = useState('');
  const [queueFilter, setQueueFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'win' | 'loss'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'kills' | 'score'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<StoredTrackerMatch | null>(null);

  const maps = useMemo(() => [...new Set(matches.map(m => m.map))].sort(), [matches]);
  const agents = useMemo(() => [...new Set(matches.map(m => m.player.agent))].sort(), [matches]);
  const queues = useMemo(() => [...new Set(matches.map(m => m.queue))].sort(), [matches]);

  const filtered = useMemo(() => {
    const rows = matches.filter(m => {
      if (mapFilter && m.map !== mapFilter) return false;
      if (agentFilter && m.player.agent !== agentFilter) return false;
      if (queueFilter && m.queue !== queueFilter) return false;
      if (outcomeFilter === 'win' && !m.player.won) return false;
      if (outcomeFilter === 'loss' && m.player.won) return false;
      const day = m.startedAt.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    });
    rows.sort((a, b) => {
      let diff: number;
      if (sortBy === 'kills') diff = a.player.kills - b.player.kills;
      else if (sortBy === 'score') diff = a.player.score - b.player.score;
      else diff = a.startedAt.localeCompare(b.startedAt);
      return sortDir === 'asc' ? diff : -diff;
    });
    return rows;
  }, [
    matches,
    mapFilter,
    agentFilter,
    queueFilter,
    outcomeFilter,
    dateFrom,
    dateTo,
    sortBy,
    sortDir,
  ]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Match History</CardTitle>
        <CardDescription>
          Filter, sort, and inspect synced sample matches. Missing fields always display
          &ldquo;Unavailable&rdquo;.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <select
            aria-label="Filter by map"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            value={mapFilter}
            onChange={e => {
              setMapFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All maps</option>
            {maps.map(m => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by agent"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            value={agentFilter}
            onChange={e => {
              setAgentFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All agents</option>
            {agents.map(a => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by queue"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            value={queueFilter}
            onChange={e => {
              setQueueFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All queues</option>
            {queues.map(q => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by outcome"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            value={outcomeFilter}
            onChange={e => {
              setOutcomeFilter(e.target.value as 'all' | 'win' | 'loss');
              setPage(0);
            }}
          >
            <option value="all">All outcomes</option>
            <option value="win">Wins</option>
            <option value="loss">Losses</option>
          </select>
          <input
            aria-label="From date"
            type="date"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            value={dateFrom}
            onChange={e => {
              setDateFrom(e.target.value);
              setPage(0);
            }}
          />
          <input
            aria-label="To date"
            type="date"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            value={dateTo}
            onChange={e => {
              setDateTo(e.target.value);
              setPage(0);
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span>
            {filtered.length} matching match{filtered.length === 1 ? '' : 'es'}
          </span>
          <div className="flex items-center gap-2">
            <label>
              Sort:{' '}
              <select
                aria-label="Sort matches by"
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2 py-1 text-xs text-[var(--text-primary)]"
                value={sortBy}
                onChange={e => setSortBy(e.target.value as 'date' | 'kills' | 'score')}
              >
                <option value="date">Date</option>
                <option value="kills">Kills</option>
                <option value="score">Score</option>
              </select>
            </label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))}
            >
              {sortDir === 'asc' ? 'Asc' : 'Desc'}
            </Button>
          </div>
        </div>

        {pageRows.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-secondary)]">
            No synced matches match the current filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Map</th>
                  <th className="py-2 pr-3">Agent</th>
                  <th className="py-2 pr-3">Result</th>
                  <th className="py-2 pr-3 text-right">K/D/A</th>
                  <th className="py-2 pr-3 text-right">K/D</th>
                  <th className="py-2 pr-3 text-right">Score</th>
                  <th className="py-2 text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(m => {
                  const kd = computeKdRatio(m.player.kills, m.player.deaths);
                  return (
                    <tr
                      key={m.matchId}
                      className="border-b border-[var(--border-subtle)]/60 text-[var(--text-primary)]"
                    >
                      <td className="py-2 pr-3 font-mono">{m.startedAt.slice(0, 10)}</td>
                      <td className="py-2 pr-3">{m.map}</td>
                      <td className="py-2 pr-3">{m.player.agent}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={m.player.won ? 'ok' : 'danger'} size="sm">
                          {m.player.won ? 'Win' : 'Loss'}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {m.player.kills}/{m.player.deaths}/{m.player.assists}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {kd.value !== null ? kd.value.toFixed(2) : 'Unavailable'}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">{m.player.score}</td>
                      <td className="py-2 text-right">
                        <Button variant="ghost" size="sm" onClick={() => setSelected(m)}>
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pageCount > 1 && (
          <div className="flex items-center justify-end gap-2 text-xs">
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage === 0}
              onClick={() => setPage(p => Math.max(0, p - 1))}
            >
              Prev
            </Button>
            <span className="text-[var(--text-secondary)]">
              Page {safePage + 1} of {pageCount}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage >= pageCount - 1}
              onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))}
            >
              Next
            </Button>
          </div>
        )}

        <MatchDetailsModal match={selected} onClose={() => setSelected(null)} />
      </CardContent>
    </Card>
  );
}
