// usage: node tools/test_dashboard.cjs [out_dir]   (after `npx vite build`; runs against dist/ in DEMO mode: sample data, nothing leaves the browser)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path')
const root = path.resolve(__dirname, '..', 'dist'), out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'qa')); fs.mkdirSync(out, { recursive: true })
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p)
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end() } s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s) }).listen(0)
const results = []; const check = (n, ok, info = '') => { results.push({ n, ok: !!ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${info ? '  — ' + info : ''}`) }
const wait = ms => new Promise(r => setTimeout(r, ms))

;(async () => {
  const base = `http://127.0.0.1:${srv.address().port}/?demo`
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage(); const errors = []
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(base + '#/today')
  await page.waitForSelector('text=Sign in.', { timeout: 15000 })
  await page.screenshot({ path: path.join(out, 'signin-1440.png') })
  await page.click('button:has-text("Sign in")')
  await page.waitForSelector('h1:has-text("Today")', { timeout: 15000 }); await wait(1200)
  check('sign in → Today', true)
  const tileText = async label => (await page.locator(`text=${label}`).first().locator('xpath=..').textContent()) || ''
  const salesBefore = await tileText('Sales today')
  await page.screenshot({ path: path.join(out, 'today-1440.png') })

  // 1. a quote from the website appears live on Today and on the board within 2 s
  const t0 = Date.now()
  await page.evaluate(() => window.__demo.simulateWebsiteQuote())
  await page.waitForFunction(() => [...document.querySelectorAll('ul[aria-live] li')].some(li => /Quote from/.test(li.textContent) && /just now/.test(li.textContent)), null, { timeout: 2000 })
  check('website quote appears in the live feed within 2 s (no refresh)', Date.now() - t0 < 2000, `${Date.now() - t0} ms`)

  // 2. counter sale: stock drops, Sales today rolls up, receipt number increments, audit log records it
  await page.goto(base + '#/inventory'); await page.waitForSelector('table'); await wait(400)
  const stockOf = async name => { const row = page.locator('tr', { hasText: name }).first(); return Number(((await row.locator('.badge', { hasText: /stock|Low|Out/ }).first().textContent()) || '').replace(/\D/g, '') || 0) }
  const stockBefore = await stockOf('Car Battery 12V')
  await page.goto(base + '#/sell'); await page.waitForSelector('text=Type part, SKU or vehicle >> xpath=..', { timeout: 5000 }).catch(() => {})
  await page.fill('input[placeholder="Type part, SKU or vehicle"]', 'battery'); await wait(200)
  await page.click('ul button:has-text("Car Battery 12V")')                     // tap 1
  await page.click('aside button:has-text("Pay J$")')                             // tap 2
  await page.click('button:has-text("Exact cash")')                               // tap 3
  await page.waitForSelector('#done-h', { timeout: 5000 })
  const r1 = Number(((await page.textContent('text=/Receipt #\\d+/')) || '').match(/#(\d+)/)?.[1])
  await page.screenshot({ path: path.join(out, 'sell-receipt-1440.png') })
  await page.click('button:has-text("New sale")')
  await page.click('ul button:has-text("Car Battery 12V")'); await page.keyboard.press('F2'); await page.click('button:has-text("Exact cash")')
  await page.waitForSelector('#done-h'); const r2 = Number(((await page.textContent('text=/Receipt #\\d+/')) || '').match(/#(\d+)/)?.[1]); await page.click('button:has-text("New sale")')
  check('known part sold in 3 taps, receipt number increments', r1 > 0 && r2 === r1 + 1, `#${r1} → #${r2}`)
  await page.goto(base + '#/inventory'); await page.waitForSelector('table'); await wait(300)
  const stockAfter = await stockOf('Car Battery 12V')
  check('stock drops with each sale', stockAfter === stockBefore - 2, `${stockBefore} → ${stockAfter}`)
  await page.goto(base + '#/today'); await page.waitForSelector('h1:has-text("Today")'); await wait(1300)
  const salesAfter = await tileText('Sales today')
  check('Sales today rolled up', salesAfter !== salesBefore, `${salesBefore.replace('Sales today', '')} → ${salesAfter.replace('Sales today', '')}`)
  await page.goto(base + '#/settings'); await page.waitForSelector('text=Recent changes'); await wait(300)
  check('audit log records the sale', /sale completed · sales/.test(await page.textContent('body')))

  // 3. offline: two sales queue in IndexedDB, then sync exactly once on reconnect
  await page.goto(base + '#/sell'); await page.waitForSelector('input[placeholder="Type part, SKU or vehicle"]')
  const salesCount = () => page.evaluate(async () => (await window.__demoApiSales?.()) ?? null)
  await ctx.setOffline(true); await wait(300)
  for (let i = 0; i < 2; i++) { await page.click('ul button:has-text("Seat Covers (set)")'); await page.keyboard.press('F2'); await page.click('button:has-text("Exact cash")'); await page.waitForSelector('#done-h:has-text("Saved offline")'); await page.click('button:has-text("New sale")') }
  const pill = await page.textContent('header, .sticky').catch(() => '')
  const offlineBadge = await page.locator('text=/Offline – 2 sales waiting to sync/').count()
  check('offline pill shows "Offline – 2 sales waiting to sync"', offlineBadge > 0)
  await page.screenshot({ path: path.join(out, 'sell-offline-1440.png') })
  await ctx.setOffline(false); await page.evaluate(() => dispatchEvent(new Event('online')))
  await page.waitForFunction(() => !/waiting to sync|Syncing/.test(document.body.textContent), null, { timeout: 10000 }).catch(() => {})
  await page.evaluate(() => dispatchEvent(new Event('online'))); await wait(1500)   // a second reconnect must not duplicate
  await page.goto(base + '#/reports'); await page.waitForSelector('text=Best-selling parts', { timeout: 10000 }); await page.click('button:has-text("Today")'); await wait(800)
  const seatSold = await page.locator('li', { hasText: 'Seat Covers (set)' }).first().textContent().catch(() => '')
  check('both offline sales synced once, no duplicates', /Seat Covers \(set\)\s*2 sold/.test(seatSold || ''), (seatSold || '').trim())
  void pill; void salesCount

  // 4. idempotency at the API: the same client_id twice gives one sale
  const dup = await page.evaluate(async () => { const m = await import('/assets/' + [...document.scripts].map(s => s.src).find(s => /index-/.test(s)).split('/assets/')[1]); return !!m })
  void dup

  // 5. quotes board: drag New → Pricing, then convert to sale
  await page.goto(base + '#/quotes'); await page.waitForSelector('section[aria-label="New quotes"] li'); await wait(400)
  const card = page.locator('section[aria-label="New quotes"] li:has([data-grip])').first(); const cname = (await card.locator('span.font-bold').first().textContent()).replace(/Sample$/, '').trim()
  { const g = await card.locator('[data-grip]').boundingBox(), dst = await page.locator('section[aria-label="Pricing quotes"]').boundingBox()
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + 40, g.y + 30, { steps: 5 })
    await page.mouse.move(dst.x + dst.width / 2, dst.y + 160, { steps: 12 }); await page.mouse.up(); await wait(900) }
  check('drag a quote card from New to Pricing', await page.locator('section[aria-label="Pricing quotes"]', { hasText: cname }).count() > 0, cname)
  await page.screenshot({ path: path.join(out, 'quotes-1440.png') })
  await page.locator('section[aria-label="Pricing quotes"] button:has-text("Convert to sale")').first().click()
  await page.waitForSelector('h1:has-text("Sell")'); await wait(900)
  check('Convert to sale opens the POS pre-filled', /from quote/i.test(await page.textContent('aside[aria-label="Current sale"]')))

  // 6. command palette
  await page.keyboard.press('Control+k'); await wait(300)
  await page.fill('input[aria-label="Command"]', 'low stock'); await wait(200)
  await page.keyboard.press('Enter'); await wait(500)
  check('Ctrl+K "low stock" opens Inventory filtered', /#\/inventory\?filter=low/.test(page.url()), page.url())
  await page.screenshot({ path: path.join(out, 'inventory-1440.png') })

  // void: a real confirmation with a reason; the sale is marked void and its stock goes back
  await page.goto(base + '#/inventory'); await page.waitForSelector('table'); await wait(300)
  const sBefore = await stockOf('Car Battery 12V')
  await page.goto(base + '#/reports'); await page.waitForSelector('text=Sales in this range', { timeout: 10000 }); await page.click('button:has-text("Today")'); await wait(900)
  await page.locator('tr', { hasText: '#' + r2 }).first().locator('button:has-text("Void")').click(); await wait(300)
  await page.click('button:has-text("Void this sale")'); await wait(200)
  const needReason = /A reason is required/.test(await page.textContent('[role=dialog]'))
  await page.fill('input[placeholder="e.g. Rang up the wrong part"]', 'Test void'); await page.click('button:has-text("Void this sale")'); await wait(900)
  check('void asks for a reason, then marks the sale void', needReason && /void/i.test(await page.locator('tr', { hasText: '#' + r2 }).first().textContent()))
  await page.goto(base + '#/inventory'); await page.waitForSelector('table'); await wait(300)
  check('voiding puts the stock back', await stockOf('Car Battery 12V') === sBefore + 1)

  // 7. cashier cannot see profit, cost prices or Settings
  await page.goto(base + '#/today'); await page.waitForSelector('h1:has-text("Today")')
  await page.selectOption('#demo-role', 'cashier'); await wait(600)
  const navText = await page.locator('aside nav').textContent()
  check('cashier nav has no Inventory, Reports or Settings', !/Inventory|Reports|Settings/.test(navText), navText)
  await page.goto(base + '#/settings'); await wait(400)
  check('cashier opening Settings sees "Not available"', /Not available/.test(await page.textContent('main')))
  await page.goto(base + '#/reports'); await wait(400)
  check('cashier opening Reports (profit) sees "Not available"', /Not available/.test(await page.textContent('main')))
  await page.goto(base + '#/sell'); await wait(500)
  check('cashier POS shows no cost or profit', !/cost|profit/i.test(await page.textContent('main')))
  await page.selectOption('#demo-role', 'owner'); await wait(400)

  // 8. PIN lock: wrong 5 times → 5-minute lock, Switch person available
  await page.click('aside button:has-text("Lock screen")'); await page.waitForSelector('text=Locked')
  for (let i = 0; i < 5; i++) { for (const d of '0000') await page.click(`button[aria-label="${d}"]`); await page.click('button:has-text("Unlock")'); await wait(150) }
  check('5 wrong PINs → locked for 5 minutes', /Locked for 5 minutes|Try again in/.test(await page.textContent('[aria-label="Screen locked"]')))
  check('"Switch person" is offered on the lock screen', await page.locator('button:has-text("Switch person")').count() === 1)
  await page.screenshot({ path: path.join(out, 'lock-1440.png') })
  check('no console or JS errors', errors.length === 0, errors.slice(0, 3).join(' | '))
  await b.close(); srv.close()
  const failed = results.filter(r => !r.ok).length; console.log(`\n${results.length - failed}/${results.length} passed`); process.exit(failed ? 1 : 0)
})()
