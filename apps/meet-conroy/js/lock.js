// Meet Conroy · the lock screen, the PIN pad and the password box (CHANGES 0.9 + 0.11; docs/CHANGES-2026-12-13.md
// "Password for CRM accounts"). One lock for four cases, chosen for the ACCOUNT IN USE (lockKind()):
//   · a password (a CRM account) → "Welcome back.", the company, the email, the password box with Show / Hide, "Unlock",
//                               "Forgot password?" (and "Unlock with Face ID" when that is on too)
//   · the app PIN only        → "Welcome back.", the business name, "Enter your PIN", six dots, the number pad, "Forgot PIN?"
//   · Face ID / fingerprint only (0.9, unchanged) → one gold "Unlock with Face ID" and "Use another way"
//   · PIN + Face ID           → the PIN pad, with the Face ID / fingerprint key bottom-left: the quick way past the same lock
// Which account uses which lock (the PIN belongs to the device, a password to one CRM account; the stronger lock wins
// for an account with both a CRM-only and a normal business) is written at the top of js/password.js. Switching to
// another account asks for that account's lock unless it was opened in this app session (watchLock()).
// The app behind it is inert and hidden; Esc and the back gesture never get past it; focus stays inside; a physical
// keyboard types digits and Backspace on the pad, and the password box takes any key (Enter unlocks). The PIN lives in
// js/pin.js, the password in js/password.js, the passkey in js/unlock.js.
//
//   import { showLock, watchLock, lockKind, pinPad, pinChooser, passwordBox, openForgot, openPinOn, openPinOff, openPinChange,
//            openPasswordCreate, openPasswordChange } from './lock.js';
//   showLock({ launch })     → Promise that resolves when the person is in (at once when no lock is needed). Idempotent:
//                              app.js calls it at boot, after the background and when another account comes into use.
//   watchLock(onLock)        → stop()   onLock() when the app should lock again: back from the background after "Lock
//                              after" (the PIN's and the password's), or another account in use that still needs its lock
//   lockKind()               → 'password' | 'pin' | 'face' | null   the lock the account in use has
//   pinPad({ label, bio, size }) → a number pad: { el, value, state, onFull, clear(), setLabel(textOrFn), say(text, tone),
//                              reject(msg), busy(on), wait(until, { onEnd }), block(msg), success(), handleKey(e), refresh(), destroy() }
//   pinChooser(pad, { first, again, onStep, onDone }) → { step, back(), relabel() }   "Create your app PIN" → "Type it again"
//   afterWrong(pad, r)       → paints a wrong pin.verify() answer: "{n} tries left", a wait with its countdown, or blocked
//   passwordBox({ mode: 'new'|'current', email, names, label }) → the password box (Show / Hide, Caps Lock, the live
//                              checklist for 'new', a hidden username field with the email for password managers)
//   openForgot({ top, kind }) → Promise<boolean>  "Forgot PIN?" (kind 'pin') or "Forgot password?" (kind 'password'):
//                              email a code → "Check your email" → a new PIN / a new password
//   openPinOn() · openPinOff() · openPinChange() → Promise<boolean>   the Account › Security › App PIN sheets
//   openPasswordCreate() · openPasswordChange() → Promise<boolean>    the Account › Security › Password sheets (CRM accounts)
//   confirmLock({ accountId }) → Promise<boolean>   the account's own lock again before Face ID / fingerprint is switched on
//                              for it (its password; the PIN when another account here uses a password; else true)
// Several accounts: the PIN and password locks offer "Use another account" when this device has more than one; picking
// one switches to it and asks for ITS lock (never a way past a lock). Face ID / fingerprint is offered on an account's
// lock only when that account switched it on itself (js/unlock.js).
//   pinEmailField(id)        → HTML for "Your email, for PIN resets" (Welcome and Account use it when there is no email)
// Prototype honesty: no email is sent (a "Preview inbox" card shows the email as it would look), and the PIN, the
// password and the passkey are checked on this device only. The real app checks them on the server (CHANGES 0.11).
import * as pin from './pin.js';
import * as password from './password.js';
import * as unlock from './unlock.js';
import * as accounts from './accounts.js';
import { trapFocus, focusables, esc, openSheet, haptic, toast, reduceMotion } from './ui.js';
import { icon } from './icons.js';
import { t, getLang, ready as langReady } from './i18n.js';
import { active as activeBusiness } from './business.js';
import { createThinking, withThinking, WORDS as TB } from './thinking.js';
import { poweredEl } from './powered.js';

const R = document.documentElement;
const LEN = 6;

/* ------------------------------------------------------------------ small helpers */
/** A sentence with the (masked) email kept as written and left-to-right inside any language. */
function withEmail(text, email) {
  if (!email || !text.includes(email)) return esc(text);
  const i = text.indexOf(email);
  return `${esc(text.slice(0, i))}<span class="pin-email" translate="no" dir="ltr">${esc(email)}</span>${esc(text.slice(i + email.length))}`;
}
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** Face ID / fingerprint for this account's lock: only when this account switched it on itself (js/unlock.js). */
const bioInfo = (accountId = password.currentId()) => {
  if (!unlock.isEnabled(accountId)) return null;
  const label = unlock.enabledLabel();
  return {
    label: () => (label === 'screen lock' ? t('Unlock with your screen lock') : t('Unlock with {label}', { label: unlock.labelText(label) })),
    icon: label === 'Face ID' ? 'face-id' : 'fingerprint',
  };
};

/* ================================================================== the number pad */
let padSeq = 0;
/**
 * pinPad({ label: string | () => string | null, bio: { label: () => string, icon } | null, size: '' | 'sm' })
 * Six dots, a live message, and twelve round keys: 1–9, then [Face ID / fingerprint or blank] · 0 · Delete.
 * Set pad.onFull = value => … : it runs when the 6th digit is typed (no OK button).
 */
export function pinPad({ label = null, bio = null, size = '' } = {}) {
  const id = `pin-${++padSeq}`;
  const el = document.createElement('div');
  el.className = `pin${size ? ` pin--${size}` : ''}`;
  const key = d => `<button type="button" class="pin__key" data-press data-k="${d}">${d}</button>`;
  el.innerHTML = `
    ${label != null ? `<p class="pin__label" id="${id}-l"></p>` : ''}
    <div class="pin__show">
      <div class="pin__dots" dir="ltr" role="img">${'<span class="pin__dot"></span>'.repeat(LEN)}</div>
      <p class="pin__clock" dir="ltr" aria-hidden="true" hidden></p>
    </div>
    <p class="pin__msg" role="status" aria-live="polite"></p>
    <p class="sr-only" aria-live="polite" data-count></p>
    <div class="pin__keys" dir="ltr"${label != null ? ` role="group" aria-labelledby="${id}-l"` : ''}>
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key).join('')}
      ${bio ? `<button type="button" class="pin__key pin__key--icon" data-press data-bio>${icon(bio.icon)}</button>` : '<span class="pin__key pin__key--blank" aria-hidden="true"></span>'}
      ${key(0)}
      <button type="button" class="pin__key pin__key--icon" data-press data-del>${icon('backspace')}</button>
    </div>`;
  const $ = s => el.querySelector(s);
  const labelEl = $('.pin__label'), dots = $('.pin__dots'), clock = $('.pin__clock'), msg = $('.pin__msg'), count = $('[data-count]');
  const keys = [...el.querySelectorAll('.pin__key[data-k], .pin__key[data-del]')];
  const bioBtn = $('[data-bio]'), delBtn = $('[data-del]');
  let value = '', state = 'idle', labelText = label, timer = 0, wrongT = 0, busyT = 0;

  const countText = () => t('{n} of 6 digits entered', { n: value.length });
  function paint({ speak = false } = {}) {
    [...dots.children].forEach((d, i) => d.classList.toggle('is-on', i < value.length));
    dots.setAttribute('aria-label', countText());
    if (speak) count.textContent = countText();
  }
  function setKeys(on) { keys.forEach(k => k.setAttribute('aria-disabled', on ? 'false' : 'true')); }
  function say(text = '', tone = '') { msg.textContent = text; if (tone) msg.dataset.tone = tone; else delete msg.dataset.tone; }
  function stopWrong() { clearTimeout(wrongT); dots.classList.remove('is-wrong'); }
  function press(d) {
    if (state !== 'idle' || value.length >= LEN) return;
    stopWrong();
    if (msg.dataset.tone === 'bad') say('');
    value += d; paint({ speak: true }); haptic(8);
    if (value.length === LEN) api.onFull?.(value);
  }
  function del() {
    if (state !== 'idle' || !value) return;
    stopWrong();
    value = value.slice(0, -1); paint({ speak: true }); haptic(6);
  }
  el.addEventListener('click', e => {
    const k = e.target.closest('.pin__key');
    if (!k || k.getAttribute('aria-disabled') === 'true') return;
    if (k.dataset.k != null) press(k.dataset.k);
    else if (k.hasAttribute('data-del')) del();
    else if (k.hasAttribute('data-bio')) api.onBio?.();
  });
  const flash = b => { if (!b) return; b.classList.add('is-pressed'); setTimeout(() => b.classList.remove('is-pressed'), 140); };

  const api = {
    el,
    onFull: null, onBio: null,
    get value() { return value; },
    get state() { return state; },
    clear() { value = ''; stopWrong(); paint(); },
    setLabel(next) { labelText = next; if (labelEl) labelEl.textContent = typeof next === 'function' ? next() : (next || ''); },
    say,
    /** A wrong PIN: the dots shake red (only the message under reduced motion), a short double vibration, the dots clear. */
    reject(text = '') {
      value = ''; count.textContent = '';
      clearTimeout(wrongT); dots.classList.remove('is-wrong'); void dots.offsetWidth;
      dots.classList.add('is-wrong');
      [...dots.children].forEach(d => d.classList.remove('is-on'));
      dots.setAttribute('aria-label', countText());
      haptic([40, 70, 40]);
      say(text, text ? 'bad' : '');
      wrongT = setTimeout(stopWrong, reduceMotion() ? 0 : 480);
    },
    /**
     * While the PIN is checked (PBKDF2 takes a moment): the lock's (or the sheet's) own mark lights up at once (delay 0,
     * the Thinking Brain's CSS light, A17 / A22), the dots stay filled and still, and the word "Checking…" shows after
     * 120 ms, so a fast phone shows no flash. Presses still show; input waits.
     */
    busy(on) {
      if (state === 'wait' || state === 'block') return;
      state = on ? 'busy' : 'idle';
      el.classList.toggle('is-busy', !!on);
      // A17 / A22: the lock's (or the sheet's) own mark lights up at once; the dots stay still and filled
      if (api.mark) api.mark.state = on ? 'thinking' : 'idle';
      clearTimeout(busyT);
      if (on) busyT = setTimeout(() => { if (state === 'busy') say(t('Checking…')); }, 120);
      else if (msg.textContent === t('Checking…')) say('');
    },
    /** Too many tries: the pad waits until `until`, with a live countdown where the dots were. */
    wait(until, { onEnd } = {}) {
      clearInterval(timer); clearTimeout(busyT);
      // counted on the steady clock: moving the phone's date forward while the lock shows does not end the wait
      const end = performance.now() + Math.max(0, until - Date.now());
      const left = () => Math.max(0, end - performance.now());
      if (!left()) return;
      state = 'wait'; value = ''; paint();
      el.classList.remove('is-busy'); el.classList.add('is-waiting'); setKeys(false);
      const secs = Math.ceil(left() / 1000);
      say(secs <= 60 ? t('Too many tries. Try again in {n} seconds.', { n: secs }) : t('Too many tries. Try again in {n} minutes.', { n: Math.ceil(secs / 60) }), 'wait');
      clock.hidden = false;
      const tick = () => {
        const ms = left();
        if (ms > 0) { clock.textContent = mmss(Math.ceil(ms / 1000)); return; }
        clearInterval(timer); timer = 0;
        state = 'idle'; el.classList.remove('is-waiting'); clock.hidden = true; setKeys(true);
        say(t('You can try again now.'));
        onEnd?.();
      };
      tick(); timer = setInterval(tick, 250);
    },
    /** After 20 wrong PINs: the pad stays locked; only "Forgot PIN?" opens the app. */
    block(text) {
      clearInterval(timer); clearTimeout(busyT); state = 'block'; value = ''; paint();
      el.classList.remove('is-busy', 'is-waiting'); el.classList.add('is-blocked'); clock.hidden = true; setKeys(false);
      if (bioBtn) bioBtn.style.visibility = 'hidden';                    // keeps its place: 0 stays in the middle
      say(text, 'bad');
    },
    success() { state = 'done'; clearInterval(timer); clearTimeout(busyT); el.classList.remove('is-busy'); el.classList.add('is-ok'); value = '1'.repeat(LEN); paint(); },
    /** Physical keyboard: digits (top row or number pad) and Backspace. Returns true when the key was used. */
    handleKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); flash(el.querySelector(`[data-k="${e.key}"]`)); press(e.key); return true; }
      if (e.key === 'Backspace') { e.preventDefault(); flash(delBtn); del(); return true; }
      return false;
    },
    /** Repaint the words (after the dictionary loads or the language changes). */
    refresh() {
      api.setLabel(labelText);
      delBtn.setAttribute('aria-label', t('Delete last digit'));
      if (bioBtn && bio) bioBtn.setAttribute('aria-label', bio.label());
      paint();
    },
    focus() { (keys[0] || el).focus({ preventScroll: true }); },
    destroy() { clearInterval(timer); clearTimeout(wrongT); clearTimeout(busyT); },
  };
  api.refresh();
  return api;
}

