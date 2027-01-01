/* The dashboard's side of the shared data. The website reads exactly what is
   written here: this browser in demo mode, Supabase once connected. */
import { config } from '../../site.config.js';
import { connected, demo } from '../../assets/js/core/backend.js';
import { allData, loadCatalog, saveCatalog, useSite } from '../../assets/js/core/catalog.js';
import { dropPicture, keepPicture, pic, readyPictures } from '../../assets/js/core/pictures.js';
import { amount, changedSettings, getSettings, known, merge, saveSettings, useSettings } from '../../assets/js/core/settings.js';
import { onChange, read, write } from '../../assets/js/core/storage.js';

export { connected, demo };
/* more: whether older finished ones are still waiting in the database. */
export const S = { orders: [], requests: [], bank: {}, more: { orders: false, requests: false } };
const TABLES = ['grades', 'subjects', 'products', 'bundles'];
const COLS = {
  grades: ['id', 'name', 'note', 'hidden'], subjects: ['id', 'grade', 'slug', 'name', 'hidden', 'sample'],
  products: ['id', 'title', 'grades', 'subject', 'type', 'size', 'finish', 'price', 'wide', 'description', 'previews', 'photos', 'personalizable', 'status', 'featured', 'sample', 'added'],
  bundles: ['id', 'name', 'products', 'price', 'published', 'sample'],
};
let sb = null;
export const account = { email: '' };
const need = ({ data, error }) => {
  if (error) { console.warn(error.message); throw new Error('That did not save. Check your connection, or sign in again.'); }
  return data;
};
/* A save that changed nothing is a failure, not a success. */
const kept = (res, least = 1) => {
  const rows = need(res);
  if (!rows || rows.length < least) throw new Error('That did not save. It may have been changed or removed on another device, or you may need to sign in again.');
  return rows;
};
export const list = (table) => allData()[table];

