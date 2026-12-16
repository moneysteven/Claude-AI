// Meet Conroy · the password for a CRM account (docs/CHANGES-2026-12-13.md "Password for CRM accounts").
// The owner: "for the CRM system mainly person will be using a computer to operate it so remove the pin and have them
// create a password with their keyboard". A CRM-only account (Welcome's "I only want the CRM" path: a business with
// kind 'crm') is protected with a password typed on a keyboard instead of the six-digit app PIN. Every other account
// keeps the PIN (js/pin.js) exactly as before. The lock screen, the password box and the password sheets are js/lock.js.
//
// WHICH LOCK AN ACCOUNT USES (one device, one or more accounts, js/accounts.js)
//   · The app PIN belongs to the device, as before: one PIN for every account on this device that uses a PIN.
//   · A password belongs to ONE account. wanted(accountId) is true when the account has a CRM-only business, or was
//     opened as a CRM account ("Open another account" → "I only want the CRM"). An account with both a CRM-only business
//     and a normal business uses the password too: the stronger lock wins, and its PIN controls are hidden.
//   · Once an account has a password it keeps it as its lock (uses()), even if its CRM business is removed later:
//     removing a business never touches the password. There is no "turn off": the CRM always asks for a password.
//   · The lock asks for the lock of the account in use (js/lock.js lockKind()): its password when it has one, else the
//     PIN, else Face ID / fingerprint only, else nothing. Switching to another account (Account › Accounts, the business
//     switcher) asks for that account's own lock, unless it was already opened in this app session. So a PIN that opens
//     the device never opens a CRM account: that takes the CRM account's password.
//   · Welcome's CRM path ends on "Create your password" for the account the CRM goes into whenever that account has no
//     password yet: the first run, "Open another account" (the new account) and "Add a business" (an account that so
//     far used the PIN). Never on the Skip path.
//   · "Open another account" with an email that already has an account here: Welcome switches to that account and its
//     own lock shows first (its password, or the device PIN); nothing is added to it and no password is set on it
//     until it is open. Welcome never sets or replaces the password of an account it did not just make or that is not
//     the one in use, opened with its own lock (and never one that already has a password: Change password does that).
//   · An account that should use a password but has none (this browser keeps nothing, or a CRM account made before
//     passwords) keeps the PIN if one is on; Account › Security asks for a password. Nobody is ever locked out.
//   · Face ID / fingerprint (js/unlock.js) is bound to the accounts that switched it on themselves: it is the quick way
//     past THAT account's lock only, never another account's. Switching it on asks for the account's own lock first.
//   · Each account keeps its own "Lock after", also while another account is in use (watchBackground below).
//   · The lock offers "Use another account" when this device has more than one: it switches, and asks for that
//     account's own lock. "Download all my data" holds the account in use only (js/views/my-data.js).
//
//   import * as password from '../password.js';
//   password.MIN (15) · password.MAX (128)
//   password.rules(pw, { names })        → { length, len: 'ok'|'short'|'long', name, common, problem, ok }   (the live checklist)
//   password.problem(pw, { names })      → null | 'too_short' | 'too_long' | 'contains_name' | 'common'
//   password.problemMessage(code)        → the words to show
//   password.available()                 → false where this browser keeps nothing (the lock can't be switched on; say so:
//                                          password.UNAVAILABLE_MESSAGE)
//   password.wanted(accountId?) · password.isSet(accountId?) · password.uses(accountId?) (wanted or set: Account shows
//   the password, not the PIN) · password.namesFor(accountId?)   (default: the account in use)
//   await password.prepare(pw, { names }) → { ok, rec } | { ok: false, code: 'weak'|'storage', reason, message }   (the hash only)
//   password.store(prepared, { accountId, email }) → true | false   (writes it; this session counts as opened)
//   await password.set(pw, { accountId, email, names }) → prepare + store → { ok } | { ok: false, … }
//   await password.verify(pw, { accountId }) → { ok } | { ok: false, left, waitUntil, blocked, fails }   (the PIN's waits:
//                                          5 wrong → 30 s · 10 → 5 min · 15 → 15 min · 20 → only "Forgot password?")
//   await password.change(current, next, { accountId, names }) → { ok } | the verify() answer | { ok: false, code: 'weak' … }
//   password.state(accountId?)           → { available, wanted, on, fails, left, waitUntil, blocked, lockAfter, email, hasEmail }
//   password.getLockAfter(id?) · password.setLockAfter(ms, id?) · password.LOCK_AFTER (the PIN's choices; default 5 minutes)
//   password.email(id?) · password.setEmail(e, id?) · password.masked(e) · password.validEmail(e)
//   await password.sendCode({ previewLost, accountId }) · password.resetPending(id?) · await password.checkCode(code, { accountId })
//   await password.setAfterReset(next, { accountId, names })   ("Forgot password?": the PIN's emailed-code flow, same rules)
//   password.clearTries(id?) · password.isOpen(id?) · password.markOpen(id?) · password.close(id?) · password.closeSession()
//   password.closeExpired() → [ids closed] · password.needsLock(id?)
//   password.watchBackground(onLock)     → stop()   (js/lock.js watchLock() runs it next to the PIN's; every open account)
//   password.commonKind(pw) → '' | 'list' | 'pattern'   (rules().message: a pattern gets "A pattern like this is easy to guess.")
//   document.addEventListener('mc:password', e => e.detail)   // { on, what: 'set'|'changed'|'reset'|'fails'|'lockAfter'|'email'|'code', accountId }
//
// Prototype storage (the real app keeps a slow hash on the server; the Conroy CRM web app uses scrypt there):
//   localStorage 'mc-pw'      { v: 1, accounts: { [accountId]: { kdf, iter, salt, hash, lockAfter, fails, waitUntil,
//                             waitLen, email, setAt, reset? } } }. PBKDF2-SHA-256 (WebCrypto), 600,000 rounds (OWASP's
//                             current figure for PBKDF2-HMAC-SHA256), a random 16-byte salt. NEVER the password itself.
//                             reset: the emailed code, hashed (as js/pin.js). Not per business: removing a business never
//                             touches it, and "Download all my data" never includes it.
//   sessionStorage 'mc-pw-open' (the accounts opened with their password in this app session) · 'mc-pw-bg' (when the
//                             app went to the background); page memory stands in where sessionStorage throws.
import * as pin from './pin.js';
import * as accounts from './accounts.js';

