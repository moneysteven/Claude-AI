// tools/qa-plans.js · the owner's answers of 23 December 2026 (docs/OWNER-ANSWERS-2026-12-23-plans-storefront-browserbase.md;
// docs/CHANGES-2026-12-23.md "Owner's answers (23 December 2026)"): the plan names, the CRM without the Storefront, Judy
// Enterprise as the biggest plan, and Browserbase named to no customer. Run through tools/qa.js (node tools/qa.js
// --r2=plans; the full run includes it), which passes its helpers in, or on its own: node tools/qa-plans.js (it runs
// node tools/qa.js --r2=plans and exits with its code). CommonJS.
//
//   N1  the plans (content/plans.json): Teeny Plan US$25 (monthly only, rank 1), Javell Plan US$50 (8X, yearly US$45 a
//       month / US$540, rank 2, the plan with the cloud computer browser for My Employee), Sanja Plan US$110 (20X, US$105
//       / US$1,260, rank 3), Steven Plan US$230 (60X, US$225 / US$2,700, rank 4), then the CRM (5), Judy Team (6) and
//       Judy Enterprise (7, the highest); the allowances are the build plan's (and, when the real app's catalogue is on
//       this machine, equal its plans and plan_allowances rows); ranks are unique and in order
//   N2  Judy Enterprise includes every feature any other plan has (and every feature that is offered at all), keeps its
//       decided prices, and its one-line description says it is the biggest plan, for organisations that want every
//       feature of the other plans
//   N3  the CRM row has no Storefront (and says why); the Storefront is on the four individual plans and Judy Enterprise;
//       the features on every plan (the first money, the trading guide) are on every plan
//   N4  no "[Owner to fill in: plan name]", "[Owner to confirm: Java plan]" or "Java plan" anywhere a customer can see
//       (content/strings.en.json, the 19 dictionaries, content/app.json, plan names in content/plans.json, the text of
//       every route for the sample salon, a business without a CRM and a CRM-only business); no provider name
//       (Browserbase, Anchor) on any screen or in any string; the docs record Browserbase
//   N5  js/plans.js is built from content/plans.json (tools/build_plans.js --check) and is in the service worker's shell
//   N6  a CRM-only business: no Storefront door (sidebar at 1440, Home's quick actions, Library, Purchases, QR codes); #store
//       shows the short, kind screen with the plans that have the Storefront and their prices, the way back to the CRM and
//       Conroy, at 390 and 1440, and in Arabic with the plan names as written; the sign-up's plan step says the CRM plan
//       doesn't include the Storefront. A business without a CRM still has the Storefront (sidebar, quick action, #store)
//   N7  Conroy, offline: "Which plan has the Storefront?", "Which plan has the cloud computer browser?", "What's the biggest
//       plan?", "How much is the Java plan?" (Javell Plan), "How much is the Teenie plan?" (Teeny Plan) name the right
//       plans and prices; on a CRM-only business "Which plan has the Storefront?" says the CRM plan doesn't include it
//       and names the plans that do, smallest first, and no answer links to #store; "What plans are there?", "How much are
//       the plans?" and "Show me all the plans" list every plan, smallest first, with its price (the four individual
//       plans, the CRM, Judy Team, Judy Enterprise; the release check of 23 December 2026), and someone's own plans for
//       the day or a sales plan are not that question
//   N8  the prompt the Smart model gets (stubbed): PLANS carries the four plans, the Storefront rule and Judy Enterprise as
//       the biggest plan; a CRM-only business's prompt says it has no Storefront and its APP list leaves the Storefront out
//   N9  the words: every new string is in content/strings.en.json and all 19 dictionaries, keeps its placeholders and the
//       plan names, has no "free", "no cost", "AI", emoji or "Want me to"; Arabic is in Arabic letters
//   The review fixes (P1-P12, W-01-W-13): plurals ("Which plan has invoices?"), Teeny's add-ons equal the catalogue (Images
//   Plus +100), the undecided features never sold as Judy Enterprise only, the CRM's whole price and its price once the
//   cloud computer opens, "Your plan, CRM & Accounting, has it.", the preview notes, the Judy Enterprise line with its
//   minimum, the Whop sheet and the "Help me do this" line without the Storefront on a CRM-only business, the kind
//   screen's "Ask Conroy" in Spanish and Arabic, and the Arabic plan lines in their right order
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

if (require.main === module) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'qa.js'), '--r2=plans', ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status == null ? 1 : r.status);
}

const CODES = ['ar', 'de', 'es', 'fil', 'fr', 'hi', 'ht', 'it', 'ja', 'jam', 'ko', 'nl', 'pt', 'ru', 'sw', 'tr', 'vi', 'yo', 'zh'];
const loadDict = code => { const s = fs.readFileSync(path.join(ROOT, 'js/i18n', `${code}.js`), 'utf8'); return JSON.parse(s.slice(s.indexOf('export default ') + 15, s.lastIndexOf('}') + 1)); };
const TOKEN = /#[0-9a-fA-F]{6}\b|(?:[A-Z]{1,3}\$|[$€£¥])?\d(?:[\d,.:/-]*\d)?%?/g;
const norm = s => { let i = 0; return String(s).replace(/\s+/g, ' ').trim().replace(TOKEN, () => `{${i++}}`); };
const ROUTES = ['home', 'conroy', 'create', 'library', 'tools', 'invoice', 'money', 'card', 'qr', 'crm', 'autopost', 'notes', 'brain', 'purchases', 'store', 'health', 'run', 'account', 'my-data'];
const PLACEHOLDER = /\[Owner to fill in: plan name\]|\[Owner to confirm: Java plan\]|\bJava plan\b/i;
const PROVIDER = /Browserbase|\bAnchor (?:Browser|second)\b|Browser Use|Steel\.dev/;
const PLAN_NAMES = ['Teeny Plan', 'Javell Plan', 'Sanja Plan', 'Steven Plan', 'Judy Team', 'Judy Enterprise'];

// the owner's build plan (section 5.1) and the real app's catalogue (supabase/migrations/20261216000200_billing_usage.sql)
const WANT = {
  teeny: { rank: 1, name: 'Teeny Plan', price: 25, x: null, yearly: null, messages: 400, myEmployeeHours: 0, voiceMinutes: 90, imagesStandard: 225, videoSecondsStandard: 55, models3d: 3, editMinutes: 30, leads: 10, leadsWithSample: 0 },
  javell: { rank: 2, name: 'Javell Plan', price: 50, x: '8X', yearly: [45, 540], messages: 800, myEmployeeHours: 8, voiceMinutes: 150, imagesStandard: 320, videoSecondsStandard: 85, models3d: 3, editMinutes: 50, leads: 30, leadsWithSample: 5 },
  sanja: { rank: 3, name: 'Sanja Plan', price: 110, x: '20X', yearly: [105, 1260], messages: 2000, myEmployeeHours: 30, voiceMinutes: 240, imagesStandard: 680, videoSecondsStandard: 200, models3d: 11, editMinutes: 120, leads: 100, leadsWithSample: 25 },
  steven: { rank: 4, name: 'Steven Plan', price: 230, x: '60X', yearly: [225, 2700], messages: 6000, myEmployeeHours: 60, voiceMinutes: 420, imagesStandard: 1400, videoSecondsStandard: 400, models3d: 22, editMinutes: 200, leads: 300, leadsWithSample: 100 },
};
const METER = { messages: 'messages', employee_minutes: 'myEmployeeHours', voice_minutes: 'voiceMinutes', images_standard: 'imagesStandard', video_seconds_standard: 'videoSecondsStandard',
  models_3d: 'models3d', edit_minutes: 'editMinutes', leads: 'leads', leads_with_sample: 'leadsWithSample' };
const REAL_SQL = '/home/user/meet-conroy/supabase/migrations/20261216000200_billing_usage.sql';   // read only

