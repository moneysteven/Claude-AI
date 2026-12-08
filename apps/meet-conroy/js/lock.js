// Meet Conroy · the lock screen and the PIN pad (CHANGES 0.9 + 0.11). One lock for three cases:
//   · the app PIN only        → "Welcome back.", the business name, "Enter your PIN", six dots, the number pad, "Forgot PIN?"
//   · Face ID / fingerprint only (0.9, unchanged) → one gold "Unlock with Face ID" and "Use another way"
//   · both                    → the PIN pad, with the Face ID / fingerprint key bottom-left: the quick way past the same lock
// The app behind it is inert and hidden; Esc and the back gesture never get past it; focus stays inside; a physical
// keyboard types digits and Backspace. The PIN itself lives in js/pin.js, the passkey in js/unlock.js.
//
//   import { showLock, pinPad, pinChooser, openForgot, openPinOn, openPinOff, openPinChange } from './lock.js';
//   showLock({ launch })     → Promise that resolves when the person is in (at once when no lock is needed). Idempotent:
//                              app.js calls it at boot and again when the app comes back from the background.
//   pinPad({ label, bio, size }) → a number pad: { el, value, state, onFull, clear(), setLabel(textOrFn), say(text, tone),
//                              reject(msg), busy(on), wait(until, { onEnd }), block(msg), success(), handleKey(e), refresh(), destroy() }
//   pinChooser(pad, { first, again, onStep, onDone }) → { step, back(), relabel() }   "Create your app PIN" → "Type it again"
//   afterWrong(pad, r)       → paints a wrong pin.verify() answer: "{n} tries left", a wait with its countdown, or blocked
//   openForgot({ top })      → Promise<boolean>  the "Forgot PIN?" sheet: email a code → "Check your email" → a new PIN
//   openPinOn() · openPinOff() · openPinChange() → Promise<boolean>   the Account › Security › App PIN sheets
//   pinEmailField(id)        → HTML for "Your email, for PIN resets" (Welcome and Account use it when there is no email)
// Prototype honesty: no email is sent (a "Preview inbox" card shows the email as it would look), and the PIN and
// passkey are checked on this device only. The real app checks them on the server (CHANGES 0.11).
import * as pin from './pin.js';
import * as unlock from './unlock.js';
import { trapFocus, focusables, esc, openSheet, haptic, toast, reduceMotion } from './ui.js';
import { icon } from './icons.js';
import { t, getLang, ready as langReady } from './i18n.js';
import { active as activeBusiness } from './business.js';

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
const bioInfo = () => {
  if (!unlock.isEnabled()) return null;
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
     * While the PIN is checked (PBKDF2 takes a moment): the dots pulse at once (a calm "Checking…" state), and the word
     * "Checking…" joins them when the check takes longer than a blink, so a fast phone shows no flash. Presses still
     * show; input waits.
     */
    busy(on) {
      if (state === 'wait' || state === 'block') return;
      state = on ? 'busy' : 'idle';
      el.classList.toggle('is-busy', !!on);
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

/* ================================================================== the lock screen */
const NOT_HELD = new Set(['lock', 'launch', 'sheet-root']);          // body children the lock never holds (sheets are held one by one)
const QUIET_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT']);
const SHELL_BEHIND_SHEETS = ['app', 'tabbar', 'fab-mic'];          // what an open sheet keeps inert (as js/ui.js openSheet does)
let current = null;

/**
 * showLock({ launch }) → Promise that resolves when the person is in. Resolves at once when no lock is needed: the PIN
 * is off and Face ID / fingerprint is off (or this session is already open). The launch plays first, over the lock.
 */
export function showLock({ launch = Promise.resolve() } = {}) {
  // a lock that is still fading out may already be stale ("Lock after: Immediately" and the app went away during the
  // fade): once it is gone, lock again if the session closed meanwhile
  if (current) return current.then(ok => (pin.isSet() && pin.needsLock() ? showLock() : ok));
  const pinOn = pin.isSet();
  if (pinOn ? !pin.needsLock() : unlock.isUnlocked()) return Promise.resolve(true);
  current = (pinOn ? pinLock : faceLock)({ launch }).finally(() => { current = null; });
  return current;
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

  const finish = () => new Promise(res => {
    removeEventListener('keydown', onKey, true);
    watcher.disconnect();
    document.removeEventListener('focusin', onFocusIn, true);
    release();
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
  return { el, finish };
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
  return new Promise(resolve => {
    const done = async () => { pin.clearTries(); unlock.markUnlocked(); await finish(); resolve(true); };
    go.addEventListener('click', async () => {
      go.disabled = true; msg.textContent = t('Checking…');
      const r = await unlock.unlock();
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
  const bio = bioInfo();
  const pad = pinPad({ label: () => t('Enter your PIN'), bio });
  const { el, finish } = mountLock({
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
      <p class="lock__note">${esc(bio ? t('Prototype: your PIN and passkey are checked on this device only. The real app checks them on the server.')
        : t('Prototype: your PIN is checked on this device only. The real app checks it on the server.'))}</p>
    </div>`,
  });
  el.querySelector('[data-pad]').appendChild(pad.el);
  const forgot = el.querySelector('[data-forgot]');
  const onLang = () => { pad.refresh(); el.querySelector('#lock-t').innerHTML = welcomeBack(); };
  langReady().then(onLang);                                               // the dictionary may load after the lock is up
  document.addEventListener('mc:lang', onLang);

  return new Promise(resolve => {
    let finished = false;
    const done = async ({ changed = false } = {}) => {
      if (finished) return; finished = true;
      document.removeEventListener('mc:lang', onLang);
      pin.clearTries();                                // a Face ID / fingerprint unlock clears the wrong-PIN count, like the right PIN
      pin.markOpen(); unlock.markUnlocked();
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
      if (!waiting()) pad.say(t('Checking…'));
      const r = await unlock.unlock();
      if (!el.isConnected || finished) return;
      if (r.ok) { done(); return; }
      if (!waiting()) pad.say(r.code === 'cancelled' ? t('No problem. Type your PIN, or try again.')
        : r.code === 'frame' ? `${t(unlock.APP_MESSAGE)} ${t('Type your PIN for now.')}` : t(r.message));
    };
    forgot.addEventListener('click', async () => {
      const changed = await openForgot({ top: true });
      if (changed && el.isConnected) done({ changed: true });
    });
  });
}

/** "PIN changed." with a look at the second email ("Your Meet Conroy PIN was changed…") the real app sends. */
function pinChangedToast(text) {
  toast(text, { tone: 'success', duration: 6500, action: { label: t('See the email'), onClick: showChangedEmail } });
}
function showChangedEmail() {
  const to = pin.masked();
  openSheet({
    title: t('Preview inbox'), size: 'sm', className: 'pin-sheet',
    body: `<div class="pin-flow">${inboxHTML({
      to, subject: t('Your Meet Conroy PIN was changed'),
      body: `<p>${esc(t("Your Meet Conroy PIN was changed. If this wasn't you, reply to this email."))}</p>`,
    })}</div>`,
  });
}

/* ================================================================== "Forgot PIN?": a code by email */
let lastPreview = null;                     // { code, sentAt } of the last code this page "sent", for the Preview inbox
/** The code the Preview inbox can show for the pending reset (only if this page sent it), else ''. */
const previewFor = p => (lastPreview && p && lastPreview.sentAt === p.sentAt ? lastPreview.code : '');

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
 * openForgot({ top }) → Promise<boolean> (true once a new PIN is set). top: true when it opens over the lock screen.
 *   1 "Change your PIN by email" · "We'll send a code to s•••••@gmail.com." · gold "Email me a code"
 *   2 "Check your email": six code boxes (paste works), "The code works for 15 minutes.", "Send it again" after 30 s;
 *     a Preview inbox card shows the email (its "Change my PIN" button goes straight to step 3)
 *   3 "Choose a new PIN" → "Type it again" → done
 */
export function openForgot({ top = false } = {}) {
  return new Promise(resolve => {
    const body = document.createElement('div');
    body.className = 'pin-flow';
    clearToasts();
    const s = openSheet({ title: t('Change your PIN by email'), eyebrow: t('Forgot PIN?'), body, size: 'sm', className: `pin-sheet${top ? ' pin-sheet--top' : ''}` });
    const titleEl = s.sheet.querySelector('.sheet__title');
    const toTop = () => { s.body.scrollTop = 0; };                  // each step starts at its top (the last one may have been scrolled)
    let result = false, pad = null, tick = 0;
    const stop = () => { clearInterval(tick); tick = 0; pad?.destroy(); pad = null; };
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
      const to = pin.email(), m = pin.masked(to);
      setTitle(t('Change your PIN by email'));
      body.innerHTML = to ? `
        <div class="pin-step">
          <span class="pin-step__icon" aria-hidden="true">${icon('mail', { size: 28 })}</span>
          <p class="pin-step__lead">${withEmail(t("We'll send a code to {email}.", { email: m }), m)}</p>
          <p class="pin__msg" role="status" aria-live="polite">${esc(note)}</p>
          <button class="btn btn--gold btn--lg btn--block" type="button" data-send>${icon('mail')}<span>Email me a code</span></button>
        </div>` : `
        <div class="pin-step">
          <span class="pin-step__icon" aria-hidden="true">${icon('mail', { size: 28 })}</span>
          <p class="pin-step__lead">There is no email for PIN resets on this device, so a code can't be sent.</p>
          <p class="pin-step__small">The real app sends the code to your sign-in email.</p>
        </div>`;
      toTop();
      const send = body.querySelector('[data-send]');
      send?.addEventListener('click', async () => {
        send.setAttribute('aria-busy', 'true'); send.classList.add('is-busy');
        let r = await pin.sendCode();
        // a code is waiting, but its email can't be shown on this page (it reloaded): the preview sends a new one at
        // once, so the Preview inbox always has the newest code (the real app's email would still be in the inbox)
        if (r.code === 'too-soon' && !previewFor(pin.resetPending())) r = await pin.sendCode({ previewLost: true });
        send.removeAttribute('aria-busy'); send.classList.remove('is-busy');
        if (r.ok) { lastPreview = { code: r.previewCode, sentAt: r.sentAt }; code(); return; }
        if (r.code === 'too-soon') { code(); return; }
        body.querySelector('.pin__msg').textContent = r.code === 'no-email' ? t("There is no email for PIN resets on this device, so a code can't be sent.") : t("That didn't work. Try again.");
      });
      focusIn('[data-send]');
    }

    /* 2 · check your email */
    function code({ note = '' } = {}) {
      stop();
      const m = pin.masked();
      const p = pin.resetPending();
      const preview = previewFor(p);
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
          to: m, subject: t('Change your Meet Conroy PIN'),
          body: `<p>${esc(t('Here is your code. It works for 15 minutes.'))}</p>
            <p class="pin-inbox__code" dir="ltr" translate="no">${preview.slice(0, 3)} ${preview.slice(3)}</p>
            <button class="btn btn--gold btn--sm pin-inbox__go" type="button" data-change>Change my PIN</button>
            <p class="pin-inbox__small">${esc(t("Didn't ask for this? Ignore this email. Your PIN stays the same."))}</p>`,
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
        checking = true; group.classList.add('is-busy'); msg.textContent = t('Checking…'); delete msg.dataset.tone;
        const r = await pin.checkCode(v);
        checking = false; group.classList.remove('is-busy');
        if (!body.isConnected) return;
        if (r.ok) { choose(); return; }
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
        const pend = pin.resetPending();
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
        const r = await pin.sendCode({ previewLost: lost });
        if (r.ok) { lastPreview = { code: r.previewCode, sentAt: r.sentAt }; code({ note: t('We sent a new code. Use the newest email.') }); }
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

    const pend = pin.resetPending();
    if (pend && !pend.expired && previewFor(pend)) code(); else ask();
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