const KEY = 'mc-pw', OPEN = 'mc-pw-open', BG = 'mc-pw-bg';
export const MIN = 15, MAX = 128;
const ITER = 600000;
const MINUTE = 60 * 1000;
export const LOCK_AFTER = pin.LOCK_AFTER;
/** A long password is slower to type than six digits, so the default is 5 minutes (the PIN's is 1 minute). */
const DEFAULT_LOCK_AFTER = 5 * MINUTE;

/* ------------------------------------------------------------------ the rules (the same as the Conroy CRM web app:
   apps/conroy-crm/shared/password-rules.js and server/auth/passwords.js) */
export const normalize = pw => (typeof pw === 'string' ? pw.normalize('NFC') : '');
/** Length in characters (code points), as a person counts them. */
export const length = pw => [...normalize(pw)].length;
const fold = s => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** The names a password must not contain: each whole name of 3 letters or more and each of its words of 4 or more
 *  ("Ocean Grill" → "oceangrill", "ocean", "grill"; "Bob" → "bob"). */
export function nameParts(names = []) {
  const out = new Set();
  for (const n of names) {
    if (typeof n !== 'string') continue;
    const whole = fold(n);
    if (whole.length >= 3) out.add(whole);
    for (const w of n.split(/[^\p{L}\p{N}]+/u)) { const f = fold(w); if (f.length >= 4) out.add(f); }
  }
  return [...out];
}
// The common passwords of 15 characters or more, from the Conroy CRM's list (apps/conroy-crm/server/auth/common-passwords.txt:
// "Common passwords (top 100,000). Source: SecLists by Daniel Miessler,
// Passwords/Common-Credentials/xato-net-10-million-passwords-100000.txt (https://github.com/danielmiessler/SecLists);
// licence: MIT."). Every shorter one is already refused by the 15-character rule, so these 72 are all the browser needs.
// Compared without regard to capitals, like the server.
const COMMON_LIST = [
  'Mailcreated5240', 'PolniyPizdec0211', '123456789987654321', '1qaz2wsx3edc4rfv', '123456789123456789',
  'momsanaladventure', 'Hd764nW5d7E1vb1', 'qazwsxedcrfvtgb', 'polniypizdec0211', '23176djivanfros',
  '123456789qwerty', '12345678900987654321', '12345678901234567890', 'qwerty123456789', 'zQjphsyf6ctifgu',
  '12345678987654321', 'lhbjkjubz2957704', 'q1w2e3r4t5y6u7i8', '1qazxsw23edcvfr4', '11111111111111111111',
  'nEMvXyHeqDd5OQxyXYZI', '123123123123123', 'passwordstandard', 'bpgjldsgjldthnf', '1qa2ws3ed4rf5tg',
  '1234qwerasdfzxcv', 'passwordpassword', 'PolniyPizdec110211', '1234567890qwerty', '1234567890987654321',
  '122333444455555', '111222333444555', 'qwertasdfgzxcvb', 'q1w2e3r4t5y6u7i8o9p0', 'ne_e_pod_chehyl',
  '1234567887654321', '111111111111111', 'zxcvbnm123456789', 'qwertyuiop12345', 'hjpjxrf23062007',
  'aksjdlasdakj89879', 'NICK1234-rem936', '420842084208555', '123451234512345', 'lytdybrbdfvgbhf',
  'Hd764nW5d7E1vbv', 'BhRh0h2Oof6XbqJEH', '1234567890qwertyuiop', 'qwertyuiopasdfg', 'qwertyuiop123456789',
  'polniypizdec110211', 'perasperaadastra', 'cheaphornybastard', 'PolniyPizdec1102', 'Efwe5tgwa5twhgd',
  '30secondstomars', '2222333344445555', '1324354657687980', '12345678qwertyu', '1213141516171819',
  'qwertyuiopasdfghjkl', 'qwertyuiopasdfgh', 'perfectexploiter', 'neversaymypassword', 'manchesterunited',
  'cfvfzcxfcnkbdfz', 'PASSWoRDassword', '277rte87hryloitru', '1234567899876543', '123456789123456',
  '123456789101112', '1234567812345678',
];
let common = null;
const commonSet = () => (common || (common = new Set(COMMON_LIST.map(p => p.normalize('NFC').toLowerCase()))));
/** A run of digits or letters, up or down (123456789012345, abcdefghijklmno, 987654321…). */
function isRun(s) {
  const cs = [...s]; if (cs.length < 3) return false;
  const kind = c => (/[0-9]/.test(c) ? 'd' : /[a-z]/.test(c) ? 'l' : '');
  const k = kind(cs[0]); if (!k || !cs.every(c => kind(c) === k)) return false;
  const mod = k === 'd' ? 10 : 26;
  const steps = cs.slice(1).map((c, i) => (c.charCodeAt(0) - cs[i].charCodeAt(0) + mod) % mod);
  return steps.every(d => d === 1) || steps.every(d => d === mod - 1);
}
/** Why a password counts as common: 'list' (on the list), 'pattern' (one character over and over, a short group
 *  repeated like abcabcabc…, a run like 123456789012345), or '' (neither). */
