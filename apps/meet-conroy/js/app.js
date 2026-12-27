// Meet Conroy · app shell: hash router (lazy views, prefetched while idle), cross-fade, focus, tab/sidebar state,
// first run, theme, ground, language, active business (sidebar card + phone chip + switcher), the lock screen,
// offline banner, launch, service worker, the "Powered by" line at the end of every screen but the Storefront (js/powered.js). Views live in js/views/<id>.js — see docs/VIEW-CONTRACT.md.
import * as data from './data.js';
import * as ui from './ui.js';
import * as downloads from './downloads.js';
import { icon } from './icons.js';
import './orb.js';
import { runLaunch } from './launch.js';
import * as business from './business.js';
import './accounts.js';                          // round 3: keeps the current account in step with the business switcher
import { applyGround } from './ground.js';
import { initI18n, setTitle, t, getLang } from './i18n.js';
import { showLock, watchLock } from './lock.js';
import { createThinking, loadingWord } from './thinking.js';
import { placePowered, showsPowered } from './powered.js';

/* ------------------------------------------------------------------ routes
   tab: which bottom tab lights up (phones) · nav: which sidebar link lights up (computers)
   back: the top bar shows a back link to this route · fab: floating Talk-to-Conroy mic · chrome: 'none' hides the shell
   A view module can override any of these with `export const meta = {...}`; also meta.remountOnBusiness: false
   (the view handles a business switch itself instead of being re-mounted) and meta.remountOnLang: false (same, language). */
export const ROUTES = {
  welcome: { title: 'Welcome', chrome: 'none', tab: null, nav: null },
  home: { title: 'Home', tab: 'home', nav: 'home', fab: true },
  conroy: { title: 'Conroy', tab: 'conroy', nav: 'conroy' },
  create: { title: 'Create', tab: 'create', nav: 'create' },
  library: { title: 'Library', tab: 'library', nav: 'library', fab: true },
  tools: { title: 'Tools', tab: 'tools', nav: 'tools', fab: true },
  invoice: { title: 'Quotes & Invoices', tab: 'tools', nav: 'tools', back: 'tools', backFrom: ['money'] },
  money: { title: 'Money', tab: 'tools', nav: 'money', back: 'tools' },
  card: { title: 'Business Card', tab: 'tools', nav: 'tools', back: 'tools' },
  qr: { title: 'QR Codes', tab: 'tools', nav: 'tools', back: 'tools' },
  crm: { title: 'CRM & Accounting', tab: 'tools', nav: 'crm', back: 'tools' },
  autopost: { title: 'Auto Post', tab: 'create', nav: 'autopost', back: 'create' },
  notes: { title: 'Smart Notes', tab: 'library', nav: 'notes', back: 'library' },
  brain: { title: "Conroy's Brain", tab: 'conroy', nav: 'brain', back: 'conroy' },
  purchases: { title: 'Purchases', tab: 'library', nav: 'purchases', back: 'library' },
  store: { title: 'Storefront', tab: 'library', nav: 'store', back: 'library' },
  health: { title: 'Business health check', tab: 'home', nav: 'health', back: 'home' },
  run: { title: 'Run my business', tab: 'home', nav: 'run', back: 'home' },   // round 5 part D: the business operating system (sample data)
  account: { title: 'Account', tab: null, nav: 'account', back: 'home' },
  'my-data': { title: 'Download all my data', tab: null, nav: 'account', back: 'account' },
};
const TAB_ORDER = ['home', 'conroy', 'create', 'library', 'tools'];
const DEFAULT = 'home';
/* a CRM-only business ("I only want the CRM", profile.kind 'crm') opens on its CRM (CHANGES-2026-12-12 §R3.4); the rest
   of the shell (tabs, sidebar, Home) stays usable */
const crmOnly = (p = business.active()) => !!p && !p.blank && p.kind === 'crm';
const homeFor = () => (crmOnly() ? 'crm' : DEFAULT);
const FADE = 160;                                // cross-fade between screens (ms, CHANGES 0.2: ≤ 180)

const R = document.documentElement;
const viewHost = document.getElementById('view');
const tabbar = document.getElementById('tabbar');
const topbar = document.getElementById('topbar');
const back = document.getElementById('topbar-back');
const brand = document.getElementById('topbar-brand');

