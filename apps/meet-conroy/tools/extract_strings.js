// Meet Conroy · collect every English UI string for the translation dictionaries (CHANGES 0.3).
//
//   node tools/extract_strings.js            → content/strings.en.json (a sorted array of normalised source strings)
//   node tools/extract_strings.js --check    → also fails (exit 1) if the file on disk is out of date
//   node tools/extract_strings.js --no-test  → skip the round-trip test at the end
//
// It crawls every route (Night theme) with the sample salon AND with each starter business (tools/fixtures.js:
// running, starting, exploring), at 375 and 1440, scrolls each screen, then opens the shared sheets and popovers
// (Download sheet, language sheet, business switcher, colour circle popover, Studio style sheet, lock screen) and
// collects text nodes + aria-label / placeholder / title / alt with js/i18n.js collectStrings() — the SAME walk and
// normalisation the runtime translator uses (numbers, money, dates and hex colours become {0} {1} …; whitespace
// trimmed and collapsed; [translate="no"] subtrees skipped). It adds:
//   · every literal t('…'), toast('…') and announce('…') string in js/ (code-built text: toasts, aria, titles)
//   · the colour names (js/color.js COLOR_NAMES), business stages and language English names
// Then the round-trip test: a tiny fake dictionary (3 strings) renders on the page and reverts to English.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { bizStore } = require('./fixtures.js');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'content', 'strings.en.json');
const args = process.argv.slice(2);
const has = k => args.includes(`--${k}`);
const ROUTES = ['welcome', 'home', 'conroy', 'create', 'library', 'tools', 'invoice', 'card', 'qr', 'autopost', 'notes', 'brain', 'purchases', 'store', 'health', 'account', 'my-data'];
const BIZ = ['sample', 'running', 'starting', 'exploring'];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain', '.md': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

