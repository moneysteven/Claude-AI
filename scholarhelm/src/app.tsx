/**
 * App shell and a tiny hash router (works in the browser, from a file, inside
 * Capacitor and in the single-file design export).
 *
 *   #/                 Sign in
 *   #/s/<screen>       One mockup screen (add ?chrome=1 for the phone status bar)
 *   #/design           The design-system page (Stage 0)
 *   any route: ?theme=light|dark forces a theme; otherwise the system setting is used.
 */
import { lazy, Suspense } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { Device } from './components/layout';
import { Toast } from './components/ui';
import { SCREENS, type ScreenId } from './screens/registry';

// The 'app' build leaves the design page (and its mockup images) out; #/design then opens Sign In.
const DesignPage = import.meta.env.MODE === 'app' ? null : lazy(() => import('./design/DesignPage'));

function parseHash(): { path: string; query: URLSearchParams } {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(qs ?? '') };
}

function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const on = () => setRoute(parseHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** "Not built yet" message for buttons whose feature arrives in a later stage. */
export function useNotYet() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3200);
    return () => clearTimeout(t);
  }, [msg]);
  return {
    msg,
    onNotYet: (what: string) => setMsg(`${what} is not built yet. Stage 0 shows the design only.`),
  };
}

export function App() {
  const { path, query } = useRoute();
  const theme = query.get('theme');
  const notYet = useNotYet();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
    else delete root.dataset.theme;
  }, [theme]);

  if (path === '/design' && DesignPage) {
    return (
      <Suspense fallback={<p class="t-sub">Loading the design page</p>}>
        <DesignPage />
      </Suspense>
    );
  }

  const id = (path.startsWith('/s/') ? path.slice(3) : 'signin') as ScreenId;
  const entry = SCREENS[id] ?? SCREENS.signin;
  const chrome = query.get('chrome') === '1';
  const C = entry.Component;
  return (
    <Device preview={chrome} chrome={chrome}>
      <C key={id} onNotYet={notYet.onNotYet} />
      {notYet.msg && <Toast icon="time">{notYet.msg}</Toast>}
    </Device>
  );
}
