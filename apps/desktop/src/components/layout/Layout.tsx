import { Outlet } from 'react-router-dom';
import { CircleRevealMenu } from '../menu/CircleRevealMenu';
import { LayeredBackground } from '../ui/LayeredBackground';

export function Layout() {
  return (
    <div className="app-layout" data-testid="app-layout">
      <LayeredBackground />
      <CircleRevealMenu />
      <main className="main-content" role="main" data-testid="main-content">
        <Outlet />
      </main>
    </div>
  );
}
