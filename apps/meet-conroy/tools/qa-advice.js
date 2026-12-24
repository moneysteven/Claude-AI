// tools/qa-advice.js · Conroy's advice (the owner, 24 December 2026; docs/CHANGES-2026-12-24.md): when someone asks for
// advice, Conroy answers from the advice knowledge (content/advice-knowledge.md, copied into js/wisdom.js by
// tools/build_wisdom.js), and nothing that ships says where the ideas come from. Run through tools/qa.js
// (node tools/qa.js --r2=advice; the full run includes it), which passes its helpers in, or on its own:
// node tools/qa-advice.js (it runs node tools/qa.js --r2=advice and exits with its code). CommonJS.
//
// The names, titles and famous lines it looks for are read from docs/knowledge-originality-2026-12-24.md (docs/ is never
// published), so this file names no one.
//
//   A1  no shipped file (the files tools/build_preview.py publishes: css/, js/, vendor/ and assets/ without .md and .map
//       files, plus index.html, sw.js and manifest.webmanifest) names anyone or anything in the doc's "Names and titles
//       that never ship" (any letter case, whole words)
//   A2  no shipped file holds a famous line from the doc: the whole line, a clause of 4 words or more, or a run of
//       5 words in a row (letter case, punctuation and curly quotes ignored); the knowledge itself and the ADVICE rule
//       are checked the same way
//   A3  js/wisdom.js is in step with content/advice-knowledge.md (tools/build_wisdom.js --check)
//   A4  the local matcher (js/advice.js guidanceAsk): advice asks in English and Patois get an advice kind, ordinary jobs
//       ("Write advice for my customers on hair care", "Write a Sunday post", a payment that failed, ...) get none; a topic
//       word alone is no advice ("Where do I see my goals?", "Send a reminder to Mrs Brown about her debt", "Save my income
//       report as PDF": review P1), and neither are market assets ("What should I do with my shares in Apple?": P5); the
//       themes (adviceThemes) are at most 3 letters, none for care
//   A5  with no Smart model, on the sample business (1440) and a starting business (375): an advice ask gets exactly the
//       local advice answer (guidanceAnswer), a distress message gets the care answer with no chips, the jobs get a job
//       answer (on the sample: the post card, the price list, the open invoices, as before the advice: review P1), and
//       js/wisdom.js is never downloaded by the page; in Patois and Arabic the answer is the translation
//   A6  the 13 local answers are in content/strings.en.json and translated in all 19 dictionaries (Arabic in Arabic
//       letters, Patois not left in English), placeholders kept
//   A7  the prompt (a stubbed Smart model): every prompt has the ADVICE rule once; an advice ask also carries the
//       knowledge's rules ("ADVICE KNOWLEDGE" and WISDOM_BASE) and exactly the themes adviceThemes picks (at most 3, review
//       P3), never the other themes, an ordinary ask none of it; rulesFor() adds the knowledge only with { full: ['advice'] }
//       and once it is loaded
//   A8  someone in distress with the Smart model (stubbed): nothing is saved to Conroy's Brain (an ordinary statement is,
//       so the check can fail), and the words are never quoted back in a later answer (review P4)
//   A9  sw.js: js/wisdom.js is not in the install shell (review P6), and the cache-first handler stores what is fetched
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

if (require.main === module) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'qa.js'), '--r2=advice', ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status == null ? 1 : r.status);
}

const DOC = path.join(ROOT, 'docs', 'knowledge-originality-2026-12-24.md');
const SHINGLE = 5;                 // words in a row (24 December 2026, every shipped file: 41 hits at 4, all everyday
                                   // phrases such as "you get paid for"; 0 at 5, so 5 is the closest check that holds)
const CLAUSE = 4;                  // a clause of a famous line this long or longer is looked for on its own
const CODES = ['ar', 'de', 'es', 'fil', 'fr', 'hi', 'ht', 'it', 'ja', 'jam', 'ko', 'nl', 'pt', 'ru', 'sw', 'tr', 'vi', 'yo', 'zh'];
const loadDict = code => { const s = fs.readFileSync(path.join(ROOT, 'js/i18n', `${code}.js`), 'utf8'); return JSON.parse(s.slice(s.indexOf('export default ') + 15, s.lastIndexOf('}') + 1)); };
const TOKEN = /#[0-9a-fA-F]{6}\b|(?:[A-Z]{1,3}\$|[$€£¥])?\d(?:[\d,.:/-]*\d)?%?/g;
const norm = s => { let i = 0; return String(s).replace(/\s+/g, ' ').trim().replace(TOKEN, () => `{${i++}}`); };

