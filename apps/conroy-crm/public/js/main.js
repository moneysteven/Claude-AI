// Boot (PHASE-1-BRIEF.md §3): ask the server who is signed in, then draw the screen for this address. The HTML shell
// carries no data; everything comes from /api/session. This file also owns the signed-in life of the page: the idle
// clock (idle.js), the business's look (brand.js) and its live changes (events.js), the code panel for settings
// changes (codepanel.js), signing out, and what happens when the server says the session ended or the person is
// paused.
import { createRouter } from './router.js';
import { api, setCsrf, onApi } from './api.js';
import { startIdle } from './idle.js';
import { rememberAccount, listAccounts, saveAccounts } from './accounts.js';
import { clear } from './dom.js';
import { brandFrom, applyBrand, resetBrand, refreshBrand, currentBrand } from './brand.js';
import { startEvents } from './events.js';
import { askForCode, closeCodePanel } from './codepanel.js';

const root = document.getElementById('app');
const app = { session: null, api, go: null, router: null, idle: null, last: null, events: null };

function stopIdle() {
  app.idle?.stop();
  app.idle = null;
  app.events?.stop();
  app.events = null;
}

// Forget everything about the business on this page (the server already ended the session).
function forget() {
  stopIdle();
  if (app.session) {
    app.last = {
      business: app.session.business?.name || null,
      link: app.session.business?.signinLink || null,
      minutes: app.session.ui?.idleMinutes || 30,
    };
  }
  app.session = null;
  setCsrf(null);
  try { sessionStorage.clear(); } catch { /* nothing kept */ }
  clear(root);
  resetBrand();
  closeCodePanel();
  document.title = 'Signed out';
}

// reason: 'idle' | 'you' | 'other'
app.signedOut = (reason = 'other') => {
  forget();
  history.replaceState(null, '', '/sign-in');
  return app.router.show('signed-out', { reason, ...(app.last || {}) });
};

app.paused = () => {
  forget();
  history.replaceState(null, '', '/sign-in');
  return app.router.show('paused', { business: app.last?.business || null });
};

app.signOut = async () => {
  // This page's own sign-out: the live stream closes first, so its "signed out" event never answers for it.
  app.events?.stop();
  app.events = null;
  try {
    await api('POST', '/api/auth/sign-out', {}, { quiet: true });
  } catch (e) {
    if (e.code === 'offline') throw e;   // still signed in: the page says so and stays
  }
  return app.signedOut('you');
};

// "Open another account" (My account): sign out here, then the sign-up page, with the business just left at the top
// of "Your accounts on this device" (sign-out keeps that list), so the neutral sign-in page offers it again.
app.openAnotherAccount = async () => {
  if (app.session) rememberAccount(app.session);
  const keep = listAccounts();
  app.events?.stop();
  app.events = null;
  try {
    await api('POST', '/api/auth/sign-out', {}, { quiet: true });
  } catch (e) {
    if (e.code === 'offline') { app.resumeEvents(); throw e; }
  }
  forget();
  saveAccounts(keep);
  return app.go('/sign-up', { replace: true });
};

// Around a change that replaces this device's session (a new password): the old session's live stream must not
// answer for it ("signed out"), so it stops first; afterwards the new session's CSRF token and a new stream.
app.pauseEvents = () => { app.events?.stop(); app.events = null; };
app.resumeEvents = () => {
  if (!app.events && app.session && !app.session.restriction) app.events = startEvents(app);
};
app.afterNewCookie = async () => {
  await app.reloadSession();
  app.resumeEvents();
};

function afterSession() {
  const s = app.session;
  stopIdle();
  if (s?.business) applyBrand(brandFrom(s.business));
  if (s && !s.restriction) {
    rememberAccount(s);
    app.idle = startIdle(app, { minutes: s.ui?.idleMinutes || 30, onTimedOut: () => app.signedOut('idle') });
    app.events = startEvents(app);
    refreshBrand(app);   // the full brand (initials, tint) once; then only when it changes
  }
}

// After a live "access", "rules" or "settings" event: the session again (a paused person or ended session gets its
// page).
app.reloadSession = async () => {
  try {
    const s = await api('GET', '/api/session', undefined, { passive: true });
    app.session = s;
    setCsrf(s?.csrfToken);
  } catch { /* 401 and 423 show their pages through the hooks */ }
};

async function loadSession() {
  try {
    app.session = await api('GET', '/api/session', undefined, { passive: true, quiet: true });
    setCsrf(app.session?.csrfToken);
  } catch (e) {
    if (e.status === 401) { app.session = null; setCsrf(null); return; }
    throw e;
  }
}

// After sign-in or the email code: read the new session and go to its first screen.
app.signedIn = async (path = '/home') => {
  await loadSession();
  afterSession();
  return app.go(app.session?.restriction === 'verify_email' ? '/sign-up' : path, { replace: true });
};

onApi({
  activity: () => app.idle?.activity(),
  signedOut: () => { if (app.session) app.signedOut('other'); },
  paused: () => { if (app.session) app.paused(); },
  stepUp: () => (app.session && !app.session.restriction ? askForCode(app) : Promise.resolve(false)),
  brandVersion: (v) => { if (app.session && !app.session.restriction && currentBrand() && v > currentBrand().brandVersion) refreshBrand(app); },
});

async function start() {
  const router = app.router || createRouter(root, app);
  app.router = router;
  app.go = router.go;
  app.restart = start;
  try {
    await loadSession();
  } catch (e) {
    if (e.status === 423) {
      router.start();
      return app.paused();
    }
    return router.show('problem', { kind: e.code === 'offline' ? 'offline' : 'error', requestId: e.requestId });
  }
  afterSession();
  return router.start();
}

start();
