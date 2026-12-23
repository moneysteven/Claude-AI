// tools/qa-pricing.js · Part C (decided by the owner on 23 December 2026): the CRM price and Judy Enterprise, everywhere
// the price shows (docs/design-2026-12-22/BUILD-BRIEF-preview-round5.md "Part C (decided 23 December 2026)", C.8;
// docs/design-2026-12-23/pricing-crm-enterprise.md "Owner's decision"). Run through tools/qa.js (node tools/qa.js
// --r2=pricing; the full run includes it), which passes its helpers in, or on its own: node tools/qa-pricing.js (it
// runs node tools/qa.js --r2=pricing and exits with its code). CommonJS.
//
//   P1  totals (C.8 #7): 1 person 35 / 39 (today / once the cloud computer opens); 3 people 63 / 67; 14 people (13 named
//       in Sales 5, Customer service 4, Accounts 2, Operations 2, plus the owner) 217 / 221; 1 person and 25 client
//       companies 95 / 99; 3 people and 60 client companies 183 / 187; 1 person and 60 client companies 155 / 159; the
//       client companies counted in tens; places waiting for a name are not billed (63 today, 105 when everyone has
//       joined); the sample salon 91 / 95; the shared allowance; the 56-place big team with 5 named people: 105
//   P2  one source (C.8 #8): every number in CRM_FACT and ENTERPRISE_FACT equals the constants, and content/plans.json's
//       crm, judy-team and enterprise rows equal them; the PLANS rule and the FACTS sentence carry both facts and say
//       the cloud computer, client company folders and single sign-on are "not open yet"
//   P3  the pre-cloud note: US$35 today, US$39 "when it opens" with 30 days' notice, on the sign-up step, the CRM card and
//       in Conroy's answer; no cloud computer price line without "once the cloud computer opens" / "When … opens"
//   P4  Judy Enterprise: at least 10 people (the smallest bill US$650), 10 to 300 people self-serve, above 300 talk to us
//       first; in the constants, the fact, plans.json and Conroy's answer
//   P5  no stale price (C.8 #9): no "US$25 a person" for the CRM, no "US$25 a department", no seat words, none of the
//       paper's figures that were not decided, in content/strings.en.json, the 19 dictionaries (keys and values),
//       content/app.json, content/plans.json, js/advice.js, js/views/conroy.js, and the text of every route at 390 and
//       1440 for the sample salon, a new CRM business with places waiting, and a business without a CRM; every "US$25"
//       that is left sits in a Judy Enterprise sentence
//   P6  the words (C.8 #10, #12): every Part C string is in content/strings.en.json and in all 19 dictionaries; none says
//       "free", "no cost", "AI", "Want me to" / "Would you like me to" or a D.6 phrase, and none has an emoji;
//       "included" only for the owner and the 3 hours once the cloud computer opens; "I'm here for you" exactly; every
//       number typed into a Part C sentence (in js/crm.js, js/views/crm.js, js/advice.js, js/views/welcome.js, Account,
//       Tools, Home) equals its constant: crm.ALLOWANCE, crm.PACKS, crm.CLIENT_BLOCK_SIZE, ENTERPRISE_MIN_PEOPLE and
//       ENTERPRISE_MAX_SELF_SERVE, the 30 days' notice; a new sentence with a number fails until it is in the table
//       (review M-4)
//   P7  the money facts stay (C.8 #11): seller fee 3%, Whop's 2.7% + US$0.30 ("Whop sets that fee and can change it"),
//       lowest price US$9, "before Whop's processing fee"
//   P8  the CRM-only sign-up step with 1, 3 and 14 people: the live total on the people step, the plan's calculation and
//       total, the client-company stepper (44 px tap targets at 390), reduced motion (nothing slides), Arabic (the
//       calculation reads left to right inside the right-to-left page); '+' on the stepper is announced by a live region
//       that stays in the page (words review W-2)
//   CR  the Conroy review (F1–F10, 23 Dec): the CRM business's own "team plan" chip gets its own bill, never Judy Enterprise; who
//       signs in and presses Submit on tax websites (PORTALS rule and the offline answer); the number of people in an
//       Enterprise or Judy Team question (8 → no Enterprise total, 25 → US$1,025, 400 → talk to us first, Team for 12); the
//       add-ons, the cloud computer hours, single sign-on and yearly billing offline; "25 clients" from an accountant and
//       "team of 14"; price questions are not memories; client company folders "not open yet"; the facts once in the prompt.
//   P9  Conroy (C.8 #6, #15, and the screenshot questions): "How much is the CRM a month?", "How much is Enterprise?",
//       "How much is the CRM for 5 people?" in the sample salon; the owner is counted once whatever the words ("for me and
//       4 staff", "my 4 employees and me" and "5 people" are all US$91, said "(you and 4 more)"; review M-1); the cloud
//       computer and single sign-on get "not open yet" / "not available yet", never the salon's price list (M-6); "How do
//       I pay my GCT with the CRM?" and "… with the cloud computer?" still get the tax answer; a new CRM business with 3
//       people and 25 client companies gets C.5 word for word; the owner typed as a department's lead, or in "Add a
//       person", is never a second person (M-2)
//   P10 the CRM card in a new CRM business: the client-company stepper changes the total (25 → 31 client companies:
//       US$123 → US$143), the sums follow each key press before the box is left (61 → US$203; M-5), and "Add a person"
//       says what it adds; the stepper says today's total first, as the big number shows it, then the planned total while
//       places wait for a name (W-7); "Remove department" counts named people and places waiting for a name apart, as the
//       department's header does (W-3)
//   W-1 at 390 px with 125 client companies, in English, Russian and French, every line of the Plan and people card
//       (#crm) and of the CRM card (#home) fits inside the screen (the counted line wraps)
//   OA  the owner's answers (23 December 2026; the full checks are in tools/qa-plans.js): the dictated "Java plan" is the
//       Javell Plan, US$50 a month (8X), with its yearly price, the cloud computer browser not ready yet and the four
//       individual plans with their prices, offline and on screen (it was "I don't have that plan's price yet"); a retired
//       plan (Core Medium) still gets no price and no guess; "the Teenie plan yearly" is the Teeny Plan, not the CRM's
//       yearly answer; a "US$25" line that names the Teeny Plan (and no CRM, person, department or seat) is the Teeny
//       Plan's own price; a cloud computer line no longer passes by naming the provider question
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

if (require.main === module) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'qa.js'), '--r2=pricing', ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status == null ? 1 : r.status);
}

const CODES = ['ar', 'de', 'es', 'fil', 'fr', 'hi', 'ht', 'it', 'ja', 'jam', 'ko', 'nl', 'pt', 'ru', 'sw', 'tr', 'vi', 'yo', 'zh'];
const loadDict = code => { const s = fs.readFileSync(path.join(ROOT, 'js/i18n', `${code}.js`), 'utf8'); return JSON.parse(s.slice(s.indexOf('export default ') + 15, s.lastIndexOf('}') + 1)); };
// the app's own lookup key (js/i18n.js normalize): money, numbers and times become {0}, {1}… in order
const TOKEN = /#[0-9a-fA-F]{6}\b|(?:[A-Z]{1,3}\$|[$€£¥])?\d(?:[\d,.:/-]*\d)?%?/g;
const norm = s => { let i = 0; return String(s).replace(/\s+/g, ' ').trim().replace(TOKEN, () => `{${i++}}`); };
const ROUTES = ['welcome', 'home', 'conroy', 'create', 'library', 'tools', 'invoice', 'money', 'card', 'qr', 'crm', 'autopost', 'notes', 'brain', 'purchases', 'store', 'health', 'run', 'account', 'my-data'];

// C.8 #9: never anywhere a customer or Conroy sees it
const STALE = ['per person a month', 'as many seats', 'unlimited seats', 'seat used', 'seats used', 'Seats & plan', 'Add seats', 'open seat',
  'counts as a seat', '× US$25', 'US$25 a month for each department', 'US$25 a department', 'a month for each department'];
// the paper's figures that were not decided (the owner chose the top of each range)
const UNDECIDED = ['US$29', 'US$10 for each extra person', 'US$10 a month for each extra person', 'US$15 for each 10', 'US$15 a month for each 10',
  '10 more cloud computer hours: US$12', 'US$300 a month for', 'US$20 a month for each person', 'US$225'];
const staleIn = s => [...STALE, ...UNDECIDED].filter(w => String(s).toLowerCase().includes(w.toLowerCase()));
// a "US$25" is fine only in a Judy Enterprise sentence (the same string also says US$400 or Judy Enterprise)
// the owner's answers (23 December): Teeny Plan is US$25 a month, so a line that names the Teeny Plan (and no CRM,
// person, people, department or seat) carries the Teeny Plan's own price, not the CRM's old one
const bad25 = s => /US\$25(?![\d.,]\d)/.test(s) && !/US\$400|Judy Enterprise/.test(s) && !(/Teeny Plan/.test(s) && !/\bCRM\b|person|people|department|seat/i.test(s));
// a cloud computer price or hours line must say it waits for the cloud computer to open (CLOUD_COMPUTER_OPEN is false)
const cloudNow = s => /cloud computer/i.test(s) && /(US\$|\bhours?\b)/.test(s)
  && !/once the cloud computer opens|when the cloud computer opens|when it opens|is coming|not open yet|isn.t ready|real app/i.test(s);
const ssoNow = s => /single sign-on/i.test(s) && !/not (?:available|open) yet|once an identity provider|never (?:say|promise)|can be used today/i.test(s);

