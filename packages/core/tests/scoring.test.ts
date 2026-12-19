import { describe, it, expect } from 'vitest';
import {
  DEFAULT_WEIGHTS,
  PAD_WIDTH_CM,
  feasibilityCheck,
  edgeBiasWarning,
  scoreModule,
  analyzeSensitivityRun,
} from '../src/scoring.js';
import type { CandidateRoundScores } from '../src/scoring.js';

describe('DEFAULT_WEIGHTS', () => {
  it('sums to 100', () => {
    const sum = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100);
  });

  it('has correct individual weights', () => {
    expect(DEFAULT_WEIGHTS.flick).toBe(20);
    expect(DEFAULT_WEIGHTS.micro).toBe(20);
    expect(DEFAULT_WEIGHTS.stability).toBe(25);
    expect(DEFAULT_WEIGHTS.tracking).toBe(15);
    expect(DEFAULT_WEIGHTS.firstShot).toBe(15);
    expect(DEFAULT_WEIGHTS.consistency).toBe(5);
  });
});

describe('PAD_WIDTH_CM', () => {
  it('has correct values', () => {
    expect(PAD_WIDTH_CM.small).toBe(25);
    expect(PAD_WIDTH_CM.medium).toBe(32);
    expect(PAD_WIDTH_CM.large).toBe(45);
    expect(PAD_WIDTH_CM.xl).toBe(90);
    expect(PAD_WIDTH_CM.xxl).toBe(100);
  });
});

describe('feasibilityCheck', () => {
  it('warns when turn180 > 0.6 * padWidth', () => {
    const result = feasibilityCheck(100, 'small');
    expect(result.turn180Cm).toBe(50);
    expect(result.padWidthCm).toBe(25);
    expect(result.thresholdCm).toBe(15);
    expect(result.warning).toBe('may be uncomfortable for a 180° turn on your pad');
  });

  it('does not warn when turn180 <= 0.6 * padWidth', () => {
    const result = feasibilityCheck(20, 'small');
    expect(result.turn180Cm).toBe(10);
    expect(result.warning).toBeUndefined();
  });

  it('works for all pad sizes', () => {
    expect(feasibilityCheck(30, 'medium').warning).toBeUndefined();
    expect(feasibilityCheck(50, 'medium').warning).toBeDefined();
    expect(feasibilityCheck(40, 'large').warning).toBeUndefined();
    expect(feasibilityCheck(70, 'large').warning).toBeDefined();
    expect(feasibilityCheck(80, 'xl').warning).toBeUndefined();
    expect(feasibilityCheck(130, 'xl').warning).toBeDefined();
    expect(feasibilityCheck(90, 'xxl').warning).toBeUndefined();
    expect(feasibilityCheck(140, 'xxl').warning).toBeDefined();
  });
});

describe('edgeBiasWarning', () => {
  it('warns when winner is lowest', () => {
    const warn = edgeBiasWarning(0.14, [0.14, 0.15, 0.16, 0.17]);
    expect(warn).toContain('lowest sensitivity tested');
    expect(warn).toContain('extending the range downward');
  });

  it('warns when winner is highest', () => {
    const warn = edgeBiasWarning(0.21, [0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21]);
    expect(warn).toContain('highest sensitivity tested');
    expect(warn).toContain('extending the range upward');
  });

  it('no warning when winner is in middle', () => {
    const warn = edgeBiasWarning(0.17, [0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21]);
    expect(warn).toBeUndefined();
  });
});

describe('scoreModule', () => {
  it('returns empty array for empty input', () => {
    expect(scoreModule([])).toEqual([]);
  });

  it('throws when metrics have different candidate counts', () => {
    expect(() =>
      scoreModule([
        { values: [1, 2], lowerIsBetter: true },
        { values: [3], lowerIsBetter: false },
      ])
    ).toThrow(RangeError);
  });

  it('normalizes and averages across metrics', () => {
    const metrics = [
      { values: [10, 20, 30], lowerIsBetter: false },
      { values: [5, 15, 25], lowerIsBetter: true },
    ];
    const result = scoreModule(metrics);
    expect(result.length).toBe(3);
    expect(result[0].length).toBe(2);
    for (const candidateScores of result) {
      const sum = candidateScores.reduce((a, b) => a + b, 0);
      expect(sum / candidateScores.length).toBeGreaterThanOrEqual(0);
      expect(sum / candidateScores.length).toBeLessThanOrEqual(100);
    }
  });
});

function createRoundScores(
  candidates: number[],
  rounds: number,
  composites: number[][]
): CandidateRoundScores[] {
  const result: CandidateRoundScores[] = [];
  for (let r = 0; r < rounds; r++) {
    for (let c = 0; c < candidates.length; c++) {
      result.push({
        candidateSens: candidates[c],
        round: r,
        flick: composites[c][r],
        micro: composites[c][r],
        stability: composites[c][r],
        tracking: composites[c][r],
        firstShot: composites[c][r],
        consistency: composites[c][r],
        composite: composites[c][r],
      });
    }
  }
  return result;
}

