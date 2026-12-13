// A tiny pushState router (UI.md §20). Each screen is a module in views/ that exports render(root, params, app) and
// dispose(). Screens load on first use. A screen that fails to load or draw shows the problem screen instead of a
// blank page. Later build steps add their screens' files; the table below already names every phase-1 screen.
// A screen whose #part names a place on it (the guide) exports `hashPlaces = true`: moving between its places is the
// browser's own jump and keeps the screen. On every other screen the #part is data (the reset link's #t=), so a new
// #part draws the screen again.
import { clear } from './dom.js';

const LINK = '[a-z0-9-]{1,40}-[0-9a-hjkmnp-tv-z]{10}';

export const SCREENS = Object.freeze([
  { path: '/', view: 'home', signedIn: true },
  { path: '/home', view: 'home', signedIn: true },
  { path: '/settings/business', view: 'settings-business', signedIn: true },
  { path: '/account', view: 'account', signedIn: true },
  { path: '/help', view: 'help', signedIn: true },
  { path: '/sign-up', view: 'signup' },
  { path: '/sign-in', view: 'signin' },
  { path: '/reset', view: 'reset' },
  { path: '/email-change', view: 'email-change' },
  { pattern: new RegExp(`^/s/(?<link>${LINK})$`), view: 'signin' },
]);

export function matchScreen(pathname) {
  for (const s of SCREENS) {
    if (s.path === pathname) return { screen: s, params: {} };
    const m = s.pattern && s.pattern.exec(pathname);
    if (m) return { screen: s, params: { ...m.groups } };
  }
  return null;
}

export function createRouter(root, app) {
  let current = null;
  let seq = 0;
  let shown = null;   // the address (path and query) of the screen on show

  async function show(view, params = {}) {
    const mine = ++seq;
    try { current?.dispose?.(); } catch { /* the old screen is gone either way */ }
    current = null;
    let mod;
    try {
      mod = await import(`./views/${view}.js`);
    } catch {
      if (mine !== seq) return;
      return show('problem', { kind: 'error' });
    }
    if (mine !== seq) return;
    clear(root);
    try {
      await mod.render(root, params, app);
      if (mine !== seq) return;   // the screen moved on by itself (for example straight to Home)
      current = mod;
      shown = location.pathname + location.search;
      const h1 = root.querySelector('h1');
      if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    } catch (e) {
      if (view === 'problem') throw e;
      return show('problem', { kind: e?.code === 'offline' ? 'offline' : 'error', requestId: e?.requestId });
    }
  }

  function route(e) {
    // Back or forward between two places on a screen with places (only the #part differs, as in the guide's links):
    // the browser moves to the place; the screen stays as it is.
    if (e?.type === 'popstate' && current?.hashPlaces && shown === location.pathname + location.search) return;
    const m = matchScreen(location.pathname);
    if (!m) return show('not-found');
    // A session still waiting for its email code has one screen: the code step.
    if (m.screen.signedIn && app.session?.restriction === 'verify_email') {
      history.replaceState(null, '', '/sign-up');
      return show('signup', {});
    }
    if (m.screen.signedIn && !app.session) {
      history.replaceState(null, '', '/sign-in');
      return show('signin', {});
    }
    return show(m.screen.view, m.params);
  }

  function go(path, { replace = false } = {}) {
    if (!path.startsWith('/') || path.startsWith('//')) throw new Error('go() takes a path on this site');
    if (replace) history.replaceState(null, '', path); else history.pushState(null, '', path);
    return route();
  }

  let listening = false;
  function start() {
    if (listening) return route();
    listening = true;
    window.addEventListener('popstate', route);
    // Same-site links move without a reload.
    document.addEventListener('click', (e) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!a || a.target || a.hasAttribute('download') || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !matchScreen(url.pathname)) return;
      // A link to a place on this same screen (#part only): the browser's own jump, no new screen.
      if (current?.hashPlaces && url.hash && url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault();
      go(url.pathname + url.search + url.hash);
    });
    return route();
  }

  return { start, go, show, route };
}
