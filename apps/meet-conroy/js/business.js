// Meet Conroy · business profiles: have one, start one, or find one (CHANGES 0.6).
//
//   import * as business from '../business.js';      // also ctx.business (this module) and ctx.biz (the active profile)
//   business.active()                 → the active profile (never null; see BLANK)
//   business.list()                   → every profile: the person's own (oldest first), then the sample salon (unless removed)
//   business.isSample()               → true while the sample salon is active (every main screen has a starter state otherwise)
//   business.setActive(id)
//   const p = business.add({ name, stage, does, industry, about, ai, colors })   // → the stored profile; becomes active
//   business.update(p.id, { colors: { brand: '#0F6B5E' } })                        // deep-merges ai / colors / contact
//   const undo = business.remove(p.id, { keep }); … undo();                        // "Remove business": keep or delete everything, with Undo
//   business.archived() / business.bringBack(id) / business.eraseArchived(id)       // businesses removed with "Keep everything"
//   business.restoreSample()
//   document.addEventListener('mc:business', e => e.detail)  // { type, id, active, previous, activeChanged }
//   business.openBusinessSwitcher()   → the sheet: list, switch, Add another business, Manage businesses
//
// Profile: { id, name, nameFrom: 'owner'|'idea'|'default', stage: 'running'|'starting'|'exploring', does, industry, about,
//   owner?, area?, currency, ai: { summary, focus: [], firstSteps: [], matches: [{ name, why, firstStep }] },
//   colors: { brand }, contact: {}, createdAt, sample?: true }
// nameFrom: 'owner' = the name the person typed · 'idea' = a working name Conroy made from their idea ("Candle business")
// · 'default' = no name yet ("My new business"). Screens greet a business by name only when hasOwnName(p).
// update() with a new, different name marks it 'owner'.
// The demo "Tasha's Beauty Salon" is the built-in sample (id 'sample', sample: true). All the rich demo content in
// js/data.js belongs to it. It can be removed and brought back. Stored on this device only: localStorage 'mc-businesses'.
import { DEMO } from './data.js';
import { openSheet, toast, esc } from './ui.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

const KEY = 'mc-businesses';
export const STAGES = {
  running: { label: 'Running a business', short: 'Running' },
  starting: { label: 'Starting a business', short: 'Starting' },
  exploring: { label: 'Finding my business', short: 'Exploring' },
};
export const stageLabel = (stage, short = false) => (STAGES[stage] || STAGES.running)[short ? 'short' : 'label'];
const DEFAULT_BRAND = '#E2B85E';

/** The built-in sample business (built from js/data.js). */
function sampleProfile(patch = {}) {
  const b = DEMO.business;
  const base = {
    id: 'sample', sample: true, name: b.name, nameFrom: 'owner', owner: b.owner, stage: 'running',
    does: 'Silk presses, braids and treatments', industry: 'Beauty and hair', about: `${b.tagline} (sample).`,
    area: b.area, currency: b.currency || 'JMD',
    contact: { phone: b.phone, whatsapp: b.whatsapp, email: b.email, website: b.website, address: b.address },
    ai: {
      summary: 'A Kingston salon known for silk presses and braids, with full Sundays and loyal regulars (sample).',
      focus: ['Fill the Sunday afternoon chairs', 'Get paid faster on open invoices', 'Show prices in every post'],
      firstSteps: [], matches: [],
    },
    colors: { brand: DEFAULT_BRAND },
    createdAt: DEMO.account.since,
  };
  return merge(base, patch);
}
/** What active() returns when there is no business at all (everything removed): a quiet starter, never stored. */
export const BLANK = Object.freeze({
  id: 'blank', blank: true, name: 'Your business', nameFrom: 'default', stage: 'exploring', does: '', industry: '', about: '', currency: 'JMD',
  ai: { summary: '', focus: [], firstSteps: [], matches: [] }, colors: { brand: DEFAULT_BRAND }, contact: {}, createdAt: null,
});

/* ------------------------------------------------------------------ storage */
function read() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (!v || typeof v !== 'object') v = {};
  return { list: Array.isArray(v.list) ? v.list.filter(p => p && p.id && p.id !== 'sample') : [], active: v.active || 'sample',
    sampleRemoved: !!v.sampleRemoved, samplePatch: v.samplePatch && typeof v.samplePatch === 'object' ? v.samplePatch : {},
    archived: Array.isArray(v.archived) ? v.archived.filter(p => p && p.id) : [] };
}
function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
let mem = null;                                          // in-memory copy (also the fallback when storage is blocked)
const state = () => (mem || (mem = read()));
function commit(s, detail) {
  mem = s; write(s);
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:business', { detail }));
}