/** Paint a wrong pin.verify() answer on the pad. Returns 'wrong' | 'wait' | 'blocked'. */
export function afterWrong(pad, r, { onEnd } = {}) {
  if (r.code === 'storage') { pad.reject(t(r.message || pin.FULL_MESSAGE)); return 'storage'; }
  if (r.blocked) { pad.reject(''); pad.block(t('Too many tries. Tap “Forgot PIN?” to change your PIN by email.')); return 'blocked'; }
  if (r.waitUntil > Date.now()) { pad.reject(''); pad.wait(r.waitUntil, { onEnd }); return 'wait'; }
  pad.reject(r.left === 1 ? t("That PIN doesn't match. 1 try left.") : t("That PIN doesn't match. {n} tries left.", { n: r.left }));
  return 'wrong';
}
/** Start a pad in the state the stored tries leave it in (a wait that survived a reload, or blocked). */
function resumeTries(pad, { onEnd } = {}) {
  const s = pin.state();
  if (s.blocked) pad.block(t('Too many tries. Tap “Forgot PIN?” to change your PIN by email.'));
  else if (s.waitUntil) pad.wait(s.waitUntil, { onEnd });
}

/**
 * Choose a PIN on a pad: first → "Type it again" (they must match). Too-easy PINs (111111, 123456, 654321) are refused
 * with the reason. onStep(step, text) lets the caller show the step's words; onDone(pin) gets the matching PIN.
 */
export function pinChooser(pad, { first = () => t('Create your app PIN'), again = () => t('Type it again'), onStep = () => {}, onDone } = {}) {
  let step = 'first', firstPin = '';
  const words = () => (step === 'first' ? first() : again());
  const go = s => { step = s; pad.clear(); pad.setLabel(words); onStep(step, words()); };
  pad.onFull = v => {
    if (step === 'first') {
      const w = pin.weak(v);
      if (w) { pad.reject(t(pin.weakMessage(w))); return; }
      firstPin = v; go('again'); pad.say('');
      return;
    }
    if (v !== firstPin) { firstPin = ''; go('first'); pad.reject(t("Those PINs don't match. Let's start again.")); return; }
    onDone?.(v);
  };
  go('first');
  return {
    get step() { return step; },
    /** Back from "Type it again" to the first step. Returns false when already on the first step. */
    back() { if (step !== 'again') return false; firstPin = ''; go('first'); pad.say(''); return true; },
    relabel() { pad.refresh(); onStep(step, words()); },
  };
}

/** "Your email, for PIN resets" (shown when this prototype has no email for the person: their own new business). */
export function pinEmailField(id = 'pin-email') {
  return `<div class="field pin-email-field">
      <label class="label" for="${id}">Your email, for PIN resets</label>
      <input class="input" id="${id}" type="email" inputmode="email" autocomplete="email" spellcheck="false" placeholder="you@example.com" dir="ltr">
      <p class="small muted">If you forget your PIN, the code to change it goes here. The real app uses your sign-in email and doesn't ask.</p>
    </div>`;
}

/* ================================================================== the password box (CRM accounts) */
let pwSeq = 0;
const PW_RULES = [
  { k: 'len', text: () => t('At least 15 characters') },
  { k: 'name', text: () => t('Not your name or your company’s name') },
  { k: 'common', text: () => t('Not a common password') },
];
/**
 * passwordBox({ mode: 'new' | 'current', email, names: () => [...], label: string | () => string })
 * One password box, typed on a keyboard (docs/CHANGES-2026-12-13.md): Show / Hide, "Caps Lock is on.", and for a new
 * password the live checklist (15+ characters · not your name or your company's name · not a common password) that
 * turns green as each rule passes. No "type it again" box: Show lets the person check what they typed. Pasting is
 * allowed (password managers). With an email, a hidden username field carries it, so the browser's password manager
 * saves the password under that email and fills it on the lock. The caller wraps it in a <form> with a submit
 * button, so Enter submits.
 * → { el, input, value, check(), focus(), say(text, tone), clear(), shake(), busy(on), wait(until, { onEnd }),
 *     block(text), tried(), hide(), refresh(), destroy(), controls: [] (buttons a wait or a block also holds) }
 */
export function passwordBox({ mode = 'new', email = '', names = () => [], label = null } = {}) {
  const id = `pw-${++pwSeq}`;
  const isNew = mode === 'new';
  const labelFn = typeof label === 'function' ? label : () => label || (isNew ? t('Create a password') : t('Password'));
  const el = document.createElement('div');
  el.className = `pw pw--${isNew ? 'new' : 'current'}`;
  // The email is the sign-in name: a read-only field the person sees as a line of text ("Email dana@…"), rendered, so
  // every password manager (Chrome, Safari Keychain, 1Password, Bitwarden) pairs the password with it. passwordrules
  // lets Safari suggest a password that fits; no maxlength, so a pasted password is never cut short without a word.
  el.innerHTML = `
    ${email ? `<p class="pw__who"><label class="pw__who-k" for="${id}-user">Email</label><input class="pw__who-v" id="${id}-user" type="email" name="username"
      autocomplete="username" value="${esc(email)}" size="${Math.max(8, [...email].length)}" readonly tabindex="-1" spellcheck="false" translate="no" dir="ltr"></p>` : ''}
    <label class="label pw__label" for="${id}"></label>
    <div class="pw__field">
      <input class="input pw__input" id="${id}" name="${isNew ? 'new-password' : 'password'}" type="password"
        autocomplete="${isNew ? 'new-password' : 'current-password'}" spellcheck="false" autocapitalize="off" autocorrect="off"
        ${isNew ? `passwordrules="minlength: ${password.MIN}; maxlength: ${password.MAX};" ` : ''}dir="ltr" translate="no" aria-describedby="${id}-caps${isNew ? ` ${id}-rules` : ''} ${id}-msg">
      <button class="btn btn--quiet pw__eye" type="button" aria-controls="${id}" data-eye></button>
    </div>
    <p class="pw__caps" id="${id}-caps" aria-live="polite"></p>
    ${isNew ? `<ul class="pw__rules" role="list" id="${id}-rules">${PW_RULES.map(r => `
      <li class="pw__rule" data-rule="${r.k}" data-state="todo"><span class="pw__tick" aria-hidden="true">${icon('check', { size: 16, stroke: 3 })}${icon('close', { size: 16, stroke: 3 })}</span><span class="pw__rule-t" aria-hidden="true"></span>${r.k === 'len' ? '<span class="pw__count tnum" aria-hidden="true"><bdi dir="ltr"></bdi></span>' : ''}<span class="sr-only" data-sr></span></li>`).join('')}
    </ul>` : ''}
    <p class="pin__msg pw__msg" id="${id}-msg" role="status" aria-live="polite"></p>
    <p class="sr-only" aria-live="polite" aria-atomic="true" data-live></p>
    <p class="pw__clock tnum" dir="ltr" aria-hidden="true" hidden></p>`;
  const $ = q => el.querySelector(q);
  const input = $('.pw__input'), eye = $('[data-eye]'), caps = $('.pw__caps'), msg = $('.pw__msg'), field = $('.pw__field'), clock = $('.pw__clock');
  const live = $('[data-live]');
  let shown = false, tried = false, state = 'idle', timer = 0, busyT = 0, wrongT = 0, capsOn = false, sayT = 0, selectNext = false;
  // the checklist as a screen reader last heard it: a change is read out once typing pauses (never each key, never n/15)
  let heard = { len: 'todo', name: 'todo', common: 'todo' }, now = { ...heard };
  const ruleText = k => PW_RULES.find(x => x.k === k).text();
  const ruleSaid = (k, st) => (st === 'ok' ? t('{rule}: done.', { rule: ruleText(k) }) : st === 'bad' ? t('{rule}: not met. Change this.', { rule: ruleText(k) })
    : t('{rule}: not yet.', { rule: ruleText(k) }));
  const speak = text => { live.textContent = ''; if (text) requestAnimationFrame(() => { live.textContent = text; }); };
  function sayChanges() {
    clearTimeout(sayT); sayT = 0;
    const keys = Object.keys(now), changed = keys.filter(k => now[k] !== heard[k] && now[k] !== 'todo');
    const all = keys.every(k => now[k] === 'ok'), wasAll = keys.every(k => heard[k] === 'ok');
    heard = { ...now };
    if (all && !wasAll) speak(t('All three rules are met.'));
    else if (changed.length) speak(changed.map(k => ruleSaid(k, now[k])).join(' '));
  }
  const hush = () => { clearTimeout(sayT); sayT = 0; heard = { ...now }; live.textContent = ''; };

  function paintEye() {
    eye.innerHTML = `${icon(shown ? 'eye-off' : 'eye', { size: 20 })}<span>${esc(shown ? t('Hide') : t('Show'))}</span>`;
    eye.setAttribute('aria-label', shown ? t('Hide password') : t('Show password'));
  }
  function paintCaps() {
    caps.innerHTML = capsOn ? `${icon('alert', { size: 16 })}<span>${esc(t('Caps Lock is on.'))}</span>` : '';
    caps.classList.toggle('is-on', capsOn);
  }
  /** Paint the checklist. typing: true from a key (a change is read out once typing pauses); else what is painted counts
   *  as heard (a refused try already says why in the message under the box). */
  function paintRules({ typing = false } = {}) {
    if (!isNew) return;
    const r = password.rules(input.value, { names: names() });
    const has = input.value.length > 0;
    const st = {
      len: r.len === 'ok' ? 'ok' : r.len === 'long' || tried ? 'bad' : 'todo',
      // red as soon as a name is inside; green only once the length is met (a first letter is no reason for praise)
      name: !has ? 'todo' : !r.name ? 'bad' : r.len === 'ok' ? 'ok' : 'todo',
      common: r.len !== 'ok' ? 'todo' : r.common ? 'ok' : 'bad',          // judged once it is long enough
    };
    el.querySelectorAll('.pw__rule').forEach(li => {
      const k = li.dataset.rule;
      li.dataset.state = st[k];
      li.querySelector('.pw__rule-t').textContent = ruleText(k);
      li.querySelector('[data-sr]').textContent = ruleSaid(k, st[k]);
    });
    const count = $('.pw__count bdi');
    if (count) count.textContent = `${Math.min(r.length, 999)}/${password.MIN}`;
    el.classList.toggle('is-ready', r.ok);
    now = st;
    if (typing) { clearTimeout(sayT); sayT = setTimeout(sayChanges, 800); } else if (!sayT) heard = { ...st };
  }
  function say(text = '', tone = '') {
    msg.textContent = text;
    if (tone) msg.dataset.tone = tone; else delete msg.dataset.tone;
    if (tone === 'bad') input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  const setCaps = e => {
    if (typeof e.getModifierState !== 'function') return;
    const on = !!e.getModifierState('CapsLock');
    if (on !== capsOn) { capsOn = on; paintCaps(); }
  };
  input.addEventListener('keydown', setCaps);
  input.addEventListener('keyup', setCaps);
  // Enter sends the form, also where the form has no button of its own (Welcome's "Open my CRM" sits in the foot)
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const f = input.form;
    if (f && !f.querySelector('button[type="submit"], input[type="submit"]')) { e.preventDefault(); f.requestSubmit(); }
  });
  input.addEventListener('pointerdown', setCaps);
  input.addEventListener('blur', () => { if (capsOn) { capsOn = false; paintCaps(); } });
  input.addEventListener('input', () => {
    field.classList.remove('is-wrong');
    selectNext = false;
    input.removeAttribute('aria-invalid');
    if (msg.dataset.tone === 'bad' && state === 'idle') say('');
    paintRules({ typing: true });
  });
  eye.addEventListener('click', () => {
    shown = !shown;
    input.type = shown ? 'text' : 'password';
    paintEye();
    // the button's own name changes too, but many screen readers don't read a name change on the focused button
    clearTimeout(sayT); sayT = 0; heard = { ...now };
    speak(shown ? t('Your password is showing.') : t('Your password is hidden.'));
  });
  const holds = on => {
    input.readOnly = on;
    eye.disabled = false;
    api.controls.forEach(b => { if (b) b.setAttribute('aria-disabled', on ? 'true' : 'false'); });
    el.classList.toggle('is-held', on);
  };

  const api = {
    el, input,
    controls: [],
    get value() { return input.value; },
    get state() { return state; },
    /** The rules as they stand (names: the company's and the person's). Sending the form: nothing more is read out. */
    check() { hush(); return password.rules(input.value, { names: names() }); },
    /** Focus the box (after a wrong password, its text is selected: typing replaces it, Show shows the typo). */
    focus() { input.focus({ preventScroll: true }); if (selectNext) { input.select(); selectNext = false; } },
    say,
    clear() { input.value = ''; input.removeAttribute('aria-invalid'); paintRules(); },
    /** After a submit that failed a rule: the rules not yet met turn red, and stay honest as the person types. */
    tried() { tried = true; paintRules(); },
    /** A wrong password: the box shakes (only the message under reduced motion); the text stays, selected, so a long
     *  password with one typo is not typed again from scratch (Show lets the person find it; typing replaces it). */
    shake() {
      paintRules();
      clearTimeout(wrongT); field.classList.remove('is-wrong'); void field.offsetWidth; field.classList.add('is-wrong');
      haptic([40, 70, 40]);
      wrongT = setTimeout(() => field.classList.remove('is-wrong'), reduceMotion() ? 0 : 480);
      selectNext = true; input.select();
    },
    /** While the password is checked (600,000 rounds take a moment): "Checking…" joins when it takes longer than a blink. */
    busy(on) {
      if (state === 'wait' || state === 'block') return;
      state = on ? 'busy' : 'idle';
      input.readOnly = !!on;
      el.classList.toggle('is-busy', !!on);
      if (api.mark) api.mark.state = on ? 'thinking' : 'idle';             // A18 / A22: the mark lights up while checking
      api.controls.forEach(b => { if (!b) return; if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); b.classList.toggle('is-busy', !!on); });
      clearTimeout(busyT);
      if (on) busyT = setTimeout(() => { if (state === 'busy') say(t('Checking…')); }, 120);
      else if (msg.textContent === t('Checking…')) say('');
    },
    /** Too many tries: the box waits until `until` (the steady clock), with a countdown under it. */
    wait(until, { onEnd } = {}) {
      clearInterval(timer); clearTimeout(busyT);
      const end = performance.now() + Math.max(0, until - Date.now());
      const left = () => Math.max(0, end - performance.now());
      if (!left()) return;
      state = 'wait'; input.value = ''; paintRules(); holds(true); el.classList.remove('is-busy'); el.classList.add('is-waiting');
      const secs = Math.ceil(left() / 1000);
      say(secs <= 60 ? t('Too many tries. Try again in {n} seconds.', { n: secs }) : t('Too many tries. Try again in {n} minutes.', { n: Math.ceil(secs / 60) }), 'wait');
      clock.hidden = false;
      const tick = () => {
        const ms = left();
        if (ms > 0) { clock.textContent = mmss(Math.ceil(ms / 1000)); return; }
        clearInterval(timer); timer = 0;
        state = 'idle'; el.classList.remove('is-waiting'); clock.hidden = true; holds(false);
        say(t('You can try again now.'));
        onEnd?.();
      };
      tick(); timer = setInterval(tick, 250);
    },
    /** After 20 wrong passwords: only "Forgot password?" opens the account. */
    block(text) {
      clearInterval(timer); clearTimeout(busyT); state = 'block'; input.value = ''; paintRules();
      holds(true); el.classList.remove('is-busy', 'is-waiting'); el.classList.add('is-blocked'); clock.hidden = true;
      say(text, 'bad');
    },
    /** Back to dots before the form is sent, so the browser saves it as a password. */
    hide() { if (shown) { shown = false; input.type = 'password'; paintEye(); } },
    refresh() { $('.pw__label').textContent = labelFn(); paintEye(); paintCaps(); paintRules(); },
    destroy() { clearInterval(timer); clearTimeout(busyT); clearTimeout(wrongT); clearTimeout(sayT); },
  };
  api.refresh();
  return api;
}
/** Paint a wrong password.verify() answer on the box. Returns 'wrong' | 'wait' | 'blocked'. */
function pwWrong(box, r, { onEnd } = {}) {
  if (r.code === 'storage') { box.say(t(r.message || pin.FULL_MESSAGE), 'bad'); return 'storage'; }
  if (r.blocked) { box.block(t('Too many tries. Use “Forgot password?” to choose a new one by email.')); return 'blocked'; }
  if (r.waitUntil > Date.now()) { box.wait(r.waitUntil, { onEnd }); return 'wait'; }
  box.shake();
  box.say(r.left === 1 ? t("That password doesn't match. 1 try left.") : t("That password doesn't match. {n} tries left.", { n: r.left }), 'bad');
  return 'wrong';
}
/** Start a box in the state the stored tries leave it in (a wait that survived a reload, or blocked). */
function resumePwTries(box, accountId, { onEnd } = {}) {
  const s = password.state(accountId);
  if (s.blocked) box.block(t('Too many tries. Use “Forgot password?” to choose a new one by email.'));
  else if (s.waitUntil) box.wait(s.waitUntil, { onEnd });
}
/** A new password's words for the first rule it breaks (a password.rules() answer, or a refused prepare() / change()). */
const pwProblem = r => t(r.message || password.problemMessage(r.problem || r.reason));

