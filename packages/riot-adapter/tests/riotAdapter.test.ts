import { describe, it, expect } from 'vitest';
import {
  AdapterError,
  FICTIONAL_SAMPLE_LABEL,
  MockRiotAdapter,
  RealRiotAdapter,
} from '../src/index.js';

describe('MockRiotAdapter', () => {
  it('returns fictional labeled fixtures for all 7 interface methods', async () => {
    const adapter = new MockRiotAdapter();
    expect(adapter.isMock).toBe(true);

    const account = await adapter.getVerifiedAccount();
    expect(account.isMock).toBe(true);
    expect(account.sampleLabel).toBe(FICTIONAL_SAMPLE_LABEL);

    const list = await adapter.getMatchList({ queue: 'competitive' });
    expect(list.isMock).toBe(true);
    expect(list.matches.length).toBeGreaterThan(0);

    const details = await adapter.getMatchDetails(list.matches[0]!.matchId);
    expect(details.isMock).toBe(true);
    expect(details.players.length).toBeGreaterThan(0);

    const recent = await adapter.getRecentMatches({ count: 2 });
    expect(recent).toHaveLength(2);

    const content = await adapter.getContent();
    expect(content.sampleLabel).toBe(FICTIONAL_SAMPLE_LABEL);
    expect(content.agents.length).toBeGreaterThan(0);

    const leaderboard = await adapter.getLeaderboard({ size: 1 });
    expect(leaderboard.entries).toHaveLength(1);
    expect(leaderboard.isMock).toBe(true);

    const status = await adapter.getPlatformStatus();
    expect(status.operational).toBe(true);
    expect(status.sampleLabel).toBe(FICTIONAL_SAMPLE_LABEL);
  });

  it('throws NOT_FOUND for unknown mock match ID', async () => {
    const adapter = new MockRiotAdapter();
    await expect(adapter.getMatchDetails('does-not-exist')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('includes a match intentionally missing headshot/totalHits fields', async () => {
    const adapter = new MockRiotAdapter();
    const m3 = await adapter.getMatchDetails('mock-match-003');
    expect(m3.players[0]?.headshots).toBeUndefined();
    expect(m3.players[0]?.totalHits).toBeUndefined();
  });
});

describe('RealRiotAdapter stubs', () => {
  it('throws NOT_IMPLEMENTED_UNTIL_APPROVED on all 7 methods', async () => {
    const adapter = new RealRiotAdapter();
    expect(adapter.isMock).toBe(false);
    const calls = [
      adapter.getVerifiedAccount(),
      adapter.getMatchList(),
      adapter.getMatchDetails('m1'),
      adapter.getRecentMatches(),
      adapter.getContent(),
      adapter.getLeaderboard(),
      adapter.getPlatformStatus(),
    ];
    for (const p of calls) {
      await expect(p).rejects.toBeInstanceOf(AdapterError);
      await expect(p).rejects.toMatchObject({ code: 'NOT_IMPLEMENTED_UNTIL_APPROVED' });
    }
  });
});
