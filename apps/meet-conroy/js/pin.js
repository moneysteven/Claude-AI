// Meet Conroy · the app PIN (CHANGES 0.11): six digits asked every time the app opens, and again when the person comes
// back after the app was in the background longer than "Lock after"; "Forgot PIN?" changes it with a code sent by email.
// The PIN belongs to the account, not to a business: removing a business never touches it, and "Download all my data"
// never includes it. Face ID / fingerprint (js/unlock.js) is the quick way past the same lock. The lock screen and the
// number pad are js/lock.js.
//
//   import * as pin from '../pin.js';
//   pin.available()                    → false where this browser keeps nothing (private mode, blocked storage, no WebCrypto):
//                                        the PIN can't be switched on there, and the screens say so (nobody is ever locked out)
//   pin.isSet()                        → true when the PIN is on
//   pin.weak('123456')                 → null | 'length' | 'same' | 'run'   ·   pin.weakMessage(code) → the words to show
//   await pin.set('482916', { email }) → { ok } | { ok: false, code: 'weak'|'storage', message }
//   await pin.verify('482916')         → { ok } | { ok: false, left, waitUntil, blocked, fails }   (wrong tries are counted)
//   await pin.change(current, next)    → { ok } | the verify() answer for a wrong current PIN | the set() answer
//   await pin.turnOff(current)         → { ok } | the verify() answer
//   pin.getLockAfter() → ms · pin.setLockAfter(ms) · pin.LOCK_AFTER → [{ ms, label }]   (0 · 1 min (default) · 5 · 15 min)
//   pin.state()                        → { available, on, fails, left, waitUntil, blocked, lockAfter, email, hasEmail }
//   pin.email() · pin.accountEmail() · pin.setEmail(e) · pin.validEmail(e) · pin.masked('sam@gmail.com') → 's•••••@gmail.com'
//   await pin.sendCode({ previewLost }) → { ok, to, sentAt, expiresAt, resendAt, previewCode } | { ok: false, code: 'no-email'|'too-soon'|'storage', resendAt? }
//                                        previewLost (prototype only): this page can't show the last code's email (it
//                                        reloaded), so a new code goes at once instead of after the 30-second wait
//   await pin.checkCode('123456')      → { ok } | { ok: false, code: 'wrong'|'expired'|'used'|'none'|'too-many', left }
//   await pin.setAfterReset(newPin)    → { ok } (only right after checkCode() said ok, on this page) — wrong-try waits are cleared
//   pin.resetPending()                 → { sentAt, expiresAt, resendAt, tries } of the code waiting to be used, or null
//   pin.clearTries()                   → a Face ID / fingerprint unlock clears the wrong-PIN count and any wait, like the right PIN
//   pin.needsOwnEmail()                → true when the PIN is on but the reset email is missing or still the sample's demo address
//                                        while the person has their own business (Account › Security then asks for theirs)
//   pin.isOpen() · pin.markOpen() · pin.closeSession() · pin.needsLock()
//   pin.watchBackground(onLock)        → stop()   calls onLock() when the app should lock again after the background
//   document.addEventListener('mc:pin', e => e.detail)   // { on, what: 'set'|'changed'|'reset'|'off'|'fails'|'lockAfter'|'email'|'code' }
//
// Prototype storage (the real app keeps an Argon2id hash on the server and a device-bound copy, see CHANGES 0.11):
//   localStorage 'mc-pin'   { v, kdf, iter, salt, hash, lockAfter, fails, waitUntil, waitLen, email, setAt, reset? }
//                           PBKDF2-SHA-256 (WebCrypto), 210,000 rounds, a random 16-byte salt. Never the PIN itself.
//                           reset: { salt, hash, sentAt, expiresAt, tries, used } — the emailed code, hashed the same way.
//   sessionStorage 'mc-pin-open' (this app session is open) · 'mc-pin-bg' (when the app went to the background); page memory
//   stands in where sessionStorage throws. Read-modify-write of the record runs under navigator.locks where it exists, so
//   two tabs typing at the same moment count every wrong try.
import { DEMO } from './data.js';
import { list as businesses } from './business.js';