/* ================================================================== the lock screen */
const NOT_HELD = new Set(['lock', 'launch', 'sheet-root']);          // body children the lock never holds (sheets are held one by one)
const QUIET_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT']);
const SHELL_BEHIND_SHEETS = ['app', 'tabbar', 'fab-mic'];          // what an open sheet keeps inert (as js/ui.js openSheet does)
let current = null;

/**
 * The lock the account in use has (js/password.js "Which lock an account uses"): its password when it has one, else
 * the app PIN, else Face ID / fingerprint only, else null.
 */
export function lockKind() {
  if (password.isSet()) return 'password';
  if (pin.isSet()) return 'pin';
  if (unlock.isEnabled()) return 'face';                       // switched on by this account itself (js/unlock.js)
  return null;
}
/** Should the lock show now (this app session has not opened the account in use with its lock, or "Lock after" ran out)? */
export function needsLockNow(kind = lockKind()) {
  if (kind === 'password') return password.needsLock();
  if (kind === 'pin') return pin.needsLock();
  if (kind === 'face') return !unlock.isUnlocked();
  return false;
}
/**
 * showLock({ launch }) → Promise that resolves when the person is in. Resolves at once when no lock is needed: no
 * password, PIN or Face ID / fingerprint (or this session already opened it). The launch plays first, over the lock.
 */
export function showLock({ launch = Promise.resolve() } = {}) {
  // a lock that is still fading out may already be stale ("Lock after: Immediately" and the app went away during the
  // fade, or another account came into use): once it is gone, lock again if that account still needs its lock
  if (current) return current.then(ok => (needsLockNow() ? showLock() : ok));
  const kind = lockKind();
  if (!needsLockNow(kind)) return Promise.resolve(true);
  current = (kind === 'password' ? passwordLock : kind === 'pin' ? pinLock : faceLock)({ launch }).finally(() => { current = null; });
  return current;
}
/**
 * watchLock(onLock) → stop(). Calls onLock(reason) when the app should lock again: back from the background after the
 * PIN's or the password's "Lock after" ('hidden' | 'back'), or another account came into use (Account › Accounts, the
 * business switcher, another tab) whose lock this app session has not opened ('account'). app.js: gate = showLock().
 */
export function watchLock(onLock) {
  const stops = [pin.watchBackground(onLock), password.watchBackground(onLock)];
  let last = password.currentId();
  const onAccounts = () => {
    const id = password.currentId();
    if (id === last) return;
    last = id;
    // after the handler that changed the account has finished (Welcome keeps a new account's password in the same task)
    queueMicrotask(() => { if (password.currentId() === id && needsLockNow()) onLock('account'); });
  };
  document.addEventListener('mc:accounts', onAccounts);
  return () => { stops.forEach(stop => stop()); document.removeEventListener('mc:accounts', onAccounts); };
}
export const isLocked = () => !!document.getElementById('lock');

