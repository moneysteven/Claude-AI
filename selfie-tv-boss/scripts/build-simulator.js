// Writes a single self-contained simulator page (recordings embedded):
//   npm run simulator -- path/to/file.html              (fragment, for sharing as a preview)
//   npm run simulator -- ../docs/index.html --standalone (full web page, for GitHub Pages)
const fs = require('fs');
const path = require('path');
const { render, appManifest } = require('../src/simulator');

const out = process.argv[2] || 'call-simulator.html';
const standalone = process.argv.includes('--standalone');
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const dir = path.dirname(path.resolve(out));
if (standalone) {
  // Standalone page (GitHub Pages): ship the home-screen app files next to it.
  for (const n of [180, 512]) fs.copyFileSync(path.join(__dirname, '..', 'public', 'icons', `call-app-${n}.png`), path.join(dir, `call-app-${n}.png`));
  fs.writeFileSync(path.join(dir, 'call-app.webmanifest'), JSON.stringify(appManifest({ startUrl: './', scope: './', iconBase: './' }), null, 2));
}
fs.writeFileSync(out, render({ embedAudio: true, wrap: standalone, app: standalone ? { manifest: 'call-app.webmanifest', icon: 'call-app-180.png' } : null }));
console.log(`Simulator written to ${out}`);