// the new strings of the owner's answers (word for word; each in content/strings.en.json and all 19 dictionaries)
const NEW = [
  "The CRM plan doesn't include the Storefront.", "The CRM plan doesn't include the Storefront", 'The Storefront comes with {plans}.', 'The smallest of them is {plan}, at {price} a month.',
  'The smallest plan that has it is {plan}, at {price} a month.', "The smallest plan that has it is {plan}, at {price} a month. It isn't ready yet.",
  "The smallest plan that has it is {plan}, at {price} a month. It isn't ready yet: it's planned for the real app.",
  "The smallest plan with the cloud computer browser for My Employee is {plan}, at {price} a month. It isn't ready yet: it's planned for the real app.",
  "The cloud computer for tax websites comes with {plan}, at {price} a month. It isn't open yet: it's planned for the real app.",
  'The biggest plan is {plan}. It is for organisations that want every feature of the other plans inside their organisation, with Meet Conroy and the CRM for each person.',
  'That comes with {plan}.', "That comes with {plan}. It isn't ready yet: it's planned for the real app.", 'That comes with every plan.', "That isn't on any Meet Conroy plan.",
  'The plans for one business owner, a month each: {list}.', '{plan} is {price} a month, with {messages} messages a month ({x}).', '{plan} is {price} a month, with {messages} messages a month.',
  "It has {hours} hours a month of My Employee live work on the cloud computer browser. That isn't ready yet: it's planned for the real app.", 'It has My Employee drafts. Live work starts on {next}.',
  'Paid yearly, it is {month} a month, or {year} for the year.', '{plan} is monthly only.', '{plan} is {price} a month.', "Meet Conroy doesn't have a plan by that name, so I won't guess a price.",
  'You can see your own plan in Account › Plan.', 'Open it', 'Which plan has the Storefront?', '{org} a month, plus {person} a month for each person, from {min} people',
  'Your CRM keeps your customers, invoices and books. The Storefront, for selling online, comes with these plans:',
  'I’ll build you a modern website. The website maker is on its way to the app.', 'Sell it on WhatsApp and social media first: no shop rent.', 'From your bank or your card provider.', 'Paste a payment link first.',
  // the review fixes
  'Sell with your own Checkout Page, payment links, QR codes and "Pay now" buttons.', 'Do it on your phone first: WhatsApp, your Status and your Storefront link.', 'Do it on your phone first: WhatsApp and your Status.',
  'Your plan, {plan}, has it.', "Your plan, {plan}, has it. It isn't ready yet: it's planned for the real app.", "Your plan, {plan}, has it. It isn't ready yet.",
  "That isn't ready yet: it's planned for the real app. Which plans include it isn't set yet.", "That isn't ready yet. Which plans include it isn't set yet.", "You can use it here. Which plans include it isn't set yet.",
  'In this preview, nothing is really posted.', "In this preview, you can set up products, but it can't take payments yet.", "In this preview, everything stays on this device, and the real app's server will enforce who sees what.",
  'In this preview, nothing is charged; billing runs in the real app.', 'In this preview, it uses sample data only, and nothing is connected.', 'In this preview, it uses the sample week or a week you type; calendars connect in the real app.',
  'In this preview, the board is kept on this device.', 'In this preview, “Book my week” waits for the real app.', 'In this preview, the Quick guide is made on this device.',
  'In this preview, the test run sends nothing; turning it on is in the real app.', 'In this preview, the task goes into the CRM on this device.', "In this preview, the results are a sample, and ready jobs open Conroy's question card.",
  'In this preview, the results are a sample.', 'In this preview, the numbers are a sample.', 'In this preview, the PDFs are samples.',
  // the release check: every plan, smallest first ("What plans are there?")
  'Judy Team is {standard} or {premium} a seat a month, for {min} to {max} people, without the CRM.',
];
// strings the review fixes retired: gone from content/strings.en.json and every dictionary
const RETIRED = ['It comes with {plan}.', '{org} a month, plus {person} for each person', 'Your CRM keeps your customers, invoices and accounts. The Storefront, for selling online, comes with these plans:',
  'The biggest plan is {plan}. It is for organisations that want every feature of the other plans inside the organisation, with Meet Conroy and the CRM for each person.',
  'Do it on your phone first: WhatsApp, your Status and your Storefront link cost nothing extra.'];
// Teeny Plan's add-ons: the build plan (5.4, items 34 and 37) and the real app's add_on_catalogue (review P2: Images Plus is +100)
const ADDONS = { 'my-employee-starter': { code: 'employee_starter', amount: 15, grants: { myEmployeeMinutes: 240 }, meter: 'employee_minutes' },
  'voice-plus': { code: 'voice_plus', amount: 7, grants: { voiceMinutes: 60 }, meter: 'voice_minutes' },
  'video-plus': { code: 'video_plus', amount: 6, grants: { videoSecondsStandard: 30 }, meter: 'video_seconds_standard' },
  'images-plus': { code: 'images_plus', amount: 3, grants: { imagesStandard: 100 }, meter: 'images_standard' } };

