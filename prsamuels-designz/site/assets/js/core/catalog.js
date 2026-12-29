/* Read side of the catalogue. Await loadCatalog() once, then the selectors are
   synchronous. The same data feeds the shop and the owner dashboard. */
import * as file from '../../../data/products.js';
import { connected, rpc } from './backend.js';
import { pic, readyPictures } from './pictures.js';
import { getSettings, useSettings } from './settings.js';
import { read, write } from './storage.js';

let data = null;
export const startingCatalog = () => structuredClone({ version: file.version, grades: file.grades, subjects: file.subjects, products: file.products, bundles: file.bundles });
export const picturesOf = (p) => [p.previews, ...(p.photos || [])].flatMap((x) => (x ? [x.front, x.small, x.wall] : []));

export async function loadCatalog() {
  if (data) return data;
  if (connected) {
    // Each visit asks for the newest version; the last copy steps in if the line is down.
    try { const site = await rpc('site_data'); write('site-copy', site); useSite(site); } catch (err) { const copy = read('site-copy'); if (!copy) { useSite({ grades: [], subjects: [], products: [], bundles: [], settings: {} }); throw err; } useSite(copy); }
    return data;
  }
  const edited = read('catalog');
  data = edited?.version === file.version ? edited : startingCatalog();
  await readyPictures(data.products.flatMap(picturesOf)).catch(() => {});
  return data;
}
/* Fetch the newest prices again, for example after one changed mid-checkout. */
export function reloadCatalog() { data = null; return loadCatalog(); }
/* True when the owner has changed something since this page loaded. */
export async function hasNews() { const was = JSON.stringify(read('site-copy')); return JSON.stringify(await rpc('site_data')) !== was; }
export function useSite({ settings, ...rest }) { data = rest; useSettings(settings); }
export const allData = () => data;
export function saveCatalog(next) { data = next; return write('catalog', next); }

export const getGrades = () => data.grades.filter((g) => !g.hidden);
export const getTypes = () => file.types;
export const getSubjects = (gradeId) => data.subjects.filter((s) => !s.hidden && (!gradeId || s.grade === gradeId));

/* Everything a customer may see: hidden charts, and charts whose grades or
   subject are all hidden, stay out. */
export function getProducts() {
  const grades = new Set(getGrades().map((g) => g.id)), places = new Set(getSubjects().map((s) => `${s.grade}/${s.slug}`));
  return data.products.filter((p) => p.status !== 'hidden'
    && (!p.grades.length || p.grades.some((g) => grades.has(g) && (!p.subject || places.has(`${g}/${p.subject}`)))));
}
export const getProduct = (id) => getProducts().find((p) => p.id === id) || null;
export const getFeatured = () => getProducts().filter((p) => p.featured);
/* On sale, or only on show? Samples can be looked at but never ordered. */
export const inStock = (p) => !!p && p.status !== 'soldout' && p.status !== 'hidden';
export const canOrder = (p) => inStock(p) && !p.sample;
export const STATUS = { available: 'Available', made: 'Made to order', soldout: 'Sold out', hidden: 'Hidden' };

export const priceOf = (p) => p.price ?? Number(getSettings().pricing.chart);
export const sizeOf = (p) => p.size || getSettings().chartDefaults.size;
export const finishOf = (p) => p.finish || getSettings().chartDefaults.finish;

/* Bundles show only while every chart inside is in stock. */
export const getBundles = () => data.bundles.filter((b) => b.published && b.products.length && b.products.every((id) => inStock(getProduct(id))));
export const bundlePrice = (b) => b.price ?? b.products.reduce((sum, id) => sum + priceOf(getProduct(id)), 0);
/* What a cart line points at: a chart, or a bundle dressed as one. */
export function getItem(id) {
  if (!id.startsWith('bundle:')) return getProduct(id);
  const b = getBundles().find((x) => x.id === id.slice(7));
  if (!b) return null;
  const inside = b.products.map(getProduct);
  return { id, bundle: true, title: b.name, grades: [], type: 'bundle', status: 'available', sample: b.sample || inside.some((p) => p.sample), wide: inside[0].wide, previews: inside[0].previews, price: bundlePrice(b), inside: inside.map((p) => p.title) };
}

export const gradeName = (p) => p.grades.map((id) => data.grades.find((g) => g.id === id)?.name).filter(Boolean).join(', ');
export const subjectName = (p) => data.subjects.find((s) => s.slug === p.subject && (!p.grades.length || p.grades.includes(s.grade)))?.name || '';
export const typeName = (p) => file.types.find((t) => t.id === p.type)?.one || (p.bundle ? 'Bundle' : '');
/* "Grade 3, Mathematics", or "Poster" for items without a grade. */
export const placeOf = (p) => [gradeName(p), subjectName(p)].filter(Boolean).join(', ') || typeName(p);
export { pic };