/** The frame both kinds of lock share: the layer, the inert + hidden app, Esc blocked, focus kept inside. */
function mountLock({ cls, html, launch, initial, onKey: routeKey }) {
  document.getElementById('lock')?.remove();
  const el = document.createElement('div');
  el.className = `lock ${cls}`;
  el.id = 'lock';
  el.tabIndex = -1;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'lock-t');
  el.innerHTML = html;
  el.appendChild(poweredEl());                          // the "Powered by" line under every lock (js/powered.js)
  const before = document.activeElement;               // where focus goes back to once the person is in
  document.body.appendChild(el);
  R.classList.add('is-locked');
  const held = new Set();
  // Everything but the lock is inert until the person is in: the shell, the skip link, the toasts, the screen-reader
  // live region, any viewer or popover a view put on the page, and any sheet (sheets opened by the lock itself, the
  // "Forgot PIN?" sheet, stay usable). Whatever is added while the lock is up is held too, so a deep link that opens a
  // dialog behind the lock (#conroy?past=1, #library?item=…) can never take focus or speak.
  const hold = () => [...document.body.children]
    .filter(n => n instanceof HTMLElement && !NOT_HELD.has(n.id) && !QUIET_TAGS.has(n.tagName))
    .concat([...document.querySelectorAll('#sheet-root > .sheet-layer')])
    .filter(n => n !== el && !n.querySelector?.('.pin-sheet--top') && !n.inert)
    .forEach(n => { n.inert = true; held.add(n); });
  hold();
  const watcher = new MutationObserver(hold);
  watcher.observe(document.body, { childList: true });
  const sheetRoot = document.getElementById('sheet-root');
  if (sheetRoot) watcher.observe(sheetRoot, { childList: true });
  // and focus never rests outside it (the launch, while it plays, and the lock's own sheets excepted)
  const onFocusIn = e => {
    const n = e.target;
    if (!(n instanceof Element) || el.contains(n) || n.closest('.pin-sheet--top') || R.classList.contains('launch-on')) return;
    el.focus({ preventScroll: true });
  };
  document.addEventListener('focusin', onFocusIn, true);
  let release = () => {};
  const topSheet = () => document.querySelector('.sheet-layer:not(.is-closing) .pin-sheet--top');
  const onKey = e => {
    if (R.classList.contains('launch-on') || topSheet()) return;       // the launch, or "Forgot PIN?" on top, has the keys
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return; }   // Esc never gets past the lock
    if (e.key === 'Tab' && document.activeElement === el) {           // from the dialog itself, Tab goes to its first / last control
      const f = focusables(el); if (f.length) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
      return;
    }
    if (routeKey && !e.target?.closest?.('input,textarea,select,[contenteditable="true"]') && routeKey(e)) e.stopPropagation();
  };
  addEventListener('keydown', onKey, true);
  // the launch plays over the lock; when it is done, keep the app inert and move focus inside
  Promise.resolve(launch).then(() => { if (!el.isConnected) return; hold(); release = trapFocus(el, { initial: initial?.() || el }); });

  const stop = () => {
    removeEventListener('keydown', onKey, true);
    watcher.disconnect();
    document.removeEventListener('focusin', onFocusIn, true);
    release();
  };
  /** Gone without letting the person in: another account's lock takes its place in the same task (no frame between). */
  const dispose = () => { stop(); held.forEach(n => { n.inert = false; }); el.remove(); };
  const finish = () => new Promise(res => {
    stop();
    el.querySelector('conroy-mark')?.success?.();
    el.classList.add('is-out');
    // a sheet still open (it was open when the app locked) keeps the app behind it inert until it closes
    const sheetOpen = () => !!document.querySelector('#sheet-root > .sheet-layer:not(.is-closing)');
    const keep = [];
    held.forEach(n => { if (SHELL_BEHIND_SHEETS.includes(n.id) && sheetOpen()) keep.push(n); else n.inert = false; });
    if (keep.length && sheetRoot) {
      const later = new MutationObserver(() => {
        if (sheetOpen() || isLocked()) return;
        later.disconnect(); keep.forEach(n => { n.inert = false; });
      });
      later.observe(sheetRoot, { childList: true });
    }
    R.classList.remove('is-locked');
    setTimeout(() => {
      el.remove();
      // back where the person was: the control they had (a sheet's pad, a button), else the top open sheet, else the
      // screen's heading
      const usable = n => n && n !== document.body && n.isConnected && !n.closest('[inert]') && n.getClientRects().length > 0;
      const sheet = [...document.querySelectorAll('#sheet-root > .sheet-layer:not(.is-closing) .sheet')].pop();
      const to = usable(before) ? before : sheet || document.querySelector('#view h1') || document.getElementById('view');
      to?.focus({ preventScroll: true });
      res(true);
    }, reduceMotion() ? 0 : 420);
  });
  return { el, finish, dispose };
}
const bizName = () => { const b = activeBusiness(); return b.blank ? 'Meet Conroy' : b.name; };
/** "Welcome back." as one sentence (so every language words it whole), its last word in gold where words are spaced. */
function welcomeBack() {
  const s = t('Welcome back.');
  // Until a dictionary has the whole sentence, keep its two pieces from the Face ID lock ("Welcome" · "back.").
  if (getLang() !== 'en' && s === 'Welcome back.') return `<span>${esc(t('Welcome'))}</span> <span class="gold">${esc(t('back.'))}</span>`;
  const i = s.trimEnd().lastIndexOf(' ');
  return i > 0 ? `<span>${esc(s.slice(0, i))}</span> <span class="gold">${esc(s.slice(i + 1))}</span>` : `<span class="gold">${esc(s)}</span>`;
}
/* ------------------------------------------------------------------ "Use another account" (several accounts on one device) */
// A lock is never a dead end for the person who uses ANOTHER account on this device (the PIN account's person in front
// of a CRM account's password, or the other way round): "Use another account" lists the other accounts, and picking one
// switches to it and asks for THAT account's own lock (its password, the device PIN, Face ID / fingerprint if it switched
// that on itself), unless this app session has opened it already. Nothing opens without its own lock.
const others = id => { try { return accounts.list().filter(a => a.id !== id); } catch (e) { return []; } };
const otherButton = id => (others(id).length ? '<button class="btn btn--quiet lock__switch" type="button" data-other-account>Use another account</button>' : '');
/** The sheet over the lock: the other accounts (name and masked email). → Promise<account id | null> (after it closed) */
function pickAccount(id) {
  const list = others(id);
  const body = document.createElement('div');
  body.className = 'pin-flow lock-accts';
  body.innerHTML = `<p class="pin-step__lead">${esc(t('Pick the account to open. It asks for its own password or PIN.'))}</p>
    <ul class="acc-list" role="list">${list.map(a => {
      const m = a.email ? pin.masked(a.email) : '';
      return `<li><button class="list-row" type="button" data-pick="${esc(a.id)}"><span class="icon-tile">${icon(password.uses(a.id) ? 'lock' : 'user')}</span>
        <span class="list-row__body"><span class="list-row__title" translate="no">${esc(accounts.label(a))}</span>${m && m !== accounts.label(a) ? `<span class="list-row__sub pin-email" translate="no" dir="ltr">${esc(m)}</span>` : ''}</span>
        <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>`;
    }).join('')}</ul>`;
  clearToasts();
  const s = openSheet({ title: t('Use another account'), body, size: 'sm', className: 'pin-sheet pin-sheet--top' });
  let picked = null;
  body.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; picked = b.dataset.pick; s.close('pick'); });
  return s.closed.then(() => picked);
}
/**
 * Leave this lock for another account's: switch to it, then that account's own lock takes this one's place in the same
 * task (or the app opens when this session has opened it already). → the next lock's promise.
 */
async function swapTo(id, { finish, dispose }) {
  if (!accounts.switchTo(id)) return false;
  const kind = lockKind();
  if (!needsLockNow(kind)) { await finish(); return true; }
  dispose();
  return (kind === 'password' ? passwordLock : kind === 'pin' ? pinLock : faceLock)({ launch: Promise.resolve() });
}

/** Toasts sit over sheets on phones: a PIN sheet clears them, so no toast lies over its keys. */
function clearToasts() {
  document.querySelectorAll('#toasts .toast:not(.is-out)').forEach(n => { n.classList.add('is-out'); setTimeout(() => n.remove(), reduceMotion() ? 0 : 260); });
}

/** Face ID / fingerprint only (CHANGES 0.9): one gold button and "Use another way". */
function faceLock({ launch }) {
  const label = unlock.enabledLabel();
  const { el, finish } = mountLock({
    cls: 'lock--face', launch, initial: () => el.querySelector('.lock__go'),
    html: `
    <div class="ambient ambient--gold" aria-hidden="true"></div>
    <div class="lock__stage">
      <conroy-mark size="132"></conroy-mark>
      <h2 class="display display--h2 lock__title" id="lock-t"><span class="line">Welcome</span><span class="line gold">back.</span></h2>
      <p class="lock__biz" translate="no">${esc(bizName())}</p>
      <div class="lock__actions">
        <button class="btn btn--gold btn--lg btn--block lock__go" type="button">${icon(label === 'Face ID' ? 'face-id' : 'fingerprint')}<span>${esc(label === 'screen lock' ? t('Unlock with your screen lock') : t('Unlock with {label}', { label: unlock.labelText(label) }))}</span></button>
        <button class="btn btn--quiet lock__other" type="button">Use another way</button>
      </div>
      <p class="lock__msg" role="status" aria-live="polite"></p>
      <div class="lock__alt card" hidden>
        <p>In the real app, this asks for your phone's passcode or your Meet Conroy password. This prototype has no password, so you can go straight in.</p>
        <p class="small muted">You can also set an app PIN in Account › Security.</p>
        <button class="btn btn--solid btn--block" type="button" data-continue>Continue to the app</button>
      </div>
      <p class="lock__note">Prototype: your passkey is checked on this device only. The real app checks it on the server.</p>
    </div>`,
  });
  const go = el.querySelector('.lock__go'), other = el.querySelector('.lock__other'), msg = el.querySelector('.lock__msg'), alt = el.querySelector('.lock__alt');
  const accId = password.currentId();
  return new Promise(resolve => {
    const done = async () => { pin.clearTries(); unlock.markUnlocked(accId); await finish(); resolve(true); };
    go.addEventListener('click', async () => {
      go.disabled = true; msg.textContent = TB.prompt();               // A19: the wait is on the person; the 132 px mark stays calm
      const r = await unlock.unlock({ accountId: accId });
      go.disabled = false;
      if (r.ok) { msg.textContent = t('Unlocked.'); done(); }
      else msg.textContent = r.code === 'cancelled' ? t('No problem. Tap to try again, or use another way.') : r.code === 'frame' ? `${t(unlock.APP_MESSAGE)} ${t('Use another way for now.')}` : t(r.message);
    });
    other.addEventListener('click', () => { alt.hidden = false; other.hidden = true; alt.querySelector('[data-continue]').focus(); });
    alt.querySelector('[data-continue]').addEventListener('click', done);
  });
}

/** The app PIN (with the Face ID / fingerprint key when that is on too). */
function pinLock({ launch }) {
  const accId = password.currentId();                  // the account this lock opens (the PIN is the device's)
  const bio = bioInfo(accId);
  const pad = pinPad({ label: () => t('Enter your PIN'), bio });
  const { el, finish, dispose } = mountLock({
    cls: 'lock--pin', launch, initial: () => null,
    onKey: e => pad.handleKey(e),
    html: `
    <div class="ambient ambient--gold" aria-hidden="true"></div>
    <div class="lock__stage">
      <div class="lock__head">
        <conroy-mark size="72"></conroy-mark>
        <h2 class="display display--h3 lock__title lock__title--row" id="lock-t" translate="no" dir="auto">${welcomeBack()}</h2>
        <p class="lock__biz" translate="no">${esc(bizName())}</p>
      </div>
      <div class="lock__pad" data-pad></div>
      <button class="btn btn--quiet lock__forgot" type="button" data-forgot>Forgot PIN?</button>
      ${otherButton(accId)}
      <p class="lock__note">${esc(bio ? t('Prototype: your PIN and passkey are checked on this device only. The real app checks them on the server.')
        : t('Prototype: your PIN is checked on this device only. The real app checks it on the server.'))}</p>
    </div>`,
  });
  el.querySelector('[data-pad]').appendChild(pad.el);
  pad.mark = el.querySelector('.lock__head conroy-mark');               // A17: the 72 px mark is the brain while the PIN is checked
  const forgot = el.querySelector('[data-forgot]'), other = el.querySelector('[data-other-account]');
  const onLang = () => { pad.refresh(); el.querySelector('#lock-t').innerHTML = welcomeBack(); };
  langReady().then(onLang);                                               // the dictionary may load after the lock is up
  document.addEventListener('mc:lang', onLang);

  return new Promise(resolve => {
    let finished = false;
    const done = async ({ changed = false } = {}) => {
      if (finished) return; finished = true;
      document.removeEventListener('mc:lang', onLang);
      pin.clearTries();                                // a Face ID / fingerprint unlock clears the wrong-PIN count, like the right PIN
      pin.markOpen(); unlock.markUnlocked(accId);
      pad.success(); pad.say(t('Unlocked.'));
      await finish();
      pad.destroy();
      if (changed) pinChangedToast(t("PIN changed. You're in."));
      resolve(true);
    };
    resumeTries(pad, { onEnd: () => pad.focus() });
    pad.onFull = async v => {
      pad.busy(true);
      const r = await pin.verify(v);
      if (!el.isConnected || finished) return;
      pad.busy(false);
      if (r.ok) { done(); return; }
      if (afterWrong(pad, r, { onEnd: () => pad.focus() }) === 'blocked') forgot.focus();
    };
    pad.onBio = async () => {
      if (pad.state === 'block' || pad.state === 'busy') return;
      const waiting = () => pad.state === 'wait';                          // during a wait the countdown message stays
      if (!waiting()) pad.say(TB.prompt());                                 // the phone's own prompt: the mark stays calm
      const r = await unlock.unlock({ accountId: accId });
      if (!el.isConnected || finished) return;
      if (r.ok) { done(); return; }
      if (!waiting()) pad.say(r.code === 'cancelled' ? t('No problem. Type your PIN, or try again.')
        : r.code === 'frame' ? `${t(unlock.APP_MESSAGE)} ${t('Type your PIN for now.')}` : t(r.message));
    };
    forgot.addEventListener('click', async () => {
      const changed = await openForgot({ top: true });
      if (changed && el.isConnected) done({ changed: true });
    });
    other?.addEventListener('click', async () => {
      const to = await pickAccount(accId);
      if (!to || finished || !el.isConnected) return;
      finished = true;
      document.removeEventListener('mc:lang', onLang);
      pad.destroy();
      resolve(swapTo(to, { finish, dispose }));
    });
  });
}