module.exports = async function plans(h) {
  const { browser, url, check, problem, newContext, bizContext, watch, base, viewReady } = h;
  const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/plans.json'), 'utf8'));
  const row = id => P.plans.find(p => p.id === id) || {};
  const ids = P.features.map(f => f.id);

  /* ---------- N1–N5: the file, the docs, the strings */
  {
    const where = 'plans · the plans file';
    console.log(`\n# ${where}`);
    const bad = [];
    for (const [id, w] of Object.entries(WANT)) {
      const p = row(id), a = p.allowances || {};
      if (p.name !== w.name || p.rank !== w.rank || p.family !== 'individual') bad.push(`${id}: ${p.name} rank ${p.rank}`);
      if (p.price?.amount !== w.price || p.price?.currency !== 'USD' || p.price?.per !== 'month' || p.price?.unit !== 'account') bad.push(`${id}: price ${JSON.stringify(p.price)}`);
      if ((p.x || null) !== w.x) bad.push(`${id}: x ${p.x}`);
      if (w.yearly ? !(p.yearly?.offered === true && p.yearly.perMonth === w.yearly[0] && p.yearly.perYear === w.yearly[1] && w.yearly[1] === (w.price - 5) * 12) : p.yearly?.offered !== false) bad.push(`${id}: yearly ${JSON.stringify(p.yearly)}`);
      for (const k of Object.keys(w).filter(k => !['rank', 'name', 'price', 'x', 'yearly'].includes(k))) if (a[k] !== w[k]) bad.push(`${id}: ${k} ${a[k]} (build plan ${w[k]})`);
      if (!p.limits || !p.limits.messages || !p.blurb || !(p.ownerToFill || []).some(x => /Owner to approve: item 107/.test(x))) bad.push(`${id}: limits, blurb or the item 107 note missing`);
    }
    check(!bad.length, where, bad.length ? `the individual plans: ${bad.slice(0, 6).join(' | ')}` : 'Teeny Plan US$25 (monthly only), Javell Plan US$50 (8X; yearly US$45 / US$540), Sanja Plan US$110 (20X; US$105 / US$1,260), Steven Plan US$230 (60X; US$225 / US$2,700), ranks 1 to 4, with the build plan\'s allowances (messages 400 / 800 / 2,000 / 6,000; My Employee 0 / 8 / 30 / 60 hours; voice 90 / 150 / 240 / 420 …)');
    // the real app's catalogue, read only, when it is on this machine
    if (fs.existsSync(REAL_SQL)) {
      const sql = fs.readFileSync(REAL_SQL, 'utf8'), miss = [];
      for (const [id, w] of Object.entries(WANT)) {
        const m = sql.match(new RegExp(`\\('${id}',\\s*'([^']+)',\\s*'individual',\\s*(\\d+),\\s*(null|\\d+),[^\\n]*?'(none|\\d+X)'`));
        if (!m || m[1] !== w.name || Number(m[2]) !== w.price * 100 || (w.yearly ? Number(m[3]) !== w.yearly[1] * 100 : m[3] !== 'null') || (m[4] === 'none' ? null : m[4]) !== w.x) miss.push(`${id} plans row`);
        for (const [meter, k] of Object.entries(METER)) {
          const am = sql.match(new RegExp(`\\('${id}', '${meter}', (\\d+)\\)`)); const want = k === 'myEmployeeHours' ? w[k] * 60 : w[k];
          if (!am || Number(am[1]) !== want) miss.push(`${id} ${meter} ${am ? am[1] : 'none'} (want ${want})`);
        }
      }
      check(!miss.length, where, miss.length ? `the real app's catalogue differs: ${miss.slice(0, 6).join(' | ')}` : 'the four plans equal the real app\'s catalogue (plans rows: names, monthly and yearly cents, X labels; plan_allowances: 9 meters each)');
      const amiss = [];
      for (const [id, w] of Object.entries(ADDONS)) {
        const m = sql.match(new RegExp(`\\('${w.code}',\\s*'teeny_add_on',\\s*'[^']+',\\s*(\\d+),\\s*\\d+,\\s*\\d+,\\s*true,\\s*'(\\{[^']*\\})'`));
        const g = m ? JSON.parse(m[2]) : {}, k = Object.keys(w.grants)[0];
        if (!m || Number(m[1]) !== w.amount * 100 || g[w.meter] !== w.grants[k] || Object.keys(g).length !== 1) amiss.push(`${w.code} ${m ? `${m[1]} ${m[2]}` : 'none'}`);
      }
      check(!amiss.length, where, amiss.length ? `Teeny Plan's add-ons differ from the catalogue: ${amiss.join(' | ')}` : 'Teeny Plan\'s four add-ons equal the real app\'s add_on_catalogue: employee_starter 240 minutes / 1500 cents, voice_plus 60 / 700, video_plus 30 / 600, images_plus 100 / 300 (review P2)');
    } else console.log('  · the real app\'s catalogue is not on this machine: its cross-check is skipped');
    {
      const ad = row('teeny').addOns || [], bad2 = [];
      for (const [id, w] of Object.entries(ADDONS)) {
        const a = ad.find(x => x.id === id) || {}, k = Object.keys(w.grants)[0], n = w.grants[k];
        const said = k === 'myEmployeeMinutes' ? `${n / 60} hours` : String(n);
        if (a.amount !== w.amount || a.per !== 'month' || JSON.stringify(a.grants) !== JSON.stringify(w.grants) || !String(a.label || '').includes(said)) bad2.push(`${id}: ${a.label} US$${a.amount} ${JSON.stringify(a.grants)}`);
      }
      const img = ad.find(x => x.id === 'images-plus') || {};
      check(ad.length === 4 && !bad2.length && /Owner to approve: item 107/.test(img.ownerToFill || '') && !/250 more images/.test(JSON.stringify(P)), where, bad2.length || ad.length !== 4 ? `Teeny Plan's add-ons: ${bad2.join(' | ') || `${ad.length} add-ons`}` : 'Teeny Plan\'s add-ons: My Employee Starter (4 hours) US$15, Voice Plus (60) US$7, Video Plus (30 s) US$6, Images Plus (100 more images) US$3 with "[Owner to approve: item 107 allowances]"; nowhere "250 more images" (review P2)');
      // P9: every individual blurb that names My Employee hours says they are planned for the real app
      const noPlanned = P.plans.filter(p => p.family === 'individual' && /My Employee/.test(p.blurb || '') && /\d+ (?:My Employee )?hours/.test(p.blurb || '') && !/planned for the real app/.test(p.blurb || '')).map(p => p.id);
      check(!noPlanned.length, where, noPlanned.length ? `blurbs with My Employee hours and no "planned for the real app": ${noPlanned.join(', ')}` : 'every individual blurb with My Employee hours says "planned for the real app" (review P9)');
      // P3: the features only Judy Enterprise lists are the owner's undecided ones (never "Judy Enterprise only")
      const below = new Set(P.plans.filter(p => p.id !== 'enterprise').flatMap(p => p.includes || []));
      const only = (row('enterprise').includes || []).filter(id => !below.has(id)).sort(), und = [...((P.individual || {}).undecided || [])].sort();
      const ownerSays = P.plans.filter(p => p.family === 'individual').every(p => (p.ownerToFill || []).some(x => /Vault, the private backup of the Vault, more than one business and the Round 5 features/.test(x)));
      check(only.length && JSON.stringify(only) === JSON.stringify(und) && und.every(id => ids.includes(id)) && ownerSays, where, JSON.stringify(only) !== JSON.stringify(und) ? `individual.undecided (${und.join(', ')}) is not the list only Judy Enterprise has (${only.join(', ')})` : `individual.undecided lists the ${und.length} features only Judy Enterprise lists (the Vault, its backup, more than one business, the Round 5 features), each individual plan says the owner has not placed them (review P3)`);
    }
    const ranks = P.plans.map(p => p.rank);
    const order = JSON.stringify(P.plans.slice().sort((a, b) => a.rank - b.rank).map(p => p.id));
    check(new Set(ranks).size === ranks.length && order === JSON.stringify(['teeny', 'javell', 'sanja', 'steven', 'crm', 'judy-team', 'enterprise'])
      && row('enterprise').rank === Math.max(...ranks) && !P.plans.some(p => /^\[|Owner to/.test(p.name || '')), where, `the ranks are unique and in order: ${order} (Judy Enterprise highest); every plan has its real name`);
    // N2 Judy Enterprise
    const en = row('enterprise'), others = new Set(P.plans.filter(p => p.id !== 'enterprise').flatMap(p => p.includes || []));
    const offered = P.features.filter(f => f.status !== 'not-offered').map(f => f.id);
    const lack = [...others, ...offered].filter(id => !(en.includes || []).includes(id));
    const unknown = P.plans.flatMap(p => (p.includes || []).filter(id => !ids.includes(id)).map(id => `${p.id}:${id}`));
    check(!lack.length && !unknown.length && en.price?.amount === 400 && en.perPerson?.amount === 25 && en.minPeople === 10 && en.biggest === true
      && /^The biggest plan: for organisations that want every feature of the other plans inside their organisation\./.test(en.blurb || ''), where,
      lack.length || unknown.length ? `Judy Enterprise lacks ${lack.join(', ')}${unknown.length ? `; unknown feature ids ${unknown.join(', ')}` : ''}` : `Judy Enterprise includes all ${(en.includes || []).length} features any plan has (every one offered), keeps US$400 + US$25 a person from 10 people, and says "The biggest plan: for organisations that want every feature of the other plans inside their organisation."`);
    // N3 the Storefront and the features on every plan
    const sf = P.plans.filter(p => (p.includes || []).includes('storefront')).map(p => p.id);
    const every = P.features.filter(f => f.everyPlan).map(f => f.id), missEvery = P.plans.flatMap(p => every.filter(id => !(p.includes || []).includes(id)).map(id => `${p.id}:${id}`));
    check(!(row('crm').includes || []).includes('storefront') && row('crm').storefront === false && /No Storefront/.test(row('crm').notes || '') && !(row('crm').ownerToFill || []).some(x => /Storefront/.test(x))
      && JSON.stringify(sf) === JSON.stringify(['teeny', 'javell', 'sanja', 'steven', 'enterprise']) && !missEvery.length, where,
      `the CRM row has no Storefront (and says so); the Storefront is on ${sf.join(', ')}; the first money and the trading guide are on every plan${missEvery.length ? ` (missing: ${missEvery.join(', ')})` : ''}`);
    const browser1 = P.plans.filter(p => (p.includes || []).includes('ai-browser')).sort((a, b) => a.rank - b.rank)[0];
    check(browser1 && browser1.id === 'javell' && !(row('teeny').includes || []).includes('ai-browser'), where, `the smallest plan with the cloud computer browser for My Employee is ${browser1 && browser1.name} (the "Java plan" of the dictation), not Teeny Plan`);
    // the words in the file: no "AI", no "free" or "no cost", plan names as proper nouns
    const words = [];
    const walk = (k, v) => { if (typeof v === 'string') { if (/\bAI\b/.test(v) && /^(?:label|blurb|name)$/.test(k)) words.push(`${k}: ${v.slice(0, 50)}`); if (/\bfree\b|\bno cost\b|complimentary/i.test(v)) words.push(`"free": ${v.slice(0, 50)}`); }
      else if (Array.isArray(v)) v.forEach(x => walk(k, x)); else if (v && typeof v === 'object') Object.entries(v).forEach(([k2, x]) => walk(k2, x)); };
    walk('', P);
    check(!words.length, where, words.length ? `word rules in content/plans.json: ${words.slice(0, 4).join(' | ')}` : 'content/plans.json: no "AI" in a label, blurb or name, and no "free", "no cost" or "complimentary"');
    const how = (P.howToFill || []).join(' ');
    const sfRule = P.fixed?.storefront?.rule || '', jt = row('judy-team');
    check(!/plan-1 and plan-2|ids plan-1/.test(how) && !/every plan except the CRM/.test(how) && /on the four individual plans and Judy Enterprise, never on the CRM/.test(how) && /Judy Team's features are still \[Owner to confirm\]/.test(how)
      && /the four individual plans and Judy Enterprise, never on the CRM/.test(sfRule) && !/^The same on every plan;/.test(sfRule) && !(jt.includes || []).includes('storefront') && (jt.ownerToFill || []).some(x => /Owner to confirm: the features of Judy Team/.test(x))
      && /Judy Enterprise is the biggest plan/.test(how) && !/never names a plan or price for it/.test(how) && /individual\.undecided/.test(how) && /never gives the Judy Enterprise price as the way to get it/i.test(how)
      && /Teeny Plan, Javell Plan, Sanja Plan and Steven Plan/.test(P.about || ''), where, 'about, howToFill and the fixed Storefront rule agree: the Storefront on the four individual plans and Judy Enterprise, never on the CRM, Judy Team\'s features still [Owner to confirm] (review P7); Judy Enterprise the biggest; the undecided features never sold as Judy Enterprise only; no placeholder ids');
    // N5 js/plans.js
    const bp = require('child_process').spawnSync(process.execPath, [path.join(ROOT, 'tools/build_plans.js'), '--check'], { encoding: 'utf8' });
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    check(bp.status === 0 && /'js\/plans\.js'/.test(sw), where, bp.status === 0 ? 'js/plans.js is built from content/plans.json (build_plans --check) and is in the service worker\'s shell' : `js/plans.js: ${(bp.stdout || '').trim()}`);
  }
  {
    const where = 'plans · placeholders, provider, words';
    console.log(`\n# ${where}`);
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/strings.en.json'), 'utf8')), enKeys = new Set(en);
    const dicts = Object.fromEntries(CODES.map(c => [c, loadDict(c)]));
    const hits = [];
    const scan = (label, s) => { if (PLACEHOLDER.test(s)) hits.push(`${label}: "${String(s).slice(0, 60)}"`); if (PROVIDER.test(s)) hits.push(`${label} names a provider: "${String(s).slice(0, 60)}"`); };
    en.forEach(s => scan('strings.en.json', s));
    for (const c of CODES) for (const [k, v] of Object.entries(dicts[c])) { scan(`${c} key`, k); scan(c, v); }
    const walk = (label, v) => { if (typeof v === 'string') scan(label, v); else if (Array.isArray(v)) v.forEach(x => walk(label, x)); else if (v && typeof v === 'object') Object.values(v).forEach(x => walk(label, x)); };
    walk('app.json', JSON.parse(fs.readFileSync(path.join(ROOT, 'content/app.json'), 'utf8')));
    P.plans.forEach(p => scan('plans.json name', p.name));
    // the views and the shell: no provider name in any HTML they write (comments included)
    for (const f of ['index.html', ...fs.readdirSync(path.join(ROOT, 'js/views')).map(f => `js/views/${f}`)]) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      const html = [...src.matchAll(/`((?:[^`\\]|\\.)*)`/g)].map(m => m[1]).concat(f.endsWith('.html') ? [src] : []);
      html.forEach(s => { if (PROVIDER.test(s)) hits.push(`${f} writes a provider name`); });
    }
    check(!hits.length, where, hits.length ? `${[...new Set(hits)].slice(0, 6).join(' | ')}` : 'no "[Owner to fill in: plan name]", "[Owner to confirm: Java plan]" or "Java plan", and no provider name, in strings.en.json, the 19 dictionaries, app.json, the plan names or any markup the app writes');
    const docs = ['docs/OWNER-ANSWERS-2026-12-23-plans-storefront-browserbase.md', 'docs/CHANGES-2026-12-23.md'].map(f => fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '');
    check(docs.every(d => /browserbase/i.test(d)) && /## Owner's answers \(23 December 2026\)/.test(docs[1]) && /Browserbase/.test(P.features.find(f => f.id === 'cloud-computer')?.note || ''), where,
      'the docs record Browserbase as the cloud computer provider (the owner\'s answers file, CHANGES-2026-12-23.md "Owner\'s answers (23 December 2026)", the plans file\'s cloud-computer note)');
    // N9 the new strings
    const missing = NEW.filter(s => !enKeys.has(norm(s)));
    check(!missing.length, where, missing.length ? `not in content/strings.en.json: ${missing.slice(0, 4).map(s => `"${s.slice(0, 50)}"`).join(', ')}` : `all ${NEW.length} new strings are in content/strings.en.json`);
    const noTr = [], ph = [], names = [];
    for (const s of NEW) for (const c of CODES) {
      const v = dicts[c][norm(s)];
      if (!v || !String(v).trim()) { noTr.push(`${c}: "${s.slice(0, 40)}"`); continue; }
      const want = (norm(s).match(/\{\w+\}/g) || []).sort().join(), got = (String(v).match(/\{\w+\}/g) || []).sort().join();
      if (want !== got) ph.push(`${c}: "${s.slice(0, 30)}" ${got}`);
      for (const n of [...PLAN_NAMES, 'My Employee']) if (s.includes(n) && !String(v).includes(n) && !(n === 'My Employee')) names.push(`${c}: ${n}`);
    }
    check(!noTr.length && !ph.length && !names.length, where, noTr.length || ph.length || names.length ? `translations: ${[...noTr, ...ph, ...names].slice(0, 6).join(' | ')}` : `every new string is translated in all ${CODES.length} languages with its placeholders ({plan}, {plans}, {price} …), so plan names stay as written`);
    const left = RETIRED.filter(s => enKeys.has(norm(s)) || CODES.some(c => norm(s) in dicts[c]));
    check(!left.length, where, left.length ? `retired strings still present: ${left.map(s => `"${s.slice(0, 40)}"`).join(', ')}` : `the ${RETIRED.length} retired strings ("It comes with {plan}.", the old Judy Enterprise line, "…invoices and accounts…", "…cost nothing extra.") are gone from strings.en.json and every dictionary`);
    // W-04, W-09, W-13: the fixed translations
    const fx = [[dicts.tr["The biggest plan is {plan}. It is for organisations that want every feature of the other plans inside their organisation, with Meet Conroy and the CRM for each person."], /verilir\.$/],
      [dicts.tr['{plan} is {price} a month, with {messages} messages a month ({x}).'], /mesaj içerir \(\{x\}\)\.$/], [dicts.tr['{plan} is {price} a month, with {messages} messages a month.'], /mesaj içerir\.$/],
      [dicts.sw['The smallest of them is {plan}, at {price} a month.'], /kati ya hivyo/], [dicts.jam['Open it'], /^Open it$/], [dicts.jam['Paste a payment link first.'], /first\.$/]];
    const fxBad = fx.filter(([v, re]) => !re.test(v || '')).map(([v]) => v);
    check(!fxBad.length, where, fxBad.length ? `fixed translations: ${fxBad.join(' | ')}` : 'Turkish ends its plan lines with a verb ("…verilir.", "…mesaj içerir."), Swahili says "kati ya hivyo", Patois says "Open it" and "Paste a payment link first." (reviews W-04, W-09, W-13)');
    const BAD = /\bfree\b|\bno cost\b|\bAI\b|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, OFFER = /\b(?:want me to|would you like me to)\b/i;
    const badWords = NEW.filter(s => BAD.test(s) || OFFER.test(s));
    const arOk = NEW.filter(s => /\p{L}{4}/u.test(s.replace(/\{\w+\}/g, ''))).every(s => /[\u0600-\u06FF]/.test(dicts.ar[norm(s)] || ''));
    const jamSame = NEW.filter(s => /\p{L}{4}/u.test(s) && dicts.jam[norm(s)] === norm(s));
    check(!badWords.length && arOk && jamSame.length <= 2, where, badWords.length ? `word rules: ${badWords.join(' | ')}` : `no "free", "no cost", "AI", emoji or "Want me to"; Arabic in Arabic letters; Jamaican Patois has its own words (${NEW.length - jamSame.length} of ${NEW.length} differ)`);
  }

  /* ---------- N6: the Storefront door, a business without a CRM and a CRM-only business */
  const addCrm = async page => page.evaluate(async () => {
    const b = await import('/js/business.js'), c = await import('/js/crm.js');
    const p = b.add({ kind: 'crm', name: 'QA Books Ltd', nameFrom: 'owner', stage: 'running', owner: 'Dana', country: 'JM', currency: 'JMD' });
    c.create({ businessId: p.id, company: 'QA Books Ltd', owner: { name: 'Dana Brown', email: 'dana@example.com' }, departments: [{ name: 'Accounting', seats: 1 }], clientCompanies: 0 });
    b.setActive(p.id); return p.id;
  });
  const storeDoors = page => page.evaluate(() => {
    const vis = el => !!el && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
    return [...document.querySelectorAll('a[href^="#store"]')].filter(vis).map(a => `${a.closest('#view') ? 'view' : a.closest('.sidebar') ? 'sidebar' : 'shell'}: ${a.textContent.trim().slice(0, 40)}`);
  });
  for (const w of [390, 1440]) {
    const where = `plans · the Storefront door @${w}`;
    console.log(`\n# ${where}`);
    const ctx = await bizContext(browser, w, 'running'); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      // a business without a CRM: unchanged
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      const plain = { home: await storeDoors(page) };
      await page.goto(url('store'), { waitUntil: 'domcontentloaded' }); await viewReady(page, 'store');
      plain.store = await page.evaluate(() => ({ none: !!document.querySelector('#view [data-no-store]'), hero: !!document.querySelector('#view .st-hero'), add: !!document.querySelector('#view [data-add]') }));
      check(plain.home.some(x => /^view: Storefront/.test(x)) && (w < 1024 || plain.home.some(x => /^sidebar/.test(x))) && !plain.store.none && plain.store.hero && plain.store.add, where,
        `a business without a CRM keeps the Storefront: ${plain.home.join(', ')}; #store opens it ("Add a product")`);
      // a CRM-only business
      await addCrm(page);
      const doors = {};
      for (const r of ['home', 'library', 'purchases', 'qr', 'crm', 'tools', 'money', 'account']) {
        await page.goto(url(r), { waitUntil: 'domcontentloaded' }); await viewReady(page, r, 8000).catch(() => {}); await page.waitForTimeout(150);
        if (r === 'qr') await page.click('#view .qr-type[data-kind="payment"]', { timeout: 1500 }).catch(() => {});
        const d = await storeDoors(page); if (d.length) doors[r] = d;
      }
      check(!Object.keys(doors).length, where, Object.keys(doors).length ? `a CRM-only business still sees a Storefront door: ${Object.entries(doors).map(([r, d]) => `#${r} ${d.join(', ')}`).join(' | ')}` : 'a CRM-only business sees no Storefront door: not in the sidebar, Home, Library, Purchases, QR codes, CRM, Tools, Money or Account');
      await page.goto(url('store'), { waitUntil: 'domcontentloaded' }); await viewReady(page, 'store');
      const s = await page.evaluate(() => {
        const v = document.querySelector('#view'), box = v.querySelector('[data-no-store]');
        return { box: !!box, h: box?.querySelector('h1')?.textContent.trim(), lede: box?.querySelector('.st-none__lede')?.textContent.trim(), lines: [...(box?.querySelectorAll('.st-none__plans li') || [])].map(li => li.innerText.replace(/\s+/g, ' ').trim()),
          links: [...(box?.querySelectorAll('a') || [])].map(a => a.getAttribute('href')), shop: !!v.querySelector('.st-hero, [data-add]'), sw: document.documentElement.scrollWidth,
          title: document.title };
      });
      const wantLines = ['Teeny Plan · US$25 a month', 'Javell Plan · US$50 a month', 'Sanja Plan · US$110 a month', 'Steven Plan · US$230 a month', 'Judy Enterprise · US$400 a month, plus US$25 a month for each person, from 10 people'];
      check(s.box && s.h === "The CRM plan doesn't include the Storefront" && JSON.stringify(s.lines) === JSON.stringify(wantLines) && !s.shop && s.links[0] === '#crm'
        && s.lede === 'Your CRM keeps your customers, invoices and books. The Storefront, for selling online, comes with these plans:'
        && /^#conroy\?ask=Which%20plan%20has%20the%20Storefront%3F&send=1$/.test(s.links[1] || '') && s.sw <= w, where,
        `#store on a CRM-only business: "${s.h}", ${s.lines.join(' / ')}; Open CRM & Accounting and Ask Conroy; no products, nothing sideways (${s.sw} px)`);
      if (w === 390) {
        // Ask Conroy from the kind screen asks it at once
        await page.click('#view [data-no-store] a[href^="#conroy"]'); await viewReady(page, 'conroy');
        await page.waitForFunction(() => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > 0 && !document.querySelector('.v-conroy .cx-caret'), null, { timeout: 12000 }).catch(() => {});
        await page.waitForTimeout(400);
        const a = await page.evaluate(() => ([...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking) .cx-msg__body')].pop()?.innerText || ''));
        check(a.includes("The CRM plan doesn't include the Storefront.") && a.includes('The smallest of them is Teeny Plan, at US$25 a month.'), where, `"Ask Conroy" on the kind screen asks "Which plan has the Storefront?" and Conroy answers: "${a.split('\n')[0]}"`);
        // Arabic: the plan names stay as written, the page reads right to left, and each line keeps the name at the start
        // (right) and "US$25 في الشهر" together after it (review W-02: the two parts are isolated)
        const dictOf = async code => page.evaluate(async c => { const m = await import(`/js/i18n/${c}.js`); return m.default; }, code);
        await page.evaluate(async () => { const i = await import('/js/i18n.js'); await i.setLang('ar'); });
        await page.goto(url('store'), { waitUntil: 'domcontentloaded' }); await viewReady(page, 'store'); await page.waitForTimeout(300);
        const ar = await page.evaluate(() => ({ dir: document.documentElement.dir, h: document.querySelector('#view [data-no-store] h1')?.textContent || '', lines: [...document.querySelectorAll('#view .st-none__plans li')].map(li => li.innerText), sw: document.documentElement.scrollWidth,
          order: [...document.querySelectorAll('#view .st-none__plans li')].map(li => { const n = li.querySelector('.st-none__name').getBoundingClientRect(), p = li.querySelector('.st-none__price').getClientRects()[0];
            // the price's first line (a long Judy Enterprise line wraps): on the name's line, to its left
            return { nameRight: !!p && Math.abs(p.top - n.top) < n.height && n.left >= p.right - 1, iso: getComputedStyle(li.querySelector('.st-none__name')).unicodeBidi === 'isolate' && getComputedStyle(li.querySelector('.st-none__price')).unicodeBidi === 'isolate' }; }) }));
        check(ar.dir === 'rtl' && /[\u0600-\u06FF]/.test(ar.h) && ['Teeny Plan', 'Javell Plan', 'Sanja Plan', 'Steven Plan', 'Judy Enterprise'].every((n, i) => (ar.lines[i] || '').includes(n)) && ar.sw <= w, where,
          `in Arabic the kind screen reads right to left ("${ar.h.slice(0, 40)}") and keeps the plan names as written`);
        check(ar.order.length === 5 && ar.order.every(o => o.nameRight && o.iso), where, `in Arabic each plan line shows the name first (right) and its price after it, each part isolated (review W-02): ${JSON.stringify(ar.order.map(o => o.nameRight))}`);
        // the screenshot while the screen is still in Arabic (review W-06)
        await page.screenshot({ path: path.join(ROOT, 'qa', 'plans-no-store-ar-390.png'), fullPage: true }).catch(() => {});
        // "Ask Conroy" in Spanish and Arabic: the app's own question, in the person's language, gets the CRM answer (review W-01)
        for (const code of ['ar', 'es']) {
          const d = await dictOf(code);
          if (code !== 'ar') { await page.evaluate(async c => { const i = await import('/js/i18n.js'); await i.setLang(c); }, code); }
          await page.goto(url('store'), { waitUntil: 'domcontentloaded' }); await viewReady(page, 'store'); await page.waitForTimeout(300);
          const n0 = await page.evaluate(() => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length);
          await page.click('#view [data-no-store] a[href^="#conroy"]'); await viewReady(page, 'conroy');
          await page.waitForFunction(() => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > 0 && !document.querySelector('.v-conroy .cx-caret'), null, { timeout: 12000 }).catch(() => {});
          await page.waitForTimeout(500);
          const got = await page.evaluate(() => { const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop(); return { text: m?.querySelector('.cx-msg__body')?.innerText || '', card: !!m?.querySelector('.ask-card, [data-ask-card], .aq'), links: [...(m?.querySelectorAll('a[href]') || [])].map(a => a.getAttribute('href')) }; });
          const want = d["The CRM plan doesn't include the Storefront."];
          check(!!want && got.text.includes(want) && !got.card && !got.links.some(h => /^#store/.test(h)), where, `"Ask Conroy" on the kind screen in ${code} → "${got.text.split('\n')[0].slice(0, 70)}" (${want ? 'the CRM plan doesn\'t include the Storefront, in that language' : 'no translation'}; no question card, no #store link)`);
          void n0;
        }
        await page.evaluate(async () => { const i = await import('/js/i18n.js'); await i.setLang('en'); });
        await page.goto(url('store'), { waitUntil: 'domcontentloaded' }); await viewReady(page, 'store'); await page.waitForTimeout(300);
        // the Get paid with Whop sheet on a CRM-only business: no e-book Storefront (review P6)
        await page.evaluate(() => { import('/js/money.js').then(M => M.openGetPaid()); });
        if (await page.waitForSelector('.sheet-layer.is-open .mo-fraudnote', { timeout: 6000 }).then(() => true, () => false)) { await page.waitForTimeout(450); await page.click('.sheet-layer.is-open .mo-fraudnote [data-agree]'); }
        const gp = await page.waitForSelector('.sheet-layer.is-open .mo-gp', { timeout: 6000 }).then(() => page.$eval('.sheet-layer.is-open .mo-gp', e => e.textContent.replace(/\s+/g, ' ')), () => '');
        check(gp.includes('Sell with your own Checkout Page, payment links, QR codes and "Pay now" buttons.') && !/Storefront/.test(gp), where, gp ? 'the Get paid with Whop sheet on a CRM-only business: "Sell with your own Checkout Page, payment links, QR codes and "Pay now" buttons.", no Storefront' : 'the Get paid with Whop sheet did not open');
        await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(300);
        await page.goto(url('store'), { waitUntil: 'domcontentloaded' }); await viewReady(page, 'store'); await page.waitForTimeout(300);
      }
      await page.screenshot({ path: path.join(ROOT, 'qa', `plans-no-store-${w}.png`), fullPage: true }).catch(() => {});
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- N6: the CRM sign-up's plan step */
  {
    const where = 'plans · the CRM sign-up';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390, { welcomed: false }); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      // the plan step is drawn from the same code the sign-up uses; reach it the way a person does when the flow allows
      const src = fs.readFileSync(path.join(ROOT, 'js/views/welcome.js'), 'utf8');
      const notes = (src.match(/entNotes\.innerHTML = \[[\s\S]*?\]\]/) || [''])[0];
      check(notes.includes(`t("The CRM plan doesn't include the Storefront.")`) && !/Storefront/.test(notes.replace(`t("The CRM plan doesn't include the Storefront.")`, '')), where,
        'the CRM sign-up\'s plan step says "The CRM plan doesn\'t include the Storefront." and suggests it nowhere else');
      const panel = src.slice(src.indexOf('data-panel="seats"'), src.indexOf('data-panel="enterprise"') + 400);
      check(!/Storefront|#store/.test(panel), where, 'the CRM sign-up\'s people and plan steps have no Storefront link or offer');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    drain();
    await ctx.close();
  }

  /* ---------- N7: Conroy, offline */
  const ask = async (page, q) => {
    const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
    await page.fill('#cx-input', q); await page.keyboard.press('Enter');
    await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(400);
    return page.evaluate(() => {
      const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop();
      return { text: m?.querySelector('.cx-msg__body')?.innerText || '', links: [...(m?.querySelectorAll('a[href]') || [])].map(a => a.getAttribute('href')), card: !!m?.querySelector('.ask-card, [data-ask-card], .aq') };
    });
  };
  {
    const where = 'plans · Conroy';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const STORE = 'The Storefront comes with Teeny Plan, Javell Plan, Sanja Plan, Steven Plan, and Judy Enterprise.';
      // the release check: every plan, smallest first (the four individual plans, the CRM, Judy Team, Judy Enterprise)
      const PLAN_LIST = ['The plans for one business owner, a month each: Teeny\u00A0Plan\u00A0US$25, Javell\u00A0Plan\u00A0US$50, Sanja\u00A0Plan\u00A0US$110, and Steven\u00A0Plan\u00A0US$230.',
        'The CRM is US$35 a month for your business, and that includes you. Each extra person is US$14 a month. Accountants and bookkeepers add US$20 a month for each 10 client companies.',
        "When the cloud computer opens, your business price becomes US$39 a month, with 3 hours of it included. You get 30 days' notice first.",
        'Judy Team is US$50 or US$110 a seat a month, for 2 to 150 people, without the CRM.',
        'The biggest plan is Judy Enterprise. It is for organisations that want every feature of the other plans inside their organisation, with Meet Conroy and the CRM for each person.',
        'Judy Enterprise is US$400 a month for your organisation, plus US$25 a month for each person, from 10 people. The smallest bill is US$650 a month.',
        'You can see your own plan in Account › Plan.'];
      const cases = [
        ['Which plan has the Storefront?', [STORE, 'The smallest of them is Teeny Plan, at US$25 a month.']],
        ['Which plan has the cloud computer browser?', ["The smallest plan with the cloud computer browser for My Employee is Javell Plan, at US$50 a month. It isn't ready yet: it's planned for the real app."]],
        ["What's the biggest plan?", ['The biggest plan is Judy Enterprise. It is for organisations that want every feature of the other plans inside their organisation, with Meet Conroy and the CRM for each person.',
          'Judy Enterprise is US$400 a month for your organisation, plus US$25 a month for each person, from 10 people. The smallest bill is US$650 a month.']],
        ['How much is the Java plan?', ['Javell Plan is US$50 a month, with 800 messages a month (8X).', "It has 8 hours a month of My Employee live work on the cloud computer browser. That isn't ready yet: it's planned for the real app.", 'Paid yearly, it is US$45 a month, or US$540 for the year.']],
        ['How much is the Teenie plan?', ['Teeny Plan is US$25 a month, with 400 messages a month.', 'It has My Employee drafts. Live work starts on Javell Plan.', 'Teeny Plan is monthly only.']],
        ['Which plan has the CRM?', ['The smallest plan that has it is CRM & Accounting, at US$35 a month.']],
        ['Does every plan include the trading guide?', ['That comes with every plan.']],
        // the review fixes: plurals (P1, W-07), the undecided features (P3), the CRM's whole price (P4), the preview notes (P12)
        ['Which plan has invoices?', ['The smallest plan that has it is Teeny Plan, at US$25 a month.'], { link: '#invoice', not: /owes you|overdue|Nobody owes/i }],
        ['Does my plan include invoices?', ['The smallest plan that has it is Teeny Plan, at US$25 a month.'], { not: /owes you|overdue|Nobody owes/i }],
        ['Which plan has images?', ['The smallest plan that has it is Teeny Plan, at US$25 a month.'], { link: '#create' }],
        ['Which plan has videos?', ['The smallest plan that has it is Teeny Plan, at US$25 a month.'], { link: '#create' }],
        ['Which plan includes quotes?', ['The smallest plan that has it is Teeny Plan, at US$25 a month.'], { link: '#invoice' }],
        ['Which plan has voice notes?', ['The smallest plan that has it is Teeny Plan, at US$25 a month.'], { link: '#notes', not: /isn't ready yet|Talk/ }],
        ['Which plan lets me add my employees?', ['The smallest plan that has it is CRM & Accounting, at US$35 a month.', 'Each extra person is US$14 a month.', 'In this preview, nothing is charged; billing runs in the real app.'], { not: /cloud computer browser/ }],
        ['Which plan has the Vault?', ["That isn't ready yet. Which plans include it isn't set yet."], { not: /Judy Enterprise|US\$650|US\$400/ }],
        ['Which plan has Run my business?', ["You can use it here. Which plans include it isn't set yet.", 'In this preview, it uses sample data only, and nothing is connected.'], { link: '#run', not: /Judy Enterprise|US\$650|US\$400/ }],
        ['Which plan has a backup?', ["That isn't ready yet: it's planned for the real app. Which plans include it isn't set yet."], { not: /Judy Enterprise|US\$650|US\$400/ }],
        ['Which plan has more than one business?', ["You can use it here. Which plans include it isn't set yet."], { not: /Judy Enterprise|US\$650/ }],
        ['Which plan has the cloud computer?', ["The cloud computer for tax websites comes with CRM & Accounting, at US$35 a month. It isn't open yet: it's planned for the real app.",
          "When the cloud computer opens, your business price becomes US$39 a month, with 3 hours of it included. You get 30 days' notice first."]],
        ['Which plan has client companies?', ['The smallest plan that has it is CRM & Accounting, at US$35 a month.', 'Accountants and bookkeepers add US$20 a month for each 10 client companies.', 'When the cloud computer opens, your business price becomes US$39 a month']],
        ['Which plan has Auto Post?', ['The smallest plan that has it is Teeny Plan, at US$25 a month.', 'In this preview, nothing is really posted.'], { link: '#autopost' }],
        // the release check: the plans themselves, every plan smallest first, each with its price from content/plans.json;
        // a feature named with "all the plans" stays the feature question; someone's own plans for the day are not this
        ...['What plans are there?', 'How much are the plans?', 'Show me all the plans'].map(q => [q, PLAN_LIST, { link: '#account', order: true, not: /Silk Press|\[PLAN NAME\]|I won't guess/ }]),
        ['Is the trading guide on all the plans?', ['That comes with every plan.'], { not: /Teeny Plan|Judy Team/ }],
      ];
      for (const [q, want, o = {}] of cases) {
        const a = await ask(page, q);
        const tx = a.text.replace(/[’]/g, "'"), miss = want.filter(x => !tx.includes(x));
        // order: the wanted lines appear in this order (every plan, smallest first)
        const outOfOrder = o.order && !want.every((x, i) => i === 0 || tx.indexOf(x) > tx.indexOf(want[i - 1]));
        const extra = (o.link && !a.links.includes(o.link)) || (o.not && o.not.test(tx)) || outOfOrder;
        check(!miss.length && !extra && !a.card && !/Silk Press|price list|demo, so I only know|\[Owner to|Java plan/.test(a.text), where, miss.length || extra ? `"${q}" → ${miss.length ? `missing ${miss.map(x => `"${x.slice(0, 60)}"`).join(', ')}` : `link ${o.link} or a word it must not say`} (got "${a.text.slice(0, 160)}", links ${a.links.join(' ')})` : `"${q}" → "${tx.split('\n').filter(Boolean)[0].slice(0, 110)}"`);
      }
      // the release check: which questions are the plans list (and which are not: someone's own plans, a sales or 7-day
      // plan, a feature asked about "all the plans")
      const LIST_Q = { list: ['What plans are there?', 'How much are the plans?', 'Show me all the plans', 'Which plans do you have?', 'Compare the plans', 'What are the Meet Conroy plans?', "What's the price of the plans?"],
        none: ['What are my plans for today?', 'What are your plans for the weekend?', 'Write my sales plan', 'Make me a 7-day plan', 'Plan my week', 'Price my monthly plans'],
        feature: ['Is the trading guide on all the plans?', 'Which plans have the Storefront?', 'Show me all the plans with invoices'] };
      const kinds = await page.evaluate(async Q => { const A = await import('/js/advice.js'); const k = q => { const r = A.planFeatureAsk(q); return r ? r.kind : null; };
        return Object.fromEntries(Object.entries(Q).map(([w, qs]) => [w, qs.filter(q => k(q) !== (w === 'none' ? null : w)).map(q => `${q} → ${k(q)}`)])); }, LIST_Q);
      const kbad = [...kinds.list, ...kinds.none, ...kinds.feature];
      check(!kbad.length, where, kbad.length ? `the plans list question: ${kbad.join(' | ')}` : `${LIST_Q.list.length} ways of asking for the plans get every plan; ${LIST_Q.none.length} questions about someone's own plans do not; ${LIST_Q.feature.length} feature questions stay feature questions`);
      // every preview note in advice.js is the plans file's previewNote after "In this preview, " (review P12)
      const notes = await page.evaluate(async () => { const A = await import('/js/advice.js'), P = await import('/js/plans.js');
        return P.FEATURES.filter(f => f.previewNote).map(f => ({ id: f.id, want: `In this preview, ${f.previewNote}`, got: A.previewNoteFor(f.id) })).concat(P.FEATURES.filter(f => f.status === 'preview-only' && !f.previewNote && A.previewNoteFor(f.id)).map(f => ({ id: f.id, want: '', got: A.previewNoteFor(f.id) }))); });
      const nbad = notes.filter(n => n.want !== n.got);
      check(notes.length >= 15 && !nbad.length, where, nbad.length ? `preview notes differ from content/plans.json: ${nbad.map(n => `${n.id}: "${n.got}"`).slice(0, 4).join(' | ')}` : `all ${notes.length} preview notes in js/advice.js are the plans file's previewNote, word for word (review P12)`);
      // a CRM-only business
      await addCrm(page);
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const c1 = await ask(page, 'Which plan has the Storefront?');
      const want1 = ["The CRM plan doesn't include the Storefront.", STORE, 'The smallest of them is Teeny Plan, at US$25 a month.'];
      const miss1 = want1.filter(x => !c1.text.includes(x));
      check(!miss1.length && !c1.links.some(h => /^#store/.test(h)) && c1.links.includes('#crm'), where, miss1.length ? `CRM-only "Which plan has the Storefront?" → missing ${miss1.map(x => `"${x.slice(0, 50)}"`).join(', ')} (got "${c1.text.slice(0, 160)}")` : `CRM-only "Which plan has the Storefront?" → "${c1.text.split('\n')[0]}" and the plans that do, smallest first; no link to #store`);
      // the business's own plan has it: no upsell, no price (review P10); plurals reach the plan answer, never who owes (P1)
      for (const [q, want, link] of [['Does my plan include invoices?', 'Your plan, CRM & Accounting, has it.', '#invoice'], ['Which plan has client companies?', "Your plan, CRM & Accounting, has it. It isn't ready yet: it's planned for the real app.", null],
        ['Which plan has the cloud computer?', "Your plan, CRM & Accounting, has it. It isn't ready yet: it's planned for the real app.", null], ['Which plan has seats?', 'Your plan, CRM & Accounting, has it.', '#crm']]) {
        const r = await ask(page, q), tx = r.text.replace(/[’]/g, "'");
        check(tx.includes(want) && !/smallest plan|US\$\d/.test(tx) && !/owes you|Nobody owes/i.test(tx) && (!link || r.links.includes(link)) && !r.card, where, `CRM-only "${q}" → "${tx.split('\n')[0].slice(0, 90)}" (no price, no upsell${link ? `, ${link}` : ''})`);
      }
      const c2 = await ask(page, 'Can I sell my services online with the Storefront?');
      check(!c2.card && c2.text.includes("The CRM plan doesn't include the Storefront.") && !c2.links.some(h => /^#store/.test(h)) && !/your Storefront/i.test(c2.text), where,
        `CRM-only "Can I sell my services online with the Storefront?" → "${c2.text.split('\n')[0].slice(0, 90)}", no "your Storefront", no link to #store`);
      const c3 = await ask(page, 'I want a website, just do it');
      check(!c3.card && /modern website/.test(c3.text) && !c3.links.some(h => /^#store/.test(h)) && !/Storefront/.test(c3.text), where, `CRM-only "I want a website, just do it" → the website answer without the Storefront ("${c3.text.slice(0, 90)}")`);
      // "Help me do this:" on a CRM-only business: no Storefront link line (review P11)
      const c5 = await ask(page, 'Help me do this: Tell three past customers about my new service');
      // the "Help me do this" fallback sits behind the ask-first card, so the source is read too: every Conroy line that
      // offers the Storefront link is gated by hasStorefront(biz), and none says "cost nothing extra" (review P11)
      const cx = fs.readFileSync(path.join(ROOT, 'js/views/conroy.js'), 'utf8').split('\n'), sfl = cx.filter(l => /t\('[^']*your Storefront link/.test(l));
      check(sfl.length >= 1 && sfl.every(l => /hasStorefront\(biz\) \?/.test(l)) && !cx.some(l => /cost nothing extra/.test(l)) && cx.some(l => /t\('Do it on your phone first: WhatsApp and your Status\.'\)/.test(l)), where,
        `js/views/conroy.js: the ${sfl.length} line(s) that offer "your Storefront link" are gated by hasStorefront(biz), with "Do it on your phone first: WhatsApp and your Status." for a CRM-only business; no "cost nothing extra"`);
      check(!/Storefront/.test(c5.text) && !/cost nothing extra/.test(c5.text), where, `CRM-only "Help me do this: …" → no Storefront and no "cost nothing extra" ("${c5.text.split('\n').find(l => /phone first/.test(l)) || c5.text.slice(0, 80)}")`);
      const c4 = await ask(page, 'Get my first 10 customers online, just do it');
      check(!c4.links.some(h => /^#store/.test(h)) && !/Storefront/.test(c4.text), where, `CRM-only "Get my first 10 customers online" → a plan with no Storefront day and no link to #store ("${c4.text.slice(0, 70)}")`);
      const chips = await page.evaluate(() => [...document.querySelectorAll('.v-conroy button, .v-conroy a')].map(b => b.textContent.trim()).filter(t => /Storefront/.test(t)));
      check(!chips.length, where, chips.length ? `CRM-only Conroy still offers: ${chips.join(', ')}` : 'CRM-only Conroy shows no Storefront chip or link');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- N8: the prompt the Smart model gets (stubbed) */
  {
    const where = 'plans · Smart prompt';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440);
    await ctx.addInitScript(() => { window.__calls = []; const s = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return { text: 'Got it.' }; }; s.json = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return {}; }; window.claude = { use: async () => s }; });
    const page = await ctx.newPage(); const drain = watch(page, base);
    const prompt = async () => {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const n = await page.evaluate(() => (window.__calls || []).length);
      await page.fill('#cx-input', 'What should I post on Instagram this week?'); await page.keyboard.press('Enter');
      await page.waitForFunction(k => (window.__calls || []).slice(k).some(c => c.some(m => typeof m.content === 'string' && m.content.includes('PLANS: '))), n, { timeout: 10000 }).catch(() => {});
      return page.evaluate(k => { const c = (window.__calls || []).slice(k).find(x => x.some(m => typeof m.content === 'string' && m.content.includes('PLANS: '))); return c ? c.map(m => (typeof m.content === 'string' ? m.content : '')).join('\n') : ''; }, n);
    };
    try {
      const p1 = await prompt();
      check(/Teeny Plan US\$25 a month: 400 messages a month/.test(p1) && /Javell Plan US\$50 a month \(8X\)/.test(p1) && /Sanja Plan US\$110 a month \(20X\)/.test(p1) && /Steven Plan US\$230 a month \(60X\)/.test(p1)
        && /The CRM plan does not include the Storefront/.test(p1) && /Judy Enterprise is the biggest plan: for organisations that want every feature of the other plans inside their organisation/.test(p1)
        && /planned for the real app, not open yet/.test(p1) && /Storefront \(sell on Whop\)/.test(p1) && !/STOREFRONT: This business is on the CRM plan/.test(p1), where,
        p1 ? 'the sample salon\'s prompt: PLANS names Teeny Plan US$25, Javell Plan US$50 (8X), Sanja Plan US$110 (20X), Steven Plan US$230 (60X), the CRM plan without the Storefront and Judy Enterprise as the biggest plan; My Employee\'s browser "not open yet"; the Storefront in APP' : 'no prompt reached the stubbed Smart model');
      // the Smart path follows the same rules as the offline answers (reviews P3, P10): the business's own plan first, and
      // the features no individual plan has been given are "not set yet", never sold with Judy Enterprise's price
      check(/first check the business's own plan: if it has it, say so, with no price/.test(p1) && /Which plans include these is not set yet: Vault[^.]*Run my business/.test(p1)
        && /never give Judy Enterprise's price as the way to get them/.test(p1), where, 'the Smart prompt: the business\'s own plan first (no price), and the Vault, Run my business and the other undecided features "not set yet", never Judy Enterprise\'s price (reviews P3, P10)');
      await addCrm(page);
      const p2 = await prompt();
      const app = (p2.match(/APP: [^\n]*/) || [''])[0];
      check(/STOREFRONT: This business is on the CRM plan \(CRM & Accounting\), which does not include the Storefront/.test(p2) && app && !/Storefront/.test(app), where,
        p2 ? 'a CRM-only business\'s prompt says its plan has no Storefront, and its APP list leaves the Storefront out' : 'no prompt reached the stubbed Smart model for the CRM-only business');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    drain();
    await ctx.close();
  }

  /* ---------- N4 (screens): every route, three businesses: no plan placeholder and no provider name */
  {
    const where = 'plans · every route, no placeholder';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    const hits = []; let scanned = 0;
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      const ids2 = await page.evaluate(async () => {
        const b = await import('/js/business.js'), c = await import('/js/crm.js');
        const plain = b.add({ name: 'QA Plain Bakery', nameFrom: 'owner', stage: 'running', owner: 'Ann', country: 'JM', currency: 'JMD', does: 'Bakes bread' }, { activate: false });
        const crmBiz = b.add({ kind: 'crm', name: 'QA Only Books Ltd', nameFrom: 'owner', stage: 'running', owner: 'Dana', country: 'JM', currency: 'JMD' }, { activate: false });
        c.create({ businessId: crmBiz.id, company: 'QA Only Books Ltd', owner: { name: 'Dana Brown', email: 'dana@example.com' }, departments: [{ name: 'Sales', seats: 2 }], clientCompanies: 12 });
        return { sample: 'sample', plain: plain.id, crm: crmBiz.id };
      });
      for (const [label, id] of Object.entries(ids2)) {
        await page.evaluate(async i => { const b = await import('/js/business.js'); b.setActive(i); }, id);
        for (const r of ROUTES) {
          await page.goto(url(r), { waitUntil: 'domcontentloaded' }); await viewReady(page, r, 8000).catch(() => {}); await page.waitForTimeout(120);
          const txt = await page.evaluate(() => (document.querySelector('#view')?.innerText || '') + '\n' + (document.querySelector('.sidebar')?.innerText || ''));
          scanned += txt.split('\n').length;
          for (const s of txt.split('\n')) { if (PLACEHOLDER.test(s)) hits.push(`${label} #${r}: "${s.trim().slice(0, 70)}"`); if (PROVIDER.test(s)) hits.push(`${label} #${r} names a provider: "${s.trim().slice(0, 70)}"`); }
        }
      }
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    check(!hits.length && scanned > 500, where, hits.length ? `${[...new Set(hits)].slice(0, 6).join(' | ')}` : `${ROUTES.length} routes × 3 businesses (${scanned} lines): no "[Owner to fill in: plan name]", "Java plan" or provider name on any screen`);
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }
};
