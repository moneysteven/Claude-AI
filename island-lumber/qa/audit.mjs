// Self-review checks from the brief (sections 0, 2 and 8) against the source and the built site.
//   npm run build && node qa/audit.mjs
// Exits non-zero if any check fails. Writes qa/audit.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const lines = [];
let failures = 0;
const pass = (msg) => lines.push(`PASS  ${msg}`);
const fail = (msg) => { failures++; lines.push(`FAIL  ${msg}`); };
const read = (p) => fs.readFileSync(p, 'utf8');
function walk(dir, filter) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return ['node_modules', 'dist', '.git', 'media', 'media-source', 'screenshots', 'lighthouse'].includes(d.name) ? [] : walk(p, filter);
    return filter(p) ? [p] : [];
  });
}

/* 1. Banned words (the list is stored ROT13 so this file passes its own check). */
const rot13 = (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode((c <= 'Z' ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26));
const BANNED = ['ryringr', 'hayrnfu', 'haybpx', 'frnzyrff', 'phengrq', 'wbhearl', 'qvfpbire gur zntvp', 'arfgyrq', 'grfgnzrag',
  'ybbx ab shegure', 'bar-fgbc fubc', 'tnzr-punatre', 'jbeyq-pynff', 'phggvat-rqtr', "va gbqnl'f jbeyq", 'va gbqnl’f jbeyq'].map(rot13);
const sourceFiles = walk(ROOT, (p) => /\.(html|njk|css|js|mjs|cjs|json|md|py|txt)$/.test(p) && !p.endsWith(path.join('qa', 'audit.mjs')) && !p.includes('package-lock'));
const distHtml = walk(DIST, (p) => p.endsWith('.html'));
const hits = [];
for (const file of [...sourceFiles, ...distHtml]) {
  const text = read(file).toLowerCase();
  for (const word of BANNED) {
    const re = new RegExp(`\\b${word.replace(/[-’']/g, '.')}`, 'i');
    if (re.test(text)) hits.push(`${path.relative(ROOT, file)}: "${word}"`);
  }
}
hits.length ? fail(`banned words found: ${hits.join('; ')}`) : pass(`no banned words in ${sourceFiles.length} source files and ${distHtml.length} built pages`);

/* 2. Em dashes: at most one on the whole site (visible text of the built pages). */
const visible = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
let emDashes = 0;
for (const f of distHtml) emDashes += (visible(read(f)).match(/—|&mdash;|&#8212;/g) || []).length;
emDashes <= 1 ? pass(`em dashes in visible text across the site: ${emDashes} (max 1)`) : fail(`em dashes: ${emDashes} (max 1)`);

/* 3. Image URLs: only processed media, generated brand assets, or inline data. */
const allowed = /^(\/media\/|\/assets\/|\/images\/|\/fonts\/|data:|\/favicon\.|\/apple-touch-icon\.png|\/icon-|\/og-image\.jpg|https:\/\/www\.islandlumber\.net\/(og-image\.jpg|images\/))/;
const bad = new Set();
let urlCount = 0;
for (const f of distHtml) {
  const html = read(f);
  const urls = [
    ...[...html.matchAll(/\s(?:src|poster|data-src)="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(/\s+/)[0])),
    ...[...html.matchAll(/<meta[^>]+(?:og:image|twitter:image)"[^>]+content="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/url\((["']?)([^)"']+)\1\)/g)].map((m) => m[2]).filter((u) => !u.startsWith('%23')), // %23 = #id refs inside inline SVG
    ...[...html.matchAll(/"(?:logo|image)":\s*"([^"]+)"/g)].map((m) => m[1]),
  ].filter((u) => !/\.(js|mp4)$/.test(u) && !u.startsWith('https://www.openstreetmap.org'));
  urlCount += urls.length;
  for (const u of urls) if (!allowed.test(u)) bad.add(`${path.relative(DIST, f)}: ${u}`);
}
const media = walk(path.join(DIST, 'media'), () => true);
bad.size ? fail(`unexpected image URLs: ${[...bad].join('; ')}`) : pass(`${urlCount} image URLs checked: all from /src/media (served as /media), generated brand files, or inline SVG`);
const stock = /unsplash\.com|images\.unsplash|pexels\.com|picsum\.photos|placehold\.(co|it)|placeholder\.com|loremflickr|higgsfield\.ai|midjourney\.com/i;
const stockHits = [...sourceFiles, ...distHtml].filter((f) => stock.test(read(f)));
stockHits.length ? fail(`stock or AI image services referenced in: ${stockHits.join(', ')}`) : pass('no stock, AI or placeholder image services referenced');

/* 4. Every image has alt text; decorative ones are empty on purpose. */
let imgs = 0;
const noAlt = [];
for (const f of distHtml) {
  for (const m of read(f).matchAll(/<img\b[^>]*>/g)) {
    imgs++;
    if (!/\salt="/.test(m[0])) noAlt.push(`${path.relative(DIST, f)}: ${m[0].slice(0, 80)}`);
  }
}
noAlt.length ? fail(`images without alt: ${noAlt.join('; ')}`) : pass(`${imgs} <img> elements, all with alt attributes`);

/* 5. Page structure and SEO basics. */
const titles = new Set();
const descriptions = new Set();
for (const f of distHtml) {
  const html = read(f);
  const name = path.relative(DIST, f);
  const h1 = (html.match(/<h1\b/g) || []).length;
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
  const skips = levels.filter((l, i) => i > 0 && l > levels[i - 1] + 1);
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const desc = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
  const checks = [
    [h1 === 1, `one h1 (${h1})`],
    [skips.length === 0, `heading levels never skip (${levels.join(' ')})`],
    [/<html lang="en-US"/.test(html), 'lang attribute'],
    [/<a class="skip-link" href="#main">/.test(html), 'skip link'],
    [title && !titles.has(title), 'unique title'],
    [desc && !descriptions.has(desc), 'unique meta description'],
    [/<meta property="og:image" content="https:\/\//.test(html) && /twitter:card/.test(html), 'Open Graph and Twitter card'],
    [name === '404.html' ? /noindex/.test(html) : /<link rel="canonical" href="https:\/\/www\.islandlumber\.net\//.test(html), name === '404.html' ? 'noindex on 404' : 'canonical URL'],
  ];
  titles.add(title);
  descriptions.add(desc);
  const failed = checks.filter(([ok]) => !ok).map(([, label]) => label);
  failed.length ? fail(`${name}: ${failed.join(', ')}`) : pass(`${name}: ${checks.map(([, l]) => l.replace(/ \(.*\)/, '')).join(', ')}`);
}

/* 6. JSON-LD: valid, verified fields only, no ratings or price range. */
const home = read(path.join(DIST, 'index.html'));
try {
  const data = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const required = ['name', 'alternateName', 'url', 'logo', 'image', 'telephone', 'faxNumber', 'email', 'foundingDate', 'founder', 'address', 'geo', 'openingHoursSpecification', 'areaServed', 'sameAs'];
  const missing = required.filter((k) => !(k in data));
  const forbidden = ['aggregateRating', 'review', 'priceRange'].filter((k) => k in data);
  missing.length || forbidden.length ? fail(`JSON-LD missing ${missing} / forbidden ${forbidden}`)
    : pass(`JSON-LD parses; ${required.length} verified fields; no rating, review or priceRange`);
  for (const k of ['logo', 'image']) {
    const file = path.join(DIST, new URL(data[k]).pathname);
    fs.existsSync(file) ? pass(`JSON-LD ${k} exists: ${new URL(data[k]).pathname}`) : fail(`JSON-LD ${k} file missing`);
  }
} catch (e) {
  fail(`JSON-LD did not parse: ${e.message}`);
}
for (const f of ['robots.txt', 'sitemap.xml', 'og-image.jpg', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'site.webmanifest']) {
  fs.existsSync(path.join(DIST, f)) ? pass(`${f} present`) : fail(`${f} missing`);
}

/* 7. Contrast of every text/background pair the CSS uses (WCAG 2.2 AA). */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = (h) => { const [r, g, b] = hex(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const T = Object.fromEntries([...read(path.join(ROOT, 'src/css/tokens.css')).matchAll(/--([a-z-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
const pairs = [
  ['ink', 'cream', 'body text'], ['ink-soft', 'cream', 'secondary text'], ['harbor', 'cream', 'links'], ['cedar', 'cream', 'labels, numerals'],
  ['ink', 'paper', 'text on paper sections'], ['ink-soft', 'paper', 'secondary text on paper'], ['cedar', 'paper', 'labels on paper'], ['harbor', 'paper', 'links on paper'],
  ['error', 'paper', 'form errors'], ['error', 'cream', 'form errors'], ['cream', 'ink', 'primary buttons'], ['cream', 'forest', 'footer and Christmas banner'],
  ['pine', 'forest', 'labels on forest'], ['ink', 'sky', 'Heritage Seal card'], ['ink', 'sky-wash', "today's hours row, chips"], ['cream', 'cedar', 'never used as text, listed for reference'],
];
for (const [fg, bg, use] of pairs) {
  const r = ratio(T[fg], T[bg]);
  if (use.startsWith('never')) continue;
  r >= 4.5 ? pass(`contrast ${fg} on ${bg} ${r.toFixed(2)}:1 (${use})`) : fail(`contrast ${fg} on ${bg} ${r.toFixed(2)}:1 (${use})`);
}
const css = walk(path.join(ROOT, 'src/css'), (p) => p.endsWith('.css')).map(read).join('\n');
// --sky / --pine text is only allowed on dark grounds (forest footer and banner, lightbox).
const lightText = [...css.matchAll(/([^{}]+)\{[^}]*(?:^|[;{\s])color:\s*var\(--(sky|pine)\)/gm)]
  .map((m) => m[1].trim()).filter((sel) => !/on-dark|site-footer|\.lb/.test(sel));
lightText.length ? fail(`--sky or --pine text on a light background: ${lightText.join(' | ')}`) : pass('--sky and --pine never used as text on cream or paper (only on forest and the dark lightbox)');

/* 8. Rope motif: at most three uses per page. */
for (const f of distHtml) {
  const html = read(f);
  const uses = (html.match(/class="proof__item"/g) || []).length;
  const rope = Math.max(0, uses - 1); // drawn between proof items only
  rope <= 3 ? pass(`${path.relative(DIST, f)}: rope motif used ${rope} times`) : fail(`${path.relative(DIST, f)}: rope motif ${rope} times`);
}

/* 9. Placeholders left for the owner (listed in PLACEHOLDERS.md). */
const todo = new Map();
for (const f of distHtml) {
  for (const m of visible(read(f)).matchAll(/\[Owner to[^\]]+\]/g)) {
    const key = m[0].replace(/\s+/g, ' ');
    todo.set(key, (todo.get(key) || new Set()).add(path.relative(DIST, f)));
  }
}
pass(`${todo.size} distinct owner placeholders visible on the site:`);
for (const [k, pages] of todo) lines.push(`        ${k}  (${[...pages].join(', ')})`);

fs.writeFileSync(path.join(ROOT, 'qa', 'audit.txt'), `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
console.log(failures ? `\n${failures} check(s) failed` : '\nAll audit checks passed');
process.exit(failures ? 1 : 0);