/* ---------- Signing in ---------- */
/* Set when the page was opened from a password email: 'reset' or 'expired'. */
export let arrival = '';
export async function start() {
  if (demo) return sessionStorage.getItem('prs:owner') === '1';
  if (!connected) return false;
  if (/[#&]type=recovery/.test(location.hash)) arrival = 'reset';
  if (/[#&]error(_code)?=/.test(location.hash)) { arrival = 'expired'; history.replaceState(null, '', location.pathname); }
  const { createClient } = await import('../../assets/vendor/supabase.js');
  sb = createClient(config.supabase.url, config.supabase.anonKey);
  const { data } = await sb.auth.getSession();
  account.email = data.session?.user?.email || '';
  return !!data.session && isOwner();
}
async function isOwner() {
  const { data } = await sb.rpc('is_owner');
  if (!data) await sb.auth.signOut();
  return !!data;
}
export async function signIn(email, password) {
  if (demo) { sessionStorage.setItem('prs:owner', '1'); return; }
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.status === 400 ? 'That email and password do not match.' : 'Could not sign in just now. Please try again.');
  if (!await isOwner()) throw new Error('This account cannot open the dashboard.');
  account.email = email;
}
/* Signs in again to prove the current password, then sets the new one.
   Returns whether every other session was signed out. An error about one box
   carries its name in `field`. Nothing here is logged. */
export async function changePassword(current, next) {
  const fail = (text, field) => Object.assign(new Error(text), { field });
  const common = (e) => {
    if (e.status === 429) return fail('Too many tries. Please wait a few minutes, then try again.');
    if (!e.status || e.status >= 500) return fail('Could not reach Supabase. Check your connection, then try again.');
    return null;
  };
  const { error: no } = await sb.auth.signInWithPassword({ email: account.email, password: current });
  if (no) throw common(no) || (no.code === 'invalid_credentials' || no.status === 400 ? fail('That is not your current password.', 'current') : fail('Could not check your password. Please sign out, sign in and try again.'));
  // Supabase also checks current_password itself when that setting is on.
  const { error } = await sb.auth.updateUser({ password: next, current_password: current });
  if (error) {
    // The answer was lost, so the change may or may not have gone through.
    if (!error.status || error.status >= 500) throw fail('The connection dropped before we could confirm the change. Please try again. If your current password is refused, your new one is already in place.');
    throw common(error) || ({
      same_password: fail('Please choose a password that is different from your current one.', 'next'),
      weak_password: fail('That password is too easy to guess. Please try a longer or less common one.', 'next'),
    })[error.code] || (/^current_password/.test(error.code) ? fail('That is not your current password.', 'current') : fail('Your password was not changed. Please sign out, sign in and try again.'));
  }
  return signOutOthers();
}
/* Forgotten password: an email with a link back to this page. */
export async function askReset(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL('owner/', document.baseURI).href });
  if (error?.status === 429) throw new Error('An email was sent a moment ago. Please wait a few minutes before asking again.');
  if (error) throw new Error('The email could not be sent just now. Please try again later.');
}
export async function setPassword(next) {
  const { error } = await sb.auth.updateUser({ password: next });
  if (error) throw new Error(({ same_password: 'That is your old password. Please choose a different one.', weak_password: 'That password is too easy to guess. Please try a longer one.' })[error.code] || 'Your password was not changed. The link may have run out. Please ask for a new one.');
  arrival = ''; await signOutOthers();
}
export async function signOutOthers() {
  try { return !(await sb.auth.signOut({ scope: 'others' })).error; } catch { return false; }
}
export async function signOut() {
  sessionStorage.removeItem('prs:owner');
  if (sb) await sb.auth.signOut();
  location.reload();
}

/* ---------- Loading ---------- */
const fromRow = ({ owner_note: ownerNote, paid_at: paidAt, created_at: createdAt, erased_at: erasedAt, updated_at: updatedAt, request_key: _, ...r }) => ({ ...r, ownerNote, paidAt, createdAt, erasedAt, updatedAt });
export async function loadAll() {
  if (!connected) { await loadCatalog(); S.bank = read('bank', {}); await loadInbox(); return; }
  const [rows, settings, bank] = await Promise.all([
    Promise.all(TABLES.map(async (t) => [t, need(await sb.from(t).select('*').order('position'))])),
    sb.from('site_settings').select('data').single().then(need), sb.from('bank_details').select('data').single().then(need), loadInbox(),
  ]);
  useSite({ ...Object.fromEntries(rows), settings: settings.data });
  S.bank = bank.data;
  // The database needs the prices and delivery methods itself, to work out totals.
  if (!settings.data.pricing) await patchSettings({ pricing: { chart: config.pricing.chart }, delivery: { methods: config.delivery.methods.map((m) => ({ ...m, fee: amount(m.fee) })) } });
}
const DONE = { orders: ['completed', 'cancelled'], requests: ['completed', 'declined'] };
const PAGE = 50, latestFirst = (a, b) => b.createdAt.localeCompare(a.createdAt);
let since = '1970-01-01T00:00:00Z';
const add = (table, rows) => {
  const all = new Map(S[table].map((r) => [r.reference, r]));
  for (const r of rows) { const n = fromRow(r); all.set(n.reference, n); if (n.updatedAt > since) since = n.updatedAt; }
  S[table] = [...all.values()].sort(latestFirst);
};
/* Everything still open, and the newest finished ones. The rest comes a page at a time. */
export async function loadInbox() {
  if (!connected) { S.orders = read('orders', []); S.requests = read('requests', []); await readyPictures(S.requests.map((r) => r.picture)).catch(() => {}); return; }
  await Promise.all(['orders', 'requests'].map(async (t) => {
    const done = `(${DONE[t].join(',')})`;
    const [open] = await Promise.all([sb.from(t).select('*').not('status', 'in', done).order('created_at', { ascending: false }).limit(1000), older(t)]);
    add(t, need(open));
  }));
}
export async function older(table, size = PAGE) {
  if (!connected) return;
  const have = S[table].filter((r) => DONE[table].includes(r.status)), last = have.at(-1);
  let q = sb.from(table).select('*').in('status', DONE[table]).order('created_at', { ascending: false }).limit(size);
  if (last) q = q.lt('created_at', last.createdAt);
  const rows = need(await q);
  add(table, rows); S.more[table] = rows.length === size;
}
export async function loadEvery(table) { while (S.more[table]) await older(table, 500); }
export async function findOne(table, ref) {
  if (!connected) return false;
  const rows = need(await sb.from(table).select('*').eq('reference', ref));
  add(table, rows); return rows.length > 0;
}

/* Calls back when an order or request arrives or changes, from anywhere. Only rows
   changed since the last look are fetched. */
export function live(fn) {
  const news = (before) => ({ orders: S.orders.filter((r) => !before.has(r.reference)), requests: S.requests.filter((r) => !before.has(r.reference)) });
  const have = () => new Set([...S.orders, ...S.requests].map((r) => r.reference));
  let looking = null;
  const look = async () => {
    const before = have(), was = JSON.stringify([S.orders, S.requests]);
    try {
      if (!connected) await loadInbox();
      else {
        const from = new Date(Date.parse(since) - 30000).toISOString(); // a small overlap, for saves that finish out of order
        await Promise.all(['orders', 'requests'].map(async (t) => add(t, need(await sb.from(t).select('*').gt('updated_at', from).order('updated_at').limit(500)))));
      }
    } catch { return; }
    // Only what has just been placed counts as new, not an old one changed elsewhere.
    const n = news(before), fresh = (r) => r.status === 'received';
    if (JSON.stringify([S.orders, S.requests]) !== was) fn({ orders: n.orders.filter(fresh), requests: n.requests.filter(fresh) });
  };
  const again = () => (looking ??= look().finally(() => { looking = null; }));
  if (!connected) { onChange('orders', again); onChange('requests', again); return; }
  const channel = sb.channel('inbox');
  for (const table of ['orders', 'requests']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (e) => {
      if (e.eventType !== 'DELETE') { again(); return; }
      S[table] = S[table].filter((r) => r.reference !== e.old.reference); fn({ orders: [], requests: [] });
    });
  }
  channel.subscribe();
  setInterval(() => { if (!document.hidden) again(); }, 60000); // in case the live line drops
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
}

