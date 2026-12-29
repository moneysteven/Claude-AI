/* Orders and requests, from the customer's side: place one, or look one up.
   With Supabase the database works out every price itself (supabase/setup.sql).
   Demo mode follows the same rules here, in this browser. */
import { connected, rpc, sendPrivate } from './backend.js';
import { canOrder, getItem, priceOf, reloadCatalog } from './catalog.js';
import { keepPicture } from './pictures.js';
import { amount, getSettings, known, paused } from './settings.js';
import { read, write } from './storage.js';

/* The steps a customer sees. Only the owner moves an order past the first. */
export const ORDER_STATUSES = [
  { id: 'received', label: 'Order received - awaiting confirmation', short: 'New' },
  { id: 'confirmed', label: 'Confirmed', short: 'Confirmed' },
  { id: 'paid', label: 'Payment received', short: 'Paid' },
  { id: 'preparing', label: 'Preparing your charts', short: 'Preparing' },
  { id: 'sent', label: 'Ready for pickup / Sent', short: 'Ready / Sent' },
  { id: 'completed', label: 'Completed', short: 'Completed' },
  { id: 'cancelled', label: 'Cancelled', short: 'Cancelled' },
];
export const REQUEST_STATUSES = [
  { id: 'received', label: 'Request received' }, { id: 'contacted', label: 'Contacted' }, { id: 'quoted', label: 'Quote sent' },
  { id: 'accepted', label: 'Accepted' }, { id: 'completed', label: 'Completed' }, { id: 'declined', label: 'Closed' },
];

/* The "sent" step, worded for the delivery method the customer chose. */
export const statusLabel = (id, delivery) => {
  if (id === 'sent' && delivery) return delivery.method === 'pickup' ? 'Ready for pickup' : `Sent with ${delivery.name}`;
  return ORDER_STATUSES.find((s) => s.id === id)?.label || id;
};

/* What is still to be agreed before a total can be shown. */
export const totalOf = (o) => (o.delivery.fee === null || o.extra === null ? null : o.subtotal + o.delivery.fee + o.extra);

/* No 0/O, 1/I/L, so a reference can be read out over the phone. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function reference(taken) {
  let ref;
  do { ref = 'PRS-' + Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => ALPHABET[n % ALPHABET.length]).join(''); } while (taken.has(ref));
  return ref;
}
export const phoneKey = (s = '') => s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const refKey = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^PRS/, '');

function insert(list, record) {
  const all = read(list, []), now = new Date().toISOString();
  const taken = new Set([...read('orders', []), ...read('requests', [])].map((r) => r.reference));
  const saved = { ...record, reference: reference(taken), status: 'received', createdAt: now, history: [{ status: 'received', at: now }], ownerNote: '' };
  if (!write(list, [saved, ...all])) throw new Error('This browser is blocking storage, so it could not be saved.');
  return saved;
}

/* What the customer may see: never the private note. The bank details come
   along only once there is a full total to pay. */
function visible(order) {
  const { ownerNote, ...o } = order, bank = { ...getSettings().bank, ...read('bank', {}) };
  return { ...o, total: totalOf(o), bank: totalOf(o) !== null && known(bank.accountNumber) && o.status !== 'cancelled' ? bank : null };
}

/* items: [{ id, qty, personalization }]. seen: the subtotal on the customer's
   screen, so nobody orders at a price they have not seen. */
export async function placeOrder({ customer, delivery, items, seen }) {
  if (connected) return rpc('place_order', { customer, delivery, items, seen });
  await reloadCatalog(); // the prices stored now, not the ones this page opened with
  if (paused()) throw new Error(paused());
  if (!items.length) throw new Error('Your cart is empty.');
  const settings = getSettings(), method = settings.delivery.methods.find((m) => m.id === delivery.method && !m.hidden);
  if (!method) throw new Error('Choose a delivery method.');
  const each = amount(settings.pricing.personalization);
  let subtotal = 0, extra = 0;
  const lines = items.map(({ id, qty, personalization }) => {
    const p = getItem(id);
    if (!canOrder(p)) throw new Error(`${p?.title || 'One of these charts'} can't be ordered right now. Please remove it from your cart.`);
    const unit = priceOf(p); subtotal += unit * qty;
    if (personalization) extra = each === null || extra === null ? null : extra + each * qty;
    return { id, title: p.title, qty, unit, personalization: personalization || '', ...(p.inside ? { inside: p.inside } : {}) };
  });
  if (seen !== subtotal) throw Object.assign(new Error('A price has changed since you opened this page. Please check the new total.'), { hint: 'price' });
  return visible(insert('orders', { customer, delivery: { ...delivery, name: method.name, fee: amount(method.fee) }, items: lines, subtotal, extra, paidAt: null }));
}

export async function trackOrder(ref, contact) {
  if (connected) return rpc('track_order', { ref, contact });
  const o = read('orders', []).find((x) => refKey(x.reference) === refKey(ref)), c = contact.trim();
  if (!o) return null;
  const ok = c.includes('@') ? c.toLowerCase() === (o.customer.email || '').toLowerCase() : phoneKey(c).length >= 7 && phoneKey(c) === phoneKey(o.customer.phone);
  return ok ? visible(o) : null;
}

/* kind: 'custom' or 'school'. picture: an optional reference photo. */
export async function placeRequest(kind, { customer, details, picture }) {
  let file = null;
  if (picture) { const name = `${crypto.randomUUID()}.jpg`; file = connected ? await sendPrivate(name, picture) : await keepPicture(name, picture); }
  if (connected) return rpc('place_request', { kind, customer, details, picture: file });
  return insert('requests', { kind, customer, details, picture: file });
}
