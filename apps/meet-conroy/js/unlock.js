// Meet Conroy · faster sign-in with Face ID, Touch ID, fingerprint or Windows Hello (CHANGES 0.9).
// A passkey on this device's platform authenticator (WebAuthn). Offered at the end of Welcome and in Account › Security.
//
//   import { support, enable, disable, isEnabled, unlock } from '../unlock.js';
//   const s = await support();   → { available, label: 'Face ID'|'Touch ID'|'fingerprint or face unlock'|'Windows Hello'|'screen lock',
//                                    reason: null|'frame'|'insecure'|'unsupported'|'no-authenticator', message }
//   if (!s.available) show(s.message)          // e.g. "Works in the installed app on your phone." (the claude.ai preview)
//   const r = await enable();     → { ok: true, label } | { ok: false, code: 'cancelled'|'frame'|'unsupported'|'error', message }
//   isEnabled() → boolean · disable() · await unlock() → { ok, code?, message? }
//
// When it is on, a calm lock screen shows once per app session, after the launch and before the app: the Conroy mark,
// "Welcome back", one gold "Unlock with Face ID" and "Use another way". Esc does not get past it; focus stays inside.
// Prototype honesty: the passkey is checked on this device only (the real app verifies it on the server, and the
// iPhone and Android apps use the system Face ID / BiometricPrompt). Storage: localStorage 'mc-unlock' (the credential
// id, never a secret), sessionStorage 'mc-unlocked' (this session is open).
import { trapFocus, esc } from './ui.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { active as activeBusiness } from './business.js';

const KEY = 'mc-unlock', SESSION = 'mc-unlocked';
const APP_MESSAGE = 'Works in the installed app on your phone.';

/* ------------------------------------------------------------------ helpers */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
function readRec() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.id ? v : null; } catch (e) { return null; } }
const framed = () => { try { return window.self !== window.top; } catch (e) { return true; } };
const inArtifact = () => { try { return !!(window.claude && typeof window.claude.use === 'function'); } catch (e) { return false; } };

/** What this device calls its unlock: 'Face ID', 'Touch ID', 'fingerprint or face unlock', 'Windows Hello', 'screen lock'. */
export function deviceLabel(ua = navigator.userAgent || '') {
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPod/.test(ua)) return 'Face ID';
  if (/iPad/.test(ua) || touchMac) return 'Face ID';
  if (/Macintosh|Mac OS X/.test(ua)) return 'Touch ID';
  if (/Android/i.test(ua)) return 'fingerprint or face unlock';
  if (/Windows/i.test(ua)) return 'Windows Hello';
  return 'screen lock';
}
/**
 * The label people see in the app (Welcome step 3 and Account › Security say the same thing): the device's own name for
 * its unlock, and "Face ID or fingerprint" where the device does not say (the generic 'screen lock').
 */
export const friendlyLabel = (label = deviceLabel()) => (label === 'screen lock' || !label ? 'Face ID or fingerprint' : label);
/** A label in the person's language for the screen: brand names (Face ID, Touch ID, Windows Hello) stay as they are. */
export const labelText = label => ({ 'Face ID or fingerprint': t('Face ID or fingerprint'), 'fingerprint or face unlock': t('fingerprint or face unlock'),
  'screen lock': t('screen lock') })[label] || label;
/** Can this page use passkeys at all? A frame (the claude.ai preview) has to be allowed publickey-credentials. */
function frameAllows() {
  if (!framed()) return true;
  try {
    const pp = document.permissionsPolicy || document.featurePolicy;
    if (pp && typeof pp.allowsFeature === 'function') return pp.allowsFeature('publickey-credentials-get') && pp.allowsFeature('publickey-credentials-create');
  } catch (e) {}
  return false;                                         // a frame we cannot ask: assume not
}

