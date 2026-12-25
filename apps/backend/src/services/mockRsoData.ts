import type { PublicProfileVisibility, Region, Shard } from '../schemas.js';

export interface MockPersona {
  readonly personaId: string;
  readonly mockSubject: string;
  readonly displayName: string;
  readonly gameName: string;
  readonly tagLine: string;
  readonly region: Region;
  readonly shard: Shard;
}

export const MOCK_PERSONAS: readonly MockPersona[] = [
  {
    personaId: 'fictional-duelist',
    mockSubject: 'mock-rso:fictional-duelist-001',
    displayName: 'FictionalSampleOne',
    gameName: 'SampleDuelist',
    tagLine: 'MOCK',
    region: 'americas',
    shard: 'na',
  },
  {
    personaId: 'fictional-controller',
    mockSubject: 'mock-rso:fictional-controller-002',
    displayName: 'FictionalSampleTwo',
    gameName: 'SampleSmoke',
    tagLine: 'DEMO',
    region: 'europe',
    shard: 'eu',
  },
];

export function resolveMockPersona(personaId?: string): MockPersona {
  const found = MOCK_PERSONAS.find(p => p.personaId === personaId);
  if (found) {
    return found;
  }
  const fallback = MOCK_PERSONAS[0];
  if (!fallback) {
    throw new Error('No mock personas configured.');
  }
  return fallback;
}

export interface FictionalProfileSnapshot {
  readonly displayName: string;
  readonly rank: string;
  readonly kd: number;
  readonly winRatePct: number;
  readonly matchCount: number;
  readonly topAgents: readonly { readonly name: string; readonly matches: number }[];
  readonly topMaps: readonly { readonly name: string; readonly matches: number }[];
  readonly recentMatches: readonly {
    readonly matchId: string;
    readonly map: string;
    readonly agent: string;
    readonly score: string;
    readonly result: 'win' | 'loss';
    readonly isMock: true;
  }[];
  readonly sensitivity: {
    readonly dpi: number;
    readonly sens: number;
    readonly eDpi: number;
    readonly cmPer360: number;
    readonly inPer360: number;
  };
}

/**
 * Fictional sample stats for Stage 2 previewing only.
 * Uses the exact cm/360 formula: eDPI = DPI * sens; cm/360 = 914.4 / (0.07 * eDPI).
 */
export function buildFictionalSnapshot(displayName: string): FictionalProfileSnapshot {
  const dpi = 800;
  const sens = 0.35;
  const eDpi = dpi * sens;
  const cmPer360 = Number((914.4 / (0.07 * eDpi)).toFixed(2));
  const inPer360 = Number((cmPer360 / 2.54).toFixed(2));

  return {
    displayName,
    rank: 'Ascendant I (FICTIONAL)',
    kd: 1.18,
    winRatePct: 54.5,
    matchCount: 22,
    topAgents: [
      { name: 'Jett', matches: 10 },
      { name: 'Omen', matches: 7 },
      { name: 'Sova', matches: 5 },
    ],
    topMaps: [
      { name: 'Ascent', matches: 8 },
      { name: 'Haven', matches: 7 },
      { name: 'Bind', matches: 7 },
    ],
    recentMatches: [
      {
        matchId: 'mock-match-001',
        map: 'Ascent',
        agent: 'Jett',
        score: '13-9',
        result: 'win',
        isMock: true,
      },
      {
        matchId: 'mock-match-002',
        map: 'Haven',
        agent: 'Omen',
        score: '11-13',
        result: 'loss',
        isMock: true,
      },
    ],
    sensitivity: {
      dpi,
      sens,
      eDpi,
      cmPer360,
      inPer360,
    },
  };
}

export interface FilteredPublicProfile {
  readonly slug: string;
  readonly isMock: true;
  readonly sampleLabel: 'FICTIONAL SAMPLE DATA';
  readonly publishedAt: string | null;
  readonly displayName?: string;
  readonly rank?: string;
  readonly kd?: number;
  readonly winRatePct?: number;
  readonly matchCount?: number;
  readonly topAgents?: FictionalProfileSnapshot['topAgents'];
  readonly topMaps?: FictionalProfileSnapshot['topMaps'];
  readonly recentMatches?: FictionalProfileSnapshot['recentMatches'];
  readonly sensitivity?: FictionalProfileSnapshot['sensitivity'];
}

export function applyVisibilityFilter(
  slug: string,
  publishedAt: string | null,
  visibility: PublicProfileVisibility,
  snapshot: FictionalProfileSnapshot
): FilteredPublicProfile {
  const result: {
    slug: string;
    isMock: true;
    sampleLabel: 'FICTIONAL SAMPLE DATA';
    publishedAt: string | null;
    displayName?: string;
    rank?: string;
    kd?: number;
    winRatePct?: number;
    matchCount?: number;
    topAgents?: FictionalProfileSnapshot['topAgents'];
    topMaps?: FictionalProfileSnapshot['topMaps'];
    recentMatches?: FictionalProfileSnapshot['recentMatches'];
    sensitivity?: FictionalProfileSnapshot['sensitivity'];
  } = {
    slug,
    isMock: true,
    sampleLabel: 'FICTIONAL SAMPLE DATA',
    publishedAt,
  };

  if (visibility.showDisplayName) {
    result.displayName = snapshot.displayName;
  }
  if (visibility.showRank) {
    result.rank = snapshot.rank;
  }
  if (visibility.showKd) {
    result.kd = snapshot.kd;
  }
  if (visibility.showWinRate) {
    result.winRatePct = snapshot.winRatePct;
  }
  if (visibility.showMatchCount) {
    result.matchCount = snapshot.matchCount;
  }
  if (visibility.showTopAgents) {
    result.topAgents = snapshot.topAgents;
  }
  if (visibility.showTopMaps) {
    result.topMaps = snapshot.topMaps;
  }
  if (visibility.showRecentMatches) {
    result.recentMatches = snapshot.recentMatches;
  }
  if (visibility.showSensitivity) {
    result.sensitivity = snapshot.sensitivity;
  }

  return result;
}
