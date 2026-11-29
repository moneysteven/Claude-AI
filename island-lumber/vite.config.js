import { defineConfig } from 'vite';
import { promises as fsp, readFileSync, existsSync, statSync, createReadStream, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import nunjucks from 'nunjucks';
import { site } from './site.config.js';
import { getSeason } from './src/js/season.js';

const ROOT = process.cwd();
const TEMPLATES = path.join(ROOT, 'src/templates');
const MEDIA = path.join(ROOT, 'src/media');
const BRAND = path.join(ROOT, 'src/brand');

/* Pages: entry file -> key and canonical path. Titles and descriptions live in content.js. */
const PAGES = {
  'index.html': { key: 'home', path: '/' },
  'products/index.html': { key: 'products', path: '/products/' },
  'pro/index.html': { key: 'pro', path: '/pro/' },
  'careers/index.html': { key: 'careers', path: '/careers/' },
  '404.html': { key: '404', path: '/404.html', noindex: true },
};

const readJSON = (p) => JSON.parse(readFileSync(p, 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Split a list sentence into items after ", ", ". " and ": ", keeping the punctuation on each
 * item, so items.join(' ') is the original text, character for character.
 */
export function listItems(text) {
  return text.split(/(?<=[,.:])\s+/);
}

/* ---------------------------------------------------------------- templates */
function templates() {
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(TEMPLATES, { noCache: true }), {
    autoescape: true, trimBlocks: true, lstripBlocks: true, throwOnUndefined: true,
  });
  const safe = (html) => new nunjucks.runtime.SafeString(html);
  env.addFilter('items', (text) => listItems(text));
  env.addFilter('pad', (n, width = 2) => String(n).padStart(width, '0'));
  env.addFilter('json', (v) => safe(JSON.stringify(v).replace(/</g, '\\u003c')));

  async function context(page) {
    const stamp = `?t=${Date.now()}`;
    const content = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href + stamp);
    const manifest = readJSON(path.join(MEDIA, 'manifest.json'));
    const media = content.media;
    const people = site.showPeople;

    const image = (key) => {
      const m = manifest.images[key];
      if (!m) throw new Error(`[templates] unknown image "${key}"`);
      return m;
    };
    const isPerson = (key) => Boolean(media[key]?.person);
    const shown = (key) => people || !isPerson(key);
    /**
     * <picture> with AVIF + WebP + JPEG/PNG, explicit size, real alt text, focal point.
     * o.gl: mirror it with a WebGL plane (3.3). o.sizes, o.loading, o.priority, o.class.
     */
    const picture = (key, o = {}) => {
      if (!shown(key)) return safe('');
      const m = image(key);
      const alt = o.alt !== undefined ? o.alt : media[key]?.alt;
      if (alt === undefined) throw new Error(`[templates] missing alt text for "${key}"`);
      const sizes = o.sizes || '100vw';
      const set = (fmt) => m.sources[fmt].map(([w, u]) => `${u} ${w}w`).join(', ');
      const fb = m.alpha ? 'png' : 'jpeg';
      const focal = o.focal || media[key]?.focal;
      const attrs = [
        `src="${m.fallback}"`, `srcset="${set(fb)}"`, `sizes="${sizes}"`,
        `width="${m.width}"`, `height="${m.height}"`, `alt="${esc(alt)}"`,
        `loading="${o.loading || 'lazy'}"`, `decoding="async"`,
        o.priority ? 'fetchpriority="high"' : '',
        o.gl ? `data-gl${typeof o.gl === 'string' ? `="${o.gl}"` : ''}` : '',
        o.imgClass ? `class="${o.imgClass}"` : '',
        focal ? `style="object-position:${focal}"` : '',
        o.attrs || '',
      ].filter(Boolean).join(' ');
      return safe(`<picture${o.class ? ` class="${o.class}"` : ''}><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img ${attrs}></picture>`);
    };
    /** Smallest WebP URL at least `width` wide (for previews and the lightbox). */
    const src = (key, width = 1080) => {
      const list = image(key).sources.webp;
      return (list.find(([w]) => w >= width) || list.at(-1))[1];
    };
    const has = (key) => Boolean(manifest.images[key]);
    const srcset = (key, fmt) => image(key).sources[fmt].map(([w, u]) => `${u} ${w}w`).join(', ');
    const seal = (variant) => safe(readFileSync(path.join(BRAND, `seal-${variant}.svg`), 'utf8'));
    /** The seal's inner markup and viewBox, for <symbol> use. */
    const sealParts = (variant) => {
      const svg = readFileSync(path.join(BRAND, `seal-${variant}.svg`), 'utf8');
      const viewBox = /viewBox="([^"]+)"/.exec(svg)[1];
      const inner = svg.replace(/^[\s\S]*?<svg\b[^>]*>/, '').replace(/<\/svg>\s*$/, '');
      return { viewBox, inner: safe(inner) };
    };
    const brand = (name) => safe(readFileSync(path.join(BRAND, name), 'utf8'));
    const owner = (note) => safe(`<!-- [${/^Owner to/.test(note) ? note : `Owner to fill in: ${note}`}] -->`);
    const ownerAttr = (note) => safe(`data-owner="${esc(/^Owner to/.test(note) ? note : `Owner to fill in: ${note}`)}"`);
    const meta = content.meta[page.key];

    // Data the scripts need: sequences, audio, grain, menu previews, season captions.
    const data = {
      showPeople: people,
      seq: manifest.sequences,
      audio: manifest.audio,
      grain: manifest.fx.grain,
      status: content.status,
      cursor: content.ui.cursor,
      sound: { off: content.ui.soundOff, on: content.ui.soundOn },
      lightbox: { close: content.ui.close, previous: content.ui.previous, next: content.ui.next },
    };
    const merchMockups = existsSync(path.join(MEDIA, 'img', 'merch'));
    return {
      site, page: { ...page, ...meta }, ...content, showPeople: people, data, merchMockups,
      picture, src, image, has, srcset, seal, sealParts, brand, owner, ownerAttr, shown,
      season: getSeason(new Date()),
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
  '.avif': 'image/avif', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg',
};
const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)])) : []);

