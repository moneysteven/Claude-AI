// The code panel (UI.md §3.7; PHASE-1-BRIEF.md §7.4): before a settings change, when the 10-minute window from the
// last code has ended. It opens with the code already sent: "To keep your business safe, we sent a 6-digit code to
// a•••@ocean.test. Type it here." A right code opens 10 minutes of settings changes and the change goes ahead; a
// password is never asked for. Five wrong codes end the session (the server says so; the page shows "signed out").
// askForCode(app) → Promise<boolean>: true when the window is open, false when the person cancelled.
import { h } from './dom.js';
import { api } from './api.js';
import { codeField, notice, busy } from './form.js';
import { WORDS } from '../shared/plain-words.js';

const W = WORDS.codePanel;
const C = WORDS.code;
const RESEND_AFTER = 30;
let open = null;
let close = null;   // ends the open panel (closeCodePanel)

// Closes the panel without a code (signed out, paused): the page behind it becomes usable again.
export function closeCodePanel() { close?.(false); }

export function askForCode(app, { purpose = 'settings' } = {}) {
  if (open) return open;
  open = new Promise((resolve) => {
    const before = document.activeElement;
    const top = notice();
    const code = codeField({ label: C.label });
    const text = h('p', { id: 'code-panel-text' }, W.sending);
    const button = h('button', { type: 'submit', class: 'btn btn-main btn-wide' }, W.button);
    const cancel = h('button', { type: 'button', class: 'btn btn-plain btn-wide', dataset: { action: 'cancel' } }, W.cancel);
    const resend = h('button', { type: 'button', class: 'btn btn-plain btn-wide', disabled: true, dataset: { action: 'resend' } }, C.resend);
    const wait = h('p', { class: 'field-help', role: 'status', 'aria-live': 'polite' });
    let tick = null;

    const form = h('form', { class: 'form', novalidate: true, dataset: { form: 'code-panel' } },
      text, top.el, code.el, h('div', { class: 'actions' }, button, resend, wait, cancel));
    const box = h('div', { class: 'code-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'code-panel-h', 'aria-describedby': 'code-panel-text', dataset: { screen: 'code-panel' } },
      h('div', { class: 'code-panel-box card' }, h('h2', { id: 'code-panel-h' }, W.heading), form));

    const page = document.getElementById('app');
    function finish(ok) {
      clearInterval(tick);
      box.remove();
      page?.removeAttribute('inert');
      document.removeEventListener('keydown', onKey, true);
      open = null;
      close = null;
      if (before && typeof before.focus === 'function' && before.isConnected) before.focus();
      resolve(ok);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      if (e.key === 'Tab') {   // keep the keyboard inside the panel
        const items = [...box.querySelectorAll('button:not([disabled]), input')];
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function countdown() {
      let left = RESEND_AFTER;
      resend.disabled = true;
      wait.textContent = C.resendWait(left);
      clearInterval(tick);
      tick = setInterval(() => {
        left -= 1;
        if (left <= 0) { clearInterval(tick); resend.disabled = false; wait.textContent = ''; } else wait.textContent = C.resendWait(left);
      }, 1000);
    }
    async function sendCode() {
      try {
        const r = await api('POST', '/api/auth/step-up/send-code', { purpose }, { stepUp: false });
        text.textContent = W.sentTo(r.sentTo);
        countdown();
        return true;
      } catch (err) {
        if (err.status === 401 || err.status === 423) { finish(false); return false; }
        text.textContent = '';
        top.show(err.status === 429 ? WORDS.problems.tooMany : err.message);
        resend.disabled = false;
        return false;
      }
    }

    cancel.addEventListener('click', () => finish(false));
    resend.addEventListener('click', async () => {
      top.hide();
      await busy(resend, C.working, async () => {
        if (await sendCode()) { top.show(C.resent, 'ok'); code.input.value = ''; code.setError(''); }
      });
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      top.hide();
      code.setError('');
      const value = code.input.value.replace(/\D/g, '');
      if (!/^\d{6}$/.test(value)) { code.setError(C.sixDigits); code.input.focus(); return; }
      await busy(button, C.working, async () => {
        try {
          await api('POST', '/api/auth/step-up', { purpose, code: value }, { stepUp: false, quiet: true });
          finish(true);
        } catch (err) {
          code.input.value = '';
          if (err.status === 401) { finish(false); app.signedOut?.('other'); return; }
          code.setError(err.status === 429 ? WORDS.problems.tooMany : err.message);
          code.input.focus();
        }
      });
    });

    document.addEventListener('keydown', onKey, true);
    close = finish;
    page?.setAttribute('inert', '');   // the page behind cannot be clicked, typed in or reached by keyboard
    document.body.append(box);
    code.input.focus();
    sendCode();
  });
  return open;
}
