// Meet Conroy · "Delete everything" that survives a reload (CHANGES 9).
//
//   import { schedulePurge, cancelPurge, isPending, purgeNow, runDuePurges, sweepOrphans, installPurge } from '../purge.js';
//   schedulePurge(id, 11500)   the business was removed with "Delete everything": erase its data once the Undo window passed
//   cancelPurge(id)            Undo (or Bring back) before then
//   installPurge()             app start (js/app.js): erase every purge that fell due while the app was closed, keep a timer
//                              for the ones still waiting, sweep data left by businesses that are gone, and re-seed the
//                              sample salon's demo Brain whenever the sample is brought back
//
// What "erase" means: what was made for the business (js/made.js: files + list) and everything Conroy kept about it
// (js/brain.js: memories, every conversation, the processing runs), its CRM & Accounting (js/crm.js), and every other key
// a screen keeps for it (all named 'mc-<what>-<business id>': the chat and its draft, notes, invoices, QR content, card
// details, targets, Auto Post, the Storefront, what Conroy noted about registering it …). Pending purges are stored in localStorage
// 'mc-purge' as { id: dueAt (ms) }, so closing or reloading the app inside the Undo window never leaves data behind.
import * as business from './business.js';
import { listMade, removeMade } from './made.js';
import * as brain from './brain.js';
import { forget as forgetCRM } from './crm.js';

const KEY = 'mc-purge';
const timers = new Map();
const OURS = /^(b-|sample$)/;                       // ids business.js makes (never 'blank' or a stray id from a test)

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  catch (e) { return {}; }
}
let mem = null;
const state = () => (mem || (mem = read()));
function write(s) { mem = s; try { if (Object.keys(s).length) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch (e) {} }

/** Is the business still somewhere on this device (in the list, or kept with "Keep everything")? */
const present = id => !!business.get(id) || business.archived().some(p => p.id === id);

/** Erase everything a business left on this device: what was made for it, and Conroy's memories and chats about it. */
export function purgeNow(id) {
  listMade(id).forEach(r => removeMade(r.id).catch(() => {}));
  try { brain.forgetBusiness(id); } catch (e) {}
  try { forgetCRM(id); } catch (e) {}
  dropKeys(k => k.endsWith(`-${id}`));
  cancelPurge(id);
}
/* Every screen keeps its own per-business keys, always named 'mc-<what>-<business id>' (the chat and its unsent draft,
   notes, invoices, the QR content (a Wi-Fi password can be in it), the card details, targets, Auto Post, the Storefront,
   the CRM, the register notes …). "Delete everything" erases all of them, in localStorage and sessionStorage, so no
   screen's leftovers survive, including keys a later screen adds. */
function dropKeys(match) {
  for (const st of [globalThis.localStorage, globalThis.sessionStorage]) {
    let keys = [];
    try { keys = Object.keys(st); } catch (e) { continue; }
    for (const k of keys) if (k.startsWith('mc-') && k !== KEY && match(k)) { try { st.removeItem(k); } catch (e) {} }
  }
}
/** Is a purge waiting for this business (inside its Undo window)? */
export const isPending = id => id in state();

function arm(id, dueAt) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => { timers.delete(id); runOne(id); }, Math.max(0, dueAt - Date.now())));
}
function runOne(id) {
  const s = state(); if (!(id in s)) return;
  if (present(id)) { cancelPurge(id); return; }    // it came back (Undo / Bring back), or it was kept after all
  purgeNow(id);
}
/** "Delete everything" was chosen: erase the business's data after `delayMs` (the Undo window), even across a reload. */
export function schedulePurge(id, delayMs = 11500) {
  const dueAt = Date.now() + Math.max(0, delayMs);
  write({ ...state(), [id]: dueAt });
  arm(id, dueAt);
}
/** Undo / Bring back: forget the pending purge. */
export function cancelPurge(id) {
  clearTimeout(timers.get(id)); timers.delete(id);
  const s = { ...state() }; if (!(id in s)) return;
  delete s[id]; write(s);
}
/** Erase every purge that is due now (also the ones that fell due while the app was closed). */
export function runDuePurges(now = Date.now()) {
  for (const [id, due] of Object.entries(state())) if (+due <= now) runOne(id);
}
/** Clear what businesses that are no longer on this device left behind (a removal whose clean-up never ran). */
export function sweepOrphans() {
  const keep = id => !OURS.test(id) || present(id) || isPending(id);
  listMade().forEach(r => { if (!keep(r.businessId)) removeMade(r.id).catch(() => {}); });
  let ids = [];
  try { ids = brain.businessIds(); } catch (e) {}
  ids.forEach(id => { if (!keep(id)) { try { brain.forgetBusiness(id); } catch (e) {} } });
  // any screen's keys ('mc-<what>-b-<id>') left by a business that is gone, the CRM and register notes included
  const gone = new Set();
  for (const st of [globalThis.localStorage, globalThis.sessionStorage]) {
    try { Object.keys(st).forEach(k => { const m = k.match(/^mc-.+-(b-[a-z0-9]+)$/); if (m && !keep(m[1])) gone.add(m[1]); }); } catch (e) {}
  }
  gone.forEach(id => { try { forgetCRM(id); } catch (e) {} dropKeys(k => k.endsWith(`-${id}`)); });
}

let installed = false;
/** App start: catch up on purges, keep timers for the waiting ones, sweep orphans, re-seed the sample when it returns. */
export function installPurge() {
  if (installed) return; installed = true;
  runDuePurges();
  for (const [id, due] of Object.entries(state())) arm(id, +due);
  sweepOrphans();
  document.addEventListener('mc:business', e => {
    const d = e.detail || {};
    if (d.type === 'restore' && d.id) cancelPurge(d.id);
    if (d.type === 'restore' && d.id === 'sample') { try { brain.reseedSample(); } catch (err) {} }
  });
  addEventListener('storage', e => { if (e.key === KEY) mem = null; });
}