/**
 * A CRM account's password (docs/CHANGES-2026-12-13.md): "Welcome back.", the company, the email, the password box with
 * Show / Hide, gold "Unlock" (Enter works), "Unlock with Face ID" when that is on too, and "Forgot password?". Wrong
 * passwords wait as wrong PINs do. Desktop first: the box has focus from the start, and a letter typed while focus sits
 * on the lock itself goes into the box.
 */
function passwordLock({ launch }) {
  const id = password.currentId();                     // this lock opens this account, even if another tab switches meanwhile
  const bio = bioInfo(id);
  const box = passwordBox({ mode: 'current', email: password.email(id), label: () => t('Password') });
  const { el, finish, dispose } = mountLock({
    // a computer: straight into the box; a phone: the lock itself, so the keyboard waits for a tap on the box
    cls: 'lock--pw', launch, initial: () => (matchMedia('(pointer: fine)').matches ? box.input : null),
    onKey: e => {
      // focus on the lock itself (not a button): a typed character starts the password
      if ((e.target === el || e.target === document.body) && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && box.state === 'idle') box.focus();
      return false;
    },
    html: `
    <div class="ambient ambient--gold" aria-hidden="true"></div>
    <div class="lock__stage">
      <div class="lock__head">
        <conroy-mark size="72"></conroy-mark>
        <h2 class="display display--h3 lock__title lock__title--row" id="lock-t" translate="no" dir="auto">${welcomeBack()}</h2>
        <p class="lock__biz" translate="no">${esc(bizName())}</p>
      </div>
      <form class="lock__pw" novalidate data-form>
        <div data-box></div>
        <button class="btn btn--gold btn--lg btn--block lock__go" type="submit" data-unlock>${icon('lock')}<span>Unlock</span></button>
      </form>
      ${bio ? `<button class="btn btn--solid btn--block lock__bio" type="button" data-bio>${icon(bio.icon)}<span data-bio-t></span></button>` : ''}
      <button class="btn btn--quiet lock__forgot" type="button" data-forgot>Forgot password?</button>
      ${otherButton(id)}
      <p class="lock__note">${esc(bio ? t('Prototype: your password and passkey are checked on this device only. The real app checks them on the server.')
        : t('Prototype: your password is checked on this device only. The real app checks it on the server.'))}</p>
    </div>`,
  });
  el.querySelector('[data-box]').appendChild(box.el);
  const form = el.querySelector('[data-form]'), go = el.querySelector('[data-unlock]'), forgot = el.querySelector('[data-forgot]');
  const other = el.querySelector('[data-other-account]');
  const bioBtn = el.querySelector('[data-bio]');
  box.controls.push(go);
  box.mark = el.querySelector('.lock__head conroy-mark');               // A18: the 72 px mark is the brain while the password is checked
  const onLang = () => {
    box.refresh(); el.querySelector('#lock-t').innerHTML = welcomeBack();
    if (bioBtn) bioBtn.querySelector('[data-bio-t]').textContent = bio.label();
  };
  langReady().then(onLang);
  document.addEventListener('mc:lang', onLang);

  return new Promise(resolve => {
    let finished = false;
    const done = async ({ changed = false } = {}) => {
      if (finished) return; finished = true;
      document.removeEventListener('mc:lang', onLang);
      password.clearTries(id);                        // Face ID / fingerprint clears the wrong-password count, like the right password
      password.markOpen(id); unlock.markUnlocked(id);
      box.hide(); box.say(t('Unlocked.'));
      el.classList.add('is-ok');
      await finish();
      box.destroy();
      if (changed) changedToast(t("Password changed. You're in."), { kind: 'password', accountId: id });
      resolve(true);
    };
    const blocked = () => { if (bioBtn) bioBtn.hidden = true; forgot.focus(); };
    resumePwTries(box, id, { onEnd: () => box.focus() });
    if (box.state === 'block' && bioBtn) bioBtn.hidden = true;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (finished || box.state !== 'idle') { if (box.state === 'block') forgot.focus(); return; }
      if (!box.value) { box.say(t('Type your password.'), 'bad'); box.focus(); return; }
      box.busy(true);
      const r = await password.verify(box.value, { accountId: id });
      if (!el.isConnected || finished) return;
      box.busy(false);
      if (r.ok) { done(); return; }
      if (r.waiting && r.waitUntil) { box.wait(r.waitUntil, { onEnd: () => box.focus() }); return; }
      const how = pwWrong(box, r, { onEnd: () => box.focus() });
      if (how === 'blocked') blocked(); else if (how === 'wrong') box.focus();
    });
    bioBtn?.addEventListener('click', async () => {
      if (box.state === 'block' || box.state === 'busy') return;
      const waiting = () => box.state === 'wait';
      if (!waiting()) box.say(TB.prompt());
      const r = await unlock.unlock({ accountId: id });
      if (!el.isConnected || finished) return;
      if (r.ok) { done(); return; }
      if (!waiting()) box.say(r.code === 'cancelled' ? t('No problem. Type your password, or try again.')
        : r.code === 'frame' ? `${t(unlock.APP_MESSAGE)} ${t('Type your password for now.')}` : t(r.message));
    });
    forgot.addEventListener('click', async () => {
      const changed = await openForgot({ top: true, kind: 'password', accountId: id });
      if (changed && el.isConnected) done({ changed: true });
    });
    other?.addEventListener('click', async () => {
      const to = await pickAccount(id);
      if (!to || finished || !el.isConnected) return;
      finished = true;
      document.removeEventListener('mc:lang', onLang);
      box.destroy();
      resolve(swapTo(to, { finish, dispose }));
    });
  });
}

/** "PIN changed." / "Password changed." with a look at the second email the real app sends. */
function changedToast(text, { kind = 'pin', accountId } = {}) {
  toast(text, { tone: 'success', duration: 6500, action: { label: t('See the email'), onClick: () => showChangedEmail({ kind, accountId }) } });
}
const pinChangedToast = text => changedToast(text, { kind: 'pin' });
function showChangedEmail({ kind = 'pin', accountId } = {}) {
  const pw = kind === 'password';
  const to = pw ? password.masked(password.email(accountId)) : pin.masked();
  openSheet({
    title: t('Preview inbox'), size: 'sm', className: 'pin-sheet',
    body: `<div class="pin-flow">${inboxHTML({
      to, subject: pw ? t('Your Meet Conroy password was changed') : t('Your Meet Conroy PIN was changed'),
      body: `<p>${esc(pw ? t("Your Meet Conroy password was changed. If this wasn't you, reply to this email.") : t("Your Meet Conroy PIN was changed. If this wasn't you, reply to this email."))}</p>`,
    })}</div>`,
  });
}

/* ================================================================== "Forgot PIN?" / "Forgot password?": a code by email */
let lastPreview = null;                     // { kind, code, sentAt } of the last code this page "sent", for the Preview inbox
/** The code the Preview inbox can show for the pending reset (only if this page sent it), else ''. */
const previewFor = (p, kind = 'pin') => (lastPreview && p && lastPreview.kind === kind && lastPreview.sentAt === p.sentAt ? lastPreview.code : '');
/** What "Forgot PIN?" and "Forgot password?" each call and say (the PIN's words are the ones it always had). */
function forgotKind(kind, accountId) {
  if (kind === 'password') {
    const id = accountId || password.currentId();
    return {
      email: () => password.email(id), masked: () => password.masked(password.email(id)),
      sendCode: o => password.sendCode({ ...o, accountId: id }), resetPending: () => password.resetPending(id),
      checkCode: c => password.checkCode(c, { accountId: id }),
      title: () => t('Choose a new password by email'), eyebrow: () => t('Forgot password?'),
      noEmail: () => t("There is no email for password resets on this device, so a code can't be sent."),
      subject: () => t('Reset your Meet Conroy password'), button: () => t('Choose a new password'),
      ignore: () => t("Didn't ask for this? Ignore this email. Your password stays the same."),
    };
  }
  return {
    email: () => pin.email(), masked: () => pin.masked(),
    sendCode: o => pin.sendCode(o), resetPending: () => pin.resetPending(), checkCode: c => pin.checkCode(c),
    title: () => t('Change your PIN by email'), eyebrow: () => t('Forgot PIN?'),
    noEmail: () => t("There is no email for PIN resets on this device, so a code can't be sent."),
    subject: () => t('Change your Meet Conroy PIN'), button: () => t('Change my PIN'),
    ignore: () => t("Didn't ask for this? Ignore this email. Your PIN stays the same."),
  };
}

/** The email as it would look in the person's inbox (the preview cannot send email). */
function inboxHTML({ to, subject, body }) {
  return `<section class="pin-inbox" aria-label="${esc(t('Preview inbox'))}">
      <p class="pin-inbox__tag">${icon('mail', { size: 18 })}<span>Preview inbox</span></p>
      <p class="pin-inbox__note">${icon('info', { size: 18 })}<span>Preview: no email is sent. The real app emails this to you.</span></p>
      <div class="pin-inbox__mail">
        <p class="pin-inbox__from"><strong translate="no">Meet Conroy</strong>${to ? `<span class="pin-email" translate="no" dir="ltr">${esc(to)}</span>` : ''}</p>
        <p class="pin-inbox__subj">${esc(subject)}</p>
        ${body}
      </div>
    </section>`;
}

/**
 * openForgot({ top, kind, accountId }) → Promise<boolean> (true once a new PIN / password is set). top: true when it opens
 * over the lock screen. kind: 'pin' (default) or 'password' (a CRM account; accountId: which one, default the account in use).
 *   1 "Change your PIN by email" / "Choose a new password by email" · "We'll send a code to s•••••@gmail.com." · "Email me a code"
 *   2 "Check your email": six code boxes (paste works), "The code works for 15 minutes.", "Send it again" after 30 s;
 *     a Preview inbox card shows the email (its "Change my PIN" / "Choose a new password" button goes straight to step 3)
 *   3 "Choose a new PIN" → "Type it again" → done · or "Choose a new password": the password box (the same rules) → done
 */
