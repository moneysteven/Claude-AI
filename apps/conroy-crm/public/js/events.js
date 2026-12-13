// Live changes on an open page (PHASE-1-BRIEF.md §5.2 GET /api/events; UI.md §1.3, §3.7). One EventSource per page:
//   hello {v} / brand {v}  a newer brand version than the one on screen → fetch /api/brand and draw it, no reload
//   access / rules         this person's access or the business's rules changed → read the session again
//   settings               the business's country, currency or time zone changed → read the session again, and the
//                          screen on show draws what depends on them (app.onSettings)
//   signed_out / paused    the session ended (another tab, the idle limit, the owner) → the signed-out or paused page
// The browser reconnects by itself after a dropped connection. When the server refuses the stream (it answers with
// an error, so the browser gives up), a passive session check decides: signed out → the signed-out page; still
// signed in → a new stream after a pause that grows to a minute.
import { api } from './api.js';
import { currentBrand, refreshBrand } from './brand.js';

export function startEvents(app) {
  let es = null, stopped = false, wait = 5000, timer = null;

  const newer = (v) => Number(v) > (currentBrand()?.brandVersion || 0);
  const data = (e) => { try { return JSON.parse(e.data || '{}'); } catch { return {}; } };

  function open() {
    if (stopped) return;
    es = new EventSource('/api/events');
    es.addEventListener('open', () => { wait = 5000; });
    es.addEventListener('hello', (e) => { if (newer(data(e).v)) refreshBrand(app); });
    es.addEventListener('brand', (e) => { if (newer(data(e).v)) refreshBrand(app); });
    es.addEventListener('access', () => app.reloadSession?.());
    es.addEventListener('rules', () => app.reloadSession?.());
    es.addEventListener('settings', async () => { await app.reloadSession?.(); app.onSettings?.(app.session); });
    es.addEventListener('signed_out', () => { stop(); app.signedOut('other'); });
    es.addEventListener('paused', () => { stop(); app.paused(); });
    es.addEventListener('error', () => {
      if (stopped || !es || es.readyState !== EventSource.CLOSED) return;   // CONNECTING: the browser is retrying
      es = null;
      timer = setTimeout(check, wait);
      wait = Math.min(wait * 2, 60_000);
    });
  }

  async function check() {
    timer = null;
    if (stopped) return;
    try {
      await api('GET', '/api/session', undefined, { passive: true });   // a 401 or 423 shows its page through api.js
      open();
    } catch (e) {
      if (!stopped && e.status !== 401 && e.status !== 423) { timer = setTimeout(check, wait); wait = Math.min(wait * 2, 60_000); }
    }
  }

  function stop() {
    stopped = true;
    clearTimeout(timer);
    es?.close();
    es = null;
  }

  open();
  return { stop };
}
