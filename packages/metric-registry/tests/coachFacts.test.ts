import { describe, it, expect } from 'vitest';
import { buildTrackerCoachFacts } from '../src/coachFacts.js';

describe('buildTrackerCoachFacts', () => {
  it('returns honest empty fact with no invented causes when 0 matches exist', () => {
    const facts = buildTrackerCoachFacts({ matches: [], isMock: true });
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({
      id: 'tracker-no-matches',
      evidence: { sampleSize: 0, isConclusive: false, isMock: true },
    });
    expect(facts[0]?.fact).toContain('[FICTIONAL SAMPLE DATA]');
    expect(facts[0]?.suggestion.startsWith('Suggestion:')).toBe(true);
  });

  it('labels small samples as not conclusive and flags partial/unavailable HS%', () => {
    const facts = buildTrackerCoachFacts({
      isMock: true,
      matches: [
        {
          kills: 18,
          deaths: 12,
          won: true,
          completed: true,
          headshots: 9,
          totalHits: 36,
          agent: 'Phoenix',
          map: 'Ascent',
        },
        {
          kills: 14,
          deaths: 14,
          won: false,
          completed: true,
          agent: 'Phoenix',
          map: 'Bind',
        },
      ],
    });
    const recent = facts.find(f => f.id === 'tracker-recent-form')!;
    expect(recent.evidence.isConclusive).toBe(false);
    expect(recent.fact).toContain('sample too small to be conclusive');
    expect(recent.fact).toContain('[FICTIONAL SAMPLE DATA]');
    expect(recent.suggestion.startsWith('Suggestion:')).toBe(true);

    const agent = facts.find(f => f.id === 'tracker-agent-sample')!;
    expect(agent.title).toContain('not conclusive');
    expect(agent.evidence.sampleSize).toBe(2);

    const hs = facts.find(f => f.id === 'tracker-headshot-availability')!;
    expect(hs.title).toContain('PARTIAL');
  });

  it('marks >= 5 completed matches as conclusive without mock label when isMock is false', () => {
    const matches = Array.from({ length: 5 }, (_, i) => ({
      kills: 15,
      deaths: 10,
      won: i < 3,
      completed: true,
      headshots: 10,
      totalHits: 40,
      agent: 'Jett',
      map: 'Haven',
    }));
    const facts = buildTrackerCoachFacts({ matches, isMock: false });
    const recent = facts.find(f => f.id === 'tracker-recent-form')!;
    expect(recent.evidence.isConclusive).toBe(true);
    expect(recent.fact).not.toContain('FICTIONAL');
    expect(recent.fact).toContain('60.0%');
    expect(facts.some(f => f.id === 'tracker-headshot-availability')).toBe(false);
  });
});
