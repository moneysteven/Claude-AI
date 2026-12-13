// Initials from a business's or a person's name, for the logo square and the person chip: "Ocean Grill" → "OG",
// "Bakery" → "BA". Two at most, counted by character (not by UTF-16 unit). An Arabic word's article "ال" is passed
// over, so "مطعم البحر" gives "مب" rather than the article's alef (finding N6). Pure ES module: shared by the server
// (services/brand.js) and the browser (accounts.js).
const ARTICLE = /^ال(?=\p{L}{2})/u;

export function initialsOf(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean).map((w) => w.replace(ARTICLE, ''));
  const first = (w) => [...w][0] || '';
  const letters = words.length > 1 ? first(words[0]) + first(words[1]) : [...(words[0] || '?')].slice(0, 2).join('');
  return [...letters.toUpperCase()].slice(0, 2).join('');
}
