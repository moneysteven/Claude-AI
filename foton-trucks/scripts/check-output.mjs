// Runs after `npm run build`. Scans every built model page and checkout page
// and fails if it references a photo that isn't one of that model's own
// listed photos — so another truck's photo can never appear on (or be the
// share image of) a model page.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { trucks } = JSON.parse(await readFile(path.join(root, 'src/data/trucks.json'), 'utf8'));
const IMG = /\/_astro\/([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+\.(?:webp|jpe?g|png|avif)/g;
const NEUTRAL = new Set(['og-placeholder']);

let failures = 0;
for (const t of trucks) {
  const own = new Set(t.images.map((f) => f.replace(/\.[^.]+$/, '')));
  for (const page of [`trucks/${t.id}/index.html`, `checkout/${t.id}/index.html`]) {
    const html = await readFile(path.join(root, 'dist', page), 'utf8');
    const foreign = [...new Set([...html.matchAll(IMG)].map((m) => m[1]))].filter((n) => !own.has(n) && !NEUTRAL.has(n));
    if (foreign.length) {
      failures++;
      console.error(`[check:output] ERROR: /${page.replace('index.html', '')} uses photos of other models: ${foreign.join(', ')}`);
    }
  }
}
if (failures) process.exit(1);
console.log(`[check:output] OK — every model and checkout page shows only that model's own photos.`);