/** Serves src/media at /media in dev (with byte ranges) and emits what the site uses to dist/media. */
function media() {
  let html = '';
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
    transformIndexHtml: { order: 'post', handler(h) { html += h; return h; } },
    async generateBundle() {
      for (const file of walk(MEDIA)) {
        if (file.endsWith('manifest.json')) continue;
        const rel = path.relative(MEDIA, file).split(path.sep).join('/');
        // Without consent switched on, photos of people are not even deployed.
        if (!site.showPeople && rel.startsWith('img/people/')) continue;
        // The loops are graded and encoded, but only shipped if a page uses them.
        if (rel.startsWith('video/') && !html.includes(`/media/${rel}`)) continue;
        this.emitFile({ type: 'asset', fileName: `media/${rel}`, source: await fsp.readFile(file) });
      }
    },
  };
}

/* ----------------------------------------------- inline boot script + CSS */
// Runs before first paint: MODE (2.6), season (4.9), ?review=1, and whether the preloader has
// played this session (3.1). getSeason is self-contained, so its source is inlined as-is.
const BOOT = `(function(d,w){var c=d.classList;c.add('js');var s=location.search,mm=function(q){try{return matchMedia(q).matches}catch(e){return false}};
var reduced=mm('(prefers-reduced-motion: reduce)'),fine=mm('(pointer: fine)'),coarse=mm('(pointer: coarse)'),n=navigator,conn=n.connection||{},
gl=!!w.WebGL2RenderingContext,cores=n.hardwareConcurrency||4,mem=n.deviceMemory,slow=!!conn.saveData||/(^|-)(2g|3g)$/.test(conn.effectiveType||''),m;
if(reduced)m='reduced';else if(!gl||slow)m='lite';else if(coarse||!fine)m=(cores<4||(mem&&mem<3))?'lite':'touch';else m=(cores>4||(mem&&mem>=4))?'full':'lite';
var f=/[?&]mode=(full|touch|lite|reduced)(&|$)/.exec(s);if(f)m=f[1];
d.setAttribute('data-mode',m);w.MODE={name:m,full:m==='full',touch:m==='touch',lite:m==='lite',reduced:m==='reduced',forced:!!f,coarse:coarse||!fine||m==='touch'};if(w.MODE.coarse)c.add('coarse');
try{d.setAttribute('data-season',(${getSeason.toString()})(new Date(),s)||'none')}catch(e){}
if(/[?&]review=1(&|$)/.test(s))c.add('review');try{if(sessionStorage.getItem('ilco-seen'))c.add('seen')}catch(e){}
})(document.documentElement,window);`.replace(/\n/g, '');

function inline() {
  const inlined = new Set();
  return {
    name: 'ilco-inline',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        html = html.replace('<!--boot-->', `<script>${BOOT}</script>`);
        if (!ctx.bundle) return html;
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

// ILCO_STANDALONE=1: the home page alone, as one bundle (no lazy chunks), for scripts/standalone.mjs.
const STANDALONE = process.env.ILCO_STANDALONE === '1';

export default defineConfig({
  appType: 'mpa',
  plugins: [templates(), media(), inline()],
  server: { port: 5173 },
  optimizeDeps: { include: ['gsap', 'lenis'] },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    cssMinify: 'lightningcss',
    modulePreload: { polyfill: false },
    ...(STANDALONE ? { outDir: '.cache/standalone/dist', emptyOutDir: true } : {}),
    rolldownOptions: STANDALONE
      ? { input: { home: path.join(ROOT, 'index.html') }, output: { codeSplitting: false } }
      : { input: Object.fromEntries(Object.keys(PAGES).map((f) => [f.replace(/(\/index)?\.html$/, '') || 'home', path.join(ROOT, f)])) },
  },
});
