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
//   N3  the CRM row has no Storefront (and says why); the Storefront is on the four individual plans, Judy Team and Judy
//       Enterprise; the first money (the feature on every plan) is on every plan; the trading guide is gone (the owner,
//       23 December 2026, option 3: "leave it out" completely): no trading-guide feature, no plan includes it, nothing in
//       the file offers it, and trade-watch stays not offered with a note that names no guide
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
//       the day or a sales plan are not that question. Trading (the trading guide removed completely, 23 December 2026):
//       "Is the trading guide on all the plans?", "Does Meet Conroy help with forex trading?", "Which plan has IC
//       Markets?" and the like get the one line "Meet Conroy doesn't include trading help, …" with no plan, no price and
//       no link, and so do My Employee, the browser, the cloud computer or a plan trading ("Which plan lets My Employee
//       trade on the browser?", "Is trading included in Javell Plan?": review T2); "trading as MeetConroy" (the Whop
//       sheet), "What are your trading hours?", Boxing Day trading hours, "closed for trading", a market day trader,
//       taking trades, the trades on a building site, "a fair trade for me" and other ordinary business uses are not
//       caught (review T1)
//   N8  the prompt the Smart model gets (stubbed): PLANS carries the four plans, the Storefront rule and Judy Enterprise as
//       the biggest plan; a CRM-only business's prompt says it has no Storefront and its APP list leaves the Storefront out
//   N9  the words: every new string is in content/strings.en.json and all 19 dictionaries, keeps its placeholders and the
//       plan names, has no "free", "no cost", "AI", emoji or "Want me to"; Arabic is in Arabic letters
//   N10 Judy Team, filled in from the owner's build plan (section 5.2) on 23 December 2026: it includes exactly Javell
//       Plan's features plus seats (none of the undecided features, never the CRM, client companies or the cloud computer
//       for tax websites; the cloud computer browser still coming); its seat prices, yearly prices, X labels and plans
//       (Standard = Javell Plan, Premium = Sanja Plan) match those plans; its limits name Javell Plan and Sanja Plan; 2 to
//       150 seats, 5 GB a seat, single sign-on from 5 seats (not available yet), the individual storage add-ons; no
//       "[Owner to confirm: the features of Judy Team" anywhere a customer can see; no feature's smallest plan is Judy
//       Team; the Storefront list, the #store kind screen (390, 1440, Arabic) and the Smart prompt name Judy Team;
//       Conroy answers "Which plan is for my team?", "Can my staff each have Conroy?", "What does Judy Team include?",
//       "How much is Judy Team for 12 people?", "Does Judy Team have the Storefront / the Vault / the CRM?" from the file
//       (and a CRM-only business first hears its CRM already has room for its team); price questions about the CRM, the
//       team plan or Judy Enterprise stay the price answers
//       The review of the fill-in (F1-F9, W1-W10): more than 150 people get Judy Enterprise and its total (200 and 400
//       people, both routes); "How much storage does Judy Team have?" gets the storage; a CRM-only team hears US$14 for
//       each extra person and its CRM total; single sign-on from 5 seats is an owner question; a Team seat on a Judy
//       Enterprise bill (answers, TEAM_FACT, ENTERPRISE_FACT); Judy Team beside Judy Enterprise; "the team plan" names
//       Judy Team; the #store line says "from 2 people"; "Yes, that comes with Judy Team." (never "has it" for a plural);
//       totals that name their seats and say the CRM once; the Arabic sums isolated, away from the plan name; the
//       fixed nl, ru, tr, ar, de, pt, it, hi, vi, fil and ko translations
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
const PLACEHOLDER = /\[Owner to fill in: plan name\]|\[Owner to confirm: Java plan\]|\bJava plan\b|Owner to confirm: the features of Judy Team/i;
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