/** → { available, label, reason, message } */
export async function support() {
  const label = deviceLabel();
  const no = (reason, message = APP_MESSAGE) => ({ available: false, label, reason, message });
  if (typeof window === 'undefined' || !window.isSecureContext) return no('insecure');
  if (!window.PublicKeyCredential || !navigator.credentials || !navigator.credentials.create) return no('unsupported');
  if (inArtifact() || !frameAllows()) return no('frame');
  let ok = false;
  try { ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) {}
  if (!ok) return no('no-authenticator', label === 'screen lock'
    ? `This browser can't use a fingerprint, face or screen-lock check on this device. ${APP_MESSAGE}`
    : `This device has no ${label} set up for the browser. ${APP_MESSAGE}`);
  return { available: true, label, reason: null, message: '' };
}
/** True when unlock is switched on for this device. */
export const isEnabled = () => !!readRec();
/** True once this app session has been unlocked (or unlock is off). */
export function isUnlocked() { if (!isEnabled()) return true; try { return sessionStorage.getItem(SESSION) === '1'; } catch (e) { return false; } }
function markUnlocked() { try { sessionStorage.setItem(SESSION, '1'); } catch (e) {} }

function mapError(e) {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'AbortError') return { ok: false, code: 'cancelled', message: 'No problem. Nothing changed.' };
  if (n === 'SecurityError') return { ok: false, code: 'frame', message: APP_MESSAGE };
  if (n === 'NotSupportedError') return { ok: false, code: 'unsupported', message: APP_MESSAGE };
  if (n === 'InvalidStateError') return { ok: false, code: 'exists', message: 'This device already has a Meet Conroy passkey.' };
  return { ok: false, code: 'error', message: "That didn't work. Try again." };
}

/** Switch it on: makes a passkey on this device (the system asks for Face ID / fingerprint). */
export async function enable() {
  const s = await support();
  if (!s.available) return { ok: false, code: s.reason === 'frame' ? 'frame' : 'unsupported', message: s.message };
  try {
    const biz = activeBusiness();
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: rand(32), rp: { name: 'Meet Conroy' },
      user: { id: rand(16), name: 'meet-conroy', displayName: biz.owner || 'Meet Conroy' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60000, attestation: 'none',
    } });
    if (!cred) return { ok: false, code: 'cancelled', message: 'No problem. Nothing changed.' };
    try { localStorage.setItem(KEY, JSON.stringify({ id: b64u(cred.rawId), label: s.label, createdAt: new Date().toISOString() })); } catch (e) {}
    markUnlocked();
    document.dispatchEvent(new CustomEvent('mc:unlock', { detail: { enabled: true, label: s.label } }));
    return { ok: true, label: s.label };
  } catch (e) { return mapError(e); }
}
/** Switch it off on this device (the passkey itself stays in the phone's settings, unused). */
export function disable() {
  try { localStorage.removeItem(KEY); sessionStorage.removeItem(SESSION); } catch (e) {}
  document.dispatchEvent(new CustomEvent('mc:unlock', { detail: { enabled: false } }));
}
/** Ask for Face ID / fingerprint now. → { ok } (ok also when unlock is off) */
export async function unlock() {
  const rec = readRec(); if (!rec) return { ok: true };
  try {
    const a = await navigator.credentials.get({ publicKey: {
      challenge: rand(32), allowCredentials: [{ type: 'public-key', id: fromB64u(rec.id), transports: ['internal'] }],
      userVerification: 'required', timeout: 60000,
    } });
    if (!a || b64u(a.rawId) !== rec.id) return { ok: false, code: 'error', message: "That didn't work. Try again." };
    const flags = new Uint8Array(a.response.authenticatorData)[32];
    if (!(flags & 0x04)) return { ok: false, code: 'error', message: "That didn't work. Try again." };   // user verified
    markUnlocked();
    return { ok: true };
  } catch (e) { return mapError(e); }
}

