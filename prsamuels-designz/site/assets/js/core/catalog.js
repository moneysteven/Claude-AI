/* Read side of the catalogue. Await loadCatalog() once, then the
   selectors are synchronous. Dashboard edits (demo mode) are kept on the
   device until a newer data/products.js is uploaded. */
import * as file from '../../../data/products.js';
import { getSettings } from './settings.js';
import { read, write, remove } from './storage.js';

let data = null;

export async function loadCatalog() {
  if (data) return data;
  const edited = read('catalog');
  data = edited && edited.version >= file.version
    ? edited
    : structuredClone({ version: file.version, grades: file.grades, subjects: file.subjects, types: file.types, products: file.products, bundles: file.bundles });
  return data;
}

export function saveCatalog(next) { data = next; return write('catalog', next); }
export function resetCatalog() { data = null; remove('catalog'); return loadCatalog(); }

export const getGrades = () => data.grades.filter((g) => !g.hidden);
export const getTypes = () => data.types;
export const getSubjects = (gradeId) => data.subjects.filter((s) => !s.hidden && (!gradeId || s.grade === gradeId));

export function getProducts() {
  const grades = new Set(getGrades().map((g) => g.id));
  const subjects = new Set(getSubjects().map((s) => s.id));
  return data.products.filter((p) =>
    p.active && (!p.grade || grades.has(p.grade)) && (!p.subject || subjects.has(p.subject)));
}
export const getProduct = (id) => getProducts().find((p) => p.id === id) || null;
export const getBundles = () => data.bundles.filter((b) => b.active && b.products.every(getProduct));

export const priceOf = (p) => p.price ?? getSettings().pricing.chart;
export const bundlePrice = (b) => b.price ?? b.products.reduce((sum, id) => sum + priceOf(getProduct(id)), 0);
export const sizeOf = (p) => p.size ?? getSettings().chartDefaults.size;
export const finishOf = (p) => p.finish ?? getSettings().chartDefaults.finish;

export const gradeName = (p) => data.grades.find((g) => g.id === p.grade)?.name || '';
export const subjectName = (p) => data.subjects.find((s) => s.id === p.subject)?.name || '';
export const typeName = (p) => data.types.find((t) => t.id === p.type)?.one || '';
/* "Grade 3, Mathematics", or "Poster" for items without a grade. */
export const placeOf = (p) => [gradeName(p), subjectName(p)].filter(Boolean).join(', ') || typeName(p);
