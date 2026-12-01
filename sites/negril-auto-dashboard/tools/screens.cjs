// usage: node tools/screens.cjs [out_dir]   screenshots of every screen at 1440 and 390 px (demo mode, after a build)
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path')
const root = path.resolve(__dirname, '..', 'dist'), out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'qa', 'screens')); fs.mkdirSync(out, { recursive: true })
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' }
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p)
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end() } s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s) }).listen(0)
const SCREENS = ['today', 'sell', 'quotes', 'inventory', 'customers', 'reports', 'settings', 'profile']
;(async () => {
  const b = await chromium.launch(), base = `http://127.0.0.1:${srv.address().port}/?demo`
  for (const [tag, opts] of [['1440', { viewport: { width: 1440, height: 900 } }], ['390', { ...devices['iPhone 13'], deviceScaleFactor: 1 }]]) {
    const ctx = await b.newContext(opts), p = await ctx.newPage()
    await p.goto(base + '#/today'); await p.waitForSelector('text=Sign in.'); await p.screenshot({ path: `${out}/${tag}-signin.png` })
    await p.click('button:has-text("Sign in")'); await p.waitForSelector('h1:has-text("Today")'); await p.waitForTimeout(1500)
    for (const s of SCREENS) {
      await p.evaluate(h => { location.hash = h }, '#/' + s); await p.waitForTimeout(s === 'reports' || s === 'today' ? 1600 : 900)
      if (s === 'customers') { const first = p.locator('section[aria-label="Customer list"] li button').first(); if (await first.count()) { await first.click(); await p.waitForTimeout(700) } }
      if (tag === '1440') { const h = await p.evaluate(() => document.documentElement.scrollHeight); await p.setViewportSize({ width: 1440, height: Math.max(900, h) }); await p.waitForTimeout(250) }
      await p.screenshot({ path: `${out}/${tag}-${s}.png` })
      if (tag === '1440') await p.setViewportSize({ width: 1440, height: 900 })
    }
    await ctx.close()
  }
  await b.close(); srv.close(); console.log('screens saved to', out)
})()
