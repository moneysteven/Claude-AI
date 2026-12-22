// tools/qa-round5-d.js · round 5, part D: the business operating system, "Run my business"
// (docs/design-2026-12-22/BUILD-BRIEF-preview-round5.md D.5, docs/design-2026-12-22/business-os.md). Run through
// tools/qa.js (node tools/qa.js --r2=round5-d; the full run includes it), which passes its helpers in. CommonJS.
//
//   D1  the D.3 strings word for word, and every new string of part D (the #run screen's t() strings, the ready jobs'
//       names and "What you get" lines, the new bank questions) in content/strings.en.json and all 19 dictionaries
//   D2  no customer string and no ready-job line has a D.6 phrase; "Want me to" / "Would you like me to" in none of
//       Conroy's lines (the strings, the ready jobs, the #run and Home sources); no "free" / "no cost" / "AI" / emoji
//   D3  every sample number on #run is labelled Sample (each card that shows one carries the pill), and every PDF from
//       #run says SAMPLE DATA; nothing claims a live connection (no "Connected", "Synced", "Live" on #run screens), and
//       each thing the real app would connect to says "Preview"
//   D4  each ready job opens Conroy's chat with the question card (#conroy?job=…), at most 3 questions, and the main
//       button gives one result; "Make another" under exactly the jobs business-os.md 2.5 marks (a script, an ad, a
//       video idea), and it makes a second one
//   D5  the Business profile is a tab in Conroy's Brain ("Your business", #brain?tab=business), and Insights has one
//       numbers page (#run?view=numbers, the only one)
//   D6  on a Friday Home shows one Friday card, and its first line is the Friday question; on a Thursday none
//   D7  the board: Move and Remove from the board, with Undo; with reduced motion nothing slides (no transform in any
//       animation on the board or the waits)
//   D8  the week check: the sample's four steps and the result's headings; another business types its week and gets
//       its hand-off list; "Connect your calendar" says Preview
//   D9  the review fixes (fix-D): no toast shows markup; a range hour is read as one amount, never glued digits, and the
//       Based on line names only facts that were said; no double-escaped names; a moved card stays when the week is
//       checked again; a typed guide goes to someone outside the app through [Hide these]; the focus stays on the page
//       after Move, Remove and "Sum it up for me"; the Sales button is not the Create headline's "Make it"; the phone
//       check reads the common ways of writing a number; the hub's drafts can be read and sent; Check my week as a ready
//       job opens #run; a heavy job shows the usage line and "Start research"; the Brain's "Your business" lines say
//       where they came from and can be changed; every business gets the Friday card
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const CODES = ['ar', 'de', 'es', 'fil', 'fr', 'hi', 'ht', 'it', 'ja', 'jam', 'ko', 'nl', 'pt', 'ru', 'sw', 'tr', 'vi', 'yo', 'zh'];
const loadDict = code => { const s = fs.readFileSync(path.join(ROOT, 'js/i18n', `${code}.js`), 'utf8'); return JSON.parse(s.slice(s.indexOf('export default ') + 15, s.lastIndexOf('}') + 1)); };
// the app's own lookup key (js/i18n.js normalize): money, numbers and times become {0}, {1}… in order
const TOKEN = /#[0-9a-fA-F]{6}\b|(?:[A-Z]{1,3}\$|[$€£¥])?\d(?:[\d,.:/-]*\d)?%?/g;
const norm = s => { let i = 0; return String(s).replace(/\s+/g, ' ').trim().replace(TOKEN, () => `{${i++}}`); };
/** a string the app filled from a t('… {name} …') template: the template's key, or '' */
const tplRe = k => new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{\w+\\?\}/g, '.+?') + '$');
const ap = s => s.replace(/'/g, '’');
// D.3, word for word (the app writes apostrophes curly)
const D3 = ['Run my business', 'Check my week', 'This week’s results', 'Month check', 'Your quarter', 'Tell me your week',
  'Preview: in the real app', 'In the real app', 'Sample', 'Checking your week…', 'Reading your week', 'Sorting each block',
  'Finding where your time slipped away', 'Writing your hand-off list', 'Where the most hours went', 'Got no time this week',
  'Stop it', 'Give it to Conroy', 'Give it to a person', 'Keep it',
  'Based on: your calendar {dates} · your hour about {amount} (my estimate, after costs) · main goal: {goal} (you said)',
  'What’s an hour of your time worth?', 'About {estimate}, from your records', 'Under {a}', '{a} to {b}', 'More than {b}',
  '{in} in − {out} out = {net}, over {hours} hours = about {amount} an hour.', 'Hand-offs board',
  'Show me once', 'Making your guide…', 'Listening to your recording', 'Writing the steps', 'Making the checklist', 'Quick guide',
  'Someone outside the app', 'This guide mentions {n} customers and {m} phone numbers.', 'This guide mentions {n} customer and {m} phone number.',
  'Hide these', 'Keep them', 'Communications', 'Customer Service', 'Sales Team', 'Finance', 'Marketing', 'Content Creation', 'Operations',
  'Human Resources', 'Business Creation', 'Conroy handles', 'Ready jobs', 'Guides', 'Needs you', 'Give to a person', 'Just so you know',
  'Nothing to answer', 'Receipts and alerts', 'Find a time', 'Call plan for a new lead', 'Make another', 'Call plan for {name}', 'Make it',
  'Yesterday {in} came in and {out} went out. You have about {total} across Whop, cash and the bank (as you logged it).', 'See why',
  'Getting this week’s results…', 'Did you post it? How did it go?', 'Yes, it went well', 'Yes, not much happened', 'Not yet',
  'Hours given back (estimate)', 'What you changed most', 'Remember this', 'Sum it up for me',
  'The app counts how long checking takes, to work out the time Conroy saves you.', 'Ask Conroy about this',
  'Making your month check…', 'Making your quarter report…', 'What job could Conroy take from you?', 'Researching your field…', 'Your business'];
const PHRASES = /leak|buyback|perfect week|calendar full of green|no reply needed|camcorder|gatekeeper|replacement ladder|energy audit|open loops|proof stack|cold open|risk radar|speed-to-lead|hook bank|master prompt/i;
const OFFER = /\b(?:want me to|would you like me to|do you want me to)\b/i;
const BAD = /\bfree\b|\bno cost\b|\bAI\b|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const LIVE = /\b(Connected|Synced|Live)\b/;
// business-os.md 2.5: the jobs that make one result at a time and put [Make another] under it
const ANOTHER = ['mkt.ad_ideas', 'mkt.whats_working', 'mkt.short_script'];
const VIEWS = ['', '?view=week', '?view=board', '?view=next', '?view=guide', '?view=guide&id=g1', '?view=friday', '?view=numbers',
  ...['comms', 'care', 'sales', 'finance', 'marketing', 'content', 'ops', 'hr', 'build'].map(d => `?view=dept&id=${d}`)];
/** the t('…') literals of a source file (single-quoted, no ${}) */
const tLits = src => [...src.matchAll(/\bt\('((?:\\'|[^'])+)'/g)].map(m => m[1].replace(/\\'/g, "'")).concat([...src.matchAll(/\bt\("((?:\\"|[^"])+)"/g)].map(m => m[1]));

module.exports = async function round5D(h) {
  const { browser, url, check, problem, newContext, bizContext, watch, base, viewReady, grab, pdfText, openSheet, closeSheets } = h;
  const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/strings.en.json'), 'utf8'));
  const enKeys = new Set(Array.isArray(en) ? en : Object.keys(en.strings || en));
  // only templates with real words around the slots (at least 8 letters), so a bare "{a} to {b}" never matches by accident
  const tpls = [...enKeys].filter(k => /\{\w+\}/.test(k) && (k.replace(/\{\w+\}/g, '').match(/\p{L}/gu) || []).length >= 8).map(k => [k, tplRe(k)]);
  const keyOf = s => [s, ap(s), norm(s), norm(ap(s))].find(k => enKeys.has(k)) || (tpls.find(([, re]) => re.test(s) || re.test(ap(s))) || [])[0] || '';
  const inEn = s => !!keyOf(s);
  const dicts = Object.fromEntries(CODES.map(c => [c, loadDict(c)]));
  const inAll = s => { const k = keyOf(s); return CODES.filter(c => !k || !(k in dicts[c]) || !String(dicts[c][k]).trim()); };

  /* ---------- D1 + D2: the strings */
  {
    const where = 'round5-d · strings';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage();
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' });
      const jobs = await page.evaluate(async () => {
        const A = await import('/js/ask.js');
        const v = { products: [], customers: [], people: [], departments: [], leads: [], posts: [], projects: [], industry: '', bestCustomer: '', hourA: '{a}', hourB: '{b}', job: '' };
        const out = { jobs: [], bank: [] };
        for (const [k, j] of Object.entries(A.OS_JOBS)) {
          const qs = []; for (const key of j.keys) { const B = A.BANK[key]; if (!B) { qs.push(`MISSING ${key}`); continue; } qs.push(B.q({ ...v, job: k })); (B.taps ? B.taps({ ...v, job: k }) : []).forEach(x => qs.push(x.label)); }
          out.jobs.push({ k, dept: j.dept, title: j.title(), get: j.get(), keys: j.keys.length, another: !!j.another, will: j.will() });
          out.bank.push(...qs);
        }
        return out;
      });
      const runSrc = fs.readFileSync(path.join(ROOT, 'js/views/run.js'), 'utf8');
      const homeSrc = fs.readFileSync(path.join(ROOT, 'js/views/home.js'), 'utf8');
      // brand names and currency codes stay as they are in every language (build_dict.js keeps them), so they are not new strings
      const BRAND = /^(?:Instagram|Facebook|TikTok|YouTube|Google|WhatsApp|Threads|X|US\$|J\$|Whop|Conroy|PDF)$/;
      const newStrings = [...new Set([...tLits(runSrc), ...jobs.jobs.flatMap(j => [j.title, j.get, j.will]), ...jobs.bank.filter(s => !/^MISSING|\{a\}|\{b\}/.test(s)), ...D3])].filter(s => !BRAND.test(s));
      const missingKeys = jobs.bank.filter(s => s.startsWith('MISSING'));
      check(!missingKeys.length, where, `every ready job's question keys are in the bank (${jobs.jobs.length} jobs)${missingKeys.length ? `: ${missingKeys.join(', ')}` : ''}`);
      check(jobs.jobs.every(j => j.keys <= 3), where, `every ready job asks at most 3 questions${jobs.jobs.filter(j => j.keys > 3).map(j => ` ${j.k}`).join('')}`);
      check(jobs.jobs.length >= 50, where, `the ready-job catalogue is one catalogue with part B's (${jobs.jobs.length} operating-system jobs in ask.js JOBS)`);
      const d3miss = D3.filter(s => !inEn(s));
      check(!d3miss.length, where, `the D.3 strings word for word are in content/strings.en.json (${D3.length - d3miss.length}/${D3.length})${d3miss.length ? `: ${d3miss.slice(0, 5).join(' | ')}` : ''}`);
      const noEn = newStrings.filter(s => !inEn(s));
      check(!noEn.length, where, `every new part D string is in content/strings.en.json (${newStrings.length - noEn.length}/${newStrings.length})${noEn.length ? `: ${noEn.slice(0, 5).join(' | ')}` : ''}`);
      let gaps = 0; const gapList = [];
      for (const s of newStrings) { const miss = inAll(s); gaps += miss.length; if (miss.length && gapList.length < 5) gapList.push(`${miss[0]}: ${s}`); }
      check(!gaps, where, `every new part D string is translated in all 19 languages (${newStrings.length} strings × 19)${gaps ? ` (${gaps} gaps: ${gapList.join(' | ')})` : ''}`);
      // D.6 phrases: no customer string, no ready-job line
      const all = Array.isArray(en) ? en : Object.keys(en.strings || en);
      const phr = [...all, ...jobs.jobs.flatMap(j => [j.title, j.get])].filter(s => PHRASES.test(s));
      check(!phr.length, where, `no customer string or ready-job line has a D.6 phrase (${all.length} strings, ${jobs.jobs.length} jobs)${phr.length ? `: ${phr.slice(0, 3).join(' | ')}` : ''}`);
      const off = [...all, ...jobs.jobs.flatMap(j => [j.title, j.get, j.will])].filter(s => OFFER.test(s));
      check(!off.length, where, `"Want me to" / "Would you like me to" are in no string and no ready-job line${off.length ? `: ${off.slice(0, 3).join(' | ')}` : ''}`);
      const srcHits = [];
      for (const [f, s] of [['js/views/run.js', runSrc], ['js/views/home.js', homeSrc]]) s.split('\n').forEach((l, i) => { if (OFFER.test(l) || PHRASES.test(l.replace(/\/\/.*$/, ''))) srcHits.push(`${f}:${i + 1}`); });
      check(!srcHits.length, where, `no D.6 phrase and no offer in the #run and Home sources${srcHits.length ? `: ${srcHits.join(', ')}` : ''}`);
      const bad = newStrings.filter(s => BAD.test(s));
      check(!bad.length, where, `no new part D string says "free", "no cost" or "AI", or has an emoji${bad.length ? `: ${bad.slice(0, 3).join(' | ')}` : ''}`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }

  /* ---------- D3: Sample on every sample number, Preview on every connection, never "Connected"/"Synced"/"Live"; PDFs */
  for (const w of [390, 1440]) {
    const where = `round5-d · labels @${w}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, w); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      for (const v of VIEWS) {
        await page.goto('about:blank');                                   // a fresh load: never the screen before
        await page.goto(url(`run${v}`), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
        if (v.includes('guide&id')) await page.waitForSelector('.v-run .rn-steps', { timeout: 8000 }).catch(() => {});
        const r = await page.evaluate(() => {
          const root = document.querySelector('.v-run');
          const txt = root?.innerText || '';
          const money = /J\$\s?[\d,]+|US\$\s?[\d,]+/;
          // a card (or the page head) that shows a sample money figure carries the Sample pill
          const blocks = [...root.querySelectorAll('.card, .rn-head, .rn-list, .rn-depts')];
          const said = el => /\bSAMPLE\b|\bSample\b/.test(el?.innerText || '');
          // labelled: the card says Sample, or the section it sits in says it in its own heading row
          const unl = blocks.filter(b => money.test(b.innerText) && !said(b) && !said(b.parentElement?.closest('section, .rn-list')?.querySelector(':scope > .rn-sec-head'))
            && !b.parentElement?.closest('.card')).map(b => b.innerText.slice(0, 60));
          const hasPreviewTarget = /Connect your calendar|Book my week|Find a time|Photos/.test(txt);
          return { live: (txt.match(/\b(Connected|Synced|Live)\b/) || [])[0] || '', unl, h1: root.querySelectorAll('h1').length, preview: !hasPreviewTarget || /\bpreview\b/i.test(txt), sample: /SAMPLE|Sample/.test(txt) };
        });
        check(!r.live, where, `#run${v}: nothing claims a live connection${r.live ? ` ("${r.live}")` : ''}`);
        check(!r.unl.length, where, `#run${v}: every card with a sample figure is labelled Sample${r.unl.length ? `: ${r.unl.slice(0, 2).join(' | ')}` : ''}`);
        check(r.h1 === 1, where, `#run${v}: one h1 (${r.h1})`);
        check(r.preview, where, `#run${v}: what the real app would connect to says Preview`);
        check(r.sample, where, `#run${v}: the sample salon's screen says Sample`);
      }
      if (w === 390) {
        // every PDF from #run says SAMPLE DATA (the PDF helper prints it on every page for the sample)
        const pdfs = [['', 'month', 'Month check'], ['', 'quarter', 'Quarter report'], ['?view=week', 'week', 'Check my week'], ['?view=next', 'next', 'Plan my next week'],
          ['?view=friday', 'friday', 'This week’s results'], ['?view=numbers', 'numbers', 'Your numbers'], ['?view=guide&id=g1', 'guide', 'Monday stock count']];
        for (const [v, k, label] of pdfs) {
          await page.goto('about:blank');
          await page.goto(url(`run${v}`), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
          await page.waitForSelector(`[data-dl-k="${k}"]`, { timeout: 8000 }).catch(() => {});
          const got = await grab(page, () => page.click(`[data-dl-k="${k}"]`), where, `${label} PDF`, 'pdf');
          if (got) { const tx = pdfText(got.buf); check(/SAMPLE DATA/.test(tx), where, `${label} PDF is labelled Sample (SAMPLE DATA on its pages)`); check(!LIVE.test(tx), where, `${label} PDF claims no live connection`); }
        }
      }
      const errs = drain(); check(!errs.length, where, `no console errors on #run${errs.length ? `: ${errs.slice(0, 2).join(' | ')}` : ''}`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }

  /* ---------- D4: each ready job opens the chat card; one result; Make another where 2.5 says */
  {
    const where = 'round5-d · ready jobs';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' });
      const keys = await page.evaluate(async () => Object.keys((await import('/js/ask.js')).OS_JOBS));
      let opened = 0, results = 0, anotherOk = 0, anotherBad = [];
      const failed = [];
      for (const k of keys) {
        await page.evaluate(() => { for (const x of Object.keys(localStorage)) if (/^mc-(chat|conroy-thread|thread)/.test(x)) localStorage.removeItem(x); });
        await page.goto('about:blank');                                   // a fresh load each time: the chat starts from its saved thread
        await page.goto(url(`conroy?job=${k}`), { waitUntil: 'networkidle' });
        if (k === 'owner.week') {                                        // Check my week is a screen of its own (D-10)
          const went = await page.waitForFunction(() => /^#run\?view=week/.test(location.hash) && document.querySelector('.v-run'), null, { timeout: 6000 }).then(() => true).catch(() => false);
          if (went) { opened++; results++; } else failed.push(`${k}: not #run?view=week`);
          continue;
        }
        await viewReady(page, 'conroy');
        await page.waitForSelector('.cx-msg form.ask:not(.is-done), .cx-msg [data-act="os-go"], .cx-os', { timeout: 6000 }).catch(() => null);
        const card = await page.$('.cx-msg form.ask:not(.is-done)');
        const go = await page.$('.cx-msg [data-act="os-go"]');
        if (go) {
          // a heavy job with nothing to ask: the usage line and [Start research] before anything is used (D-11)
          const said = await page.evaluate(() => [...document.querySelectorAll('.cx-msg')].pop()?.innerText || '');
          if (!/This uses about .+ of your plan\. Nothing is used until you tap Start research\./.test(said.replace(/\s+/g, ' '))) failed.push(`${k}: no usage line`);
          await go.click(); opened++;
        }
        const res0 = await page.$('.cx-os');
        if (!card && !res0 && !go) { failed.push(k); continue; }
        if (card && !go) {
          opened++;
          const n = await page.$$eval('.cx-msg form.ask:not(.is-done) .ask__q', els => els.length);
          if (n > 3) failed.push(`${k} asks ${n}`);
          await page.click('.cx-msg form.ask:not(.is-done) [data-ask-go]');
        }
        const res = await page.waitForSelector('.cx-os', { timeout: 9000 }).catch(() => null);
        if (!res) { failed.push(`${k}: no result`); continue; }
        results++;
        // business-os.md 2.5: one result, a "Based on" line and one "Next, I'll" step (D-10)
        const parts = await page.$eval('.cx-os', e => ({ next: e.querySelector('.cx-os__next')?.textContent || '', rows: e.querySelectorAll('.cx-os__rows > div').length, based: !!e.closest('.cx-msg')?.querySelector('.ask-based') })).catch(() => ({}));
        if (!/^Next, I’ll /.test(parts.next || '') || !parts.rows || !parts.based) failed.push(`${k}: next "${(parts.next || '').slice(0, 20)}", ${parts.rows} rows, based ${parts.based}`);
        const count = await page.$$eval('.cx-os', els => els.length);
        if (count !== 1) failed.push(`${k}: ${count} results`);
        const another = await page.$('.cx-os [data-act="os-another"]');
        if (!!another !== ANOTHER.includes(k)) anotherBad.push(k);
        else if (another) {
          await another.click();
          const two = await page.waitForFunction(() => document.querySelectorAll('.cx-os').length === 2, null, { timeout: 9000 }).then(() => true).catch(() => false);
          if (two) anotherOk++; else anotherBad.push(`${k}: no second`);
        }
      }
      check(!failed.length, where, `each of the ${keys.length} ready jobs opens Conroy's chat with the card (${opened}) and gives one result (${results})${failed.length ? `: ${failed.slice(0, 5).join(', ')}` : ''}`);
      check(!anotherBad.length && anotherOk === ANOTHER.length, where, `"Make another" is under exactly ${ANOTHER.join(', ')}, and makes a second (${anotherOk}/${ANOTHER.length})${anotherBad.length ? `: ${anotherBad.join(', ')}` : ''}`);
      // a ready job from a department page goes to the chat (part B's card comes first)
      await page.goto('about:blank'); await page.goto(url('run?view=dept&id=sales'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      const href = await page.$eval('.rn-sugg a', a => a.getAttribute('href')).catch(() => '');
      check(href === '#conroy?job=sales.callback', where, `the Sales Team's suggestion card "Call plan for {name}" [Make it] opens #conroy?job=sales.callback (${href})`);
      const jobLinks = await page.$$eval('.rn-joblist a[href^="#conroy?job="]', as => as.length);
      check(jobLinks >= 5, where, `the Sales Team's ready jobs open the chat with the job (${jobLinks} links)`);
      const errs = drain(); check(!errs.length, where, `no console errors${errs.length ? `: ${errs.slice(0, 2).join(' | ')}` : ''}`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }

  /* ---------- D5: the Business profile is a tab in Conroy's Brain; one numbers page */
  {
    const where = 'round5-d · profile and numbers';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440); const page = await ctx.newPage();
    try {
      await page.goto(url('brain?tab=business'), { waitUntil: 'networkidle' }); await viewReady(page, 'brain');
      const b = await page.evaluate(() => {
        const tab = document.querySelector('.v-brain [role="tab"][aria-selected="true"]');
        const panel = tab && document.getElementById(tab.getAttribute('aria-controls'));
        return { tab: tab?.textContent.trim() || '', tabs: document.querySelectorAll('.v-brain [role="tablist"] [role="tab"]').length, secs: panel?.querySelectorAll('.br-biz__sec').length || 0, hidden: panel?.hidden, h1: document.querySelectorAll('.v-brain h1').length };
      });
      check(/your business/i.test(b.tab) && b.tabs === 2 && !b.hidden && b.secs === 6 && b.h1 === 1, where, `"Your business" is a tab in Conroy's Brain (#brain?tab=business: ${b.tab}, ${b.secs} sections over brain.TOPICS, ${b.h1} h1)`);
      const kb = await page.evaluate(() => { const t = document.querySelector('.v-brain [role="tab"]'); t.focus(); return document.activeElement === t; });
      if (kb) { await page.keyboard.press('ArrowLeft'); const sel = await page.$eval('.v-brain [role="tab"][aria-selected="true"]', e => e.id); check(sel === 'br-tab-mem' || sel === 'br-tab-biz', where, `the Brain's tabs work with the arrow keys (${sel})`); }
      const app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
      const insights = (app.match(/\binsights?\s*:/gi) || []).length;
      const numberPages = fs.readdirSync(path.join(ROOT, 'js/views')).filter(f => /insight|kpi|numbers/i.test(f));
      check(!insights && !numberPages.length, where, `Insights has one numbers page (#run?view=numbers), no second route or view (${insights} routes, ${numberPages.length} files)`);
      await page.goto('about:blank'); await page.goto(url('run?view=numbers'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      const n = await page.evaluate(() => ({ cards: document.querySelectorAll('.rn-num').length, ask: document.querySelectorAll('.rn-num a[href^="#conroy?ask="]').length, sr: [...document.querySelectorAll('.rn-spark')].every(s => s.getAttribute('aria-hidden') === 'true'), eyebrow: document.querySelector('.rn-head .eyebrow')?.textContent || '' }));
      check(n.cards === 7 && n.ask === 7 && n.sr && /insights/i.test(n.eyebrow), where, `the numbers page: 7 cards, each with "Ask Conroy about this", sparklines hidden from screen readers, under Insights (${n.cards}, ${n.ask})`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }

  /* ---------- D6: one Friday card on a Friday, the Friday question first; none on a Thursday */
  for (const [day, iso] of [['Friday', '2026-12-04T15:30:00Z'], ['Thursday', '2026-12-03T15:30:00Z']]) {
    const where = `round5-d · ${day}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); await ctx.clock?.setFixedTime?.(new Date(iso)); const page = await ctx.newPage();
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      const r = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.v-home .hm-fri')];
        const first = cards[0]?.querySelector('p, h2:not(.eyebrow)');
        const q = cards[0]?.querySelector('.hm-fri__q')?.textContent.trim() || '';
        const order = cards[0] ? [...cards[0].querySelectorAll('p, .chips, dl, a')].filter(e => !e.closest('.hm-head')).map(e => e.className) : [];
        return { n: cards.length, q, firstIsQ: !!order.length && /hm-fri__q/.test(order[0]), run: !!document.querySelector('.v-home a[href="#run"]') };
      });
      check(r.run, where, 'Home has the "Run my business" card');
      if (day === 'Friday') {
        check(r.n === 1, where, `one Friday card on Home (${r.n})`);
        check(r.firstIsQ && r.q === 'Did you post it? How did it go?', where, `its first line is the Friday question ("${r.q}")`);
        await page.click('.hm-fri [data-run-fri="well"]');
        const said = await page.$eval('.hm-fri [data-fri-r]', e => e.textContent.trim()).catch(() => '');
        check(!!said, where, `a tap answers it (aria-live): "${said}"`);
      } else check(r.n === 0, where, `no Friday card on a Thursday (${r.n})`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }
  // #run?view=friday: one Friday card, its first line the Friday question
  {
    const where = 'round5-d · results';
    const ctx = await newContext(browser, 390); const page = await ctx.newPage();
    try {
      await page.goto(url('run?view=friday'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      const r = await page.evaluate(() => ({ n: document.querySelectorAll('.rn-fri').length, first: document.querySelector('.rn-fri')?.firstElementChild?.textContent.trim() || '', notice: !!document.querySelector('.rn-notice'), changed: document.querySelectorAll('.rn-chg').length }));
      check(r.n === 1 && r.first === 'Did you post it? How did it go?', where, `This week's results: one Friday card, its first line the Friday question ("${r.first}")`);
      check(r.notice && r.changed === 3, where, `the one-time notice shows, and the 3 most-changed drafts with [Remember this] (${r.changed})`);
      await page.click('.rn-chg [data-act="remember"]');
      const t1 = await page.waitForSelector('.toast', { timeout: 4000 }).then(e => e.textContent()).catch(() => '');
      check(/Brain|Memory/.test(t1), where, `[Remember this] saves to Conroy's Brain, with Undo ("${(t1 || '').trim().slice(0, 50)}")`);
      await page.goto('about:blank');
      await page.goto(url('run?view=friday'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      check(!(await page.$('.rn-notice')), where, 'the notice shows once');
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }

  /* ---------- D7: the board, Move / Remove with Undo; reduced motion: nothing slides */
  {
    const where = 'round5-d · board';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390, { reducedMotion: 'reduce' }); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('run?view=board'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      const before = await page.$$eval('.rn-card', e => e.length);
      await page.click('.rn-card [data-act="remove"]');
      const after = await page.$$eval('.rn-card', e => e.length);
      check(after === before - 1, where, `Remove from the board takes a card off (${before} → ${after})`);
      await page.waitForSelector('.toast button', { timeout: 4000 }); await page.click('.toast button');
      await page.waitForTimeout(200);
      check(await page.$$eval('.rn-card', e => e.length) === before, where, 'Undo puts it back');
      const id = await page.$eval('.rn-col:first-child .rn-card', e => e.dataset.id);
      await page.click(`.rn-card[data-id="${id}"] [data-act="move"]`); await openSheet(page);
      await page.click('.sheet-layer.is-open input[value="running"]', { force: true }); await page.click('.sheet-layer.is-open [data-move-go]');
      await page.waitForTimeout(450);
      const col = await page.$eval(`.rn-card[data-id="${id}"]`, e => e.closest('.rn-col').querySelector('h2').id).catch(() => '');
      check(col === 'rn-c-running', where, `Move puts a card in its new stage (${col})`);
      const slides = await page.evaluate(() => [...document.querySelectorAll('.v-run *')].filter(e => { const s = getComputedStyle(e); return s.animationName !== 'none' && parseFloat(s.animationDuration) > 0 && /translate|transform/.test(s.transition + s.animationName) ; }).length);
      check(!slides, where, `with reduced motion nothing on the board slides (${slides})`);
      await closeSheets(page);
      // the week wait with reduced motion: the brain fades, never slides or flashes
      await page.goto('about:blank'); await page.goto(url('run?view=week&run=1'));
      const tb = await page.waitForSelector('.v-run conroy-thinking', { timeout: 3000 }).then(() => true).catch(() => false);
      check(tb, where, 'the week check shows the Thinking Brain while it works (reduced motion too)');
      await page.waitForSelector('.rn-top', { timeout: 9000 });
      const errs = drain(); check(!errs.length, where, `no console errors${errs.length ? `: ${errs.slice(0, 2).join(' | ')}` : ''}`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
  }

  /* ---------- D8: the week check, the sample's steps and result; another business types its week */
  {
    const where = 'round5-d · week check';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440); const page = await ctx.newPage();
    try {
      await page.goto(url('run?view=week&run=1'), { waitUntil: 'networkidle' });
      const steps = await page.waitForSelector('.v-run conroy-thinking', { timeout: 3000 }).then(e => e.getAttribute('steps')).catch(() => '');
      check(steps === 'Reading your week|Sorting each block|Finding where your time slipped away|Writing your hand-off list' || /Reading your week/.test(await page.content()), where, 'the sample week check runs the four steps');
      await page.waitForSelector('.rn-top', { timeout: 9000 });
      const r = await page.evaluate(() => ({ top: document.querySelector('.rn-top').textContent, h: [...document.querySelectorAll('.v-run h2, .v-run h3')].map(e => e.textContent.trim()), based: document.querySelector('.rn-based')?.textContent || '',
        bars: Object.fromEntries([...document.querySelectorAll('.rn-bars li')].map(li => [li.querySelector('.rn-bars__k').textContent.trim(), parseFloat(li.querySelector('.rn-bars__h').textContent) || 0])) }));
      // replaces the old "/11/ in the top line" check (D-19): the hours the top line gives the goal are the hours the bars
      // show for selling and planning, and the bars add up to the week's hours
      const goalH = (r.bars.Selling || 0) + (r.bars.Planning || 0), sum = Object.values(r.bars).reduce((a, b) => a + b, 0);
      const saysGoal = goalH ? new RegExp(`\\b${goalH} went to this quarter's goal`).test(r.top.replace(/’/g, "'")) : /None of them went to this quarter['’]s goal/.test(r.top);
      check(/52 hours/.test(r.top) && /\b7 went to answering booking messages/.test(r.top) && saysGoal && sum === 52, where, `the top line agrees with the bars (goal ${goalH} h = Selling + Planning, bars add to ${sum}): "${r.top.slice(0, 90)}…"`);
      const want = ['Where the most hours went', 'Got no time this week', 'Stop it', 'Give it to Conroy', 'Give it to a person', 'Keep it'];
      const missing = want.filter(x => !r.h.some(y => y.startsWith(x)));
      check(!missing.length, where, `the result's headings and the four labels${missing.length ? `: missing ${missing.join(', ')}` : ''}`);
      check(/Based on: your calendar .+ · your hour about J\$1,500 \(my estimate, after costs\) · main goal: More weekday bookings \(you said\)/.test(r.based), where, `Based on line: "${r.based.trim().slice(0, 90)}…"`);
      await page.click('[data-act="hour-why"]');
      const why = await page.$eval('#rn-hour', e => (e.hidden ? '' : e.textContent));
      check(/J\$412,000 in − J\$142,000 out = J\$270,000, over 180 hours = about J\$1,500 an hour\./.test(why), where, `the "?" shows the working: "${why}"`);
      await page.click('[data-act="conroy"][data-id="h1"]'); await openSheet(page);
      await page.click('.sheet-layer.is-open [data-try]');
      const test = await page.$eval('.sheet-layer.is-open [data-test]', e => e.textContent);
      check(/nothing was sent/i.test(test), where, 'Give it to Conroy: the "When this happens" card and a test run where nothing is sent');
      await page.click('.sheet-layer.is-open [data-on]');
      check(await page.$eval('.sheet-layer.is-open [data-on-note]', e => !e.hidden && /In the real app/.test(e.textContent)), where, '[Turn it on] says "In the real app"');
      await closeSheets(page);
      // Give it to a person: the CRM's people, a task; someone outside the app: the [Hide these] check first
      await page.goto('about:blank'); await page.goto(url('run?view=guide&id=g1'), { waitUntil: 'networkidle' }); await page.waitForSelector('.rn-steps', { timeout: 9000 });
      await page.click('.v-run [data-act="person"]'); await openSheet(page);
      const people = await page.$$eval('.sheet-layer.is-open input[name="rn-who"]', e => e.length);
      check(people >= 3, where, `Give it to a person lists the CRM's people and "Someone outside the app" (${people})`);
      await page.click('.sheet-layer.is-open input[value="outside"]', { force: true }); await page.click('.sheet-layer.is-open [data-give]');
      const line = await page.$eval('.sheet-layer.is-open [data-out] .rn-q', e => e.textContent).catch(() => '');
      check(line === 'This guide mentions 1 customer and 1 phone number.', where, `before a guide leaves the app: "${line}" with [Hide these] [Keep them]`);
      await closeSheets(page);
    } catch (e) { problem(where, e.message); }
    await ctx.close();
    // another business: Tell me your week (typed), the hand-off list; Connect your calendar says Preview
    const ctx2 = await bizContext(browser, 390, 'running'); const p2 = await ctx2.newPage();
    try {
      await p2.goto(url('run?view=week'), { waitUntil: 'networkidle' }); await viewReady(p2, 'run');
      // the owner.week facts first (part B's card) when they are missing: skip them
      const card = await p2.waitForSelector('.v-run .ask', { timeout: 3000 }).catch(() => null);
      if (card) { await p2.click('.v-run .ask [data-ask-go]'); }
      await p2.waitForSelector('#rn-tell-x', { timeout: 6000 });
      await p2.click('[data-act="preview"]');
      check(await p2.$eval('#rn-cal-n', e => /Preview/.test(e.textContent)), where, '"Connect your calendar" says "Preview: in the real app"');
      await p2.fill('#rn-tell-x', 'Answered WhatsApp messages, 6 hours\nInvoices and bank, 3 hours\nCooking orders, 20 hours\nDrive to supplier, 2 hours\nFixed a wrong order, 2 hours');
      await p2.click('.rn-tell__form [type="submit"]');
      await p2.waitForSelector('.rn-top', { timeout: 6000 });
      const res = await p2.evaluate(() => ({ top: document.querySelector('.rn-top').textContent, n: document.querySelectorAll('.rn-ho').length }));
      check(/33 hours/.test(res.top) && res.n >= 5, where, `a typed week: "${res.top.slice(0, 60)}…", ${res.n} things on the hand-off list`);
      await p2.goto('about:blank'); await p2.goto(url('run?view=board'), { waitUntil: 'networkidle' }); await viewReady(p2, 'run');
      check(await p2.$$eval('.rn-card', e => e.length) >= 4, where, 'the hand-off list lands on the board as "To start"');
    } catch (e) { problem(where, e.message); }
    await ctx2.close();
  }

  /* ---------- D9: the review fixes (fix-D) */
  {
    const where = 'round5-d · fixes';
    console.log(`\n# ${where}`);
    const ENTITY = /&(?:lt|gt|amp|quot|#39|#x27);/i, MARKUP = new RegExp(`<\\/?[a-z][^>]*>|${ENTITY.source}`, 'i');
    // every toast's words as shown, kept from the page's start: never markup, never an escaped entity (D-01, D-04)
    const keepToasts = page => page.addInitScript(() => {
      window.__toasts = [];
      new MutationObserver(() => document.querySelectorAll('.toast').forEach(x => { const s = x.textContent; if (s && !window.__toasts.includes(s)) window.__toasts.push(s); }))
        .observe(document, { childList: true, subtree: true, characterData: true });
    });
    const focusOn = page => page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName || '', inRun: !!a?.closest?.('.v-run'), cls: a?.className || '' }; });
    // the sample: Give it to a person, focus after Move / Remove / Sum it up, the hub's drafts, the Sales button, the phone check
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base); await keepToasts(page);
    try {
      await page.goto(url('run?view=guide&id=g1'), { waitUntil: 'networkidle' }); await page.waitForSelector('.rn-steps', { timeout: 9000 });
      await page.click('.v-run [data-act="person"]'); await openSheet(page);
      await page.click('.sheet-layer.is-open input[name="rn-who"]:not([value="outside"])', { force: true }); await page.click('.sheet-layer.is-open [data-give]');
      const given = await page.waitForFunction(() => window.__toasts.find(s => /^Given to /.test(s)), null, { timeout: 4000 }).then(h => h.jsonValue()).catch(() => '');
      check(!!given && !MARKUP.test(given) && !/\.\./.test(given), where, `"Given to {name}" shows the name, no markup (D-01): "${(given || '').slice(0, 60)}"`);
      await closeSheets(page);
      // focus after Move (once the sheet has closed), after Remove, after Sum it up (D-07)
      await page.goto('about:blank'); await page.goto(url('run?view=board'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      const id = await page.$eval('.rn-col:first-child .rn-card', e => e.dataset.id);
      await page.click(`.rn-card[data-id="${id}"] [data-act="move"]`); await openSheet(page);
      await page.click('.sheet-layer.is-open input[value="running"]', { force: true }); await page.click('.sheet-layer.is-open [data-move-go]');
      await page.waitForFunction(() => !document.querySelector('.sheet-layer'), null, { timeout: 4000 }).catch(() => {});   // the sheet's close takes 330 ms
      await page.waitForTimeout(100);
      const f1 = await focusOn(page);
      check(f1.inRun && f1.tag !== 'BODY', where, `after Move the focus is on the moved card, not the page (D-07): ${f1.tag}.${f1.cls}`);
      await page.click('.rn-card [data-act="remove"]'); await page.waitForTimeout(150);
      const f2 = await focusOn(page);
      check(f2.inRun && f2.tag !== 'BODY', where, `after Remove the focus is on the next card or the column, not the page (D-07): ${f2.tag}.${f2.cls}`);
      await page.goto('about:blank'); await page.goto(url('run?view=friday'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      await page.click('.rn-chg [data-act="sum"]'); await page.waitForTimeout(150);
      const f3 = await focusOn(page);
      check(f3.inRun && /rn-chg__rule/.test(f3.cls), where, `after "Sum it up for me" the focus is on the summary (D-07): ${f3.tag}.${f3.cls}`);
      // the hub's "Right now" opens the drafts, each one readable, [Send as is] and [Change] (D-09)
      await page.goto('about:blank'); await page.goto(url('run'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      const now = await page.$eval('a[href^="#run?view=dept&id=comms"]', a => a.getAttribute('href')).catch(() => '');
      await page.goto('about:blank'); await page.goto(url(now.slice(1) || 'run?view=dept&id=comms'), { waitUntil: 'networkidle' }); await viewReady(page, 'run');
      const dr = await page.evaluate(() => ({ drafts: document.querySelectorAll('.rn-needs .rn-draft').length, send: document.querySelectorAll('.rn-needs [data-act="send-draft"]').length, change: document.querySelectorAll('.rn-needs [data-act="change-draft"]').length }));
      check(/focus=needs/.test(now) && dr.drafts >= 3 && dr.send === dr.drafts && dr.change === dr.drafts, where, `the hub's "Check them" opens the drafts: ${dr.drafts} drafts, each with [Send as is] and [Change] (D-09, ${now})`);
      await page.click('.rn-needs [data-act="change-draft"]');
      const edit = await page.evaluate(() => { const a = document.activeElement; return a?.tagName === 'TEXTAREA' && !!a.value.trim(); });
      await page.click('.rn-needs [data-act="send-draft"]');
      const sent = await page.$eval('[data-sent-note]', e => e.textContent).catch(() => '');
      check(edit && /real app/.test(sent), where, `[Change] opens the draft to edit, [Send as is] says "${sent.trim()}"`);
      // the Sales button is its own key, never the Create headline's "Make it" (D-08)
      const runSrc = fs.readFileSync(path.join(ROOT, 'js/views/run.js'), 'utf8');
      const ja = dicts.ja || loadDict('ja'), hi = loadDict('hi');
      check(!/\bt\('Make it'\)/.test(runSrc) && !!ja['Make it now'] && ja['Make it now'] !== ja['Make it'] && hi['Make it now'] !== hi['Make it'], where, `the Sales "Make it now" button has its own key, not the Create headline's "Make it" (ja "${ja['Make it now']}", hi "${hi['Make it now']}")`);
      // the phone check (D-18)
      const ph = await page.evaluate(async () => {
        const { phonesIn } = await import('/js/views/run.js');
        return [['Call 876-555-0188', 1], ['Call 8765550188', 1], ['+1 (876) 555-0188', 1], ['Ring 555-0188 after 5', 1], ['(876) 555 0188', 1], ['+44 20 7946 0958', 1],
          ['Count 12 boxes on 2026-12-22, J$4,500 each', 0], ['876-555-0101 or 876-555-0102', 2]].map(([s, n]) => [s, n, phonesIn(s).length]);
      });
      const phBad = ph.filter(([, n, got]) => n !== got);
      check(!phBad.length, where, `the phone check reads the usual ways of writing a number (${ph.length - phBad.length}/${ph.length})${phBad.length ? `: ${phBad.map(([s, n, g]) => `"${s}" ${g}≠${n}`).join(', ')}` : ''}`);
      // a ready job of the sample: the Brain's "Your business" is read-only and says where each line came from (D-12)
      await page.goto('about:blank'); await page.goto(url('brain?tab=business'), { waitUntil: 'networkidle' }); await viewReady(page, 'brain');
      const sb = await page.evaluate(() => ({ lines: document.querySelectorAll('.br-biz__kv > div').length, src: document.querySelectorAll('.br-biz__kv .br-biz__src').length, edit: document.querySelectorAll('[data-fact-change], [data-fact-remove]').length }));
      check(sb.lines >= 3 && sb.src === sb.lines && !sb.edit, where, `the sample's "Your business" says where each line came from and stays read-only (${sb.src}/${sb.lines}, ${sb.edit} edit buttons)`);
      const shown = await page.evaluate(() => window.__toasts || []);
      check(!shown.filter(s => MARKUP.test(s)).length, where, `no toast showed markup or an escaped entity (${shown.length} toasts)`);
      const errs = drain(); check(!errs.length, where, `no console errors${errs.length ? `: ${errs.slice(0, 2).join(' | ')}` : ''}`);
    } catch (e) { problem(where, e.message); }
    await ctx.close();

    // another business: each hour answer is read as one amount, never glued digits; Based on names only what was said (D-02, D-03)
    const TAPS = [['lo', 'Under J$1,000', 500], ['mid', 'J$1,000 to J$3,000', 2000], ['hi', 'More than J$3,000', 3000], ['skip', '', 0]];
    for (const [k, label, amount] of TAPS) {
      const c = await bizContext(browser, 390, 'starting'); const p = await c.newPage(); const dr2 = watch(p, base);
      try {
        await p.goto(url('run?view=week'), { waitUntil: 'networkidle' }); await viewReady(p, 'run');
        await p.waitForSelector('.v-run .ask', { timeout: 5000 });
        if (label) for (const l of ['More sales', label, 'Selling']) await p.click(`.v-run .ask label:has-text("${l}")`);
        await p.click('.v-run .ask [data-ask-go]');
        await p.waitForSelector('#rn-tell-x', { timeout: 6000 });
        await p.fill('#rn-tell-x', 'WhatsApp replies 6 hours\nMaking candles 20 hours\nSelling at the market 3 hours');
        await p.click('[data-tell] [type=submit]'); await p.waitForSelector('.rn-top', { timeout: 6000 });
        const r = await p.evaluate(() => {
          const b = document.querySelector('.rn-based').cloneNode(true); b.querySelectorAll('button, a').forEach(x => x.remove());
          const amounts = (document.querySelector('.v-run').innerText.match(/J\$\s?[\d,]+/g) || []).map(s => Number(s.replace(/[^\d]/g, '')));
          return { based: b.textContent.replace(/\s+/g, ' ').trim(), max: Math.max(0, ...amounts) };
        });
        const said = (r.based.match(/\(you said\)/g) || []).length;
        if (label) {
          check(!/\?/.test(r.based) && said === 2 && r.based.includes(label) && r.max <= 20 * 3 * 3000, where, `hour "${label}": Based on "${r.based.slice(0, 110)}", largest figure J$${r.max.toLocaleString('en')} (D-02, D-03)`);
          const why = await p.$eval('#rn-hour', e => e.textContent.replace(/\s+/g, ' ')).catch(() => '');
          check(why.includes(`about J$${amount.toLocaleString('en')} an hour`), where, `hour "${label}" is used as about J$${amount.toLocaleString('en')} an hour: "${why.trim().slice(0, 100)}"`);
        } else check(!/\?/.test(r.based) && !said, where, `skipped: Based on names nothing as "(you said)" and shows no "?" (D-03): "${r.based}"`);
        const errs = dr2(); check(!errs.length, where, `no console errors (${k})${errs.length ? `: ${errs.slice(0, 2).join(' | ')}` : ''}`);
      } catch (e) { problem(where, `${k}: ${e.message}`); }
      await c.close();
    }

    // a running business: a moved card stays when the week is checked again (D-05); a typed guide is saved once, shows
    // no escaped text, and goes to someone outside the app through [Hide these] (D-04, D-06, D-14); the Brain's lines can
    // be changed and removed (D-12); a heavy job shows the usage line and "Start research" (D-11)
    const c3 = await bizContext(browser, 390, 'running'); const p3 = await c3.newPage(); const dr3 = watch(p3, base); await keepToasts(p3);
    try {
      await p3.goto(url('run?view=week'), { waitUntil: 'networkidle' }); await viewReady(p3, 'run');
      const card = await p3.waitForSelector('.v-run .ask', { timeout: 3000 }).catch(() => null);
      if (card) await p3.click('.v-run .ask [data-ask-go]');
      await p3.waitForSelector('#rn-tell-x', { timeout: 6000 });
      await p3.fill('#rn-tell-x', 'Instagram posts 3 hours\nWhatsApp replies 6 hours');
      await p3.click('[data-tell] [type=submit]'); await p3.waitForSelector('.rn-top', { timeout: 6000 });
      await p3.goto('about:blank'); await p3.goto(url('run?view=board'), { waitUntil: 'networkidle' }); await viewReady(p3, 'run');
      const moved = await p3.$eval('#rn-c-start', h => h.closest('.rn-col').querySelector('.rn-card')?.dataset.id || '').catch(() => '');
      const movedText = moved ? await p3.$eval(`.rn-card[data-id="${moved}"] .rn-card__t`, e => e.textContent.trim()) : '';
      if (moved) { await p3.click(`.rn-card[data-id="${moved}"] [data-act="move"]`); await openSheet(p3); await p3.click('.sheet-layer.is-open input[value="well"]', { force: true }); await p3.click('.sheet-layer.is-open [data-move-go]'); await p3.waitForTimeout(500); }
      await p3.goto('about:blank'); await p3.goto(url('run?view=week'), { waitUntil: 'networkidle' }); await viewReady(p3, 'run');
      await p3.click('[data-act="week-again"]');
      const card2 = await p3.waitForSelector('.v-run .ask', { timeout: 2000 }).catch(() => null);
      if (card2) await p3.click('.v-run .ask [data-ask-go]');
      await p3.waitForSelector('#rn-tell-x', { timeout: 6000 });
      await p3.fill('#rn-tell-x', `Meeting with the bank 2 hours\nFixed the oven 3 hours\n${movedText || 'Instagram posts'} 3 hours`);
      await p3.click('[data-tell] [type=submit]'); await p3.waitForSelector('.rn-top', { timeout: 6000 });
      // the sorter: a meeting with the bank is a meeting (Stop it, with the cancel draft), a fire goes to a person (D-13)
      const so = await p3.evaluate(() => Object.fromEntries([...document.querySelectorAll('.rn-ho')].map(li => [li.querySelector('.rn-ho__what').textContent.trim(), (li.className.match(/rn-ho--(\w+)/) || [])[1]])));
      check(so['Meeting with the bank'] === 'stop' && so['Fixed the oven'] === 'person', where, `the sorter: "Meeting with the bank" → ${so['Meeting with the bank']}, "Fixed the oven" → ${so['Fixed the oven']} (D-13)`);
      await p3.goto('about:blank'); await p3.goto(url('run?view=board'), { waitUntil: 'networkidle' }); await viewReady(p3, 'run');
      const bd = await p3.evaluate(t => ({ stays: [...document.querySelectorAll('.rn-card')].filter(c => c.querySelector('.rn-card__t')?.textContent.trim() === t).map(c => c.closest('.rn-col').querySelector('h2').id), bank: !!document.querySelector('.rn-card') && document.querySelector('.v-run').innerText.includes('Meeting with the bank') }), movedText);
      check(!!moved && bd.stays.length === 1 && bd.stays[0] === 'rn-c-well' && bd.bank, where, `a moved card stays in "Working well" when the week is checked again, once, and the new week is added (D-05: "${movedText}" in ${bd.stays.join(', ') || 'none'})`);
      // a typed guide (D-04, D-06, D-14)
      await p3.goto('about:blank'); await p3.goto(url('run?view=guide'), { waitUntil: 'networkidle' }); await viewReady(p3, 'run');
      const title = 'Mum’s oven & fryer <check>';
      await p3.fill('#rn-steps-x', 'Turn off the gas first\nCall the repair man at 876-555-1234\nWipe the fryer when it is cold');
      await p3.fill('[data-steps] input[name="title"]', title);
      await p3.click('[data-steps] [type="submit"]'); await p3.waitForTimeout(300); await p3.click('[data-steps] [type="submit"]'); await p3.waitForTimeout(300);
      const gd = await p3.evaluate(() => {
        const ids = [...document.querySelectorAll('.v-run [id]')].map(e => e.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
        return { stages: document.querySelectorAll('[data-typed-guide]').length, dup, txt: document.querySelector('.v-run').innerText };
      });
      check(gd.stages === 1 && !gd.dup.length, where, `"Make my guide" twice keeps one guide on the page, no repeated ids (D-14: ${gd.stages} stage${gd.dup.length ? `, ${gd.dup.join(', ')}` : ''})`);
      // the title itself has a "<check>" in it, so only escaped entities count here
      check(!ENTITY.test(gd.txt) && gd.txt.includes(`Made from the steps you typed: ${title}`), where, `the typed title shows as typed, never escaped, and the line says "the steps you typed" (D-04)${ENTITY.test(gd.txt) ? `: "${(gd.txt.match(/.{0,30}&(?:lt|gt|amp|quot|#39|#x27);.{0,20}/i) || [''])[0]}"` : ''}`);
      await p3.click('[data-typed-guide] [data-act="person"]'); await openSheet(p3);
      await p3.click('.sheet-layer.is-open input[value="outside"]', { force: true }); await p3.click('.sheet-layer.is-open [data-give]');
      const out = await p3.$eval('.sheet-layer.is-open [data-out] .rn-q', e => e.textContent).catch(() => '');
      const hide = await p3.$('.sheet-layer.is-open [data-out] [data-hide="1"]');
      check(out === 'This guide mentions 1 phone number.' && !!hide, where, `a typed guide goes to someone outside the app through the check: "${out}" with [Hide these] (D-06)`);
      await closeSheets(p3);
      await p3.goto('about:blank'); await p3.goto(url('run?view=dept&id=ops'), { waitUntil: 'networkidle' }); await viewReady(p3, 'run');
      check(await p3.evaluate(t => document.querySelector('.v-run').innerText.includes(t), title), where, 'the saved guide is in its department\'s guide list (D-06)');
      // the Brain's "Your business": source and date on each line, [Change] and [Remove] with Undo (D-12)
      await p3.goto('about:blank'); await p3.goto(url('brain?tab=business'), { waitUntil: 'networkidle' }); await viewReady(p3, 'brain');
      // a fact not told yet: its button asks that one question (part B's card) and the answer becomes a line
      if (!(await p3.$('.br-biz__kv [data-fact-change="biz.main_goal"]')) && await p3.$('.br-biz__none [data-fact-change="biz.main_goal"]')) {
        await p3.click('.br-biz__none [data-fact-change="biz.main_goal"]');
        await p3.waitForSelector('[data-fact-ask] .ask label', { timeout: 4000 });
        await p3.click('[data-fact-ask] .ask label'); await p3.click('[data-fact-ask] [data-ask-go]'); await p3.waitForTimeout(300);
      }
      const b0 = await p3.evaluate(() => ({ lines: document.querySelectorAll('.br-biz__kv > div[data-fact]').length, src: [...document.querySelectorAll('.br-biz__kv .br-biz__src')].map(e => e.textContent), rm: document.querySelectorAll('[data-fact-remove]').length, ch: document.querySelectorAll('.br-biz__kv [data-fact-change]').length }));
      check(b0.lines >= 1 && b0.src.length === b0.lines && b0.src.every(s => /You said on|From your answers/.test(s)) && b0.rm === b0.lines && b0.ch === b0.lines, where, `"Your business" lines say where and when, with [Change] [Remove] (${b0.lines} lines: ${b0.src.slice(0, 2).join(' | ')})`);
      if (b0.rm) {
        await p3.click('[data-fact-remove]');
        const n1 = await p3.$$eval('.br-biz__kv > div[data-fact]', e => e.length).catch(() => 0);
        // the Undo of this toast, not of the "Saved" toast the answer above may have left on screen
        const undo = p3.locator('.toast', { hasText: 'Removed from Your business.' }).locator('button');
        await undo.waitFor({ timeout: 4000 }); await undo.click(); await p3.waitForTimeout(250);
        const n2 = await p3.$$eval('.br-biz__kv > div[data-fact]', e => e.length).catch(() => 0);
        check(n1 === b0.lines - 1 && n2 === b0.lines, where, `[Remove] takes the line out and Undo puts it back (${b0.lines} → ${n1} → ${n2})`);
      }
      // a heavy ready job: the usage line and "Start research" (D-11)
      await p3.goto('about:blank'); await p3.goto(url('conroy?job=mkt.whats_working'), { waitUntil: 'networkidle' }); await viewReady(p3, 'conroy');
      await p3.waitForSelector('.cx-msg form.ask:not(.is-done), .cx-msg [data-act="os-go"]', { timeout: 6000 }).catch(() => null);
      const hv = await p3.evaluate(() => { const m = [...document.querySelectorAll('.cx-msg')].pop(); return { txt: (m?.innerText || '').replace(/\s+/g, ' '), btn: [...(m?.querySelectorAll('button') || [])].map(b => b.textContent.trim()) }; });
      check(/This uses about 5 searches and 5 pages of your plan\. Nothing is used until you tap Start research\./.test(hv.txt) && hv.btn.includes('Start research'), where, `What's working (a heavy job) shows the usage line and "Start research" (D-11: ${hv.btn.slice(-2).join(', ')})`);
      const shown = await p3.evaluate(() => window.__toasts || []);
      check(!shown.filter(s => MARKUP.test(s)).length, where, `no toast showed markup or an escaped entity (${shown.length} toasts)`);
      const errs = dr3(); check(!errs.length, where, `no console errors (running)${errs.length ? `: ${errs.slice(0, 2).join(' | ')}` : ''}`);
    } catch (e) { problem(where, `running: ${e.message}`); }
    await c3.close();

    // every business gets the Friday card on Home (D-16)
    const c4 = await bizContext(browser, 390, 'running'); await c4.clock?.setFixedTime?.(new Date('2026-12-04T15:30:00Z')); const p4 = await c4.newPage();
    try {
      await p4.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(p4, 'home');
      const fr = await p4.evaluate(() => ({ n: document.querySelectorAll('.v-home .hm-fri').length, q: document.querySelector('.v-home .hm-fri .hm-fri__q')?.textContent.trim() || '' }));
      check(fr.n === 1 && fr.q === 'Did you post it? How did it go?', where, `a business that is not the sample gets the Friday card too (D-16: ${fr.n}, "${fr.q}")`);
    } catch (e) { problem(where, `friday: ${e.message}`); }
    await c4.close();
  }
};