/** literal strings passed to t( / toast( / announce( in js/ (no ${} templates) */
function sourceLiterals() {
  const files = [];
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'i18n') walk(f); } else if (/\.js$/.test(e.name)) files.push(f);
  });
  walk(path.join(ROOT, 'js'));
  const out = new Set();
  const RX = /\b(?:t|toast|announce)\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`)/g;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(RX)) {
      const s = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n');
      if (s.trim()) out.add(s);
    }
  }
  return [...out];
}

const viewReady = (page, id) => page.waitForFunction(i => { const v = document.querySelector(`#view > [data-view="${i}"]`); return v && !v.hasAttribute('aria-busy'); }, id, { timeout: 15000 });
const collect = page => page.evaluate(async () => (await import('/js/i18n.js')).collectStrings(document.body));
async function closeAll(page) {
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(() => !!document.querySelector('.sheet-layer, .cw-pop-layer'));
    if (!open) return;
    await page.keyboard.press('Escape'); await page.waitForTimeout(450);
  }
  await page.evaluate(() => document.querySelectorAll('.sheet-layer, .cw-pop-layer').forEach(n => n.remove()));
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const all = new Set();
  const add = list => list.forEach(s => all.add(s));
  const errors = [];

  for (const kind of BIZ) {
    for (const w of kind === 'sample' ? [375, 1440] : [1440]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 812 : 900 }, hasTouch: w < 768, isMobile: w < 768 });
      await ctx.addInitScript(store => {
        try {
          sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true');
          localStorage.removeItem('mc-lang'); localStorage.removeItem('mc-theme');
          if (store) localStorage.setItem('mc-businesses', store); else localStorage.removeItem('mc-businesses');
        } catch (e) {}
      }, bizStore(kind));
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(`${kind}@${w}: ${e.message}`));
      for (const route of ROUTES) {
        await page.goto(`${base}index.html#${route}`, { waitUntil: 'networkidle' });
        if (!await viewReady(page, route).then(() => true, () => false)) { errors.push(`${kind}@${w}: #${route} did not mount`); continue; }
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < H; y += 600) { await page.evaluate(v => scrollTo(0, v), y); await page.waitForTimeout(40); }
        await page.waitForTimeout(250);
        add(await collect(page));
        if (route === 'health') {                     // the report is a second state of the screen
          await page.getByRole('button', { name: /skip to the report/i }).click().catch(() => {});
          await page.waitForTimeout(1200);
          add(await collect(page));
        }
      }
      // the shared sheets and popovers (once per business is plenty)
      await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      const sheets = [
        "(await import('/js/i18n.js')).openLanguageSheet()",
        "(await import('/js/business.js')).openBusinessSwitcher()",
        "(await import('/js/house-style.js')).openStudioStyleSheet()",
        "(await import('/js/ui.js')).openDownloadSheet({ title: 'Sample promo', eyebrow: 'Sample', formats: [{ id: 'png', label: 'PNG', ext: 'png', make: () => new Blob(['x']) }, { id: 'pdf', label: 'PDF', ext: 'pdf', make: () => new Blob(['x']) }] })",
      ];
      for (const js of sheets) {
        await page.evaluate(`(async () => { ${js}; })()`).catch(e => errors.push(`sheet: ${e.message}`));
        await page.waitForTimeout(500);
        add(await collect(page));
        await closeAll(page);
      }
      for (const mode of ['ground', 'any']) {
        await page.evaluate(async m => {
          const { colorWheel } = await import('/js/color-wheel.js');
          const cw = colorWheel({ label: m === 'ground' ? 'Background colour' : 'Brand colour', mode: m, value: m === 'ground' ? { h: 190, c: .6 } : '#0F6B5E' });
          cw.id = 'x-cw'; document.getElementById('view').prepend(cw); cw.open();
        }, mode);
        await page.waitForTimeout(400);
        add(await collect(page));
        await page.evaluate(() => { const c = document.getElementById('x-cw'); c.destroy(); c.remove(); });
        await page.waitForTimeout(300);
      }
      await ctx.close();
    }
  }

  // the lock screen (unlock switched on, fresh session)
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); localStorage.setItem('mc-unlock', JSON.stringify({ id: 'AAAA', label: 'Face ID', createdAt: '2026-12-03T00:00:00Z' })); } catch (e) {} });
    const page = await ctx.newPage();
    await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#lock', { timeout: 5000 }).catch(() => errors.push('lock screen did not show'));
    await page.click('.lock__other').catch(() => {});
    await page.waitForTimeout(200);
    add(await collect(page));
    await ctx.close();
  }

  // code-built strings + fixed lists, normalised in the page exactly like the runtime
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' });
  const extra = await page.evaluate(async lits => {
    const { normalize, LANGS } = await import('/js/i18n.js');
    const { COLOR_NAMES } = await import('/js/color.js');
    const { STAGES } = await import('/js/business.js');
    const list = [...lits, ...COLOR_NAMES, ...LANGS.map(l => l.english), ...Object.values(STAGES).flatMap(s => [s.label, s.short])];
    return list.map(s => normalize(s).key).filter(Boolean);
  }, sourceLiterals());
  add(extra);

  // the round-trip test: three strings render in "es" and revert to English
  let test = 'skipped';
  if (!has('no-test')) {
    await page.evaluate(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); } catch (e) {} });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}index.html#home`, { waitUntil: 'networkidle' }); await viewReady(page, 'home');
    const r = await page.evaluate(async () => {
      const i18n = await import('/js/i18n.js');
      const link = id => document.querySelector(`.sidebar__link[data-nav="${id}"]`).textContent.trim();
      const ask = () => document.querySelector('.sidebar__ask strong').textContent.trim();
      const bizName = () => document.querySelector('#sidebar-biz [data-biz-name]').textContent.trim();
      const before = { home: link('home'), tools: link('tools'), ask: ask(), biz: bizName(), title: document.title };
      i18n.registerDictionary('es', { Home: 'Inicio', Tools: 'Herramientas', 'Talk to Conroy': 'Habla con Conroy' });
      await i18n.setLang('es');
      const on = { home: link('home'), tools: link('tools'), ask: ask(), biz: bizName(), lang: document.documentElement.lang, title: document.title };
      // a node added while Spanish is on is translated too (the observer)
      const p = document.createElement('p'); p.textContent = 'Tools'; document.body.appendChild(p);   // outside #view: the re-mount that mc:lang starts must not take it away
      await new Promise(r => setTimeout(r, 50));
      const added = p.textContent;
      await i18n.setLang('en');
      const after = { home: link('home'), tools: link('tools'), ask: ask(), biz: bizName(), lang: document.documentElement.lang, added: p.textContent, title: document.title };
      p.remove();
      return { before, on, added, after };
    });
    const pass = r.on.home === 'Inicio' && r.on.tools === 'Herramientas' && r.on.ask === 'Habla con Conroy' && r.on.lang === 'es'
      && r.on.biz === r.before.biz && r.added === 'Herramientas' && /^Inicio · /.test(r.on.title)
      && r.after.home === r.before.home && r.after.tools === r.before.tools && r.after.ask === r.before.ask && r.after.lang === 'en'
      && r.after.added === 'Tools' && r.after.title === r.before.title;
    test = pass ? 'PASS' : 'FAIL ' + JSON.stringify(r);
  }
  await browser.close(); server.close();

  const list = [...all].filter(s => !/^[\s{}\d·•|/:,.\-–—+×()]*$/.test(s)).sort((a, b) => a.localeCompare(b, 'en'));
  const json = JSON.stringify(list, null, 1) + '\n';
  const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (has('check') && prev !== json) { console.log(`content/strings.en.json is out of date (${list.length} strings now). Run: node tools/extract_strings.js`); process.exitCode = 1; }
  if (!has('check')) fs.writeFileSync(OUT, json);
  console.log(`${list.length} strings → ${path.relative(ROOT, OUT)}${has('check') ? ' (check only)' : ''}`);
  if (errors.length) console.log(`notes:\n- ${errors.join('\n- ')}`);
  console.log(`round-trip test: ${test}`);
  if (/^FAIL/.test(test)) process.exitCode = 1;
})().catch(e => { console.error(e); server.close(); process.exit(2); });
