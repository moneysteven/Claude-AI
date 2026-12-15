import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './styles.css';
import { App } from './App';
import { AuthProvider } from './auth/AuthProvider';
import { applyPrefs, loadPrefs } from './lib/prefs';
import { watchReady } from './lib/ready';

applyPrefs(loadPrefs());
watchReady();

const root = document.getElementById('root');
if (!root) throw new Error('No #root element');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