export function commonKind(pw) {
  const s = normalize(pw).toLowerCase();
  if (!s) return '';
  if (commonSet().has(s)) return 'list';
  return /^(.)\1+$/su.test(s) || /^(.{2,4})\1{2,}$/su.test(s) || isRun(s) ? 'pattern' : '';
}
/** On the list, or an obvious pattern. */
export const isCommon = pw => !!commonKind(pw);
/** The live checklist: where a password stands on each rule. problem is the Conroy CRM's code ('common' covers the list
 *  and the patterns, as there); message is the words to show (a pattern gets its own: "A pattern like this…"). */
export function rules(pw, { names = [] } = {}) {
  const n = length(pw), f = fold(pw);
  const len = n < MIN ? 'short' : n > MAX ? 'long' : 'ok';
  const name = !(f && nameParts(names).some(p => f.includes(p)));
  const kind = commonKind(pw), notCommon = !kind;
  const problem = len === 'short' ? 'too_short' : len === 'long' ? 'too_long' : !name ? 'contains_name' : !notCommon ? 'common' : null;
  return { length: n, len, name, common: notCommon, commonKind: kind, problem, message: problemMessage(problem, kind), ok: !problem };
}
export const problem = (pw, o) => rules(pw, o).problem;
export const PROBLEMS = {
  too_short: 'Use at least 15 characters. A short sentence is easy to remember.',
  too_long: 'Use 128 characters or fewer.',
  contains_name: 'Leave your name and your company’s name out of your password.',
  common: 'Lots of people use this password, so it’s easy to guess. Choose another.',
  pattern: 'Patterns like this are easy to guess. Choose another.',
};
/** The words for a problem code. For 'common', pass why (rules().commonKind): a pattern gets its own words. */
export const problemMessage = (code, why = '') => (code === 'common' && why === 'pattern' ? PROBLEMS.pattern : PROBLEMS[code] || '');