/* Says when a save starts and ends, so the screen can show it (saving.js). */
export const tell = (detail) => dispatchEvent(new CustomEvent('saving', { detail }));
const told = (save) => async (...a) => { tell('start'); try { const r = await save(...a); tell('done'); return r; } catch (err) { tell('failed'); throw err; } };
export const commit = told(commit_), patchSettings = told(patchSettings_), saveBank = told(saveBank_), update = told(update_), eraseDetails = told(eraseDetails_), setSpamCheck = told(setSpamCheck_);

/* ---------- Saving ---------- */
/* Replace one list. Only the rows that differ are sent, so undo is simply
   saving the earlier list again. */
async function commit_(table, next) {
  const before = list(table);
  if (connected) {
    const row = (r, i) => ({ ...Object.fromEntries(COLS[table].map((c) => [c, r[c] ?? null])), position: i });
    const was = new Map(before.map((r, i) => [r.id, JSON.stringify(row(r, r.position ?? i))]));
    const changed = next.map(row).filter((r) => was.get(r.id) !== JSON.stringify(r));
    const gone = before.filter((r) => !next.some((n) => n.id === r.id)).map((r) => r.id);
    if (changed.length) kept(await sb.from(table).upsert(changed).select('id'), changed.length);
    if (gone.length) kept(await sb.from(table).delete().in('id', gone).select('id'));
    next = next.map((r, i) => ({ ...r, position: i }));
  }
  if (connected) allData()[table] = next;
  else if (!saveCatalog({ ...allData(), [table]: next })) throw new Error('This browser is out of space, so that did not save.');
  return before;
}
async function patchSettings_(changes) {
  if (!connected) { if (!saveSettings(changes)) throw new Error('This browser is blocking storage, so that did not save.'); return; }
  const next = merge(changedSettings(), changes);
  kept(await sb.from('site_settings').update({ data: next }).eq('id', true).select('id'));
  useSettings(next);
}
async function saveBank_(bank) {
  if (connected) kept(await sb.from('bank_details').update({ data: bank }).eq('id', true).select('id')); else write('bank', bank);
  S.bank = bank;
}
export const bankNow = () => ({ ...Object.fromEntries(Object.entries(config.bank).map(([k, v]) => [k, known(v) || ''])), ...S.bank });

/* table: 'orders' or 'requests'. A new status is added to the history. */
async function update_(table, ref, changes) {
  const all = S[table], r = all.find((x) => x.reference === ref);
  const next = { ...r, ...changes };
  if (changes.status && changes.status !== r.status) next.history = [...r.history, { status: changes.status, at: new Date().toISOString() }];
  if (connected) {
    const row = { status: next.status, history: next.history, owner_note: next.ownerNote };
    if (table === 'orders') Object.assign(row, { delivery: next.delivery, extra: next.extra, paid_at: next.paidAt, meeting: next.meeting ?? null });
    kept(await sb.from(table).update(row).eq('reference', ref).select('reference'));
  }
  S[table] = S[table].map((x) => (x.reference === ref ? next : x));
  if (!connected) write(table, read(table, []).map((x) => (x.reference === ref ? next : x)));
  return next;
}

