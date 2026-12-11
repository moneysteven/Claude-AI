/**
 * Turns a single-file build into one self-contained HTML file.
 *
 *   node scripts/inline-export.mjs         the design page: dist-export/ -> dist-export/scholarhelm-design-system.html,
 *                                          with a copy kept at design/scholarhelm-design-system.html. Opens on the design page.
 *   node scripts/inline-export.mjs --app   the app alone: dist-app/ -> dist-app/scholarhelm-app.html. Opens on Sign In,
 *                                          so the intro plays. Not kept in the repository: rebuild it with `npm run export:app`.
 *
 * The script, the styles and every image become part of the file, so it opens
 * straight from disk (file://) with no server and no network.
 */
import { copyFileSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const app = process.argv.includes('--app');
const dist = join(root, app ? 'dist-app' : 'dist-export');
const out = join(dist, app ? 'scholarhelm-app.html' : 'scholarhelm-design-system.html');

const mime = { '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const dataUrl = (file) => `data:${mime[extname(file)] ?? 'application/octet-stream'};base64,${readFileSync(file).toString('base64')}`;
const fail = (msg) => {
  console.error(`inline-export: ${msg}`);
  process.exit(1);
};

let html = readFileSync(join(dist, 'index.html'), 'utf8');

// Script: exactly one module bundle (dynamic imports are inlined by the export build).
const scripts = [...html.matchAll(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/g)];
if (scripts.length !== 1) fail(`expected one module script, found ${scripts.length}`);
let js = readFileSync(join(dist, scripts[0][1]), 'utf8');
if (js.includes('<!--')) fail('the bundle contains "<!--", which is unsafe inside an inline script');
js = js.replaceAll('</script', '<\\/script');
// The design page opens on itself unless a route is already in the address; the app opens on Sign In (no route).
const boot = app ? '' : `<script>if(!location.hash)location.hash='#/design'</script>\n`;
html = html.replace(scripts[0][0], () => `${boot}<script type="module">${js}</script>`);

// A short plain description for search where the app is hosted as a page.
if (app) {
  const search =
    'ScholarHelm JA, a school app for Jamaican parents, students and staff, shown as a phone app. It opens with the logo growing into a soft, faded background, then a sign-in screen. Choose an invented demo account to use the parent, student, teacher, principal or bus driver app: registers, marks, messages, notices, fees, homework and the morning bus run. A demo with invented data; nothing is sent.';
  html = html.replace('</title>', () => `</title>\n    <meta name="claude:search" content="${search}" />`);
}

// Styles.
for (const m of [...html.matchAll(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/g)]) {
  const css = readFileSync(join(dist, m[1]), 'utf8').replaceAll('</style', '<\\/style');
  html = html.replace(m[0], () => `<style>${css}</style>`);
}

// Icons from public/. The manifest is dropped: a file on disk cannot be installed.
html = html.replace(/<link rel="manifest"[^>]*>\s*/, '');
html = html.replace(/href="\.\/(brand\/[^"]+)"/g, (_, p) => `href="${dataUrl(join(dist, p))}"`);

// Anything still pointing at a file would break when the HTML is moved on its own.
const leftovers = [...html.matchAll(/(?:src|href)="\.\/[^"]+"/g)].map((m) => m[0]);
if (leftovers.length) fail(`still linked, not inlined: ${leftovers.join(', ')}`);
if (/["'(]\.\/assets\//.test(js)) fail('the bundle still refers to ./assets/');

writeFileSync(out, html);
if (!app) copyFileSync(out, join(root, 'design', 'scholarhelm-design-system.html'));
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`Wrote ${out} (${kb(statSync(out).size)}). Files in ${app ? 'dist-app' : 'dist-export'}: ${readdirSync(dist).join(', ')}`);
