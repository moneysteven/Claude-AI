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
// The lock screen lives in js/lock.js (one lock for the app PIN, Face ID / fingerprint, or both, CHANGES 0.11). When only
// this is on, it shows once per app session, after the launch and before the app: the Conroy mark, "Welcome back", one
// gold "Unlock with Face ID" and "Use another way". When the app PIN (js/pin.js) is on too, this is the Face ID /
// fingerprint key on the PIN pad: the quick way past the same lock. Esc does not get past it; focus stays inside.
// Prototype honesty: the passkey is checked on this device only (the real app verifies it on the server, and the
// iPhone and Android apps use the system Face ID / BiometricPrompt). Storage: localStorage 'mc-unlock' (the credential
// id and the accounts it opens, never a secret), sessionStorage 'mc-unlocked' (the accounts opened with it, or with
// their own lock, in this session).
//   enabledLabel() → the label saved when it was switched on · isUnlocked() · markUnlocked() (js/lock.js uses these)
//
// ONE PASSKEY, BOUND TO THE ACCOUNTS THAT SWITCHED IT ON (docs/CHANGES-2026-12-13.md "Password for CRM accounts", "Face ID
// and fingerprint with several accounts"). On a shared computer the system's Face ID / Windows Hello check belongs to
// whoever is signed in to the computer, so a passkey must never open an account that did not switch it on itself:
//   · 'mc-unlock' is { id, label, createdAt, accounts: [accountId…] }. isEnabled(accountId) is true only for an account in
//     that list; the lock offers Face ID / fingerprint only to those accounts, and unlock(accountId) refuses the others.
//   · enable() adds the account in use (the first time it makes the passkey; after that the system checks the person
//     with the same passkey). Account › Security asks for that account's own lock first (js/lock.js confirmLock: the
//     password for a CRM account; the PIN when another account on this device uses a password).
//   · disable() takes the account in use off the list (the record goes when the list is empty).
//   · A record made before accounts were bound (no list) opens only accounts that use no password, as it always did
//     (the PIN is the device's), never a CRM account.
//   · 'mc-unlocked' is the list of accounts opened in this session, like 'mc-pw-open'.
import { t } from './i18n.js';
import { active as activeBusiness } from './business.js';
import * as accounts from './accounts.js';
import { uses as usesPassword } from './password.js';

