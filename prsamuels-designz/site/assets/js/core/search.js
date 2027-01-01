/* Catalogue search. Every word typed must match something about the item.
   Handles partial words, small typos and a few everyday synonyms. */
import { getGrades, getProducts, getSubjects, getTypes, gradeName, subjectName, typeName } from './catalog.js';

const SYNONYMS = {
  math: 'mathematics', maths: 'mathematics', english: 'language', kinder: 'kindergarten',
  kg: 'kindergarten', k1: 'kindergarten', k2: 'kindergarten', k3: 'kindergarten',
  color: 'colours', colors: 'colours', multiplication: 'times', percent: 'percentages',
};
const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'for', 'to', 'in', 'chart', 'charts']);

export const normalise = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '')
  .replace(/\b(?:grade|gr|g)\s*([1-6])\b/g, 'grade$1').replace(/[^a-z0-9]+/g, ' ').trim();

function tokens(q) {
  const all = normalise(q).split(' ').filter(Boolean);
  const useful = all.filter((t) => !STOP.has(t));
  return (useful.length ? useful : all).map((t) => SYNONYMS[t] || t);
}

/* One wrong, missing, extra or swapped letter. */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const ra = a.slice(i), rb = b.slice(i);
  return ra.slice(1) === rb.slice(1) || ra === rb.slice(1) || ra.slice(1) === rb ||
    (ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
}

function wordScore(token, words, loose) {
  let best = 0;
  for (const w of words) {
    if (w === token) return 3;
    if (w.startsWith(token)) best = Math.max(best, 2);
    else if (loose && token.length >= 5 && !/\d/.test(token) && near(token, w)) best = Math.max(best, 1);
  }
  return best;
}

/* fields: [[text, weight], ...]. Returns 0 when any word has no match. */
function score(toks, fields, loose) {
  const prepared = fields.map(([text, weight]) => [normalise(text).split(' '), weight]);
  let total = 0;
  for (const t of toks) {
    const best = Math.max(...prepared.map(([words, weight]) => wordScore(t, words, loose) * weight));
    if (!best) return 0;
    total += best;
  }
  return total;
}

/* Typos are only forgiven when the words as typed find nothing. */
function rank(items, toks, fields) {
  const run = (loose) => items.map((item) => ({ item, s: score(toks, fields(item), loose) }))
    .filter((r) => r.s > 0).sort((a, b) => b.s - a.s).map((r) => r.item);
  const exact = run(false);
  return exact.length ? exact : run(true);
}

export function searchProducts(q) {
  const toks = tokens(q);
  if (!toks.length) return getProducts();
  return rank(getProducts(), toks, (p) => [
    [p.title, 4], [gradeName(p), 2], [subjectName(p), 2], [typeName(p), 2], [p.description, 1],
  ]);
}

/* "12 charts for Grade 3 Maths", from whatever was typed. */
export function countLine(q, found) {
  const words = q.trim().replace(/\s+/g, ' ').replace(/\b(?:grade|gr|g)\s*([1-6])\b/gi, 'Grade $1').replace(/(.)\s+(?:wall\s+)?charts?$/i, '$1').replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase());
  const kind = found.every((p) => (p.type || 'chart') === 'chart') ? 'chart' : 'item';
  return `${found.length} ${kind}${found.length === 1 ? '' : 's'} for ${words}`;
}

/* Places to browse: grades, posters, labels, and subjects within a grade. */
export function searchPlaces(q) {
  const toks = tokens(q);
  if (!toks.length) return [];
  const grades = getGrades();
  const places = [
    ...grades.map((g) => ({ label: g.name, text: `${g.name} ${g.note || ''}`, href: `shop.html?grade=${g.id}`, weight: 3 })),
    ...getTypes().filter((t) => t.id !== 'chart').map((t) => ({ label: t.name, text: t.name, href: `shop.html?type=${t.id}`, weight: 3 })),
    ...grades.flatMap((g) => getSubjects(g.id).map((s) => ({
      label: `${s.name} in ${g.name}`, text: `${s.name} ${g.name}`, href: `shop.html?grade=${g.id}&subject=${s.slug}`, weight: 2,
    }))),
  ];
  return rank(places, toks, (p) => [[p.text, p.weight]]);
}
