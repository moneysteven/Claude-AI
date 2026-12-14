// Meet Conroy · accounts: "Open another account for a new or existing business under another email"
// (CHANGES-2026-12-12 §R3.4). Owner: the CRM builder. A small layer ON TOP of js/business.js (which it never changes):
// each business profile may carry an `accountId` (set with business.update, additive). A business without one, or with
// an id that is not on this device, belongs to the FIRST account, so everything saved before accounts existed stays
// where it was.
//
//   import * as accounts from '../accounts.js';
//   accounts.list()                     → [{ id, email, name, kind: 'business'|'crm', createdAt, first? }] (the first account first)
//   accounts.current()                  → the account in use (never null: the first account when nothing is stored)
//   accounts.add({ email, name, kind }) → the new account, now current (an email already on this device → that account);
//                                         null when the email doesn't look like one. Welcome (#welcome?account=new) calls it,
//                                         then adds the business: a business added while a later account is current is
//                                         linked to it automatically (or pass accountId to business.add yourself).
//   accounts.switchTo(id)               → the account (null if unknown); the active business moves to one of its own
//   accounts.onChange(detail => …)      → off()   (document event 'mc:accounts', detail { type, id, current })
// Also: get(id), FIRST_ID, accountOf(profileOrId), businessesOf(accountId = current().id), link(businessId, accountId),
// update(id, { email, name }), label(account), validEmail(e).
// Stored on this device only: localStorage 'mc-accounts' { list, current } via ui.store (in memory when storage is
// blocked). Only an email and a name per account: never a password, a PIN or a code (a CRM account's password hash
// lives in js/password.js, keyed by the account's id).
// Prototype: in the real app each account signs in with its own email (and its PIN, or for a CRM account its password,
// and passkey) on the server. Which lock each account on this device uses: the top of js/password.js.
import { DEMO } from './data.js';
import { store } from './ui.js';
import * as business from './business.js';
import { t } from './i18n.js';

export const FIRST_ID = 'a-main';
const KEY = 'accounts';
export const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e ?? '').trim());
const cleanS = (s, max = 80) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanEmail = e => cleanS(e, 160).toLowerCase();

/* ------------------------------------------------------------------ storage */
let mem = null;
function read() {
  let v = null;
  try { v = store.get(KEY, null); } catch (e) { v = null; }
  const list = v && Array.isArray(v.list) ? v.list.filter(a => a && a.id).map(a => ({
    id: cleanS(a.id, 40), email: cleanEmail(a.email), name: cleanS(a.name), kind: a.kind === 'crm' ? 'crm' : 'business',
    createdAt: a.createdAt || null })) : [];
  return { list, current: v && typeof v.current === 'string' ? v.current : FIRST_ID };
}
const state = () => (mem || (mem = read()));
function commit(s, type, id) {
  mem = s;
  try { store.set(KEY, s); } catch (e) {}
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:accounts', { detail: { type, id, current: current().id } }));
}

/* ------------------------------------------------------------------ the first account (everything saved before accounts) */
const ownBusinesses = () => business.list().filter(p => !p.sample);
function firstDefaults() {
  const own = ownBusinesses().filter(p => !p.accountId || p.accountId === FIRST_ID);
  const sampleOnly = !ownBusinesses().length;
  return {
    id: FIRST_ID, first: true, createdAt: null,
    email: sampleOnly ? cleanEmail(DEMO.account?.email) : '',
    name: sampleOnly ? cleanS(DEMO.account?.name) : cleanS(own.find(p => p.owner)?.owner),
    kind: own.length && own.every(p => p.kind === 'crm') ? 'crm' : 'business',
  };
}

