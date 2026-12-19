import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { routes } from './routes';
import { Layout } from '../components/layout/Layout';
import { OnboardingModal } from '../components/OnboardingModal';
import { useProfileStore } from '../state/useProfileStore';
import { useSettingsStore } from '../state/useSettingsStore';
import { initDataService } from '../data/appData';

const ONBOARDING_COMPLETE_EVENT = 'valo-sens-lab:onboarding-complete';

function App() {
  // Read onboarding state reactively from the profile store so dismissals and
  // resets (e.g. delete-all) reopen/close the modal without an event bridge.
  const { profiles, onboardingCompleted } = useProfileStore();

  useEffect(() => {
    // Initialize data service and wire stores
    const service = initDataService();
    useProfileStore.getState().setDataService(service);
    useSettingsStore.getState().setDataService(service);

    // Load profiles + onboarding state (reactively sets onboardingCompleted in store)
    void useProfileStore.getState().load();

    // Backup signal: when the modal dismisses onboarding, mark it completed.
    const handler = () => {
      useProfileStore.getState().setOnboardingCompleted(true);
    };
    window.addEventListener(ONBOARDING_COMPLETE_EVENT, handler);
    return () => {
      window.removeEventListener(ONBOARDING_COMPLETE_EVENT, handler);
    };
  }, []);

  if (!profiles || profiles.length === 0) {
    return null;
  }

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          {routes.map((route, index) => (
            <Route key={index} path={route.path} element={route.element} />
          ))}
        </Route>
      </Routes>
      <OnboardingModal isOpen={!onboardingCompleted} onCompleteEvent={ONBOARDING_COMPLETE_EVENT} />
    </>
  );
}

export default App;
