// Self-contained single-file copies of the built pages, for previewing or sending the pitch.
// Every image, font, video, SVG and script is embedded, so each file opens straight from disk.
// The pages link to each other by file name, so keep them in one folder.
//
//   npm run build && node scripts/build-standalone.mjs [outDir]      (default: standalone/)
//
// For the real site, deploy dist/ (smaller, cached and responsive). These copies trade that for
// portability: one WebP size per photo, no AVIF/srcset, no lazy loading of the media itself.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'standalone'));
const PAGES = [
  ['index.html', 'island-lumber-home.html'],
  ['products/index.html', 'island-lumber-products.html'],
  ['pro/index.html', 'island-lumber-pro.html'],
  ['careers/index.html', 'island-lumber-careers.html'],
];
const LINKS = { '/': 'island-lumber-home.html', '/products/': 'island-lumber-products.html', '/pro/': 'island-lumber-pro.html', '/careers/': 'island-lumber-careers.html' };
const MIME = { '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.avif': 'image/avif' };

if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('Run `npm run build` first.');
fs.mkdirSync(OUT, { recursive: true });

const dataUri = (urlPath) => {
  const file = path.join(DIST, decodeURIComponent(urlPath.split('?')[0]));
  return `data:${MIME[path.extname(file)] || 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;
};

// 1. One JavaScript module with the lightbox and form inlined (no chunks to fetch).
const bundle = await rolldown({
  input: path.join(ROOT, 'src/js/main.js'),
  platform: 'browser',
  transform: { define: { 'process.env.NODE_ENV': '"production"' } },
});
const { output } = await bundle.generate({ format: 'esm', codeSplitting: false, minify: true });
const js = output[0].code.replace(/<\/script/gi, '<\\/script');

/** Pick one WebP for a <picture>: about 1080 px, 1600 px for the full-width photo, 768 px for small slots. */
function pickWebp(sources, sizes) {
  const list = sources.split(',').map((s) => s.trim().split(/\s+/)).map(([u, w]) => [u, parseInt(w, 10)]).sort((a, b) => a[1] - b[1]);
  const vw = Math.max(0, ...[...sizes.matchAll(/(\d+)vw/g)].map((m) => Number(m[1])));
  const px = Math.max(0, ...[...sizes.matchAll(/(\d+)px/g)].map((m) => Number(m[1])));
  const target = px >= 1200 ? 1600 : vw >= 60 || px >= 560 ? 1080 : 768;
  return (list.filter(([, w]) => w <= target).at(-1) || list[0])[0];
}

for (const [src, name] of PAGES) {
  let html = fs.readFileSync(path.join(DIST, src), 'utf8');
  const videos = new Map();

  // Head: drop hints and files that only make sense on a server; embed the favicon.
  html = html
    .replace(/<link rel="(?:preload|modulepreload)"[^>]*>\n?/g, '')
    .replace(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\n?/g, '')
    .replace('</title>', () => `</title>\n<link rel="icon" href="${dataUri('/favicon.svg')}">`);

  // Script: a placeholder now; the module goes in last so no rewrite below can touch its code.
  html = html.replace(/<script type="module" crossorigin src="\/assets\/[^"]+"><\/script>/, () => '<!--standalone-module-->');

  // CSS: fonts and the rope mask.
  html = html.replace(/url\((\/(?:fonts|assets)\/[^)]+)\)/g, (m, u) => `url(${dataUri(u)})`);

  // Photos: one embedded WebP per <picture>; the <picture> wrapper stays for the lightbox.
  html = html.replace(/<picture([^>]*)>([\s\S]*?)<\/picture>/g, (m, attrs, inner) => {
    const webp = inner.match(/<source type="image\/webp" srcset="([^"]+)" sizes="([^"]+)"/);
    let img = inner.match(/<img\b[^>]*>/)[0];
    img = img.replace(/\s(?:srcset|sizes)="[^"]*"/g, '').replace(/\ssrc="[^"]*"/, ` src="${dataUri(pickWebp(webp[1], webp[2]))}"`);
    return `<picture${attrs}>${img}</picture>`;
  });

  // Video: posters embedded; each clip embedded once and handed to its <video> elements as a blob.
  html = html.replace(/\sposter="([^"]+)"/g, (m, u) => ` poster="${dataUri(u)}"`);
  html = html.replace(/<source src="(\/media\/video\/[^"]+\.mp4)" type="video\/mp4">/g, (m, u) => {
    const key = path.basename(u, '.mp4');
    videos.set(key, u);
    return `<source data-standalone-video="${key}" type="video/mp4">`;
  });

  // Other files and links.
  html = html
    .replace(/\ssrc="(\/assets\/[^"]+\.svg)"/g, (m, u) => ` src="${dataUri(u)}"`)
    .replace(/\shref="\/media\/[^"]+"/g, ' href="#gallery"')
    .replace(/\shref="(\/(?:products\/|pro\/|careers\/)?)(#[^"]*)?"/g, (m, p, hash = '') => ` href="${LINKS[p]}${hash}"`);

  if (videos.size) {
    const payload = Object.fromEntries([...videos].map(([k, u]) => [k, fs.readFileSync(path.join(DIST, u)).toString('base64')]));
    const loader = `<script>(function(m){for(var k in m){var b=atob(m[k]),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);var url=URL.createObjectURL(new Blob([a],{type:'video/mp4'}));document.querySelectorAll('source[data-standalone-video="'+k+'"]').forEach(function(s){s.src=url;s.parentNode.load();});}})(${JSON.stringify(payload)});</script>`;
    html = html.replace('</body>', () => `${loader}\n</body>`);
  }
  // Function replacers only: `$` sequences in minified code must not be read as patterns.
  html = html.replace('<!--standalone-module-->', () => `<script type="module">${js}</script>`);

  const leftovers = [...html.matchAll(/(?:src|href|poster)="(\/(?!\/)[^"]*)"/g)].map((m) => m[1]);
  if (leftovers.length) console.warn(`${name}: unresolved root paths: ${[...new Set(leftovers)].join(', ')}`);
  fs.writeFileSync(path.join(OUT, name), html);
  console.log(`${name.padEnd(30)} ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB`);
}