const KEY = 'mc-pin', OPEN = 'mc-pin-open', BG = 'mc-pin-bg';
const ITER = 210000, SALT_BYTES = 16, LEN = 6;
const MIN = 60 * 1000;
/** "Lock after": how long the app may sit in the background before the PIN is asked again. */
export const LOCK_AFTER = [
  { ms: 0, label: 'Immediately' },
  { ms: MIN, label: 'After 1 minute' },
  { ms: 5 * MIN, label: 'After 5 minutes' },
  { ms: 15 * MIN, label: 'After 15 minutes' },
];
const DEFAULT_LOCK_AFTER = MIN;
/** Wrong PINs in a row → how long the pad waits. After 20 only "Forgot PIN?" opens the app. Nothing is ever erased.
 *  js/password.js uses the same waits and limit for a CRM account's password. */
export const WAITS = [[5, 30 * 1000], [10, 5 * MIN], [15, 15 * MIN]];
export const BLOCK_AT = 20;
export const CODE_TTL = 15 * MIN, RESEND_AFTER = 30 * 1000, CODE_TRIES = 5;

/* ------------------------------------------------------------------ storage (never throws) */
const ls = () => { try { return window.localStorage; } catch (e) { return null; } };
const ss = () => { try { return window.sessionStorage; } catch (e) { return null; } };
function read() {
  try { const v = JSON.parse(ls()?.getItem(KEY) || 'null'); return v && v.hash && v.salt ? v : null; } catch (e) { return null; }
}
function write(rec) {
  try { const s = ls(); if (!s) return false; if (rec) s.setItem(KEY, sized(rec)); else s.removeItem(KEY); return true; } catch (e) { return false; }
}
/**
 * The record as kept: always the same length whatever its wrong-try count and wait (a "_pad" of spaces makes up the
 * difference), so counting a try or starting a wait never needs more room. With this site's storage full, a write of
 * the same length still goes through, so the waits hold (fix batch 1, F6: before, the 5th wrong PIN's wait couldn't be
 * written and every reopening of the pad was a fresh start). maxify(o) → o with every counter at its longest.
 * js/password.js keeps its record the same way.
 */
export const COUNTERS_MAX = Object.freeze({ fails: 99, waitUntil: 9999999999999, waitLen: 99999999 });
export function sized(obj, maxify = o => ({ ...o, ...COUNTERS_MAX })) {
  const { _pad, ...rest } = obj || {};
  const base = JSON.stringify(rest);
  const target = Math.ceil((JSON.stringify(maxify(rest)).length + 32) / 128) * 128;
  const n = target - base.length - 10;                       // {…,"_pad":"<n spaces>"} is base.length + 10 + n long
  return n > 0 && base.length > 2 ? JSON.stringify({ ...rest, _pad: ' '.repeat(n) }) : base;
}
// sessionStorage, with page memory as the stand-in where it throws (a browser setting): the session stays open across
// app switches on this page instead of locking after every one
const mem = new Map();
const sGet = k => { try { const v = ss()?.getItem(k); if (v != null) return v; } catch (e) {} return mem.has(k) ? mem.get(k) : null; };
const sSet = (k, v) => { mem.set(k, String(v)); try { ss()?.setItem(k, v); } catch (e) {} };
const sDel = k => { mem.delete(k); try { ss()?.removeItem(k); } catch (e) {} };
/** Run a read-modify-write of 'mc-pin' alone across tabs (navigator.locks), so no wrong try is lost. js/password.js
 *  runs its own record ('mc-pw') the same way under its own name. */
export async function exclusive(fn, name = 'mc-pin') {
  let locks = null; try { locks = navigator.locks; } catch (e) {}
  if (!locks?.request) return fn();
  let started = false;
  try { return await locks.request(name, () => { started = true; return fn(); }); }
  catch (e) { if (started) throw e; return fn(); }                 // no lock manager here (an opaque frame): carry on without
}
const emit = (what, extra = {}) => {
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:pin', { detail: { on: isSet(), what, ...extra } }));
};