export function openForgot({ top = false, kind = 'pin', accountId } = {}) {
  const K = forgotKind(kind, accountId);
  const isPw = kind === 'password';
  return new Promise(resolve => {
    const body = document.createElement('div');
    body.className = 'pin-flow';
    clearToasts();
    const s = openSheet({ title: K.title(), eyebrow: K.eyebrow(), body, size: 'sm', className: `pin-sheet${top ? ' pin-sheet--top' : ''}` });
    const titleEl = s.sheet.querySelector('.sheet__title');
    const toTop = () => { s.body.scrollTop = 0; };                  // each step starts at its top (the last one may have been scrolled)
    let result = false, pad = null, tick = 0, box = null;
    const stop = () => { clearInterval(tick); tick = 0; pad?.destroy(); pad = null; box?.destroy(); box = null; };
    s.closed.then(() => { stop(); resolve(result); });
    s.sheet.addEventListener('keydown', e => { if (pad && !e.target.closest('input,textarea')) pad.handleKey(e); });
    const setTitle = text => { titleEl.textContent = text; };
    // focus at once (the focused button may just have been replaced) and once more on the next frame if the sheet's
    // own opening focus took it away
    const focusIn = sel => {
      const go = () => (body.querySelector(sel) || s.sheet).focus({ preventScroll: true });
      go(); requestAnimationFrame(() => { if (!body.contains(document.activeElement)) go(); });
    };

    /* 1 · ask */
    function ask(note = '') {
      stop();
      const to = K.email(), m = K.masked();
      setTitle(K.title());
      body.innerHTML = to ? `
        <div class="pin-step">
          <span class="pin-step__icon" aria-hidden="true">${icon('mail', { size: 28 })}</span>
          <p class="pin-step__lead">${withEmail(t("We'll send a code to {email}.", { email: m }), m)}</p>
          <p class="pin__msg" role="status" aria-live="polite">${esc(note)}</p>
          <button class="btn btn--gold btn--lg btn--block" type="button" data-send>${icon('mail')}<span>Email me a code</span></button>
        </div>` : `
        <div class="pin-step">
          <span class="pin-step__icon" aria-hidden="true">${icon('mail', { size: 28 })}</span>
          <p class="pin-step__lead">${esc(K.noEmail())}</p>
          <p class="pin-step__small">The real app sends the code to your sign-in email.</p>
        </div>`;
      toTop();
      const send = body.querySelector('[data-send]');
      send?.addEventListener('click', async () => {
        if (send.getAttribute('aria-busy') === 'true') return;
        send.classList.add('is-busy');
        // A20: a small brain in the button with "Sending…", only if it takes over 300 ms (the real app's server)
        const r = await withThinking(async () => {
          let r = await K.sendCode();
          // a code is waiting, but its email can't be shown on this page (it reloaded): the preview sends a new one at
          // once, so the Preview inbox always has the newest code (the real app's email would still be in the inbox)
          if (r.code === 'too-soon' && !previewFor(K.resetPending(), kind)) r = await K.sendCode({ previewLost: true });
          return r;
        }, { host: send, label: TB.sending(), swap: send.querySelector('span') });
        send.classList.remove('is-busy');
        if (r.ok) { lastPreview = { kind, code: r.previewCode, sentAt: r.sentAt }; code(); return; }
        if (r.code === 'too-soon') { code(); return; }
        body.querySelector('.pin__msg').textContent = r.code === 'no-email' ? K.noEmail() : t("That didn't work. Try again.");
      });
      focusIn('[data-send]');
    }

    /* 2 · check your email */
    function code({ note = '' } = {}) {
      stop();
      const m = K.masked();
      const p = K.resetPending();
      const preview = previewFor(p, kind);
      const lost = !preview && !!p && !p.expired;                   // its email can't be shown here: "Send it again" works at once
      setTitle(t('Check your email'));
      body.innerHTML = `
        <div class="pin-step">
          <p class="pin-step__lead">${withEmail(t('Type the 6-digit code we sent to {email}.', { email: m }), m)}</p>
          <div class="pin-code" dir="ltr" role="group" aria-label="${esc(t('Code from the email'))}">
            ${Array.from({ length: LEN }, (_, i) => `<input class="pin-code__box" type="text" inputmode="numeric" pattern="[0-9]*" ${i === 0 ? 'autocomplete="one-time-code"' : 'autocomplete="off"'} aria-label="${esc(t('Digit {n} of 6', { n: i + 1 }))}">`).join('')}
          </div>
          <p class="pin__msg" role="status" aria-live="polite">${esc(note)}</p>
          <p class="pin-step__small">The code works for 15 minutes.</p>
          <div class="pin-step__resend">
            <button class="btn btn--quiet btn--sm" type="button" data-resend>${icon('refresh', { size: 18 })}<span>Send it again</span></button>
            <span class="pin-step__wait" dir="ltr" aria-hidden="true"></span>
          </div>
        </div>
        ${preview ? inboxHTML({
          to: m, subject: K.subject(),
          body: `<p>${esc(t('Here is your code. It works for 15 minutes.'))}</p>
            <p class="pin-inbox__code" dir="ltr" translate="no">${preview.slice(0, 3)} ${preview.slice(3)}</p>
            <button class="btn btn--gold btn--sm pin-inbox__go" type="button" data-change>${esc(K.button())}</button>
            <p class="pin-inbox__small">${esc(K.ignore())}</p>`,
        }) : lost ? `
        <section class="pin-inbox" aria-label="${esc(t('Preview inbox'))}">
          <p class="pin-inbox__tag">${icon('mail', { size: 18 })}<span>Preview inbox</span></p>
          <p class="pin-inbox__note">${icon('info', { size: 18 })}<span>Preview: the email with this code can't be shown again here. Tap “Send it again” for a new one.</span></p>
        </section>` : ''}`;
      toTop();
      const group = body.querySelector('.pin-code'), boxes = [...group.querySelectorAll('input')];
      const msg = body.querySelector('.pin__msg'), resend = body.querySelector('[data-resend]'), waitEl = body.querySelector('.pin-step__wait');
      let checking = false;
      const val = () => boxes.map(b => b.value).join('');
      const setBoxes = on => boxes.forEach(b => { b.disabled = !on; });
      const fill = (from, digits) => {
        [...digits].forEach((d, i) => { if (boxes[from + i]) boxes[from + i].value = d; });
        const next = boxes.find(b => !b.value);
        if (next) next.focus(); else boxes[LEN - 1].focus();
        if (val().length === LEN) check(val());
      };
      boxes.forEach((b, i) => {
        b.addEventListener('focus', () => b.select());
        b.addEventListener('input', () => {
          const d = b.value.replace(/\D/g, '');
          group.classList.remove('is-wrong');
          if (!d) { b.value = ''; return; }
          if (d.length > 1) { b.value = ''; fill(d.length >= LEN ? 0 : i, d.slice(0, LEN)); return; }   // autofill or a pasted code
          b.value = d;
          if (i < LEN - 1 && !boxes[i + 1].value) boxes[i + 1].focus();
          if (val().length === LEN) check(val());
        });
        b.addEventListener('keydown', e => {
          if (e.key === 'Backspace' && !b.value && i > 0) { e.preventDefault(); boxes[i - 1].value = ''; boxes[i - 1].focus(); }
          else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            const j = i + (e.key === 'ArrowRight' ? 1 : -1);
            if (boxes[j]) { e.preventDefault(); boxes[j].focus(); }
          }
        });
        b.addEventListener('paste', e => {
          const d = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
          if (!d) return;
          e.preventDefault();
          fill(d.length >= LEN ? 0 : i, d.slice(0, LEN));
        });
      });
      async function check(v) {
        if (checking) return;
        checking = true; group.classList.add('is-busy'); delete msg.dataset.tone;
        // A21: a small brain beside "Checking…", only if the check takes over 300 ms (the message itself is the status).
        // No Try again: checking the same code twice would count as a second try against the code's limit; the sheet's
        // own way out ("Send it again") stays (docs/VIEW-CONTRACT.md section 17)
        msg.replaceChildren(createThinking({ size: 'small', label: t('Checking…'), announce: 'off', slowAfter: 20 }));
        const r = await K.checkCode(v);
        checking = false; group.classList.remove('is-busy');
        await msg.querySelector('conroy-thinking')?.done();
        if (!body.isConnected) return;
        if (r.ok) { (isPw ? choosePassword : choose)(); return; }
        const words = {
          wrong: t("That code doesn't match. Check the newest email."),
          'too-many': t('Too many wrong codes. Send a new one.'),
          expired: t('That code has run out. Send a new one.'),
        }[r.code] || t('That code was already used. Send a new one.');
        msg.textContent = words; msg.dataset.tone = 'bad';
        group.classList.remove('is-wrong'); void group.offsetWidth; group.classList.add('is-wrong');
        haptic([40, 70, 40]);
        boxes.forEach(b => { b.value = ''; });
        if (r.code === 'wrong') boxes[0].focus();
        else { setBoxes(false); paintResend(); (resend.disabled ? s.sheet : resend).focus({ preventScroll: true }); }
      }
      function paintResend() {
        if (lost) { resend.disabled = false; waitEl.textContent = ''; return; }
        const pend = K.resetPending();
        const at = pend ? pend.resendAt : 0;
        const left = Math.max(0, Math.ceil((at - Date.now()) / 1000));
        resend.disabled = left > 0;
        waitEl.textContent = left > 0 ? mmss(left) : '';
      }
      paintResend();
      tick = setInterval(paintResend, 500);
      resend.addEventListener('click', async () => {
        if (resend.disabled) return;
        resend.disabled = true;
        const r = await K.sendCode({ previewLost: lost });
        if (r.ok) { lastPreview = { kind, code: r.previewCode, sentAt: r.sentAt }; code({ note: t('We sent a new code. Use the newest email.') }); }
        else paintResend();
      });
      body.querySelector('[data-change]')?.addEventListener('click', async e => {
        // the email's button carries the code (a one-time link in the real app) and opens step 3 straight away
        const b = e.currentTarget; b.disabled = true;
        await check(preview);
        if (b.isConnected) b.disabled = false;
      });
      if (p?.expired) { msg.textContent = t('That code has run out. Send a new one.'); msg.dataset.tone = 'bad'; setBoxes(false); }
      else focusIn('.pin-code__box');
    }

    /* 3 · a new PIN */
    function choose() {
      stop();
      body.innerHTML = '';
      pad = pinPad({ size: 'sm' });
      body.appendChild(pad.el);
      toTop();
      pinChooser(pad, {
        first: () => t('Choose a new PIN'),
        onStep: (step, words) => setTitle(words),
        onDone: async v => {
          pad.busy(true);
          const r = await pin.setAfterReset(v);
          if (!pad) return;
          pad.busy(false);
          // the toast that follows says it ("PIN changed. You're in." over the lock, "PIN changed." in Account), once
          if (r.ok) { result = true; pad.success(); s.close('done'); return; }
          if (r.code === 'expired') { code({ note: t('That took too long. Send a new code.') }); return; }
          pad.reject(r.message ? t(r.message) : t("That didn't work. Try again."));
        },
      });
      // at once, not on the next frame: the button that was focused has just been removed, so digits typed straight
      // away (a fast keyboard, or a slow frame) would otherwise land on the page instead of this pad
      s.sheet.focus({ preventScroll: true });
    }

    /* 3 · a new password (a CRM account): one box, the live checklist, the same rules */
    function choosePassword() {
      stop();
      const id = accountId || password.currentId();
      setTitle(t('Choose a new password'));
      body.innerHTML = `<form class="pin-flow pin-flow--form pw-form" novalidate>
          <div data-box></div>
          <button class="btn btn--gold btn--lg btn--block" type="submit">${icon('lock')}<span>Save my new password</span></button>
        </form>`;
      const form = body.querySelector('form'), btn = form.querySelector('button[type="submit"]');
      box = passwordBox({ mode: 'new', email: password.email(id), names: () => password.namesFor(id), label: () => t('New password') });
      box.controls.push(btn);
      form.querySelector('[data-box]').appendChild(box.el);
      toTop();
      form.addEventListener('submit', async e => {
        e.preventDefault();
        if (!box || box.state !== 'idle') return;
        const c = box.check();
        if (!c.ok) { box.tried(); box.say(pwProblem(c), 'bad'); box.focus(); return; }
        box.busy(true);
        const r = await password.setAfterReset(box.value, { accountId: id });
        if (!box) return;
        box.busy(false);
        if (r.ok) { result = true; box.hide(); s.close('done'); return; }
        if (r.code === 'expired') { code({ note: t('That took too long. Send a new code.') }); return; }
        box.say(r.reason || r.message ? pwProblem(r) : t("That didn't work. Try again."), 'bad');
      });
      focusIn('.pw__input');
    }

    const pend = K.resetPending();
    if (pend && !pend.expired && previewFor(pend, kind)) code(); else ask();
  });
}

/* ================================================================== Account › Security › App PIN */
/** A PIN sheet with one pad. steps: the caller drives it; returns { s, pad, body, setTitle }. */
function padSheet({ title, eyebrow = t('App PIN'), lead = '', forgot = false, bio = null }) {
  const body = document.createElement('div');
  body.className = 'pin-flow';
  body.innerHTML = `${lead ? `<p class="pin-step__lead pin-step__lead--center" data-lead>${esc(lead)}</p>` : ''}<div data-pad></div>
    ${forgot ? '<button class="btn btn--quiet pin-flow__forgot" type="button" data-forgot>Forgot PIN?</button>' : ''}`;
  clearToasts();
  const s = openSheet({ title, eyebrow, body, size: 'sm', className: 'pin-sheet' });
  const pad = pinPad({ size: 'sm', bio });
  body.querySelector('[data-pad]').appendChild(pad.el);
  s.sheet.addEventListener('keydown', e => { if (!e.target.closest('input,textarea')) pad.handleKey(e); });
  s.closed.then(() => pad.destroy());
  requestAnimationFrame(() => s.sheet.focus({ preventScroll: true }));
  const titleEl = s.sheet.querySelector('.sheet__title');
  return { s, pad, body, setTitle: text => { titleEl.textContent = text; }, setLead: text => { const l = body.querySelector('[data-lead]'); if (l) l.textContent = text; } };
}
/** "Forgot PIN?" inside an Account sheet: close it, then open the email flow. */
function wireForgot({ s, body }, resolve) {
  body.querySelector('[data-forgot]')?.addEventListener('click', () => {
    s.close('forgot');
    s.closed.then(async () => {
      const changed = await openForgot();
      if (changed) pinChangedToast(t('PIN changed.'));
      resolve(changed);
    });
  });
}

