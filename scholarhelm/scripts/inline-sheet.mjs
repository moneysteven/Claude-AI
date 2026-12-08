// Turns a built Vite page into ONE self-contained HTML file: the stylesheet
// and script are copied inside, so it opens in any browser with no server.
// Usage: node scripts/inline-sheet.mjs <built page.html> <output.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const [src, out] = process.argv.slice(2);
if (!src || !out) {
  console.error('Usage: node scripts/inline-sheet.mjs <built page.html> <output.html>');
  process.exit(1);
}
const dir = dirname(resolve(src));
let html = readFileSync(src, 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) =>
  `<style>${readFileSync(resolve(dir, '.' + href.replace(/^\./, '')), 'utf8')}</style>`);
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, href) => {
  const js = readFileSync(resolve(dir, '.' + href.replace(/^\./, '')), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');
if (/(?:src|href)="\/?assets\//.test(html)) {
  console.error('A file was not inlined; check the build output.');
  process.exit(1);
}
writeFileSync(out, html);
console.log(`Wrote ${out} (${Math.round(Buffer.byteLength(html) / 1024)} KB)`);
