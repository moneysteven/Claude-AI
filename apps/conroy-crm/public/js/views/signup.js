// Sign-up, step 1 and step 1b (UI.md §2, §2.1; PHASE-1-BRIEF.md §5.2). A neutral page: no business branding yet; the
// product name only in the small print at the bottom (read from the page's crm-product meta tag, which only /sign-up
// carries). Step 1 creates the account; step 1b, on the same page, asks for the 6-digit code from the email. The reply
// to step 1 is the same whether or not the email already has an account, so this page always moves on to the code
// step; the CSRF value for the code step comes with that reply (there is nothing to ask GET /api/session for when the
// email already had an account). A closed tab comes back to the code step for 30 minutes (sessionStorage).
// After the code: steps 2 to 4 (views/signup-brand.js).
import { h, setTitle, setVar } from '../dom.js';
import { api, setCsrf } from '../api.js';
import { field, textInput, passwordField, codeField, notice, busy, looksLikeEmail, reasonWords, sentToNoted, nameProblem } from '../form.js';
import { passwordProblems } from '../../shared/password-rules.js';
import { placeFields } from '../place-fields.js';
import { WORDS, PASSWORD_HINT, PASSWORD_PROBLEMS } from '../../shared/plain-words.js';
import { renderBrandSteps, saveStep } from './signup-brand.js';

const W = WORDS.signup;
const C = WORDS.code;
const KEY = 'crm.signup';
const RESEND_AFTER = 30;
const KEEP_MS = 30 * 60_000;
let timers = [];

const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
function clearTimers() { for (const t of timers) { clearTimeout(t); clearInterval(t); } timers = []; }

function saved() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (s && typeof s.sentTo === 'string' && /^[0-9a-f]{64}$/.test(s.csrf) && Date.now() - s.at < KEEP_MS) return s;
  } catch { /* nothing saved */ }
  return null;
}
function save(v) { try { sessionStorage.setItem(KEY, JSON.stringify({ ...v, at: Date.now() })); } catch { /* the step still works */ } }
function forget() { try { sessionStorage.removeItem(KEY); } catch { /* nothing saved */ } }

function productName() {
  const m = document.querySelector('meta[name="crm-product"]');
  return m ? m.getAttribute('content') : null;
}

function tickBox() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M5 12.5l4.5 4.5L19 7.5');
  svg.append(path);
  return h('span', { class: 'check-box', 'aria-hidden': 'true' }, svg);
}

function frame(root, parts, screen) {
  const product = productName();
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' }, h('div', { class: 'card card-wide', dataset: { screen } }, parts)),
    product ? h('footer', { class: 'small-print' }, W.madeWith(product)) : null));
}

// ---- Step 1 --------------------------------------------------------------------------------------------------------
function stepOne(root, app) {
  setTitle(W.title);
  const top = notice();
  const business = field({ label: W.businessName, help: W.businessNameHelp, name: 'businessName', input: textInput({ autocomplete: 'organization', autocapitalize: 'words', spellcheck: 'true', dir: 'auto' }) });
  const owner = field({ label: W.ownerName, help: W.ownerNameHelp, name: 'ownerName', input: textInput({ autocomplete: 'name', autocapitalize: 'words', spellcheck: 'true', dir: 'auto' }) });
  const email = field({ label: W.email, help: W.emailHelp, name: 'email', input: textInput({ type: 'email', autocomplete: 'email', inputmode: 'email', maxlength: '254' }) });
  const password = passwordField({ label: W.password, name: 'password', autocomplete: 'new-password', help: PASSWORD_HINT });

  const place = placeFields(null);
  const { country, currency, zone } = place;

  const terms = h('input', { type: 'checkbox', class: 'check', id: 'f-terms', name: 'acceptTerms' });
  const termsErr = h('p', { class: 'field-error', hidden: true, role: 'alert', id: 'f-terms-error' });
  terms.setAttribute('aria-describedby', 'f-terms-error');
  // The real checkbox fills a 44 px square (the tap target); the 24 px box drawn under it shows its state.
  const termsRow = h('div', { class: 'field field-check' },
    h('label', { for: 'f-terms', class: 'check-label' }, h('span', { class: 'check-wrap' }, terms, tickBox()), h('span', { class: 'check-text' }, W.terms)),
    termsErr);

  // The live line under the password box.
  password.input.addEventListener('input', () => {
    const p = passwordProblems(password.input.value, { names: [business.input.value, owner.input.value] });
    password.help.textContent = password.input.value && p.length && p[0] !== 'too_short' ? PASSWORD_PROBLEMS[p[0]] : PASSWORD_HINT;
  });

  const button = h('button', { type: 'submit', class: 'btn btn-main btn-wide' }, W.button);
  const form = h('form', { class: 'form', novalidate: true, dataset: { form: 'sign-up' } },
    top.el, business.el, owner.el, email.el, password.el, country.el, currency.el, zone.el, termsRow,
    h('div', { class: 'actions' }, button));
  const fields = { businessName: business, ownerName: owner, email, password, country, currency, timeZone: zone };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    top.hide();
    for (const f of Object.values(fields)) f.setError('');
    termsErr.hidden = true;
    terms.removeAttribute('aria-invalid');
    const body = {
      businessName: business.input.value.trim(), ownerName: owner.input.value.trim(), email: email.input.value.trim(),
      password: password.input.value, ...place.value(),
      acceptTerms: terms.checked,
    };
    let first = null;
    const bad = (f, msg) => { f.setError(msg); first ||= f.input; };
    for (const [f, v] of [[business, body.businessName], [owner, body.ownerName]]) {
      const why = nameProblem(v);
      if (why) bad(f, why);
    }
    if (!looksLikeEmail(body.email)) bad(email, WORDS.problems.email);
    const p = passwordProblems(body.password, { names: [body.businessName, body.ownerName] });
    if (p.length) bad(password, PASSWORD_PROBLEMS[p[0]]);
    if (!body.country) bad(country, W.countryMissing);
    if (!body.acceptTerms) { termsErr.textContent = W.termsMissing; termsErr.hidden = false; terms.setAttribute('aria-invalid', 'true'); first ||= terms; }
    if (first) { first.focus(); return; }
    await busy(button, W.working, async () => {
      try {
        const r = await api('POST', '/api/signup', body, { quiet: true });
        password.input.value = '';
        setCsrf(r.csrfToken);
        save({ sentTo: r.sentTo, csrf: r.csrfToken });
        root.replaceChildren();
        codeStep(root, app, { sentTo: r.sentTo, justSent: true });
      } catch (err) {
        const f = err.fields || {};
        let any = false;
        for (const [k, msg] of Object.entries(f)) {
          if (k === 'acceptTerms') { termsErr.textContent = W.termsMissing; termsErr.hidden = false; any = true; continue; }
          if (fields[k]) { fields[k].setError(k === 'password' ? reasonWords(msg, PASSWORD_PROBLEMS.too_short) : reasonWords(msg, WORDS.problems.required, k)); any = true; }
        }
        if (!any || err.status !== 400) top.show(err.status === 429 ? WORDS.problems.tooMany : err.message);
      }
    });
  });

  frame(root, [
    h('p', { class: 'step' }, W.step(1)),
    h('h1', {}, W.heading),
    form,
    h('p', { class: 'form-link' }, `${W.haveAccount} `, h('a', { href: '/sign-in' }, W.signIn)),
  ], 'sign-up');
}

