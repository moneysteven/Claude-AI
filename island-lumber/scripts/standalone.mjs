// Single-file preview of the home page: standalone/island-lumber-home.html opens straight from disk
// (or an email attachment) with no server. The deployable site is dist/; this is for showing it.
//
// It builds the home page as one bundle (ILCO_STANDALONE=1: no lazy chunks), then inlines the
// script, the fonts and every image as data URLs: one WebP per image at the width its `sizes` needs
// (at most 1080 px), and the 540 x 960 sequence frames. Links to the other pages point at the same
// content on the home page (/products/ -> #yard, /pro/ -> #pro, /careers/ -> #careers).
//   npm run standalone
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BUILD = path.join(ROOT, '.cache/standalone/dist');
const OUT_DIR = path.join(ROOT, 'standalone');
const OUT = path.join(OUT_DIR, 'island-lumber-home.html');

execFileSync(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'warn'], {
  cwd: ROOT, stdio: 'inherit', env: { ...process.env, ILCO_STANDALONE: '1' },
});

const MIME = { '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };
const cache = new Map();
const dataURL = (url) => {
  if (cache.has(url)) return cache.get(url);
  const file = path.join(BUILD, decodeURI(url.split(/[?#]/)[0]));
  if (!fs.existsSync(file)) throw new Error(`missing ${url}`);
  const mime = MIME[path.extname(file).toLowerCase()];
  if (!mime) throw new Error(`no MIME type for ${url}`);
  const out = `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
  cache.set(url, out);
  return out;
};

let html = fs.readFileSync(path.join(BUILD, 'index.html'), 'utf8');
const data = JSON.parse(/<script type="application\/json" id="ilco-data">([\s\S]*?)<\/script>/.exec(html)[1]);

// Sequences: the 540 x 960 frames for every screen, as a list (sequence.js reads info.list).
const stillMap = new Map();
for (const [name, meta] of Object.entries(data.seq || {})) {
  const mobile = meta.mobile || meta.desktop;
  const list = [];
  for (let n = meta.first; n <= meta.last; n++) list.push(dataURL(`${mobile.base}${String(n).padStart(meta.pad, '0')}.webp`));
  for (const variant of ['desktop', 'mobile']) if (meta[variant]) stillMap.set(meta[variant].base, mobile.base);
  data.seq[name] = { ...meta, mobile: { ...mobile, list, base: '' } };
  delete data.seq[name].desktop;
}
if (data.audio?.mp3) data.audio = { webm: null, mp3: dataURL(data.audio.mp3) };
if (data.grain) data.grain = dataURL(data.grain);
html = html.replace(/(<script type="application\/json" id="ilco-data">)[\s\S]*?(<\/script>)/,
  (m, a, b) => `${a}${JSON.stringify(data).replace(/</g, '\\u003c')}${b}`);

// Which width an image needs: its `sizes` at a 1440 px desktop and at a 390 px phone (2x).
const evalSizes = (sizes, vw, vh) => {
  const parts = (sizes || '100vw').split(',').map((s) => s.trim());
  for (const part of parts) {
    const m = /^(\([^)]*\))?\s*(.+)$/.exec(part);
    const cond = m[1];
    if (cond) {
      const max = /max-width:\s*(\d+)px/.exec(cond);
      if (max && vw > Number(max[1])) continue;
    }
    const v = m[2];
    const num = parseFloat(v);
    if (v.endsWith('vw')) return (num / 100) * vw;
    if (v.endsWith('vh')) return (num / 100) * vh;
    return num;
  }
  return vw;
};
const pick = (srcset, sizes) => {
  const cands = srcset.split(',').map((c) => c.trim().split(/\s+/)).map(([u, w]) => [u, parseInt(w, 10) || 0]).sort((a, b) => a[1] - b[1]);
  const need = Math.min(1080, Math.max(evalSizes(sizes, 1440, 900), evalSizes(sizes, 390, 844) * 2));
  return (cands.find(([, w]) => w >= need) || cands.at(-1))[0];
};
const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const dropAttrs = (tag, names) => names.reduce((t, n) => t.replace(new RegExp(`\\s${n}="[^"]*"`), ''), tag);

// <picture>: keep one WebP per media condition, inline; the <img> gets the WebP too.
html = html.replace(/<picture([^>]*)>([\s\S]*?)<\/picture>/g, (whole, pattrs, inner) => {
  const sources = [...inner.matchAll(/<source[^>]*>/g)].map((m) => m[0]);
  const img = /<img[^>]*>/.exec(inner)[0];
  const webp = sources.filter((s) => attr(s, 'type') === 'image/webp');
  const keep = webp.filter((s) => attr(s, 'media')).map((s) => `<source media="${attr(s, 'media')}" srcset="${dataURL(pick(attr(s, 'srcset'), attr(s, 'sizes')))}">`);
  const base = webp.find((s) => !attr(s, 'media'));
  const src = base ? pick(attr(base, 'srcset'), attr(base, 'sizes')) : pick(attr(img, 'srcset') || attr(img, 'src'), attr(img, 'sizes'));
  const newImg = dropAttrs(img, ['srcset', 'sizes']).replace(/\ssrc="[^"]*"/, ` src="${dataURL(src)}"`);
  return `<picture${pattrs}>${keep.join('')}${newImg}</picture>`;
});
// Bare <img> with a srcset (the PNG roundel) and every other root-relative src.
html = html.replace(/<img[^>]*>/g, (img) => {
  if (img.includes('src="data:')) return img;
  let src = attr(img, 'src');
  const set = attr(img, 'srcset');
  if (set) src = pick(set, attr(img, 'sizes'));
  if (!src || !src.startsWith('/')) return img;
  for (const [from, to] of stillMap) if (src.startsWith(from)) src = to + src.slice(from.length);
  return dropAttrs(img, ['srcset', 'sizes']).replace(/\ssrc="[^"]*"/, ` src="${dataURL(src)}"`);
});

// Head: the script inline (one module), fonts inline, no preloads, an inline favicon.
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (m, src) => {
  const code = fs.readFileSync(path.join(BUILD, src), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${code}</script>`;
});
html = html.replace(/<link rel="(modulepreload|preload)"[^>]*>/g, '');
html = html.replace(/<link rel="(apple-touch-icon|manifest)"[^>]*>/g, '');
html = html.replace(/<link rel="icon"[^>]*href="\/favicon\.ico"[^>]*>/g, '');
html = html.replace(/(<link rel="icon"[^>]*href=")(\/favicon\.svg)(")/, (m, a, u, b) => `${a}${dataURL(u)}${b}`);
html = html.replace(/url\((\/fonts\/[^)]+\.woff2)\)/g, (m, u) => `url(${dataURL(u)})`);

// Links to the other pages land on the same content here.
const LINKS = { '/': '#top', '/products/': '#yard', '/pro/': '#pro', '/pro/#form': '#form', '/careers/': '#careers' };
html = html.replace(/href="(\/[^"]*)"/g, (m, u) => (LINKS[u] ? `href="${LINKS[u]}"` : m));

// Nothing may still point at the server.
const left = [...html.matchAll(/(?:src|href|srcset|poster)="(\/[^"]*)"|url\((\/[^)]*)\)|"(\/(?:media|fonts|brand|assets)\/[^"]*)"/g)].map((m) => m[1] || m[2] || m[3]);
if (left.length) throw new Error(`still root-relative: ${[...new Set(left)].slice(0, 10).join(', ')}`);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`${path.relative(ROOT, OUT)}  ${(Buffer.byteLength(html) / 1048576).toFixed(1)} MB`);
