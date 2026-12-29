/* The dashboard's side of the shared data. The website reads exactly what is
   written here: this browser in demo mode, Supabase once connected. */
import { config } from '../../site.config.js';
import { connected } from '../../assets/js/core/backend.js';
import { allData, loadCatalog, saveCatalog, useSite } from '../../assets/js/core/catalog.js';
import { keepPicture, pic, readyPictures } from '../../assets/js/core/pictures.js';
import { amount, changedSettings, known, merge, saveSettings, useSettings } from '../../assets/js/core/settings.js';
import { onChange, read, write } from '../../assets/js/core/storage.js';

export { connected };
export const S = { orders: [], requests: [], bank: {} };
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
export const list = (table) => allData()[table];

/* ---------- Signing in ---------- */
export async function start() {
  if (!connected) return sessionStorage.getItem('prs:owner') === '1';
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
  if (!connected) { sessionStorage.setItem('prs:owner', '1'); return; }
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
export async function signOutOthers() {
  try { return !(await sb.auth.signOut({ scope: 'others' })).error; } catch { return false; }
}
export async function signOut() {
  sessionStorage.removeItem('prs:owner');
  if (sb) await sb.auth.signOut();
  location.reload();
}

/* ---------- Loading ---------- */
const fromRow = ({ owner_note: ownerNote, paid_at: paidAt, created_at: createdAt, ...r }) => ({ ...r, ownerNote, paidAt, createdAt });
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
export async function loadInbox() {
  if (!connected) { S.orders = read('orders', []); S.requests = read('requests', []); await readyPictures(S.requests.map((r) => r.picture)).catch(() => {}); return; }
  const [o, r] = await Promise.all(['orders', 'requests'].map((t) => sb.from(t).select('*').order('created_at', { ascending: false }).limit(1000)));
  S.orders = need(o).map(fromRow); S.requests = need(r).map(fromRow);
}

/* Calls back when an order or request arrives or changes, from anywhere. */
export function live(fn) {
  const again = async () => {
    const before = new Set([...S.orders, ...S.requests].map((r) => r.reference));
    try { await loadInbox(); } catch { return; }
    fn({ orders: S.orders.filter((r) => !before.has(r.reference)), requests: S.requests.filter((r) => !before.has(r.reference)) });
  };
  if (!connected) { onChange('orders', again); onChange('requests', again); return; }
  const channel = sb.channel('inbox');
  for (const table of ['orders', 'requests']) channel.on('postgres_changes', { event: '*', schema: 'public', table }, again);
  channel.subscribe();
  setInterval(again, 60000); // in case the live line drops
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
}

/* ---------- Saving ---------- */
/* Replace one list. Only the rows that differ are sent, so undo is simply
   saving the earlier list again. */
export async function commit(table, next) {
  const before = list(table);
  if (connected) {
    const row = (r, i) => ({ ...Object.fromEntries(COLS[table].map((c) => [c, r[c] ?? null])), position: i });
    const was = new Map(before.map((r, i) => [r.id, JSON.stringify(row(r, r.position ?? i))]));
    const changed = next.map(row).filter((r) => was.get(r.id) !== JSON.stringify(r));
    const gone = before.filter((r) => !next.some((n) => n.id === r.id)).map((r) => r.id);
    if (changed.length) need(await sb.from(table).upsert(changed));
    if (gone.length) need(await sb.from(table).delete().in('id', gone));
    next = next.map((r, i) => ({ ...r, position: i }));
  }
  if (connected) allData()[table] = next;
  else if (!saveCatalog({ ...allData(), [table]: next })) throw new Error('This browser is out of space, so that did not save.');
  return before;
}
export async function patchSettings(changes) {
  if (!connected) { if (!saveSettings(changes)) throw new Error('This browser is blocking storage, so that did not save.'); return; }
  const next = merge(changedSettings(), changes);
  need(await sb.from('site_settings').update({ data: next }).eq('id', true).select());
  useSettings(next);
}
export async function saveBank(bank) {
  if (connected) need(await sb.from('bank_details').update({ data: bank }).eq('id', true).select()); else write('bank', bank);
  S.bank = bank;
}
export const bankNow = () => ({ ...Object.fromEntries(Object.entries(config.bank).map(([k, v]) => [k, known(v) || ''])), ...S.bank });

/* table: 'orders' or 'requests'. A new status is added to the history. */
export async function update(table, ref, changes) {
  const all = S[table], r = all.find((x) => x.reference === ref);
  const next = { ...r, ...changes };
  if (changes.status && changes.status !== r.status) next.history = [...r.history, { status: changes.status, at: new Date().toISOString() }];
  if (connected) {
    const row = { status: next.status, history: next.history, owner_note: next.ownerNote };
    if (table === 'orders') Object.assign(row, { delivery: next.delivery, extra: next.extra, paid_at: next.paidAt });
    need(await sb.from(table).update(row).eq('reference', ref).select());
  }
  S[table] = S[table].map((x) => (x.reference === ref ? next : x));
  if (!connected) write(table, read(table, []).map((x) => (x.reference === ref ? next : x)));
  return next;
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