/* ------------------------------------------------------------------ storage (never throws) */
const ls = () => { try { return window.localStorage; } catch (e) { return null; } };
const ss = () => { try { return window.sessionStorage; } catch (e) { return null; } };
function readAll() {
  try {
    const v = JSON.parse(ls()?.getItem(KEY) || 'null');
    return v && typeof v === 'object' && v.accounts && typeof v.accounts === 'object' && !Array.isArray(v.accounts) ? v : { v: 1, accounts: {} };
  } catch (e) { return { v: 1, accounts: {} }; }
}
function read(id) { const r = readAll().accounts[id]; return r && r.hash && r.salt ? r : null; }
function write(id, rec) {
  try {
    const s = ls(); if (!s) return false;
    const all = readAll();
    if (rec) all.accounts[id] = rec; else delete all.accounts[id];
    // one length whatever the wrong-try counts and waits (js/pin.js sized(), fix batch 1 F6): a full storage can't drop a wait
    const maxify = o => ({ ...o, accounts: Object.fromEntries(Object.entries(o.accounts).map(([k, r]) => { const { _pad, ...x } = r || {}; return [k, { ...x, ...pin.COUNTERS_MAX }]; })) });
    const accounts = Object.fromEntries(Object.entries(all.accounts).map(([k, r]) => { const { _pad, ...x } = r || {}; return [k, x]; }));
    if (Object.keys(accounts).length) s.setItem(KEY, pin.sized({ v: 1, accounts }, maxify)); else s.removeItem(KEY);
    return true;
  } catch (e) { return false; }
}
const mem = new Map();
const sGet = k => { try { const v = ss()?.getItem(k); if (v != null) return v; } catch (e) {} return mem.has(k) ? mem.get(k) : null; };
const sSet = (k, v) => { mem.set(k, String(v)); try { ss()?.setItem(k, v); } catch (e) {} };
const sDel = k => { mem.delete(k); try { ss()?.removeItem(k); } catch (e) {} };
const exclusive = fn => pin.exclusive(fn, 'mc-pw');
const emit = (what, id, extra = {}) => {
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:password', { detail: { on: isSet(id), what, accountId: id, ...extra } }));
};

/* ------------------------------------------------------------------ which account, and does it want a password? */
export const currentId = () => { try { return accounts.current().id; } catch (e) { return accounts.FIRST_ID; } };
/** True when this account uses a password: it has a CRM-only business, or it was opened as a CRM account. */
export function wanted(id = currentId()) {
  try {
    const acc = accounts.get(id); if (!acc) return false;
    return acc.kind === 'crm' || accounts.businessesOf(id).some(p => p.kind === 'crm');
  } catch (e) { return false; }
}
export const isSet = (id = currentId()) => !!read(id);
/** This account's screens show the password (not the PIN): it should have one, or it has one. */
export const uses = (id = currentId()) => wanted(id) || isSet(id);
/** The names a password of this account must leave out: its companies' names and the people's names (the account's
 *  own, and its businesses' owners). The built-in sample salon is made up, so its names are not the person's. */
export function namesFor(id = currentId()) {
  const out = [];
  try {
    const acc = accounts.get(id), own = accounts.businessesOf(id).filter(p => !p.sample);
    if (acc?.name && (own.length || !acc.first)) out.push(acc.name);           // a sample-only first account: the sample's name
    for (const p of own) { if (p.kind === 'crm' && p.name) out.push(p.name); if (p.owner) out.push(p.owner); }
  } catch (e) {}
  return [...new Set(out)];
}
/** Can this browser keep a password at all? (The same test as the PIN: storage that keeps, and WebCrypto.) */
export const available = () => pin.available();
export const UNAVAILABLE_MESSAGE = 'This browser can’t keep a password (private browsing or blocked storage), so the app opens without one. The installed app always can.';

