import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './app/App';
import { initTauriDataService } from './data/appData';
import { TauriSqlExecutor } from './data/db';
import './styles/index.css';
import './styles/theme-fx.css';

async function bootstrap() {
  if ('__TAURI_INTERNALS__' in window) {
    const service = initTauriDataService(await TauriSqlExecutor.load());
    await service.ensureOwnerProfileSeeded();
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>
  );
}

bootstrap().catch((error: unknown) => {
  const root = document.getElementById('root');
  if (root) {
    root.textContent = `Startup failed: ${error instanceof Error ? error.message : String(error)}`;
  } else {
    console.error('Startup failed:', error);
  }
});
