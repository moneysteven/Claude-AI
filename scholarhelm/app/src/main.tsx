// Trusted Types first, before anything can use an HTML or script sink.
import { installTrustedTypes } from './lib/trustedTypes';
installTrustedTypes();
// The offline helper (service worker), registered only now that the policy above exists.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const register = () => void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './styles.css';
import { App } from './App';
import { AuthProvider } from './auth/AuthProvider';
import { applyPrefs, loadPrefs } from './lib/prefs';
import { watchReady } from './lib/ready';
import { clearAllPhoneSecrets } from './lib/rememberedPhone';
import { watchBrowserBack } from './shell/zoomNav';
import { installMotion } from './lib/motion';
import { installNative } from './lib/native';
import { applyAppearance, loadAppearance } from './lib/theme';
import { installAndroidBack } from './shell/androidBack';

// Step 3: the old driver remembered-phone secret is not kept on any device.
clearAllPhoneSecrets();
applyPrefs(loadPrefs());
// Master fix Checkpoint 3: Settings > Appearance (Auto, Light, Dark), before the first screen draws.
applyAppearance(loadAppearance());
watchReady();
// V20: before the router, so going back can shrink the screen being left.
watchBrowserBack();
// Stage 3: Reduce Motion reacts live; nothing moves while the app is in the background.
installMotion();
// Checkpoint 8: inside the iPhone and Android app only (sign-in return, status bar). Nothing on the web.
installNative();
// Android's own back button and back gesture (decision 367); nothing happens in a web browser.
void installAndroidBack();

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