/* ------------------------------------------------------------------ helpers */
function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
function merge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {})) out[k] = isObj(v) && isObj(a[k]) ? merge(a[k], v) : v;
  return out;
}
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
const arr = v => (Array.isArray(v) ? v.filter(Boolean).slice(0, 12) : []);
/** The names a business gets when it has none yet (per stage). Stored in the language in use; recognised in English too. */
const DEFAULT_NAMES = { running: 'My business', starting: 'My new business', exploring: 'My next business' };
const NAME_FROM = new Set(['owner', 'idea', 'default']);
const isDefaultName = name => { const n = clean(name); return !n || Object.values(DEFAULT_NAMES).some(d => n === d || n === t(d)); };
/** Where a profile's name came from: 'owner' (typed by the person) · 'idea' (a working name from their idea) · 'default'. */
export function nameSource(p = active()) {
  if (!p || p.blank) return 'default';
  if (p.sample) return 'owner';
  if (NAME_FROM.has(p.nameFrom)) return p.nameFrom;
  return isDefaultName(p.name) ? 'default' : 'owner';             // profiles saved before nameFrom existed
}
/** True when the person gave this business its name (so a screen may greet it by name). */
export const hasOwnName = (p = active()) => nameSource(p) === 'owner';
function normalise(p) {
  const stage = STAGES[p.stage] ? p.stage : 'running';
  const fallback = t(DEFAULT_NAMES[stage]);
  const ai = isObj(p.ai) ? p.ai : {};
  const given = clean(p.name).slice(0, 80);
  const from = !given ? 'default' : NAME_FROM.has(p.nameFrom) ? p.nameFrom : isDefaultName(given) ? 'default' : 'owner';
  return {
    ...p,
    // a default name follows the stage ("My next business" → "My new business" once they start one)
    name: from === 'default' && isDefaultName(given) ? fallback : given || fallback, nameFrom: from,
    // about: everything the person wrote about the business, never shortened (CHANGES-2026-12-12 §R3.2 "nothing they write is cut")
    // does: what it does, in their words, whole (spaces tidied, never cut: CHANGES-2026-12-12 §R3.2)
    stage, does: String(p.does ?? '').replace(/\s+/g, ' ').trim(), industry: clean(p.industry).slice(0, 80), about: String(p.about ?? '').trim(),
    owner: clean(p.owner).slice(0, 60) || undefined, currency: p.currency || 'JMD',
    ai: { summary: clean(ai.summary), focus: arr(ai.focus), firstSteps: arr(ai.firstSteps),
      matches: arr(ai.matches).map(m => (isObj(m) ? { name: clean(m.name), why: clean(m.why), firstStep: clean(m.firstStep) } : { name: clean(m), why: '', firstStep: '' })) },
    colors: { brand: DEFAULT_BRAND, ...(isObj(p.colors) ? p.colors : {}) },
    contact: isObj(p.contact) ? p.contact : {},
  };
}
const newId = () => 'b-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ------------------------------------------------------------------ the API */
/** Every profile: the person's own (oldest first), then the sample salon unless removed. */
export function list() {
  const s = state();
  return [...s.list.map(p => ({ ...p })), ...(s.sampleRemoved ? [] : [sampleProfile(s.samplePatch)])];
}
/** One profile by id (or null). */
export function get(id) { return list().find(p => p.id === id) || null; }
/** The id of the active business ('blank' when there is none). */
export function activeId() { return active().id; }
/** The active profile. Never null: with no business at all it is BLANK (a starter, not stored). */
export function active() {
  const all = list(), s = state();
  return all.find(p => p.id === s.active) || all[0] || { ...BLANK };
}
/** True when `p` (default: the active business) is the built-in sample. */
export const isSample = (p = active()) => !!(p && p.sample);
/** Two-letter monogram: "Tasha's Beauty Salon" → "TB" */
const MONO_SKIP = /^(?:a|an|the|my|our|your|his|her|their|its|and|of|n|next|new|first|business|company|co|ltd|limited|inc|llc|enterprises?|services?|shop|store)$/i;
const MONO_WORDS = /^(?:AN|AM|AS|AT|BE|BY|DO|GO|HE|IF|IN|IS|IT|ME|MY|NO|OF|OH|ON|OR|SO|TO|UP|US|WE)$/;
/** Two letters for a mark: the initials of the name's real words ("Tasha's Beauty Salon" → TB), never a little word
 *  ("Andre's next business" → A, not "AN"). */