// Part C's own strings (C.4, C.5 and the screens), word for word: each in content/strings.en.json and in all 19 dictionaries
const PARTC = [
  // C.4 S1–S8
  'You, as many departments as you need, and 250 Smart assistant questions and 5 GB a month, shared by your team.',
  'You, as many departments as you need, and 250 Smart assistant questions, 5 GB and 3 hours of the cloud computer a month, shared by your team.',
  'Each person signs in as themselves and adds 70 questions and 1 GB.',
  'For accountants and bookkeepers. Each 10 add 50 questions and 5 GB.',
  'For accountants and bookkeepers. Each 10 add 50 questions, 5 GB and 5 hours of the cloud computer.',
  'The cloud computer for tax websites is coming. When it opens, your business price becomes {after} a month, with 3 hours of it each month. We tell you 30 days before, and the new price starts at your first renewal after it opens.',
  'Billed monthly in US dollars. You are the first person, included in your business price.',
  'Everyone signs in as themselves. Your departments share the questions and storage, and you can give a department its own share.',
  'Client company folders come with the real app.',
  'Client companies are counted in tens: 1 to 10 is one ten, 11 to 20 is two.',
  // the sign-up step and the CRM card
  'a month for your business', 'a month for each extra person', 'a month for each 10 client companies',
  'Do you keep books or file taxes for other companies?', 'One less client company', 'One more client company', 'Client companies',
  '{total} a month when everyone has joined', '{amount} a month when everyone has joined', 'You pay only for people who have joined. Today that is {amount} a month.',
  '{n} × {price}', '1 extra person × {extra}', '{n} extra people × {extra}',
  '1 client company, counted as 10: 1 × {block}', '{n} client companies: {tens} × {block}', '{n} client companies, counted as {rounded}: {tens} × {block}',
  'Not sure what to choose? Ask me. I\'m here for you.', 'Plan and people',
  'CRM & Accounting · {business} a month for your business · {extra} for each extra person · {block} for each 10 client companies',
  'Each extra person is {extra} a month. Places waiting for a name are not billed.', 'Waiting for a name',
  // C.5, Conroy
  'The CRM is {business} a month for your business, and that includes you. Each extra person is {extra} a month. Accountants and bookkeepers add {block} a month for each 10 client companies.',
  'Your CRM has 1 person (you), so that is {total} a month.', 'Your CRM has {n} people, so that is {calc} = {total} a month.',
  'Your CRM has 1 person (you) and {c} client companies, so that is {calc} = {total} a month.', 'Your CRM has {n} people and {c} client companies, so that is {calc} = {total} a month.',
  'For {n} people (you and {others} more), that is {calc} = {total} a month.', 'For 1 person, that is {total} a month.',
  'For 1 person and {c} client companies, that is {calc} = {total} a month.', 'For {n} people (you and {others} more) and {c} client companies, that is {calc} = {total} a month.',
  // review M-6 and M-2
  'The cloud computer for tax websites is not open yet. It comes only with the CRM.',
  "Single sign-on and directory sync are not available yet, so you can't buy them today. They are planned for Judy Enterprise.",
  "That's you. You are already included in your business price.",
  'Places waiting for a name are not billed. When everyone has joined, it will be {total} a month.',
  'Your departments share the questions and storage, and everyone signs in as themselves.',
  'When the cloud computer opens, your business price becomes {after} a month, with 3 hours of it included. You get 30 days\' notice first.',
  'Judy Enterprise is {org} a month for your organisation, plus {person} a month for each person, from 10 people. The smallest bill is {smallest} a month.',
  'Each month comes with {base} of shared use plus {each} for each person, for all of Meet Conroy and the CRM. After that, you pay ahead, inside a monthly limit you set.',
  'It is for 10 to 300 people. Above 300, talk to us first.',
  'Judy Team stays at {standard} or {premium} a seat a month, without the CRM.',
  '(Sample salon: the team is sample.)',
  // words review W-3 (the remove-department question) and W-7 (what the CRM card's stepper says)
  'Its 1 person loses access.', 'Its {n} people lose access.', 'Its 1 place waiting for a name goes too. Nothing is billed for it.',
  'Its {n} places waiting for a name go too. Nothing is billed for them.', '{amount} a month',
  // the Conroy review (F2, F3, F4, F8)
  'Judy Enterprise starts at {min} people. For 1 person, the CRM is {total} a month.',
  'Judy Enterprise starts at {min} people. For {n} people, Judy Team is {standard} or {premium} a seat a month, and the CRM is {calc} = {total} a month.',
  'For {n} people, talk to us first. You can sign up on your own for up to {max} people.',
  'For {n} people, that is {org} + {n} × {person} = {total} a month, with {shared} of shared use.',
  'For {n} people, Judy Team is {n} × {standard} = {total} a month, or {n} × {premium} = {premiumTotal} a month, without the CRM.',
  // the owner's answers (23 December): the plans have names and prices, so an unknown plan gets these
  "Meet Conroy doesn't have a plan by that name, so I won't guess a price.", 'The plans for one business owner, a month each: {list}.',
  'You can see your own plan in Account › Plan.', '{plan} is {price} a month, with {messages} messages a month ({x}).',
  'The CRM is billed monthly for now.',
  'Judy Enterprise can be paid yearly by invoice at {off}% off, after three monthly payments.',
  'On the CRM, 200 more Smart assistant questions are {price}, until your next bill.',
  'On the CRM, 10 GB more storage is {price} a month.',
  'Extras stop at your monthly limit for extras: {limit} unless you change it.',
  "The cloud computer isn't open yet, so there are no hours to buy today. When it opens, the CRM comes with 3 hours a month, and 10 more hours are {price}.",
  'Client company folders are not open yet. This is what they will cost when they open.',
  'On a tax or government website, you sign in with your own login and you press Submit. I never sign in, type a password or submit for you.',
  "The cloud computer isn't open yet. When it opens, I'll have your filing pack and a step-by-step checklist ready, and you do the signing in, the uploading and the Submit.",
  "If you file for a client, use your own login. Never use your client's password.",
  'Pay from your own bank or phone, or at a tax office.',
];
// "included" only for the owner and the 3 hours once the cloud computer opens (C.8 #10)
const INCLUDED_OK = /first person, included in your business price|You are (?:already )?included in your business price|that includes you|with 3 hours of it included|^Included$/;

