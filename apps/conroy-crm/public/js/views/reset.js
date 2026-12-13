// Forgot password and Choose a new password (UI.md §3.6), one screen at /reset. Without a link token: "Type your email
// and we'll send a link", which always answers the same. With #t=<token> (the emailed link; the token stays out of
// the server's logs because it sits after the #): the new-password form. Neutral page: no business, no product name.
import { h, setTitle } from '../dom.js';
import { api } from '../api.js';
import { field, textInput, passwordField, notice, busy, looksLikeEmail, reasonWords } from '../form.js';
import { passwordProblems } from '../../shared/password-rules.js';
import { WORDS, PASSWORD_HINT, PASSWORD_PROBLEMS } from '../../shared/plain-words.js';

const TOKEN = /^[A-Za-z0-9_-]{32,128}$/;

function frame(root, screen, parts) {
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' }, h('div', { class: 'card', dataset: { screen } }, parts)),
    h('footer', { class: 'small-print' }, WORDS.signin.footer)));
}

function forgotForm(root) {
  const W = WORDS.forgot;
  setTitle(W.title);
  const top = notice();
  const email = field({ label: W.email, name: 'email', input: textInput({ type: 'email', autocomplete: 'username', inputmode: 'email', maxlength: '254' }) });
  const button = h('button', { type: 'submit', class: 'btn btn-main btn-wide' }, W.button);
  const form = h('form', { class: 'form', novalidate: true, dataset: { form: 'forgot' } }, top.el, email.el, h('div', { class: 'actions' }, button));
  const card = [h('h1', {}, W.heading), h('p', {}, W.intro), form, h('p', { class: 'form-link' }, h('a', { href: '/sign-in' }, W.back))];
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    top.hide();
    email.setError('');
    const em = email.input.value.trim();
    if (!looksLikeEmail(em)) { email.setError(WORDS.problems.email); return; }
    await busy(button, W.working, async () => {
      try {
        await api('POST', '/api/auth/forgot', { email: em }, { quiet: true });
        form.replaceChildren(h('p', { class: 'notice notice-ok', role: 'status', dataset: { done: 'forgot' } }, W.sent));
      } catch (err) {
        top.show(err.message);
      }
    });
  });
  frame(root, 'forgot', card);
}

function resetForm(root, token, app) {
  const W = WORDS.reset;
  setTitle(W.title);
  const top = notice();
  const pw = passwordField({ label: W.password, name: 'newPassword', autocomplete: 'new-password', help: PASSWORD_HINT });
  pw.input.addEventListener('input', () => {
    const p = passwordProblems(pw.input.value);
    pw.help.textContent = pw.input.value && p.length && p[0] !== 'too_short' ? PASSWORD_PROBLEMS[p[0]] : PASSWORD_HINT;
  });
  const button = h('button', { type: 'submit', class: 'btn btn-main btn-wide' }, W.button);
  const form = h('form', { class: 'form', novalidate: true, dataset: { form: 'reset' } }, top.el, pw.el, h('div', { class: 'actions' }, button));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    top.hide();
    pw.setError('');
    const value = pw.input.value;
    const local = passwordProblems(value);
    if (local.length) { pw.setError(PASSWORD_PROBLEMS[local[0]]); return; }
    await busy(button, W.working, async () => {
      try {
        await api('POST', '/api/auth/reset', { token, newPassword: value }, { quiet: true });
        pw.input.value = '';
        // Forget the token: it worked once and is now useless anyway.
        history.replaceState(null, '', '/reset');
        form.replaceChildren(
          h('p', { class: 'notice notice-ok', role: 'status', dataset: { done: 'reset' } }, W.done),
          h('div', { class: 'actions' }, h('a', { class: 'btn btn-main btn-wide', href: '/sign-in' }, W.signIn)));
      } catch (err) {
        if (err.fields?.newPassword) pw.setError(reasonWords(err.fields.newPassword));
        else if (err.fields?.token) {
          form.replaceChildren(
            h('p', { class: 'notice notice-bad', role: 'alert' }, W.badLink),
            h('div', { class: 'actions' }, h('a', { class: 'btn btn-main btn-wide', href: '/reset' }, W.askAgain)));
        } else top.show(err.message);
      }
    });
  });
  frame(root, 'reset', [h('h1', {}, W.heading), form]);
}

export function render(root, params, app) {
  const m = /^#t=([^&]+)$/.exec(location.hash);
  const token = m && TOKEN.test(m[1]) ? m[1] : null;
  if (token) return resetForm(root, token, app);
  return forgotForm(root);
}

export function dispose() {}