const KEY = 'mc-unlock', SESSION = 'mc-unlocked';
const currentId = () => { try { return accounts.current().id; } catch (e) { return accounts.FIRST_ID; } };
export const APP_MESSAGE = 'Works in the installed app on your phone.';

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
/** Does this record open this account? (A record from before accounts were bound: only accounts with no password.) */
function opens(rec, id) {
  if (!rec) return false;
  if (Array.isArray(rec.accounts)) return rec.accounts.includes(id);
  try { return !usesPassword(id); } catch (e) { return false; }
}
/** True when unlock is switched on for this account (default: the account in use) on this device. */
export const isEnabled = (id = currentId()) => opens(readRec(), id);
/** True when this device has a passkey for any account (Account › Security says it is on for another account). */
export const deviceHasPasskey = () => !!readRec();
function sessionIds() {
  try { const v = JSON.parse(sessionStorage.getItem(SESSION) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch (e) { return []; }
}
/** True once this app session has opened the account (or unlock is off for it). */
export function isUnlocked(id = currentId()) { if (!isEnabled(id)) return true; return sessionIds().includes(id); }
export function markUnlocked(id = currentId()) {
  try { const s = new Set(sessionIds()); s.add(id); sessionStorage.setItem(SESSION, JSON.stringify([...s])); } catch (e) {}
}
/** The device label saved when unlock was switched on ('Face ID', 'Touch ID', …), or this device's own. */
export const enabledLabel = () => readRec()?.label || deviceLabel();

function mapError(e) {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'AbortError') return { ok: false, code: 'cancelled', message: 'No problem. Nothing changed.' };
  if (n === 'SecurityError') return { ok: false, code: 'frame', message: APP_MESSAGE };
  if (n === 'NotSupportedError') return { ok: false, code: 'unsupported', message: APP_MESSAGE };
  if (n === 'InvalidStateError') return { ok: false, code: 'exists', message: 'This device already has a Meet Conroy passkey.' };
  return { ok: false, code: 'error', message: "That didn't work. Try again." };
}

/** Switch it on for the account in use: makes a passkey on this device the first time (the system asks for Face ID /
 *  fingerprint), or checks the person with the passkey this device already has, and adds the account to its list. */
export async function enable({ accountId = currentId() } = {}) {
  const s = await support();
  if (!s.available) return { ok: false, code: s.reason === 'frame' ? 'frame' : 'unsupported', message: s.message };
  const have = readRec();
  if (have) {
    const r = await assert(have);
    if (!r.ok) return r;
    const list = Array.isArray(have.accounts) ? have.accounts : [];
    writeRec({ ...have, accounts: [...new Set([...list, accountId])] });
    markUnlocked(accountId);
    document.dispatchEvent(new CustomEvent('mc:unlock', { detail: { enabled: true, label: have.label, accountId } }));
    return { ok: true, label: have.label || s.label };
  }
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
    writeRec({ id: b64u(cred.rawId), label: s.label, createdAt: new Date().toISOString(), accounts: [accountId] });
    markUnlocked(accountId);
    document.dispatchEvent(new CustomEvent('mc:unlock', { detail: { enabled: true, label: s.label, accountId } }));
    return { ok: true, label: s.label };
  } catch (e) { return mapError(e); }
}
function writeRec(rec) { try { if (rec) localStorage.setItem(KEY, JSON.stringify(rec)); else localStorage.removeItem(KEY); } catch (e) {} }
/** Switch it off for the account in use (the record goes with the last account; the passkey itself stays in the
 *  phone's settings, unused). A record from before accounts were bound becomes the list of the other accounts it opened. */
export function disable({ accountId = currentId() } = {}) {
  const rec = readRec();
  if (rec) {
    const list = Array.isArray(rec.accounts) ? rec.accounts : accounts.list().map(a => a.id).filter(id => opens(rec, id));
    const left = list.filter(id => id !== accountId);
    writeRec(left.length ? { ...rec, accounts: left } : null);
  }
  try { sessionStorage.setItem(SESSION, JSON.stringify(sessionIds().filter(id => id !== accountId))); } catch (e) {}
  document.dispatchEvent(new CustomEvent('mc:unlock', { detail: { enabled: false, accountId } }));
}
/** Ask for Face ID / fingerprint now, for this account (default: the one in use). → { ok } (ok also when unlock is off
 *  for every account). An account the passkey was not switched on for is refused: it has its own lock. */
export async function unlock({ accountId = currentId() } = {}) {
  const rec = readRec(); if (!rec) return { ok: true };
  if (!opens(rec, accountId)) return { ok: false, code: 'not-this-account', message: "That didn't work. Try again." };
  const r = await assert(rec);
  if (r.ok) markUnlocked(accountId);
  return r;
}
/** The system's Face ID / fingerprint check with this device's passkey. → { ok } */
async function assert(rec) {
  try {
    const a = await navigator.credentials.get({ publicKey: {
      challenge: rand(32), allowCredentials: [{ type: 'public-key', id: fromB64u(rec.id), transports: ['internal'] }],
      userVerification: 'required', timeout: 60000,
    } });
    if (!a || b64u(a.rawId) !== rec.id) return { ok: false, code: 'error', message: "That didn't work. Try again." };
    const flags = new Uint8Array(a.response.authenticatorData)[32];
    if (!(flags & 0x04)) return { ok: false, code: 'error', message: "That didn't work. Try again." };   // user verified
    return { ok: true };
  } catch (e) { return mapError(e); }
}
