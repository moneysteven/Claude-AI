// usage: node tools/record_quote_live.cjs <out.mp4>
// Side-by-side recording: the real website (left) sends a quote; the dashboard (right, DEMO mode with sample data) shows it arrive live.
// The website's write is intercepted and handed to the demo dashboard, so nothing is saved to the live database.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process')
const out = path.resolve(process.argv[2] || 'qa/quote-arrives-live.mp4'), tmp = path.join(path.dirname(out), 'rec-tmp'); fs.mkdirSync(tmp, { recursive: true })
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm' }
const serve = root => http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p)
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end() } s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s) }).listen(0)
const site = serve(path.resolve(__dirname, '../../negril-auto')), dash = serve(path.resolve(__dirname, '../dist'))
const wait = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY || process.env.https_proxy, bypass: '127.0.0.1,localhost' } })
  const dctx = await b.newContext({ viewport: { width: 800, height: 900 }, recordVideo: { dir: tmp, size: { width: 800, height: 900 } } })
  const sctx = await b.newContext({ viewport: { width: 640, height: 900 }, recordVideo: { dir: tmp, size: { width: 640, height: 900 } } })
  const d = await dctx.newPage(), w = await sctx.newPage()
  await d.goto(`http://127.0.0.1:${dash.address().port}/?demo&autologin#/today`)
  await w.route(/google\.com/, r => r.abort())
  await w.route('**/rest/v1/rpc/log_site_event', r => r.fulfill({ status: 204, body: '' }))
  await w.route('**/rest/v1/rpc/submit_quote', async r => {
    const a = JSON.parse(r.request().postData() || '{}')
    await d.evaluate(x => window.__demo.injectQuote(x), { name: a.p_name, phone: a.p_phone, make_model: a.p_make_model, year: a.p_year, part: a.p_part_requested, pref: a.p_preferred_contact })
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  await w.goto(`http://127.0.0.1:${site.address().port}/?nointro`, { waitUntil: 'load' })
  await d.waitForSelector('h1:has-text("Today")'); await wait(2500)
  await w.click('.hero .btn--solid'); await wait(900)
  const type = async (sel, text) => { await w.click(sel); await w.keyboard.type(text, { delay: 70 }) }
  await type('input[name=fullname]', 'Marlon Brown'); await type('#quote-form input[name=phone]', '876-555-0147')
  await type('input[name=vehicle]', 'Toyota Hiace'); await type('input[name=year]', '2015'); await type('#quote-part', 'Alternator')
  await w.check('input[name=pref][value=whatsapp]'); await wait(700)
  await w.click('#quote-send'); await wait(4200)
  await d.evaluate(() => { location.hash = '#/quotes' }); await wait(3800)
  const dv = d.video(), wv = w.video(); await dctx.close(); await sctx.close(); await b.close(); site.close(); dash.close()
  const dp = await dv.path(), wp = await wv.path()
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wp, '-i', dp, '-filter_complex', '[0:v]fps=30,scale=640:900,setsar=1[a];[1:v]fps=30,scale=800:900,setsar=1[b];[a][b]hstack=2,format=yuv420p[v]',
    '-map', '[v]', '-c:v', 'libx264', '-crf', '23', '-preset', 'medium', '-movflags', '+faststart', out])
  console.log('saved', out)
})()
