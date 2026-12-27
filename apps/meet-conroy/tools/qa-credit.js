// tools/qa-credit.js · the owner's answers of 27 December 2026 on documents and words (docs/CHANGES-2026-12-27.md "Shop page,
// document credit and Smart wording"): "things live invoice etc, that will be created from the app let's put the attention
// to the app and say created by meetconroy.si. Change the AI to smart." (The shop page half of the same answer, no app line
// on the seller's Storefront, is checked in tools/qa-footer.js F8.)
// Run through tools/qa.js (node tools/qa.js --r2=credit; the full run includes it), which passes its helpers in, or on its
// own: node tools/qa-credit.js (it runs node tools/qa.js --r2=credit and exits with its code). CommonJS.
//
//   C1  every document the app makes for the person, made in English: the invoice, a quote and a receipt (PDF; the receipt
//       picture's model), the health check PDF, the CRM's three reports (Profit and loss, Cash in and out, What's owed, from
//       the buttons on the Accounting tab), the chat copy (TXT and PDF, from Conroy's "This chat" buttons), a Smart Note
//       (Markdown, TXT, PDF), the QR sign PDF (a sample sign and a business's own) and makePDF's default footer: each says
//       "Created by MeetConroy.si" once a page, "Made with Meet Conroy" nowhere, and in every PDF the name is a link
//       (a /URI (https://meetconroy.si) annotation, one a page); the invoice with a website keeps "<website> · Created by
//       MeetConroy.si" and the CRM keeps its sentence ("Created by MeetConroy.si from the records in your CRM. …"); never
//       "Powered by" on any of them; the invoice preview on screen ends with the credit too; the receipt as text (WhatsApp,
//       email) ends with the credit, and without it only when its file goes along (the share sheet)
//   C2  the same in Spanish (the dictionary's "Created by {site}" with the name untranslated): the invoice, the health check
//       and makePDF's default; the link still on the name; the QR sign in Spanish like its other words ("Creado por
//       MeetConroy.si", "Apunta la cámara de tu teléfono al código.", "Muestra · datos de demostración"); the receipt text
//   C3  what a seller sells or publishes and data files carry no credit: the e-book PDF (js/views/purchases.js bookPDF), the
//       vCard, the CSV maker, the data download's person record, the Storefront's sign for a product (a QR sign with
//       credit: false, as js/views/store.js asks for it); and in the source the caption file (Auto Post), the 3D model's
//       README (Create), the business card and the e-books never call js/credit.js or write "Made with Meet Conroy" /
//       "Created by"
//   C4  "Smart", never "AI": no standalone "AI" in content/strings.en.json, content/app.json, index.html (outside scripts
//       and comments), manifest.webmanifest or _preview/index.html (the same); the tagline is "Your Smart business best
//       friend" in app.json, index.html, the manifest and the built preview; Conroy's own instructions say "the Smart
//       business best friend"; "Conroy (AI)" and "Summary by Conroy (AI)" are gone from the strings and all 19 dictionaries
//   C5  strings: "Created by {site}" and the CRM sentence in content/strings.en.json and in all 19 dictionaries ({site} once,
//       the name never written into a translation, no emoji, no word for AI); no "Made with Meet Conroy" key or value
//       anywhere; sw.js is past mc-v20 and caches js/credit.js
//   C6  long lines never lose the credit (the review of 27 December 2026): an invoice with Whop, "Sample data" and a long
//       website in English, Swahili, Russian and Filipino (makePDF's footer takes a second line: the credit whole, the name
//       once a page, one link a page, the whole website there); the CRM's sentence on sample reports in German, French,
//       Swahili and English (the whole sentence, to "…before you file."); the receipt picture with Whop and a long website
//       in English, Swahili and Arabic (its footer line ends with the whole credit and fits, and the picture's own pixels
//       are that line: drawn alone, the footer band matches); the QR sign in Arabic (the name and its link once, no English
//       words); the invoice preview on screen at 360 in English, Yoruba and Arabic (the credit on one line, no "·" at the
//       start of a line, the parts in order)
const fs = require('fs'), path = require('path');

if (require.main === module) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'qa.js'), '--r2=credit', ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status == null ? 1 : r.status);
}

const ROOT = path.resolve(__dirname, '..');
const SITE = 'MeetConroy.si', URL_ = 'https://meetconroy.si', CREDIT = `Created by ${SITE}`;
const OLD = /Made with Meet Conroy|made with Meet Conroy/;
const LANGS = ['jam', 'es', 'fr', 'ht', 'pt', 'nl', 'de', 'it', 'tr', 'zh', 'hi', 'ar', 'ja', 'ko', 'ru', 'fil', 'sw', 'yo', 'vi'];
const AI_WORDS = /\bAI\b|\bA\.I\.|\bKI\b|\bIA\b|\bИИ\b|人工智能|人工知能|인공지능|\bYZ\b|akili bandia|trí tuệ nhân tạo|कृत्रिम बुद्धि|الذكاء الاصطناعي/;
const EMOJI = /\p{Extended_Pictographic}/u;
const TAGLINE = 'Your Smart business best friend';
const CRM_LINE = 'Created by {site} from the records in your CRM. Check it with your accountant before you file.';

