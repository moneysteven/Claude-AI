/* Cart and saved-for-later, kept on the device. A line is one product
   with one personalization request, so two names make two lines. */
import { read, write, onChange } from './storage.js';
import { canOrder, getItem, priceOf } from './catalog.js';

export const MAX_QTY = 99;
const clamp = (n) => Math.min(MAX_QTY, Math.max(1, Math.round(Number(n)) || 1));
const keyOf = (id, note) => (note ? `${id}|${note.toLowerCase()}` : id);
const load = () => {
  const c = read('cart', {});
  return { lines: Array.isArray(c?.lines) ? c.lines : [], saved: Array.isArray(c?.saved) ? c.saved : [] };
};
const put = (list, line) => {
  const found = list.find((l) => l.key === line.key);
  if (found) found.qty = clamp(found.qty + line.qty);
  else list.push(line);
};

export const cartCount = () => join(load().lines).reduce((n, l) => n + l.qty, 0);
export const onCart = (fn) => onChange('cart', fn);

/* Lines joined with live catalogue data. Hidden charts drop out; sold-out ones
   stay visible but are not counted and cannot be ordered. */
const join = (lines) => lines.map((l) => {
  const product = getItem(l.id), ok = canOrder(product);
  return product && { ...l, product, ok, unit: priceOf(product), total: ok ? priceOf(product) * l.qty : 0 };
}).filter(Boolean);
export function getCart() {
  const { lines, saved } = load();
  const live = join(lines);
  return { lines: live, saved: join(saved), subtotal: live.reduce((s, l) => s + l.total, 0) };
}

export function addToCart(id, qty = 1, personalization = '') {
  const c = load();
  const note = personalization.trim().slice(0, 200);
  put(c.lines, { key: keyOf(id, note), id, qty: clamp(qty), personalization: note });
  return write('cart', c);
}
export function setQty(key, qty) {
  const c = load();
  const line = c.lines.find((l) => l.key === key);
  if (line) { line.qty = clamp(qty); write('cart', c); }
}
export function removeLine(key, list = 'lines') {
  const c = load();
  c[list] = c[list].filter((l) => l.key !== key);
  write('cart', c);
}
const move = (from, to) => (key) => {
  const c = load();
  const line = c[from].find((l) => l.key === key);
  if (!line) return;
  c[from] = c[from].filter((l) => l !== line);
  put(c[to], line);
  write('cart', c);
};
export const saveForLater = move('lines', 'saved');
export const moveToCart = move('saved', 'lines');
export const clearCart = () => write('cart', { ...load(), lines: [] });