describe('analyzeSensitivityRun - synthetic High confidence', () => {
  it('returns High confidence when gap >= 1.5*pooledSe, rounds>=3, winner beats runner-up all but one', () => {
    const candidates = [0.14, 0.16, 0.18, 0.2];
    const rounds = 3;
    const composites = [
      [80, 82, 81],
      [60, 62, 61],
      [55, 56, 55],
      [50, 51, 50],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.confidence).toBe('High');
    expect(result.headerText).toBe('WE FOUND YOUR BEST-PERFORMING SENSITIVITY.');
    expect(result.winner).toBe(0.14);
    expect(result.runnerUp).toBe(0.16);
    expect(result.algorithmVersion).toBe('v1');
    expect(result.plateau).toContain(0.14);
    expect(result.winCounts.vsRunnerUp.winnerWins).toBeGreaterThanOrEqual(rounds - 1);
    expect(result.summaryNumbers.gap).toBeGreaterThan(1.5 * result.pooledSe);
  });
});

describe('analyzeSensitivityRun - synthetic Medium confidence', () => {
  it('returns Medium confidence when 1.0*pooledSe <= gap < 1.5*pooledSe and winner wins >= 60%', () => {
    const candidates = [0.14, 0.16, 0.18, 0.2];
    const rounds = 5;
    const composites = [
      [76, 64, 76, 64, 76], // mean=71.2, sd≈6.0, se≈2.68
      [70, 62, 70, 62, 70], // mean=66.8, sd≈4.0, se≈1.79
      [68, 60, 68, 60, 68],
      [66, 58, 66, 58, 66],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.confidence).toBe('Medium');
    expect(result.headerText).toBe('WE FOUND YOUR BEST-PERFORMING SENSITIVITY.');
    expect(result.winner).toBe(0.14);
    expect(result.runnerUp).toBe(0.16);
    expect(result.algorithmVersion).toBe('v1');
    expect(result.winCounts.vsRunnerUp.winnerWins / rounds).toBeGreaterThanOrEqual(0.6);
    expect(result.summaryNumbers.gap).toBeGreaterThanOrEqual(1.0 * result.pooledSe);
    expect(result.summaryNumbers.gap).toBeLessThan(1.5 * result.pooledSe);
    expect(result.message).toContain('beats runner-up');
  });
});

describe('analyzeSensitivityRun - synthetic Low confidence', () => {
  it('returns Low confidence when gap < 1*pooledSe', () => {
    const candidates = [0.14, 0.16, 0.18, 0.2];
    const rounds = 5;
    const composites = [
      [75, 65, 75, 65, 75], // mean=71, sd≈5.48, se≈2.45
      [74, 64, 74, 64, 74], // mean=70, sd≈5.48, se≈2.45
      [73, 63, 73, 63, 73],
      [72, 62, 72, 62, 72],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.confidence).toBe('Low');
    expect(result.headerText).toBe('NO CLEAR WINNER YET.');
    expect(result.message).toBe(
      'No clear winner. These settings performed similarly within the noise of this test'
    );
    expect(result.algorithmVersion).toBe('v1');
    expect(result.plateau.length).toBeGreaterThan(1);
    expect(result.summaryNumbers.gap).toBeLessThan(1.0 * result.pooledSe);
  });

  it('returns Low confidence when winner does not beat runner-up 60%', () => {
    const candidates = [0.14, 0.16, 0.18];
    const rounds = 5;
    const composites = [
      [80, 74, 69, 69, 69], // mean=72.2, wins rounds 0,1 only (40%)
      [70, 70, 70, 70, 70], // mean=70
      [65, 65, 65, 65, 65],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.confidence).toBe('Low');
    expect(result.headerText).toBe('NO CLEAR WINNER YET.');
    expect(result.winner).toBe(0.14);
    expect(result.runnerUp).toBe(0.16);
    expect(result.winCounts.vsRunnerUp.winnerWins / rounds).toBeLessThan(0.6);
    expect(result.summaryNumbers.gap).toBeGreaterThanOrEqual(1.0 * result.pooledSe);
  });

  it('returns Medium (not High) when rounds < 3 even with large gap and 100% win rate', () => {
    const candidates = [0.14, 0.16, 0.18];
    const rounds = 2;
    const composites = [
      [80, 82], // mean=81, sd≈1.41, se≈1.0
      [70, 72], // mean=71, sd≈1.41, se≈1.0
      [60, 62],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.confidence).toBe('Medium');
    expect(result.headerText).toBe('WE FOUND YOUR BEST-PERFORMING SENSITIVITY.');
    expect(result.summaryNumbers.rounds).toBe(2);
  });
});

