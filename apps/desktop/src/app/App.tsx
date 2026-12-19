import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { routes } from './routes';
import { Layout } from '../components/layout/Layout';
import { OnboardingModal } from '../components/OnboardingModal';
import { useProfileStore } from '../state/useProfileStore';
import { useSettingsStore } from '../state/useSettingsStore';
import { initDataService } from '../data/appData';

const ONBOARDING_COMPLETE_EVENT = 'valo-sens-lab:onboarding-complete';

function App() {
  const { profiles } = useProfileStore();
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  useEffect(() => {
    // Initialize data service and wire stores
    const service = initDataService();
    useProfileStore.getState().setDataService(service);
    useSettingsStore.getState().setDataService(service);

    // Load profiles + onboarding state
    void useProfileStore.getState().load();

    // Show onboarding on first launch
    void (async () => {
      const completed = await service.isOnboardingCompleted();
      if (!completed) {
        setOnboardingOpen(true);
      }
    })();

    // Listen for onboarding complete/dismiss events from the modal
    const handler = () => setOnboardingOpen(false);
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
      <OnboardingModal isOpen={onboardingOpen} onCompleteEvent={ONBOARDING_COMPLETE_EVENT} />
    </>
  );
}

export default App;
