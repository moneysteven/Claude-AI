/**
 * App shell and a tiny hash router (works in the browser, from a file, inside
 * Capacitor and in the single-file design export).
 *
 *   #/                 Sign in
 *   #/s/<screen>       One screen (add ?chrome=1 for the phone status bar)
 *   #/t/<tool>         One tool from a role's More list
 *   #/m/<thread>       One message conversation
 *   #/p/<student>      One student's record (staff)
 *   #/design           The design-system page (Stage 0)
 *   any route: ?theme=light|dark forces a theme; otherwise the system setting is used.
 */
import { lazy, Suspense } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { Device } from './components/layout';
import { Toast } from './components/ui';
import { SCREENS, type ScreenId } from './screens/registry';
import { ThreadScreen, ToolScreen } from './screens/common';
import { StudentProfile } from './screens/profile';
import { currentHash, followBrowserHash, go, useToast } from './lib/notify';

// The 'app' build leaves the design page (and its mockup images) out; #/design then opens Sign In.
const DesignPage = import.meta.env.MODE === 'app' ? null : lazy(() => import('./design/DesignPage'));

function parseHash(): { path: string; query: URLSearchParams } {
  const raw = currentHash().replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(qs ?? '') };
}

function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const onHash = () => {
      followBrowserHash();
      setRoute(parseHash());
    };
    const onRoute = () => setRoute(parseHash());
    // In-app links (#/...) go through go(), so they work even where the frame refuses hash changes.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      // Submit buttons: a locked-down frame can block real form submission (and its submit
      // event), so send the form its submit event directly. Enter in a field clicks the
      // submit button too, so it comes through here as well.
      const btn = (e.target as Element | null)?.closest?.('button');
      if (btn instanceof HTMLButtonElement && btn.type === 'submit' && btn.form) {
        e.preventDefault();
        btn.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        return;
      }
      const a = (e.target as Element | null)?.closest?.('a[href^="#/"]');
      if (!a) return;
      e.preventDefault();
      go(a.getAttribute('href')!);
    };
    addEventListener('hashchange', onHash);
    addEventListener('sh-route', onRoute);
    document.addEventListener('click', onClick);
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('sh-route', onRoute);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return route;
}

export function App() {
  const { path, query } = useRoute();
  const theme = query.get('theme');
  const toast = useToast();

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

  const chrome = query.get('chrome') === '1';
  let page;
  if (path.startsWith('/t/')) page = <ToolScreen key={path} toolId={path.slice(3)} />;
  else if (path.startsWith('/m/')) page = <ThreadScreen key={path} threadId={path.slice(3)} />;
  else if (path.startsWith('/p/')) page = <StudentProfile key={path} studentId={path.slice(3)} />;
  else {
    const id = (path.startsWith('/s/') ? path.slice(3) : 'signin') as ScreenId;
    const C = (SCREENS[id] ?? SCREENS.signin).Component;
    page = <C key={id} />;
  }
  return (
    <Device preview={chrome} chrome={chrome}>
      {page}
      {toast && <Toast key={toast.id}>{toast.text}</Toast>}
    </Device>
  );
}
