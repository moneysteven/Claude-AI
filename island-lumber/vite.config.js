import { defineConfig } from 'vite';
import { promises as fsp, readFileSync, existsSync, statSync, createReadStream, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import nunjucks from 'nunjucks';
import { site, isPlaceholder } from './site.config.js';
import { getSeason } from './src/js/season.js';
import { iconMarkup } from './src/templates/icons.js';

const ROOT = process.cwd();
const TEMPLATES = path.join(ROOT, 'src/templates');
const MEDIA = path.join(ROOT, 'src/media');
const BRAND = path.join(ROOT, 'src/brand');

/* Pages: entry file -> metadata used by the layout (titles, canonical paths). */
const PAGES = {
  'index.html': {
    key: 'home', path: '/',
    title: 'Island Lumber Company | Lumber, Hardware & Delivery on Nantucket, MA',
    description: 'Family-run lumber yard and building supply on Nantucket since 1965. Lumber, hardware, paint, windows and doors, lawn and garden at 1 Polpis Road. Free delivery island-wide.',
  },
  'products/index.html': {
    key: 'products', path: '/products/',
    title: 'Products | Island Lumber Company, Nantucket, MA',
    description: 'Everything in the yard at Island Lumber on Nantucket: lumber, roofing and siding, building materials, windows and doors, hardware, tools, paint, lawn and garden, and seasonal goods.',
  },
  'pro/index.html': {
    key: 'pro', path: '/pro/',
    title: 'Pro Desk for Builders & Landscapers | Island Lumber Company',
    description: 'Send the Island Lumber desk your materials list. If it is not in the yard, it is ordered within 24 hours, and delivery to any Nantucket job site is free.',
  },
  'careers/index.html': {
    key: 'careers', path: '/careers/',
    title: 'Careers | Island Lumber Company, Nantucket, MA',
    description: 'Join the ILCO team on Nantucket. Full-time positions include health, dental and life insurance, a 401(k), an employee discount, and paid vacation and holidays.',
  },
  '404.html': {
    key: '404', path: '/404.html', noindex: true,
    title: 'Page not found | Island Lumber Company',
    description: 'That page is not here. Find lumber, hardware and delivery on Nantucket at Island Lumber Company.',
  },
};

const readJSON = (p) => JSON.parse(readFileSync(p, 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------------------------------------------------------------- templates */
function templates() {
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(TEMPLATES, { noCache: true }), {
    autoescape: true, trimBlocks: true, lstripBlocks: true, throwOnUndefined: true,
  });
  env.addFilter('pad', (n, width = 2) => String(n).padStart(width, '0'));
  const safe = (html) => new nunjucks.runtime.SafeString(html);

  async function context(page) {
    // Re-read data on every render so edits show up in dev without a restart.
    const stamp = `?t=${Date.now()}`;
    const content = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href + stamp);
    const manifest = readJSON(path.join(MEDIA, 'manifest.json'));
    const media = content.media;

    const image = (key) => {
      const m = manifest.images[key];
      if (!m) throw new Error(`[templates] unknown image "${key}"`);
      return m;
    };
    const url = (key, fmt, width) => {
      const m = image(key);
      const list = m.sources[fmt];
      return (list.find(([w]) => w === width) || list.at(-1))[1];
    };
    /** <picture> with AVIF + WebP + JPEG/PNG, explicit size, real alt text. */
    const picture = (key, o = {}) => {
      const m = image(key);
      const alt = o.alt !== undefined ? o.alt : media[key]?.alt;
      if (alt === undefined) throw new Error(`[templates] missing alt text for "${key}"`);
      const sizes = o.sizes || '100vw';
      const set = (fmt) => m.sources[fmt].map(([w, u]) => `${u} ${w}w`).join(', ');
      const fb = m.alpha ? 'png' : 'jpeg';
      const style = o.pos ? ` style="object-position:${o.pos}"` : '';
      const attrs = [
        `src="${m.fallback}"`, `srcset="${set(fb)}"`, `sizes="${sizes}"`,
        `width="${m.width}"`, `height="${m.height}"`, `alt="${esc(alt)}"`,
        `loading="${o.loading || 'lazy'}"`, `decoding="${o.decoding || 'async'}"`,
        o.fetchpriority ? `fetchpriority="${o.fetchpriority}"` : '',
        o.imgClass ? `class="${o.imgClass}"` : '',
        o.attrs || '',
      ].filter(Boolean).join(' ');
      return safe(
        `<picture${o.class ? ` class="${o.class}"` : ''}>` +
        `<source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">` +
        `<source type="image/webp" srcset="${set('webp')}" sizes="${sizes}">` +
        `<img ${attrs}${style}></picture>`,
      );
    };
    const video = (key) => {
      const v = manifest.videos[key];
      if (!v) throw new Error(`[templates] unknown video "${key}"`);
      return v;
    };
    const icon = (name, cls) => safe(iconMarkup(name, cls));
    // Section numbers follow the order on the home page (People drops out when SHOW_PEOPLE is off).
    const order = ['about', 'products', 'services', 'pro', 'delivery', 'store',
      ...(site.showPeople ? ['people'] : []), 'gallery', 'merch', 'reviews', 'careers', 'visit'];
    const secnum = (id) => {
      const i = order.indexOf(id);
      if (i < 0) throw new Error(`[templates] unknown section "${id}"`);
      return String(i + 1).padStart(2, '0');
    };
    const seal = (variant) => safe(readFileSync(path.join(BRAND, `seal-${variant}.svg`), 'utf8'));
    const svg = (name) => safe(readFileSync(path.join(BRAND, `${name}.svg`), 'utf8'));
    return {
      site, page, ...content,
      picture, url, video, seal, svg, image, icon, secnum,
      isPlaceholder,
      merchMockups: existsSync(path.join(ROOT, 'src/media-source/merch/mockups')),
    };
  }

  return {
    name: 'ilco-templates',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        const rel = path.relative(ROOT, ctx.filename).split(path.sep).join('/');
        const page = PAGES[rel];
        if (!page) throw new Error(`[templates] no page metadata for ${rel}`);
        return env.renderString(html, await context(page));
      },
    },
    handleHotUpdate({ file, server }) {
      if (/\/src\/(templates|data|brand|media)\//.test(file)) {
        server.ws.send({ type: 'full-reload' });
        return [];
      }
    },
  };
}