/** Switch the app PIN on: "Create your app PIN" → "Type it again" (→ "Your email, for PIN resets" when there is none). */
export function openPinOn() {
  if (!pin.available()) { toast(t(pin.UNAVAILABLE_MESSAGE), { tone: 'warn', icon: 'info' }); return Promise.resolve(false); }
  return new Promise(resolve => {
    const sh = padSheet({ title: t('Create your app PIN'), lead: t('Six digits you type each time you open the app.') });
    const { s, pad, body, setTitle, setLead } = sh;
    let ok = false;
    s.closed.then(() => resolve(ok));
    const save = async (v, email) => {
      const r = await pin.set(v, { email });
      if (r.ok) { ok = true; s.close('done'); toast(t('Your app PIN is on.'), { tone: 'success', icon: 'lock' }); return true; }
      toast(t(r.message || "That didn't work. Try again."), { tone: 'warn', icon: 'info' });
      return false;
    };
    pinChooser(pad, {
      onStep: (step, words) => { setTitle(words); setLead(step === 'first' ? t('Six digits you type each time you open the app.') : t('The same six digits again.')); },
      onDone: async v => {
        if (pin.email()) { pad.busy(true); await save(v); pad.busy(false); return; }
        // no email for resets yet (the person's own new business): ask for one
        pad.destroy();
        setTitle(t('One more thing'));
        body.innerHTML = `<form class="pin-flow pin-flow--form" novalidate>
            ${pinEmailField('pin-email-acc')}
            <p class="pin__msg" role="status" aria-live="polite"></p>
            <button class="btn btn--gold btn--lg btn--block" type="submit">${icon('lock')}<span>Save my PIN</span></button>
          </form>`;
        const form = body.querySelector('form'), input = form.querySelector('input'), msg = form.querySelector('.pin__msg');
        requestAnimationFrame(() => input.focus());
        form.addEventListener('submit', async e => {
          e.preventDefault();
          if (!pin.validEmail(input.value)) { msg.textContent = t('Type an email like name@example.com.'); msg.dataset.tone = 'bad'; input.focus(); return; }
          await save(v, input.value);
        });
      },
    });
  });
}

/** Switch the app PIN off: the current PIN first (or "Forgot PIN?"). */
export function openPinOff() {
  return new Promise(resolve => {
    const sh = padSheet({ title: t('Turn off app PIN'), lead: t('Type your current PIN to turn it off.'), forgot: true });
    const { s, pad } = sh;
    let ok = false;
    s.closed.then(reason => { if (reason !== 'forgot') resolve(ok); });
    wireForgot(sh, resolve);
    resumeTries(pad);
    pad.onFull = async v => {
      pad.busy(true);
      const r = await pin.turnOff(v);
      pad.busy(false);
      if (r.ok) { ok = true; pad.success(); s.close('done'); toast(t('App PIN is off.'), { icon: 'lock' }); return; }
      afterWrong(pad, r);
    };
  });
}

/** Change the PIN: the current one → "Choose a new PIN" → "Type it again". */
export function openPinChange() {
  return new Promise(resolve => {
    const sh = padSheet({ title: t('Enter your current PIN'), eyebrow: t('Change PIN'), forgot: true });
    const { s, pad, body, setTitle } = sh;
    let ok = false, current = '';
    s.closed.then(reason => { if (reason !== 'forgot') resolve(ok); });
    wireForgot(sh, resolve);
    resumeTries(pad);
    pad.onFull = async v => {
      pad.busy(true);
      const r = await pin.verify(v);
      pad.busy(false);
      if (!r.ok) { afterWrong(pad, r); return; }
      current = v;
      body.querySelector('[data-forgot]')?.remove();
      pinChooser(pad, {
        first: () => t('Choose a new PIN'),
        onStep: (step, words) => setTitle(words),
        onDone: async next => {
          pad.busy(true);
          const c = await pin.change(current, next);
          pad.busy(false);
          if (c.ok) { ok = true; pad.success(); s.close('done'); pinChangedToast(t('PIN changed.')); return; }
          pad.reject(c.message ? t(c.message) : t("That didn't work. Try again."));
        },
      });
    };
  });
}

/* ================================================================== Account › Security › Password (CRM accounts) */
/** A password sheet: a form with its boxes and one gold button. Esc closes it (it never opens over the lock). */
function pwSheet({ title, eyebrow = t('Password'), lead = '', button, forgot = false }) {
  const body = document.createElement('form');
  body.className = 'pin-flow pin-flow--form pw-form';
  body.noValidate = true;
  body.innerHTML = `${lead ? `<p class="pin-step__lead">${esc(lead)}</p>` : ''}<div data-boxes></div>
    <button class="btn btn--gold btn--lg btn--block" type="submit">${icon('lock')}<span>${esc(button)}</span></button>
    ${forgot ? '<button class="btn btn--quiet pin-flow__forgot" type="button" data-forgot>Forgot password?</button>' : ''}`;
  clearToasts();
  const s = openSheet({ title, eyebrow, body, size: 'sm', className: 'pin-sheet pw-sheet', initialFocus: '.pw__input' });
  return { s, form: body, btn: body.querySelector('button[type="submit"]') };
}

/** Create the password (a CRM account without one yet: made before passwords, or where the browser kept nothing). */
export function openPasswordCreate({ accountId = password.currentId() } = {}) {
  if (!password.available()) { toast(t(password.UNAVAILABLE_MESSAGE), { tone: 'warn', icon: 'info' }); return Promise.resolve(false); }
  return new Promise(resolve => {
    const { s, form, btn } = pwSheet({ title: t('Create your password'), lead: t('You’ll mostly use your CRM on a computer, so it’s protected with a password you type.'), button: t('Save my password') });
    const box = passwordBox({ mode: 'new', email: password.email(accountId), names: () => password.namesFor(accountId) });
    box.controls.push(btn);
    form.querySelector('[data-boxes]').appendChild(box.el);
    let ok = false;
    s.closed.then(() => { box.destroy(); resolve(ok); });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (box.state !== 'idle') return;
      const c = box.check();
      if (!c.ok) { box.tried(); box.say(pwProblem(c), 'bad'); box.focus(); return; }
      box.busy(true);
      const r = await password.set(box.value, { accountId });
      box.busy(false);
      if (r.ok) { ok = true; box.hide(); s.close('done'); toast(t('Your password is set.'), { tone: 'success', icon: 'lock' }); return; }
      box.say(r.reason || r.message ? pwProblem(r) : t("That didn't work. Try again."), 'bad');
    });
  });
}

/** Change the password: the current one, then the new one (the same rules), in one form; or "Forgot password?". */
export function openPasswordChange({ accountId = password.currentId() } = {}) {
  return new Promise(resolve => {
    const { s, form, btn } = pwSheet({ title: t('Change password'), button: t('Save my new password'), forgot: true });
    const email = password.email(accountId);
    const cur = passwordBox({ mode: 'current', email, label: () => t('Current password') });
    const next = passwordBox({ mode: 'new', names: () => password.namesFor(accountId), label: () => t('New password') });
    cur.controls.push(btn);
    const boxes = form.querySelector('[data-boxes]');
    boxes.append(cur.el, next.el);
    // Enter after the current password, with the new one still empty: on to the new box, no scolding (a keyboard habit)
    cur.input.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing || !cur.value || next.value) return;
      e.preventDefault(); next.focus();
    });
    let ok = false, forgotten = false;
    s.closed.then(() => { cur.destroy(); next.destroy(); if (!forgotten) resolve(ok); });
    resumePwTries(cur, accountId);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (cur.state !== 'idle' || next.state !== 'idle') return;
      if (!cur.value) { cur.say(t('Type your password.'), 'bad'); cur.focus(); return; }
      const c = next.check();
      if (!c.ok) { next.tried(); next.say(pwProblem(c), 'bad'); next.focus(); return; }
      cur.busy(true);
      const r = await password.change(cur.value, next.value, { accountId });
      cur.busy(false);
      if (r.ok) { ok = true; cur.hide(); next.hide(); s.close('done'); changedToast(t('Password changed.'), { kind: 'password', accountId }); return; }
      if (r.code === 'weak') { next.tried(); next.say(pwProblem(r), 'bad'); next.focus(); return; }
      if (r.code === 'storage') { next.say(t(r.message), 'bad'); return; }
      if (pwWrong(cur, r, { onEnd: () => cur.focus() }) === 'wrong') cur.focus();
      else form.querySelector('[data-forgot]')?.focus();
    });
    form.querySelector('[data-forgot]').addEventListener('click', () => {
      forgotten = true;
      s.close('forgot');
      s.closed.then(async () => {
        const changed = await openForgot({ kind: 'password', accountId });
        if (changed) changedToast(t('Password changed.'), { kind: 'password', accountId });
        resolve(changed);
      });
    });
  });
}

/* ================================================================== Account › Security › Face ID / fingerprint */
/**
 * confirmLock({ accountId }) → Promise<boolean>. Before Face ID / fingerprint is switched on for an account, that
 * account's own lock is asked again (js/unlock.js binds the passkey to the accounts that switched it on): a CRM
 * account's password; the device PIN when another account on this device uses a password (so the passkey a PIN holder
 * adds is theirs alone, and a computer left open never gains one for someone else); else nothing to ask (true at once).
 * Wrong tries count with the same waits as the lock.
 */
export function confirmLock({ accountId = password.currentId() } = {}) {
  if (password.isSet(accountId)) return confirmPassword(accountId);
  if (pin.isSet() && others(accountId).some(a => password.uses(a.id))) return confirmPin();
  return Promise.resolve(true);
}
function confirmPassword(accountId) {
  return new Promise(resolve => {
    const { s, form, btn } = pwSheet({ title: t('Check it’s you'), lead: t('Type your password first, so only you can switch this on.'), button: t('Continue') });
    const box = passwordBox({ mode: 'current', email: password.email(accountId), label: () => t('Password') });
    box.controls.push(btn);
    form.querySelector('[data-boxes]').appendChild(box.el);
    let ok = false;
    s.closed.then(() => { box.destroy(); resolve(ok); });
    resumePwTries(box, accountId);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (box.state !== 'idle') return;
      if (!box.value) { box.say(t('Type your password.'), 'bad'); box.focus(); return; }
      box.busy(true);
      const r = await password.verify(box.value, { accountId });
      box.busy(false);
      if (r.ok) { ok = true; box.hide(); s.close('done'); return; }
      if (r.waiting && r.waitUntil) { box.wait(r.waitUntil, { onEnd: () => box.focus() }); return; }
      if (pwWrong(box, r, { onEnd: () => box.focus() }) === 'wrong') box.focus();
    });
  });
}
function confirmPin() {
  return new Promise(resolve => {
    const { s, pad } = padSheet({ title: t('Check it’s you'), lead: t('Type your PIN first, so only you can switch this on.') });
    let ok = false;
    s.closed.then(() => resolve(ok));
    resumeTries(pad);
    pad.onFull = async v => {
      pad.busy(true);
      const r = await pin.verify(v);
      pad.busy(false);
      if (r.ok) { ok = true; pad.success(); s.close('done'); return; }
      afterWrong(pad, r);
    };
  });
}

/* ================================================================== Money: ask for the code every time (CHANGES-2026-12-16 D2) */
/**
 * askCode({ title, lead, accountId }) → Promise<{ ok: boolean, how: 'pin'|'password'|'bio'|'none'|null }>
 * js/money.js unlockMoney() is the only caller: the Money section's balance, payouts, Whop card, refunds and disputes.
 * Unlike confirmLock() it ALWAYS asks (there is no "already open" state to skip it), whoever opens Money: the person or
 * Conroy. The open state is js/money.js's, in memory only.
 *   - A CRM account with a password: the password box (password.verify), the same waits as the lock (pwWrong,
 *     resumePwTries), "Forgot password?", and the Face ID / fingerprint button when this account switched it on.
 *   - Any other account with the app PIN: the PIN pad (pin.verify), the same waits (afterWrong, resumeTries: 5 wrong →
 *     30 s, 10 → 5 min, 15 → 15 min, 20 → only "Forgot PIN?" by email), and the Face ID / fingerprint key when
 *     unlock.isEnabled(accountId). The key never starts by itself; the PIN always works beside it.
 *   - Face ID / fingerprint only (lockKind() 'face'): one button and [Try again], nothing else (no "straight in"). Only
 *     where the passkey cannot run at all (a preview frame, no passkeys) it says so and offers [Set my app PIN].
 *   - No code set: "Keep Money private" → [Set my app PIN] (openPinOn, then the new PIN is asked once) or
 *     [Open without a code] → { ok: true, how: 'none' }. A CRM account that wants a password: [Create my password].
 *   - This browser can't keep a PIN (pin.available() false): it says so, and [Continue] → { ok: true, how: 'none' }.
 *   - Closed, or Escape → { ok: false, how: null }. Nobody is ever locked out of their own money screen.
 */
