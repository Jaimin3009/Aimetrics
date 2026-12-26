import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import gsap from 'gsap';
import { CircleRevealMenu } from '../menu/CircleRevealMenu';
import { MusicHost } from '../music/MusicHost';
import { LayeredBackground } from '../ui/LayeredBackground';
import { isPerformanceModeActive, useSettingsStore } from '../../state/useSettingsStore';

export function Layout() {
  const performanceMode = useSettingsStore(s => s.performanceMode);

  useEffect(() => {
    const active = isPerformanceModeActive(performanceMode);
    document.body.classList.toggle('perf-mode', active);
    return () => {
      document.body.classList.remove('perf-mode');
    };
  }, [performanceMode]);

  useEffect(() => {
    const onVisibilityChange = () => {
      const hidden = document.hidden;
      document.body.classList.toggle('window-hidden', hidden);
      if (hidden) {
        gsap.globalTimeline.pause();
      } else {
        gsap.globalTimeline.resume();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    onVisibilityChange();
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.body.classList.remove('window-hidden');
      gsap.globalTimeline.resume();
    };
  }, []);

  return (
    <div className="app-layout" data-testid="app-layout">
      <LayeredBackground />
      <CircleRevealMenu />
      <MusicHost />
      <main className="main-content" role="main" data-testid="main-content">
        <Outlet />
      </main>
    </div>
  );
}