/* -------------------------------------------------------------------- media */
const TYPES = {
  '.avif': 'image/avif', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.mp4': 'video/mp4', '.svg': 'image/svg+xml',
};

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
}

/** Serves src/media at /media in dev (with byte ranges for video) and emits it to dist/media. */
function media() {
  return {
    name: 'ilco-media',
    configureServer(server) {
      server.middlewares.use('/media', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '').split('?')[0]);
        const file = path.join(MEDIA, rel);
        if (!file.startsWith(MEDIA) || !existsSync(file) || !statSync(file).isFile()) return next();
        const size = statSync(file).size;
        res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
        res.setHeader('Accept-Ranges', 'bytes');
        const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
        if (range) {
          const start = range[1] ? Number(range[1]) : 0;
          const end = range[2] ? Number(range[2]) : size - 1;
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
          res.setHeader('Content-Length', end - start + 1);
          createReadStream(file, { start, end }).pipe(res);
        } else {
          res.setHeader('Content-Length', size);
          createReadStream(file).pipe(res);
        }
      });
    },
    async generateBundle() {
      for (const file of walk(MEDIA)) {
        if (file.endsWith('manifest.json')) continue;
        // Without consent switched on, photos of people are not even deployed.
        if (!site.showPeople && file.includes(`${path.sep}people${path.sep}`)) continue;
        this.emitFile({
          type: 'asset',
          fileName: `media/${path.relative(MEDIA, file).split(path.sep).join('/')}`,
          source: await fsp.readFile(file),
        });
      }
    },
  };
}

/* ----------------------------------------------- inline boot script + CSS */
// A few bytes that must run before first paint: js / motion flags and the seasonal banner.
// getSeason is self-contained, so its source can be inlined as-is (one source of truth).
const BOOT = `(function(d){d.classList.add('js');try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('motion-ok')}catch(e){}try{d.setAttribute('data-season',(${getSeason.toString()})(new Date())||'none')}catch(e){}})(document.documentElement);`;

function inline() {
  const inlined = new Set();
  return {
    name: 'ilco-inline',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        html = html.replace('<!--boot-->', `<script>${BOOT}</script>`);
        if (!ctx.bundle) return html; // dev: leave the stylesheet link alone
        // Inline the bundled stylesheet: no render-blocking CSS request.
        return html.replace(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/g, (tag, file) => {
          const asset = ctx.bundle[file];
          if (!asset) return tag;
          inlined.add(file);
          return `<style>${String(asset.source)}</style>`;
        });
      },
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        for (const file of inlined) delete bundle[file];
      },
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [templates(), media(), inline()],
  server: { port: 5173 },
  optimizeDeps: { include: ['motion', 'lenis'] },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    cssMinify: 'lightningcss',
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: Object.fromEntries(Object.keys(PAGES).map((f) => [f.replace(/(\/index)?\.html$/, '') || 'home', path.join(ROOT, f)])),
    },
  },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