/* ------------------------------------------------------------------ the hash: PBKDF2-SHA-256 via WebCrypto
   (exported for js/password.js, which uses the same hash with more rounds: 600,000) */
export const subtle = () => { try { return window.crypto?.subtle || null; } catch (e) { return null; } };
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));
export async function derive(secret, saltB64, iter = ITER) {
  const key = await subtle().importKey('raw', new TextEncoder().encode(String(secret)), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations: iter }, key, 256);
  return b64(bits);
}
/** compare two base64 strings without stopping at the first difference */
export function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export async function hashNew(secret, iter = ITER) { const salt = b64(randomBytes(SALT_BYTES)); return { salt, hash: await derive(secret, salt, iter) }; }
/** A 6-digit code from the secure random source, with no bias toward low codes ("Forgot PIN?", "Forgot password?"). */
export function randomCode() {
  let n; do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= 4294000000);
  return String(n % 1000000).padStart(6, '0');
}

/* ------------------------------------------------------------------ can this browser keep a PIN at all? */
let storageOK = null;
export function available() {
  if (storageOK == null) {
    try { const s = ls(); s.setItem('mc-pin-test', '1'); storageOK = s.getItem('mc-pin-test') === '1'; s.removeItem('mc-pin-test'); } catch (e) { storageOK = false; }
  }
  return storageOK && !!subtle() && typeof TextEncoder === 'function';
}
/** The words for "this browser can't keep a PIN" (shown in Welcome and Account). */
export const UNAVAILABLE_MESSAGE = 'This browser can’t keep a PIN (private browsing or blocked storage), so the app opens without one. The installed app always can.';

/* ------------------------------------------------------------------ the PIN */
export const isSet = () => !!read();
/** Why a PIN is too easy to guess: null when it is fine. */
export function weak(p) {
  const s = String(p ?? '');
  if (!new RegExp(`^\\d{${LEN}}$`).test(s)) return 'length';
  if (/^(\d)\1+$/.test(s)) return 'same';                                        // 111111
  const steps = [...s].slice(1).map((c, i) => (Number(c) - Number(s[i]) + 10) % 10);
  if (steps.every(d => d === 1) || steps.every(d => d === 9)) return 'run';      // 123456, 654321 (and 789012)
  return null;
}
export const WEAK_MESSAGES = {
  length: 'Your PIN needs 6 digits.',
  same: 'One digit six times is easy to guess. Pick another PIN.',
  run: 'Straight runs like 123456 are easy to guess. Pick another PIN.',   // not "A …": tools/extract_strings.js skips a literal that opens with a one-letter capital word
};
export const weakMessage = code => WEAK_MESSAGES[code] || '';