// ---- Step 1b: the emailed code ---------------------------------------------------------------------------------------
function codeStep(root, app, { sentTo, justSent = false }) {
  setTitle(C.title);
  clearTimers();
  const top = notice();
  const code = codeField({ label: C.label });
  const button = h('button', { type: 'submit', class: 'btn btn-main btn-wide' }, C.button);
  const resend = h('button', { type: 'button', class: 'btn btn-plain btn-wide', disabled: true, dataset: { action: 'resend' } }, C.resend);
  const wait = h('p', { class: 'field-help', role: 'status', 'aria-live': 'polite' });
  const startAgain = h('button', { type: 'button', class: 'btn-link', dataset: { action: 'start-again' } }, C.startAgain);

  function countdown() {
    let left = RESEND_AFTER;
    resend.disabled = true;
    wait.textContent = C.resendWait(left);
    const t = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(t);
        resend.disabled = false;
        wait.textContent = '';
      } else wait.textContent = C.resendWait(left);
    }, 1000);
    timers.push(t);
  }
  countdown();

  resend.addEventListener('click', async () => {
    top.hide();
    await busy(resend, C.working, async () => {
      try {
        await api('POST', '/api/signup/resend-code', {}, { quiet: true });
        top.show(C.resent, 'ok');
        code.input.value = '';
        code.setError('');
      } catch (err) {
        if (err.status === 401) return expired();
        top.show(err.status === 429 ? WORDS.problems.tooMany : err.message);
      }
    });
    countdown();
  });

  async function restart() {
    clearTimers();
    try { await api('POST', '/api/auth/sign-out', {}, { quiet: true }); } catch { /* a decoy or an ended session: nothing to end */ }
    forget();
    setCsrf(null);
    app.session = null;
    root.replaceChildren();
    stepOne(root, app);
  }
  startAgain.addEventListener('click', restart);

  function expired() {
    forget();
    form.replaceChildren(h('p', { class: 'notice notice-bad', role: 'alert' }, C.expired),
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn btn-main btn-wide', onClick: restart }, WORDS.signup.button)));
  }

  const form = h('form', { class: 'form', novalidate: true, dataset: { form: 'code' } },
    top.el, code.el, h('div', { class: 'actions' }, button));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    top.hide();
    code.setError('');
    const value = code.input.value.replace(/\D/g, '');
    if (!/^\d{6}$/.test(value)) { code.setError(C.sixDigits); code.input.focus(); return; }
    await busy(button, C.working, async () => {
      try {
        await api('POST', '/api/signup/verify-email', { code: value }, { quiet: true });
        clearTimers();
        forget();
        saveStep({ step: 'logo' });
        await app.signedIn('/sign-up');
      } catch (err) {
        code.input.value = '';
        if (err.status === 401) return expired();
        if (err.status === 429) code.setError(WORDS.problems.tooMany);
        else code.setError(err.status === 400 ? err.message : err.message || C.wrong);
        code.input.focus();
      }
    });
  });

  frame(root, [
    h('p', { class: 'step' }, W.step(1)),
    h('h1', {}, C.heading),
    h('p', { dataset: { sentTo: 'yes' } }, C.sentTo(sentTo)),
    form,
    h('div', { class: 'resend' }, resend, wait),
    h('p', { class: 'form-link' }, startAgain),
  ], 'code');
  if (justSent) code.input.focus();
}

export function render(root, params, app) {
  if (app.session && !app.session.restriction) return renderBrandSteps(root, app);
  setVar('--accent', '#334155');
  setVar('--on-accent', '#ffffff');
  const s = saved();
  if (app.session?.restriction === 'verify_email') {
    // The session reply names no one before the code; the address comes from this tab (sign-up or sign-in).
    return codeStep(root, app, { sentTo: s?.sentTo || sentToNoted() || C.yourEmail });
  }
  if (!app.session && s) {
    setCsrf(s.csrf);
    return codeStep(root, app, { sentTo: s.sentTo });
  }
  return stepOne(root, app);
}

export function dispose() { clearTimers(); }