module.exports = async function pricing(h) {
  const { browser, url, check, problem, newContext, watch, base, viewReady } = h;
  const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/strings.en.json'), 'utf8'));
  const enKeys = new Set(Array.isArray(en) ? en : Object.keys(en.strings || en));
  const dicts = Object.fromEntries(CODES.map(c => [c, loadDict(c)]));
  const PHRASES = (() => { const m = fs.readFileSync(path.join(__dirname, 'qa-round5-d.js'), 'utf8').match(/^const PHRASES = (\/.+\/[a-z]*);$/m); return m ? eval(m[1]) : null; })();   // the D.6 list, one source

  /* ---------- P1 + P2 + P4 + P7: the model, the facts and the plans file (in the page, from the app's own modules) */
  {
    const where = 'pricing · totals, one source, Enterprise';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      const r = await page.evaluate(async () => {
        const c = await import('/js/crm.js'), A = await import('/js/advice.js'), b = await import('/js/business.js'), d = await import('/js/data.js');
        const both = q => [c.priceFor(q), c.priceFor(q, { cloudOpen: true })];
        const org14 = { departments: [['Sales', 5], ['Customer service', 4], ['Accounts', 2], ['Operations', 2]].map(([name, n]) => ({ name, people: Array.from({ length: n }, (_, i) => ({ id: `${name}${i}`, name: `${name} ${i + 1}` })) })) };
        const waiting = { departments: [{ name: 'Sales', people: [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }, { id: 'c', name: '' }, { id: 'd', name: '' }, { id: 'e', name: '' }] }] };
        const sample = c.get('sample');
        // the big team (qa.js round 3): 59 places in six departments, 5 of them named
        const p = b.add({ kind: 'crm', name: 'QA Pricing Big Team', nameFrom: 'owner', stage: 'running', owner: 'Marcia', country: 'US', currency: 'USD' }, { activate: false });
        c.create({ businessId: p.id, company: 'QA Pricing Big Team', owner: { name: 'Marcia Grant', email: 'marcia@example.com' }, country: 'US', currency: 'USD',
          departments: [{ name: 'Sales', seats: 20 }, { name: 'Accounting', seats: 15 }, { name: 'Customer service', seats: 10 }, { name: 'Operations', seats: 10 }, { name: 'Marketing', seats: 2 }, { name: 'Human resources', seats: 2 }] });
        c.get(p.id).departments[0].people.slice(0, 5).forEach((x, i) => c.updatePerson(p.id, x.id, { name: `Person ${i + 1}` }));
        const big = c.get(p.id);
        const ent = A.planPriceAnswer(b.active(), null, 'enterprise').text;
        // review M-1: the owner is counted once, whatever the words
        const quotes = ['How much is the CRM for 5 people?', 'How much is the CRM for me and 4 staff?', 'How much is the CRM for my 4 employees and me?', 'the CRM for 4 staff',
          'for 5 people including me', 'for me and 4 people', 'for 3 extra people', 'for 4 workers', 'for 4 team members', 'for 20 users', 'for 25 client companies', 'for me and 2 staff and 25 client companies']
          .map(q => { const x = A.planQuoteFrom(q); return x ? `${x.people}/${x.clientCompanies}` : 'null'; });
        // review M-2: the owner's own name as a department's lead is "Me for now", never a second person
        const lp = b.add({ kind: 'crm', name: 'QA Owner Lead', nameFrom: 'owner', stage: 'running', owner: 'Dana', country: 'JM', currency: 'JMD' }, { activate: false });
        const leadCase = who => {
          c.create({ businessId: lp.id, company: 'QA Owner Lead', owner: { name: 'Dana Brown', email: 'dana@example.com' }, departments: [{ name: 'Sales', seats: 1 }] });
          const o = c.setLead(lp.id, c.get(lp.id).departments[0].id, { name: who });
          return [c.peopleCount(o), c.monthlyUSD(o), o.departments[0].lead || o.departments[0].people.find(x => x.role === 'manager')?.name || ''];
        };
        const leads = { full: leadCase('Dana Brown'), lower: leadCase('  dana brown '), first: leadCase('Dana'), other: leadCase('Kerry Lee') };
        c.forget(lp.id); b.remove?.(lp.id);
        // review M-6: a business without a CRM hears the US$39 note too
        const bothTxt = A.planPriceAnswer(b.active(), null, 'both').text;
        const which = ['How much is the cloud computer?', 'How much is single sign-on?', 'What does directory sync cost?', 'How much is Enterprise?', 'How much is the CRM?', 'How much is Meet Conroy?'].map(q => A.planWhich(q, false));
        // the Conroy review: F1 "team plan", F4 the topics, F6 how accountants and owners say it, F3 + F8 the answers
        const qs = q => { const x = A.planQuoteFrom(q); return x ? `${x.people}/${x.clientCompanies}` : 'null'; };
        const answer = (q, w) => A.planPriceAnswer(b.active(), null, w || A.planWhich(q, false), A.planQuoteFrom(q), A.planTopic(q), q).text;
        const review = {
          team: [A.planWhich('How much will my team plan cost a month?', true), A.planWhich('How much will my team plan cost a month?', false), A.planWhich('How much is Judy Enterprise for my team?', true)],
          topics: ['How much are extra cloud computer hours?', 'How much are 200 more questions?', 'How much is 10 GB more storage?', 'Do you have single sign-on?', 'Can I pay the CRM yearly?', 'How much is the Java plan?', 'How much is the CRM?', 'I teach Java programming. How much is the CRM?', 'How much is the Core Medium plan?', 'How much is the Teenie plan yearly?'].map(A.planTopic),
          said: ["I'm an accountant with 25 clients. How much is the CRM a month?", 'How much would the CRM cost for my team of 14?', 'How much is the CRM for a salon with 40 clients?', 'I keep books for 60 clients, what would the CRM cost?', 'How much is the CRM for my 200 clients?'].map(qs),
          ent: Object.fromEntries([['e8', 'How much is Enterprise for 8 people?'], ['e8s', 'Our organisation has 8 staff, what would Enterprise cost per month?'], ['e25', 'How much is Judy Enterprise for 25 people?'], ['e10', 'How much is Enterprise for 10 people?'],
            ['e300', 'How much is Enterprise for 300 people?'], ['e400', 'How much is Enterprise for 400 people?'], ['t12', 'How much is Judy Team for 12 people?']].map(([k2, q]) => [k2, answer(q)])),
          topic: Object.fromEntries([['hours', 'Can I buy more cloud hours? How much?'], ['questions', 'How much are 200 more questions?'], ['storage', 'How much is 10 GB more storage?'], ['sso', 'Does Judy Enterprise come with single sign-on? How much does it cost?'],
            ['yearly', 'Can I pay the CRM yearly? How much?'], ['entYear', 'How much is Enterprise if we pay for the whole year?'], ['java', 'How much is the Java plan?'], ['core', 'How much is the Core Medium plan?'], ['cc', "I'm an accountant with 25 clients. How much is the CRM a month?"], ['team14', 'How much would the CRM cost for my team of 14?'], ['salon', 'How much is the CRM for a salon with 40 clients?']].map(([k2, q]) => [k2, answer(q)])),
          portal: [A.portalAnswer(b.active(), 'can you log in to taj for me and file my gct?'), A.portalAnswer(b.active(), 'i file taxes for my clients. can you sign in to taj with my client\'s password?')].map(x => x.text),
        };
        // review M-4: the Part C sentences, as the app says them in English
        const sayings = { words: c.priceWords(), wordsOpen: c.priceWords({ cloudOpen: true }) };
        return {
          k: { BUSINESS_USD: c.BUSINESS_USD, BUSINESS_BEFORE_CLOUD_USD: c.BUSINESS_BEFORE_CLOUD_USD, CLOUD_COMPUTER_OPEN: c.CLOUD_COMPUTER_OPEN, EXTRA_PERSON_USD: c.EXTRA_PERSON_USD,
            CLIENT_BLOCK_USD: c.CLIENT_BLOCK_USD, CLIENT_BLOCK_SIZE: c.CLIENT_BLOCK_SIZE, QUESTIONS_PACK_USD: c.QUESTIONS_PACK_USD, STORAGE_PACK_USD: c.STORAGE_PACK_USD,
            HOURS_PACK_USD: c.HOURS_PACK_USD, EXTRAS_LIMIT_USD: c.EXTRAS_LIMIT_USD, PACKS: c.PACKS, ALLOWANCE: c.ALLOWANCE,
            ENTERPRISE_ORG_USD: A.ENTERPRISE_ORG_USD, ENTERPRISE_PERSON_USD: A.ENTERPRISE_PERSON_USD, ENTERPRISE_MIN_PEOPLE: A.ENTERPRISE_MIN_PEOPLE,
            ENTERPRISE_MAX_SELF_SERVE: A.ENTERPRISE_MAX_SELF_SERVE, ENTERPRISE_SMALLEST_USD: A.ENTERPRISE_SMALLEST_USD, ENTERPRISE_SHARED_BASE_USD: A.ENTERPRISE_SHARED_BASE_USD,
            ENTERPRISE_SHARED_PER_PERSON_USD: A.ENTERPRISE_SHARED_PER_PERSON_USD, TEAM_SEAT_USD: A.TEAM_SEAT_USD, businessNow: c.businessUSD(), businessOpen: c.businessUSD({ cloudOpen: true }) },
          t1: both({ people: 1 }), t3: both({ people: 3 }), t14: [c.monthlyUSD(org14), c.monthlyUSD(org14, { cloudOpen: true }), c.peopleCount(org14)],
          t1c25: both({ people: 1, clientCompanies: 25 }), t3c60: both({ people: 3, clientCompanies: 60 }), t1c60: both({ people: 1, clientCompanies: 60 }),
          blocks: [0, 1, 10, 11, 25, 60].map(c.clientBlocks),
          waiting: [c.monthlyUSD(waiting), c.plannedUSD(waiting), c.peopleCount(waiting), c.openPlaces(waiting)],
          sample: sample ? [c.monthlyUSD(sample), c.monthlyUSD(sample, { cloudOpen: true }), c.peopleCount(sample)] : null,
          al: [c.allowanceFor({ people: 3, clientCompanies: 60 }), c.allowanceFor({ people: 3, clientCompanies: 60 }, { cloudOpen: true })],
          big: [c.monthlyUSD(big), c.peopleCount(big), c.openPlaces(big) + c.peopleCount(big)],
          calc: c.calcText(c.billFor({ people: 3, clientCompanies: 25 })), words: c.priceWords(), wordsOpen: c.priceWords({ cloudOpen: true }),
          CRM_FACT: A.CRM_FACT, ENTERPRISE_FACT: A.ENTERPRISE_FACT, plansRule: A.RULE_PARTS.plans, portals: A.RULE_PARTS.portals, rules: A.RULES, ent, quotes, leads, bothTxt, which, sayings, review,
          whop: { feePct: d.WHOP.feePct, minPriceUSD: d.WHOP.minPriceUSD, processingFee: d.WHOP.processingFee },
        };
      });
      const k = r.k;
      check(JSON.stringify(r.t1) === '[35,39]' && JSON.stringify(r.t3) === '[63,67]' && JSON.stringify(r.t14) === '[217,221,14]', where, `1 person ${r.t1.join(' / ')}, 3 people ${r.t3.join(' / ')}, 14 people (Sales 5, Customer service 4, Accounts 2, Operations 2 + you) ${r.t14.slice(0, 2).join(' / ')}`);
      check(JSON.stringify(r.t1c25) === '[95,99]' && JSON.stringify(r.t3c60) === '[183,187]' && JSON.stringify(r.t1c60) === '[155,159]', where, `client companies: 1 person + 25 → ${r.t1c25.join(' / ')}, 3 people + 60 → ${r.t3c60.join(' / ')}, 1 person + 60 → ${r.t1c60.join(' / ')}`);
      check(JSON.stringify(r.blocks) === '[0,1,1,2,3,6]', where, `counted in tens, rounded up: 0, 1, 10, 11, 25, 60 → ${r.blocks.join(', ')}`);
      check(JSON.stringify(r.waiting) === '[63,105,3,3]', where, `places waiting for a name are not billed: you + 2 named + 3 waiting → US$${r.waiting[0]} today, US$${r.waiting[1]} when everyone has joined`);
      check(r.sample && r.sample[0] === 91 && r.sample[1] === 95 && r.sample[2] === 5, where, `the sample salon: ${r.sample && r.sample[2]} people → US$${r.sample && r.sample[0]} / US$${r.sample && r.sample[1]}`);
      check(JSON.stringify(r.al[0]) === '{"questions":690,"gb":37,"hours":0}' && JSON.stringify(r.al[1]) === '{"questions":690,"gb":37,"hours":33}', where, `allowance, 3 people + 60 client companies: ${JSON.stringify(r.al[0])}, once the cloud computer opens ${JSON.stringify(r.al[1])}`);
      check(r.big[0] === 105 && r.big[1] === 6, where, `the big team (${r.big[2]} places, 5 named + you): US$${r.big[0]} a month`);
      check(r.calc === 'US$35 + 2 × US$14 + 3 × US$20', where, `the calculation: "${r.calc}"`);
      // P2 one source
      const US = n => `US$${Number(n).toLocaleString('en-US')}`;
      const okK = k.BUSINESS_USD === 39 && k.BUSINESS_BEFORE_CLOUD_USD === 35 && k.CLOUD_COMPUTER_OPEN === false && k.EXTRA_PERSON_USD === 14 && k.CLIENT_BLOCK_USD === 20
        && k.CLIENT_BLOCK_SIZE === 10 && k.QUESTIONS_PACK_USD === 16 && k.STORAGE_PACK_USD === 5 && k.HOURS_PACK_USD === 15 && k.EXTRAS_LIMIT_USD === 50
        && k.ENTERPRISE_ORG_USD === 400 && k.ENTERPRISE_PERSON_USD === 25 && k.ENTERPRISE_MIN_PEOPLE === 10 && k.ENTERPRISE_MAX_SELF_SERVE === 300 && k.ENTERPRISE_SMALLEST_USD === 650
        && k.ENTERPRISE_SHARED_BASE_USD === 100 && k.ENTERPRISE_SHARED_PER_PERSON_USD === 10 && JSON.stringify(k.TEAM_SEAT_USD) === '[50,110]' && k.businessNow === 35 && k.businessOpen === 39;
      check(okK, where, 'the constants are the decided prices: 35 / 39, 14, 20 for each 10, 16, 5, 15, limit 50; Judy Enterprise 400 + 25, 10 to 300 people, smallest 650; Judy Team 50 / 110');
      const crmNums = [k.BUSINESS_BEFORE_CLOUD_USD, k.BUSINESS_USD, k.EXTRA_PERSON_USD, k.CLIENT_BLOCK_USD, k.QUESTIONS_PACK_USD, k.STORAGE_PACK_USD, k.HOURS_PACK_USD, k.EXTRAS_LIMIT_USD].map(US);
      const entNums = [k.ENTERPRISE_ORG_USD, k.ENTERPRISE_PERSON_USD, k.ENTERPRISE_SMALLEST_USD, k.ENTERPRISE_SHARED_BASE_USD, k.ENTERPRISE_SHARED_PER_PERSON_USD, ...k.TEAM_SEAT_USD].map(US);
      const amounts = s => [...new Set((s.match(/US\$\d+(?:,\d{3})*(?:\.\d+)?/g) || []))];
      const crmExtra = amounts(r.CRM_FACT).filter(a => !crmNums.includes(a)), entExtra = amounts(r.ENTERPRISE_FACT).filter(a => !entNums.includes(a));
      check(crmNums.every(a => r.CRM_FACT.includes(a)) && !crmExtra.length && /not open yet/.test(r.CRM_FACT), where, `CRM_FACT names exactly ${crmNums.join(', ')}${crmExtra.length ? ` (and stray ${crmExtra.join(', ')})` : ''}, and "not open yet"`);
      check(entNums.every(a => r.ENTERPRISE_FACT.includes(a)) && !entExtra.length && /10 to 300 people/.test(r.ENTERPRISE_FACT) && /above 300 people they talk to us first/.test(r.ENTERPRISE_FACT)
        && /not available yet/.test(r.ENTERPRISE_FACT), where, `ENTERPRISE_FACT names exactly ${entNums.join(', ')}${entExtra.length ? ` (and stray ${entExtra.join(', ')})` : ''}, 10 to 300 people, single sign-on "not available yet"`);
      const AL = k.ALLOWANCE;
      check([`${AL.business.questions} Smart assistant questions`, `${AL.business.gb} GB a month`, `${AL.business.hours} cloud computer hours`, `adds ${AL.person.questions} questions and ${AL.person.gb} GB`,
        `adds ${AL.block.questions} questions and ${AL.block.gb} GB, and ${AL.block.hours} cloud computer hours`].every(x => r.CRM_FACT.includes(x)), where, 'CRM_FACT carries the allowances from crm.ALLOWANCE (250 questions, 5 GB, 3 hours; +70 and +1 GB; +50, +5 GB and +5 hours)');
      check(r.plansRule.includes(r.CRM_FACT) && r.plansRule.includes(r.ENTERPRISE_FACT) && /can be used today/.test(r.plansRule) && r.rules.includes(r.plansRule), where, 'the PLANS rule carries both facts and "never say … can be used today"');
      // P6 (review M-4): every number typed into a Part C sentence equals its constant, and no sentence with a plan number
      // is left out of this table (the numbers in order; "1" alone is grammar, "1 person", and not checked)
      {
        const P = k.PACKS, BS = k.CLIENT_BLOCK_SIZE, EMIN = k.ENTERPRISE_MIN_PEOPLE, EMAX = k.ENTERPRISE_MAX_SELF_SERVE, NOTICE = 30, A0 = AL.business, A1 = AL.person, A2 = AL.block;
        const TABLE = [
          ['You, as many departments as you need, and 250 Smart assistant questions, 5 GB and 3 hours of the cloud computer a month, shared by your team.', [A0.questions, A0.gb, A0.hours]],
          ['You, as many departments as you need, and 250 Smart assistant questions and 5 GB a month, shared by your team.', [A0.questions, A0.gb]],
          ['Each person signs in as themselves and adds 70 questions and 1 GB.', [A1.questions, A1.gb]],
          ['For accountants and bookkeepers. Each 10 add 50 questions, 5 GB and 5 hours of the cloud computer.', [BS, A2.questions, A2.gb, A2.hours]],
          ['For accountants and bookkeepers. Each 10 add 50 questions and 5 GB.', [BS, A2.questions, A2.gb]],
          ['The cloud computer for tax websites is coming. When it opens, your business price becomes {after} a month, with 3 hours of it each month. We tell you 30 days before, and the new price starts at your first renewal after it opens.', [A0.hours, NOTICE]],
          ['Client companies are counted in tens: 1 to 10 is one ten, 11 to 20 is two.', [1, BS, BS + 1, 2 * BS]],
          ['1 client company, counted as 10: 1 × {block}', [1, BS, 1]],
          ['When the cloud computer opens, your plan includes 3 hours a month, shared by your team, and each 10 client companies add 5 more. 10 more hours: {price}.', [A0.hours, BS, A2.hours, P.hours]],
          ['CRM & Accounting · {business} a month for your business · {extra} for each extra person · {block} for each 10 client companies', [BS]],
          ['200 more Smart assistant questions: {price}', [P.questions]],
          ['10 GB more storage: {price} a month', [P.gb]],
          ['10 more cloud computer hours: {price}', [P.hours]],
          ['10 more cloud computer hours: {price}, once the cloud computer opens', [P.hours]],
          ['The CRM is {business} a month for your business, and that includes you. Each extra person is {extra} a month. Accountants and bookkeepers add {block} a month for each 10 client companies.', [BS]],
          ['Judy Enterprise is {org} a month for your organisation, plus {person} a month for each person, from 10 people. The smallest bill is {smallest} a month.', [EMIN]],
          ["When the cloud computer opens, your business price becomes {after} a month, with 3 hours of it included. You get 30 days' notice first.", [A0.hours, NOTICE]],
          ['It is for 10 to 300 people. Above 300, talk to us first.', [EMIN, EMAX, EMAX]],
          ['a month for each 10 client companies', [BS]],
          // the Conroy review (F4): the add-on and cloud computer hour lines
          ['On the CRM, 200 more Smart assistant questions are {price}, until your next bill.', [P.questions]],
          ['On the CRM, 10 GB more storage is {price} a month.', [P.gb]],
          ["The cloud computer isn't open yet, so there are no hours to buy today. When it opens, the CRM comes with 3 hours a month, and 10 more hours are {price}.", [A0.hours, P.hours]],
        ];
        const numsIn = s => (String(s).replace(/\{\w+\}/g, '').match(/\d+/g) || []).map(Number);
        const wrong = TABLE.filter(([s, want]) => JSON.stringify(numsIn(s)) !== JSON.stringify(want)).map(([s, want]) => `"${s.slice(0, 50)}" has ${numsIn(s).join(', ')}, the constants say ${want.join(', ')}`);
        // the strings in the app's code: every literal t('…') with a plan number must be in the table, word for word
        const lits = []; const tRx = /\bt\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/g;
        for (const f of ['js/crm.js', 'js/views/crm.js', 'js/advice.js', 'js/views/welcome.js', 'js/views/account.js', 'js/views/tools.js', 'js/views/home.js']) {
          const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
          for (const m of src.matchAll(tRx)) lits.push([f, (m[1] ?? m[2] ?? m[3]).replace(/\\(['"`\\])/g, '$1')]);
        }
        const PLANWORD = /question|\bGB\b|\bhours?\b|client compan|people|person|notice|days before|Enterprise/i;
        const known = new Set(TABLE.map(([s]) => s));
        const loose = lits.filter(([, s]) => PLANWORD.test(s) && numsIn(s).some(n => n !== 1) && !known.has(s)).map(([f, s]) => `${f}: "${s.slice(0, 60)}"`);
        const gone = TABLE.filter(([s]) => !lits.some(([, x]) => x === s)).map(([s]) => `"${s.slice(0, 50)}"`);
        // and what the app says in English (priceWords, Conroy's answers) carries the same numbers
        const said = [r.sayings.words.allowance, r.sayings.words.person, r.sayings.words.clients, r.sayings.words.cloudNote, r.sayings.words.tens, r.sayings.wordsOpen.allowance, r.sayings.wordsOpen.clients, r.ent];
        const saidOk = said.every(x => x && !/\{\w+\}/.test(x)) && r.sayings.words.allowance.includes(`${A0.questions} Smart assistant questions and ${A0.gb} GB`) && r.sayings.wordsOpen.allowance.includes(`${A0.hours} hours of the cloud computer`)
          && r.ent.includes(`from ${EMIN} people`) && r.ent.includes(`It is for ${EMIN} to ${EMAX} people. Above ${EMAX}`);
        check(!wrong.length && !loose.length && !gone.length && saidOk, where, wrong.length || loose.length || gone.length || !saidOk
          ? `numbers in the Part C sentences: ${[...wrong, ...loose.map(x => `not in the table: ${x}`), ...gone.map(x => `no longer in the code: ${x}`), ...(saidOk ? [] : ['priceWords or the Enterprise answer do not carry the constants'])].slice(0, 6).join(' | ')}`
          : `P6: the numbers in ${TABLE.length} Part C sentences equal the constants (250 / 5 GB / 3 h, +70 / 1 GB, each ${BS}: +50 / 5 GB / 5 h, packs ${P.questions} / ${P.gb} GB / ${P.hours} h, Enterprise ${EMIN} to ${EMAX}, ${NOTICE} days), and no other sentence in the code types a plan number`);
      }
      // review M-1: the owner is counted once
      check(JSON.stringify(r.quotes) === JSON.stringify(['5/0', '5/0', '5/0', '5/0', '5/0', '5/0', '4/0', '5/0', '5/0', '20/0', '1/25', '3/25']), where,
        `the people in a price question count the owner once: "5 people", "me and 4 staff", "my 4 employees and me", "4 staff", "5 people including me", "me and 4 people", "4 workers", "4 team members" → 5; "3 extra people" → 4; "20 users" → 20; "25 client companies" → you + 25; "me and 2 staff and 25 client companies" → 3 + 25 (${r.quotes.join(', ')})`);
      // review M-2: the owner's own name as a lead
      const L2 = r.leads;
      check(JSON.stringify(L2.full) === '[1,35,"owner"]' && JSON.stringify(L2.lower) === '[1,35,"owner"]' && JSON.stringify(L2.first) === '[1,35,"owner"]' && JSON.stringify(L2.other) === '[2,49,"Kerry Lee"]', where,
        `the owner typed as a department's lead ("Dana Brown", " dana brown ", "Dana") stays 1 person / US$35 and leads it for now (${[L2.full, L2.lower, L2.first].map(x => x.join(' ')).join(' · ')}); another name is a second person (${L2.other.join(' ')})`);
      // review M-6
      check(/When the cloud computer opens, your business price becomes US\$39 a month/.test(r.bothTxt) && /The CRM is US\$35/.test(r.bothTxt) && /Judy Enterprise is US\$400/.test(r.bothTxt)
        && JSON.stringify(r.which) === '["cloud","sso","sso","enterprise","crm","both"]', where, `a business without a CRM hears the US$39 note with the US$35 price; the cloud computer, single sign-on and directory sync have their own answers (${r.which.join(', ')})`);
      const csrc = fs.readFileSync(path.join(ROOT, 'js/views/conroy.js'), 'utf8');
      // (review F9 replaced the old check "FACTS interpolates ${CRM_FACT} and ${ENTERPRISE_FACT}": the facts now sit once in
      // PLANS. This line checks FACTS points there and says "not open yet"; the "Smart prompt" block below checks the prompt
      // Conroy really sends carries each fact exactly once, with the PORTALS rule.)
      const factsLine = (csrc.match(/`FACTS: [^\n]+/) || [''])[0];
      check(/Never quote Meet Conroy plan prices or usage numbers except those in PLANS below\. The cloud computer, client company folders and single sign-on are not open yet\./.test(factsLine)
        && /PORTALS below/.test(factsLine) && !/\$\{(?:CRM_FACT|ENTERPRISE_FACT)\}/.test(factsLine), where, 'the FACTS sentence points to PLANS for every price, says the cloud computer, client company folders and single sign-on are "not open yet", and points to PORTALS');
      // the Conroy review: F5 fewer than 10 people, F2 the PORTALS rule
      check(r.ENTERPRISE_FACT.includes(`With fewer than ${k.ENTERPRISE_MIN_PEOPLE} people, say Judy Enterprise starts at ${k.ENTERPRISE_MIN_PEOPLE} people and the smallest bill is ${US(k.ENTERPRISE_SMALLEST_USD)} a month, never quote a smaller Enterprise total`), where,
        'ENTERPRISE_FACT: with fewer than 10 people, Judy Enterprise starts at 10 and the smallest bill is US$650; "never quote a smaller Enterprise total" (review F5)');
      check(!!r.portals && r.rules.includes(r.portals) && /never signs in/.test(r.portals) && /presses Submit/.test(r.portals) && /never types or asks for a password/.test(r.portals) && /never presses Submit, File or Pay/.test(r.portals)
        && /own bank or device or at a tax office/.test(r.portals) && /never a client's password/.test(r.portals), where, 'the PORTALS rule is in RULES: the person signs in, presses Submit and pays; Conroy never signs in, types a password or presses Submit, File or Pay; an accountant uses their own login (review F2)');
      {
        const R = r.review, E = R.ent, T = R.topic;
        check(JSON.stringify(R.team) === '["crm","enterprise","enterprise"]', where, `"How much will my team plan cost a month?" is the CRM for a CRM business and Judy Enterprise without one; "Judy Enterprise" stays Enterprise (${R.team.join(', ')}) (review F1)`);
        check(JSON.stringify(R.topics) === '["hours","questions","storage","sso","yearly","individual",null,null,"other","individual"]', where, `the topics: cloud hours, 200 questions, 10 GB, single sign-on, yearly, the "Java plan" (the Javell Plan, an individual plan), none, none ("I teach Java programming" is not a plan), a retired plan (other), "the Teenie plan yearly" (the Teeny Plan, not the yearly CRM) (${R.topics.join(', ')}) (review F4; the owner's answers, 23 December)`);
        check(JSON.stringify(R.said) === '["1/25","14/0","null","1/60","null"]', where, `"an accountant with 25 clients" → you + 25 client companies, "my team of 14" → 14, "a salon with 40 clients" → no client companies, "books for 60 clients" → 60, "my 200 clients" → none (${R.said.join(', ')}) (review F6)`);
        const amounts = s => (s.match(/US\$[\d,]+/g) || []).map(x => Number(x.slice(3).replace(/,/g, '')));
        const entTotal = s => { const m = s.match(/For \d+ people, that is US\$400 \+ \d+ × US\$25 = US\$([\d,]+) a month/); return m ? Number(m[1].replace(/,/g, '')) : null; };
        const under = [E.e8, E.e8s].every(s => s.includes('Judy Enterprise starts at 10 people. For 8 people, Judy Team is US$50 or US$110 a seat a month, and the CRM is US$35 + 7 × US$14 = US$133 a month.') && entTotal(s) === null && !/US\$600\b|US\$400 \+ 8 ×/.test(s));
        check(under, where, '8 people (and "8 staff"): Judy Enterprise starts at 10 people, Judy Team US$50 or US$110 a seat, the CRM US$35 + 7 × US$14 = US$133; no Enterprise total under US$650 (review F3)');
        check(E.e25.includes('For 25 people, that is US$400 + 25 × US$25 = US$1,025 a month, with US$350 of shared use.') && E.e10.includes('US$400 + 10 × US$25 = US$650 a month, with US$200 of shared use.')
          && E.e300.includes('US$400 + 300 × US$25 = US$7,900 a month, with US$3,100 of shared use.'), where, '25 people → US$400 + 25 × US$25 = US$1,025 (US$350 shared use); 10 → US$650; 300 → US$7,900 (review F3)');
        check(E.e400.includes('For 400 people, talk to us first. You can sign up on your own for up to 300 people.') && entTotal(E.e400) === null && !/US\$10,400/.test(E.e400), where, '400 people → talk to us first, up to 300 on your own, no total (review F3)');
        check(E.t12.includes('For 12 people, Judy Team is 12 × US$50 = US$600 a month, or 12 × US$110 = US$1,320 a month, without the CRM.'), where, 'Judy Team for 12 people → 12 × US$50 = US$600 or 12 × US$110 = US$1,320 (review F3)');
        check(T.hours.startsWith("The cloud computer isn't open yet, so there are no hours to buy today. When it opens, the CRM comes with 3 hours a month, and 10 more hours are US$15.")
          && Object.values(T).every(s => !/US\$15\b/.test(s) || /when it opens|when the cloud computer opens/i.test(s)), where, 'cloud hours → not open yet, no hours to buy today, 10 more for US$15 when it opens; no US$15 anywhere without "when it opens" (review F4)');
        check(T.questions.startsWith('On the CRM, 200 more Smart assistant questions are US$16, until your next bill.') && T.questions.includes('Extras stop at your monthly limit for extras: US$50 unless you change it.')
          && T.storage.startsWith('On the CRM, 10 GB more storage is US$5 a month.') && T.storage.includes('US$50 unless you change it'), where, '200 questions → US$16, 10 GB → US$5 a month, both with the US$50 limit for extras (review F4)');
        check(/^Single sign-on and directory sync are not available yet/.test(T.sso) && !/US\$250/.test(T.sso), where, 'single sign-on with Judy Enterprise → not available yet first, no price for it (review F4)');
        check(T.yearly.startsWith('The CRM is billed monthly for now.') && !/5% off/.test(T.yearly) && T.entYear.startsWith('Judy Enterprise can be paid yearly by invoice at 5% off, after three monthly payments.'), where, 'yearly: the CRM is billed monthly for now; Judy Enterprise yearly by invoice at 5% off after three monthly payments (review F4)');
        // the owner's answers (23 December): the "Java plan" of the dictation is the Javell Plan, US$50 a month (8X), from
        // content/plans.json; a plan Meet Conroy doesn't have still gets no price and no guess
        check(T.java.startsWith('Javell Plan is US$50 a month, with 800 messages a month (8X).') && T.java.includes('Paid yearly, it is US$45 a month, or US$540 for the year.')
          && T.java.includes("It has 8 hours a month of My Employee live work on the cloud computer browser. That isn't ready yet: it's planned for the real app.")
          && T.java.replace(/\u00A0/g, ' ').includes('The plans for one business owner, a month each: Teeny Plan US$25, Javell Plan US$50, Sanja Plan US$110, and Steven Plan US$230.')
          && ['Teeny Plan US$25', 'Javell Plan US$50', 'Sanja Plan US$110', 'Steven Plan US$230'].every(x => T.java.includes(x.replace(/ /g, '\u00A0')))
          && JSON.stringify(amounts(T.java).filter(n => ![25, 50, 110, 230, 45, 540].includes(n))) === '[]' && !/Java plan|\[Owner to/.test(T.java), where,
          '"How much is the Java plan?" → "Javell Plan is US$50 a month, with 800 messages a month (8X).", yearly US$45 / US$540, the browser not ready yet, and the four plans with their prices in the app\'s list words, each name and price kept on one line (review W-10); no other amount (the owner\'s answers, 23 December)');
        check(T.core.startsWith("Meet Conroy doesn't have a plan by that name, so I won't guess a price.") && !/Core Medium is|Core Medium plan is/.test(T.core), where, '"How much is the Core Medium plan?" → Meet Conroy doesn\'t have a plan by that name, no guess; then the plans that exist (review F4)');
        check(T.cc.includes('For 1 person and 25 client companies, that is US$35 + 3 × US$20 = US$95 a month.') && T.cc.includes('Client company folders are not open yet. This is what they will cost when they open.')
          && T.team14.includes('For 14 people (you and 13 more), that is US$35 + 13 × US$14 = US$217 a month.') && !/client compan(?:y|ies), that is|folders are not open/.test(T.team14)
          && !/US\$20 =|client companies, that is|folders are not open/.test(T.salon), where, 'an accountant with 25 clients → US$95 with "Client company folders are not open yet"; team of 14 → US$217; a salon with 40 clients → no client-company line (review F6, F8)');
        const [p1, p2] = R.portal;
        check(p1.startsWith('On a tax or government website, you sign in with your own login and you press Submit. I never sign in, type a password or submit for you.') && /isn't open yet/.test(p1) && p1.includes('Pay from your own bank or phone, or at a tax office.')
          && !/client's password/.test(p1) && p2.includes("If you file for a client, use your own login. Never use your client's password."), where, 'the portal answer: you sign in and press Submit, I never sign in; the cloud computer is not open yet; pay from your own bank; an accountant uses their own login (review F2)');
      }
      // plans.json rows equal the constants
      const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/plans.json'), 'utf8')), row = id => P.plans.find(p => p.id === id) || {};
      const cr = row('crm'), jt = row('judy-team'), en2 = row('enterprise'), add = id => (cr.addOns || []).find(a => a.id === id) || {};
      const plansOk = cr.price?.amount === k.BUSINESS_BEFORE_CLOUD_USD && cr.afterCloud?.amount === k.BUSINESS_USD && cr.extra?.amount === k.EXTRA_PERSON_USD && cr.clientCompanies?.amount === k.CLIENT_BLOCK_USD
        && add('questions-200').amount === k.QUESTIONS_PACK_USD && add('storage-10gb').amount === k.STORAGE_PACK_USD && add('cloud-hours-10').amount === k.HOURS_PACK_USD && cr.extrasLimit?.default === k.EXTRAS_LIMIT_USD
        && JSON.stringify((jt.priceOptions || []).map(o => o.amount)) === JSON.stringify(k.TEAM_SEAT_USD)
        && en2.price?.amount === k.ENTERPRISE_ORG_USD && en2.perPerson?.amount === k.ENTERPRISE_PERSON_USD && en2.smallestBill?.amount === k.ENTERPRISE_SMALLEST_USD
        && en2.minPeople === k.ENTERPRISE_MIN_PEOPLE && en2.maxSelfServe === k.ENTERPRISE_MAX_SELF_SERVE && (en2.addOns || []).find(a => a.id === 'directory-sync')?.amount === 250
        && (en2.addOns || []).find(a => a.id === 'directory-sync')?.available === false && P.features.some(f => f.id === 'client-companies' && f.status === 'coming')
        && P.features.some(f => f.id === 'cloud-computer' && f.status === 'coming');
      check(plansOk, where, 'content/plans.json: crm 35 / 39, 14, 20, 16, 5, 15, 50; judy-team 50 / 110; enterprise 400, 25, 650, 10, 300, directory sync 250 (not available yet); the cloud computer and client companies "coming"');
      // review F10: howToFill describes the fields the crm and enterprise rows use, and the Enterprise client-company price waits for the owner
      const how = (P.howToFill || []).join(' ');
      const fields = ['afterCloud', 'extra', 'clientCompanies', 'addOns', 'extrasLimit', 'perPerson', 'minPeople', 'maxSelfServe', 'smallestBill', 'onlyOnceCloudOpens'];
      const notDescribed = fields.filter(f => !new RegExp(`\\b${f}\\b`).test(how));
      check(!notDescribed.length && (en2.ownerToFill || []).some(x => /client companies on a Judy Enterprise bill/.test(x) && /US\$20 for each 10/.test(x)), where,
        notDescribed.length ? `content/plans.json howToFill does not describe ${notDescribed.join(', ')}` : 'content/plans.json howToFill describes afterCloud, extra, clientCompanies, addOns, extrasLimit, perPerson, minPeople, maxSelfServe and smallestBill; the enterprise row asks the owner to confirm client companies at US$20 for each 10 (review F10)');
      // P4 Enterprise
      check(k.ENTERPRISE_SMALLEST_USD === k.ENTERPRISE_ORG_USD + k.ENTERPRISE_PERSON_USD * k.ENTERPRISE_MIN_PEOPLE && /from 10 people/.test(r.ent) && /The smallest bill is US\$650 a month\./.test(r.ent)
        && /It is for 10 to 300 people\. Above 300, talk to us first\./.test(r.ent), where, 'Judy Enterprise: from 10 people (the smallest bill US$650 = 400 + 10 × 25), 10 to 300 self-serve, above 300 talk to us first');
      // P3 in the model: the note shows only while the cloud computer is not open
      check(r.words.cloudNote.includes('US$39') && /When it opens/.test(r.words.cloudNote) && /30 days before/.test(r.words.cloudNote) && r.wordsOpen.cloudNote === ''
        && !/hours/.test(r.words.allowance) && /3 hours of the cloud computer/.test(r.wordsOpen.allowance), where, 'the pre-cloud note: US$39 "When it opens", 30 days before; gone, and the 3 hours in the allowance, once the cloud computer opens');
      // P7 money facts
      check(r.whop.feePct === 3 && r.whop.minPriceUSD === 9 && r.whop.processingFee === '2.7% + US$0.30' && /seller fee is 3% of each sale/.test(r.plansRule) && /US\$9\b/.test(r.plansRule)
        && /2\.7% \+ US\$0\.30\. Whop sets that fee and can change it\./.test(r.plansRule) && /before Whop's processing fee/.test(r.plansRule), where, 'the money facts stay: 3% of each sale, US$9, Whop 2.7% + US$0.30 (Whop sets that fee and can change it), "before Whop\'s processing fee"');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- review F9 + F2: the prompt Conroy really sends (a stubbed Smart model) carries CRM_FACT, ENTERPRISE_FACT and
     the PORTALS rule exactly once each, and FACTS points to PLANS (this replaces the old FACTS-interpolation check) */
  {
    const where = 'pricing · Smart prompt';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 1440);
    await ctx.addInitScript(() => { window.__calls = []; const s = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return { text: 'Got it.' }; }; s.json = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return {}; }; window.claude = { use: async n => (n === 'sample' ? s : null) }; });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      await page.fill('#cx-input', 'What should I post on Instagram this week?'); await page.keyboard.press('Enter');
      const has = () => (window.__calls || []).some(c => c.some(m => typeof m.content === 'string' && m.content.includes('PLANS: ')));
      await page.waitForFunction(has, null, { timeout: 10000 }).catch(() => {});
      const r = await page.evaluate(async () => {
        const A = await import('/js/advice.js');
        const call = (window.__calls || []).find(c => c.some(m => typeof m.content === 'string' && m.content.includes('PLANS: ')));
        const text = call ? call.map(m => (typeof m.content === 'string' ? m.content : '')).join('\n') : '';
        const times = f => (f ? text.split(f).length - 1 : -1);
        return { got: !!call, crm: times(A.CRM_FACT), ent: times(A.ENTERPRISE_FACT), portals: times(A.RULE_PARTS.portals),
          facts: /FACTS: [^\n]*except those in PLANS below\. The cloud computer, client company folders and single sign-on are not open yet\./.test(text) && /PORTALS below/.test(text), len: text.length };
      });
      check(r.got && r.crm === 1 && r.ent === 1 && r.portals === 1 && r.facts, where, r.got
        ? `the prompt sent to the Smart model (${r.len} characters) carries CRM_FACT ${r.crm}×, ENTERPRISE_FACT ${r.ent}× and the PORTALS rule ${r.portals}× (each must be once); FACTS points to PLANS and PORTALS and says "not open yet": ${r.facts}`
        : 'no prompt reached the stubbed Smart model');
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- P5 (files) + P6: stale words and the Part C strings */
  {
    const where = 'pricing · no stale price, the words';
    console.log(`\n# ${where}`);
    const hits = [];
    const scan = (label, s) => { const w = staleIn(s); if (w.length) hits.push(`${label}: ${w.join(', ')} in "${String(s).slice(0, 90)}"`); if (bad25(s)) hits.push(`${label}: US$25 outside a Judy Enterprise sentence in "${String(s).slice(0, 90)}"`); };
    for (const key of enKeys) scan('strings.en.json', key);
    for (const c of CODES) for (const [key, v] of Object.entries(dicts[c])) { scan(`${c} key`, key); scan(`${c}`, v); }
    const walk = (label, v) => { if (typeof v === 'string') scan(label, v); else if (Array.isArray(v)) v.forEach(x => walk(label, x)); else if (v && typeof v === 'object') Object.values(v).forEach(x => walk(label, x)); };
    walk('app.json', JSON.parse(fs.readFileSync(path.join(ROOT, 'content/app.json'), 'utf8')));
    walk('plans.json', JSON.parse(fs.readFileSync(path.join(ROOT, 'content/plans.json'), 'utf8')));
    for (const f of ['js/advice.js', 'js/views/conroy.js']) {
      // the prompt and answer strings: every quoted or template string in the file
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) { const s = m[1] ?? m[2] ?? m[3] ?? ''; if (s.length > 6) scan(f, s); }
    }
    check(!hits.length, where, hits.length ? `stale price words: ${hits.slice(0, 6).join(' | ')}${hits.length > 6 ? ` … (${hits.length})` : ''}` : 'no "US$25 a person" or "US$25 a department" for the CRM, no seat words and none of the undecided figures in the strings, the 19 dictionaries, app.json, plans.json and Conroy\'s prompts');
    const missing = PARTC.filter(s => !enKeys.has(norm(s)));
    check(!missing.length, where, missing.length ? `not in content/strings.en.json: ${missing.slice(0, 4).map(s => `"${s.slice(0, 50)}"`).join(', ')}${missing.length > 4 ? ` … (${missing.length})` : ''}` : `all ${PARTC.length} Part C strings are in content/strings.en.json`);
    const noTr = []; for (const s of PARTC) for (const c of CODES) if (!(norm(s) in dicts[c]) || !String(dicts[c][norm(s)]).trim()) noTr.push(`${c}: "${s.slice(0, 40)}"`);
    check(!noTr.length, where, noTr.length ? `missing translations: ${noTr.slice(0, 6).join(' | ')}${noTr.length > 6 ? ` … (${noTr.length})` : ''}` : `every Part C string is translated in all ${CODES.length} languages`);
    const words = s => /\p{L}{4}/u.test(s.replace(/\{\w+\}/g, ''));
    const jamSame = PARTC.filter(s => words(s) && dicts.jam[norm(s)] === norm(s) && !/^(?:Client companies|Plan and people)$/.test(s));
    check(jamSame.length <= 2, where, `Jamaican Patois has its own words (${PARTC.length - jamSame.length} of ${PARTC.length} differ from English${jamSame.length ? `; same: ${jamSame.map(s => `"${s.slice(0, 30)}"`).join(', ')}` : ''})`);
    const arOk = PARTC.filter(words).every(s => /[\u0600-\u06FF]/.test(dicts.ar[norm(s)] || ''));
    check(arOk, where, 'every Part C string is written in Arabic letters in ar');
    const BAD = /\bfree\b|\bno cost\b|\bAI\b|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, OFFER = /\b(?:want me to|would you like me to)\b/i;
    const badWords = PARTC.filter(s => BAD.test(s) || OFFER.test(s) || (PHRASES && PHRASES.test(s)) || (/\binclud/i.test(s) && !INCLUDED_OK.test(s)));
    check(!badWords.length && !!PHRASES, where, badWords.length ? `word rules broken: ${badWords.map(s => `"${s.slice(0, 50)}"`).join(', ')}` : 'no "free", "no cost", "AI", emoji, "Want me to" or a D.6 phrase; "included" only for the owner and the 3 hours');
    const dictBad = []; for (const c of CODES) for (const s of PARTC) { const v = dicts[c][norm(s)] || ''; if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(v) || /\bfree\b|\bAI\b/.test(v)) dictBad.push(`${c}: "${v.slice(0, 40)}"`); }
    check(!dictBad.length, where, dictBad.length ? `in the translations: ${dictBad.slice(0, 4).join(' | ')}` : 'no emoji, "free" or "AI" in any translation of a Part C string');
    check(PARTC.some(s => s.includes("I'm here for you")), where, '"I\'m here for you" exactly');
  }

  /* ---------- P8: the CRM-only sign-up step with 1, 3 and 14 people */
  const signUp = async (page, depts, opts = {}) => {
    // a fresh "Add a business" each time: leave Welcome, then forget its saved draft
    await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
    await page.evaluate(() => { Object.keys(localStorage).filter(k => /welcome.*draft/.test(k)).forEach(k => localStorage.removeItem(k)); });
    await page.goto(url('welcome?add=1'), { waitUntil: 'networkidle' }); await viewReady(page, 'welcome');
    await page.click('.wl-path[data-path="crm"]');
    await page.fill('#wl-co', opts.company || 'QA Price Ltd'); await page.click('.wl__next');
    await page.fill('#wl-crm-name', 'Dana'); await page.fill('#wl-crm-email', 'dana@example.com'); await page.click('.wl__next');
    for (const [name] of depts) {
      const has = await page.$(`[data-dkey="${name}"]`);
      if (has) await page.click(`[data-dkey="${name}"]`); else { await page.fill('#wl-dnew', name); await page.click('[data-dadd]'); }
    }
    await page.click('.wl__next');
    await page.waitForSelector('[data-panel="seats"]:not([hidden]) [data-sn]');
    const ids = await page.$$eval('[data-panel="seats"] [data-sn]', es => es.map(e => ({ id: e.dataset.sn, name: e.closest('.wl-seat')?.querySelector('.wl-seat__name')?.textContent.trim() || '' })));
    for (const [i, [name, n]] of depts.entries()) {
      // by name; in another language the suggested department's name is translated, so by its place in the list
      const row = ids.find(x => x.name === name) || ids[i]; if (!row) throw new Error(`no people row for ${name}`);
      await page.fill(`[data-sn="${row.id}"]`, String(n)); await page.dispatchEvent(`[data-sn="${row.id}"]`, 'change');
    }
    await page.waitForTimeout(200);
    const seats = await page.evaluate(() => ({ sum: document.querySelector('[data-seat-sum]')?.textContent.trim() || '', price: document.querySelector('[data-seat-price]')?.textContent.trim() || '' }));
    await page.click('.wl__next');
    await page.waitForSelector('[data-panel="enterprise"]:not([hidden]) .wl-ent__sum');
    const plan = await page.evaluate(() => ({ calc: document.querySelector('.wl-ent__calc')?.textContent.trim(), sum: document.querySelector('.wl-ent__sum')?.textContent.trim(),
      today: (document.querySelector('.wl-ent__today')?.textContent || '').trim(), txt: document.querySelector('[data-panel="enterprise"]').innerText,
      store: [...document.querySelectorAll('[data-panel="seats"] a, [data-panel="enterprise"] a, [data-panel="seats"] button, [data-panel="enterprise"] button')].filter(e => /^#store/.test(e.getAttribute('href') || '') || /Storefront/.test(e.textContent)).length }));
    return { seats, plan };
  };
  for (const w of [390, 1440]) {
    const where = `pricing · sign-up price step @${w}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, w); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      const cases = [
        { n: 1, depts: [['Sales', 0]], calc: 'US$35', sum: 'US$35 a month', seat: 'US$35 a month' }, // nobody else to join: the plain price
        { n: 3, depts: [['Sales', 2]], calc: 'US$35 + 2 × US$14', sum: 'US$63 a month when everyone has joined', seat: 'US$63 a month when everyone has joined' },
        { n: 14, depts: [['Sales', 5], ['Customer service', 4], ['Accounts', 2], ['Operations', 2]], calc: 'US$35 + 13 × US$14', sum: 'US$217 a month when everyone has joined', seat: 'US$217 a month when everyone has joined' },
      ];
      for (const cse of cases) {
        const r = await signUp(page, cse.depts);
        check(r.seats.price === cse.seat, where, `${cse.n} ${cse.n === 1 ? 'person' : 'people'}: the people step's live total "${r.seats.price}"`);
        check(r.plan.calc === cse.calc && r.plan.sum === cse.sum && /a month for your business/.test(r.plan.txt) && /When it opens, your business price becomes US\$39 a month/.test(r.plan.txt)
          && /Billed monthly in US dollars\. You are the first person, included in your business price\./.test(r.plan.txt) && !/Enterprise|per person a month|seat/i.test(r.plan.txt),
          where, `${cse.n} ${cse.n === 1 ? 'person' : 'people'}: "${r.plan.calc}" = "${r.plan.sum}", the pre-cloud note, no seat words`);
        // the owner's answers (23 December): the CRM plan has no Storefront, and the plan step says so and offers none
        check(r.plan.txt.includes("The CRM plan doesn't include the Storefront.") && r.plan.txt.split("The CRM plan doesn't include the Storefront.").join('').indexOf('Storefront') < 0 && r.plan.store === 0, where,
          `${cse.n} ${cse.n === 1 ? 'person' : 'people'}: the plan step says "The CRM plan doesn't include the Storefront." and has no Storefront link or button (the owner's answers, 23 December)`);
      }
      // the client-company stepper: 44 px tap targets, and it counts in tens
      const tap = await page.evaluate(() => [...document.querySelectorAll('[data-panel="enterprise"] [data-cd], [data-panel="enterprise"] [data-cn], [data-panel="enterprise"] [data-back="seats"]')]
        .map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; }));
      check(tap.length >= 4 && tap.every(([x, y]) => x >= 44 && y >= 44), where, `the stepper, its number box and "Change" are at least 44 px (${tap.map(a => a.join('×')).join(', ')})`);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(sw <= 1, where, `nothing overflows sideways (${sw} px)`);
      // review W-2: the new total is announced: '+' changes the text of a live region that was already in the page (the
      // bill is repainted whole, so a live region inside it would be a new node each time, and new nodes are not read)
      const lv = await page.evaluate(async () => {
        const sec = document.querySelector('section[data-panel="enterprise"]');
        const before = [...sec.querySelectorAll('[aria-live]')], t0 = before.map(e => e.textContent);
        sec.querySelector('[data-cd="1"]').click();
        await new Promise(r => setTimeout(r, 150));
        const after = [...sec.querySelectorAll('[aria-live]')];
        const changed = before.filter((e, i) => e.isConnected && e.textContent !== t0[i]);
        return { kept: before.length > 0 && before.length === after.length && before.every((e, i) => e === after[i] && e.isConnected),
          said: changed.map(e => e.textContent).join(' | '), inBill: sec.querySelectorAll('[data-ent-bill] [aria-live]').length };
      });
      check(lv.kept && lv.inBill === 0 && lv.said === '1 client company, counted as 10: 1 × US$20. US$237 a month when everyone has joined. You pay only for people who have joined. Today that is US$55 a month.', where,
        `'+' on the client-company stepper is announced by the same live region (kept: ${lv.kept}, live regions inside the bill: ${lv.inBill}): "${lv.said}"`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }
  // reduced motion and Arabic
  {
    const where = 'pricing · sign-up step, reduced motion + Arabic @390';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390, { reducedMotion: 'reduce' });
    await ctx.addInitScript(() => { try { localStorage.setItem('mc-lang', '"ar"'); } catch (e) {} });
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await signUp(page, [['Sales', 2]]);
      await page.fill('[data-panel="enterprise"] [data-cn]', '25'); await page.waitForTimeout(120);
      const m = await page.evaluate(() => {
        const host = document.querySelector('[data-panel="enterprise"]');
        const slides = document.getAnimations().filter(a => host.contains(a.effect?.target) && (a.effect.getKeyframes?.() || []).some(k => k.transform && k.transform !== 'none'));
        const calc = document.querySelector('.wl-ent__calc bdi');
        return { slides: slides.length, dir: document.documentElement.dir, calcDir: calc ? getComputedStyle(calc).direction : '', calc: calc?.textContent || '' };
      });
      check(m.slides === 0, where, `with reduced motion the plan's rows and totals change without sliding (${m.slides} sliding animations)`);
      check(m.dir === 'rtl' && m.calcDir === 'ltr' && /US\$35 \+ 2 × US\$14 \+ 3 × US\$20/.test(m.calc), where, `Arabic: the page is right to left, the calculation reads left to right ("${m.calc}")`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- P9 + P10: Conroy and the CRM card */
  const ask = async (page, q) => {
    const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
    await page.fill('#cx-input', q); await page.keyboard.press('Enter');
    await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(400);
    if (global.passAsk) await global.passAsk(page);
    return page.evaluate(() => ([...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking) .cx-msg__body')].pop()?.innerText || ''));
  };
  {
    const where = 'pricing · Conroy';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const a1 = await ask(page, 'How much is the CRM a month?');
      check(/US\$35 a month for your business/.test(a1) && a1.includes('Your CRM has 5 people, so that is US$35 + 4 × US$14 = US$91 a month.') && /When the cloud computer opens/.test(a1)
        && a1.includes('(Sample salon: the team is sample.)') && !/per person a month|as many seats|Want me to|Would you like me to/.test(a1), where, '"How much is the CRM a month?" → US$35 for your business, "US$35 + 4 × US$14 = US$91 a month", the cloud computer note');
      const a2 = await ask(page, 'How much is Enterprise?');
      check(a2.includes('Judy Enterprise is US$400 a month for your organisation, plus US$25 a month for each person, from 10 people. The smallest bill is US$650 a month.')
        && a2.includes('Each month comes with US$100 of shared use plus US$10 for each person') && a2.includes('It is for 10 to 300 people. Above 300, talk to us first.')
        && a2.includes('Judy Team stays at US$50 or US$110 a seat a month, without the CRM.') && !/The CRM is US\$35/.test(a2), where, '"How much is Enterprise?" → Judy Enterprise word for word (US$400 + US$25, from 10, US$650, 10 to 300), Judy Team unchanged');
      // (review M-1: the line now says who is counted, "(you and 4 more)"; the sum and the total are as before)
      const FIVE = 'For 5 people (you and 4 more), that is US$35 + 4 × US$14 = US$91 a month.';
      const a3 = await ask(page, 'How much is the CRM for 5 people?');
      check(a3.includes(FIVE) && /The CRM is US\$35 a month for your business/.test(a3), where, `"How much is the CRM for 5 people?" → "${FIVE}"`);
      for (const q of ['How much is the CRM for me and 4 staff?', 'How much is the CRM for my 4 employees and me?']) {
        const a = await ask(page, q);
        check(a.includes(FIVE) && !/US\$77/.test(a), where, `"${q}" counts the owner once → "${FIVE}" (not US$77)`);
      }
      // review M-6: the cloud computer and single sign-on, never the salon's price list, never usable today
      const ac = await ask(page, 'How much is the cloud computer?');
      check(ac.includes('The cloud computer for tax websites is not open yet. It comes only with the CRM.') && ac.includes('10 more hours: US$15.') && /When the cloud computer opens, your business price becomes US\$39 a month/.test(ac)
        && !/price list|Silk Press|J\$/.test(ac), where, '"How much is the cloud computer?" → not open yet, only with the CRM, 3 hours and 10 more for US$15 once it opens, US$39 then');
      const as = await ask(page, 'How much is single sign-on?');
      check(as.includes('Single sign-on and directory sync are not available yet, so you can\'t buy them today.') && /Judy Enterprise is US\$400/.test(as) && !/US\$250|US\$225|price list|Silk Press/.test(as), where, '"How much is single sign-on?" → not available yet, no price for it, the Judy Enterprise price');
      const at = await ask(page, 'How do I pay my GCT with the cloud computer?');
      check(/file and pay tax|tax office/i.test(at) && !/US\$35/.test(at) && at.includes('you sign in with your own login') && at.includes('Pay from your own bank or phone, or at a tax office.'), where,
        '"How do I pay my GCT with the cloud computer?" gets the tax answer, never a price: you sign in, you pay from your own bank or at a tax office (review F2)');
      const a4 = await ask(page, 'How do I pay my GCT with the CRM?');
      check(/file and pay tax|tax office/i.test(a4) && !/US\$35/.test(a4), where, '"How do I pay my GCT with the CRM?" still gets the tax answer');
      // the Conroy review on screen (sample salon): F2 who signs in, F3 the number of people, F4 the topics, F7 no memory line
      const tj = await ask(page, 'Can you log in to TAJ for me and file my GCT?');
      check(tj.includes('you sign in with your own login') && tj.includes('I never sign in') && /Tax Administration Jamaica/.test(tj) && !/demo, so I only know|What do you want this to get you/.test(tj), where,
        '"Can you log in to TAJ for me and file my GCT?" → you sign in with your own login and press Submit, I never sign in (review F2)');
      const tc = await ask(page, 'Can I log in to TAJ with the cloud computer?');
      check(tc.includes('you sign in with your own login') && /isn't open yet/.test(tc) && !/demo, so I only know|Silk Press/.test(tc), where, '"Can I log in to TAJ with the cloud computer?" → the same, and the cloud computer is not open yet (review F2)');
      const e8 = await ask(page, 'How much is Enterprise for 8 people?');
      const e25 = await ask(page, 'How much is Judy Enterprise for 25 people?');
      check(e8.includes('Judy Enterprise starts at 10 people. For 8 people') && !/US\$400 \+ 8 ×/.test(e8) && e25.includes('US$400 + 25 × US$25 = US$1,025 a month') && !/you told me|From what I remember/i.test(e25), where,
        'on screen: 8 people → starts at 10 people; 25 people → US$1,025; the second plan answer has no "you told me" (review F3, F7)');
      for (const [q, want] of [['Can I buy more cloud hours? How much?', "The cloud computer isn't open yet, so there are no hours to buy today."], ['How much are 200 more questions?', 'On the CRM, 200 more Smart assistant questions are US$16'],
        ['How much is 10 GB more storage?', 'On the CRM, 10 GB more storage is US$5 a month.'], ['Do you have single sign-on?', 'Single sign-on and directory sync are not available yet'], ['Is the cloud computer ready?', 'The cloud computer for tax websites is not open yet.'],
        ['Can I pay the CRM yearly? How much?', 'The CRM is billed monthly for now.'], ['How much is the Java plan?', 'Javell Plan is US$50 a month, with 800 messages a month (8X).'],
        ['How much is the Core Medium plan?', "Meet Conroy doesn't have a plan by that name, so I won't guess a price."]]) {
        const a = await ask(page, q);
        check(a.includes(want) && !/Silk Press|price list|What does one cost you|demo, so I only know|What do you want this to get you/.test(a), where, `"${q}" → "${want}" (review F4)`);
      }
      // a new CRM business: you + 2 named people + 25 client companies
      await page.evaluate(async () => {
        const b = await import('/js/business.js'), c = await import('/js/crm.js');
        const p = b.add({ kind: 'crm', name: 'QA Ledger Partners', nameFrom: 'owner', stage: 'running', owner: 'Dana', country: 'JM', currency: 'JMD' });
        c.create({ businessId: p.id, company: 'QA Ledger Partners', owner: { name: 'Dana Brown', email: 'dana@example.com' }, departments: [{ name: 'Accounting', seats: 2 }], clientCompanies: 25 });
        c.get(p.id).departments[0].people.forEach((x, i) => c.updatePerson(p.id, x.id, { name: ['Kerry', 'Ross'][i] }));
      });
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const a5 = await ask(page, 'How much is the CRM a month?');
      const want5 = ['The CRM is US$35 a month for your business, and that includes you. Each extra person is US$14 a month. Accountants and bookkeepers add US$20 a month for each 10 client companies.',
        'Your CRM has 3 people and 25 client companies, so that is US$35 + 2 × US$14 + 3 × US$20 = US$123 a month.',
        'Your departments share the questions and storage, and everyone signs in as themselves.',
        "When the cloud computer opens, your business price becomes US$39 a month, with 3 hours of it included. You get 30 days' notice first.",
        "I won't guess the price of any other plan. You can see yours in Account › Plan."];
      const miss5 = want5.filter(x => !a5.replace(/[’]/g, "'").includes(x));
      check(!miss5.length && !/Sample salon/.test(a5), where, miss5.length ? `a new CRM business (3 people, 25 client companies): missing ${miss5.map(x => `"${x.slice(0, 50)}"`).join(', ')}` : 'a new CRM business (3 people, 25 client companies): C.5 word for word, "… = US$123 a month."');
      check(a5.includes('Client company folders are not open yet. This is what they will cost when they open.'), where, 'a bill with client companies says "Client company folders are not open yet" (review F8)');
      // review F1: the CRM business's own suggestion chip is its own bill, never Judy Enterprise
      const chip = 'How much will my team plan cost a month?';
      const shown = await page.evaluate(c => [...document.querySelectorAll('.v-conroy button, .v-conroy [role="button"]')].some(b => b.textContent.trim() === c), chip);
      const savedChips = () => page.evaluate(() => ((document.querySelector('.v-conroy')?.innerText || '').match(/Saved (?:\d+ things )?to Conroy's Brain|Updated in Conroy's Brain/g) || []).length);
      const chips0 = await savedChips();
      const a6 = await ask(page, chip);
      check(a6.includes('Your CRM has 3 people and 25 client companies, so that is US$35 + 2 × US$14 + 3 × US$20 = US$123 a month.') && !/Judy Enterprise is US\$400/.test(a6), where,
        `the CRM business's chip "${chip}"${shown ? ' (shown)' : ''} → its own bill, US$123 a month, and no "Judy Enterprise is US$400" (review F1)`);
      // review F7: price questions are not memories (no "you told me", nothing saved to Conroy's Brain)
      const a7 = await ask(page, 'How much is Enterprise for 25 people?');
      const brain = await page.evaluate(async () => { const B = await import('/js/brain.js'), b = await import('/js/business.js'); const all = (B.facts ? B.facts(b.activeId()) : B.list ? B.list(b.activeId()) : []) || []; return { n: all.length, plan: all.filter(f => /client compan|Enterprise|team plan|CRM a month/i.test(f.text || '')).map(f => f.text) }; }).catch(() => ({ n: -1, plan: [] }));
      const chips1 = await savedChips();
      check(!/you told me|From what I remember/i.test(a6 + a7) && chips1 === chips0 && !brain.plan.length, where,
        `two plan questions in a row: no "you told me", no "From what I remember", nothing saved to Conroy's Brain (${brain.n < 0 ? 'Brain not read' : `${brain.plan.length} plan facts`}) (review F7)`);
      // P10 the CRM card: the stepper changes the total
      await page.goto(url('crm'), { waitUntil: 'networkidle' }); await viewReady(page, 'crm'); await page.waitForTimeout(400);
      const total = () => page.evaluate(() => [...document.querySelectorAll('#view [data-plan] .crm-plan__nums > div')].map(d => d.textContent.replace(/\s+/g, ' ').trim()).join(' · '));
      const t0 = await total();
      await page.fill('#view [data-plan] .crm-cc-n', '31'); await page.dispatchEvent('#view [data-plan] .crm-cc-n', 'change'); await page.waitForTimeout(400);
      const t1 = await total();
      const said = () => page.evaluate(() => [...document.querySelectorAll('body > p.sr-only[aria-live]')].map(e => e.textContent).filter(Boolean).pop() || '');
      const said31 = await said();
      const line = await page.evaluate(() => (document.querySelector('#view [data-plan] [data-cc-line]')?.textContent || '').replace(/\s+/g, ' ').trim());
      const tap = await page.evaluate(() => [...document.querySelectorAll('#view [data-plan] [data-act="cc-step"], #view [data-plan] .crm-cc-n')].map(e => { const b = e.getBoundingClientRect(); return Math.min(Math.round(b.width), Math.round(b.height)); }));
      check(/3\s*people/.test(t0) && /US\$123/.test(t0) && /US\$143/.test(t1) && /31 client companies, counted as 40: 4 × US\$20/.test(line), where, `the CRM card: ${t0} → 31 client companies: ${t1} ("${line}")`);
      check(tap.length === 3 && tap.every(x => x >= 44), where, `the CRM card's client-company stepper is at least 44 px (${tap.join(', ')})`);
      // review W-7: what is said is what the big number shows (nobody waits for a name here, so no planned total)
      check(said31 === '31 client companies, counted as 40: 4 × US$20. US$143 a month.', where, `31 client companies is announced as the card shows it: "${said31}"`);
      // review M-5: the sums follow each key press, before the box is left (no change event yet)
      await page.fill('#view [data-plan] .crm-cc-n', '61'); await page.waitForTimeout(150);
      const live = await page.evaluate(async () => ({ total: (document.querySelector('#view [data-plan] [data-plan-total]')?.textContent || '').trim(), amount: (document.querySelector('#view [data-plan] [data-cc-usd]')?.textContent || '').trim(),
        line: (document.querySelector('#view [data-plan] [data-cc-line]')?.textContent || '').replace(/\s+/g, ' ').trim(), saved: (await import('/js/crm.js')).get((await import('/js/business.js')).activeId()).clientCompanies }));
      check(live.total === 'US$203' && live.amount === 'US$140' && /61 client companies, counted as 70: 7 × US\$20/.test(live.line) && live.saved === 31, where,
        `typing 61 (not saved yet: ${live.saved}) shows ${live.total} a month, ${live.amount} and "${live.line}" at once`);
      await page.dispatchEvent('#view [data-plan] .crm-cc-n', 'change'); await page.waitForTimeout(300);
      // review M-2: "Add a person" refuses the owner's own name or email
      await page.click('#view [data-plan] [data-act="add-person"]'); await page.waitForSelector('#crm-p-name');
      const own = async (name, email) => {
        await page.fill('#crm-p-name', name); await page.fill('#crm-p-email', email); await page.click('.sheet-layer.is-open [data-save]'); await page.waitForTimeout(250);
        return page.evaluate(() => ({ open: !!document.querySelector('#crm-p-name'), nameHint: document.querySelector('#crm-p-own') && !document.querySelector('#crm-p-own').hidden ? document.querySelector('#crm-p-own').textContent.trim() : '',
          mailHint: document.querySelector('#crm-p-own-mail') && !document.querySelector('#crm-p-own-mail').hidden ? document.querySelector('#crm-p-own-mail').textContent.trim() : '' }));
      };
      const o1 = await own('Dana Brown', ''), o2 = await own('Dana B. (me)', 'DANA@example.com');
      const after = await page.evaluate(async () => { const c = await import('/js/crm.js'), b = await import('/js/business.js'); return c.peopleCount(c.get(b.activeId())); });
      check(o1.open && o1.nameHint === "That's you. You are already included in your business price." && o2.open && o2.mailHint === o1.nameHint && after === 3, where,
        `"Add a person" with the owner's name or email says "${o1.nameHint}" and adds nobody (still ${after} people)`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      // review W-3: the remove question counts as the department's header does: named people lose access, places waiting
      // for a name only "go too" (Customer service: 4 places, nobody named; Accounting: Kerry, Ross and 1 place)
      const dq = await page.evaluate(async () => {
        const c = await import('/js/crm.js'), id = (await import('/js/business.js')).activeId();
        const cs = c.addDepartment(id, 'Customer service'); for (let i = 0; i < 4; i++) c.addPerson(id, cs, {});
        const acc = c.get(id).departments.find(d => d.name === 'Accounting').id; c.addPerson(id, acc, {});
        return { cs, acc };
      });
      await page.waitForTimeout(300);
      const askRemove = async deptId => {
        await page.click(`#view .crm-dept__more[data-id="${deptId}"]`); await page.waitForSelector('.sheet-layer.is-open [data-rm]');
        await page.click('.sheet-layer.is-open [data-rm]'); await page.waitForTimeout(150);
        const r = await page.evaluate(id => ({ q: (document.querySelector('.sheet-layer.is-open .crm-dept-rm__ask p')?.textContent || '').replace(/\s+/g, ' ').trim(),
          head: (document.querySelector(`#view [data-dept="${id}"] .crm-dept__n`)?.textContent || '').trim() }), deptId);
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        return r;
      };
      const rmWait = await askRemove(dq.cs), rmMix = await askRemove(dq.acc);
      check(rmWait.head === 'No one yet' && rmWait.q === 'Remove Customer service? Its 4 places waiting for a name go too. Nothing is billed for them.'
        && rmMix.head === '2 people' && rmMix.q === 'Remove Accounting? Its 2 people lose access. Its 1 place waiting for a name goes too. Nothing is billed for it.', where,
        `"Remove department" counts like the header ("${rmWait.head}": "${rmWait.q}" · "${rmMix.head}": "${rmMix.q}")`);
      // review W-7: with places waiting, the stepper says today's total (the big number) first, then the planned total
      await page.click('#view [data-plan] [data-act="cc-step"][data-step="1"]'); await page.waitForTimeout(250);
      const an = { big: await page.evaluate(() => (document.querySelector('#view [data-plan] [data-plan-total]')?.textContent || '').trim()), said: await said() };
      check(an.big === 'US$203' && an.said === '62 client companies, counted as 70: 7 × US$20. US$203 a month. US$273 a month when everyone has joined.', where,
        `62 client companies with 5 places waiting: the big number ${an.big}, said "${an.said}"`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- review W-1: the bill lines wrap at 390 with 125 client companies (the counted line was one span, so the
     price column's "flex:none" kept it on one line, cut off at the right); in English, Russian and French, on #crm and #home */
  for (const lang of ['en', 'ru', 'fr']) {
    const where = `pricing · bill lines wrap, 125 client companies, ${lang} @390`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390);
    await ctx.addInitScript(l => { try { localStorage.setItem('mc-lang', JSON.stringify(l)); } catch (e) {} }, lang);
    const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      await page.evaluate(async () => {
        const b = await import('/js/business.js'), c = await import('/js/crm.js');
        const p = b.add({ kind: 'crm', name: 'Blue Mountain Accounting Services Ltd', nameFrom: 'owner', stage: 'running', owner: 'Dana', country: 'JM', currency: 'JMD' });
        c.create({ businessId: p.id, company: 'Blue Mountain Accounting Services Ltd', owner: { name: 'Dana Brown', email: 'dana@example.com' }, departments: [{ name: 'Sales', seats: 3 }, { name: 'Customer service', seats: 2 }], clientCompanies: 125 });
        c.updatePerson(p.id, c.get(p.id).departments[0].people[0].id, { name: 'Kerry' });
      });
      for (const r of ['crm', 'home']) {
        await page.goto(url(r), { waitUntil: 'networkidle' }); await viewReady(page, r); await page.waitForTimeout(400);
        const m = await page.evaluate(() => {
          // every visible piece of text in the Plan and people card (#crm) and the CRM card (#home)
          const hosts = [...document.querySelectorAll('#view [data-plan]:not([hidden]), #view .hm-crm')], off = [];
          for (const host of hosts) for (const el of [host, ...host.querySelectorAll('*')]) {
            if (el.closest('[hidden], .sr-only')) continue;
            if (![...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) continue;
            const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
            if (b.right > innerWidth + 1 || b.left < -1) off.push(`"${el.textContent.replace(/\s+/g, ' ').trim().slice(0, 48)}" ${Math.round(b.left)}–${Math.round(b.right)}`);
          }
          const cc = document.querySelector('#view [data-plan] [data-cc-line]:not([hidden]) > span');
          return { hosts: hosts.length, off, cc: cc ? cc.textContent.trim() : '', sw: document.documentElement.scrollWidth - innerWidth };
        });
        const ok = m.hosts > 0 && !m.off.length && m.sw <= 1 && (r !== 'crm' || (m.cc.includes('125') && m.cc.includes('130')));
        check(ok, where, `#${r}: ${m.off.length ? `cut off at the right: ${m.off.slice(0, 3).join(' | ')}` : `every line of the ${r === 'crm' ? 'Plan and people card' : 'CRM card'} fits inside 390 px`}${r === 'crm' ? ` ("${m.cc}")` : ''}, ${m.sw} px sideways`);
      }
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- P5 (screens): the text of every route, three businesses, 390 and 1440 */
  for (const w of [390, 1440]) {
    const where = `pricing · every route, no stale price @${w}`;
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, w); const page = await ctx.newPage(); const drain = watch(page, base);
    const hits = []; let scanned = 0; const seen = new Set();
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await viewReady(page, 'home');
      // a business without a CRM, and a new CRM business with places waiting for a name
      const ids = await page.evaluate(async () => {
        const b = await import('/js/business.js'), c = await import('/js/crm.js');
        const plain = b.add({ name: 'QA Plain Bakery', nameFrom: 'owner', stage: 'running', owner: 'Ann', country: 'JM', currency: 'JMD', does: 'Bakes bread' }, { activate: false });
        const crmBiz = b.add({ kind: 'crm', name: 'QA Waiting Places Ltd', nameFrom: 'owner', stage: 'running', owner: 'Dana', country: 'JM', currency: 'JMD' }, { activate: false });
        c.create({ businessId: crmBiz.id, company: 'QA Waiting Places Ltd', owner: { name: 'Dana Brown', email: 'dana@example.com' }, departments: [{ name: 'Sales', seats: 3 }, { name: 'Accounting', seats: 1 }], clientCompanies: 12 });
        c.updatePerson(crmBiz.id, c.get(crmBiz.id).departments[0].people[0].id, { name: 'Kerry' });
        return { sample: 'sample', plain: plain.id, crm: crmBiz.id };
      });
      for (const [label, id] of Object.entries(ids)) {
        await page.evaluate(async i => { const b = await import('/js/business.js'); b.setActive(i); }, id);
        for (const r of ROUTES) {
          if (r === 'welcome') continue;                                  // the sign-up step is checked above (P8)
          await page.goto(url(r), { waitUntil: 'domcontentloaded' });
          await viewReady(page, r, 8000).catch(() => {});
          await page.waitForTimeout(150);
          // only the route's own view (a view on its way out can still be in #view for a moment)
          const lines = await page.evaluate(i => ((document.querySelector(`#view > [data-view="${i}"]`) || document.getElementById('view'))?.innerText || '').split('\n').map(s => s.trim()).filter(Boolean), r);
          scanned += lines.length;
          if (lines.some(s => /US\$35 a month for your business/.test(s))) seen.add(`${label}#${r}`);
          for (const s of lines) {
            const st = staleIn(s); if (st.length) hits.push(`${label} #${r}: ${st.join(', ')} in "${s.slice(0, 80)}"`);
            if (bad25(s) && /CRM|person|people|department|seat|a month/i.test(s)) hits.push(`${label} #${r}: US$25 next to the CRM in "${s.slice(0, 80)}"`);
            if (cloudNow(s)) hits.push(`${label} #${r}: the cloud computer as usable today in "${s.slice(0, 80)}"`);
            if (ssoNow(s)) hits.push(`${label} #${r}: single sign-on as usable today in "${s.slice(0, 80)}"`);
          }
        }
      }
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    check(seen.has('crm#crm') && seen.has('sample#crm') && scanned > 1000, where, `the screens were read: ${scanned} lines; the CRM price shows on #crm for the sample salon and the new CRM business (${[...seen].join(', ')})`);
    check(!hits.length, where, hits.length ? `${[...new Set(hits)].slice(0, 6).join(' | ')}${hits.length > 6 ? ` … (${hits.length})` : ''}` : `${ROUTES.length - 1} routes × 3 businesses (the sample salon, a business without a CRM, a new CRM business with places waiting): no stale price, no seat words, no undecided figure, the cloud computer and single sign-on never offered as usable today`);
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }
};
