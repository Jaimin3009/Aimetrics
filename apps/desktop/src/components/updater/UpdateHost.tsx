import { useEffect } from 'react';
import { useUpdateStore } from '../../state/useUpdateStore';
import { UpdateModal } from './UpdateModal';

const STARTUP_CHECK_DELAY_MS = 3000;

/**
 * Mounts once at app root. Triggers a single non-blocking update check
 * 3 seconds after launch (skipped during active aim drills or when unconfigured).
 */
export function UpdateHost() {
  const checkForUpdates = useUpdateStore(s => s.checkForUpdates);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!document.body.classList.contains('arena-active')) {
        void checkForUpdates({ manual: false });
      }
    }, STARTUP_CHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [checkForUpdates]);

  return <UpdateModal />;
}
