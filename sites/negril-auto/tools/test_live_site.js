// usage: node tools/test_live_site.js [out_dir]   (run from the site folder)
// Tests the website's Supabase wiring in a real browser. Reads (settings, parts) hit the live project;
// writes (quotes, photo uploads, events, reservations) are intercepted so the test never saves anything.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = process.cwd(), out = path.resolve(process.argv[2] || 'qa'); fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p);
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
const results = []; const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

async function newPage(b, { mockParts = null, reserve = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(); const log = { events: [], quotes: [], uploads: [], reservations: [], reads: [], errors: [] };
  page.on('pageerror', e => log.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/google|ERR_ABORTED|net::/.test(m.text()) && !(log.quoteMode === 'rate' && /status of 400/.test(m.text()))) log.errors.push(m.text()); });  // the 400 from the mocked RATE_LIMITED reply is expected
  await page.route(/google\.com/, r => r.abort());
  await page.route('**/rest/v1/rpc/log_site_event', r => { log.events.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ status: 204, body: '' }); });
  await page.route('**/rest/v1/rpc/submit_quote', r => { const b = JSON.parse(r.request().postData() || '{}'); log.quotes.push(b);
    if (log.quoteMode === 'rate') return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'P0001', message: 'RATE_LIMITED: too many requests' }) });
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, quote_id: '00000000-0000-4000-8000-000000000001' }) }); });
  await page.route('**/storage/v1/object/quote-photos/**', r => { log.uploads.push({ url: r.request().url(), type: r.request().headers()['content-type'], upsert: r.request().headers()['x-upsert'] });
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"quote-photos/x"}' }); });
  await page.route('**/rest/v1/rpc/submit_reservation', r => { log.reservations.push(JSON.parse(r.request().postData() || '{}'));
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, reservation_no: 1001 }) }); });
  await page.route('**/storage/v1/object/public/part-photos/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPG }));
  if (mockParts) await page.route('**/rest/v1/rpc/public_parts', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockParts) }));
  if (reserve) await page.route('**/rest/v1/rpc/public_settings', async r => { const res = await r.fetch(); const j = await res.json(); j.online_reserve_enabled = true;
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }); });
  page.on('response', r => { if (/rpc\/public_/.test(r.url())) log.reads.push(`${r.url().split('/rpc/')[1]} ${r.status()}`); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?nointro`, { waitUntil: 'load' });
  await page.evaluate(() => document.documentElement.style.scrollBehavior = 'auto');
  return { page, ctx, log };
}

(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY || process.env.https_proxy, bypass: '127.0.0.1,localhost' } });
  // ---------- 1. live reads + quote flow (writes intercepted) ----------
  let { page, ctx, log } = await newPage(b);
  await page.waitForFunction(() => document.querySelector('#visit-list')?.textContent.includes('955-7861'), null, { timeout: 15000 }).catch(() => {});
  await wait(1500);
  check('live settings / parts / departments read OK', ['public_settings 200', 'public_parts 200', 'public_part_departments 200'].every(x => log.reads.includes(x)), log.reads.join(', '));
  check('contact details shown from settings', await page.evaluate(() => /955-7861/.test(document.querySelector('#visit-list').textContent) && /info@negrilauto\.com/.test(document.querySelector('#visit-list').textContent)));
  check('hours table and open/closed badge', await page.evaluate(() => document.querySelectorAll('#hours-table tr').length === 7 && !document.querySelector('#open-badge').hidden));
  check('empty parts table keeps the 48-item starter list', await page.evaluate(() => /48 part types/.test(document.querySelector('#cat-count').textContent)), await page.evaluate(() => document.querySelector('#cat-count').textContent));
  const pv = log.events.find(e => e.p_event_type === 'page_view');
  check('page_view event with anonymous session id', pv && /^[0-9a-f-]{36}$/.test(pv.p_session_id), JSON.stringify(pv));
  await page.click('.hero .btn--solid'); await wait(500);
  check('quote_opened event', log.events.some(e => e.p_event_type === 'quote_opened'));
  await page.click('#quote-send'); await wait(300);
  const errs = await page.evaluate(() => [...document.querySelectorAll('#quote-form .field-err')].filter(s => s.textContent).map(s => s.textContent));
  check('empty submit shows field errors (name, phone, make, part)', errs.length === 4, errs.join(' | '));
  check('nothing sent for an invalid form', log.quotes.length === 0);
  const photo = path.join(out, 'test-part.jpg'); fs.writeFileSync(photo, JPG);
  await page.fill('input[name=fullname]', 'Test Customer'); await page.fill('#quote-form input[name=phone]', '876-555-0100');
  await page.fill('input[name=vehicle]', 'Toyota Hiace'); await page.fill('input[name=year]', '2015'); await page.fill('#quote-part', 'Alternator');
  await page.check('input[name=pref][value=whatsapp]'); await page.setInputFiles('input[name=photo]', photo);
  await page.screenshot({ path: path.join(out, 'quote-form-filled.png') });
  await page.click('#quote-send'); await page.waitForSelector('#quote-done:not([hidden])', { timeout: 8000 }).catch(() => {});
  const up = log.uploads[0], q = log.quotes[0] || {};
  check('photo uploaded to quote-photos/incoming/<uuid>.jpg, no upsert', up && /quote-photos\/incoming\/[0-9a-f-]{36}\.jpg$/.test(up.url) && up.type === 'image/jpeg' && up.upsert === 'false', up && up.url.split('/object/')[1]);
  check('submit_quote called with the right fields', q.p_name === 'Test Customer' && q.p_phone === '876-555-0100' && q.p_make_model === 'Toyota Hiace' && q.p_part_requested === 'Alternator'
    && q.p_year === 2015 && q.p_preferred_contact === 'whatsapp' && up && up.url.endsWith(q.p_photo_path) && !('p_website' in q) && !('p_email' in q), JSON.stringify(q));
  check('success state shown', await page.evaluate(() => !document.querySelector('#quote-done').hidden && /Got it\. We'll call you back shortly\./.test(document.querySelector('#quote-done').textContent)));
  check('quote_sent event', log.events.some(e => e.p_event_type === 'quote_sent'));
  await page.screenshot({ path: path.join(out, 'quote-success.png') });
  await page.click('#quote-done [data-close-modal]'); await wait(500);
  check('no quote_abandoned after a sent quote', !log.events.some(e => e.p_event_type === 'quote_abandoned'));
  await page.click('.hero .btn--solid'); await wait(400);
  check('reopening shows a fresh form', await page.evaluate(() => !document.querySelector('#quote-form').hidden && document.querySelector('input[name=fullname]').value === ''));
  await page.keyboard.press('Escape'); await wait(400);
  check('closing without sending logs quote_abandoned', log.events.some(e => e.p_event_type === 'quote_abandoned'));
  // honeypot + rate limit
  log.quoteMode = 'rate'; await page.click('.hero .btn--solid'); await wait(400);
  await page.fill('input[name=fullname]', 'Test'); await page.fill('#quote-form input[name=phone]', '8765550100'); await page.fill('input[name=vehicle]', 'Isuzu');
  await page.fill('#quote-part', 'Pump'); await page.evaluate(() => { document.querySelector('#quote-form input[name=website]').value = 'spam'; });
  await page.click('#quote-send'); await wait(1200);
  check('honeypot value is passed to the server', (log.quotes.at(-1) || {}).p_website === 'spam');
  check('RATE_LIMITED shows a friendly message', /sent a few requests/.test(await page.textContent('#quote-note')), await page.textContent('#quote-note'));
  await page.keyboard.press('Escape'); await wait(400);
  // search + department + taps
  await page.evaluate(() => document.querySelector('#departments').scrollIntoView()); await page.fill('#cat-search', 'gear'); await wait(1300);
  check('search event (debounced)', log.events.some(e => e.p_event_type === 'search' && e.p_search_term === 'gear'));
  await page.fill('#cat-search', ''); await page.click('.chip >> text=Brakes'); await wait(400);
  check('department_filter event', log.events.some(e => e.p_event_type === 'department_filter' && e.p_department === 'Brakes'));
  await page.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('a[href^="tel:"],a[href^="mailto:"],a[href*="google.com/maps"]')) e.preventDefault(); }));
  await page.click('#visit-ctas a[href^="tel:"]'); await page.click('#visit-ctas a[href*="google.com/maps"]'); await page.click('#visit-list a[href^="mailto:"]'); await wait(400);
  check('call / directions / email taps logged', ['call_tapped', 'directions_tapped', 'email_tapped'].every(t => log.events.some(e => e.p_event_type === t)));
  await page.click('.g__btn >> nth=1'); await wait(300); await page.keyboard.press('Escape');
  check('gallery_opened event', log.events.some(e => e.p_event_type === 'gallery_opened'));
  check('no personal data in any event', !JSON.stringify(log.events).match(/Test Customer|555-0100|8765550100/));
  check('no JS errors (page 1)', !log.errors.length, log.errors.join(' | '));
  await ctx.close();

  // ---------- 2. parts from the database + reserve for pickup (mocked rows, nothing stored) ----------
  const rows = [
    { id: '11111111-1111-4111-8111-111111111111', sku: 'T1', name: 'Mock Part With Price', department: 'Electrical', description: 'Test row', fits: ['4HL1'], sell_price: 12500, photos: ['parts/test/photo-1.jpg'], in_stock: true, can_reserve: true, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' },
    { id: '22222222-2222-4222-8222-222222222222', sku: 'T2', name: 'Mock Part Ask Price', department: 'Brakes', description: 'Test row 2', fits: [], sell_price: null, photos: [], in_stock: false, can_reserve: false, created_at: '2026-11-30T10:00:00Z', updated_at: '2026-11-30T10:00:00Z' }];
  ({ page, ctx, log } = await newPage(b, { mockParts: rows, reserve: true }));
  await page.waitForFunction(() => /2 parts/.test(document.querySelector('#cat-count').textContent), null, { timeout: 15000 }).catch(() => {});
  check('database parts replace the starter list', /2 parts/.test(await page.textContent('#cat-count')), await page.textContent('#cat-count'));
  check('price shown as J$12,500.00, ASK when no price', await page.evaluate(() => [...document.querySelectorAll('.item__ask')].map(b => b.textContent).sort().join('|') === 'Ask|J$12,500.00'));
  check('Recently listed comes from the database (newest first)', await page.evaluate(() => document.querySelector('.vgrid--parts .vcard h3').textContent === 'Mock Part With Price'));
  check('dashboard part photos appear first in the website gallery', await page.evaluate(() => { const li = document.querySelector('.gallery li[data-db] .g__btn'); return !!li && /part-photos\/parts\/test\/photo-1\.jpg$/.test(li.dataset.src) }));
  await page.evaluate(() => document.querySelector('#gallery').scrollIntoView()); await page.click('.gallery li[data-db] .g__btn'); await wait(400)
  check('a gallery photo from the parts table opens in the viewer', /Mock Part With Price/.test(await page.textContent('#lb-cap')) && /1 \/ \d+/.test(await page.textContent('#lb-count')))
  await page.keyboard.press('Escape'); await wait(300)
  await page.evaluate(() => document.querySelector('#departments').scrollIntoView());
  await page.click('.item__res'); await wait(300);
  check('reserve adds to the list', await page.evaluate(() => !document.querySelector('#cart-pill').hidden && document.querySelector('#cart-n').textContent === '1'));
  check('reserve_started event', log.events.some(e => e.p_event_type === 'reserve_started' && e.p_part_id === rows[0].id));
  await page.click('#cart-pill'); await wait(400);
  await page.fill('#cart-form input[name=fullname]', 'Test Customer'); await page.fill('#cart-form input[name=phone]', '876-555-0100');
  await page.screenshot({ path: path.join(out, 'reserve-list.png') });
  await page.click('#cart-send'); await page.waitForSelector('#cart-done:not([hidden])', { timeout: 8000 }).catch(() => {});
  const rv = log.reservations[0] || {};
  check('submit_reservation payload', rv.p_name === 'Test Customer' && rv.p_items && rv.p_items[0].part_id === rows[0].id && rv.p_items[0].qty === 1, JSON.stringify(rv));
  check('reservation success: Reserved – pay at store, #1001', await page.evaluate(() => /Reserved – pay at store/.test(document.querySelector('#cart-done').textContent) && /#1001/.test(document.querySelector('#cart-done').textContent)));
  check('no JS errors (page 2)', !log.errors.length, log.errors.join(' | '));
  await ctx.close(); await b.close(); srv.close();
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`); process.exit(failed ? 1 : 0);
})();