/* ------------------------------------------------------------------ boot */
ui.setTheme(ui.getTheme());
applyGround();                                   // recompute + refresh the cached ground the <head> script applied
const langReady = initI18n();
ui.installPress(document);
downloads.capability();                          // warm the Artifact downloads capability (no-op elsewhere)
const launched = runLaunch();
// the password (a CRM account), the app PIN and/or Face ID (js/lock.js): after the launch, before the app; again after
// the background ("Lock after", CHANGES 0.11) or when another account comes into use (docs/CHANGES-2026-12-13.md).
// `gate` resolves when the person is in: views get it as part of ctx.launch, so nothing a view does on
// arrival (a deep link that opens a sheet or the viewer, listening, a glint) happens behind the lock.
let gate = showLock({ launch: launched });
watchLock(() => { gate = showLock(); });      // back from the background, or another account (PIN / password: js/password.js)

function parse(hash = location.hash) {
  // split on the first "?" BEFORE decoding, so an encoded "?" or "&" inside a value (#conroy?ask=How do I…%3F…&send=1)
  // stays in that value; URLSearchParams decodes the query itself
  const h = (hash || '').replace(/^#\/?/, ''), q = h.indexOf('?');
  const dec = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
  const raw = dec(h), path = dec(q < 0 ? h : h.slice(0, q)), query = q < 0 ? '' : h.slice(q + 1);
  const id = (path || '').split('/')[0].trim().toLowerCase();
  return { id, sub: path.split('/').slice(1), params: new URLSearchParams(query), raw };
}

/* ------------------------------------------------------------------ router */
let current = null;                              // { id, raw, el, meta, cleanups, abort }
let token = 0;
const scrolls = new Map();                       // raw hash → scrollY, restored on Back
const historyStack = [];
let firstRender = true;
let firstMounted; const firstMountedP = new Promise(r => { firstMounted = r; });

async function route({ force = false } = {}) {
  const p = parse();
  if (!p.id) { location.replace('#' + (firstRun() ? 'welcome' : homeFor())); return; }
  if (!ROUTES[p.id]) { location.replace('#' + homeFor()); return; }
  if (firstRender && p.id === DEFAULT && firstRun()) { location.replace('#welcome'); return; }
  if (firstRender && p.id === DEFAULT && !p.params.toString() && crmOnly()) { location.replace('#crm'); return; }   // the app opens on the CRM
  if (!force && current && current.raw === p.raw) return;

  const my = ++token;
  // remember where we were; decide whether this is "Back" (restore scroll) or new (top)
  const same = force && current && current.raw === p.raw;
  if (current && !same) scrolls.set(current.raw, window.scrollY);
  const isBack = !same && historyStack.length > 1 && historyStack[historyStack.length - 2] === p.raw;
  if (!same) { if (isBack) historyStack.pop(); else historyStack.push(p.raw); }
  if (historyStack.length > 50) historyStack.shift();

  const base = ROUTES[p.id];
  setShellState(p.id, base, p.params);           // tab pill + sidebar move right away (live, not snapshotted)

  const skelTimer = setTimeout(() => { if (my === token && current) showSkeleton(); }, 140);
  let mod, firstBrain = null;
  const css = viewCSS(p.id);                     // the view's stylesheet loads alongside its module, and is in before it mounts
  if (firstRender && getLang() !== 'en') {
    // A2: the very first screen in another language waits for its words (up to 1.2 s): a large brain says "Loading…" in
    // that language from js/thinking.js's own list, unless the launch is still on screen (it is the emblem already)
    if (!R.classList.contains('launch-on') && !viewHost.children.length) {
      firstBrain = createThinking({ size: 'large', label: loadingWord(getLang()), slowAfter: 'off', className: 'view-wait' });
      viewHost.replaceChildren(firstBrain);
    }
    await Promise.race([langReady, new Promise(r => setTimeout(r, 1200))]);
  }
  try { mod = await import(`./views/${p.id}.js`); }
  catch (e) { console.error(e); mod = { mount: errorView(p.id) }; }
  await css;
  clearTimeout(skelTimer);
  // a brain that showed stays at least 600 ms in all, so it never flashes on and off (thinking-brain.md 1.5)
  await Promise.all([firstBrain?.settle(), skelBrain?.isConnected ? skelBrain.settle() : null]);
  skelBrain = null;
  if (my !== token) return;

  const meta = { ...base, ...(mod.meta || {}) };
  setShellState(p.id, meta, p.params);
  const animate = !firstRender && !ui.reduceMotion() && !R.classList.contains('launch-on');

  // the old screen fades out over the new one (a ghost: ids and data-view removed, inert), then goes
  const old = current && current.el && current.el.isConnected ? current.el : null;
  const y0 = window.scrollY;
  unmount();
  const el = document.createElement('section');
  el.className = `view v-${p.id}`;
  el.dataset.view = p.id;
  el.setAttribute('aria-busy', 'true');
  let ghost = null;
  if (animate && old) {
    ghost = old;
    const h = old.offsetHeight;
    old.removeAttribute('data-view'); old.setAttribute('aria-hidden', 'true'); old.inert = true;
    old.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    old.classList.remove('view-enter'); old.classList.add('view-ghost'); old.style.top = '0px';
    viewHost.style.minHeight = `${h}px`;                  // the page keeps its height (and scroll) while the new screen mounts
    viewHost.replaceChildren(old, el);
    setTimeout(() => { old.remove(); if (my === token) viewHost.style.minHeight = ''; }, FADE + 20);
  } else { viewHost.style.minHeight = ''; viewHost.replaceChildren(el); }
  if (animate) el.classList.add('view-enter');
  const abort = new AbortController();
  const cleanups = [];
  current = { id: p.id, raw: p.raw, el, meta, cleanups, abort };
  const ctx = makeCtx(p, meta, el, cleanups, abort);
  try {
    const ret = await mod.mount(el, ctx);
    if (typeof ret === 'function') cleanups.push(ret);
  } catch (e) {
    console.error(`[view ${p.id}] mount failed`, e);
    el.innerHTML = `<div class="empty"><h1 class="display display--h3">Something went wrong.</h1><p>This screen didn't load. Try again, or go Home.</p><a class="btn btn--solid" href="#home">Go Home</a></div>`;
  }
  if (my !== token) return;
  // the "Powered by" line at the end of every screen (the owner, 26 December 2026; js/powered.js), except the seller's
  // Storefront: "No leave it out of the sellers shop page" (the owner's answer of 27 December 2026; NO_POWERED)
  if (showsPowered(p.id)) cleanups.push(placePowered(el));
  el.removeAttribute('aria-busy');
  window.scrollTo(0, same ? y0 : isBack ? scrolls.get(p.raw) || 0 : 0);
  if (ghost && ghost.isConnected) ghost.style.top = `${window.scrollY - y0}px`;   // the ghost stays where the eye left it
  cleanups.push(ui.reveal(el));                    // after the scroll, so "above the fold" is measured where the eye is

  setTitle(`${meta.title} · Meet Conroy`);
  if (p.id === 'welcome') ui.store.set('welcomed', true);
  focusView(!firstRender);
  const wasFirst = firstRender;
  firstRender = false;
  R.dataset.view = p.id;
  document.dispatchEvent(new CustomEvent('mc:view', { detail: { id: p.id } }));
  if (wasFirst) firstMounted();
}

/* each view's stylesheet (css/views/<id>.css) loads the first time the route opens, or earlier while idle (prefetch).
   Every rule in a view stylesheet is scoped to its own .v-<id> / own class names, so having them all in is harmless. */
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

/* prefetch every view module + stylesheet while the app is idle, after the first screen (and the launch), so no tap
   ever waits on the network (CHANGES 0.2) */
function prefetchAll() {
  const idle = window.requestIdleCallback ? (fn => requestIdleCallback(fn, { timeout: 1200 })) : (fn => setTimeout(fn, 60));
  const queue = Object.keys(ROUTES).filter(id => id !== current?.id);
  const step = () => idle(() => {
    const id = queue.shift(); if (!id) return;
    Promise.all([viewCSS(id), import(`./views/${id}.js`).catch(() => {})]).finally(step);
  });
  step();
}
Promise.all([launched, firstMountedP]).then(() => setTimeout(prefetchAll, 120));
/* "Delete everything" survives a reload (CHANGES 9): erase purges that fell due while the app was closed, keep timers for
   the waiting ones, sweep data of businesses that are gone, and re-seed the sample's demo Brain when it is brought back */
firstMountedP.then(() => {
  const idle = window.requestIdleCallback ? (fn => requestIdleCallback(fn, { timeout: 2000 })) : (fn => setTimeout(fn, 200));
  idle(() => import('./purge.js').then(m => m.installPurge()).catch(e => console.error('[purge]', e)));
});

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
    business, biz: business.active(),          // the module, and the active profile (sample or the person's own)
    t, lang: getLang(),                          // translate a built string; the language in use
    navigate: hash => { location.hash = hash.replace(/^#?/, '#'); },
    onCleanup: fn => cleanups.push(fn),
    signal: abort.signal,
    reduceMotion: ui.reduceMotion(),
    isDesktop: ui.isDesktop,
    launch: Promise.all([launched, gate]).then(() => {}),   // resolves when the launch has finished and the person is past the lock (at once if neither)
    toast: ui.toast, openSheet: ui.openSheet, openDownloadSheet: ui.openDownloadSheet, store: ui.store,
    setTheme: ui.setTheme, getTheme: ui.getTheme,
  };
}

function focusView(move) {
  const h1 = current?.el?.querySelector('h1');
  if (!h1) { if (move) viewHost.focus({ preventScroll: true }); return; }
  if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  if (document.getElementById('lock')) return;   // the lock screen keeps focus until it opens
  if (move || document.activeElement === document.body) h1.focus({ preventScroll: true });
}

/* A1 / A3: the screen's code or styles are slow (shown after 140 ms): the grey blocks show the shape of what is coming,
   with one medium brain centred above them, "Getting it ready…" (it shows at 300 ms from the tap) */
let skelBrain = null;
function showSkeleton() {
  const s = document.createElement('section');
  s.className = 'view view-loading'; s.setAttribute('aria-busy', 'true'); s.setAttribute('aria-label', 'Loading');
  s.innerHTML = `<div class="skel skel--title" style="--w:55%"></div>${ui.skeleton('text', 2)}<div class="skel skel--card"></div><div class="skel skel--card" style="--h:120px"></div>`;
  skelBrain = createThinking({ size: 'medium', label: t('Getting it ready…'), slowAfter: 'off', delay: 160 });
  s.prepend(skelBrain);
  viewHost.replaceChildren(s);
}

function errorView(id) {
  return el => { el.innerHTML = `<div class="empty"><h1 class="display display--h3">Can't open this yet.</h1><p>The ${ui.esc(id)} screen didn't load. Check your connection and try again.</p><a class="btn btn--solid" href="#home">Go Home</a></div>`; };
}

/* ------------------------------------------------------------------ shell state */
/* meta.backFrom: routes that may open this one and get Back to themselves (?from=money, 16 Dec 2026); else meta.back. */
function setShellState(id, meta, params = null) {
  const from = params && params.get ? params.get('from') : null;
  const backTo = from && Array.isArray(meta.backFrom) && meta.backFrom.includes(from) && ROUTES[from] ? from : meta.back;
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
  R.classList.toggle('has-back', !!(backTo && ROUTES[backTo]));
  R.classList.remove('fab-off');                   // views may hide it for a moment with ui.setFab(false)
  R.style.removeProperty('--toast-lift');          // …or lift toasts over their own bottom bar: ui.setShell({ toastLift })
  // back link
  if (backTo && ROUTES[backTo]) {
    back.hidden = false; back.href = '#' + backTo;
    back.querySelector('span').textContent = ROUTES[backTo].title;
    back.setAttribute('aria-label', `Back to ${ROUTES[backTo].title}`);
    brand.hidden = true;
  } else { back.hidden = true; brand.hidden = false; }
}

/* ------------------------------------------------------------------ the active business in the shell */
function paintBusiness() {
  const p = business.active();
  const mono = p.blank ? 'M' : (p.sample && p.owner ? p.owner[0] : business.monogram(p.name));
  document.querySelectorAll('[data-biz-name]').forEach(n => { n.textContent = p.blank ? 'Add your business' : p.name; });
  document.querySelectorAll('[data-biz-mono]').forEach(n => { n.textContent = mono.slice(0, 2); });
  const sub = document.querySelector('[data-biz-sub]');
  if (sub) sub.textContent = p.blank ? 'Tap to start' : p.sample ? 'Sample business' : crmOnly(p) ? 'CRM & Accounting' : business.stageLabel(p.stage);
  R.style.setProperty('--biz-brand', p.colors?.brand || '#E2B85E');
  R.classList.toggle('biz-sample', !!p.sample);
  // a CRM-only business has no Storefront (the owner, 23 December 2026): no Storefront door in the sidebar (#store
  // itself shows a short screen with the plans that have it, js/views/store.js)
  document.querySelectorAll('[data-nav="store"]').forEach(a => { (a.closest('li') || a).hidden = crmOnly(p); });
}
paintBusiness();
document.getElementById('biz-chip')?.addEventListener('click', () => business.openBusinessSwitcher());
document.getElementById('sidebar-biz')?.addEventListener('click', () => business.openBusinessSwitcher());
document.addEventListener('mc:business', e => {
  paintBusiness();
  const d = e.detail || {};
  if (d.activeChanged && current && !firstRender && current.id === DEFAULT && crmOnly()) { location.hash = '#crm'; return; }   // a CRM-only business opens on its CRM
  if (d.activeChanged && current && current.meta?.remountOnBusiness !== false && !firstRender) route({ force: true });
});
// a new language: the DOM translator swaps the words already on screen; re-mounting rebuilds what views made with t()
// (and their number / date formats). A view that keeps state on screen (Welcome's steps) opts out: meta.remountOnLang: false
document.addEventListener('mc:lang', e => {
  if (current && current.meta?.remountOnLang !== false && !firstRender && e.detail?.lang !== e.detail?.previous) route({ force: true });
  if (current) setTitle(`${current.meta.title} · Meet Conroy`);
  fitTabs();
});

// tab labels: a long label in another language ("Herramientas", "Инструменты") shrinks to fit its tab (down to
// 9.5px, a touch tighter) instead of running into the next one; a label of two words ("Mga Kasangkapan") may take
// two lines first. Past that it ends in "…". English never needs it.
function fitTabs() {
  if (!tabbar || getComputedStyle(tabbar).display === 'none') return;
  for (const s of tabbar.querySelectorAll('.tabbar__item > span')) {
    s.classList.remove('is-fit', 'is-wrap'); s.style.fontSize = '';
    const room = s.parentElement.clientWidth - 2;
    if (room <= 0 || s.scrollWidth <= room) continue;
    s.classList.add('is-fit');
    if (/\s/.test(s.textContent.trim())) s.classList.add('is-wrap');
    const need = s.scrollWidth;
    if (need > room) {
      const px = parseFloat(getComputedStyle(s).fontSize);
      s.style.fontSize = Math.max(9.5, Math.floor(px * room / need * 4) / 4) + 'px';
    }
  }
}
langReady.then(() => requestAnimationFrame(fitTabs));
document.fonts?.ready.then(() => requestAnimationFrame(fitTabs));
let fitT = 0;
addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitTabs, 150); }, { passive: true });

/* ------------------------------------------------------------------ first run */
function firstRun() { return !ui.store.get('welcomed', false); }

/* ------------------------------------------------------------------ global listeners */
addEventListener('hashchange', () => route());
// the skip link and in-page anchors must not change the route
document.addEventListener('click', e => {
  const a = e.target.closest('a[href="#view"],[data-skip-link]');
  if (a) { e.preventDefault(); const h = current?.el?.querySelector('h1') || viewHost; if (h === viewHost || h.hasAttribute('tabindex')) h.focus(); else { h.setAttribute('tabindex', '-1'); h.focus(); } return; }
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
  const p = business.active();
  ui.toast(p.sample ? t('Demo: {name} and all its numbers are sample data, not a real business.', { name: data.DEMO.business.name })
    : t('Demo: this is a prototype. What you type stays in this browser on this device.'), { icon: 'info', duration: 5200 });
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
