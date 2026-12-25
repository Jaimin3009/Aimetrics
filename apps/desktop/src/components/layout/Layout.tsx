import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { CircleRevealMenu } from '../menu/CircleRevealMenu';

export function Layout() {
  return (
    <div className="app-layout" data-testid="app-layout">
      <Sidebar />
      <main className="main-content" role="main" data-testid="main-content">
        <Outlet />
      </main>
      <CircleRevealMenu />
    </div>
  );
}