describe('analyzeSensitivityRun - general', () => {
  it('throws when weights do not sum to 100', () => {
    const candidates = [0.14, 0.16];
    const rounds = 3;
    const composites = [
      [70, 71, 70],
      [60, 61, 60],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    expect(() =>
      analyzeSensitivityRun({
        candidates,
        dpi: 800,
        padSize: 'xl',
        rounds,
        roundScores,
        weights: {
          flick: 30,
          micro: 30,
          stability: 30,
          tracking: 15,
          firstShot: 15,
          consistency: 5,
        },
      })
    ).toThrow(RangeError);
  });

  it('includes feasibility warnings for high sensitivities on small pad', () => {
    const candidates = [0.14, 0.3];
    const rounds = 3;
    const composites = [
      [70, 71, 70],
      [72, 73, 72],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'small' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.warnings.some(w => w.includes('uncomfortable for a 180° turn'))).toBe(true);
  });

  it('includes edge bias warning when winner is lowest', () => {
    const candidates = [0.14, 0.16, 0.18];
    const rounds = 3;
    const composites = [
      [80, 81, 80],
      [70, 71, 70],
      [60, 61, 60],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.warnings.some(w => w.includes('lowest sensitivity tested'))).toBe(true);
  });

  it('includes edge bias warning when winner is highest', () => {
    const candidates = [0.14, 0.16, 0.18];
    const rounds = 3;
    const composites = [
      [60, 61, 60],
      [70, 71, 70],
      [80, 81, 80],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.warnings.some(w => w.includes('highest sensitivity tested'))).toBe(true);
  });

  it('includes fatigue check warning when flagged', () => {
    const candidates = [0.14, 0.16];
    const rounds = 5;
    const composites = [
      [50, 55, 60, 65, 70],
      [48, 53, 58, 63, 68],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.fatigueCheck.flagged).toBe(true);
    expect(result.warnings.some(w => w.includes('practice or fatigue effect'))).toBe(true);
  });

  it('perCandidate sorted by mean descending', () => {
    const candidates = [0.14, 0.16, 0.18];
    const rounds = 3;
    const composites = [
      [60, 61, 60],
      [80, 81, 80],
      [70, 71, 70],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.perCandidate[0].sens).toBe(0.16);
    expect(result.perCandidate[1].sens).toBe(0.18);
    expect(result.perCandidate[2].sens).toBe(0.14);
  });

  it('plateau includes all candidates within 1 SE of winner', () => {
    const candidates = [0.14, 0.15, 0.16, 0.17];
    const rounds = 4;
    const composites = [
      [75, 76, 75, 76],
      [74, 75, 74, 75],
      [70, 71, 70, 71],
      [60, 61, 60, 61],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    const winnerStats = result.perCandidate.find(p => p.sens === result.winner)!;
    for (const sens of result.plateau) {
      const p = result.perCandidate.find(pc => pc.sens === sens)!;
      expect(Math.abs(p.mean - winnerStats.mean)).toBeLessThanOrEqual(winnerStats.se + 1e-9);
    }
  });

  it('winCounts vsEach includes all non-winner candidates', () => {
    const candidates = [0.14, 0.16, 0.18, 0.2];
    const rounds = 3;
    const composites = [
      [80, 81, 80],
      [70, 71, 70],
      [60, 61, 60],
      [50, 51, 50],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.winCounts.vsEach.length).toBe(candidates.length - 1);
    const otherSens = result.winCounts.vsEach.map(v => v.sens).sort((a, b) => a - b);
    expect(otherSens).toEqual([0.16, 0.18, 0.2]);
  });

  it('pooledSe equals sqrt(winner.se^2 + runnerUp.se^2)', () => {
    const candidates = [0.14, 0.16, 0.18];
    const rounds = 3;
    const composites = [
      [75, 76, 75],
      [70, 71, 70],
      [65, 66, 65],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    const winnerStats = result.perCandidate.find(p => p.sens === result.winner)!;
    const runnerUpStats = result.perCandidate.find(p => p.sens === result.runnerUp)!;
    const expectedPooledSe = Math.sqrt(winnerStats.se ** 2 + runnerUpStats.se ** 2);
    expect(result.pooledSe).toBeCloseTo(expectedPooledSe, 10);
  });

  it('summaryNumbers contains correct facts', () => {
    const candidates = [0.14, 0.16];
    const rounds = 3;
    const composites = [
      [80, 81, 80],
      [70, 71, 70],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.summaryNumbers.winnerMean).toBeCloseTo(80.33, 1);
    expect(result.summaryNumbers.winnerSe).toBeGreaterThan(0);
    expect(result.summaryNumbers.gap).toBeGreaterThan(0);
    expect(result.summaryNumbers.pooledSe).toBeGreaterThan(0);
    expect(result.summaryNumbers.rounds).toBe(3);
  });

  it('sampleCounts equals rounds for each module', () => {
    const candidates = [0.14, 0.16];
    const rounds = 4;
    const composites = [
      [70, 71, 70, 71],
      [60, 61, 60, 61],
    ];
    const roundScores = createRoundScores(candidates, rounds, composites);
    const input = {
      candidates,
      dpi: 800,
      padSize: 'xl' as const,
      rounds,
      roundScores,
    };
    const result = analyzeSensitivityRun(input);
    expect(result.sampleCounts.flick).toBe(rounds);
    expect(result.sampleCounts.micro).toBe(rounds);
    expect(result.sampleCounts.stability).toBe(rounds);
    expect(result.sampleCounts.tracking).toBe(rounds);
    expect(result.sampleCounts.firstShot).toBe(rounds);
    expect(result.sampleCounts.consistency).toBe(rounds);
  });
});
