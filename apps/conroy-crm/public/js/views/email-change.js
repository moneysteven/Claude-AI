// Confirm a new email address (the link sent to the new address; THREAT-MODEL T12). The token sits after the # so it
// never reaches a server log. Confirming signs the person out everywhere; they sign in again with the new address.
// Neutral page: no business, no product name.
import { h, setTitle } from '../dom.js';
import { api } from '../api.js';
import { notice, busy } from '../form.js';
import { WORDS } from '../../shared/plain-words.js';

const W = WORDS.emailChange;
const TOKEN = /^[A-Za-z0-9_-]{32,128}$/;

export function render(root, params, app) {
  setTitle(W.title);
  const m = /^#t=([^&]+)$/.exec(location.hash);
  const token = m && TOKEN.test(m[1]) ? m[1] : null;
  const top = notice();
  const button = h('button', { type: 'button', class: 'btn btn-main btn-wide' }, W.button);
  const body = h('div', {}, top.el, h('p', {}, W.intro), h('div', { class: 'actions' }, button));
  const bad = () => body.replaceChildren(h('p', { class: 'notice notice-bad', role: 'alert' }, W.badLink),
    h('div', { class: 'actions' }, h('a', { class: 'btn btn-plain btn-wide', href: '/sign-in' }, W.signIn)));
  if (!token) bad();
  button.addEventListener('click', () => busy(button, W.working, async () => {
    try {
      await api('POST', '/api/auth/email-change/confirm', { token }, { quiet: true });
      history.replaceState(null, '', '/email-change');
      // Every session ended on the server, this one too.
      app.idle?.stop();
      app.idle = null;
      app.session = null;
      body.replaceChildren(h('p', { class: 'notice notice-ok', role: 'status' }, W.done),
        h('div', { class: 'actions' }, h('a', { class: 'btn btn-main btn-wide', href: '/sign-in' }, W.signIn)));
    } catch (err) {
      if (err.status === 400) bad(); else top.show(err.message);
    }
  }));
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' }, h('div', { class: 'card', dataset: { screen: 'email-change' } }, h('h1', {}, W.heading), body)),
    h('footer', { class: 'small-print' }, WORDS.signin.footer)));
}

export function dispose() {}
