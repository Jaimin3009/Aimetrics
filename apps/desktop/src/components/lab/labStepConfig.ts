import type { LabStep } from '@valo-sens-lab/engine';

export function labStepConfig(step: LabStep) {
  switch (step.kind) {
    case 'practice':
    case 'flick':
      return {
        modeId: 'flick',
        options: { radius: step.size, distanceBand: step.distanceBand, direction: step.direction },
      };
    case 'micro':
      return { modeId: 'microshot', options: { radius: step.size } };
    case 'stability':
      return {
        modeId: 'crosshair-stability',
        options: { distance: step.distance, holdDurationMs: step.durationMs },
      };
    case 'tracking':
      return {
        modeId: 'tracking',
        options: { speed: step.speed, radiusDeg: step.radiusDeg },
      };
    case 'headshot':
      return { modeId: 'headshot', options: { distance: step.distance } };
  }
}