export function monogram(name = active().name) {
  const all = String(name).replace(/['’]s\b/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const w = all.filter(x => !MONO_SKIP.test(x));
  const use = w.length ? w : all;
  const two = ((use[0]?.[0] || 'M') + (use[1]?.[0] || '')).toUpperCase();
  return MONO_WORDS.test(two) ? two[0] : two;
}

function fire(s, type, id, previous) {
  const now = (s.list.find(p => p.id === s.active) || (!s.sampleRemoved && s.active === 'sample')) ? s.active : null;
  const act = now || s.list[0]?.id || (s.sampleRemoved ? 'blank' : 'sample');
  s.active = act;
  commit(s, { type, id, active: act, previous, activeChanged: act !== previous });
}

/** Make `id` the active business. */
export function setActive(id) {
  const s = { ...state() }, prev = activeId();
  if (!get(id) || id === prev) return active();
  s.active = id; fire(s, 'active', id, prev);
  return active();
}
/**
 * Add a business. Missing fields get calm defaults. → the stored profile.
 * add(profile, { activate: true })  (the new business becomes active unless activate is false)
 */
export function add(profile, { activate = true } = {}) {
  const s = { ...state(), list: [...state().list] }, prev = activeId();
  const p = normalise({ ...profile, id: newId(), createdAt: new Date().toISOString(), sample: undefined });
  delete p.sample; delete p.blank;
  s.list.push(p);
  if (activate) s.active = p.id;
  fire(s, 'add', p.id, prev);
  return { ...p };
}
/** Change a business (deep-merges ai, colors, contact). Works for the sample too. → the updated profile. */
export function update(id, patch = {}) {
  const s = { ...state(), list: [...state().list] }, prev = activeId();
  if (id === 'sample') s.samplePatch = merge(s.samplePatch, patch);
  else {
    const i = s.list.findIndex(p => p.id === id); if (i < 0) return null;
    // a new name the person typed (Account › Edit details) is theirs now, unless the caller says where it came from
    const renamed = 'name' in patch && !('nameFrom' in patch) && clean(patch.name) && clean(patch.name) !== s.list[i].name;
    s.list[i] = normalise(merge(s.list[i], { ...patch, ...(renamed ? { nameFrom: 'owner' } : {}), id, createdAt: s.list[i].createdAt }));
  }
  fire(s, 'update', id, prev);
  return get(id);
}
/**
 * Remove a business from the list. → undo(), which puts it back exactly where it was (and active again if it was).
 * remove(id, { keep: true })  → "Keep everything": the profile moves to archived() with all its files, notes and
 *                               Brain memories untouched, and can be brought back any time with bringBack(id).
 * remove(id)                  → "Delete everything": the profile is gone. The CALLER also erases its made items
 *                               (made.js) and memories (brain.forgetBusiness) once the Undo window has passed.
 * The UI never calls this "Delete business": the action is "Remove business", then it asks keep or delete everything.
 */
export function remove(id, { keep = false } = {}) {
  const before = JSON.parse(JSON.stringify(state())), prev = activeId();
  const s = { ...state(), list: [...state().list], archived: [...(state().archived || [])] };
  const prof = get(id);
  if (!prof) return () => {};
  if (id === 'sample') s.sampleRemoved = true;
  else { const i = s.list.findIndex(p => p.id === id); s.list.splice(i, 1); }
  if (keep) s.archived = [...s.archived.filter(p => p.id !== id), { ...prof, archivedAt: new Date().toISOString() }];
  else s.archived = s.archived.filter(p => p.id !== id);
  fire(s, keep ? 'archive' : 'remove', id, prev);
  let done = false;
  return function undo() {
    if (done) return; done = true;
    const p0 = activeId();
    fire({ ...before }, 'restore', id, p0);
  };
}
/** Businesses removed with "Keep everything" (newest first): their files, notes and memories are still on this device. */
export function archived() { return [...(state().archived || [])].sort((a, b) => String(b.archivedAt).localeCompare(String(a.archivedAt))).map(p => ({ ...p })); }
/** Bring back a business removed with "Keep everything". { activate: true } also switches to it. → the profile */
export function bringBack(id, { activate = false } = {}) {
  const s = { ...state(), list: [...state().list], archived: [...(state().archived || [])] }, prev = activeId();
  const i = s.archived.findIndex(p => p.id === id); if (i < 0) return null;
  const [p] = s.archived.splice(i, 1); delete p.archivedAt;
  if (id === 'sample') s.sampleRemoved = false; else s.list.push(p);
  if (activate) s.active = id;
  fire(s, 'restore', id, prev);
  return get(id);
}
/** Erase a kept (archived) business for good. The caller also erases its made items and Brain memories. */
export function eraseArchived(id) {
  const s = { ...state(), archived: (state().archived || []).filter(p => p.id !== id) }, prev = activeId();
  fire(s, 'erase', id, prev);
}
/** Bring the sample salon back (after remove('sample')). { activate: true } also switches to it. */
export function restoreSample({ activate = false } = {}) {
  const s = { ...state(), sampleRemoved: false, archived: (state().archived || []).filter(p => p.id !== 'sample') }, prev = activeId();
  if (activate) s.active = 'sample';
  fire(s, 'restore', 'sample', prev);
  return get('sample');
}
/** Listen for changes: onChange(detail => …) → off() */
export function onChange(fn) {
  const h = e => fn(e.detail);
  document.addEventListener('mc:business', h);
  return () => document.removeEventListener('mc:business', h);
}
/** Re-read storage (another tab changed it). */
export function reload() { mem = null; return active(); }
if (typeof window !== 'undefined') addEventListener('storage', e => { if (e.key === KEY) { const prev = mem ? activeId() : null; mem = null; document.dispatchEvent(new CustomEvent('mc:business', { detail: { type: 'sync', id: null, active: activeId(), previous: prev, activeChanged: prev !== activeId() } })); } });

/* ------------------------------------------------------------------ the switcher sheet (shell: sidebar card + phone top-bar chip) */
/**
 * openBusinessSwitcher() → Promise<id|null>: the list (active one marked), tap to switch, "Add another business"
 * (→ #welcome?add=1) and "Manage businesses" (→ #account).
 */
export async function openBusinessSwitcher() {
  const cur = activeId();
  const all = list();
  // round 3 (CHANGES-2026-12-12 §R3.4): with more than one account on this device, each account's businesses sit under
  // its own name or email, the account in use first, so another account's businesses never look like this one's.
  // js/accounts.js is already loaded by the shell (app.js), so this import is instant.
  let acc = null;
  try { acc = await import('./accounts.js'); } catch (e) { acc = null; }
  const accts = acc ? acc.list() : [];
  const now = acc && accts.length > 1 ? acc.current().id : null;
  const groups = now ? [accts.find(a => a.id === now), ...accts.filter(a => a.id !== now)].filter(Boolean)
    .map(a => ({ a, items: all.filter(p => acc.accountOf(p) === a.id) })).filter(g => g.items.length) : [];
  if (!groups.length) groups.push({ a: null, items: all });
  const sub = p => (p.sample ? 'Sample business · demo data' : p.kind === 'crm' ? 'CRM & Accounting' : stageLabel(p.stage));
  const row = p => `
      <li><button type="button" class="list-row bizs__row" data-biz="${esc(p.id)}" aria-pressed="${p.id === cur}">
        <span class="bizs__mono" aria-hidden="true" style="--brand:${esc(p.colors?.brand || DEFAULT_BRAND)}" translate="no">${esc(monogram(p.name))}</span>
        <span class="list-row__body"><span class="list-row__title" translate="no">${esc(p.name)}</span>
          <span class="list-row__sub">${esc(sub(p))}</span></span>
        <span class="list-row__trail">${p.id === cur ? `<span class="pill pill--gold">Active</span>` : ''}${icon(p.id === cur ? 'check' : 'chevron-right', { cls: 'list-row__chev' })}</span>
      </button></li>`;
  const body = document.createElement('div');
  body.className = 'bizs';
  body.innerHTML = groups.map((g, i) => `
    ${g.a ? `<h3 class="bizs__acct" id="bizs-a-${i}"><span class="bizs__acct-n" translate="no"><bdi>${esc(acc.label(g.a))}</bdi></span>${g.a.id === now ? `<span class="pill">${esc(t('In use'))}</span>` : ''}</h3>` : ''}
    <ul class="list bizs__list" role="list"${g.a ? ` aria-labelledby="bizs-a-${i}"` : ''}>${g.items.map(row).join('') || `<li class="bizs__none"><p class="muted">No business yet. Add one and Conroy will help you set it up.</p></li>`}</ul>`).join('');
  const foot = `<a class="btn btn--gold btn--block" href="#welcome?add=1" data-biz-add>${icon('plus')}<span>Add another business</span></a>
    <a class="btn btn--ghost btn--block" href="#account" data-biz-manage>${icon('gear')}<span>Manage businesses</span></a>`;
  let picked = null;
  const s = openSheet({ title: 'Your businesses', eyebrow: 'Switch business', body, foot, size: 'sm', className: 'bizs-sheet', initialFocus: '.bizs__row[aria-pressed="true"]' });
  body.querySelectorAll('[data-biz]').forEach(b => b.addEventListener('click', () => {
    picked = b.dataset.biz;
    s.close('picked');
    if (picked !== cur) { const p = setActive(picked); toast(t('Switched to {name}', { name: p.name }), { tone: 'success', icon: 'check' }); }
  }));
  s.foot.querySelectorAll('a').forEach(a => a.addEventListener('click', () => s.close('navigate')));
  return s.closed.then(() => picked);
}