/** Switch the PIN on (or replace it). The email is where reset codes go (the account's own email when there is one). */
export async function set(p, { email } = {}) {
  const w = weak(p); if (w) return { ok: false, code: 'weak', reason: w, message: weakMessage(w) };
  if (!available()) return { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
  const old = read();
  const { salt, hash } = await hashNew(p);
  const rec = { v: 1, kdf: 'PBKDF2-SHA-256', iter: ITER, salt, hash,
    lockAfter: old?.lockAfter ?? DEFAULT_LOCK_AFTER, fails: 0, waitUntil: 0,
    // the account's own email stands in when none is typed (the sample's demo address); if the person later adds their
    // own business, needsOwnEmail() makes Account › Security ask for theirs, and "Forgot PIN?" is never a dead end meanwhile
    email: cleanEmail(email) || old?.email || accountEmail() || '', setAt: new Date().toISOString() };
  if (!write(rec)) return { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
  markOpen();
  emit(old ? 'changed' : 'set');
  return { ok: true };
}

/** The wait that goes with a number of wrong tries (0 when none). */
export const waitFor = fails => ([...WAITS].reverse().find(w => fails >= w[0]) || [0, 0])[1];
/**
 * A wait never runs longer than its own step (30 s · 5 min · 15 min): if the phone's clock was set back, the stored end
 * is pulled in to now + the step, and kept, so the countdown on screen and the words agree. → the fixed record to keep,
 * or null when nothing needs fixing (js/password.js uses it for its own records)
 */
export function steadyFix(rec, now = Date.now()) {
  if (!rec || !(rec.waitUntil > now)) return null;
  const len = rec.waitLen || waitFor(rec.fails || 0);
  if (!len || rec.waitUntil - now <= len) return null;
  return { ...rec, waitUntil: now + len, waitLen: len };
}
function steadyWait(rec, now = Date.now()) {
  const fixed = steadyFix(rec, now);
  if (!fixed) return rec;
  write(fixed);
  return fixed;
}
/** Where a record stands with wrong tries (no writing): { fails, blocked, waitUntil, left }. */
export function triesOf(rec, now = Date.now()) {
  const fails = rec?.fails || 0;
  const blocked = fails >= BLOCK_AT;
  const waitUntil = !blocked && rec?.waitUntil > now ? rec.waitUntil : 0;
  const next = [...WAITS.map(w => w[0]), BLOCK_AT].find(n => n > fails) ?? BLOCK_AT;
  return { fails, blocked, waitUntil, left: blocked ? 0 : next - fails };
}
/** Where the person stands with wrong tries. */
function tries(rec, now = Date.now()) { return triesOf(steadyWait(rec, now), now); }

/** Said when the wrong-try count can't be kept (the phone's storage is full): the PIN is not checked at all. */
export const FULL_MESSAGE = 'This phone is out of space. Make some room on it, then try again.';
/**
 * Check a PIN. Right: the session opens and the count resets. Wrong: counted, and after 5 / 10 / 15 the pad waits.
 * The try is counted BEFORE the PIN is checked (as if it were wrong, with its wait), and the count is reset only when it
 * is right. If that count can't be written (storage full), the PIN is not checked: { ok: false, code: 'storage' }. So
 * a full phone never gives extra tries: before, a wait that couldn't be written was lost and reopening the pad was a
 * fresh start (fix batch 1, F6).
 */
export function verify(p) {
  return exclusive(async () => {
    const rec = read();
    if (!rec) return { ok: true, off: true };
    const t0 = tries(rec);
    if (t0.blocked) return { ok: false, ...t0 };
    if (t0.waitUntil) return { ok: false, ...t0, waiting: true };
    const fails = (rec.fails || 0) + 1;
    const wait = WAITS.find(w => w[0] === fails);
    const counted = wait ? { ...rec, fails, waitUntil: Date.now() + wait[1], waitLen: wait[1] } : { ...rec, fails };
    if (!write(counted)) return { ok: false, code: 'storage', message: FULL_MESSAGE, ...t0 };
    const good = /^\d{6}$/.test(String(p)) && same(await derive(p, rec.salt, rec.iter || ITER), rec.hash);
    const cur = read() || counted;
    if (good) {
      write({ ...cur, fails: 0, waitUntil: 0, waitLen: 0 });       // smaller than what was just written, so it fits
      markOpen();
      return { ok: true };
    }
    emit('fails', { fails: cur.fails || fails });
    return { ok: false, ...tries(cur) };
  });
}
/** A Face ID / fingerprint unlock proves it is the owner, like the right PIN: the wrong-PIN count and any wait are cleared. */
export function clearTries() {
  const r = read();
  if (r && (r.fails || r.waitUntil)) { write({ ...r, fails: 0, waitUntil: 0, waitLen: 0 }); emit('fails', { fails: 0 }); }
}
/** Change the PIN: the current one first. */
export async function change(current, next) {
  const w = weak(next); if (w) return { ok: false, code: 'weak', reason: w, message: weakMessage(w) };
  const v = await verify(current);
  if (!v.ok) return v;
  return set(next);
}
/** Switch the PIN off: needs the current PIN. Removes the stored hash, the reset code and the session flags. */
export async function turnOff(current) {
  const v = await verify(current);
  if (!v.ok || v.off) return v;
  write(null); sDel(OPEN); sDel(BG); resetGrant = 0;
  emit('off');
  return { ok: true };
}
/** Everything a screen needs to paint. */
export function state() {
  const rec = read();
  return { available: available(), on: !!rec, ...tries(rec), lockAfter: getLockAfter(), email: email(), hasEmail: !!email() };
}

/* ------------------------------------------------------------------ Lock after */
export function getLockAfter() {
  const v = read()?.lockAfter;
  return LOCK_AFTER.some(o => o.ms === v) ? v : DEFAULT_LOCK_AFTER;
}
export function setLockAfter(ms) {
  const rec = read(); if (!rec || !LOCK_AFTER.some(o => o.ms === ms)) return false;
  write({ ...rec, lockAfter: ms }); emit('lockAfter', { lockAfter: ms });
  return true;
}

/* ------------------------------------------------------------------ the email for resets */
export const cleanEmail = e => String(e ?? '').trim().slice(0, 200);
export const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(e));
/** The account's own email: the sample account has one (js/data.js); a person's own new business has none in this prototype. */
export function accountEmail() {
  try { return businesses().some(p => !p.sample) ? '' : (DEMO.account?.email || ''); } catch (e) { return ''; }
}
/** Where reset codes go: the one kept with the PIN (typed by the person), else the account's own. */
export const email = () => read()?.email || accountEmail();
/**
 * True when the person should give their own email for PIN resets: the PIN is on and there is no email, or the codes
 * would go to the sample account's demo address although the person now has their own business.
 */
export function needsOwnEmail() {
  const rec = read(); if (!rec) return false;
  const e = email(), demo = DEMO.account?.email || '';
  let own = false; try { own = businesses().some(p => !p.sample); } catch (e2) {}
  return !e || (own && !!demo && e.toLowerCase() === demo.toLowerCase());
}
export function setEmail(e) {
  const rec = read(); if (!rec || !validEmail(e)) return false;
  write({ ...rec, email: cleanEmail(e) }); emit('email');
  return true;
}
/** 'sam.brown@gmail.com' → 's•••••@gmail.com' */
export function masked(e = email()) {
  const s = cleanEmail(e); const at = s.lastIndexOf('@');
  if (at < 1) return s ? `${s[0]}•••••` : '';
  return `${s[0]}•••••${s.slice(at)}`;
}

/* ------------------------------------------------------------------ "Forgot PIN?": a code by email */
let resetGrant = 0;                                  // a checked code lets setAfterReset() run until this time (this page only)
/** Make a 6-digit code, keep only its hash (15 minutes, single use). The preview shows previewCode in its "Preview inbox". */
export function sendCode({ previewLost = false } = {}) { return exclusive(() => sendCodeNow(previewLost)); }
async function sendCodeNow(previewLost) {
  const rec = read();
  if (!rec) return { ok: false, code: 'off' };
  const to = email();
  if (!to) return { ok: false, code: 'no-email' };
  const now = Date.now();
  const r0 = rec.reset;
  // the 30-second wait between emails; the preview skips it when the last email can't be shown on this page any more
  // (the real app's email stays in the inbox, so there it never needs to)
  if (r0 && !r0.used && !previewLost && now < (r0.sentAt || 0) + RESEND_AFTER) return { ok: false, code: 'too-soon', resendAt: r0.sentAt + RESEND_AFTER };
  const code = randomCode();
  const { salt, hash } = await hashNew(code);
  const reset = { salt, hash, sentAt: now, expiresAt: now + CODE_TTL, tries: 0, used: false };
  if (!write({ ...(read() || rec), reset })) return { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
  resetGrant = 0;
  emit('code');
  return { ok: true, to, sentAt: now, expiresAt: reset.expiresAt, resendAt: now + RESEND_AFTER, previewCode: code };
}
/** The code waiting to be used (or null). */
export function resetPending() {
  const r = read()?.reset; if (!r || r.used) return null;
  return { sentAt: r.sentAt, expiresAt: r.expiresAt, resendAt: r.sentAt + RESEND_AFTER, tries: r.tries || 0, expired: Date.now() > r.expiresAt };
}
/** Check the emailed code. Five wrong codes: a new one must be sent. */
export function checkCode(code) { return exclusive(() => checkCodeNow(code)); }
async function checkCodeNow(code) {
  const rec = read(); const r = rec?.reset;
  if (!r) return { ok: false, code: 'none' };
  if (r.used) return { ok: false, code: 'used' };
  if (Date.now() > r.expiresAt) return { ok: false, code: 'expired' };
  if ((r.tries || 0) >= CODE_TRIES) return { ok: false, code: 'too-many', left: 0 };
  const good = /^\d{6}$/.test(String(code)) && same(await derive(code, r.salt), r.hash);
  const cur = read() || rec;
  if (!cur.reset || cur.reset.salt !== r.salt) return { ok: false, code: 'used' };      // a newer code was sent meanwhile
  if (good) {
    write({ ...cur, reset: { ...cur.reset, used: true, usedAt: Date.now() } });
    resetGrant = Date.now() + CODE_TTL;
    return { ok: true };
  }
  const t = (cur.reset.tries || 0) + 1;
  write({ ...cur, reset: { ...cur.reset, tries: t } });
  return { ok: false, code: t >= CODE_TRIES ? 'too-many' : 'wrong', left: Math.max(0, CODE_TRIES - t) };
}
/** After a good code: the new PIN. Clears the wrong-try count and waits, and opens the app. */
export async function setAfterReset(next) {
  if (!(resetGrant > Date.now())) return { ok: false, code: 'expired' };
  const w = weak(next); if (w) return { ok: false, code: 'weak', reason: w, message: weakMessage(w) };
  const rec = read(); if (!rec) return { ok: false, code: 'off' };
  const { salt, hash } = await hashNew(next);
  const { reset, ...keep } = read() || rec;
  if (!write({ ...keep, salt, hash, iter: ITER, fails: 0, waitUntil: 0, waitLen: 0, setAt: new Date().toISOString() })) return { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
  resetGrant = 0;
  markOpen();
  emit('reset');
  return { ok: true };
}

/* ------------------------------------------------------------------ the app session and the background */
let hiddenAt = 0;                                   // performance.now() when this page went to the background (a clock nobody sets back)
export const isOpen = () => sGet(OPEN) === '1';
export function markOpen() { sSet(OPEN, '1'); sDel(BG); hiddenAt = 0; }
export function closeSession() { sDel(OPEN); sDel(BG); hiddenAt = 0; }
/**
 * True when the lock should show now: the PIN is on and this session is not open (or it sat in the background too
 * long). Time running backwards (the phone's date set back while the app was away) locks: it fails closed. On the same
 * page the steady performance clock counts too, so setting the date back never shortens the time away.
 */
export function needsLock() {
  if (!isSet()) return false;
  if (!isOpen()) return true;
  const bg = Number(sGet(BG)) || 0;
  if (!bg) return false;
  const wall = Date.now() - bg;
  const gone = hiddenAt ? Math.max(wall, performance.now() - hiddenAt) : wall;
  if (wall < 0 || gone >= getLockAfter()) { closeSession(); return true; }
  return false;
}
/**
 * Lock again after the background (CHANGES 0.11 "Lock after"). The time the app was hidden is kept in sessionStorage,
 * so a reload or a page the browser froze still counts it. "Immediately" locks as the app goes to the background, so
 * the phone's app switcher never shows the business behind it.
 */
export function watchBackground(onLock) {
  const on = () => {
    if (!isSet()) return;
    if (document.visibilityState === 'hidden') {
      if (!isOpen()) return;
      sSet(BG, String(Date.now())); hiddenAt = performance.now();
      if (getLockAfter() === 0) { closeSession(); onLock('hidden'); }
    } else if (needsLock()) onLock('back');
    else { sDel(BG); hiddenAt = 0; }
  };
  document.addEventListener('visibilitychange', on);
  addEventListener('pageshow', on);
  return () => { document.removeEventListener('visibilitychange', on); removeEventListener('pageshow', on); };
}