/**
 * The text of every page of a PDF, in stream order: a stream starts only at "stream" that is not the end of "endstream"
 * (qa.js's pdfText() reads the same way since the review of 27 December 2026; it used to skip every second stream).
 */
function pdfPages(buf) {
  const zlib = require('zlib'), src = buf.toString('latin1'), out = [], re = /(?<!end)stream\r?\n/g;
  const unesc = s => s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, c) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }[c] ?? String.fromCharCode(parseInt(c, 8))));
  for (let m; (m = re.exec(src));) {
    const start = m.index + m[0].length, end = src.indexOf('endstream', start); if (end < 0) break;
    const raw = Buffer.from(src.slice(start, end).replace(/\r?\n$/, ''), 'latin1');
    let s = ''; try { s = zlib.inflateSync(raw).toString('latin1'); } catch (e) { s = raw.toString('latin1'); }
    const parts = [];
    for (const x of s.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj|\[((?:\\.|[^\]\\])*)\]\s*TJ/g)) parts.push(x[1] != null ? unesc(x[1]) : [...x[2].matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map(y => unesc(y[1])).join(''));
    if (parts.length) out.push(parts.join(' ').replace(/\s+/g, ' '));
    re.lastIndex = end + 9;
  }
  return out.join(' ');
}
/** the link annotations in a PDF (raw bytes; jsPDF writes them uncompressed) */
const links = buf => [...buf.toString('latin1').matchAll(/\/URI \(([^)]*)\)/g)].map(m => m[1]);
const pagesOf = text => Math.max(1, (text.match(/Page \d+ of \d+|Página \d+ de \d+/g) || []).length);
/** the pages of a PDF, from its page objects (any language) */
const pageCount = buf => Math.max(1, (buf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length);
const count = (s, sub) => s.split(sub).length - 1;
/** the readable part of an HTML page: no scripts, no styles, no comments (attributes stay: meta description, aria-labels) */
const readable = html => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');

module.exports = async function creditQA({ browser, base, url, check, problem, newContext, watch, viewReady, grab }) {
  const pdfText = pdfPages;
  const { pathToFileURL } = require('url');
  const dicts = {};
  for (const c of LANGS) dicts[c] = (await import(pathToFileURL(path.join(ROOT, 'js', 'i18n', `${c}.js`)).href)).default;
  const b64 = buf => Buffer.from(buf, 'base64');
  /** a context in this language on the sample salon */
  const open = async (w, lang = '') => {
    const ctx = await newContext(browser, w);
    if (lang) await ctx.addInitScript(l => { try { localStorage.setItem('mc-lang', JSON.stringify(l)); } catch (e) {} }, lang);
    const page = await ctx.newPage();
    return { ctx, page, drain: watch(page, base) };
  };
  /**
   * One PDF's faults: the credit `want` once a page, no old line, no Powered by, a link to the site once a page.
   * extra: words that must be there too (the invoice's website line, the CRM's sentence).
   */
  const pdfFaults = (buf, want, extra = []) => {
    const text = pdfText(buf), f = [], pages = pagesOf(text), n = count(text, want), ls = links(buf), mine = ls.filter(u => u === URL_);
    if (n !== pages) f.push(`"${want}" ${n} time(s) on ${pages} page(s)`);
    if (OLD.test(text)) f.push('"Made with Meet Conroy" is still in it');
    if (/Powered by|StevenScaleSolutions/i.test(text)) f.push('"Powered by" is in it');
    if (mine.length !== pages) f.push(`${mine.length} link(s) to ${URL_} on ${pages} page(s) (links: ${ls.join(', ') || 'none'})`);
    for (const x of extra) if (!text.includes(x)) f.push(`"${x}" is missing`);
    return { f, text, pages, links: mine.length };
  };
  const textFaults = (s, want = CREDIT) => {
    const f = [];
    if (count(s, want) !== 1) f.push(`"${want}" ${count(s, want)} time(s)`);
    if (OLD.test(s)) f.push('"Made with Meet Conroy" is still in it');
    if (/Powered by|StevenScaleSolutions/i.test(s)) f.push('"Powered by" is in it');
    return f;
  };
  /** make the documents that come from module functions, in the page (the sample salon) */
  const makeDocs = page => page.evaluate(async () => {
    const enc = async blob => { if (!blob) return ''; const a = new Uint8Array(await (blob instanceof Blob ? blob : new Blob([blob])).arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
    const [inv, d, h, n, art, { DEMO }] = await Promise.all([import('/js/views/invoice.js'), import('/js/downloads.js'), import('/js/views/health.js'), import('/js/views/notes.js'), import('/js/qr-art.js'), import('/js/data.js')]);
    const biz = (await import('/js/business.js')).active();
    const st = inv.invoiceState('INV-0042'), quote = inv.invoiceState('', biz, { type: 'quote' }), rec = inv.invoiceState('', biz, { type: 'receipt' });
    const note = DEMO.notes[0];
    const qr = o => art.renderQR({ text: 'https://tashas-salon.example/book', format: 'pdf', label: 'Book now', pdf: { name: biz.name, headline: 'Book now', business: biz, ...o } });
    return {
      web: biz.website || biz.web || '', invFooter: inv.docModel(st).footer, recFooter: inv.docModel(rec).footer,
      recText: inv.receiptText(rec, biz), recTextFile: inv.receiptText(rec, biz, { credit: false }),
      qrStore: await enc(await qr({ sample: true, credit: false })),
      inv: await enc(await inv.invoicePDF(st)), quote: await enc(await inv.invoicePDF(quote)), receipt: await enc(await inv.invoicePDF(rec)),
      plain: await enc(await d.makePDF({ title: 'A plain document', blocks: [{ p: 'Hello' }] })),
      health: await enc(await h.healthPDF({ ...DEMO.health, answers: null, sample: true }, biz)),
      noteMd: n.noteMarkdown(note), noteTxt: n.noteText(note), notePdf: await enc(await n.notePDF(note)),
      qrSample: await enc(await qr({ sample: true })), qrOwn: await enc(await qr({ sample: false })),
    };
  });

  /* ---------- C1 · every document, in English */
  {
    const where = 'credit · documents';
    console.log(`\n# ${where} (invoice, quote, receipt, health check, CRM reports, chat copy, Smart Note, QR sign, makePDF's default)`);
    const { ctx, page, drain } = await open(390);
    try {
      await page.goto(url('invoice'), { waitUntil: 'networkidle' }); await viewReady(page, 'invoice'); await page.waitForTimeout(600);
      const r = await makeDocs(page);
      const web = (r.invFooter.split(' · ').find(x => !/Whop|Created by/.test(x)) || '').trim();
      const rows = [
        ['invoice PDF', b64(r.inv), CREDIT, web ? [`${web} · ${CREDIT}`] : []],
        ['quote PDF', b64(r.quote), CREDIT, []],
        ['receipt PDF', b64(r.receipt), CREDIT, []],
        ['health check PDF', b64(r.health), CREDIT, []],
        ['Smart Note PDF', b64(r.notePdf), CREDIT, []],
        ['QR sign PDF (sample)', b64(r.qrSample), CREDIT, ['Sample · demo data']],
        ['QR sign PDF (a business\'s own)', b64(r.qrOwn), CREDIT, []],
        ["makePDF's default footer", b64(r.plain), CREDIT, []],
      ];
      for (const [label, buf, want, extra] of rows) {
        const x = pdfFaults(buf, want, extra);
        check(!x.f.length, `${where} · ${label}`, x.f.length ? x.f.join('; ') : `"${want}" once on each of ${x.pages} page(s), the name a link to ${URL_} (${x.links}), no "Made with Meet Conroy", no "Powered by"${extra.length ? `; "${extra.join('", "')}" there` : ''}`);
      }
      check(/ · Created by MeetConroy\.si$/.test(r.invFooter) && /Created by MeetConroy\.si$/.test(r.recFooter), `${where} · receipt picture`, `the invoice footer "${r.invFooter}" and the receipt's "${r.recFooter}" (the receipt picture draws this line) end with the credit`);
      for (const [label, s] of [['Smart Note Markdown', r.noteMd], ['Smart Note TXT', r.noteTxt]]) {
        const f = textFaults(s);
        check(!f.length, `${where} · ${label}`, f.length ? f.join('; ') : `"${CREDIT}" once, plain text, no "Made with Meet Conroy"`);
      }
      // the receipt as text: the credit is its last line; the share sheet sends the file with it, so there the words go without
      {
        const f = textFaults(r.recText), last = r.recText.trim().split('\n').pop();
        if (last !== CREDIT) f.push(`its last line is "${last}"`);
        if (/Created by|MeetConroy\.si/.test(r.recTextFile)) f.push('the share sheet\'s words (with the file) carry the credit too');
        check(!f.length, `${where} · receipt text`, f.length ? f.join('; ') : `the receipt text (WhatsApp, email) ends "${CREDIT}"; the words the share sheet sends with the receipt's file have none (the file carries it)`);
      }
      // the invoice preview on screen (the paper) ends with the same line
      const paper = await page.evaluate(() => (document.querySelector('.pp__foot') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim());
      check(paper.includes(CREDIT) && !OLD.test(paper), `${where} · invoice preview`, paper.includes(CREDIT) ? `the paper's footer reads "${paper}"` : `the paper's footer reads "${paper}"`);
      const caught = drain(); if (caught.length) problem(where, `console: ${[...new Set(caught)].slice(0, 3).join(' | ')}`);
    } catch (e) { problem(where, e.message.split('\n')[0]); drain(); } finally { await ctx.close(); }

    // the CRM's reports, from the buttons on the Accounting tab (the credit inside the CRM's sentence)
    {
      const { ctx: c2, page: p2, drain: d2 } = await open(1440);
      try {
        await p2.goto(url('crm?tab=accounting'), { waitUntil: 'networkidle' }); await viewReady(p2, 'crm'); await p2.waitForTimeout(700);
        for (const [kind, label] of [['pl', 'Profit and loss'], ['cash', 'Cash in and out'], ['owed', "What's owed"]]) {
          const btn = p2.locator(`.v-crm [data-dl="${kind}"]`).first();
          await btn.scrollIntoViewIfNeeded().catch(() => {});
          const got = await grab(p2, () => btn.click(), `${where} · CRM`, `CRM · ${label} PDF`, 'pdf');
          if (!got) continue;
          const x = pdfFaults(got.buf, CREDIT, ['Created by MeetConroy.si from the records in your CRM. Check it with your accountant before you file.']);
          check(!x.f.length, `${where} · CRM ${label}`, x.f.length ? x.f.join('; ') : `"Created by MeetConroy.si from the records in your CRM. Check it with your accountant before you file." on each of ${x.pages} page(s), the name a link, no "Made with Meet Conroy"`);
        }
        const caught = d2(); if (caught.length) problem(`${where} · CRM`, `console: ${[...new Set(caught)].slice(0, 3).join(' | ')}`);
      } catch (e) { problem(`${where} · CRM`, e.message.split('\n')[0]); d2(); } finally { await c2.close(); }
    }

    // the chat copy, from Conroy's "This chat" buttons (TXT and PDF)
    {
      const { ctx: c3, page: p3, drain: d3 } = await open(1440);
      try {
        await p3.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(p3, 'conroy'); await p3.waitForTimeout(800);
        for (const fmt of ['txt', 'pdf']) {
          await p3.locator(`.cx-side [data-act="dl-chat"][data-fmt="${fmt}"]`).first().click();
          await p3.waitForSelector('.sheet-layer.is-open .sheet', { timeout: 8000 }); await p3.waitForTimeout(450);
          const got = await grab(p3, () => p3.locator('.sheet-layer.is-open').last().locator('.sheet__foot .dl').click(), `${where} · chat`, `Chat copy · ${fmt.toUpperCase()}`, fmt);
          await p3.keyboard.press('Escape').catch(() => {}); await p3.waitForTimeout(500);
          if (!got) continue;
          if (fmt === 'txt') { const f = textFaults(got.buf.toString('utf8')); check(!f.length, `${where} · chat copy TXT`, f.length ? f.join('; ') : `"${CREDIT}" once at the end, no "Made with Meet Conroy"`); }
          else { const x = pdfFaults(got.buf, CREDIT); check(!x.f.length, `${where} · chat copy PDF`, x.f.length ? x.f.join('; ') : `"${CREDIT}" once on each of ${x.pages} page(s), the name a link, no "Made with Meet Conroy"`); }
        }
        const caught = d3(); if (caught.length) problem(`${where} · chat`, `console: ${[...new Set(caught)].slice(0, 3).join(' | ')}`);
      } catch (e) { problem(`${where} · chat`, e.message.split('\n')[0]); d3(); } finally { await c3.close(); }
    }
  }

  /* ---------- C2 · Spanish */
  {
    const where = 'credit · Spanish';
    const want = dicts.es['Created by {site}'] ? dicts.es['Created by {site}'].replace('{site}', SITE) : '';
    console.log(`\n# ${where} ("${want}")`);
    const { ctx, page, drain } = await open(390, 'es');
    try {
      await page.goto(url('invoice'), { waitUntil: 'networkidle' }); await viewReady(page, 'invoice'); await page.waitForTimeout(900);
      await page.waitForFunction(() => document.documentElement.lang === 'es', null, { timeout: 8000 }).catch(() => {});
      const r = await makeDocs(page);
      check(!!want && want !== CREDIT, where, want ? `the dictionary says "${want}"` : 'no Spanish "Created by {site}"');
      for (const [label, buf] of [['invoice PDF', b64(r.inv)], ['health check PDF', b64(r.health)], ["makePDF's default footer", b64(r.plain)]]) {
        const x = pdfFaults(buf, want);
        if (x.text.includes(CREDIT)) x.f.push(`the English "${CREDIT}" is in it`);
        check(!x.f.length, `${where} · ${label}`, x.f.length ? x.f.join('; ') : `"${want}" once on each of ${x.pages} page(s), "${SITE}" untranslated and a link to ${URL_}`);
      }
      const aim = dicts.es['Point your phone camera at the code.'], demo = dicts.es['Sample · demo data'];
      for (const [label, buf, extra] of [['QR sign PDF', b64(r.qrOwn), [aim]], ['QR sign PDF (sample)', b64(r.qrSample), [aim, demo]]]) {
        const qr = pdfFaults(buf, want, extra);
        if (qr.text.includes(CREDIT) || qr.text.includes('Point your phone camera')) qr.f.push('English words are still on the Spanish sign');
        check(!qr.f.length, `${where} · ${label}`, qr.f.length ? qr.f.join('; ') : `the QR sign says "${want}" (the name a link), "${aim}"${extra.length > 1 ? ` and "${demo}"` : ''}, in Spanish like the app`);
      }
      const rt = r.recText.trim().split('\n').pop();
      check(rt === want, `${where} · receipt text`, `the receipt text's last line is "${rt}"`);
      const caught = drain(); if (caught.length) problem(where, `console: ${[...new Set(caught)].slice(0, 3).join(' | ')}`);
    } catch (e) { problem(where, e.message.split('\n')[0]); drain(); } finally { await ctx.close(); }
  }

  /* ---------- C3 · products and data files: no credit */
  {
    const where = 'credit · products and data';
    console.log(`\n# ${where} (e-book, vCard, CSV, the data download; the caption file, the 3D README, the business card in the source)`);
    const { ctx, page, drain } = await open(390);
    try {
      await page.goto(url('purchases'), { waitUntil: 'networkidle' }); await viewReady(page, 'purchases'); await page.waitForTimeout(500);
      const r = await page.evaluate(async () => {
        const enc = async blob => { const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
        const [pu, card, d, md] = await Promise.all([import('/js/views/purchases.js'), import('/js/views/card.js'), import('/js/downloads.js'), import('/js/views/my-data.js')]);
        const key = Object.keys(pu.BOOKS)[0];
        const art = await import('/js/qr-art.js'), biz = (await import('/js/business.js')).active();
        return {
          storeSign: await enc(await art.renderQR({ text: 'https://whop.com/checkout/sample', format: 'pdf', label: art.cta('link'), pdf: { name: biz.name, headline: art.cta('link'), opens: ['Silk press guide · US$12', 'whop.com/checkout/sample'], sample: true, business: biz, credit: false } })),
          book: await enc(await pu.bookPDF(pu.BOOKS[key], { title: 'Sample e-book', by: "Tasha's Beauty Salon", footer: 'Sample e-book · sold by Tasha\'s Beauty Salon' })),
          vcf: card.cardVCF(), csv: d.csv([{ name: 'Ann', phone: '876' }]), person: JSON.stringify(md.person()),
        };
      });
      const book = Buffer.from(r.book, 'base64'), bt = pdfText(book);
      const bad = [];
      {
        const sign = Buffer.from(r.storeSign, 'base64'), st = pdfText(sign);
        if (/Created by|MeetConroy\.si/.test(st) || links(sign).includes(URL_)) bad.push('the Storefront\'s product sign (credit: false) carries the credit');
        if (!st.includes('Sample · demo data')) bad.push('the Storefront\'s sample product sign lost "Sample · demo data"');
      }
      if (/Created by|MeetConroy\.si/.test(bt) || links(book).includes(URL_)) bad.push('the e-book carries the credit');
      if (OLD.test(bt)) bad.push('the e-book says "Made with Meet Conroy"');
      for (const [label, s] of [['vCard', r.vcf], ['CSV', r.csv], ['the data download\'s person record', r.person]]) if (/Created by|MeetConroy\.si|Made with Meet Conroy/.test(s)) bad.push(`${label} carries a credit`);
      check(!bad.length, where, bad.length ? bad.join('; ') : 'the e-book PDF (no credit, no link to the site), the Storefront\'s product sign (credit: false), the vCard, the CSV and the data download\'s person record carry no credit');
      const caught = drain(); if (caught.length) problem(where, `console: ${[...new Set(caught)].slice(0, 3).join(' | ')}`);
    } catch (e) { problem(where, e.message.split('\n')[0]); drain(); } finally { await ctx.close(); }
    // the source: what a seller sells or publishes never calls the credit
    const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const product = ['js/views/autopost.js', 'js/views/create.js', 'js/views/card.js', 'js/views/purchases.js', 'js/views/my-data.js'];
    const calls = product.filter(f => /credit\.js|creditText|pdfCredit|Created by|Made with Meet Conroy|made with Meet Conroy/.test(src(f)));
    check(!calls.length, `${where} · source`, calls.length ? `a product or data file writes a credit: ${calls.join(', ')}`
      : `${product.join(', ')}: no credit (the caption file, the 3D model's README, the business card, the e-books and the data download)`);
    // the store's e-book (its own footer) is the seller's: no credit there either
    const store = src('js/views/store.js');
    check(!/creditText|pdfCredit|credit\.js/.test(store) && !/Made with Meet Conroy<\/|st-co__made/.test(store) && /format: 'pdf'[^\n]*credit: false/.test(store), `${where} · the shop`, 'js/views/store.js: no credit on the shop\'s e-books or checkout preview, no "Made with Meet Conroy" line in its markup, and its product sign asks for credit: false');
  }

  /* ---------- C4 · "Smart", never "AI" */
  {
    const where = 'credit · Smart wording';
    console.log(`\n# ${where}`);
    const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const strings = JSON.parse(read('content/strings.en.json'));
    const hits = [];
    strings.filter(s => /\bAI\b/.test(s)).forEach(s => hits.push(`content/strings.en.json: "${s.slice(0, 60)}"`));
    const walk = (v, at) => { if (typeof v === 'string') { if (/\bAI\b/.test(v)) hits.push(`content/app.json ${at}: "${v.slice(0, 60)}"`); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`); };
    walk(JSON.parse(read('content/app.json')), '');
    const man = JSON.parse(read('manifest.webmanifest'));
    walk(man, 'manifest');
    for (const f of ['index.html', '_preview/index.html']) {
      if (!fs.existsSync(path.join(ROOT, f))) { hits.push(`${f} is missing`); continue; }
      const m = readable(read(f)).match(/.{0,40}\bAI\b.{0,40}/);
      if (m) hits.push(`${f}: "${m[0].trim()}"`);
    }
    check(!hits.length, where, hits.length ? `a standalone "AI": ${hits.slice(0, 5).join(' | ')}` : 'no standalone "AI" in content/strings.en.json, content/app.json, index.html, manifest.webmanifest or _preview/index.html (scripts and comments aside)');
    const desc = f => (readable(read(f)).match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
    const tag = [JSON.parse(read('content/app.json')).tagline === TAGLINE, man.description.startsWith(`${TAGLINE}.`), desc('index.html').includes('your Smart business best friend'), desc('_preview/index.html').includes('your Smart business best friend')];
    check(tag.every(Boolean), `${where} · tagline`, tag.every(Boolean) ? `"${TAGLINE}" in content/app.json and the manifest; index.html and the built preview: "${desc('_preview/index.html')}"`
      : `the tagline is not everywhere: app.json ${tag[0]}, manifest ${tag[1]}, index.html ${tag[2]}, _preview ${tag[3]}`);
    const conroy = read('js/views/conroy.js');
    check(conroy.includes('the Smart business best friend inside the Meet Conroy app') && !/the AI business best friend/.test(conroy) && !/an AI business partner/.test(read('js/brain.js')),
      `${where} · Conroy's instructions`, 'Conroy\'s instructions say "the Smart business best friend" and its memory prompt "a Smart business partner" (it may say them back)');
    const gone = ['Conroy (AI)', 'Summary by Conroy (AI)'];
    const left = [...gone.filter(k => strings.includes(k)).map(k => `strings.en.json "${k}"`), ...LANGS.flatMap(c => gone.filter(k => k in dicts[c]).map(k => `${c} "${k}"`))];
    const aiValues = LANGS.flatMap(c => ['Smart summary by Conroy', 'Conroy (Smart model)', 'Created by {site}', CRM_LINE].filter(k => AI_WORDS.test(dicts[c][k] || '')).map(k => `${c} "${k}"`));
    check(!left.length && !aiValues.length, `${where} · dictionaries`, !left.length && !aiValues.length ? '"Conroy (AI)" and "Summary by Conroy (AI)" are gone from the strings and all 19 dictionaries; the new Smart strings hold no word for AI in any language'
      : `${left.concat(aiValues).slice(0, 6).join(', ')}`);
  }

  /* ---------- C5 · strings, dictionaries, the offline cache */
  {
    const where = 'credit · strings';
    console.log(`\n# ${where}`);
    const strings = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'strings.en.json'), 'utf8'));
    const keys = ['Created by {site}', CRM_LINE];
    const f = [];
    for (const k of keys) if (!strings.includes(k)) f.push(`"${k}" is not in content/strings.en.json`);
    if (strings.some(s => OLD.test(s))) f.push(`content/strings.en.json still has ${strings.filter(s => OLD.test(s)).map(s => `"${s}"`).join(', ')}`);
    for (const c of LANGS) {
      for (const k of keys) {
        const v = dicts[c][k] || '';
        if (!v.trim()) { f.push(`${c} has no "${k.slice(0, 30)}"`); continue; }
        if (v.split('{site}').length !== 2) f.push(`${c} "${k.slice(0, 20)}": {site} is not there once`);
        if (v.includes(SITE) || v.includes('meetconroy')) f.push(`${c} writes the name into the translation`);
        if (EMOJI.test(v) || AI_WORDS.test(v)) f.push(`${c} "${k.slice(0, 20)}": an emoji or a word for AI`);
      }
      const old = Object.entries(dicts[c]).filter(([k, v]) => OLD.test(k) || OLD.test(v)).map(([k]) => k);
      if (old.length) f.push(`${c} still has ${old.map(k => `"${k.slice(0, 40)}"`).join(', ')}`);
    }
    check(!f.length, where, f.length ? f.slice(0, 6).join('; ') : `"Created by {site}" and the CRM sentence in content/strings.en.json and all 19 dictionaries ({site} once, the name never translated: ${['es', 'de', 'zh', 'ar', 'hi'].map(c => `${c} "${dicts[c]['Created by {site}']}"`).join(', ')}); no "Made with Meet Conroy" anywhere`);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const v = (sw.match(/const VERSION = 'mc-v(\d+)'/) || [])[1];
    check(Number(v) > 20 && /'js\/credit\.js'/.test(sw), `${where} · sw.js`, `sw.js VERSION mc-v${v} (past mc-v20) and it caches js/credit.js`);
  }

  /* ---------- C6 · long lines never lose the credit */
  {
    const where = 'credit · long lines';
    console.log(`\n# ${where} (Whop + a long website + "Sample data"; the CRM sentence in longer languages; the receipt picture; the QR sign in Arabic; the invoice preview at 360)`);
    const LONG = 'www.tashasbeautysalon-kingston-jamaica.com';
    const VECTOR = new Set(['en', 'sw', 'fil', 'de', 'fr']);       // languages whose words the PDF prints as text (the others as pictures)
    const wantIn = c => (c === 'en' ? CREDIT : (dicts[c]['Created by {site}'] || '').replace('{site}', SITE));
    const crmIn = c => (c === 'en' ? CRM_LINE : dicts[c][CRM_LINE] || '').replace('{site}', SITE);
    for (const lang of ['en', 'sw', 'ru', 'fil', 'de', 'fr', 'ar']) {
      const { ctx, page, drain } = await open(390, lang === 'en' ? '' : lang);
      try {
        await page.goto(url('invoice'), { waitUntil: 'networkidle' }); await viewReady(page, 'invoice'); await page.waitForTimeout(700);
        if (lang !== 'en') await page.waitForFunction(l => document.documentElement.lang === l, lang, { timeout: 8000 }).catch(() => {});
        const r = await page.evaluate(async ({ LONG, crmKey }) => {
          const enc = async blob => { const a = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
          const [inv, d, i18n, credit, art] = await Promise.all([import('/js/views/invoice.js'), import('/js/downloads.js'), import('/js/i18n.js'), import('/js/credit.js'), import('/js/qr-art.js')]);
          const biz = (await import('/js/business.js')).active();
          const longBiz = { ...biz, contact: { ...(biz.contact || {}), website: `https://${LONG}` } };
          const st = { ...inv.invoiceState('INV-0042'), payOnline: true };
          const out = { inv: await enc(await inv.invoicePDF(st, { business: longBiz })) };
          out.crm = await enc(await d.makePDF({ title: 'Profit and loss', blocks: [{ p: 'Hello' }], footer: i18n.t(crmKey, { site: credit.CREDIT_SITE }) }));
          // the receipt picture: its footer line (as receiptPNG works it out) and its own pixels
          const W = 1080, H = 1350, P = 72, m = inv.docModel(st, longBiz);
          const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
          g.font = 'normal 22px Helvetica, Arial, "Noto Sans", sans-serif';
          const line = inv.receiptFooter(m, s => g.measureText(s).width, W - P * 2);
          out.line = line; out.lineW = g.measureText(line).width; out.max = W - P * 2; out.credit = m.credit;
          g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H); g.fillStyle = '#6B6872'; g.textAlign = 'left'; g.fillText(line, P, H - 56);
          const band = (ctx2) => ctx2.getImageData(0, H - 82, W, 40).data;
          const a = band(g);
          const bmp = await createImageBitmap(await inv.receiptPNG(st, longBiz));
          const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d'); g2.drawImage(bmp, 0, 0);
          const b = band(g2);
          let diff = 0, right = -1;
          for (let i = 0; i < a.length; i += 4) {
            if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) diff++;
            if (b[i] + b[i + 1] + b[i + 2] < 600) right = Math.max(right, (i / 4) % W);
          }
          out.diff = diff; out.right = right;
          if (i18n.isRTL && i18n.isRTL()) out.qr = await enc(await art.renderQR({ text: 'https://tashas-salon.example/book', format: 'pdf', label: art.cta('link'), pdf: { name: biz.name, headline: art.cta('link'), business: biz, sample: false } }));
          return out;
        }, { LONG, crmKey: CRM_LINE });
        // the invoice: Whop + the long website + "Sample data" (makePDF's footer takes a second line when it must)
        {
          const buf = b64(r.inv), text = pdfText(buf), pages = pageCount(buf), mine = links(buf).filter(u => u === URL_).length, f = [];
          const want = VECTOR.has(lang) ? wantIn(lang) : SITE;
          if (count(text, want) !== pages) f.push(`"${want}" ${count(text, want)} time(s) on ${pages} page(s)`);
          if (mine !== pages) f.push(`${mine} link(s) to ${URL_} on ${pages} page(s)`);
          if (VECTOR.has(lang) && !text.includes(LONG)) f.push(`the website "${LONG}" is cut`);
          check(!f.length, `${where} · ${lang} invoice, long footer`, f.length ? f.join('; ') : `${VECTOR.has(lang) ? `"${want}" whole` : `the name "${SITE}"`} once on each of ${pages} page(s), one link a page${VECTOR.has(lang) ? `, the whole website "${LONG}" too` : ''}`);
        }
        // the CRM's sentence on a sample report: whole, to its last word
        if (['en', 'sw', 'de', 'fr'].includes(lang)) {
          const buf = b64(r.crm), text = pdfText(buf), pages = pageCount(buf), mine = links(buf).filter(u => u === URL_).length, want = crmIn(lang), f = [];
          if (count(text, want) !== pages) f.push(`the whole sentence ${count(text, want)} time(s) on ${pages} page(s) (read: "${(text.match(new RegExp(`${want.slice(0, 12)}.{0,140}`)) || [''])[0]}")`);
          if (mine !== pages) f.push(`${mine} link(s) on ${pages} page(s)`);
          check(!f.length, `${where} · ${lang} CRM sentence (sample)`, f.length ? f.join('; ') : `"${want}" whole on each of ${pages} page(s), one link a page`);
        }
        // the receipt picture: the credit whole at the end of its footer, the line inside the picture, and drawn as worked out
        if (['en', 'sw', 'ar'].includes(lang)) {
          const f = [];
          if (!r.line.endsWith(r.credit) || r.credit !== wantIn(lang)) f.push(`the line "${r.line}" does not end with "${wantIn(lang)}"`);
          if (r.lineW > r.max + 0.5) f.push(`the line is ${Math.round(r.lineW)} px wide in ${r.max} px`);
          if (r.right > 1080 - 72 + 1) f.push(`ink at x ${r.right}, past the margin (1008)`);
          if (r.diff > 0) f.push(`${r.diff} pixel(s) of the picture's footer differ from the line drawn alone`);
          check(!f.length, `${where} · ${lang} receipt picture`, f.length ? f.join('; ') : `the receipt picture's footer is "${r.line}" (${Math.round(r.lineW)} of ${r.max} px; its pixels are that line)`);
        }
        // the QR sign in Arabic: the credit in Arabic, the name and its link once
        if (r.qr) {
          const buf = b64(r.qr), text = pdfText(buf), mine = links(buf).filter(u => u === URL_).length, f = [];
          if (count(text, SITE) !== 1) f.push(`the name ${count(text, SITE)} time(s)`);
          if (mine !== 1) f.push(`${mine} link(s)`);
          if (/Created by|Point your phone camera|Sample · demo data/.test(text)) f.push('English words on the Arabic sign');
          check(!f.length, `${where} · ar QR sign`, f.length ? f.join('; ') : `the Arabic sign's credit is in Arabic, the name "${SITE}" and its link once, no English words`);
        }
        const caught = drain(); if (caught.length) problem(`${where} · ${lang}`, `console: ${[...new Set(caught)].slice(0, 3).join(' | ')}`);
      } catch (e) { problem(`${where} · ${lang}`, e.message.split('\n')[0]); drain(); } finally { await ctx.close(); }
    }
    // the invoice preview on screen at 360: each part whole, no "·" starting a line, the credit on one line
    for (const lang of ['en', 'yo', 'ar']) {
      const { ctx, page, drain } = await open(360, lang === 'en' ? '' : lang);
      try {
        await page.goto(url('invoice?id=INV-0042'), { waitUntil: 'networkidle' }); await viewReady(page, 'invoice');
        if (lang !== 'en') await page.waitForFunction(l => document.documentElement.lang === l, lang, { timeout: 8000 }).catch(() => {});
        await page.locator('.pp__foot').first().scrollIntoViewIfNeeded(); await page.waitForTimeout(1800);
        const x = await page.evaluate(() => {
          const l = document.querySelector('.pp__footl'), w = l && l.querySelector('.pp__footw');
          if (!w) return { missing: true };
          const rtl = getComputedStyle(w).direction === 'rtl', lr = l.getBoundingClientRect();
          const gutter = parseFloat(getComputedStyle(w.firstElementChild, '::before').width) || 0;
          const lh = parseFloat(getComputedStyle(w).lineHeight) || parseFloat(getComputedStyle(w).fontSize) * 1.6;
          const parts = [...w.children].map(s => {
            const r = s.getBoundingClientRect(), from = rtl ? lr.right - r.right : r.left - lr.left;
            return { t: s.textContent, credit: s.classList.contains('pp__credit'), from: Math.round(from * 10) / 10, rects: s.getClientRects().length, h: r.height };
          });
          return { gutter, lh, parts };
        });
        const f = [];
        if (x.missing) f.push('no .pp__footw in the paper\'s footer');
        else {
          const cr = x.parts.find(p => p.credit);
          if (!cr) f.push('no credit part');
          else if (cr.rects !== 1 || cr.h > x.lh * 1.5) f.push(`the credit "${cr.t}" breaks over lines (${cr.rects} box(es), ${Math.round(cr.h)} px tall)`);
          // a part either starts a line (its "·" in the gutter past the start edge) or sits after another part on the line
          const bad = x.parts.filter(p => !(Math.abs(p.from + x.gutter) <= 1.5 || p.from >= -0.5));
          if (bad.length) f.push(`a "·" shows at a line start: ${bad.map(p => `"${p.t}" at ${p.from}`).join(', ')}`);
          if (x.parts[x.parts.length - 1] !== cr) f.push('the credit is not the last part');
        }
        check(!f.length, `${where} · ${lang} invoice preview at 360`, f.length ? f.join('; ') : `the footer's parts ${x.parts.map(p => `"${p.t}"`).join(', ')}: the credit on one line, no "·" at a line start`);
        const caught = drain(); if (caught.length) problem(`${where} · ${lang} preview`, `console: ${[...new Set(caught)].slice(0, 3).join(' | ')}`);
      } catch (e) { problem(`${where} · ${lang} preview`, e.message.split('\n')[0]); drain(); } finally { await ctx.close(); }
    }
  }
};
