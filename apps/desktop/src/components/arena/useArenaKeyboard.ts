import { useCallback } from 'react';
import type { SessionPhase } from '@valo-sens-lab/engine';

export interface UseArenaKeyboardProps {
  readonly phaseRef: React.MutableRefObject<SessionPhase>;
  readonly onPause: () => void;
  readonly onExit: () => void;
  readonly onResume: () => void;
  readonly onStart: () => void;
  readonly onRestart: () => void;
  readonly setDebugVisible: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useArenaKeyboard(props: UseArenaKeyboardProps): (e: KeyboardEvent) => void {
  const { phaseRef, onPause, onExit, onResume, onStart, onRestart, setDebugVisible } = props;

  return useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (phaseRef.current === 'running') {
          onPause();
        } else if (phaseRef.current === 'paused' || phaseRef.current === 'idle') {
          onExit();
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (phaseRef.current === 'idle') {
          void onStart();
        } else if (phaseRef.current === 'paused') {
          onResume();
        }
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        if (
          phaseRef.current === 'running' ||
          phaseRef.current === 'paused' ||
          phaseRef.current === 'finished' ||
          phaseRef.current === 'results'
        ) {
          onRestart();
        }
        return;
      }
      if (e.key === 'F3') {
        setDebugVisible(v => !v);
        return;
      }
      if (e.key === 'F11') {
        e.preventDefault();
        try {
          if (!document.fullscreenElement) {
            void document.documentElement.requestFullscreen();
          } else {
            void document.exitFullscreen();
          }
        } catch {
          // fullscreen not supported/allowed; continue windowed
        }
        return;
      }
    },
    [onPause, onExit, onResume, onStart, onRestart, setDebugVisible, phaseRef]
  );
}
