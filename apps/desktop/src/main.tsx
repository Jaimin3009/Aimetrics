import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './app/App';
import { initTauriDataService } from './data/appData';
import { TauriSqlExecutor } from './data/db';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './styles/index.css';
import './styles/theme.css';
import './styles/training.css';
import './styles/music.css';
import './styles/auth-updater.css';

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