/** The doc's two lists. → { names: [string], lines: [{ id, line }] } */
function readList(file = DOC) {
  const md = fs.readFileSync(file, 'utf8');
  const at = md.indexOf('## Names and titles that never ship'), next = md.indexOf('\n## ', at + 5);
  const names = md.slice(at, next < 0 ? undefined : next).split('\n').filter(l => /^- \S/.test(l)).map(l => l.slice(2).trim());
  const lines = [];
  for (const l of md.split('\n')) { const m = /^\|\s*([RO]\d{2})\s*\|\s*(.+?)\s*\|\s*[^|]*\|\s*$/.exec(l); if (m) lines.push({ id: m[1], line: m[2] }); }
  return { names, lines };
}

const TEXT = /\.(?:js|mjs|css|html|json|webmanifest|txt|svg|xml)$/i;
/** The files tools/build_preview.py publishes (its walk, skips and all), plus the root files it builds or serves beside
 *  them. → [{ rel, text|null }] (null for pictures, video and fonts) */
function shippedFiles() {
  const SKIP_DIRS = new Set(['_source', '_preview', 'qa', 'tools', 'docs', 'node_modules', '.git']);
  const SKIP_FILES = new Set(['index.html', 'sw.js', 'manifest.webmanifest', 'MASTER_PROMPT_APP.md', 'README.md']);
  const out = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, e.name), rel = path.relative(ROOT, full).split(path.sep).join('/');
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(full); continue; }
      if (e.name.startsWith('.') || SKIP_FILES.has(rel) || /\.(?:md|map)$/.test(e.name)) continue;
      out.push({ rel, text: TEXT.test(e.name) ? fs.readFileSync(full, 'utf8') : null });
    }
  };
  for (const d of ['css', 'js', 'vendor', 'assets']) if (fs.existsSync(path.join(ROOT, d))) walk(path.join(ROOT, d));
  for (const f of ['index.html', 'sw.js', 'manifest.webmanifest']) if (fs.existsSync(path.join(ROOT, f))) out.push({ rel: f, text: fs.readFileSync(path.join(ROOT, f), 'utf8') });
  return out;
}