/* ---------- Customers' personal details ---------- */
const NOBODY = { name: 'Details removed', phone: '', email: '' };
/* What stays after personal details are removed: what was ordered, and the money. */
function blank(table, r) {
  if (table === 'orders') return { customer: NOBODY, delivery: { ...r.delivery, parish: '', address: '', note: '', meet: '' }, meeting: null, items: r.items.map(({ personalization, ...i }) => i), ownerNote: '' };
  const { topic, grade, grades, subject, quantity, delivery } = r.details;
  return { customer: NOBODY, details: JSON.parse(JSON.stringify({ topic, grade, grades, subject, quantity, delivery })), picture: null, ownerNote: '' };
}
async function dropReference(path) {
  if (!path) return;
  if (!connected) { await dropPicture(path); return; }
  const { error } = await sb.storage.from('references').remove([path]);
  if (error) throw new Error('The customer\'s picture could not be deleted, so nothing was changed. Please try again.');
}
async function eraseDetails_(table, ref, r = S[table].find((x) => x.reference === ref)) {
  await dropReference(r.picture);
  const less = { ...blank(table, r), erasedAt: new Date().toISOString() };
  if (connected) { const { ownerNote, erasedAt, ...rest } = less; kept(await sb.from(table).update({ ...rest, owner_note: ownerNote, erased_at: erasedAt }).eq('reference', ref).select('reference')); }
  S[table] = S[table].map((x) => (x.reference === ref ? { ...x, ...less } : x));
  if (!connected) write(table, read(table, []).map((x) => (x.reference === ref ? { ...x, ...less } : x)));
}
export async function removeRecord(table, ref) {
  await dropReference(S[table].find((x) => x.reference === ref)?.picture);
  if (connected) kept(await sb.from(table).delete().eq('reference', ref).select('reference'));
  S[table] = S[table].filter((x) => x.reference !== ref);
  if (!connected) write(table, read(table, []).filter((x) => x.reference !== ref));
}

/* ---------- Housekeeping: once a day, when the dashboard opens ---------- */
async function everything(query) {
  const out = [];
  for (let at = 0; ; at += 1000) { const rows = need(await query().range(at, at + 999)); out.push(...rows); if (rows.length < 1000) return out; }
}
async function sweep(bucket, used) {
  const files = [], old = Date.now() - 864e5; // a day's grace covers Undo and uploads still being saved
  for (let offset = 0; ; offset += 1000) { const { data, error } = await sb.storage.from(bucket).list('', { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }); if (error) return; files.push(...data); if (data.length < 1000) break; }
  const spare = files.filter((f) => f.id && !used.has(f.name) && Date.parse(f.created_at) < old).map((f) => f.name);
  for (let i = 0; i < spare.length; i += 100) await sb.storage.from(bucket).remove(spare.slice(i, i + 100));
}
/* Deletes pictures nothing uses any more, and, when the owner has switched it on,
   removes personal details from finished records past their time. Returns how many. */
export async function tidy() {
  if (!connected || Date.now() - read('tidied', 0) < 864e5) return 0;
  const products = await everything(() => sb.from('products').select('id, previews, photos').order('id'));
  await sweep('previews', new Set(products.flatMap((p) => [p.previews, ...(p.photos || [])]).flatMap((x) => [x?.front, x?.small, x?.wall]).filter(Boolean).map((u) => decodeURIComponent(u.split('/').pop()))));
  await sweep('references', new Set((await everything(() => sb.from('requests').select('reference, picture').not('picture', 'is', null).order('reference'))).map((r) => r.picture)));
  const { autoErase, keepMonths } = getSettings().legal, months = amount(keepMonths);
  let n = 0;
  if (autoErase === true && months > 0) {
    const cut = new Date(); cut.setMonth(cut.getMonth() - months);
    for (const t of ['orders', 'requests']) for (const row of need(await sb.from(t).select('*').in('status', DONE[t]).is('erased_at', null).lt('updated_at', cut.toISOString()).limit(200))) { await eraseDetails(t, row.reference, fromRow(row)); n++; }
  }
  write('tidied', Date.now());
  return n;
}

/* ---------- Backup, alerts and the spam check ---------- */
/* Everything except bank details and passwords. */
export async function backup() {
  await Promise.all(['orders', 'requests'].map(loadEvery));
  return { made: new Date().toISOString(), shop: 'PRSamuels Designz', note: 'Bank details are left out on purpose.', ...Object.fromEntries(TABLES.map((t) => [t, list(t)])), settings: changedSettings(), orders: S.orders, requests: S.requests };
}
const call = async (name, body) => { const { data, error } = await sb.functions.invoke(name, { body }); return error ? null : data; };
export async function testEmail() {
  if (!(await call('notify-owner', { test: true }))?.ok) throw new Error('The test email was not sent. Email alerts still need to be set up in Supabase. The steps are in supabase/README.md.');
  await patchSettings({ alerts: { email: true } });
}
async function setSpamCheck_(key) {
  if (key && !(await call('human-check', { ready: true }))?.ready) throw new Error('The check is not set up in Supabase yet, so it was not switched on. Customers could not have ordered.');
  await patchSettings({ security: { turnstile: key } });
}

/* ---------- Pictures: only finished, watermarked previews come this far ---------- */
export async function savePreview(name, blob) {
  if (!connected) return keepPicture(name, blob);
  need(await sb.storage.from('previews').upload(name, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return sb.storage.from('previews').getPublicUrl(name).data.publicUrl;
}
export async function customerPicture(path) {
  if (!path) return '';
  if (!connected) return pic(path);
  const { data } = await sb.storage.from('references').createSignedUrl(path, 3600);
  return data?.signedUrl || '';
}
