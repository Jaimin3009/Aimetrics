import { Outlet } from 'react-router-dom';
import { CircleRevealMenu } from '../menu/CircleRevealMenu';

export function Layout() {
  return (
    <div className="app-layout" data-testid="app-layout">
      <CircleRevealMenu />
      <main className="main-content" role="main" data-testid="main-content">
        <Outlet />
      </main>
    </div>
  );
}