/* ------------------------------------------------------------------ the lock screen (app.js calls showLock once at boot) */
const SHELL = ['app', 'tabbar', 'fab-mic'];
/**
 * showLock({ launch }) → Promise that resolves when the person is in. Does nothing (resolves at once) when unlock is off
 * or this session is already open. The launch plays first, over it; the lock never delays the launch.
 */
export function showLock({ launch = Promise.resolve() } = {}) {
  if (isUnlocked()) return Promise.resolve(true);
  const rec = readRec();
  const label = rec?.label || deviceLabel();
  const biz = activeBusiness();
  const el = document.createElement('div');
  el.className = 'lock';
  el.id = 'lock';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'lock-t');
  el.innerHTML = `
    <div class="ambient ambient--gold" aria-hidden="true"></div>
    <div class="lock__stage">
      <conroy-mark size="132"></conroy-mark>
      <h2 class="display display--h2 lock__title" id="lock-t"><span class="line">Welcome</span><span class="line gold">back.</span></h2>
      <p class="lock__biz" translate="no">${esc(biz.blank ? 'Meet Conroy' : biz.name)}</p>
      <div class="lock__actions">
        <button class="btn btn--gold btn--lg btn--block lock__go" type="button">${icon(label === 'Face ID' ? 'face-id' : 'fingerprint')}<span>${esc(label === 'screen lock' ? t('Unlock with your screen lock') : t('Unlock with {label}', { label: labelText(label) }))}</span></button>
        <button class="btn btn--quiet lock__other" type="button">Use another way</button>
      </div>
      <p class="lock__msg" role="status" aria-live="polite"></p>
      <div class="lock__alt card" hidden>
        <p>In the real app, this asks for your phone's passcode or your Meet Conroy password. This prototype has no password, so you can go straight in.</p>
        <button class="btn btn--solid btn--block" type="button" data-continue>Continue to the app</button>
      </div>
      <p class="lock__note">Prototype: your passkey is checked on this device only. The real app checks it on the server.</p>
    </div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add('is-locked');
  const shell = () => SHELL.map(i => document.getElementById(i)).concat([document.querySelector('.skip-link')]).filter(Boolean);
  const hold = () => shell().forEach(n => { n.inert = true; });
  hold();
  let release = () => {};
  const go = el.querySelector('.lock__go'), other = el.querySelector('.lock__other'), msg = el.querySelector('.lock__msg'), alt = el.querySelector('.lock__alt');
  const onKey = e => {
    if (e.key !== 'Escape' || document.documentElement.classList.contains('launch-on')) return;
    e.preventDefault(); e.stopPropagation();                 // Esc never gets past the lock
  };
  addEventListener('keydown', onKey, true);
  // the launch plays over the lock; when it is done, keep the app inert and focus the unlock button
  Promise.resolve(launch).then(() => { if (!el.isConnected) return; hold(); release = trapFocus(el, { initial: go }); });

  return new Promise(resolve => {
    const done = () => {
      markUnlocked();
      removeEventListener('keydown', onKey, true);
      release();
      el.querySelector('conroy-mark')?.success?.();
      el.classList.add('is-out');
      shell().forEach(n => { n.inert = false; });
      document.documentElement.classList.remove('is-locked');
      setTimeout(() => { el.remove(); const h = document.querySelector('#view h1'); (h || document.getElementById('view'))?.focus({ preventScroll: true }); resolve(true); },
        matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420);
    };
    go.addEventListener('click', async () => {
      go.disabled = true; msg.textContent = 'Checking…';
      const r = await unlock();
      go.disabled = false;
      if (r.ok) { msg.textContent = 'Unlocked.'; done(); }
      else msg.textContent = r.code === 'cancelled' ? 'No problem. Tap to try again, or use another way.' : r.code === 'frame' ? `${APP_MESSAGE} Use another way for now.` : r.message;
    });
    other.addEventListener('click', () => { alt.hidden = false; other.hidden = true; alt.querySelector('[data-continue]').focus(); });
    alt.querySelector('[data-continue]').addEventListener('click', done);
  });
}