/* ------------------------------------------------------------------ set it */
/** Check the rules and make the hash (the slow part, 600,000 rounds). Nothing is written yet. */
export async function prepare(pw, { names = [] } = {}) {
  const r = rules(pw, { names });
  if (r.problem) return { ok: false, code: 'weak', reason: r.problem, message: r.message };
  if (!available()) return { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
  const { salt, hash } = await pin.hashNew(normalize(pw), ITER);
  return { ok: true, rec: { kdf: 'PBKDF2-SHA-256', iter: ITER, salt, hash } };
}
/** Keep a prepared password for an account (the reset email goes with it). This app session counts as opened. */
export function store(prepared, { accountId = currentId(), email = '' } = {}) {
  if (!prepared?.ok || !prepared.rec) return false;
  const old = read(accountId);
  const rec = { ...prepared.rec, lockAfter: old?.lockAfter ?? DEFAULT_LOCK_AFTER, fails: 0, waitUntil: 0, waitLen: 0,
    email: pin.cleanEmail(email) || old?.email || accountEmail(accountId) || '', setAt: new Date().toISOString() };
  if (!write(accountId, rec)) return false;
  markOpen(accountId);
  emit(old ? 'changed' : 'set', accountId);
  return true;
}
/** Switch the password on for an account (or replace it). */
export async function set(pw, { accountId = currentId(), email = '', names = namesFor(accountId) } = {}) {
  const prep = await prepare(pw, { names });
  if (!prep.ok) return prep;
  return store(prep, { accountId, email }) ? { ok: true } : { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
}

/* ------------------------------------------------------------------ check it (wrong tries: the PIN's waits) */
function tries(id, rec, now = Date.now()) {
  const fixed = pin.steadyFix(rec, now);
  if (fixed) { write(id, fixed); rec = fixed; }
  return pin.triesOf(rec, now);
}
/** Check a password. Right: this account's session opens and the count resets. Wrong: counted; 5 / 10 / 15 → a wait. */
export function verify(pw, { accountId = currentId() } = {}) {
  const id = accountId;
  return exclusive(async () => {
    const rec = read(id);
    if (!rec) return { ok: true, off: true };
    const t0 = tries(id, rec);
    if (t0.blocked) return { ok: false, ...t0 };
    if (t0.waitUntil) return { ok: false, ...t0, waiting: true };
    // the try is counted before the password is checked (as js/pin.js verify does): if the count can't be written
    // (storage full), it is not checked at all, so a full phone never gives extra tries (fix batch 1, F6)
    const fails = (rec.fails || 0) + 1;
    const wait = pin.WAITS.find(w => w[0] === fails);
    const counted = wait ? { ...rec, fails, waitUntil: Date.now() + wait[1], waitLen: wait[1] } : { ...rec, fails };
    if (!write(id, counted)) return { ok: false, code: 'storage', message: pin.FULL_MESSAGE, ...t0 };
    const s = normalize(pw);
    const good = !!s && pin.same(await pin.derive(s, rec.salt, rec.iter || ITER), rec.hash);
    const cur = read(id) || counted;
    if (good) {
      write(id, { ...cur, fails: 0, waitUntil: 0, waitLen: 0 });
      markOpen(id);
      return { ok: true };
    }
    emit('fails', id, { fails: cur.fails || fails });
    return { ok: false, ...tries(id, cur) };
  });
}
/** A Face ID / fingerprint unlock proves it is the owner, like the right password: the count and any wait are cleared. */
export function clearTries(id = currentId()) {
  const r = read(id);
  if (r && (r.fails || r.waitUntil)) { write(id, { ...r, fails: 0, waitUntil: 0, waitLen: 0 }); emit('fails', id, { fails: 0 }); }
}
/** Change the password: the current one first. */
export async function change(current, next, { accountId = currentId(), names = namesFor(accountId) } = {}) {
  const r = rules(next, { names });
  if (r.problem) return { ok: false, code: 'weak', reason: r.problem, message: r.message };
  const v = await verify(current, { accountId });
  if (!v.ok) return v;
  const prep = await prepare(next, { names });
  if (!prep.ok) return prep;
  return store(prep, { accountId }) ? { ok: true } : { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
}
/** Everything a screen needs to paint. */
export function state(id = currentId()) {
  const rec = read(id);
  return { available: available(), wanted: wanted(id), uses: wanted(id) || !!rec, on: !!rec, ...tries(id, rec), lockAfter: getLockAfter(id), email: email(id), hasEmail: !!email(id) };
}

/* ------------------------------------------------------------------ Lock after */
export function getLockAfter(id = currentId()) {
  const v = read(id)?.lockAfter;
  return LOCK_AFTER.some(o => o.ms === v) ? v : DEFAULT_LOCK_AFTER;
}
export function setLockAfter(ms, id = currentId()) {
  const rec = read(id); if (!rec || !LOCK_AFTER.some(o => o.ms === ms)) return false;
  write(id, { ...rec, lockAfter: ms }); emit('lockAfter', id, { lockAfter: ms });
  return true;
}

/* ------------------------------------------------------------------ the email (the sign-in name and where reset codes go) */
export const validEmail = pin.validEmail;
export const masked = e => pin.masked(e ?? email());
function accountEmail(id) { try { return accounts.get(id)?.email || ''; } catch (e) { return ''; } }
/** The account's sign-in email: the one kept with the password (typed in Welcome), else the account's own. */
export const email = (id = currentId()) => read(id)?.email || accountEmail(id);
export function setEmail(e, id = currentId()) {
  const rec = read(id); if (!rec || !validEmail(e)) return false;
  write(id, { ...rec, email: pin.cleanEmail(e) }); emit('email', id);
  return true;
}

/* ------------------------------------------------------------------ "Forgot password?": a code by email (as the PIN's) */
let resetGrant = { id: '', until: 0 };              // a checked code lets setAfterReset() run for that account until then
export function sendCode({ previewLost = false, accountId = currentId() } = {}) { return exclusive(() => sendCodeNow(previewLost, accountId)); }
async function sendCodeNow(previewLost, id) {
  const rec = read(id);
  if (!rec) return { ok: false, code: 'off' };
  const to = email(id);
  if (!to) return { ok: false, code: 'no-email' };
  const now = Date.now(), r0 = rec.reset;
  if (r0 && !r0.used && !previewLost && now < (r0.sentAt || 0) + pin.RESEND_AFTER) return { ok: false, code: 'too-soon', resendAt: r0.sentAt + pin.RESEND_AFTER };
  const code = pin.randomCode();
  const { salt, hash } = await pin.hashNew(code);
  const reset = { salt, hash, sentAt: now, expiresAt: now + pin.CODE_TTL, tries: 0, used: false };
  if (!write(id, { ...(read(id) || rec), reset })) return { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
  resetGrant = { id: '', until: 0 };
  emit('code', id);
  return { ok: true, to, sentAt: now, expiresAt: reset.expiresAt, resendAt: now + pin.RESEND_AFTER, previewCode: code };
}
export function resetPending(id = currentId()) {
  const r = read(id)?.reset; if (!r || r.used) return null;
  return { sentAt: r.sentAt, expiresAt: r.expiresAt, resendAt: r.sentAt + pin.RESEND_AFTER, tries: r.tries || 0, expired: Date.now() > r.expiresAt };
}
export function checkCode(code, { accountId = currentId() } = {}) { return exclusive(() => checkCodeNow(code, accountId)); }
async function checkCodeNow(code, id) {
  const rec = read(id), r = rec?.reset;
  if (!r) return { ok: false, code: 'none' };
  if (r.used) return { ok: false, code: 'used' };
  if (Date.now() > r.expiresAt) return { ok: false, code: 'expired' };
  if ((r.tries || 0) >= pin.CODE_TRIES) return { ok: false, code: 'too-many', left: 0 };
  const good = /^\d{6}$/.test(String(code)) && pin.same(await pin.derive(code, r.salt), r.hash);
  const cur = read(id) || rec;
  if (!cur.reset || cur.reset.salt !== r.salt) return { ok: false, code: 'used' };        // a newer code was sent meanwhile
  if (good) {
    write(id, { ...cur, reset: { ...cur.reset, used: true, usedAt: Date.now() } });
    resetGrant = { id, until: Date.now() + pin.CODE_TTL };
    return { ok: true };
  }
  const t = (cur.reset.tries || 0) + 1;
  write(id, { ...cur, reset: { ...cur.reset, tries: t } });
  return { ok: false, code: t >= pin.CODE_TRIES ? 'too-many' : 'wrong', left: Math.max(0, pin.CODE_TRIES - t) };
}
/** After a good code: the new password (the same rules). Clears the wrong-try count and waits, and opens the app. */
export async function setAfterReset(next, { accountId = currentId(), names = namesFor(accountId) } = {}) {
  const id = accountId;
  if (resetGrant.id !== id || !(resetGrant.until > Date.now())) return { ok: false, code: 'expired' };
  const prep = await prepare(next, { names });
  if (!prep.ok) return prep;
  const rec = read(id); if (!rec) return { ok: false, code: 'off' };
  const { reset, ...keep } = read(id) || rec;
  if (!write(id, { ...keep, ...prep.rec, fails: 0, waitUntil: 0, waitLen: 0, setAt: new Date().toISOString() })) return { ok: false, code: 'storage', message: UNAVAILABLE_MESSAGE };
  resetGrant = { id: '', until: 0 };
  markOpen(id);
  emit('reset', id);
  return { ok: true };
}

/* ------------------------------------------------------------------ the app session and the background (as js/pin.js) */
// Each account keeps its own "Lock after", also while ANOTHER account is in use: the time the app went to the background
// is kept once ('mc-pw-bg'), and every account opened in this session is measured against its own "Lock after" (on the
// way to the background for "Immediately", on the way back and before any lock for the rest). An account whose time has
// run out closes on its own; the others stay open. So switching back to a CRM account after the app sat in the
// background longer than its "Lock after" asks for its password, whichever account was in use meanwhile.
let hiddenAt = 0;
function openIds() { try { const v = JSON.parse(sGet(OPEN) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch (e) { return []; } }
const setOpen = ids => { if (ids.length) sSet(OPEN, JSON.stringify(ids)); else sDel(OPEN); };
export const isOpen = (id = currentId()) => openIds().includes(id);
export function markOpen(id = currentId()) { closeExpired(); const s = new Set(openIds()); s.add(id); sSet(OPEN, JSON.stringify([...s])); sDel(BG); hiddenAt = 0; }
/** Close one account's session (its password is asked again); the others stay open. */
export function close(id = currentId()) { setOpen(openIds().filter(x => x !== id)); }
/** Every account opened with its password in this session closes. */
export function closeSession() { sDel(OPEN); sDel(BG); hiddenAt = 0; }
/**
 * Measure every open account against its own "Lock after" since the app went to the background, and close the ones
 * whose time has run out (time running backwards closes them all). → the ids that closed.
 */
export function closeExpired() {
  const bg = Number(sGet(BG)) || 0;
  if (!bg) return [];
  const wall = Date.now() - bg;
  const gone = hiddenAt ? Math.max(wall, performance.now() - hiddenAt) : wall;
  const ids = openIds();
  const shut = ids.filter(id => !isSet(id) || wall < 0 || gone >= getLockAfter(id));
  if (shut.length) setOpen(ids.filter(id => !shut.includes(id)));
  return shut;
}
/**
 * True when the account should show its password lock now: it has a password, and this session has not opened it
 * (or the app sat in the background longer than its own "Lock after", whichever account was in use). Time running
 * backwards locks.
 */
export function needsLock(id = currentId()) {
  if (!isSet(id)) return false;
  closeExpired();
  return !isOpen(id);
}
/**
 * Lock again after the background, as the PIN does ("Immediately" locks as the app goes to the background). It acts on
 * every account opened in this session, not only the one in use; onLock() runs when the one in use has closed.
 */
export function watchBackground(onLock) {
  const on = () => {
    const ids = openIds();
    if (document.visibilityState === 'hidden') {
      if (!ids.length) return;
      if (!Number(sGet(BG))) { sSet(BG, String(Date.now())); hiddenAt = performance.now(); }
      const now = ids.filter(id => isSet(id) && getLockAfter(id) === 0);
      if (now.length) setOpen(ids.filter(id => !now.includes(id)));
      if (now.includes(currentId())) onLock('hidden');
      return;
    }
    const shut = closeExpired();
    sDel(BG); hiddenAt = 0;                            // back: every account still open starts its time again
    const cur = currentId();
    if (shut.includes(cur) || (isSet(cur) && !isOpen(cur))) onLock('back');
  };
  document.addEventListener('visibilitychange', on);
  addEventListener('pageshow', on);
  return () => { document.removeEventListener('visibilitychange', on); removeEventListener('pageshow', on); };
}
