import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';

export function Layout() {
  return (
    <div className="app-layout" data-testid="app-layout">
      <Sidebar />
      <main className="main-content" role="main" data-testid="main-content">
        <Outlet />
      </main>
    </div>
  );
}
