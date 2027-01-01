/* Orders and requests, from the customer's side: place one, or look one up.
   With Supabase the database works out every price itself (supabase/).
   Demo mode follows the same rules here, in this browser. */
import { connected, demo, rpc, sendPrivate } from './backend.js';
import { goodPhone, phoneKey } from './format.js';
import { allData, canOrder, getItem, priceOf, reloadCatalog } from './catalog.js';
import { keepPicture } from './pictures.js';
import { amount, getSettings, known, paused } from './settings.js';
import { read, remove, write } from './storage.js';

/* The steps a customer sees. Only the shop moves an order past the first. */
export const ORDER_STATUSES = [
  { id: 'received', label: 'Request received', short: 'New' },
  { id: 'confirmed', label: 'Confirmed', short: 'Confirmed' },
  { id: 'paid', label: 'Payment received', short: 'Paid' },
  { id: 'preparing', label: 'Being prepared', short: 'Preparing' },
  { id: 'sent', label: 'Ready for pickup / Sent', short: 'Ready / Sent' },
  { id: 'completed', label: 'Completed', short: 'Completed' },
  { id: 'cancelled', label: 'Cancelled', short: 'Cancelled' },
];
export const REQUEST_STATUSES = [
  { id: 'received', label: 'Request received' }, { id: 'contacted', label: 'Contacted' }, { id: 'quoted', label: 'Quote sent' },
  { id: 'accepted', label: 'Accepted' }, { id: 'completed', label: 'Completed' }, { id: 'declined', label: 'Closed' },
];

/* The two ways to pay. Paying in person needs an in-person pickup. */
export const PAYMENTS = {
  bank: { name: 'Bank transfer', icon: 'bank', line: 'You get the bank details once your order is confirmed.' },
  person: { name: 'Pay in person', icon: 'cash', line: 'Pay when you meet to collect your charts.' },
};
export const payOf = (o) => (o.payment === 'person' ? 'person' : 'bank');
export const collects = (method) => (method.needs || 'none') === 'none';
/* What a delivery method allows, out of the ways the shop has switched on. */
export const waysToPay = (method) => { const on = getSettings().payments; return ['bank', 'person'].filter((p) => on[p] !== false && (p === 'bank' || collects(method))); };
/* Whether the shop has entered an account number yet. Never the number itself. */
export const bankReady = () => (connected ? allData().bankReady === true : !!known({ ...getSettings().bank, ...read('bank', {}) }.accountNumber));
/* Orders from before the two ways to pay do not carry `needs`. */
export const isPickup = (o) => (o.delivery.needs ? collects(o.delivery) : o.delivery.method === 'pickup');

/* The steps of one order, and their words, for the way it is paid and delivered. */
export const stepsOf = (o) => ORDER_STATUSES.filter((s) => s.id !== 'cancelled' && !(s.id === 'paid' && payOf(o) === 'person'));
export const statusLabel = (id, o) => {
  if (o && id === 'sent') return isPickup(o) ? 'Ready for pickup' : `Sent with ${o.delivery.name}`;
  if (o && id === 'completed') return payOf(o) === 'person' ? 'Collected and paid' : isPickup(o) ? 'Collected' : 'Delivered';
  return ORDER_STATUSES.find((s) => s.id === id)?.label || id;
};

/* What is still to be agreed before a total can be shown. */
export const totalOf = (o) => (o.delivery.fee === null || o.extra === null ? null : o.subtotal + o.delivery.fee + o.extra);

/* No 0/O, 1/I/L, so a reference can be read out over the phone. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function reference(taken) {
  let ref;
  do { ref = 'PRS-' + Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => ALPHABET[n % ALPHABET.length]).join(''); } while (taken.has(ref));
  return ref;
}
const refKey = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^PRS/, '');

function insert(list, record) {
  const all = read(list, []), now = new Date().toISOString();
  const taken = new Set([...read('orders', []), ...read('requests', [])].map((r) => r.reference));
  const saved = { ...record, reference: reference(taken), status: 'received', createdAt: now, history: [{ status: 'received', at: now }], ownerNote: '' };
  if (!write(list, [saved, ...all])) throw new Error('This browser is blocking storage, so it could not be saved.');
  return saved;
}

/* What the customer may see: never the private note. Bank details come along only
   for a bank transfer, once the shop has confirmed the order, the total is known
   and it is unpaid. */
function visible(order) {
  const { ownerNote, accepted, requestKey, token, ...o } = order, bank = { ...getSettings().bank, ...read('bank', {}) };
  return { ...o, total: totalOf(o), bank: payOf(o) === 'bank' && totalOf(o) !== null && !o.paidAt && ['confirmed', 'preparing', 'sent', 'completed'].includes(o.status) && known(bank.accountNumber) ? bank : null };
}
/* Demo mode's copy of the checks the database makes on every order and request. */
function checkSender({ agreed, trap }, phone) {
  if (!demo) throw new Error('Ordering is not available just now. Please call PRSamuels Designz.');
  if (trap) throw new Error('This could not be sent. Please call PRSamuels Designz.');
  if (paused()) throw new Error(paused());
  if (!agreed?.adult) throw new Error('Please confirm that you are 18 or older and agree to the terms.');
  if (!goodPhone(phone)) throw new Error('Please enter the full phone number with area code, for example 876-555-0142.');
  return { ...agreed, at: new Date().toISOString() };
}

