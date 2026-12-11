/**
 * Searches the built files (dist/ and the single-file design page) for demo PINs,
 * PIN keys, browser storage and secrets. Run after `npm run build` and
 * `npm run export:design`. Image data inside the files is skipped, because
 * base64 can contain any run of digits by chance.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const files = [
  join(root, 'design', 'scholarhelm-design-system.html'),
  join(root, 'dist', 'index.html'),
  join(root, 'dist', 'manifest.webmanifest'),
  ...readdirSync(join(root, 'dist', 'assets'))
    .filter((f) => /\.(js|css)$/.test(f))
    .map((f) => join(root, 'dist', 'assets', f)),
];

// Built from parts so this file does not itself contain the strings.
const pins = [['12', '34'], ['24', '68'], ['13', '57'], ['14', '70'], ['97', '53']].map((p) => p.join(''));
const checks = [
  ...pins.map((p) => ({ what: `demo PIN ${p}`, re: new RegExp(p) })),
  { what: 'PIN key', re: new RegExp(['pi', 'n\\s*:'].join(''), 'i') },
  { what: 'browser storage', re: new RegExp(['local', 'session'].map((w) => `${w}Storage`).join('|')) },
  { what: 'private key', re: /-----BEGIN [A-Z ]*PRIVATE KEY/ },
  { what: 'API key or token', re: /sk_live|sk_test|eyJhbGciOi/ },
  { what: 'password value', re: /password\s*[:=]\s*['"][^'"]+/i },
];

let hits = 0;
for (const file of files) {
  if (!existsSync(file)) {
    console.error(`Missing ${file}. Run npm run build and npm run export:design first.`);
    process.exit(1);
  }
  const text = readFileSync(file, 'utf8').replace(/data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]+/g, '<image data>');
  for (const { what, re } of checks) {
    const i = text.search(re);
    if (i >= 0) {
      hits++;
      console.log(`FOUND ${what} in ${file}: ${JSON.stringify(text.slice(Math.max(0, i - 40), i + 40))}`);
    }
  }
}
console.log(`${files.length} built files searched. ${hits === 0 ? 'Nothing found.' : `${hits} found.`}`);
process.exitCode = hits ? 1 : 0;
