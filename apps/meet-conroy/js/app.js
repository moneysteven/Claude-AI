// Meet Conroy · app shell: hash router (lazy views), transitions, focus, tab/sidebar state, first run, theme,
// offline banner, launch, service worker. Views live in js/views/<id>.js — see docs/VIEW-CONTRACT.md.
import * as data from './data.js';
import * as ui from './ui.js';
import * as downloads from './downloads.js';
import { icon } from './icons.js';
import './orb.js';
import { runLaunch } from './launch.js';

/* ------------------------------------------------------------------ routes
   tab: which bottom tab lights up (phones) · nav: which sidebar link lights up (computers)
   back: the top bar shows a back link to this route · fab: floating Talk-to-Conroy mic · chrome: 'none' hides the shell
   A view module can override any of these with `export const meta = {...}`. */
export const ROUTES = {
  welcome: { title: 'Welcome', chrome: 'none', tab: null, nav: null },
  home: { title: 'Home', tab: 'home', nav: 'home', fab: true },
  conroy: { title: 'Conroy', tab: 'conroy', nav: 'conroy' },
  create: { title: 'Create', tab: 'create', nav: 'create' },
  library: { title: 'Library', tab: 'library', nav: 'library', fab: true },
  tools: { title: 'Tools', tab: 'tools', nav: 'tools', fab: true },
  invoice: { title: 'Quotes & Invoices', tab: 'tools', nav: 'tools', back: 'tools' },
  card: { title: 'Business Card', tab: 'tools', nav: 'tools', back: 'tools' },
  qr: { title: 'QR Codes', tab: 'tools', nav: 'tools', back: 'tools' },
  autopost: { title: 'Auto Post', tab: 'create', nav: 'autopost', back: 'create' },
  notes: { title: 'Smart Notes', tab: 'library', nav: 'notes', back: 'library' },
  purchases: { title: 'Purchases', tab: 'library', nav: 'purchases', back: 'library' },
  health: { title: 'Business health check', tab: 'home', nav: 'health', back: 'home' },
  account: { title: 'Account', tab: null, nav: 'account', back: 'home' },
  'my-data': { title: 'Download all my data', tab: null, nav: 'account', back: 'account' },
};
const TAB_ORDER = ['home', 'conroy', 'create', 'library', 'tools'];
const DEFAULT = 'home';

const R = document.documentElement;
const viewHost = document.getElementById('view');
const tabbar = document.getElementById('tabbar');
const topbar = document.getElementById('topbar');
const back = document.getElementById('topbar-back');
const brand = document.getElementById('topbar-brand');

/* ------------------------------------------------------------------ boot */
ui.setTheme(ui.getTheme());
ui.installPress(document);
downloads.capability();                          // warm the Artifact downloads capability (no-op elsewhere)
const launched = runLaunch();

