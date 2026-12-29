/* Orders and requests, demo mode: everything is kept in this browser.
   All functions are async so the Supabase version can replace them
   without changing any page. */
import { read, write } from './storage.js';
import { getSettings, known } from './settings.js';

/* Only the owner moves an order past "received". */
export const ORDER_STATUSES = [
  { id: 'received', label: 'Order received - awaiting confirmation' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'paid', label: 'Payment received' },
  { id: 'preparing', label: 'Preparing your charts' },
  { id: 'sent', label: 'Ready for pickup / Sent' },
  { id: 'completed', label: 'Completed' },
];

/* The "sent" step, worded for the delivery method the customer chose. */
export const statusLabel = (id, methodId) => {
  if (id === 'sent' && methodId) {
    const m = getSettings().delivery.methods.find((x) => x.id === methodId);
    return methodId === 'pickup' ? 'Ready for pickup' : `Sent with ${m?.name}`;
  }
  return ORDER_STATUSES.find((s) => s.id === id)?.label || id;
};

/* No 0/O, 1/I/L, so a reference can be read out over the phone. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function reference(taken) {
  let ref;
  do {
    ref = 'PRS-' + Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => ALPHABET[n % ALPHABET.length]).join('');
  } while (taken.has(ref));
  return ref;
}

const phoneKey = (s) => s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const refKey = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^PRS/, '');

function insert(list, record) {
  const all = read(list, []);
  const now = new Date().toISOString();
  const saved = { ...record, reference: reference(new Set(all.map((r) => r.reference))), createdAt: now, history: [{ status: record.status, at: now }], ownerNote: '' };
  if (!write(list, [saved, ...all])) throw new Error('This browser is blocking storage, so the request could not be saved.');
  return saved;
}

/* cart: the result of getCart(). Prices are copied so later changes to
   the catalogue never alter an existing order. */
export async function createOrder({ customer, delivery, cart }) {
  if (!cart.lines.length) throw new Error('The cart is empty.');
  const settings = getSettings();
  const method = settings.delivery.methods.find((m) => m.id === delivery.method);
  if (!method) throw new Error('Choose a delivery method.');
  const extra = known(settings.pricing.personalization);
  const items = cart.lines.map((l) => ({
    id: l.id, title: l.product.title, qty: l.qty, unit: l.unit,
    personalization: l.personalization, personalizationPrice: l.personalization ? extra : 0,
  }));
  const fee = known(method.fee);
  const needsQuote = fee === null || items.some((i) => i.personalizationPrice === null);
  const subtotal = items.reduce((s, i) => s + i.qty * (i.unit + (i.personalizationPrice ?? 0)), 0);
  return insert('orders', {
    status: 'received', customer, delivery: { ...delivery, name: method.name, fee },
    items, subtotal, total: needsQuote ? null : subtotal + fee,
  });
}

export async function findOrder(ref, contact) {
  const order = read('orders', []).find((o) => refKey(o.reference) === refKey(ref));
  if (!order) return null;
  const c = contact.trim();
  const ok = c.includes('@')
    ? c.toLowerCase() === (order.customer.email || '').toLowerCase()
    : phoneKey(c).length >= 7 && phoneKey(c) === phoneKey(order.customer.phone || '');
  if (!ok) return null;
  const { ownerNote, ...visible } = order; // private note stays with the owner
  return visible;
}

/* kind: 'custom' or 'school' */
export const createRequest = async (kind, details) => insert(`requests:${kind}`, { status: 'received', ...details });

/* Owner side, used by the dashboard. */
export const listOrders = async () => read('orders', []);
export const listRequests = async (kind) => read(`requests:${kind}`, []);
export async function updateRecord(list, ref, changes) {
  const next = read(list, []).map((r) => {
    if (r.reference !== ref) return r;
    const moved = changes.status && changes.status !== r.status;
    return { ...r, ...changes, history: moved ? [...r.history, { status: changes.status, at: new Date().toISOString() }] : r.history };
  });
  write(list, next);
  return next.find((r) => r.reference === ref) || null;
}