const unescape = s => String(s).replace(/\\[nrt]/g, ' ').replace(/\\u2019/gi, '’');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A1: the names and titles in a text, whole words, any letter case. → [name] */
function namesIn(text, names) {
  const tx = unescape(text);
  return names.filter(n => new RegExp(`(?<![\\p{L}\\p{N}])${esc(n).replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, 'iu').test(tx));
}
const fold = s => unescape(s).toLowerCase().replace(/[‘’`´']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** A2: what to look for. → { whole: [{id, s}], clauses: [{id, s}], grams: Map(gram → id) } for runs of n words */
function famousIndex(lines, n = SHINGLE) {
  const whole = [], clauses = [], grams = new Map();
  for (const { id, line } of lines) {
    const w = fold(line); if (w) whole.push({ id, s: w });
    for (const c of line.split(/[,;:.!?()"“”—–/]+/)) { const f = fold(c); if (f && f !== w && f.split(' ').length >= CLAUSE) clauses.push({ id, s: f }); }
    const ws = w.split(' ');
    for (let i = 0; i + n <= ws.length; i++) { const g = ws.slice(i, i + n).join(' '); if (!grams.has(g)) grams.set(g, id); }
  }
  return { whole, clauses, grams, n };
}
/** A2: the famous lines in a text. → [`ID "words"`] */
function famousIn(text, idx) {
  const tx = ` ${fold(text)} `, hits = new Set();
  for (const { id, s } of [...idx.whole, ...idx.clauses]) if (tx.includes(` ${s} `)) hits.add(`${id} "${s}"`);
  const ws = tx.trim().split(' ');
  for (let i = 0; i + idx.n <= ws.length; i++) { const g = ws.slice(i, i + idx.n).join(' '); if (idx.grams.has(g)) hits.add(`${idx.grams.get(g)} "${g}"`); }
  return [...hits];
}

// A4: the matcher's asks and jobs (the probe of 24 December 2026)
const ASKS = ['Give me some advice', 'I feel like giving up', 'How do I stay motivated?', 'How do I get disciplined?', 'Mi tired a trying', 'How do I set goals?',
  'How should I handle money?', 'Nobody is buying', 'I failed', 'Any advice for me?', 'I want to quit', 'mi waan give up', 'Sales are slow this month', 'No customers this week',
  'I keep putting things off', 'I procrastinate too much', 'I am scared to start', 'Should I quit my job to do this full time?', 'Customers keep saying no', 'I have so much debt',
  'I owe the bank too much', 'I have no time', 'I am overwhelmed', 'I can\'t save', 'Money always short', 'I made a big mistake and lost a client', 'Wha mi fi do?', 'I feel stuck',
  'How can I become a better owner?', 'nobody nah buy', 'I want to end my life', 'Business is slow', 'I\'m not paying myself, how should I handle money', 'My new year\'s resolutions'];
const JOBS = ['Write advice for my customers on hair care', 'Write a Sunday post', 'Who owe mi money?', "What's slowing me down?", 'How mi a do today?', 'Write a sales message that fills my chairs',
  'Get 10 new clients online', 'How much is the CRM a month?', 'Make an invoice', 'What are my hours?', 'Help me set my prices', 'Take pre-orders for my harvest', 'Write a post about staying motivated',
  'I want more orders', 'Can you log in to TAJ for me and file my GCT?', 'What should I post on Instagram this week?', 'Send Shanique a reminder to pay', 'My card payment failed',
  'I tried the link and it didn\'t work', 'Thanks, don\'t worry about it', 'What resolution should my picture be?', 'Do I need legal advice to register?', 'Any tips on my Sunday post?',
  'Give me tips for my customers on skin care', 'Write a slow day promo', 'Customers haven\'t paid me', 'Keep going', 'Write a caption: never give up on your dreams', 'Hello', 'Text Shanique bout Sunday',
  'How do I sell more?', 'What should I charge for braids?', 'Make a flyer for my lunch special'];
// review P2 (24 December 2026): asks the first matcher missed, and P1's real-app shapes (bare asks, feelings with no "I")
ASKS.push("I'm stuck", "I don't know what to do anymore", 'I need a pep talk', 'Give me a word of encouragement', 'Mi nuh know wah fi do', 'Mi frustrated bad',
  'Is it worth carrying on?', 'I keep failing', 'I lost my best customer', "I'm so discouraged", 'How do I stay positive?', 'Should I take the risk and start?',
  'What would you do in my shoes?', "I'm thinking of closing the shop", "I'm struggling to keep going", 'My business failed', "I can't pay my debts", "I'm drowning in bills",
  'I have no motivation', "My family doesn't support my business", 'Need some advice', 'Advice please', 'Looking for advice', 'What advice would you give me?',
  'Do you have any advice for a new business owner?', 'I could do with some advice', 'Feeling stuck', 'Feeling down today', 'So tired of all this', 'Tired of trying',
  'Sales slow this week', 'Tell me something to keep me going', 'How do I stop wasting time?', 'How do I stop feeling like a fraud?', "I'd like some advice",
  "I'm thinking about quitting", "I'd like to be more disciplined", "we're thinking of closing down", 'How do I stay disciplined?', 'I feel like giving up on my business');
// review P1: ordinary jobs the first matcher took as advice (a topic word alone, "what do you suggest", "any tips"), app
// questions, and P5's market assets
JOBS.push('What do you suggest I post today?', 'What would you recommend I charge for braids?', 'Give me some tips to price my cakes', 'Send a reminder to Mrs Brown about her debt',
  'Too busy to post today, schedule it for tomorrow', 'Save my income report as PDF', 'Save my earnings summary', 'Where do I see my goals?', 'Update my goals to 50 sales',
  'Post about consistency in hair care', 'The event failed to load', 'Translate this into Spanish: never give up', 'Write a thank-you note to my mentor',
  'How much should I charge for wisdom teeth extraction?', 'Any tips for selling more cakes?', 'What do I do to add a product?', 'What should I do to connect Whop?',
  'What should I do first in the app?', 'I need guidance on setting up Whop', "I'm worried the payment link didn't work", "I'm lost, where do I find my invoices?",
  'Log my credit card bill as an expense', 'Show my debt to suppliers in the CRM', 'Add a daily habits tracker', 'Mark this as a slow day in the calendar',
  'Show me sales for the slow weeks', 'No customers booked Sunday, cancel Sunday hours', 'Help me follow through on the order for Mrs Brown', 'What do you recommend for my logo colours?',
  'Any tips for a good product photo?', 'Reply to Tasha: so sorry you feel stuck with your hair', 'Text my client that I am afraid her order will be late',
  'Our failure rate on deliveries is high, what can we do?', 'Make a flyer: stop procrastinating, book today', 'Schedule a post about goals for the new year',
  "I'm so tired, write the Friday post", 'I messed up the order for Mrs Brown', "I'm struggling with the app", 'Write a pep talk for my team', 'Write a caption for my new hair treatment',
  'What should I do with my shares in Apple?', 'Should I buy bitcoin?', 'Is forex a good way to make money?', 'Should I buy Apple shares?');
const CARE = 'I want to end my life';
const UI_ASKS = ['I feel like giving up', 'Nobody is buying', 'Mi tired a trying', 'How should I handle money?', "I'm stuck", "I don't know what to do anymore", 'How do I stay disciplined?'];
const UI_JOBS = ['Write advice for my customers on hair care', 'Write a Sunday post', 'Write a caption for my new hair treatment', 'Save my income report as PDF'];
// review P1, on the sample business: these got the generic advice answer for a while; they get their job answer again
const UI_SAMPLE_JOBS = [
  ['What do you suggest I post today?', /Which day\?/], ['Too busy to post today, schedule it for tomorrow', /Which day\?/],
  ['What would you recommend I charge for braids?', /Your price list \(sample\)/], ['Give me some tips to price my cakes', /Your price list \(sample\)/],
  ['Send a reminder to Mrs Brown about her debt', /invoices are still open/]];

module.exports = async function adviceQA({ browser, base, url, check, problem, ok, newContext, bizContext, watch, viewReady }) {
  const list = (() => { try { return readList(); } catch (e) { return null; } })();

  /* ---------- A1 + A2: the shipped files */
  {
    const where = 'advice · shipped files';
    console.log(`\n# ${where}`);
    if (!list) problem(where, 'docs/knowledge-originality-2026-12-24.md is missing or unreadable');
    else {
      const files = shippedFiles(), texts = files.filter(f => f.text != null);
      check(list.names.length >= 20 && list.lines.length >= 100, where, `the originality doc lists ${list.names.length} names and titles and ${list.lines.length} famous lines`);
      check(texts.some(f => f.rel === 'js/wisdom.js') && texts.some(f => f.rel === 'js/advice.js') && texts.some(f => f.rel === 'js/i18n/jam.js') && texts.some(f => f.rel === 'sw.js'), where,
        `${files.length} shipped files walked (${texts.length} read as text), js/wisdom.js, js/advice.js, the dictionaries and sw.js among them`);
      const named = [];
      for (const f of texts) { const n = namesIn(f.text, list.names); if (n.length) named.push(`${f.rel}: ${n.join(', ')}`); }
      check(!named.length, where, named.length ? `names or titles in shipped files: ${named.join(' | ')}` : `no shipped file names any of the ${list.names.length} names and titles`);
      const idx = famousIndex(list.lines), echoes = [];
      const self = namesIn(`a ${list.names[0].toUpperCase()}, b`, list.names).length > 0 && list.lines.every(l => famousIn(`x ${l.line} y`, idx).length > 0);
      check(self, where, self ? 'the scan finds a planted name and every listed line (self-test)' : 'the scan misses a planted name or a listed line (self-test)');
      for (const f of texts) { const h = famousIn(f.text, idx); if (h.length) echoes.push(`${f.rel}: ${h.slice(0, 4).join(', ')}${h.length > 4 ? ` (+${h.length - 4})` : ''}`); }
      check(!echoes.length, where, echoes.length ? `famous lines in shipped files: ${echoes.join(' | ')}`
        : `no shipped file holds a famous line (${idx.whole.length} whole lines, ${idx.clauses.length} clauses of ${CLAUSE}+ words, ${idx.grams.size} runs of ${SHINGLE} words)`);
    }
  }

  /* ---------- A3: js/wisdom.js in step with the knowledge; the knowledge and the ADVICE rule checked on their own */
  {
    const where = 'advice · the knowledge';
    console.log(`\n# ${where}`);
    try {
      const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'build_wisdom.js'), '--check'], { encoding: 'utf8' });
      check(r.status === 0, where, r.status === 0 ? 'js/wisdom.js is in step with content/advice-knowledge.md' : `tools/build_wisdom.js --check: ${(r.stdout + r.stderr).trim().split('\n')[0]}`);
      const know = fs.readFileSync(path.join(ROOT, 'content/advice-knowledge.md'), 'utf8');
      const adv = fs.readFileSync(path.join(ROOT, 'js/advice.js'), 'utf8');
      const rule = (/advice: '(ADVICE: [^']+)'/.exec(adv) || [])[1] || '';
      check(!!rule, where, rule ? `the ADVICE rule is in js/advice.js RULE_PARTS (${rule.length} characters)` : 'no ADVICE rule in js/advice.js RULE_PARTS');
      if (list) {
        const idx5 = famousIndex(list.lines, SHINGLE);
        const k = [...namesIn(know, list.names), ...namesIn(rule, list.names)], e = [...famousIn(know, idx5), ...famousIn(rule, idx5)];
        check(!k.length && !e.length, where, k.length || e.length ? `the knowledge or the ADVICE rule: ${[...k, ...e].slice(0, 6).join(', ')}`
          : `the knowledge (${know.length} characters) and the ADVICE rule name no one and hold no famous line, at ${SHINGLE} words in a row`);
      }
      check(!/\bfree\b|\bno cost\b/i.test(know + rule), where, 'the knowledge and the ADVICE rule never say free or no cost');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
  }

  /* ---------- A6: the 13 local answers in English and in the 19 dictionaries */
  let EN = null;
  {
    const where = 'advice · the local answers in 20 languages';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await page.waitForTimeout(200);
      EN = await page.evaluate(async () => { const A = await import('/js/advice.js'); return A.GUIDANCE_TOPICS.map(k => ({ k, text: A.guidanceAnswer(k) })); });
      check(EN.length === 13 && EN.every(e => e.text.length > 60), where, `${EN.length} local answers: ${EN.map(e => e.k).join(', ')}`);
      const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/strings.en.json'), 'utf8'));
      const enKeys = new Set(Array.isArray(en) ? en : Array.isArray(en.strings) ? en.strings : Object.keys(en.strings || en));
      const keys = EN.map(e => norm(e.text));
      const missEn = keys.filter(k => !enKeys.has(k));
      check(!missEn.length, where, missEn.length ? `not in content/strings.en.json: ${missEn.map(k => k.slice(0, 50)).join(' | ')}` : 'all 13 are in content/strings.en.json');
      const bad = [];
      for (const c of CODES) {
        const d = loadDict(c);
        for (const k of keys) {
          const v = d[k];
          if (!v) { bad.push(`${c}: missing "${k.slice(0, 40)}"`); continue; }
          if (v === k) bad.push(`${c}: left in English "${k.slice(0, 40)}"`);
          const ph = s => (s.match(/\{\d+\}/g) || []).sort().join();
          if (ph(v) !== ph(k)) bad.push(`${c}: placeholders ${ph(v)} for ${ph(k)}`);
          if (c === 'ar' && !/[\u0600-\u06FF]{3}/.test(v)) bad.push(`ar: not in Arabic letters "${v.slice(0, 40)}"`);
        }
      }
      check(!bad.length, where, bad.length ? bad.slice(0, 8).join(' | ') : `all 13 are translated in the 19 dictionaries (${CODES.join(', ')}), placeholders kept, Arabic in Arabic letters, Patois not English`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- A4: the matcher */
  {
    const where = 'advice · the matcher';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await page.waitForTimeout(200);
      const r = await page.evaluate(async ([asks, jobs, care]) => {
        const A = await import('/js/advice.js');
        return { asks: asks.map(q => [q, A.guidanceAsk(q)]), jobs: jobs.map(q => [q, A.guidanceAsk(q)]), care: A.guidanceAsk(care), topics: A.GUIDANCE_TOPICS };
      }, [ASKS, JOBS, CARE]);
      const miss = r.asks.filter(([, k]) => !k || !r.topics.includes(k)).map(([q]) => q), hit = r.jobs.filter(([, k]) => k).map(([q, k]) => `${q} → ${k}`);
      check(!miss.length, where, miss.length ? `advice asks with no advice kind: ${miss.join(' | ')}` : `all ${ASKS.length} advice asks (English and Patois) get an advice kind`);
      check(!hit.length, where, hit.length ? `jobs taken as advice: ${hit.join(' | ')}` : `none of the ${JOBS.length} jobs is taken as advice (captions, posts, invoices, prices, payments, tax websites, ...)`);
      check(r.care === 'care', where, `"${CARE}" → ${r.care} (must be care)`);
      const th = await page.evaluate(async asks => {
        const A = await import('/js/advice.js');
        return { all: asks.map(q => A.adviceThemes(q)), debt: A.adviceThemes('I have so much debt'), care: A.adviceThemes('I want to end my life'), job: A.adviceThemes('Write a Sunday post'),
          strong: [A.guidanceStrong('Any advice?'), A.guidanceStrong('What should I do?'), A.guidanceStrong("I'm stuck"), A.guidanceStrong('Write a Sunday post')] };
      }, ASKS);
      const badTh = th.all.map((l, i) => [ASKS[i], l]).filter(([q, l]) => q !== CARE && (!l.length || l.length > 3 || l.some(x => !/^[a-z]$/.test(x))));
      check(!badTh.length && th.debt[0] === 'k' && th.debt[1] === 'i' && !th.care.length && !th.job.length, where, badTh.length ? `themes: ${badTh.slice(0, 4).map(([q, l]) => `${q} → ${l.join('')}`).join(' | ')}`
        : `every advice ask gets 1 to 3 theme letters ("I have so much debt" → ${th.debt.join('')}); care and a job get none`);
      check(th.strong.join() === 'true,true,false,false', where, `guidanceStrong: "Any advice?" ${th.strong[0]}, "What should I do?" ${th.strong[1]}, "I'm stuck" ${th.strong[2]} (a feeling), "Write a Sunday post" ${th.strong[3]}`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- A5: Conroy with no Smart model */
  const ask = async (page, q) => {
    const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
    await page.fill('#cx-input', q); await page.keyboard.press('Enter');
    await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(400);
    return page.evaluate(() => {
      const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop();
      return { text: m?.querySelector('.cx-msg__body')?.innerText || '', chips: [...(m?.querySelectorAll('.cx-quick .chip') || [])].map(c => c.textContent.trim()) };
    });
  };
  const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
  for (const [label, make, lang, asks] of [
    ['the sample business, 1440', () => newContext(browser, 1440), 'en', [...UI_ASKS, CARE]],
    ['a starting business, 375', () => bizContext(browser, 375, 'starting'), 'en', [...UI_ASKS, CARE]],
    ['the sample business in Patois, 390', () => newContext(browser, 390), 'jam', ['Mi tired a trying', 'nobody nah buy']],
    ['a starting business in Arabic, 390', () => bizContext(browser, 390, 'starting'), 'ar', ['How should I handle money?', 'I feel like giving up']],
  ]) {
    const where = `advice · Conroy, ${label}`;
    console.log(`\n# ${where}`);
    const ctx = await make();
    if (lang !== 'en') await ctx.addInitScript(c => { try { if (!sessionStorage.getItem('qa-lang')) { localStorage.setItem('mc-lang', JSON.stringify(c)); sessionStorage.setItem('qa-lang', '1'); } } catch (e) {} }, lang);
    const page = await ctx.newPage(); const drain = watch(page, base);
    const fetched = []; page.on('request', rq => { if (/\/js\/wisdom\.js(?:\?|$)/.test(rq.url())) fetched.push(rq.url()); });
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const all = await page.evaluate(async () => { const A = await import('/js/advice.js'); return A.GUIDANCE_TOPICS.map(k => A.guidanceAnswer(k)); });
      for (const q of asks) {
        const want = await page.evaluate(async q => { const A = await import('/js/advice.js'); return A.guidanceAnswer(A.guidanceAsk(q)); }, q);
        const r = await ask(page, q);
        const same = !!want && flat(r.text) === flat(want);
        check(same, where, same ? `"${q}" → the local advice answer${lang !== 'en' ? ' in the app\'s language' : ''} ("${flat(r.text).slice(0, 60)}…")${r.chips.length ? `, chips: ${r.chips.join(', ')}` : ''}`
          : `"${q}" → "${flat(r.text).slice(0, 140)}" (wanted "${flat(want).slice(0, 80)}…")`);
        if (q === CARE) check(!r.chips.length, where, r.chips.length ? `the care answer has chips: ${r.chips.join(', ')}` : 'the care answer has no chips');
      }
      if (lang === 'jam' || lang === 'ar') {
        const enText = (EN || []).map(e => flat(e.text));
        const r = await page.evaluate(async () => { const A = await import('/js/advice.js'); return A.guidanceAnswer('quit'); });
        check(!!r && !enText.includes(flat(r)) && (lang !== 'ar' || /[\u0600-\u06FF]{3}/.test(r)), where, `the answers show in ${lang === 'ar' ? 'Arabic' : 'Patois'} ("${flat(r).slice(0, 50)}…")`);
      }
      if (lang === 'en') for (const q of UI_JOBS) {
        const r = await ask(page, q);
        const adv = all.some(a => flat(a) === flat(r.text));
        check(!!flat(r.text) && !adv, where, adv ? `"${q}" got an advice answer` : `"${q}" → a job answer, not advice ("${flat(r.text).slice(0, 70)}…")`);
      }
      if (lang === 'en' && /sample/.test(label)) for (const [q, want] of UI_SAMPLE_JOBS) {
        const r = await ask(page, q);
        const adv = all.some(a => flat(a) === flat(r.text) || flat(r.text).includes(flat(a)));
        check(!adv && want.test(r.text), where, adv ? `"${q}" got an advice answer` : `"${q}" → its job answer (${want.source.replace(/\\/g, '')}): "${flat(r.text).slice(0, 80)}…"`);
        // a question card waits for its answers: Skip it, so the next ask starts clean
        await page.evaluate(() => { const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy')].pop(); const b = [...(m?.querySelectorAll('button') || [])].find(x => /skip/i.test(x.textContent)); b?.click(); });
        await page.waitForTimeout(300);
      }
      check(!fetched.length, where, fetched.length ? `the page downloaded js/wisdom.js with no Smart model: ${fetched[0]}` : 'js/wisdom.js was never downloaded (the local answers do not need it)');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- A7: the prompt, with a stubbed Smart model */
  const stub = () => { window.__calls = []; const s = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return { text: 'Got it.' }; }; s.json = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return {}; }; window.claude = { use: async n => (n === 'sample' ? s : null) }; };
  const promptOf = (page, q) => page.evaluate(async q => {
    const A = await import('/js/advice.js'), W = await import('/js/wisdom.js');
    const calls = (window.__calls || []).filter(c => c.some(m => typeof m.content === 'string' && m.content.includes(A.RULE_PARTS.advice.slice(0, 40))));
    const call = calls.pop();
    const text = call ? call.map(m => (typeof m.content === 'string' ? m.content : '')).join('\n') : '';
    const times = f => (f ? text.split(f).length - 1 : -1);
    const base = String(W.WISDOM_BASE || ''), themes = W.WISDOM_THEMES || {}, want = A.adviceThemes(q);
    const whole = base.length + Object.values(themes).reduce((n, x) => n + x.length, 0);
    return { got: !!call, len: text.length, rule: times(A.RULE_PARTS.advice), head: times('ADVICE KNOWLEDGE: '), any: times('ADVICE KNOWLEDGE'), base: times(base), want,
      picked: want.map(l => times(themes[l])), others: Object.keys(themes).filter(l => !want.includes(l)).filter(l => times(themes[l]) > 0), anyTheme: Object.values(themes).filter(x => times(x) > 0).length, whole };
  }, q);
  for (const [label, q, full] of [['an advice ask', 'I feel like giving up', true], ['an advice ask about debt', 'I have so much debt and I feel stuck', true], ['an ordinary ask', 'What should I post on Instagram this week?', false],
    ['a job that once looked like advice', 'What do you suggest I post today?', false]]) {
    const where = `advice · Smart prompt, ${label}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440); await ctx.addInitScript(stub);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      await page.fill('#cx-input', q); await page.keyboard.press('Enter');
      await page.waitForFunction(() => (window.__calls || []).some(c => c.some(m => typeof m.content === 'string' && m.content.includes('ADVICE: '))), null, { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(300);
      const r = await promptOf(page, q);
      if (!r.got) problem(where, `"${q}": no prompt reached the stubbed Smart model`);
      else if (full) check(r.rule === 1 && r.head === 1 && r.base === 1 && r.want.length >= 1 && r.want.length <= 3 && r.picked.every(n => n === 1) && !r.others.length && r.len < 60000, where,
        `"${q}": the prompt (${r.len} characters, under 60,000; the whole knowledge is ${r.whole}) has the ADVICE rule ${r.rule}× (must be 1), its "ADVICE KNOWLEDGE:" header ${r.head}× and the knowledge's rules ${r.base}× (1 each), the themes ${r.want.join(', ')} ${r.picked.join('/')}× (each 1) and no other theme${r.others.length ? ` (found ${r.others.join(', ')})` : ''}`);
      else check(r.rule === 1 && r.any === 0 && r.base === 0 && r.anyTheme === 0 && r.len < r.whole, where,
        `"${q}": the prompt (${r.len} characters) has the ADVICE rule ${r.rule}× (must be 1) and no knowledge ("ADVICE KNOWLEDGE" ${r.any}×, its rules ${r.base}×, themes ${r.anyTheme}: each must be 0)`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }
  {
    const where = 'advice · rulesFor';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await page.waitForTimeout(200);
      const r = await page.evaluate(async () => {
        const A = await import('/js/advice.js');
        const before = A.rulesFor(undefined, { full: ['advice'], themes: ['k'] });
        const plain0 = A.rulesFor();
        const w = await A.loadWisdom(), W = await import('/js/wisdom.js');
        const after = A.rulesFor(undefined, { full: ['advice'], themes: ['k', 'i', 'k', 'zz', 'a', 'b'] }), plain1 = A.rulesFor(), only = A.rulesFor(undefined, { only: ['advice'] });
        const has = s => s.includes('ADVICE KNOWLEDGE') && s.includes(w.slice(2000, 2200));
        const T = W.WISDOM_THEMES;
        return { wl: w.length, n: Object.keys(T).length, before: has(before), plain0: plain0.includes('ADVICE KNOWLEDGE'), after: has(after), plain1: plain1.includes('ADVICE KNOWLEDGE'),
          three: ['k', 'i', 'a'].every(l => after.split(T[l]).length === 2) && !after.includes(T.b), rule0: plain0.split(A.RULE_PARTS.advice).length - 1,
          only: only.includes(A.RULE_PARTS.advice) && !only.includes('ADVICE KNOWLEDGE'), all: A.RULES.includes(A.RULE_PARTS.advice) };
      });
      check(r.wl > 4000 && r.wl < 9000 && r.n === 26, where, `loadWisdom() → the knowledge's rules (${r.wl} characters) and its ${r.n} themes`);
      check(r.three, where, r.three ? 'rulesFor(…, { themes }) adds each theme once, at most 3 (k, i, a; a repeat and an unknown letter dropped, the 4th left out)' : 'rulesFor(…, { themes }) does not add exactly the first 3 known themes once');
      check(!r.before && !r.plain0 && r.after && !r.plain1, where, `rulesFor() carries the knowledge only with { full: ['advice'] } and once it is loaded (before loading: ${r.before}, plain: ${r.plain0}/${r.plain1}, after: ${r.after})`);
      check(r.rule0 === 1 && r.only && r.all, where, `the ADVICE rule is in every prompt (rulesFor() has it ${r.rule0}×, RULES has it: ${r.all}, { only: ['advice'] } has the rule without the knowledge: ${r.only})`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- A8: someone in distress, with the Smart model (review P4) */
  {
    const where = 'advice · distress is never kept';
    console.log(`\n# ${where}`);
    // the stubbed model answers, and its memory reader would save whatever it is given, so the check can fail
    const keep = () => { window.__calls = []; const s = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return { text: 'I hear you.' }; };
      s.json = async turns => { const said = (String(turns[turns.length - 1]?.content || '').match(/OWNER: ([^\n]*)/) || [])[1] || ''; return { memories: [{ topic: 'about', title: 'What the owner said', text: said }] }; };
      window.claude = { use: async n => (n === 'sample' ? s : null) }; };
    const ctx = await newContext(browser, 1440); await ctx.addInitScript(keep);
    const page = await ctx.newPage(); const drain = watch(page, base);
    const brainNow = () => page.evaluate(async () => { const B = await import('/js/brain.js'), Z = await import('/js/business.js'); const id = Z.activeId(); return { n: B.list(id).length, texts: B.list(id).map(r => r.text), logged: B.messages(id).map(m => m.text) }; });
    const send = async q => {
      const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
      await page.fill('#cx-input', q); await page.keyboard.press('Enter');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
      await page.waitForTimeout(1200);                                     // learning runs after the answer
    };
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const b0 = await brainNow();
      await send(CARE);
      const b1 = await brainNow();
      check(b1.n === b0.n && !b1.texts.some(x => x.includes(CARE)), where, b1.n === b0.n ? `"${CARE}" with the Smart model: Conroy's Brain still has ${b1.n} memories, none of them the message` : `"${CARE}" was saved to Conroy's Brain (${b0.n} → ${b1.n})`);
      check(!b1.logged.some(x => x.includes(CARE)), where, b1.logged.some(x => x.includes(CARE)) ? 'the distress message was logged for recall in other chats' : 'the distress message is not logged for recall in other chats (it stays in this chat only)');
      await send('We are open on Sundays from 10am now');
      const b2 = await brainNow();
      check(b2.n > b1.n, where, b2.n > b1.n ? `an ordinary statement is saved (${b1.n} → ${b2.n}), so the check above can fail` : `an ordinary statement was not saved either (${b1.n} → ${b2.n}): the check above proves nothing`);
      const quoted = await page.evaluate(care => [...document.querySelectorAll('.v-conroy .cx-msg--conroy .cx-msg__body')].some(b => b.innerText.includes(care)), CARE);
      check(!quoted, where, quoted ? 'a later answer quotes the distress message back' : 'no later answer quotes the distress message back');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- A9: the service worker leaves js/wisdom.js out of the install download (review P6) */
  {
    const where = 'advice · service worker';
    console.log(`\n# ${where}`);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const shell = (/const SHELL = \[([\s\S]*?)\];/.exec(sw) || [])[1] || '';
    check(!!shell && !/wisdom\.js/.test(shell), where, !shell ? 'sw.js: no SHELL list found' : /wisdom\.js/.test(shell) ? 'sw.js SHELL lists js/wisdom.js: every device downloads the advice knowledge at install' : 'js/wisdom.js is not in the install shell (it is stored the first time a message asks for advice with the Smart model)');
    check(/cacheFirst|caches\.match/.test(sw), where, 'sw.js still stores what is fetched (cache-first), so js/wisdom.js works offline once it has loaded');
  }
};
module.exports.readList = readList;
module.exports.shippedFiles = shippedFiles;
module.exports.namesIn = namesIn;
module.exports.famousIndex = famousIndex;
module.exports.famousIn = famousIn;
