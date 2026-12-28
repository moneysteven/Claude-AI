// Clean, readable bus stop names (Checkpoint 6, owner, 28 December 2026: "replace messy generated
// names such as "Little London square", "Little London (3)" and "No.51b, 2C, St. Pauls, Little
// London" with clean, readable stop names"). The school admin's route editor tidies each stop name
// with this before saving; the preview's stop generator uses the same rules (lvCleanStopName in
// scripts/demo-parts/live.js).
//  - parts that are only a house number or unit code ("No.51b", "2C", "#4") go;
//  - "(3)" counters go;
//  - a part said twice is said once;
//  - each word gets a capital ("Little London square" becomes "Little London Square"); words
//    already written with a capital ("St.", "McKenzie", "JUTC", "(DEMO)") stay as typed.
const SMALL = new Set(['of', 'the', 'and', 'de', 'la', 'at', 'on']);

function word(w: string, first: boolean): string {
  if (!/[a-z]/i.test(w)) return w;
  const lower = w.toLowerCase();
  if (!first && SMALL.has(w)) return w; // "of", "the" typed small stay small; "De Carteret" stays as typed
  if (w === lower) return lower.replace(/(^|[-'’(])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
  return w.charAt(0).toUpperCase() + w.slice(1);
}

export function cleanStopName(raw: string): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const p0 of String(raw ?? '').replace(/\s*\(\s*\d+\s*\)/g, '').split(/[,;]/)) {
    let p = p0.replace(/\s+/g, ' ').trim().replace(/^(no\.?|#)\s*\d+[a-z]?\b\s*/i, '').trim();
    if (!p || /^(no\.?|#|lot|apt\.?|unit|shop)?\s*[a-z]?\d+[a-z]?$/i.test(p)) continue;
    p = p.split(' ').map((w, i) => word(w, i === 0)).join(' ');
    if (seen.has(p.toLowerCase())) continue;
    seen.add(p.toLowerCase());
    parts.push(p);
  }
  return parts.join(', ').slice(0, 80).trim();
}
