export interface MenuMode {
  readonly modeId: string;
  readonly name: string;
  readonly description: string;
  readonly difficulty: 'Beginner' | 'Intermediate' | 'Medium' | 'Advanced' | 'Expert';
  readonly durationLabel: string;
  readonly scoreLabel: string;
  /** Default engine options for this mode (e.g. valorant-practice difficulty). */
  readonly defaultOptions?: Record<string, unknown>;
}

export const VALORANT_PRACTICE_DIFFICULTIES: readonly string[] = [
  'easy',
  'medium',
  'hard',
  'expert',
] as const;

export function valorantPracticeDifficultyLabel(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Menu metadata for every registered training mode (Section 7.6).
 * Descriptions, durations/trial counts and scoring labels mirror the spec
 * exactly. Difficulty is a menu-facing recommendation, not an engine setting.
 */
export const MENU_MODES: readonly MenuMode[] = [
  {
    modeId: 'gridshot',
    name: 'Gridshot',
    description:
      '3×3 grid, cell spacing 12°, 3 targets active, radius L. New target appears in a random free cell after each hit.',
    difficulty: 'Beginner',
    durationLabel: '30/60/90s',
    scoreLabel: 'max(0, 100×hits − 50×misses)',
  },
  {
    modeId: 'microshot',
    name: 'Microshot',
    description:
      '3 active targets radius XS/S inside a 6° cluster around view center; adjustable size.',
    difficulty: 'Intermediate',
    durationLabel: '60s',
    scoreLabel: 'max(0, 100×hits − 50×misses)',
  },
  {
    modeId: 'flick',
    name: 'Flick',
    description:
      'One target at a time, radius M/S. Short/medium/long buckets; spawn relative to the last hit. Timeout 1.5 s counts as a miss.',
    difficulty: 'Intermediate',
    durationLabel: '40 trials',
    scoreLabel: 'Hit rate, TTK, overshoot/undershoot',
  },
  {
    modeId: 'precision',
    name: 'Precision',
    description: 'One stationary target at a time, radius XS/S, random positions. Timeout 2.5 s.',
    difficulty: 'Advanced',
    durationLabel: '40 trials',
    scoreLabel: 'Hit rate, normalized final error',
  },
  {
    modeId: 'tracking',
    name: 'Tracking',
    description:
      'One target moves on a seeded smooth path (direction changes every 0.4–1.2 s). Slow/medium/fast speeds. On-target means crosshair within radius; no clicking needed.',
    difficulty: 'Intermediate',
    durationLabel: '30s',
    scoreLabel: 'Time-on-target %, error stats',
  },
  {
    modeId: 'headshot',
    name: 'Headshot',
    description:
      'Head-sized targets at 5 / 15 / 30 m. Exposure windows: easy 1.2 s, medium 0.8 s, hard 0.5 s. Static and lateral-moving peeks.',
    difficulty: 'Advanced',
    durationLabel: '40 exposures',
    scoreLabel: 'First-shot hit rate, TTK',
  },
  {
    modeId: 'reflex',
    name: 'Reflex',
    description:
      'Seeded random wait 0.8–3.0 s, then a target appears within 3° of the crosshair. 25% decoys must not be clicked. Reaction under 100 ms is anticipation.',
    difficulty: 'Advanced',
    durationLabel: '30 trials',
    scoreLabel: 'Mean/best/worst RT, false clicks',
  },
  {
    modeId: 'crosshair-stability',
    name: 'Crosshair Stability',
    description:
      'Stationary head-sized target at 5 / 15 / 30 m. Hold 3 / 5 / 10 / 15 s; timer starts in 2× radius. Trajectory drawn after each hold.',
    difficulty: 'Advanced',
    durationLabel: '6 holds',
    scoreLabel: 'Stability metrics (RMS, jitter, drift)',
  },
  {
    modeId: 'sixshot',
    name: 'Sixshot',
    description:
      '6 targets radius S, min separation 4°, within a 30° wide field. Round ends when all six are hit; new round spawns.',
    difficulty: 'Advanced',
    durationLabel: '60s',
    scoreLabel: 'Rounds completed, mean clear time',
  },
  {
    modeId: 'moving-target',
    name: 'Moving Target',
    description:
      'Strafing targets at slow/medium/fast speeds with direction changes; must be shot by clicking.',
    difficulty: 'Advanced',
    durationLabel: '40 trials',
    scoreLabel: 'Hit rate, TTK, lead error',
  },
  {
    modeId: 'close-range-flick',
    name: 'Close-range Flick',
    description:
      'Head at 2 m (r = 3.43°) placed 30–120° away from the previous target, wrapping the full yaw range.',
    difficulty: 'Advanced',
    durationLabel: '30 trials',
    scoreLabel: 'Hit rate, TTK, overshoot/undershoot',
  },
  {
    modeId: 'target-switching',
    name: 'Target Switching',
    description:
      'Two targets visible at once, at least 25° apart; hit both in any order; a new pair spawns.',
    difficulty: 'Advanced',
    durationLabel: '60s',
    scoreLabel: 'Switches per second, accuracy',
  },
  {
    modeId: 'valorant-practice',
    name: 'Valorant-style Practice',
    description:
      'Generic humanoid silhouettes (canvas shapes, no Riot assets) appear from cover edges. Head circle and body shape; head hits flagged. Simulated practice, not an official Valorant mode.',
    difficulty: 'Medium',
    durationLabel: '5 min',
    scoreLabel: 'Headshot rate, TTK, accuracy',
    defaultOptions: { difficulty: 'medium' },
  },
] as const;

export function menuModeFor(modeId: string): MenuMode {
  const mode = MENU_MODES.find(m => m.modeId === modeId);
  if (!mode) throw new RangeError(`Unknown training mode: ${modeId}`);
  return mode;
}

export const TRAINING_MODE_IDS: readonly string[] = MENU_MODES.map(m => m.modeId);

export type MenuModeId = (typeof TRAINING_MODE_IDS)[number];
