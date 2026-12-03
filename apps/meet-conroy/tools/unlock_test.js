// Meet Conroy · Face ID / fingerprint unlock test (CHANGES 0.9) with a Chromium virtual authenticator (CDP WebAuthn).
//
//   node tools/unlock_test.js        → prints each check; exit 1 on any failure
//
// Serves the app on http://localhost:<port> (a passkey needs a real host name as its RP ID; 127.0.0.1 is refused),
// adds a platform authenticator with user verification, then: support() says available · enable() makes a passkey ·
// a fresh session shows the lock before the app (focus inside, app inert, Esc does not get past it) · "Unlock with …"
// opens the app · "Use another way" opens the demo fallback · a frame without publickey-credentials reports
// { available: false, reason: 'frame' } with the honest message · disable() switches it off.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  if (p === '/__frame.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(`<!doctype html><iframe id="f" src="${req.url.split('?')[1] ? decodeURIComponent(req.url.split('?')[1]) : '/index.html#home'}" width="400" height="700"></iframe>`); }
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

const results = [];
const check = (cond, msg) => { results.push([!!cond, msg]); console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); return !!cond; };

(async () => {
  await new Promise(r => server.listen(0, r));                 // all interfaces: localhost (the app) and 127.0.0.1 (a cross-origin parent)
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); } catch (e) {} });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: {
    protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });

  await page.goto(base + 'index.html#home', { waitUntil: 'networkidle' });
  const s = await page.evaluate(async () => (await import('/js/unlock.js')).support());
  check(s.available === true && s.reason === null, `support(): available with "${s.label}"`);
  const en = await page.evaluate(async () => (await import('/js/unlock.js')).enable());
  check(en.ok === true, `enable(): ${JSON.stringify(en)}`);
  const creds = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
  check(creds.credentials.length === 1, `one passkey on the authenticator (${creds.credentials.length})`);
  check(await page.evaluate(async () => (await import('/js/unlock.js')).isEnabled()), 'isEnabled() is true');

  // a fresh app session: the lock shows before the app
  await page.evaluate(() => sessionStorage.removeItem('mc-unlocked'));
  await page.reload({ waitUntil: 'networkidle' });
  const lock = await page.waitForSelector('#lock', { timeout: 5000 }).then(() => true, () => false);
  check(lock, 'the lock screen shows in a new session');
  await page.waitForTimeout(400);
  check(await page.evaluate(() => document.getElementById('app').inert && document.getElementById('tabbar').inert), 'the app behind it is inert');
  check(await page.evaluate(() => document.getElementById('lock').contains(document.activeElement)), 'focus is inside the lock');
  const label = await page.$eval('.lock__go', b => b.textContent.trim());
  check(/^Unlock with /.test(label), `gold button: "${label}"`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  check(await page.evaluate(() => !!document.getElementById('lock')), 'Esc does not get past it');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
  check(await page.evaluate(() => document.getElementById('lock').contains(document.activeElement)), 'Tab stays inside it');
  await page.screenshot({ path: path.join(ROOT, 'qa', 'unlock-lock-390.png') }).catch(() => {});
  await page.click('.lock__go');
  const gone = await page.waitForFunction(() => !document.getElementById('lock'), null, { timeout: 5000 }).then(() => true, () => false);
  check(gone, '"Unlock with …" opens the app');
  check(await page.evaluate(() => !document.getElementById('app').inert && !document.documentElement.classList.contains('is-locked')), 'the app is usable after unlocking');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(400);
  check(await page.evaluate(() => !document.getElementById('lock')), 'once per session: no lock on reload');

  // "Use another way"
  await page.evaluate(() => sessionStorage.removeItem('mc-unlocked'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#lock', { timeout: 5000 });
  await page.click('.lock__other');
  check(await page.evaluate(() => !document.querySelector('.lock__alt').hidden && document.activeElement?.matches('[data-continue]')), '"Use another way" shows the honest fallback');
  await page.click('[data-continue]');
  check(await page.waitForFunction(() => !document.getElementById('lock'), null, { timeout: 5000 }).then(() => true, () => false), 'the fallback continues to the app');

  // inside a cross-origin frame that is not allowed publickey-credentials (like the claude.ai preview)
  const other = `http://127.0.0.1:${server.address().port}/`;
  await page.goto(other + '__frame.html?' + encodeURIComponent(base + 'index.html#home'), { waitUntil: 'networkidle' });
  const frame = page.frames().find(f => f !== page.mainFrame() && /index\.html/.test(f.url()));
  const fs2 = frame ? await frame.evaluate(async () => (await import('/js/unlock.js')).support()) : null;
  check(fs2 && fs2.available === false && fs2.reason === 'frame' && /installed app/.test(fs2.message), `framed: ${JSON.stringify(fs2)}`);

  // switch off
  await page.goto(base + 'index.html#home', { waitUntil: 'networkidle' });
  await page.evaluate(async () => (await import('/js/unlock.js')).disable());
  check(!await page.evaluate(async () => (await import('/js/unlock.js')).isEnabled()), 'disable() switches it off');
  check(!errs.length, errs.length ? `page errors: ${errs.join(' | ')}` : 'no page errors');

  await browser.close(); server.close();
  const bad = results.filter(r => !r[0]).length;
  console.log(bad ? `\nUNLOCK: ${bad} problem${bad > 1 ? 's' : ''}` : '\nUNLOCK: all checks passed');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(2); });