/* ------------------------------------------------------------------ the API */
/** Every account on this device, the first account first. */
export function list() {
  const s = state(), base = firstDefaults();
  const stored = s.list.find(a => a.id === FIRST_ID);
  const first = stored ? { ...base, ...Object.fromEntries(Object.entries(stored).filter(([, v]) => v)), id: FIRST_ID, first: true } : base;
  return [first, ...s.list.filter(a => a.id !== FIRST_ID).map(a => ({ ...a }))];
}
export const get = id => list().find(a => a.id === id) || null;
/** The account in use (the first account when nothing else was chosen). */
export function current() { const all = list(); return all.find(a => a.id === state().current) || all[0]; }
/** What to call an account: its name, else its email, else "Your account". */
export const label = (a = current()) => (a && (a.name || a.email)) || t('Your account');
/** The account a business belongs to (its accountId when that account exists, else the first account). */
export function accountOf(p) {
  const prof = typeof p === 'string' ? (business.get(p) || business.archived().find(x => x.id === p)) : p;
  const id = prof && prof.accountId;
  return id && state().list.some(a => a.id === id) ? id : FIRST_ID;
}
/** The businesses of an account (business.list() order). */
export const businessesOf = (accountId = current().id) => business.list().filter(p => accountOf(p) === accountId);
/** Link a business to an account (additive: business.update(id, { accountId })). → the profile */
export function link(businessId, accountId = current().id) {
  if (!get(accountId)) return null;
  const p = business.get(businessId); if (!p) return null;
  if (accountOf(p) === accountId && (p.accountId || accountId === FIRST_ID)) return p;
  return business.update(businessId, { accountId });
}
/**
 * Open another account under another email. → the account (now current), or null when the email isn't valid.
 * add({ email, name, kind: 'business'|'crm' }, { activate = true })
 */
export function add({ email, name = '', kind = 'business' } = {}, { activate = true } = {}) {
  const e = cleanEmail(email);
  if (!validEmail(e)) return null;
  const existing = list().find(a => a.email && a.email === e);
  if (existing) { if (activate) switchTo(existing.id); return { ...existing }; }
  const s = { ...state(), list: [...state().list] };
  // the first account is stored the first time a second one is opened, so its id and words stay put from now on
  if (!s.list.some(a => a.id === FIRST_ID)) { const f = firstDefaults(); s.list.unshift({ id: FIRST_ID, email: f.email, name: f.name, kind: f.kind, createdAt: null }); }
  const acc = { id: 'a-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), email: e, name: cleanS(name), kind: kind === 'crm' ? 'crm' : 'business', createdAt: new Date().toISOString() };
  s.list.push(acc);
  if (activate) s.current = acc.id;
  commit(s, 'add', acc.id);
  return { ...acc };
}
/** Change an account's email or name (e.g. the first account's email, once the person gives it). → the account */
export function update(id, { email, name } = {}) {
  const s = { ...state(), list: [...state().list] };
  let i = s.list.findIndex(a => a.id === id);
  if (i < 0) { if (id !== FIRST_ID) return null; const f = firstDefaults(); s.list.unshift({ id: FIRST_ID, email: f.email, name: f.name, kind: f.kind, createdAt: null }); i = 0; }
  const a = { ...s.list[i] };
  if (email != null) { const e = cleanEmail(email); if (e && !validEmail(e)) return null; a.email = e; }
  if (name != null) a.name = cleanS(name);
  s.list[i] = a;
  commit(s, 'update', id);
  return get(id);
}
/** Switch to an account. The active business moves to one of that account's own (if it has any). → the account */
export function switchTo(id) {
  const acc = get(id); if (!acc) return null;
  const s = { ...state(), current: id };
  commit(s, 'switch', id);
  const act = business.active();
  if (act.blank || accountOf(act) !== id) {
    const mine = businessesOf(id);
    const pick = mine.find(p => !p.sample) || mine[0];
    if (pick) business.setActive(pick.id);
  }
  return acc;
}
/** Listen for changes: onChange(detail => …) → off(). detail: { type: 'add'|'update'|'switch'|'sync', id, current } */
export function onChange(fn) {
  const h = e => fn(e.detail);
  document.addEventListener('mc:accounts', h);
  return () => document.removeEventListener('mc:accounts', h);
}

/* ------------------------------------------------------------------ keep in step with js/business.js */
// A business added while a later account is current joins that account; switching to a business of another account
// (the shell's business switcher) makes that account current.
if (typeof document !== 'undefined') {
  business.onChange(d => {
    if (!d) return;
    const cur = state().current;
    if (d.type === 'add' && cur !== FIRST_ID && get(cur)) {
      const p = business.get(d.id);
      if (p && !p.accountId) business.update(p.id, { accountId: cur });
      return;
    }
    if (d.activeChanged || d.type === 'sync') {
      const act = business.active();
      if (act.blank) return;
      const owner = accountOf(act);
      if (owner !== cur) { mem = { ...state(), current: owner }; try { store.set(KEY, mem); } catch (e) {}
        document.dispatchEvent(new CustomEvent('mc:accounts', { detail: { type: 'sync', id: owner, current: owner } })); }
    }
  });
  addEventListener('storage', e => { if (e.key === 'mc-' + KEY) { mem = null; document.dispatchEvent(new CustomEvent('mc:accounts', { detail: { type: 'sync', id: null, current: current().id } })); } });
}