export function askCode({ title = t('Unlock Money'), lead = '', accountId = password.currentId() } = {}) {
  if (password.isSet(accountId)) return askPassword({ title, lead, accountId });
  if (pin.isSet()) return askPin({ title, lead, accountId });
  if (unlock.isEnabled(accountId)) return askBio({ title, lead, accountId });
  if (!pin.available()) return askNoStorage();
  return askNoCode({ title, accountId });
}
const NO = Object.freeze({ ok: false, how: null });
/** A22: the 56 px mark at the top of a sheet that asks for the PIN or password; it lights up only while a code is checked. */
function sheetMark(body) {
  const m = document.createElement('conroy-mark');
  m.className = 'pin-flow__mark'; m.setAttribute('size', '56'); m.setAttribute('aria-hidden', 'true');
  body.prepend(m);
  return m;
}
function askPin({ title, lead, accountId }) {
  return new Promise(resolve => {
    const bio = bioInfo(accountId);
    const { s, pad, body } = padSheet({ title, eyebrow: t('Money'), lead: lead || t('Type your app PIN to see your balance and card.'), forgot: true, bio });
    pad.mark = sheetMark(body);                                           // A22: the 56 px brain lights up while the PIN is checked
    let res = NO, forgot = false;
    s.closed.then(() => { if (!forgot) resolve(res); });
    resumeTries(pad, { onEnd: () => pad.focus() });
    pad.onFull = async v => {
      pad.busy(true);
      const r = await pin.verify(v);
      if (!s.sheet.isConnected) return;
      pad.busy(false);
      if (r.ok) { res = { ok: true, how: 'pin' }; pad.success(); s.close('done'); return; }
      if (afterWrong(pad, r, { onEnd: () => pad.focus() }) === 'blocked') body.querySelector('[data-forgot]')?.focus();
    };
    pad.onBio = async () => {
      if (pad.state === 'block' || pad.state === 'busy') return;
      const waiting = () => pad.state === 'wait';
      if (!waiting()) pad.say(TB.prompt());
      const r = await unlock.unlock({ accountId });
      if (!s.sheet.isConnected) return;
      if (r.ok) { pin.clearTries(); res = { ok: true, how: 'bio' }; pad.success(); s.close('done'); return; }
      if (!waiting()) pad.say(r.code === 'cancelled' ? t('No problem. Type your PIN, or try again.')
        : r.code === 'frame' ? `${t(unlock.APP_MESSAGE)} ${t('Type your PIN for now.')}` : t(r.message));
    };
    body.querySelector('[data-forgot]')?.addEventListener('click', () => {
      forgot = true; s.close('forgot');
      s.closed.then(async () => {
        const changed = await openForgot();
        if (changed) pinChangedToast(t('PIN changed.'));
        resolve(changed ? { ok: true, how: 'pin' } : NO);
      });
    });
  });
}
function askPassword({ title, lead, accountId }) {
  return new Promise(resolve => {
    const { s, form, btn } = pwSheet({ title, eyebrow: t('Money'), lead: lead || t('Type your password to see your balance and card.'), button: t('Unlock'), forgot: true });
    const box = passwordBox({ mode: 'current', email: password.email(accountId), label: () => t('Password') });
    box.controls.push(btn);
    form.querySelector('[data-boxes]').appendChild(box.el);
    box.mark = sheetMark(form);                                           // A22: the 56 px brain lights up while the password is checked
    const bio = bioInfo(accountId);
    let bioBtn = null;
    if (bio) {
      bioBtn = document.createElement('button');
      bioBtn.type = 'button'; bioBtn.className = 'btn btn--ghost btn--block';
      bioBtn.innerHTML = `${icon(bio.icon)}<span>${esc(bio.label())}</span>`;
      btn.after(bioBtn);
    }
    let res = NO, forgot = false;
    s.closed.then(() => { box.destroy(); if (!forgot) resolve(res); });
    resumePwTries(box, accountId, { onEnd: () => box.focus() });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (box.state !== 'idle') { if (box.state === 'block') form.querySelector('[data-forgot]')?.focus(); return; }
      if (!box.value) { box.say(t('Type your password.'), 'bad'); box.focus(); return; }
      box.busy(true);
      const r = await password.verify(box.value, { accountId });
      if (!s.sheet.isConnected) return;
      box.busy(false);
      if (r.ok) { res = { ok: true, how: 'password' }; box.hide(); s.close('done'); return; }
      if (r.waiting && r.waitUntil) { box.wait(r.waitUntil, { onEnd: () => box.focus() }); return; }
      const how = pwWrong(box, r, { onEnd: () => box.focus() });
      if (how === 'blocked') form.querySelector('[data-forgot]')?.focus(); else if (how === 'wrong') box.focus();
    });
    bioBtn?.addEventListener('click', async () => {
      if (box.state === 'block' || box.state === 'busy') return;
      const waiting = () => box.state === 'wait';
      if (!waiting()) box.say(TB.prompt());
      const r = await unlock.unlock({ accountId });
      if (!s.sheet.isConnected) return;
      if (r.ok) { password.clearTries?.(accountId); res = { ok: true, how: 'bio' }; s.close('done'); return; }
      if (!waiting()) box.say(r.code === 'cancelled' ? t('No problem. Type your password, or try again.')
        : r.code === 'frame' ? `${t(unlock.APP_MESSAGE)} ${t('Type your password for now.')}` : t(r.message));
    });
    form.querySelector('[data-forgot]')?.addEventListener('click', () => {
      forgot = true; s.close('forgot');
      s.closed.then(async () => {
        const changed = await openForgot({ kind: 'password', accountId });
        if (changed) changedToast(t('Password changed.'), { kind: 'password', accountId });
        resolve(changed ? { ok: true, how: 'password' } : NO);
      });
    });
  });
}
// Face ID / fingerprint is this account's only lock (CHANGES-2026-12-16 D2): that, with [Try again], and nothing else.
// There is no "straight in" here (fix batch 1, F1): Money never opens with how 'none' while a lock is set. Only when the
// passkey cannot run in this browser at all ('frame': a preview frame; 'unsupported': no passkeys), so nobody could
// ever open Money with it here, does the sheet say so and offer [Set my app PIN], then ask for that new PIN once (as
// askNoCode does).
function askBio({ title, lead, accountId }) {
  return new Promise(resolve => {
    const info = bioInfo(accountId);
    const body = document.createElement('div');
    body.className = 'pin-flow';
    body.innerHTML = `<conroy-mark class="pin-flow__mark" size="56" state="idle" static aria-hidden="true"></conroy-mark>
      <p class="pin-step__lead pin-step__lead--center">${esc(lead || t('Use Face ID or your fingerprint to see your balance and card.'))}</p>
      <button class="btn btn--gold btn--lg btn--block" type="button" data-bio>${icon(info.icon)}<span>${esc(info.label())}</span></button>
      <p class="pin__msg" role="status" aria-live="polite"></p>
      <div class="lock__alt card" hidden data-alt>
        <p>${esc(t("Face ID or fingerprint can't run in this browser, so it can't open Money here. Set an app PIN to use here instead."))}</p>
        <button class="btn btn--solid btn--block" type="button" data-set>${icon('lock')}<span>${esc(t('Set my app PIN'))}</span></button></div>`;
    const s = openSheet({ title, eyebrow: t('Money'), body, size: 'sm', className: 'pin-sheet', initialFocus: '[data-bio]' });
    let res = NO, next = null;
    s.closed.then(async () => {
      if (next !== 'set') return resolve(res);
      const made = await openPinOn();
      resolve(made ? await askCode({ title, accountId }) : NO);    // the new PIN, once
    });
    const go = body.querySelector('[data-bio]'), msg = body.querySelector('.pin__msg'), alt = body.querySelector('[data-alt]');
    go.addEventListener('click', async () => {
      go.disabled = true; msg.textContent = TB.prompt();               // the face prompt: the mark stays calm (A22)
      const r = await unlock.unlock({ accountId });
      if (!s.sheet.isConnected) return;
      go.disabled = false;
      if (r.ok) { res = { ok: true, how: 'bio' }; s.close('done'); return; }
      const cannot = r.code === 'frame' || r.code === 'unsupported';
      msg.textContent = r.code === 'cancelled' ? t('No problem. Tap to try again.') : cannot ? t(unlock.APP_MESSAGE) : t(r.message);
      go.querySelector('span').textContent = t('Try again');
      if (cannot && pin.available() && !pin.isSet()) { alt.hidden = false; alt.querySelector('[data-set]').focus(); }
    });
    alt.querySelector('[data-set]').addEventListener('click', () => { next = 'set'; s.close('set'); });
  });
}
/**
 * confirmFace({ accountId }) → Promise<boolean>. When Face ID / fingerprint is this account's ONLY lock (no app PIN, no
 * password), Account › Security asks for it before switching it off or putting an app PIN in its place (fix batch 1,
 * F1): otherwise anyone holding the open app could swap the lock and then open Money with it. True at once when it is
 * not the only lock, and when the passkey cannot run in this browser at all (nobody could pass it here).
 */
export async function confirmFace({ accountId = password.currentId() } = {}) {
  if (!unlock.isEnabled(accountId) || pin.isSet() || password.isSet(accountId)) return true;
  const r = await unlock.unlock({ accountId });
  if (r.ok || r.code === 'frame' || r.code === 'unsupported') return true;
  toast(t(r.message || 'No problem. Nothing changed.'), { icon: 'info' });
  return false;
}
function askNoCode({ title, accountId }) {
  return new Promise(resolve => {
    const wantsPw = password.wanted(accountId);
    const body = `<p class="pin-step__lead">${esc(wantsPw ? t("Your balance and Whop card open with your password. You don't have one yet.") : t("Your balance and Whop card open with your app PIN. You don't have one yet."))}</p>`;
    const foot = `<button class="btn btn--gold btn--lg btn--block" type="button" data-set>${icon('lock')}<span>${esc(wantsPw ? t('Create my password') : t('Set my app PIN'))}</span></button>
      <button class="btn btn--quiet btn--block" type="button" data-none>${esc(t('Open without a code'))}</button>`;
    const s = openSheet({ title: t('Keep Money private'), eyebrow: t('Money'), body, foot, size: 'sm', className: 'pin-sheet mo-nocode', initialFocus: '[data-set]' });
    let next = null;
    s.foot.querySelector('[data-set]').addEventListener('click', () => { next = 'set'; s.close('set'); });
    s.foot.querySelector('[data-none]').addEventListener('click', () => { next = 'none'; s.close('none'); });
    s.closed.then(async () => {
      if (next === 'none') return resolve({ ok: true, how: 'none' });
      if (next !== 'set') return resolve(NO);
      const made = wantsPw ? await openPasswordCreate({ accountId }) : await openPinOn();
      if (!made) return resolve(NO);
      resolve(await askCode({ title, accountId }));               // the new code, once
    });
  });
}
function askNoStorage() {
  return new Promise(resolve => {
    let res = NO;
    const s = openSheet({ title: t('Money'), eyebrow: t('Keep Money private'), size: 'sm', className: 'pin-sheet mo-nocode', initialFocus: '[data-go]',
      body: `<p class="pin-step__lead">${esc(t("This browser can't keep a PIN (private browsing or blocked storage), so Money opens without one. The installed app always can."))}</p>`,
      foot: `<button class="btn btn--gold btn--lg btn--block" type="button" data-go>${esc(t('Continue'))}</button>` });
    s.foot.querySelector('[data-go]').addEventListener('click', () => { res = { ok: true, how: 'none' }; s.close('done'); });
    s.closed.then(() => resolve(res));
  });
}
