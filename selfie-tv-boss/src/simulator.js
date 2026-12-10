// Builds the call simulator page from simulator/ and the live call-script.json.
// Used by /admin/simulator (audio loaded from /audio/) and by
// `npm run simulator`, which writes a single self-contained file.
const fs = require('fs');
const path = require('path');
const config = require('./config');

const dir = path.join(config.ROOT, 'simulator');

// JSON inside <script> must not be able to close the tag.
const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

// Web-app manifest so the owner can "Add to Home Screen" and run the call
// simulator full-screen on their phone, where the microphone works.
function appManifest({ startUrl, scope, iconBase }) {
  return {
    name: 'Selfie TV Boss Calls',
    short_name: 'Boss Calls',
    description: 'Try the Selfie TV Boss phone call and answer out loud.',
    start_url: startUrl,
    scope,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#140b2a',
    theme_color: '#140b2a',
    icons: [
      { src: `${iconBase}call-app-180.png`, sizes: '180x180', type: 'image/png' },
      { src: `${iconBase}call-app-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  };
}

// app: { manifest, icon } hrefs for the home-screen app links (wrapped pages only).
function render({ embedAudio = false, wrap = true, app = null } = {}) {
  const script = JSON.parse(fs.readFileSync(config.scriptFile, 'utf8'));
  const audio = {};
  for (const file of fs.readdirSync(config.audioDir).filter((f) => f.endsWith('.mp3'))) {
    audio[file] = embedAudio
      ? `data:audio/mpeg;base64,${fs.readFileSync(path.join(config.audioDir, file)).toString('base64')}`
      : `/audio/${encodeURIComponent(file)}`;
  }
  const body = `${fs.readFileSync(path.join(dir, 'simulator.html'), 'utf8')}
<script type="application/json" id="call-script">${safeJson(script)}</script>
<script type="application/json" id="call-audio">${safeJson(audio)}</script>
<script>
${fs.readFileSync(path.join(dir, 'match-choice.js'), 'utf8')}
${fs.readFileSync(path.join(dir, 'simulator.js'), 'utf8')}
</script>
`;
  if (!wrap) return body;
  const appHead = app ? `<meta name="theme-color" content="#140b2a"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Boss Calls"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><link rel="manifest" href="${app.manifest}"><link rel="apple-touch-icon" href="${app.icon}">` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex">${appHead}</head><body>
${body}</body></html>`;
}

module.exports = { render, appManifest };