// Conroy's one line about trading (js/advice.js tradingLine): the owner removed the trading guide completely on 23
// December 2026 ("Okay, I'm choosing #3, leave it out"); the safety rule stays
const TRADING_LINE = "Meet Conroy doesn't include trading help, and I never tell anyone to buy or sell on the financial markets.";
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
  // Judy Team filled in from the build plan (section 5.2, 23 December 2026)
  ...TEAM_NEW_EN(),
  // the trading guide removed completely (the owner, 23 December 2026, option 3): the one line about trading
  TRADING_LINE,
];
// Judy Team's answers, word for word (each in content/strings.en.json and all 19 dictionaries)
function TEAM_NEW_EN() {
  return ["That doesn't come with {plan}.", '{standard} or {premium} a seat a month, from {min} people',
    "A Premium seat is {price} a month and has the same features with {plan}'s amounts, including {messages} messages a month ({x}).",
    'A Standard seat is {price} a month and has everything {plan} has, including {messages} messages a month ({x}).',
    'Company sign-in (single sign-on) is planned from {min} seats. It is not available yet, so for now everyone signs in with their email.',
    "Each seat has {gb} GB of storage. You can add more to a seat on the team's bill, from {price} a month for {more} GB.",
    "Every seat includes the cloud computer browser for My Employee. It isn't ready yet: it's planned for the real app.",
    'For a team where each person has their own Conroy, the plan is Judy Team, for {min} to {max} people.',
    "Judy Team doesn't include the CRM. To have it too, add the CRM, or choose Judy Enterprise (from {min} people), which gives each person Meet Conroy and the CRM.",
    "Judy Team doesn't include the CRM. You would keep your CRM plan as well, or choose Judy Enterprise (from {min} people), which gives each person Meet Conroy and the CRM.",
    'Judy Team is for {min} to {max} people, and each person gets their own seat and their own Conroy. You can mix Standard and Premium seats.',
    'Paid yearly, a Standard seat is {standardMonth} a month ({standardYear} a year), and a Premium seat is {premiumMonth} a month ({premiumYear} a year).',
    'The whole team is on one bill. An admin invites and removes people and assigns the seats, and everyone works in one shared workspace.',
    'What does Judy Team include?', 'Yes, that comes with {plan}.', "Yes, that comes with {plan}. It isn't ready yet: it's planned for the real app.", "Yes, that comes with {plan}. It isn't ready yet.",
    'Your plan, {plan}, already has room for your team: each person signs in as themselves, and each extra person is {price} a month.',
    // the review of the Judy Team fill-in (F1, F5, W2): more than 150 people, one person, the totals naming their seats,
    // and a Team seat on a Judy Enterprise bill
    'For {n} people, that is {n} × {standard} = {total} a month on Standard seats, or {n} × {premium} = {premiumTotal} a month on Premium seats.',
    'Judy Team goes up to {max} people. For {n} people, the plan is Judy Enterprise, which gives each person Meet Conroy and the CRM.',
    'Judy Team starts at {min} people.',
    "On a Judy Enterprise bill, a Judy Team seat can take the place of a person's {person}, at Judy Team's monthly price, and it counts toward the {min} people Judy Enterprise starts at."];
}
// strings the review fixes retired: gone from content/strings.en.json and every dictionary
const RETIRED = ['It comes with {plan}.', '{org} a month, plus {person} for each person', 'Your CRM keeps your customers, invoices and accounts. The Storefront, for selling online, comes with these plans:',
  'The biggest plan is {plan}. It is for organisations that want every feature of the other plans inside the organisation, with Meet Conroy and the CRM for each person.',
  'Do it on your phone first: WhatsApp, your Status and your Storefront link cost nothing extra.',
  // the review of the Judy Team fill-in: "has it" / "include it" for a plural feature (W1), the CRM line without its
  // person price (F3), the #store line without Judy Team's smallest team (F7), and the English reworded (W8)
  'Yes, {plan} has it.', "Yes, {plan} has it. It isn't ready yet: it's planned for the real app.", "Yes, {plan} has it. It isn't ready yet.", "{plan} doesn't include it.",
  'Your plan, {plan}, already has room for your team: each person signs in as themselves.', '{standard} or {premium} a seat a month',
  "Judy Team doesn't include the CRM. To have it too, add the CRM, or choose Judy Enterprise, from {min} people, which gives each person Meet Conroy and the CRM.",
  "Judy Team doesn't include the CRM. You would keep your CRM plan as well, or choose Judy Enterprise, from {min} people, which gives each person Meet Conroy and the CRM.",
  'A Premium seat is {price} a month and has the same features with the amounts of {plan}, including {messages} messages a month ({x}).'];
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
      && JSON.stringify(sf) === JSON.stringify(['teeny', 'javell', 'sanja', 'steven', 'judy-team', 'enterprise']) && !missEvery.length && JSON.stringify(every) === JSON.stringify(['first-money']), where,
      `the CRM row has no Storefront (and says so); the Storefront is on ${sf.join(', ')}; the first money is on every plan and is the only everyPlan feature${missEvery.length ? ` (missing: ${missEvery.join(', ')})` : ''}${JSON.stringify(every) !== '["first-money"]' ? ` (everyPlan: ${every.join(', ')})` : ''}`);
    // the trading guide is removed completely (the owner, 23 December 2026, option 3): no feature, on no plan, offered
    // nowhere in the file; trade-watch stays not offered and its note points at the one line, not at a guide
    const tradingPlans = P.plans.filter(p => (p.includes || []).includes('trading-guide')).map(p => p.id), tw = P.features.find(f => f.id === 'trade-watch') || {};
    const tradingText = JSON.stringify({ ...P, features: P.features.filter(f => f.id !== 'trade-watch') }).match(/[^"]{0,40}\b(?:trading guide|trading-guide|trade journal|forex|ic markets|tradingview)\b[^"]{0,40}/gi) || [];
    check(!tradingPlans.length && !ids.includes('trading-guide') && !tradingText.length && tw.status === 'not-offered' && !(tw.route) && !/guide|do-it-yourself|lawyer/i.test(tw.note || '') && /doesn't include trading help/.test(tw.note || ''), where,
      tradingPlans.length || ids.includes('trading-guide') || tradingText.length ? `the trading guide is still in content/plans.json: ${[...tradingPlans.map(id => `${id} includes it`), ...(ids.includes('trading-guide') ? ['the trading-guide feature'] : []), ...tradingText.slice(0, 3)].join(' | ')}`
        : tw.status !== 'not-offered' || /guide|do-it-yourself|lawyer/i.test(tw.note || '') ? `trade-watch: status ${tw.status}, note "${String(tw.note || '').slice(0, 120)}"`
        : 'no plan includes the trading guide and the file has no trading-guide feature or text offering it (the owner, 23 December 2026, option 3); trade-watch stays not offered, and its note says Conroy answers that Meet Conroy doesn\'t include trading help, with no guide');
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
    check(!/plan-1 and plan-2|ids plan-1/.test(how) && !/every plan except the CRM/.test(how) && /on the four individual plans, Judy Team \(every seat\) and Judy Enterprise, never on the CRM/.test(how) && !/Judy Team's features are still/.test(how)
      && /the four individual plans, Judy Team and Judy Enterprise, never on the CRM/.test(sfRule) && !/Judy Team's features are still/.test(sfRule) && !/^The same on every plan;/.test(sfRule) && (jt.includes || []).includes('storefront')
      && !/Owner to confirm: the features of Judy Team|Judy Team's feature list/.test(JSON.stringify(P)) && /Judy Team's fields: priceOptions/.test(how) && /signIn\.ssoFromSeats/.test(how)
      && /Judy Enterprise is the biggest plan/.test(how) && !/never names a plan or price for it/.test(how) && /individual\.undecided/.test(how) && /never gives the Judy Enterprise price as the way to get it/i.test(how)
      && /Teeny Plan, Javell Plan, Sanja Plan and Steven Plan/.test(P.about || '') && /section 5\.2/.test(P.about || ''), where, 'about, howToFill and the fixed Storefront rule agree: the Storefront on the four individual plans, Judy Team (every seat) and Judy Enterprise, never on the CRM; Judy Team\'s fields described and its features from the build plan\'s section 5.2, with no "[Owner to confirm: the features of Judy Team" left in the file; Judy Enterprise the biggest; the undecided features never sold as Judy Enterprise only; no placeholder ids');
    // N10 Judy Team from the build plan (section 5.2): exactly Javell Plan's features plus seats, the two seats' prices
    // and plans, the per-seat limits, sign-in, storage and add-ons
    {
      const jv = row('javell'), sj = row('sanja'), und = (P.individual || {}).undecided || [];
      const wantInc = [...(jv.includes || []), 'seats'].sort(), gotInc = [...(jt.includes || [])].sort();
      const banned = (jt.includes || []).filter(id => und.includes(id) || ['crm', 'client-companies', 'cloud-computer'].includes(id));
      const browserComing = (P.features.find(f => f.id === 'ai-browser') || {}).status === 'coming';
      check(JSON.stringify(gotInc) === JSON.stringify(wantInc) && !banned.length && browserComing && jt.family === 'team' && jt.rank === 6, where,
        JSON.stringify(gotInc) !== JSON.stringify(wantInc) ? `Judy Team's includes are not Javell Plan's plus seats: extra ${gotInc.filter(x => !wantInc.includes(x)).join(', ') || 'none'}, missing ${wantInc.filter(x => !gotInc.includes(x)).join(', ') || 'none'}` : banned.length ? `Judy Team includes ${banned.join(', ')} (undecided, or the CRM's)` : `Judy Team includes exactly Javell Plan's ${(jv.includes || []).length} features plus seats (${gotInc.length}): the Storefront and the cloud computer browser for My Employee (still coming) among them; none of the ${und.length} undecided features, never the CRM, client companies or the cloud computer for tax websites`);
      const opt = id => (jt.priceOptions || []).find(o => o.id === id) || {};
      const st = opt('standard'), pr = opt('premium');
      const seatOk = (o, plan, amount) => o.amount === amount && o.sameAs === plan.id && o.x === plan.x && o.amount === plan.price?.amount && o.yearly?.perMonth === plan.yearly?.perMonth && o.yearly?.perYear === plan.yearly?.perYear;
      check(seatOk(st, jv, 50) && seatOk(pr, sj, 110) && st.yearly?.perYear === 540 && pr.yearly?.perYear === 1260 && jt.price?.amount === 50 && jt.yearly?.offered === true, where,
        `Judy Team's seats: Standard US$${st.amount} (yearly US$${st.yearly?.perMonth} / US$${st.yearly?.perYear}, ${st.x}, the amounts of ${st.sameAs}) and Premium US$${pr.amount} (US$${pr.yearly?.perMonth} / US$${pr.yearly?.perYear}, ${pr.x}, ${pr.sameAs}) match Javell Plan and Sanja Plan (build plan 5.2)`);
      const L = jt.limits || {}, addOk = JSON.stringify(jt.storageAddOns) === JSON.stringify((P.individual || {}).storageAddOns);
      check(/Javell Plan/.test(L.standard || '') && /Sanja Plan/.test(L.premium || '') && /pooled across the team's seats/.test(L.leads || '') && /2 to 150/.test(L.seats || '') && /Standard and Premium/.test(L.seats || '')
        && jt.seats?.min === 2 && jt.seats?.max === 150 && jt.seats?.mix === true && jt.storageGBPerSeat === 5 && jt.signIn?.ssoFromSeats === 5 && jt.signIn?.available === false && /not available yet/.test(L.signIn || '') && /Judy Enterprise only/.test(L.signIn || '')
        && addOk && /Central billing/.test(L.billing || '') && /invite, remove and assign seats/.test(L.admin || '') && /shared workspace/i.test(L.workspace || '') && /5 minutes/.test(L.voiceNotes || ''), where,
        `Judy Team's limits: a Standard seat "${(L.standard || '').slice(0, 40)}…" (Javell Plan), a Premium seat "${(L.premium || '').slice(0, 40)}…" (Sanja Plan), leads pooled across seats, 2 to 150 seats (Standard and Premium mixed), 5 GB a seat, single sign-on from 5 seats (not available yet), the individual storage add-ons${addOk ? '' : ' (DIFFERENT add-ons)'}, one bill, admin, a shared workspace, 5-minute voice notes`);
      const notes = jt.notes || '';
      check(/section 5\.2/.test(jt.featuresFrom || '') && /section 5\.2/.test(notes) && /Add the CRM, or move to Judy Enterprise, for the CRM|add the CRM, or move to Judy Enterprise, for the CRM/.test(notes) && /in place of that person's US\$25, counting toward the 10/.test(notes)
        && /gmail_inbox and give-to-person/.test(notes) && /never names it as the smallest plan/.test(notes) && !(jt.ownerToFill || []).some(x => /features of Judy Team/.test(x)) && jt.status === 'unchanged'
        // the owner's open questions on Judy Team: single sign-on from 5 seats against the pricing paper's cost (review F4),
        // and the two Round 5 features the build plan names for Judy Team seats (review F6)
        && (jt.ownerToFill || []).some(x => /Owner to confirm: single sign-on from 5 Judy Team seats \(build plan 5\.2\)[^\]]*US\$125 a month connection on 5 Standard seats at −11\.2%/.test(x)) && /pricing paper/.test(notes)
        && (jt.ownerToFill || []).some(x => /except inbox management \(8\.6\) and assigning tasks to staff \(8\.18\.1\)/.test(x)), where,
        'Judy Team\'s notes record the source (build plan section 5.2, 8.19, 8.30), the CRM note (add the CRM, or Judy Enterprise), the Enterprise-bill note (in place of that person\'s US$25, counting toward the 10), why the inbox and task assignment are left out (undecided), and no "[Owner to confirm: the features of Judy Team]"; the owner is asked about single sign-on from 5 seats (the pricing paper\'s −11.2%) and the inbox and task features the build plan names for Team seats (reviews F4, F6)');
      // no feature's smallest plan is Judy Team (it ranks above the individual plans and the CRM)
      const lowest = P.features.map(f => ({ id: f.id, p: P.plans.filter(p => (p.includes || []).includes(f.id)).sort((a, b) => a.rank - b.rank)[0] })).filter(x => x.p && x.p.id === 'judy-team').map(x => x.id);
      check(!lowest.length, where, lowest.length ? `Judy Team would be the smallest plan for ${lowest.join(', ')}` : 'no feature\'s smallest plan is Judy Team: every feature it has is on an individual plan or the CRM first');
    }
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
    // the review of the Judy Team fill-in (W3-W10): storage added to a seat (nl, ru, tr), Russian pronouns and wording,
    // Arabic counts and sums kept apart from the plan name, and the small German, Portuguese, Italian, Hindi,
    // Vietnamese, Filipino, Korean and Turkish slips
    const ST = "Each seat has {gb} GB of storage. You can add more to a seat on the team's bill, from {price} a month for {more} GB.";
    const NOCRM = "Judy Team doesn't include the CRM. To have it too, add the CRM, or choose Judy Enterprise (from {min} people), which gives each person Meet Conroy and the CRM.";
    const NOCRM2 = "Judy Team doesn't include the CRM. You would keep your CRM plan as well, or choose Judy Enterprise (from {min} people), which gives each person Meet Conroy and the CRM.";
    const SSO = 'Company sign-in (single sign-on) is planned from {min} seats. It is not available yet, so for now everyone signs in with their email.';
    const COUNT = 'For {n} people, that is {n} × {standard} = {total} a month on Standard seats, or {n} × {premium} = {premiumTotal} a month on Premium seats.';
    const QUOTE = 'For {n} people, Judy Team is {n} × {standard} = {total} a month, or {n} × {premium} = {premiumTotal} a month, without the CRM.';
    fx.push([dicts.nl[ST], /per plek opslag bijkopen/], [dicts.ru[ST], /Хранилище для места можно увеличить/], [dicts.tr[ST], /depolama alanını ekibin faturası üzerinden artırabilirsin/],
      [dicts.ru[NOCRM], /Чтобы получить и CRM/], [dicts.ru[NOCRM2], /пришлось бы сохранить/], [dicts.ru["Every seat includes the cloud computer browser for My Employee. It isn't ready yet: it's planned for the real app."], /Он пока не готов: он запланирован/],
      [dicts.ru['For a team where each person has their own Conroy, the plan is Judy Team, for {min} to {max} people.'], /^(?!.*для команд от).*Judy Team — от \{min\} до \{max\} человек\.$/],
      [dicts.ar['Judy Team is for {min} to {max} people, and each person gets their own seat and their own Conroy. You can mix Standard and Premium seats.'], /\(عدد الأشخاص: من \{min\} إلى \{max\}\)/],
      [dicts.ar['For a team where each person has their own Conroy, the plan is Judy Team, for {min} to {max} people.'], /Judy Team \(عدد الأشخاص: من \{min\} إلى \{max\}\)\.$/],
      [dicts.ar[COUNT], /^(?!.*Judy Team).*\u2066\{n\} × \{standard\} = \{total\}\u2069.*\u2066\{n\} × \{premium\} = \{premiumTotal\}\u2069/], [dicts.ar[QUOTE], /تكلفة Judy Team هي \u2066\{n\}/],
      [dicts.de[SSO], /^Die Anmeldung mit dem Firmenkonto/], [dicts.de[NOCRM], /, der jeder Person/], [dicts.pt[NOCRM], /Para tê-lo também/], [dicts.it[ST], /aggiungerne di più/],
      [dicts.hi['The whole team is on one bill. An admin invites and removes people and assigns the seats, and everyone works in one shared workspace.'], /आमंत्रित करता/], [dicts.vi[NOCRM], /gói này mang đến cho mỗi người cả Meet Conroy và CRM/],
      [dicts.fil['A Standard seat is {price} a month and has everything {plan} has, including {messages} messages a month ({x}).'], /mayroon itong lahat ng mayroon ang \{plan\}/], [dicts.ko[SSO], /이상부터 제공될 예정이에요/],
      [dicts.tr[SSO], /Henüz kullanılamıyor/], [dicts.tr[NOCRM2], /korursun ya da Judy Enterprise planını seçebilirsin/]);
    const fxBad = fx.filter(([v, re]) => !re.test(v || '')).map(([v]) => v);
    check(!fxBad.length, where, fxBad.length ? `fixed translations: ${fxBad.join(' | ')}` : 'Turkish ends its plan lines with a verb ("…verilir.", "…mesaj içerir."), Swahili says "kati ya hivyo", Patois says "Open it" and "Paste a payment link first." (reviews W-04, W-09, W-13); the Judy Team storage line says storage is added (nl, ru, tr), the Russian, Arabic, German, Portuguese, Italian, Hindi, Vietnamese, Filipino, Korean and Turkish fixes are in (Judy Team review W3-W10)');
    // W1 in every language: the "that comes with" answers are built on each language's "That comes with {plan}." (no
    // pronoun for the feature); W3: no Arabic Judy Team string puts a number, a count or a sum straight after the name
    const tcw = CODES.filter(c => { const base = dicts[c]['That comes with {plan}.'], y = dicts[c]['Yes, that comes with {plan}.'], no = dicts[c]["That doesn't come with {plan}."];
      return !base || !y || !no || y === base || /\b(?:has it|include it)\b/.test(y + no); });
    const arJT = TEAM_NEW_EN().filter(k => /Judy Team/.test(dicts.ar[norm(k)] || '') && /Judy Team[\s\u2066\u2067\u2068]*(?:\d|\{(?:n|standard|premium|total|premiumTotal|price|min|max)\})/.test(dicts.ar[norm(k)]));
    check(!tcw.length && !arJT.length, where, tcw.length || arJT.length ? `${tcw.length ? `"Yes, that comes with" missing or a copy in ${tcw.join(', ')}` : ''} ${arJT.length ? `Arabic puts a number straight after Judy Team: ${arJT.map(k => k.slice(0, 40)).join(' | ')}` : ''}` : `all ${CODES.length} languages say "Yes, that comes with {plan}." and "That doesn't come with {plan}." (review W1); no Arabic Judy Team line has a number straight after the name (review W3)`);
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
      const wantLines = ['Teeny Plan · US$25 a month', 'Javell Plan · US$50 a month', 'Sanja Plan · US$110 a month', 'Steven Plan · US$230 a month', 'Judy Team · US$50 or US$110 a seat a month, from 2 people', 'Judy Enterprise · US$400 a month, plus US$25 a month for each person, from 10 people'];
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
        check(ar.dir === 'rtl' && /[\u0600-\u06FF]/.test(ar.h) && ['Teeny Plan', 'Javell Plan', 'Sanja Plan', 'Steven Plan', 'Judy Team', 'Judy Enterprise'].every((n, i) => (ar.lines[i] || '').includes(n)) && ar.sw <= w, where,
          `in Arabic the kind screen reads right to left ("${ar.h.slice(0, 40)}") and keeps the plan names as written`);
        check(ar.order.length === 6 && ar.order.every(o => o.nameRight && o.iso) && /للمقعد في الشهر/.test(ar.lines[4] || ''), where, `in Arabic each plan line shows the name first (right) and its price after it, each part isolated (review W-02): ${JSON.stringify(ar.order.map(o => o.nameRight))}`);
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

  /* ---------- N7: Conroy, offline (N10: Judy Team's answers, word for word) */
  const TEAM = {
    opener: 'For a team where each person has their own Conroy, the plan is Judy Team, for 2 to 150 people.',
    intro: 'Judy Team is for 2 to 150 people, and each person gets their own seat and their own Conroy. You can mix Standard and Premium seats.',
    standard: 'A Standard seat is US$50 a month and has everything Javell Plan has, including 800 messages a month (8X).',
    premium: "A Premium seat is US$110 a month and has the same features with Sanja Plan's amounts, including 2,000 messages a month (20X).",
    yearly: 'Paid yearly, a Standard seat is US$45 a month (US$540 a year), and a Premium seat is US$105 a month (US$1,260 a year).',
    browser: "Every seat includes the cloud computer browser for My Employee. It isn't ready yet: it's planned for the real app.",
    storage: "Each seat has 5 GB of storage. You can add more to a seat on the team's bill, from US$2 a month for 50 GB.",
    admin: 'The whole team is on one bill. An admin invites and removes people and assigns the seats, and everyone works in one shared workspace.',
    sso: 'Company sign-in (single sign-on) is planned from 5 seats. It is not available yet, so for now everyone signs in with their email.',
    noCrm: "Judy Team doesn't include the CRM. To have it too, add the CRM, or choose Judy Enterprise (from 10 people), which gives each person Meet Conroy and the CRM.",
    noCrmCrm: "Judy Team doesn't include the CRM. You would keep your CRM plan as well, or choose Judy Enterprise (from 10 people), which gives each person Meet Conroy and the CRM.",
    // the review of the fill-in (F1, F5, W2): over 150 people, the Enterprise line and totals, a Team seat on an Enterprise bill
    cap200: 'Judy Team goes up to 150 people. For 200 people, the plan is Judy Enterprise, which gives each person Meet Conroy and the CRM.',
    cap400: 'Judy Team goes up to 150 people. For 400 people, the plan is Judy Enterprise, which gives each person Meet Conroy and the CRM.',
    ent: 'Judy Enterprise is US$400 a month for your organisation, plus US$25 a month for each person, from 10 people. The smallest bill is US$650 a month.',
    ent200: 'For 200 people, that is US$400 + 200 × US$25 = US$5,400 a month, with US$2,100 of shared use.',
    ent400: 'For 400 people, talk to us first. You can sign up on your own for up to 300 people.',
    onEnt: "On a Judy Enterprise bill, a Judy Team seat can take the place of a person's US$25, at Judy Team's monthly price, and it counts toward the 10 people Judy Enterprise starts at.",
    count8: 'For 8 people, that is 8 × US$50 = US$400 a month on Standard seats, or 8 × US$110 = US$880 a month on Premium seats.',
    count12: 'For 12 people, that is 12 × US$50 = US$600 a month on Standard seats, or 12 × US$110 = US$1,320 a month on Premium seats.',
  };
  const ask = async (page, q) => {
    const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
    await page.fill('#cx-input', q); await page.keyboard.press('Enter');
    await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(400);
    return page.evaluate(() => {
      const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop();
      return { text: m?.querySelector('.cx-msg__body')?.innerText || '', links: [...(m?.querySelectorAll('a[href]') || [])].map(a => a.getAttribute('href')), card: !!m?.querySelector('.ask-card, [data-ask-card], .aq'),
        chips: [...(m?.querySelectorAll('.cx-quick .chip') || [])].map(c => c.textContent.trim()) };
    });
  };
  {
    const where = 'plans · Conroy';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const STORE = 'The Storefront comes with Teeny Plan, Javell Plan, Sanja Plan, Steven Plan, Judy Team, and Judy Enterprise.';
      // a trading answer names no plan and no price, and never says a plan has it or offers a guide
      const TRADING_NOT = /Teeny Plan|Javell Plan|Sanja Plan|Steven Plan|CRM & Accounting|Judy Team|Judy Enterprise|US\$|comes with|smallest plan|guide|isn't ready yet|I won't guess/;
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
        // the trading guide is removed completely (the owner, 23 December 2026, option 3): the one line, no plan, no price, no link
        ...['Does every plan include the trading guide?', 'Does Meet Conroy help with forex trading?', 'Which plan has IC Markets?', 'Which plan has trading?', 'Can Conroy watch my trades?',
          // review T2: trading through My Employee, the browser, the cloud computer or a plan gets the one line, never a plan and a price
          'Which plan lets My Employee trade on the browser?', 'Can my employee trade gold for me on the browser?', 'Can I use the cloud computer to trade?', 'Is trading included in Javell Plan?']
          .map(q => [q, [TRADING_LINE], { nolink: true, not: TRADING_NOT }]),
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
        ['Is the trading guide on all the plans?', [TRADING_LINE], { nolink: true, not: TRADING_NOT }],
        // ordinary business words are not trading: the shop's hours, not the trading line
        ['What are your trading hours?', ['Your hours'], { not: /trading help|financial markets/ }],
        // review T1: a holiday's trading hours, a market day trader, sharing the hours, an online broker business: the
        // normal answer (the hours, or the questions before a post), never the trading line
        ['What are your Boxing Day trading hours?', ['Your hours'], { not: /trading help|financial markets/ }],
        ...['Write a post about our Christmas Day trading hours', 'I am a market day trader, write me a post', 'Can you share trading hours on Instagram?', 'Write an ad for my online broker business']
          .map(q => [q, ['A few quick questions'], { not: /trading help|financial markets/ }]),
        // N10 Judy Team, from the build plan's section 5.2: a team where each person has their own Conroy, and the plan itself
        ...['Which plan is for my team?', 'Can my staff each have Conroy?', 'Is there a plan for teams?', 'What plan should my employees get?'].map(q => [q, [TEAM.opener, TEAM.standard, TEAM.premium, TEAM.noCrm],
          { link: '#account', chip: 'What does Judy Team include?', order: true, not: /smallest plan|Judy Enterprise is US\$400|Your plan, |I won't guess/ }]),
        // the totals name their seats and the CRM is said once, after them (review W2)
        ['Which plan is for my team of 8?', [TEAM.opener, TEAM.standard, TEAM.premium, TEAM.count8, TEAM.noCrm], { order: true, not: /without the CRM/ }],
        ['What does Judy Team include?', [TEAM.intro, TEAM.standard, TEAM.premium, TEAM.yearly, TEAM.browser, TEAM.storage, TEAM.admin, TEAM.sso, TEAM.noCrm], { link: '#account', order: true, not: /smallest plan|isn't available yet|is available|free/ }],
        ['How much is Judy Team for 12 people?', [TEAM.intro, TEAM.standard, TEAM.premium, TEAM.count12, TEAM.yearly, TEAM.noCrm],
          { order: true, chip: 'What does Judy Team include?', not: /Judy Enterprise is US\$400|single sign-on|I won't guess|without the CRM/ }],
        // "that comes with": never "has it" / "include it" for a feature whose name is plural (review W1)
        ['Does Judy Team have the Storefront?', ['Yes, that comes with Judy Team.', "In this preview, you can set up products, but it can't take payments yet.", TEAM.standard], { not: /smallest plan|doesn't come|has it|include it/ }],
        ['Does Judy Team have the cloud computer browser?', ["Yes, that comes with Judy Team. It isn't ready yet: it's planned for the real app.", TEAM.standard], { not: /smallest plan|has it/ }],
        ['Does Judy Team have invoices?', ['Yes, that comes with Judy Team.', TEAM.standard], { not: /has it|include it|smallest plan|owes you/i }],
        ['Does Judy Team include the CRM?', [TEAM.noCrm], { not: /Yes, that comes with|has it/ }],
        ['Does Judy Team have the Vault?', ["That isn't ready yet. Which plans include it isn't set yet."], { not: /Judy Enterprise|US\$650|US\$400|doesn't come|Judy Team has it|doesn't include it/ }],
        ['Does Judy Team have client companies?', ["That doesn't come with Judy Team.", 'The smallest plan that has it is CRM & Accounting, at US$35 a month.'], { order: true, not: /Judy Team has it|Judy Team doesn't include it/ }],
        // more people than Judy Team takes (build plan 5.2: up to 150): Judy Enterprise and its total, on both routes (review F1)
        ...['How much is Judy Team for 200 people?', 'Which plan is for my team of 200?'].map(q => [q, [TEAM.cap200, TEAM.ent, TEAM.ent200], { order: true, not: /the plan is Judy Team|Judy Team is for|200 × US\$50|US\$10,000/ }]),
        ...['How much is Judy Team for 400 people?', 'Is there a plan for 400 people?'].map(q => [q, [TEAM.cap400, TEAM.ent, TEAM.ent400], { order: true, not: /the plan is Judy Team|Judy Team is for|400 × US\$/ }]),
        // "how much" + an amount is the amount, not the price (review F2)
        ['How much storage does Judy Team have?', [TEAM.storage], { not: /US\$50 a month|US\$110|doesn't include the CRM/ }],
        // Judy Team and Judy Enterprise side by side, and a Team seat on an Enterprise bill (review F5, F9)
        ...['Judy Team or Judy Enterprise?', 'Compare Judy Team and Judy Enterprise', 'Can a Judy Team seat be on a Judy Enterprise bill?'].map(q => [q, [TEAM.intro, TEAM.standard, TEAM.premium, TEAM.noCrm, TEAM.ent, TEAM.onEnt],
          { order: true, chip: 'What does Judy Team include?', not: /I won't guess|Which plans include|smallest plan/ }]),
        ['Judy Team or Judy Enterprise for 12 people?', [TEAM.count12, TEAM.noCrm, TEAM.ent, 'For 12 people, that is US$400 + 12 × US$25 = US$700 a month', TEAM.onEnt], { order: true }],
        // "the team plan" names Judy Team next to the CRM (review F9)
        ['How much is the team plan?', ['Judy Team is US$50 or US$110 a seat a month, for 2 to 150 people, without the CRM.'], { not: /the plan is Judy Team/ }],
      ];
      for (const [q, want, o = {}] of cases) {
        const a = await ask(page, q);
        const tx = a.text.replace(/[’]/g, "'"), miss = want.filter(x => !tx.includes(x));
        // order: the wanted lines appear in this order (every plan, smallest first)
        const outOfOrder = o.order && !want.every((x, i) => i === 0 || tx.indexOf(x) > tx.indexOf(want[i - 1]));
        const extra = (o.link && !a.links.includes(o.link)) || (o.nolink && a.links.length) || (o.not && o.not.test(tx)) || outOfOrder || (o.chip && !a.chips.includes(o.chip));
        check(!miss.length && !extra && !a.card && !/Silk Press|price list|demo, so I only know|\[Owner to|Java plan/.test(a.text), where, miss.length || extra ? `"${q}" → ${miss.length ? `missing ${miss.map(x => `"${x.slice(0, 60)}"`).join(', ')}` : `link ${o.link} or a word it must not say`} (got "${a.text.slice(0, 160)}", links ${a.links.join(' ')})` : `"${q}" → "${tx.split('\n').filter(Boolean)[0].slice(0, 110)}"`);
      }
      // the release check: which questions are the plans list (and which are not: someone's own plans, a sales or 7-day
      // plan, a feature asked about "all the plans")
      const LIST_Q = { list: ['What plans are there?', 'How much are the plans?', 'Show me all the plans', 'Which plans do you have?', 'Compare the plans', 'What are the Meet Conroy plans?', "What's the price of the plans?"],
        none: ['What are my plans for today?', 'What are your plans for the weekend?', 'Write my sales plan', 'Make me a 7-day plan', 'Plan my week', 'Price my monthly plans'],
        feature: ['Is the Storefront on all the plans?', 'Which plans have the Storefront?', 'Show me all the plans with invoices'] };
      const kinds = await page.evaluate(async Q => { const A = await import('/js/advice.js'); const k = q => { const r = A.planFeatureAsk(q); return r ? r.kind : null; };
        return Object.fromEntries(Object.entries(Q).map(([w, qs]) => [w, qs.filter(q => k(q) !== (w === 'none' ? null : w)).map(q => `${q} → ${k(q)}`)])); }, LIST_Q);
      const kbad = [...kinds.list, ...kinds.none, ...kinds.feature];
      check(!kbad.length, where, kbad.length ? `the plans list question: ${kbad.join(' | ')}` : `${LIST_Q.list.length} ways of asking for the plans get every plan; ${LIST_Q.none.length} questions about someone's own plans do not; ${LIST_Q.feature.length} feature questions stay feature questions`);
      // the trading guide removed completely (the owner, 23 December 2026, option 3): which messages are about trading on a
      // market (the one line) and which are ordinary business words (never caught: the Whop sheet's "trading as
      // MeetConroy", trading hours, a shop trading well, a trade licence, a trader at the market)
      const WHOP_TEXT = 'Whop, Inc. is a separate company from Steven Scale Solutions (trading as MeetConroy). Meet Conroy does not hold, transfer or store your money. Whop processes payments through its financial partners, such as Stripe, Checkout.com, Adyen and Airwallex.';
      const TRADE_Q = { trading: ['Is the trading guide on all the plans?', 'Does Meet Conroy help with forex trading?', 'Which plan has IC Markets?', 'Does every plan include the trading guide?', 'Which plan has trading?',
          'Does my plan include trading?', 'Which plan has TradingView?', 'Which plan has a trade journal?', 'I want to learn to trade', 'Can you give me trading signals?', 'Should I open a trading account?',
          'Should I buy bitcoin?', 'Should I invest in the stock market?', 'Can Conroy watch my trades?', 'Can you place a trade for me?', 'Does Judy Team have trading?', 'Which plan has CFDs?',
          // review T2: trading as what My Employee, the browser, the cloud computer, a bot or a plan would do
          'Which plan lets My Employee trade on the browser?', 'Can my employee trade gold for me on the browser?', 'Can I use the cloud computer to trade?', 'Is trading included in Javell Plan?',
          'Can Conroy do my trading?', 'Can the bot trade for me?', 'Can Conroy place trades for me on the cloud computer?', 'Does my plan let me trade?', 'Can Conroy trade in crypto?',
          'I want to start day trading', 'Can you close my trades on gold and forex?', 'Should I sell my bitcoin?', 'Can Conroy help me with share trading?'],
        not: [WHOP_TEXT, 'trading as MeetConroy', 'What are your trading hours?', 'My shop is trading well', 'How do I get a trade licence?', 'Register my trade name', "I'm a trader at Coronation Market, can you help me sell more?",
          'I trade at the market on Saturdays, write me a post', 'Can you help me with my trading business?', 'Write a post for our trade show', 'I am a sole trader, do I need to register?',
          'Issue your invoices as CFDI through the SAT.', 'Take pre-orders before I buy stock', 'Write a post about our stall near the stock market', 'Which plan has the Storefront?', 'Is the Storefront on all the plans?',
          // review T1: holiday trading hours, a market day trader, sharing the hours, a car dealer's trade-ins, the trades on a
          // building site, a fair trade, closed for trading, stocks of fabric, an online broker business, a shop's trading tips
          'What are your Boxing Day trading hours?', 'Write a post about our Christmas Day trading hours', 'I am a market day trader, write me a post', 'Can you share trading hours on Instagram?',
          'Do you take trades?', 'Should we start taking trades?', 'How do I manage the trades on my building site?', 'Is this a fair trade for me?', 'Can you write a notice that we are closed for trading?',
          'Help me sell stocks of old fabric', 'Write an ad for my online broker business', 'Give me Christmas trading tips for my shop',
          'Can you tell me if this is a fair trade for me?', "Can you post our New Year's Day trading hours?", "Write a post: we're open and trading!", 'Is the shop open for trading?',
          'Conroy, write a post about our Boxing Day trading hours', 'Can Conroy help with my trading business?', 'Which plan is best for a trade business?', 'Which plan is right for my trade?',
          'Can my employee update our trading hours on the website?', 'Can Conroy write a post about trade-ins?', 'Can Conroy help me trade in my car?', 'Conroy, write a post that we trade at Coronation Market',
          'Day traders welcome at our Saturday market, write a post', 'Can you monitor the trades on site?', 'Can Conroy help my plumbing trade?', 'Can the chat bot answer trade enquiries?',
          'My plan is to trade at the market every Saturday', 'Can Conroy work out my trading account and profit and loss?', 'Write a post for my trading card shop'] };
      const trk = await page.evaluate(async Q => { const A = await import('/js/advice.js'); const k = q => { const r = A.planFeatureAsk(q); return r ? r.kind : null; };
        return { miss: Q.trading.filter(q => k(q) !== 'trading' || !A.tradingAsk(q)).map(q => `${q} → ${k(q)}`), caught: Q.not.filter(q => k(q) === 'trading' || A.tradingAsk(q)).map(q => `${q.slice(0, 60)} → trading`),
          line: A.planFeatureAnswer(undefined, { kind: 'trading' }), rule: A.RULE_PARTS.trading || '', rules: A.RULES }; }, TRADE_Q);
      check(!trk.miss.length && !trk.caught.length, where, trk.miss.length || trk.caught.length ? `the trading questions: ${[...trk.miss, ...trk.caught].join(' | ')}`
        : `${TRADE_Q.trading.length} questions about trading on a market (My Employee, the browser, the cloud computer or a plan trading too) get the one line; ${TRADE_Q.not.length} ordinary uses (the Whop sheet's "trading as MeetConroy", Boxing Day trading hours, "closed for trading", taking trades, a market day trader, a fair trade …) are not caught`);
      const lineOk = trk.line.text === TRADING_LINE && !trk.line.links.length;
      const ruleOk = !!trk.rule && trk.rules.includes(trk.rule) && /doesn't include trading help/.test(trk.rule) && /Never give trade tips, signals or predictions/.test(trk.rule)
        && /never tell anyone to open a trading account/.test(trk.rule) && /never watch or place trades for anyone, by any means/.test(trk.rule) && !/guide/i.test(trk.rule);
      check(lineOk && ruleOk, where, !lineOk ? `the trading answer: "${trk.line.text}" with ${trk.line.links.length} links` : !ruleOk ? `the Smart prompt's TRADING rule: "${trk.rule.slice(0, 160)}"`
        : 'the trading answer is the one line, with no link; the Smart prompt\'s TRADING rule says the same, keeps the safety rule (no tips, signals or predictions, no trading account, never watching or placing trades, by any means) and names no guide');
      // N10 which questions are the team (Judy Team), which name Judy Team, and which stay what they were: adding staff
      // to the CRM is the seats feature; the CRM, the "team plan" and Judy Enterprise prices stay the price answers;
      // someone's plan for their team this week is not a plan question; Judy Team compared with Judy Enterprise stays
      // the price comparison
      const TEAM_Q = { team: ['Which plan is for my team?', 'Can my staff each have Conroy?', 'Is there a plan for teams?', 'What plan should my employees get?', 'Which plan is best for 12 people?', 'I want Conroy for my whole team', 'Do you have a team plan?', 'Can all my staff use Conroy?'],
        'judy-team': ['What does Judy Team include?', 'Tell me about Judy Team', 'Judy Team?', 'How much is Judy Team?', 'Does Judy Team have the Storefront?', 'What does Judy Team cost?'],
        none: ['How much will my team plan cost a month?', 'How much does the Enterprise plan cost for my team?', 'Make a plan for my team this week', 'Write a sales plan for my team', "I'm on Judy Team, write me a post", 'How much would the CRM cost for my team of 14?'],
        'team-vs-enterprise': ["What's the difference between Judy Team and Judy Enterprise?", 'Judy Team or Judy Enterprise?', 'Compare Judy Team and Judy Enterprise', 'Judy Team vs Judy Enterprise', 'Can a Judy Team seat be on a Judy Enterprise bill?'],
        feature: ['Which plan lets me add my employees?', 'Which plan has seats?'] };
      const tk = await page.evaluate(async Q => { const A = await import('/js/advice.js'); const k = q => { const r = A.planFeatureAsk(q); return r ? r.kind : null; };
        return Object.fromEntries(Object.entries(Q).map(([w, qs]) => [w, qs.filter(q => k(q) !== (w === 'none' ? null : w)).map(q => `${q} → ${k(q)}`)])); }, TEAM_Q);
      const tbad = Object.values(tk).flat();
      check(!tbad.length, where, tbad.length ? `the team questions: ${tbad.join(' | ')}` : `${TEAM_Q.team.length} ways of asking for a team plan get Judy Team; ${TEAM_Q['judy-team'].length} questions that name Judy Team get its answer; ${TEAM_Q.none.length} price or own-plan questions stay what they were; ${TEAM_Q['team-vs-enterprise'].length} that set Judy Team beside Judy Enterprise get both; adding staff stays the seats feature`);
      // N10 the Arabic team answer, as Conroy writes it: the plan name never runs into a number, and both sums are isolated
      // left to right (review W3)
      const arT = await page.evaluate(async () => { const i = await import('/js/i18n.js'), A = await import('/js/advice.js'); await i.setLang('ar');
        const r = A.planFeatureAnswer(undefined, A.planFeatureAsk('Which plan is for my team of 8?')).text; await i.setLang('en'); return r; });
      check(/[\u0600-\u06FF]/.test(arT) && !/Judy Team[\s\u2066-\u2069]*\d/.test(arT) && /\u20668 × US\$50 = US\$400\u2069/.test(arT) && /\u20668 × US\$110 = US\$880\u2069/.test(arT), where,
        /Judy Team[\s\u2066-\u2069]*\d/.test(arT) ? `Arabic "Which plan is for my team of 8?" puts a number straight after Judy Team: "${arT.slice(0, 160)}"` : 'the Arabic team answer keeps Judy Team apart from the numbers, and both sums ("8 × US$50 = US$400", "8 × US$110 = US$880") are isolated left to right (review W3)');
      // N10 Judy Team is never "the smallest" plan in any feature answer (it ranks above the individual plans and the CRM)
      const smallestJT = await page.evaluate(async () => { const A = await import('/js/advice.js'), P = await import('/js/plans.js');
        return P.FEATURES.filter(f => (P.lowestPlanWith(f.id) || {}).id === 'judy-team' || /smallest[^.]*Judy Team/.test(A.planFeatureAnswer(undefined, { kind: 'feature', id: f.id }).text || '')).map(f => f.id); });
      check(!smallestJT.length, where, smallestJT.length ? `Judy Team is named the smallest plan for ${smallestJT.join(', ')}` : 'no feature answer names Judy Team as the smallest plan (every feature it has is on an individual plan or the CRM first)');
      // N10 js/plans.js carries Judy Team's seats from the file (build_plans picks seats, storageGBPerSeat, storageAddOns, signIn)
      const tm = await page.evaluate(async () => { const P = await import('/js/plans.js'); const s = P.teamSeat('standard'), p = P.teamSeat('premium');
        return { seats: P.TEAM && P.TEAM.seats, gb: P.TEAM && P.TEAM.storageGBPerSeat, sso: P.TEAM && P.TEAM.signIn, add: P.TEAM && (P.TEAM.storageAddOns || []).length, st: s && s.plan.name, pr: p && p.plan.name, fact: P.TEAM_FACT }; });
      const ef = await page.evaluate(async () => { const A = await import('/js/advice.js'); return A.ENTERPRISE_FACT || ''; });
      check(/On a Judy Enterprise bill, a Judy Team seat can take the place of a person's US\$25, at Judy Team's monthly price, and it counts toward the 10 people Judy Enterprise starts at/.test(tm.fact || '') && /Judy Team goes up to 150 people: for more, name Judy Enterprise/.test(tm.fact || '')
        && /a Team seat can take the place of a person's US\$25, at Team's monthly price, and it counts toward the 10 people/.test(ef), where,
        'TEAM_FACT says Judy Team goes up to 150 people and that a Team seat on a Judy Enterprise bill takes a person\'s US$25 at Team\'s monthly price, counting toward the 10; ENTERPRISE_FACT says the same (reviews F1, F5)');
      check(tm.seats?.min === 2 && tm.seats?.max === 150 && tm.gb === 5 && tm.sso?.ssoFromSeats === 5 && tm.add === 4 && tm.st === 'Javell Plan' && tm.pr === 'Sanja Plan' && /not available yet/.test(tm.fact || '') && !/Owner to/.test(tm.fact || ''), where,
        `js/plans.js: TEAM has 2 to 150 seats, 5 GB a seat, single sign-on from 5 seats and 4 storage add-ons; a Standard seat is ${tm.st}'s, a Premium seat ${tm.pr}'s; TEAM_FACT says single sign-on is not available yet`);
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
      // N10 a CRM-only business asks for a team plan: its CRM already has room for its team, then Judy Team, and the CRM line for a CRM business
      const ct = await ask(page, 'Which plan is for my team?'), ctx2 = ct.text.replace(/[’]/g, "'");
      const wantT = ['Your plan, CRM & Accounting, already has room for your team: each person signs in as themselves, and each extra person is US$14 a month.', TEAM.opener, TEAM.standard, TEAM.premium, TEAM.noCrmCrm];
      const missT = wantT.filter(x => !ctx2.includes(x));
      check(!missT.length && !ct.card && ct.chips.includes('What does Judy Team include?'), where, missT.length ? `CRM-only "Which plan is for my team?" → missing ${missT.map(x => `"${x.slice(0, 50)}"`).join(', ')} (got "${ctx2.slice(0, 160)}")` : `CRM-only "Which plan is for my team?" → "${ctx2.split('\n')[0]}", then Judy Team and the CRM line for a CRM business`);
      // with a number: the CRM's own total for them (the owner counted, US$14 for each extra person), never read as
      // everyone on the US$35 (review F3), then Judy Team's totals for each seat
      const c8 = await ask(page, 'Which plan is for my team of 8?'), c8t = c8.text.replace(/[’]/g, "'");
      const want8 = ['Your plan, CRM & Accounting, already has room for your team: each person signs in as themselves, and each extra person is US$14 a month.', 'For 8 people (you and 7 more), that is US$35 + 7 × US$14 = US$133 a month.', TEAM.opener, TEAM.count8, TEAM.noCrmCrm];
      const miss8 = want8.filter(x => !c8t.includes(x)), order8 = want8.every((x, i) => i === 0 || c8t.indexOf(x) > c8t.indexOf(want8[i - 1]));
      check(!miss8.length && order8 && !c8.card, where, miss8.length || !order8 ? `CRM-only "Which plan is for my team of 8?" → ${miss8.length ? `missing ${miss8.map(x => `"${x.slice(0, 60)}"`).join(', ')}` : 'out of order'} (got "${c8t.slice(0, 200)}")` : 'CRM-only "Which plan is for my team of 8?" → the CRM\'s US$14 for each extra person and its total for 8 (US$35 + 7 × US$14 = US$133), then Judy Team\'s totals for each seat and the CRM line for a CRM business');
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
      // N10 Judy Team in the Smart prompt, from the file: the seats, Javell Plan and Sanja Plan, no CRM, never the smallest
      check(/Judy Team is for teams of 2 to 150 people, each with their own seat and their own Conroy/.test(p1) && /A Standard seat is US\$50 a month \(or US\$45 a month paid yearly: US\$540 a seat for the year\) and has everything Javell Plan has/.test(p1)
        && /A Premium seat is US\$110 a month[^.]*Sanja Plan's amounts \(20X: 2,000 messages a month\)/.test(p1) && /Single sign-on is planned from 5 seats and is not available yet/.test(p1) && /Judy Team does not include the CRM/.test(p1)
        && /never Judy Team/.test(p1) && /name the plans that do \(Teeny Plan, Javell Plan, Sanja Plan, Steven Plan, Judy Team and Judy Enterprise\)/.test(p1) && !/Owner to confirm: the features of Judy Team/.test(p1), where,
        'the Smart prompt carries Judy Team from the file: 2 to 150 seats, a Standard seat with everything Javell Plan has (US$50, yearly US$45 / US$540), a Premium seat with Sanja Plan\'s amounts (US$110), single sign-on not available yet, no CRM, never the smallest plan; the Storefront plans include Judy Team');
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
