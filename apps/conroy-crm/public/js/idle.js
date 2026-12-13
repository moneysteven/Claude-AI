// Signing out after idle time (UI.md §3.7; PHASE-1-BRIEF.md §7.2). The server ends a session after the business's idle
// limit without an active request; this page mirrors that clock: every answered active call starts it again
// (api.js activity hook). One minute before the limit a warning offers "Stay signed in" (an active call). At the
// limit a passive check asks the server: if the session is gone, the page content is removed and the signed-out page
// says why; if another tab kept it alive, the clock starts again.
import { h } from './dom.js';
import { api } from './api.js';
import { WORDS } from '../shared/plain-words.js';

export function startIdle(app, { minutes, onTimedOut }) {
  const limitMs = minutes * 60_000;
  const warnMs = Math.max(limitMs - 60_000, 0);
  let warnTimer = null, endTimer = null, tick = null, dialog = null, stopped = false;

  function closeWarning() {
    if (tick) clearInterval(tick);
    tick = null;
    dialog?.remove();
    dialog = null;
  }

  function showWarning() {
    closeWarning();
    let left = 60;
    const count = h('span', { class: 'idle-count' }, String(left));
    const stay = h('button', { type: 'button', class: 'btn btn-main' }, WORDS.idle.stay);
    dialog = h('div', { class: 'idle-warning', role: 'alertdialog', 'aria-modal': 'false', 'aria-labelledby': 'idle-text', dataset: { screen: 'idle-warning' } },
      h('div', { class: 'idle-box' },
        h('p', { id: 'idle-text' }, WORDS.idle.warning),
        h('p', { class: 'idle-left', 'aria-hidden': 'true' }, count),
        h('div', { class: 'actions' }, stay)));
    stay.addEventListener('click', async () => {
      stay.disabled = true;
      try { await api('GET', '/api/session'); } catch { /* a 401 shows the signed-out page through the hook */ }
    });
    document.body.append(dialog);
    stay.focus();
    tick = setInterval(() => { left = Math.max(left - 1, 0); count.textContent = String(left); }, 1000);
  }

  async function atLimit() {
    closeWarning();
    try {
      await api('GET', '/api/session', undefined, { passive: true, quiet: true });
      arm();   // still signed in (another tab was busy): a full limit from now
    } catch (e) {
      if (e.status === 401) onTimedOut();
      else arm();
    }
  }

  function arm() {
    if (stopped) return;
    clearTimeout(warnTimer);
    clearTimeout(endTimer);
    closeWarning();
    warnTimer = setTimeout(showWarning, warnMs);
    endTimer = setTimeout(atLimit, limitMs);
  }

  arm();
  return {
    activity: arm,
    stop() {
      stopped = true;
      clearTimeout(warnTimer);
      clearTimeout(endTimer);
      closeWarning();
    },
  };
}
