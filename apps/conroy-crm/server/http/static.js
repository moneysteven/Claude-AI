// Static files and the HTML shell (PHASE-1-BRIEF.md §3, §5.1).
//   /v/<build>/<path>   files from public/ (and shared/ under /v/<build>/shared/, the browser's copy of the shared
//                       modules), cached forever: the build id is a hash of every file, so a new deploy has new URLs.
//                       Anything else, a wrong build id, a hidden file or an SVG is the same 404.
//   the shell           public/index.html with a fresh nonce per response; no data in it.
//   the 404 page        public/404.html, the same bytes for every unknown page, no script at all.
// Everything is read into memory once at start-up, so serving never touches the disk with a path from a request.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const TYPES = Object.freeze({
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
});

// Files the browser may load. SVG is never served (a logo is always re-encoded to PNG); HTML only as the shell.
const SERVABLE = new Set(Object.keys(TYPES));
const MOUNTS = [['', 'public'], ['shared/', 'shared']];

function walk(dir, base = '') {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    if (statSync(full).isDirectory()) out.push(...walk(full, rel));
    else out.push([rel, full]);
  }
  return out;
}

// The 404 page's policy: its stylesheets and the empty data: icon (so the browser does not ask for /favicon.ico), and
// nothing that runs.
export const NOT_FOUND_CSP = "default-src 'none'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

export function loadStatic({ root = APP_ROOT } = {}) {
  const files = new Map();
  const hash = createHash('sha256');
  for (const [prefix, dirName] of MOUNTS) {
    for (const [rel, full] of walk(join(root, dirName))) {
      const urlPath = prefix + rel;
      const ext = extname(rel).toLowerCase();
      const bytes = readFileSync(full);
      hash.update(`${urlPath}\0${bytes.length}\0`).update(bytes);
      if (!SERVABLE.has(ext)) continue;
      files.set(urlPath, { bytes, type: TYPES[ext] });
    }
  }
  const build = hash.digest('hex').slice(0, 12);
  const shellTemplate = readFileSync(join(root, 'public', 'index.html'), 'utf8').replaceAll('{{BUILD}}', build);
  const notFoundPage = Buffer.from(readFileSync(join(root, 'public', '404.html'), 'utf8').replaceAll('{{BUILD}}', build), 'utf8');
  if (/\{\{|<script/i.test(notFoundPage.toString('utf8'))) throw new Error('public/404.html must have no script and no placeholders left');
  if (!shellTemplate.includes('{{NONCE}}')) throw new Error('public/index.html must carry {{NONCE}} on its script tag');
  return Object.freeze({
    build,
    files,
    // → { bytes, type } or null; rest is the router's checked "rest" parameter
    file(buildParam, rest) {
      if (buildParam !== build) return null;
      if (rest.split('/').some((seg) => !seg || seg.startsWith('.'))) return null;
      return files.get(rest) || null;
    },
    // productName: only for the sign-up page, the one page that shows the product name (in small print), as a meta
    // tag the page reads; every other page's HTML carries no product name at all.
    shell(nonce, { productName = null } = {}) {
      let html = shellTemplate.replaceAll('{{NONCE}}', nonce);
      if (productName) {
        const safe = String(productName).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
        html = html.replace('</head>', `<meta name="crm-product" content="${safe}">\n</head>`);
      }
      return Buffer.from(html, 'utf8');
    },
    notFoundPage,
  });
}
