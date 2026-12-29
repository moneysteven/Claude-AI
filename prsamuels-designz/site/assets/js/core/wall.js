/* The customer's classroom wall, kept on this device: header strips, each with
   its charts in order. New charts land under their own subject. */
import { canOrder, getProduct, inStock, priceOf, subjectName, typeName } from './catalog.js';
import { read, write } from './storage.js';

const clean = (w) => ({
  rows: w?.rows === 1 ? 1 : 2,
  groups: (Array.isArray(w?.groups) ? w.groups : []).map((g) => ({ ...g, items: g.items.filter(getProduct) })).filter((g) => g.items.length || !g.auto),
});
export const loadWall = () => clean(read('wall'));
export const saveWall = (w) => write('wall', w);
export const onWall = (w) => w.groups.flatMap((g) => g.items);

const newId = () => crypto.randomUUID().slice(0, 8);
export const addGroup = (w, title = '', auto = '') => { const g = { id: newId(), title, auto, items: [] }; w.groups.push(g); return g; };

/* Each chart hangs once. Returns false when it is already up, or sold out. */
export function hang(w, id) {
  const p = getProduct(id);
  if (!inStock(p) || onWall(w).includes(id)) return false;
  const key = p.subject || p.type, title = subjectName(p) || `${typeName(p)}s`;
  (w.groups.find((g) => g.auto === key) || addGroup(w, title, key)).items.push(id);
  return true;
}
export const tidy = (w) => { w.groups = w.groups.filter((g) => g.items.length || !g.auto); return w; };
export const wallTotal = (w) => onWall(w).map(getProduct).filter(canOrder).reduce((n, p) => n + priceOf(p), 0);
