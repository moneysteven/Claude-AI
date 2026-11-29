// Checks every product cover against the mapping table (src/data/image-map.md):
//  - the file exists in src/static/product-images
//  - the item's title, ISBN, image path and match status equal its table row
//  - no image is used by two items, and no file in the folder is unused
// Prints PASS / FAIL per check. Exit code 1 on any FAIL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inv = JSON.parse(fs.readFileSync(path.join(root, 'src/data/possessions-inventory.json'), 'utf8'));
const table = fs.readFileSync(path.join(root, 'src/data/image-map.md'), 'utf8');
const dir = path.join(root, 'src/static/product-images');

const rows = table.split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l)).map((l) => {
  const c = l.split('|').slice(1, -1).map((s) => s.trim());
  return { n: Number(c[0]), title: c[1], isbn: c[3], image: c[4], match: c[5] };
});
const byImage = new Map(rows.map((r) => [r.image, r]));
const withImage = inv.items.filter((it) => it.image);
let failed = 0;
const report = (name, problems) => {
  if (problems.length) failed++;
  console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${name}${problems.length ? '' : ''}`);
  problems.slice(0, 30).forEach((p) => console.log('      ' + p));
};

report(`table has 102 rows (found ${rows.length})`, rows.length === 102 ? [] : ['wrong row count']);
report(`every image file exists (${withImage.length} items with an image)`, withImage.filter((it) => !fs.existsSync(path.join(root, 'src/static', it.image))).map((it) => `${it.item}: missing ${it.image}`));
report('title, ISBN, path and match status equal the table row', withImage.flatMap((it) => {
  const r = byImage.get(it.image);
  if (!r) return [`${it.item}: ${it.image} is not in the table`];
  const bad = [];
  if (r.title !== it.item) bad.push(`title "${it.item}" ≠ row ${r.n} "${r.title}"`);
  const rowIsbn = r.isbn.replace(/\s*\(cover shown:[^)]*\)$/, '');
  if (rowIsbn !== it.isbn && !(it.isbn === '' && /^none in survey/.test(r.isbn))) bad.push(`ISBN "${it.isbn}" ≠ row ${r.n} "${r.isbn}"`);
  if (r.match !== it.image_match) bad.push(`match "${it.image_match}" ≠ row ${r.n} "${r.match}"`);
  return bad.map((b) => `${it.item}: ${b}`);
}));
const counts = new Map();
withImage.forEach((it) => counts.set(it.image, (counts.get(it.image) || 0) + 1));
report('no image is used by more than one item', [...counts].filter(([, n]) => n > 1).map(([img, n]) => `${img} used ${n} times`));
const used = new Set(withImage.map((it) => path.basename(it.image)));
report('no unused file in product-images', fs.readdirSync(dir).filter((f) => !used.has(f)).map((f) => `unused: ${f}`));
report('items without an image have match "none"', inv.items.filter((it) => !it.image && it.image_match && it.image_match !== 'none').map((it) => it.item));

const live = inv.items.filter((it) => it.confidence === 'confirmed' && !it.sample);
const liveExact = live.filter((it) => it.image && it.image_match === 'exact');
console.log(`\nlive items: ${live.length} · live covers (exact): ${liveExact.length} · review-only covers: ${withImage.length - liveExact.length}`);
console.log(failed ? `\n${failed} check(s) FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