function parse(hash = location.hash) {
  const raw = decodeURIComponent((hash || '').replace(/^#\/?/, ''));
  const [path, query = ''] = raw.split('?');
  const id = (path || '').split('/')[0].trim().toLowerCase();
  return { id, sub: path.split('/').slice(1), params: new URLSearchParams(query), raw };
}

/* ------------------------------------------------------------------ router */
let current = null;                              // { id, raw, el, cleanups, abort }
let token = 0;
const scrolls = new Map();                       // raw hash → scrollY, restored on Back
const historyStack = [];
let firstRender = true;

async function route() {
  const p = parse();
  if (!p.id) { location.replace('#' + (firstRun() ? 'welcome' : DEFAULT)); return; }
  if (!ROUTES[p.id]) { location.replace('#' + DEFAULT); return; }
  if (firstRender && p.id === DEFAULT && firstRun()) { location.replace('#welcome'); return; }
  if (current && current.raw === p.raw) return;

  const my = ++token;
  // remember where we were; decide whether this is "Back" (restore scroll) or new (top)
  if (current) scrolls.set(current.raw, window.scrollY);
  const isBack = historyStack.length > 1 && historyStack[historyStack.length - 2] === p.raw;
  if (isBack) historyStack.pop(); else historyStack.push(p.raw);
  if (historyStack.length > 50) historyStack.shift();

  const base = ROUTES[p.id];
  setShellState(p.id, base);                     // tab pill + sidebar move right away (live, not snapshotted)

  let skelTimer = setTimeout(() => { if (my === token && current) showSkeleton(); }, 140);
  let mod;
  const css = viewCSS(p.id);                     // the view's stylesheet loads alongside its module, and is in before it mounts
  try { mod = await import(`./views/${p.id}.js`); }
  catch (e) { console.error(e); mod = { mount: errorView(p.id) }; }
  await css;
  clearTimeout(skelTimer);
  if (my !== token) return;

  const meta = { ...base, ...(mod.meta || {}) };
  setShellState(p.id, meta);
  const swap = async () => {
    unmount();
    const el = document.createElement('section');
    el.className = `view v-${p.id}`;
    el.dataset.view = p.id;
    el.setAttribute('aria-busy', 'true');
    viewHost.replaceChildren(el);
    const abort = new AbortController();
    const cleanups = [];
    current = { id: p.id, raw: p.raw, el, cleanups, abort };
    const ctx = makeCtx(p, meta, el, cleanups, abort);
    try {
      const ret = await mod.mount(el, ctx);
      if (typeof ret === 'function') cleanups.push(ret);
    } catch (e) {
      console.error(`[view ${p.id}] mount failed`, e);
      el.innerHTML = `<div class="empty"><h1 class="display display--h3">Something went wrong.</h1><p>This screen didn't load. Try again, or go Home.</p><a class="btn btn--solid" href="#home">Go Home</a></div>`;
    }
    el.removeAttribute('aria-busy');
    cleanups.push(ui.reveal(el));
    window.scrollTo(0, isBack ? scrolls.get(p.raw) || 0 : 0);
  };

  const animate = !firstRender && !ui.reduceMotion() && !R.classList.contains('launch-on');
  if (animate && document.startViewTransition) {
    try { await document.startViewTransition(swap).updateCallbackDone; } catch (e) { await swap(); }
  } else {
    await swap();
    if (animate) { current.el.classList.add('view-enter'); }
  }
  if (my !== token) return;

  document.title = `${meta.title} · Meet Conroy`;
  if (p.id === 'welcome') ui.store.set('welcomed', true);
  focusView(!firstRender);
  firstRender = false;
  R.dataset.view = p.id;
  document.dispatchEvent(new CustomEvent('mc:view', { detail: { id: p.id } }));
}

/* each view's stylesheet (css/views/<id>.css) loads the first time the route opens, after the shared CSS in the cascade */
const cssLoads = new Map();
function viewCSS(id) {
  if (!cssLoads.has(id)) cssLoads.set(id, new Promise(resolve => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = `css/views/${id}.css`; link.dataset.viewCss = id;
    const t = setTimeout(resolve, 5000);                // never hold a screen back for long on a bad connection
    link.addEventListener('load', () => { clearTimeout(t); resolve(); }, { once: true });
    link.addEventListener('error', () => { clearTimeout(t); console.error(`[view ${id}] stylesheet did not load`); cssLoads.delete(id); resolve(); }, { once: true });
    document.head.appendChild(link);
  }));
  return cssLoads.get(id);
}

function unmount() {
  if (!current) return;
  current.abort.abort();
  current.cleanups.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  current = null;
}

function makeCtx(p, meta, el, cleanups, abort) {
  return {
    id: p.id, params: p.params, sub: p.sub, meta, root: el,
    data, DEMO: data.DEMO, ui, downloads, icon, esc: ui.esc,
    navigate: hash => { location.hash = hash.replace(/^#?/, '#'); },
    onCleanup: fn => cleanups.push(fn),
    signal: abort.signal,
    reduceMotion: ui.reduceMotion(),
    isDesktop: ui.isDesktop,
    launch: launched,                       // resolves when the launch has finished (or at once if none)
    toast: ui.toast, openSheet: ui.openSheet, openDownloadSheet: ui.openDownloadSheet, store: ui.store,
    setTheme: ui.setTheme, getTheme: ui.getTheme,
  };
}

function focusView(move) {
  const h1 = viewHost.querySelector('h1');
  if (!h1) { if (move) viewHost.focus({ preventScroll: true }); return; }
  if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  if (move || document.activeElement === document.body) h1.focus({ preventScroll: true });
}

function showSkeleton() {
  const s = document.createElement('section');
  s.className = 'view view-loading'; s.setAttribute('aria-busy', 'true'); s.setAttribute('aria-label', 'Loading');
  s.innerHTML = `<div class="skel skel--title" style="--w:55%"></div>${ui.skeleton('text', 2)}<div class="skel skel--card"></div><div class="skel skel--card" style="--h:120px"></div>`;
  viewHost.replaceChildren(s);
}

function errorView(id) {
  return el => { el.innerHTML = `<div class="empty"><h1 class="display display--h3">Can't open this yet.</h1><p>The ${ui.esc(id)} screen didn't load. Check your connection and try again.</p><a class="btn btn--solid" href="#home">Go Home</a></div>`; };
}

/* ------------------------------------------------------------------ shell state */
function setShellState(id, meta) {
  // bottom tabs
  const tab = meta.tab;
  tabbar.querySelectorAll('[data-tab]').forEach(a => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (tab) { tabbar.dataset.active = tab; tabbar.style.setProperty('--i', TAB_ORDER.indexOf(tab)); } else tabbar.removeAttribute('data-active');
  // sidebar
  document.querySelectorAll('[data-nav]').forEach(a => { if (a.dataset.nav === meta.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.getElementById('topbar-avatar')?.toggleAttribute('aria-current', id === 'account');
  // chrome
  R.classList.toggle('no-chrome', meta.chrome === 'none');
  R.classList.toggle('no-tabbar', meta.tabbar === false);
  R.classList.toggle('has-fab', !!meta.fab);
  R.classList.remove('fab-off');                   // views may hide it for a moment with ui.setFab(false)
  R.style.removeProperty('--toast-lift');          // …or lift toasts over their own bottom bar: ui.setShell({ toastLift })
  // back link
  if (meta.back && ROUTES[meta.back]) {
    back.hidden = false; back.href = '#' + meta.back;
    back.querySelector('span').textContent = ROUTES[meta.back].title;
    back.setAttribute('aria-label', `Back to ${ROUTES[meta.back].title}`);
    brand.hidden = true;
  } else { back.hidden = true; brand.hidden = false; }
}

/* ------------------------------------------------------------------ first run */
function firstRun() { return !ui.store.get('welcomed', false); }

/* ------------------------------------------------------------------ global listeners */
addEventListener('hashchange', route);
// the skip link and in-page anchors must not change the route
document.addEventListener('click', e => {
  const a = e.target.closest('a[href="#view"],[data-skip-link]');
  if (a) { e.preventDefault(); const h = viewHost.querySelector('h1') || viewHost; if (h === viewHost || h.hasAttribute('tabindex')) h.focus(); else { h.setAttribute('tabindex', '-1'); h.focus(); } return; }
  const tabLink = e.target.closest('.tabbar__item,.sidebar__link');
  if (tabLink && tabLink.getAttribute('href') === location.hash) { e.preventDefault(); window.scrollTo({ top: 0, behavior: ui.reduceMotion() ? 'auto' : 'smooth' }); }
});
// top bar gets solid once content scrolls under it
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { topbar.classList.toggle('is-scrolled', window.scrollY > 6); ticking = false; });
}, { passive: true });
// demo badge
document.getElementById('demo-badge')?.addEventListener('click', () => {
  ui.toast(`Demo: ${data.DEMO.business.name} and all its numbers are sample data, not a real business.`, { icon: 'info', duration: 5200 });
});
// offline banner
const offlinePill = document.getElementById('offline-pill');
function setOnline(initial) {
  const on = navigator.onLine !== false;
  offlinePill.hidden = on;
  R.classList.toggle('is-offline', !on);
  if (!initial) on ? ui.toast("You're back online. Everything synced.", { tone: 'success', icon: 'check' })
    : ui.toast("You're offline. Your work is safe on this phone.", { tone: 'warn', icon: 'wifi-off' });
}
addEventListener('online', () => setOnline(false));
addEventListener('offline', () => setOnline(false));
setOnline(true);

/* ------------------------------------------------------------------ service worker: only as a real app (not framed, not localhost) */
const local = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0', ''].includes(location.hostname);
let framed = true; try { framed = window.self !== window.top; } catch (e) {}
if ('serviceWorker' in navigator && !framed && !local && location.protocol === 'https:' && !downloads.inArtifact()) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW not registered', e)));
}

route();
