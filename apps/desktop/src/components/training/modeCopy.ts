export interface PlainModeCopy {
  readonly whatYouTrain: string;
  readonly howItWorks: readonly string[];
  readonly scoring: string;
  readonly measuredStats: string;
}

/**
 * Plain-English copy for every registered drill. Numbers mirror modeCatalog.ts
 * exactly without touching engine or scoring logic.
 */
export const MODE_PLAIN_COPY: Readonly<Record<string, PlainModeCopy>> = {
  gridshot: {
    whatYouTrain: 'Build fast target transitions and steady click rhythm across a fixed grid.',
    howItWorks: [
      'Three large targets stay active on a 3×3 grid spaced 12° apart.',
      'Hit any target to spawn a new one in a random open cell.',
      'Keep clicking accurately before the timer runs out.',
    ],
    scoring: '+100 per hit, −50 per miss, minimum 0',
    measuredStats: 'Score, accuracy, hits, and misses',
  },
  microshot: {
    whatYouTrain: 'Refine small wrist and fingertip micro-adjustments around crosshair center.',
    howItWorks: [
      'Three small targets stay active inside a tight 6° cluster.',
      'Switch between targets with minimal mouse travel.',
      'Play for 60 seconds with adjustable target size.',
    ],
    scoring: '+100 per hit, −50 per miss, minimum 0',
    measuredStats: 'Score, accuracy, hits, and misses',
  },
  flick: {
    whatYouTrain: 'Improve initial flick speed and stopping accuracy at varying distances.',
    howItWorks: [
      'One target spawns at a short, medium, or long distance from your last hit.',
      'Snap to the target and click before the 1.5 s timeout.',
      'Missing or timing out counts as a miss across 40 trials.',
    ],
    scoring: 'Hit rate across 40 trials',
    measuredStats: 'Hit rate, time to kill, and overshoot or undershoot',
  },
  precision: {
    whatYouTrain: 'Control final crosshair placement on very small stationary targets.',
    howItWorks: [
      'One extra-small or small target spawns at a random spot.',
      'Slow down enough to land a clean first click.',
      'Each target times out after 2.5 s across 40 trials.',
    ],
    scoring: 'Hit rate across 40 trials',
    measuredStats: 'Hit rate and final error',
  },
  tracking: {
    whatYouTrain: 'Keep your crosshair smoothly locked onto a changing strafe path.',
    howItWorks: [
      'One target moves smoothly and reverses every 0.4–1.2 s.',
      'Stay inside the target radius for 30 seconds.',
      'No clicking required — continuous tracking only.',
    ],
    scoring: 'Percentage of time spent on target',
    measuredStats: 'Time-on-target % and tracking error',
  },
  headshot: {
    whatYouTrain: 'Lock onto head-height peeks under tight reaction windows.',
    howItWorks: [
      'Head-sized targets appear at 5, 15, or 30 m (static or peeking).',
      'Exposure lasts 1.2 s on easy, 0.8 s on medium, or 0.5 s on hard.',
      'Land the shot cleanly across 40 exposures.',
    ],
    scoring: 'First-shot hit rate across 40 exposures',
    measuredStats: 'First-shot hit rate and time to kill',
  },
  reflex: {
    whatYouTrain: 'React quickly to real targets while holding fire on decoys.',
    howItWorks: [
      'Wait 0.8–3.0 s until a target appears within 3° of your crosshair.',
      '25% of spawns are decoys — do not click them.',
      'Clicks faster than 100 ms are flagged as anticipation.',
    ],
    scoring: 'Valid reaction time across 30 trials',
    measuredStats: 'Mean, best, and worst reaction time plus false clicks',
  },
  'crosshair-stability': {
    whatYouTrain: 'Hold a steady crosshair without jitter or slow drift.',
    howItWorks: [
      'A stationary head-sized target appears at 5, 15, or 30 m.',
      'Move inside 2× radius to start each 3, 5, 10, or 15 s hold.',
      'Review your hold trajectory plot after each of the 6 holds.',
    ],
    scoring: 'Composite stability score (0–100)',
    measuredStats: 'RMS error, jitter, and drift',
  },
  sixshot: {
    whatYouTrain: 'Clear small multi-target clusters quickly inside a 30° field.',
    howItWorks: [
      'Six small targets spawn at least 4° apart.',
      'Hit all six to finish the round and spawn the next set.',
      'Complete as many clean rounds as possible in 60 seconds.',
    ],
    scoring: 'Rounds completed in 60 s',
    measuredStats: 'Rounds completed and mean clear time',
  },
  'moving-target': {
    whatYouTrain: 'Lead and click moving targets that change direction unpredictably.',
    howItWorks: [
      'Targets strafe at slow, medium, or fast speeds with direction shifts.',
      'Time your shot and click to confirm each hit.',
      'Complete 40 trials with consistent tracking and timing.',
    ],
    scoring: 'Hit rate across 40 trials',
    measuredStats: 'Hit rate, time to kill, and lead error',
  },
  'close-range-flick': {
    whatYouTrain: 'Handle wide horizontal snaps when enemies swing close.',
    howItWorks: [
      'A close head target (2 m, 3.43° radius) spawns 30–120° away.',
      'Turns wrap across the full 360° view range.',
      'Clear 30 close-range snaps cleanly.',
    ],
    scoring: 'Hit rate across 30 trials',
    measuredStats: 'Hit rate, time to kill, and overshoot or undershoot',
  },
  'target-switching': {
    whatYouTrain: 'Chain rapid transitions between separated targets without hesitating.',
    howItWorks: [
      'Two targets stay visible at least 25° apart.',
      'Hit both in any order to immediately spawn a new pair.',
      'Keep switching smoothly for 60 seconds.',
    ],
    scoring: 'Switches completed per second',
    measuredStats: 'Switches per second and accuracy',
  },
  'valorant-practice': {
    whatYouTrain: 'Practice realistic angle holds and head-level clears against cover peeks.',
    howItWorks: [
      'Original humanoid silhouettes peek from cover edges for 5 minutes.',
      'Head circle and body zone are scored separately.',
      'Offline simulated practice — not an official game mode.',
    ],
    scoring: 'Accuracy and headshot rate over 5 min',
    measuredStats: 'Headshot rate, time to kill, and accuracy',
  },
};

export function plainCopyFor(modeId: string): PlainModeCopy {
  return (
    MODE_PLAIN_COPY[modeId] ?? {
      whatYouTrain: 'Build sharper, more consistent aim control.',
      howItWorks: ['Follow the targets on screen and stay accurate.'],
      scoring: 'Measured per completed run',
      measuredStats: 'Score and accuracy',
    }
  );
}