/* ---------- My orders ----------
   No accounts. Each order comes back with a long random token, and this device
   keeps the token and the reference, nothing else. The orders themselves are
   always asked for again, and the database answers only to the token. */
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('');
const mine = () => { const all = read('mine', []); return Array.isArray(all) ? all.filter((m) => m?.token && m.reference) : []; };
export const orderCount = () => mine().length;
export const hasOrders = () => orderCount() > 0;
export const isMine = (ref) => mine().some((m) => refKey(m.reference) === refKey(ref));
export const keepOrder = ({ reference, token }) => { if (token) write('mine', [{ reference, token }, ...mine().filter((m) => m.reference !== reference)].slice(0, 50)); };
async function byToken(tokens) {
  if (!tokens.length) return [];
  if (connected) return rpc('my_orders', { tokens });
  return read('orders', []).filter((o) => o.token && !o.erasedAt && tokens.includes(o.token)).map(visible);
}
export const myOrders = () => byToken(mine().map((m) => m.token));
export const myOrder = async (ref) => (await byToken(mine().filter((m) => refKey(m.reference) === refKey(ref)).map((m) => m.token)))[0] || null;
/* "Forget me": the details, the list of orders and the last summary all go. */
export function forgetMe() {
  ['me', 'mine', 'remember'].forEach(remove);
  try { ['prs:placed', 'prs:once'].forEach((k) => sessionStorage.removeItem(k)); } catch { /* nothing kept */ }
}

/* items: [{ id, qty, personalization }]. seen: the subtotal on the customer's
   screen, so nobody orders at a price they have not seen. sign: see signed() in
   ui/form.js. */
export async function placeOrder({ customer, delivery, items, seen }, sign) {
  if (connected) return rpc('place_order', { customer, delivery, items, seen, request_key: sign.key, agreed: sign.agreed, trap: sign.trap, pass: sign.pass });
  await reloadCatalog(); // the prices stored now, not the ones this page opened with
  const twice = read('orders', []).find((o) => o.requestKey === sign.key);
  if (twice) return { ...visible(twice), token: twice.token };
  const accepted = checkSender(sign, customer.phone);
  if (!items.length) throw new Error('Your cart is empty.');
  const settings = getSettings(), method = settings.delivery.methods.find((m) => m.id === delivery.method && !m.hidden);
  if (!method) throw new Error('Choose a delivery method.');
  const payment = delivery.payment || 'bank', pickup = collects(method);
  if (!['bank', 'person'].includes(payment)) throw new Error('Choose how you would like to pay.');
  if (payment === 'person' && !pickup) throw new Error('You can pay in person only when you pick up your order.');
  if (!waysToPay(method).includes(payment)) throw new Error(`${payment === 'bank' ? 'Bank transfer' : 'Paying in person'} is not available right now. Please choose another way to pay.`);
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
  const made = insert('orders', { token: newToken(), customer, payment, meeting: null, delivery: { method: method.id, name: method.name, needs: method.needs || 'none', fee: amount(method.fee), parish: pickup ? '' : delivery.parish, address: method.needs === 'address' ? delivery.address : '', meet: pickup ? delivery.meet || '' : '', note: delivery.note }, items: lines, subtotal, extra, paidAt: null, accepted, requestKey: sign.key });
  return { ...visible(made), token: made.token };
}

export async function trackOrder(ref, contact) {
  if (connected) return rpc('track_order', { ref, contact });
  const o = read('orders', []).find((x) => refKey(x.reference) === refKey(ref)), c = contact.trim();
  if (!o) return null;
  const ok = c.includes('@') ? c.toLowerCase() === (o.customer.email || '').toLowerCase() : phoneKey(c).length >= 7 && phoneKey(c) === phoneKey(o.customer.phone);
  return ok ? visible(o) : null;
}

/* kind: 'custom' or 'school'. picture: an optional reference photo. The request is
   saved first; the answer then allows that one picture. `lost` is true when the
   request arrived but its picture did not. */
export async function placeRequest(kind, { customer, details, picture }, sign) {
  if (connected) {
    const r = await rpc('place_request', { kind, customer, details, wants_picture: !!picture, request_key: sign.key, agreed: sign.agreed, trap: sign.trap, pass: sign.pass });
    let lost = !!picture;
    if (picture && r.upload) lost = await sendPrivate(r.upload, picture).then(() => false, () => true);
    return { reference: r.reference, lost };
  }
  const twice = read('requests', []).find((r) => r.requestKey === sign.key);
  if (twice) return { reference: twice.reference, lost: false };
  const accepted = checkSender(sign, customer.phone), file = picture ? await keepPicture(`${crypto.randomUUID()}.jpg`, picture) : null;
  return { reference: insert('requests', { kind, customer, details, picture: file, accepted, requestKey: sign.key }).reference, lost: false };
}
