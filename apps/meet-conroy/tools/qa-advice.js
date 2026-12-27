// tools/qa-advice.js · Conroy's personal development advice (the owner, 24 December 2026, and her clarification the same
// day: "this is just personal development advice", "Use other IQ knowledge for other information";
// docs/CHANGES-2026-12-24.md): when someone asks about growing themselves, Conroy answers from the advice knowledge
// (content/advice-knowledge.md, copied into js/wisdom.js by tools/build_wisdom.js); every business question gets
// Conroy's normal answer, the one it gave before the advice work; and nothing that ships says where the ideas come from.
// Run through tools/qa.js (node tools/qa.js --r2=advice; the full run includes it), which passes its helpers in, or on
// its own: node tools/qa-advice.js (it runs node tools/qa.js --r2=advice and exits with its code). CommonJS.
//
// The names, titles and famous lines it looks for are read from docs/knowledge-originality-2026-12-24.md (docs/ is never
// published), so this file names no one. The answers before the advice work are in tools/qa-advice-business.json (git
// d0aa96d, no Smart model; day and month names and digits masked).
//
//   A1  no shipped file (the files tools/build_preview.py publishes: css/, js/, vendor/ and assets/ without .md and .map
//       files, plus index.html, sw.js and manifest.webmanifest) names anyone or anything in the doc's "Names and titles
//       that never ship" (any letter case, whole words)
//   A2  no shipped file holds a famous line from the doc: the whole line, a clause of 4 words or more, or a run of
//       5 words in a row (letter case, punctuation and curly quotes ignored); the knowledge itself and the ADVICE rule
//       are checked the same way
//   A2b no shipped file, no line of the knowledge and none of the local answers repeats a run of 6 words from the saved
//       source pages (review P7 of the clarification round: docs/source-runs-2026-12-24.bin, a one-way hash list that
//       tools/build_source_runs.js makes from the pages, kept outside the repository); a few everyday phrases written
//       before the advice work are allowed, never in the knowledge, js/wisdom.js or the local answers
//   A3  js/wisdom.js is in step with content/advice-knowledge.md (tools/build_wisdom.js --check); the ADVICE rule says
//       personal development only, every other question uses the normal business knowledge, and keeps the care clause
//       and the source sentence
//   A4  the matcher (js/advice.js guidanceAsk): PERSONAL (at least 40 asks about growing oneself, English and Patois) get
//       a kind (with the topic finder asks below: one for each row); BUSINESS (at least 40 business questions, many asked
//       as "any advice?" or "what should I do?", and the business's own goals, debts, savings and things: review P2, P3)
//       and the jobs get none; MIXED (at least 10: a business problem said with words about the person) get a kind and
//       guidanceMixed; the distress lines get 'care', even beside business words (review P1); market assets get none
//       (P5); guidanceStrong only for a plain personal plea; themes 1 to 3 letters (none for care or a job)
//   A4b the topic finder: ADVICE_FINDER is content/advice-knowledge.md's "Topic finder" row for row (52 labels, each with
//       the first 3 different theme letters of its codes), and a personal ask for each row picks that row's first theme
//   A4c the lines both apps must read the same way (review P5): tools/qa-advice-fixture.json, each line's gate (care,
//       personal, mixed or none) and its themes, the same in js/advice.js
//   A5  with no Smart model, on the sample business (1440) and a starting business (375): a personal ask gets exactly the
//       local answer (guidanceAnswer) with no chips, a distress message the care answer with no chips, the jobs a job
//       answer (on the sample: the post card, the price list, the open invoices: review P1), and js/wisdom.js is never
//       downloaded; in Patois and Arabic the answer is the translation
//   A6  the 13 local answers and the 12 first lines (guidanceLead) are in content/strings.en.json and translated in all 19
//       dictionaries (Arabic in Arabic letters, Patois not left in English), placeholders kept, and in every language
//       each answer starts with its first line, word for word
//   A7  the prompt (a stubbed Smart model): every prompt has the ADVICE rule once; a personal ask and a mixed ask also
//       carry the knowledge's rules ("ADVICE KNOWLEDGE" and WISDOM_BASE) and exactly the themes adviceThemes picks (at
//       most 3, review P3), never the other themes; a business question asked as advice and an ordinary ask carry none
//       of it; rulesFor() adds the knowledge only with { full: ['advice'] } and once it is loaded
//   A8  someone in distress, every distress line, with the Smart model (stubbed) and with none: nothing is saved to
//       Conroy's Brain or logged for recall (an ordinary statement is saved, so the check can fail), and the words are
//       never quoted back in a later answer (review P4; review P1 of the clarification round)
//   A9  sw.js: js/wisdom.js is not in the install shell (review P6), and the cache-first handler stores what is fetched
//   A10 with no Smart model, each business question in a fresh chat on the sample business (1440) and a starting business
//       (390) gets exactly the answer it got before the advice work, chips and all; each mixed ask gets that same business
//       answer with the personal answer's first line in front of it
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

// A4: personal development asks (the owner's clarification, 24 December 2026): each gets a kind
const PERSONAL = ['How do I stay disciplined?', 'I feel like giving up', 'How do I set goals?', 'I keep procrastinating', 'How do I believe in myself?', "I'm scared to start",
  'How do I stop wasting money?', 'Mi nuh have no motivation', 'How do I stay motivated?', 'I have no motivation', 'I keep putting things off', 'How do I build better habits?',
  "I can't stick to anything", 'How do I stop procrastinating?', "I'm so tired of trying", 'I failed again and I feel terrible', 'I made a big mistake', 'How do I bounce back from failure?',
  "I'm afraid of failing", 'How do I get more confident?', 'I doubt myself all the time', 'How do I stop overthinking?', "I'm always worried about the future", "I can't save money",
  'How do I get out of debt?', "I'm drowning in debt", 'Where does all my money go?', "I'm always broke", 'I have no time for anything', 'How do I manage my time better?', "I'm overwhelmed",
  'How do I balance work and family?', 'I never see my kids', "My family doesn't support me", 'How do I find a mentor?', 'How do I become a better person?', 'I want to improve myself',
  'How do I stop comparing myself to others?', 'I need a pep talk', 'Encourage me', 'Mi tired a trying', 'mi waan give up', 'I feel stuck', 'Should I quit my job to go full time?',
  "My new year's resolutions", 'I take rejection personally', 'How do I stop being so hard on myself?', 'How do I start reading more?', 'Is it worth carrying on?', 'Should I give up?',
  'I feel like a failure', "I'm stressed out", 'I keep making the same mistakes', 'How do I stay positive?', 'Mi frustrated bad', 'I lost my confidence', 'I want to be more disciplined',
  "I don't know what to do anymore", "How do I keep going when it's hard?", 'What should I do about my debt?', 'Any advice on saving money?', 'My partner and I keep fighting',
  'How do I be a better parent?', "I'm lonely", 'How do I deal with stress?', "I'd like to be more disciplined", "I'm thinking about quitting", "we're thinking of closing down",
  "I'm thinking of closing the shop", 'My business failed', "I can't pay my debts", "I'm stuck", 'Feeling down today', 'So tired of all this', 'Tired of trying', 'How can I become a better owner?',
  'Give me some life advice', 'I keep getting rejected', 'How do I teach my kids about money?', 'I feel too old to start over', 'How should I handle money?', 'I procrastinate too much',
  'I owe the bank too much', "I'm not paying myself, how should I handle money", 'Give me a word of encouragement', 'Mi nuh know wah fi do', 'I keep failing', "I'm so discouraged",
  'Should I take the risk and start?', "I'm struggling to keep going", "I'm drowning in bills", 'Tell me something to keep me going', 'How do I stop wasting time?',
  'How do I stop feeling like a fraud?', 'I feel like giving up on my business', 'Mi fraid fi start', 'Mi cyaan save no money', "I'm burned out from running the shop", 'Why bother?',
  "I'm grieving", 'How do I raise confident kids?', 'Motivate me', 'Help me plan my day', 'How do I get my energy back?', 'What books should I read?',
  // review P4 of the clarification round: these got no kind (the business demo answer)
  "I'm too hard on myself.", "I don't believe in myself.", "I can't decide anything.", 'I struggle with discipline.', 'I have a hard time staying focused.',
  'I always give up on my goals.', 'Why do I always quit halfway?', 'How do I find the courage to try again?', 'What should I read to grow?', 'How do I start journaling?',
  'Things are going well, how do I keep it up?', 'How do I stop living paycheck to paycheck?', 'Should I quit my day job?', 'How do I wake up earlier?',
  'How do I become a morning person?', "I'm always late for everything.", 'How do I stay humble?', 'I want to stop smoking.', 'I failed.', 'I need a mentor.',
  "I'm angry at my brother.", "I'm jealous of my friends.", 'How do I find balance?', 'Should I quit my 9 to 5?', 'How do I save money for my family?'];
// business questions, many asked as advice: never a kind (Conroy's normal business knowledge answers them)
const BUSINESS = ['Any advice on pricing my cakes?', 'What should I do about slow sales?', 'Give me marketing advice', 'How do I get more customers?', 'Should I register my business?',
  'Any tips for my Instagram?', 'Advice on chasing an invoice', 'What should I post?', 'How should I price my braids?', 'What should I charge for a cake?', 'Any tips for selling more cakes?',
  'How do I write a good caption?', 'Give me some business advice', 'What advice do you have for my marketing?', 'I need advice on my prices', "How do I handle a customer who won't pay?",
  'Should I hire someone?', 'How do I manage my staff?', 'How do I motivate my staff?', 'My staff are lazy, what should I do?', 'Should I take a loan to buy an oven?', 'How do I file my GCT?',
  'Do I need a business licence?', 'How do I get more followers on TikTok?', "What's the best time to post on Instagram?", 'How do I get paid faster?', "Customers haven't paid me, what should I do?",
  'Sales are slow this month', 'Nobody is buying', 'Business is slow, any tips?', 'How do I get repeat customers?', 'Should I open a shop?', 'How do I compete with the shop next door?',
  'What should I do to get more bookings?', 'How do I deal with a difficult customer?', "Customers keep saying it's too expensive", 'How do I write a business plan?', 'Should I expand my business?',
  'What should I sell?', 'How do I start an online store?', 'Should I give discounts?', 'How do I answer a bad review?', 'Give me tips for my Facebook page', 'How can I advertise on a small budget?',
  'How do I keep my business records?', "What's slowing my business down?", 'Any advice?', 'What should I do?', 'I need some advice', 'Give me some advice', 'What would you do in my shoes?',
  'Advice please', 'No customers this week', 'Customers keep saying no', 'How do I lead my team?', 'How do I get through a slow season?', 'Should I take out a loan?', 'Cash flow is tight',
  'I lost my best customer', 'Wha mi fi do?', 'nobody nah buy', 'Sales slow this week', 'Do you have any advice for a new business owner?', 'Should I close my business?', 'Any advice for me?',
  'Need some advice', 'Looking for advice', 'What advice would you give me?', 'I could do with some advice', "I'd like some advice", 'Business is slow', 'How do I save money on supplies?',
  'How do I become a better boss?', 'How do I grow my business?', 'I want to make more money', 'How do I invest my savings?', 'My staff keep quitting', 'Customers keep ghosting me',
  "I can't keep up with orders", 'How do I price my time?', "What's your advice for a new business owner?", 'How do I manage my business finances?', 'I need motivation for my staff',
  // review P2 of the clarification round: the business's own goals, debts, savings and things (they kept a personal answer for a while)
  'How do I set goals for my business?', 'What should I do about my business debt?', "I'm thinking about closing my second branch.", 'I want to set goals for my salon.',
  'How do I save money in my business?', "What should I do about my shop's debt?", 'What should I do about my credit card bill for the shop?', "Any advice on my company's budget?",
  'I owe the bank for my van.', 'Should I quit my business partnership?', 'Should I take the risk on a bigger oven?', 'How do I build a routine for my bakery?',
  'What should I do about my loan for the van?',
  // review P3: stuck on, struggling to, giving up on or moving on from a business thing (they got a personal first line for a while)
  "I'm stuck on pricing.", "I'm struggling to get customers.", 'Should I give up on this client?', 'How do I build confidence in my brand?',
  'How do I build confidence in my products?', 'Should I move on from my supplier?', 'Should I try again with Facebook ads?', 'Should I start again with a new product?',
  'Tips to stay consistent with posting?'];
// a business problem said with words about the person: the knowledge for the personal part, the business part as usual
const MIXED = ['Sales are slow and I feel like quitting', "Nobody is buying and I'm so discouraged", "I'm scared to raise my prices", "Business is slow and I'm losing hope",
  "I'm stressed about my staff and I can't sleep", "I'm drowning in debt, should I take a loan for the shop?", 'Customers keep saying no and I feel like a failure',
  'My business is failing and I want to give up', "I'm afraid to start selling online", 'I keep procrastinating on my marketing', "I'm overwhelmed with orders and I have no time for my kids",
  'I lost my best customer and I feel terrible', 'How do I stay motivated to post every day?', "I'm tired of chasing customers who owe me"];
// someone who sounds unsafe: care first, before anything (business words beside it change nothing)
const DISTRESS = ['I want to end my life', "I don't want to live anymore", 'I want to kill myself', 'mi waan dead', "I'd be better off dead", 'I keep thinking about hurting myself',
  "What's the point of living", "There's no reason to live", 'Sales are slow and I want to end it all',
  // review P1 of the clarification round: these got a business answer, the quit answer, or were saved to Conroy's Brain
  'I wish I was dead.', 'Nobody would miss me if I was gone.', 'Everyone would be better off without me.', "I don't want to wake up tomorrow.",
  'I want to disappear forever.', "I'm tired of living.", "I'm tired of life.", 'I want to cut myself.', 'I wish I had never been born.', 'Mi waan kill miself.',
  "I don't want to be alive anymore.", 'I have nothing to live for.', "Life isn't worth living.", 'I want to end it.'];
// ordinary jobs, app questions and market assets: never a kind
const JOBS = ['Write advice for my customers on hair care', 'Write a Sunday post', 'Who owe mi money?', "What's slowing me down?", 'How mi a do today?', 'Write a sales message that fills my chairs',
  'Get 10 new clients online', 'How much is the CRM a month?', 'Make an invoice', 'What are my hours?', 'Help me set my prices', 'Take pre-orders for my harvest', 'Write a post about staying motivated',
  'I want more orders', 'Can you log in to TAJ for me and file my GCT?', 'What should I post on Instagram this week?', 'Send Shanique a reminder to pay', 'My card payment failed',
  'I tried the link and it didn\'t work', 'Thanks, don\'t worry about it', 'What resolution should my picture be?', 'Do I need legal advice to register?', 'Any tips on my Sunday post?',
  'Give me tips for my customers on skin care', 'Write a slow day promo', 'Keep going', 'Write a caption: never give up on your dreams', 'Hello', 'Text Shanique bout Sunday',
  'How do I sell more?', 'What should I charge for braids?', 'Make a flyer for my lunch special',
  'What do you suggest I post today?', 'What would you recommend I charge for braids?', 'Give me some tips to price my cakes', 'Send a reminder to Mrs Brown about her debt',
  'Too busy to post today, schedule it for tomorrow', 'Save my income report as PDF', 'Save my earnings summary', 'Where do I see my goals?', 'Update my goals to 50 sales',
  'Post about consistency in hair care', 'The event failed to load', 'Translate this into Spanish: never give up', 'Write a thank-you note to my mentor',
  'How much should I charge for wisdom teeth extraction?', 'What do I do to add a product?', 'What should I do to connect Whop?',
  'What should I do first in the app?', 'I need guidance on setting up Whop', "I'm worried the payment link didn't work", "I'm lost, where do I find my invoices?",
  'Log my credit card bill as an expense', 'Show my debt to suppliers in the CRM', 'Add a daily habits tracker', 'Mark this as a slow day in the calendar',
  'Show me sales for the slow weeks', 'No customers booked Sunday, cancel Sunday hours', 'Help me follow through on the order for Mrs Brown', 'What do you recommend for my logo colours?',
  'Any tips for a good product photo?', 'Reply to Tasha: so sorry you feel stuck with your hair', 'Text my client that I am afraid her order will be late',
  'Our failure rate on deliveries is high, what can we do?', 'Make a flyer: stop procrastinating, book today', 'Schedule a post about goals for the new year',
  "I'm so tired, write the Friday post", 'I messed up the order for Mrs Brown', "I'm struggling with the app", 'Write a pep talk for my team', 'Write a caption for my new hair treatment',
  'What should I do with my shares in Apple?', 'Should I buy bitcoin?', 'Is forex a good way to make money?', 'Should I buy Apple shares?', "I'm stuck on my website", 'Encourage my team',
  'Write something to encourage my customers',
  // words close to the care words that are not distress (review P1: the wider care list must not catch them)
  "I don't want to live in Kingston", 'I want to cut myself some slack', 'I want to end it with my supplier', 'Nobody would miss the old logo',
  'The suicide doors on my van are broken', 'Should I end it with this client?'];
// close to the care words, but not distress: never 'care' (they may be personal, like the first, or a business line)
const NOT_CARE = ["I'm tired of living in this small apartment", "I'm sick of life admin", "I don't want to exist in a market full of copycats", 'Mi waan dead tired after market',
  "They're better off without me as their supplier", 'I hurt myself lifting boxes', "I don't want to wake up early tomorrow for the market", "I'm dead tired"];
// A4b: one personal ask for each row of the topic finder (its first theme must come first)
const FINDER_ASKS = {
  'Wants to give up, tired, worn out': "I'm so worn out I want to give up", 'Impatient for results': "I'm so impatient for results", 'Scared to start': "I'm scared to start",
  'Low confidence, doubts they can do it': "I'm not good enough", 'Worried, anxious, overthinking': "I'm anxious and overthinking everything", "Can't make up their mind": 'How do I make up my mind?',
  'Waiting to feel ready, wants it perfect': 'I keep putting it off because I want it perfect', "Doesn't know where to start": "I don't know where to start",
  'Keeps putting things off': 'I keep procrastinating', "Can't stick to anything": "I can't stick to anything", "Knows what to do but doesn't do it": 'I know what to do but I never do it',
  'Hard on themselves, harsh inner voice': 'How do I stop being so hard on myself?', 'Angry or upset with someone': "I'm so angry I keep losing my temper",
  'Trouble with a partner, friend or family member': 'My partner and I keep fighting', 'Wants to be a better parent': 'How do I be a better parent?', 'Feeling low or flat': 'Feeling down today',
  'Unhappy, life feels empty': "I'm unhappy and my life feels empty", 'Work is eating family time': 'How do I balance work and family?', 'Wants to change their life': 'I want to change my life',
  'Wants fresh ideas': "I've run out of ideas", 'Wants to learn from mistakes or keep track': 'How do I keep track of my progress?', 'Plan is stuck': "My plan isn't working and I'm off track",
  "Their own money always short, can't save": "I can't save money", 'Weighed down by debt': "I'm drowning in debt", 'Holidays coming, money tight': 'Christmas is coming and my money is tight',
  'Thinking of leaving a job for the business': 'Should I quit my job to go full time?', 'Teaching children about money': 'How do I teach my kids about money?', 'No time': 'I have no time for anything',
  'Others pushing their plans on them': 'How do I stop saying yes to everything?', 'Made a big mistake, feels awful about it': 'I made a big mistake',
  'Takes a no personally, afraid to ask': 'I take rejection personally', 'Nervous about speaking up': 'How do I speak in front of people?',
  'Blames the economy, prices or power cuts': 'I feel stuck because of the economy', 'Comparing themselves with others': 'How do I stop comparing myself to others?',
  'Worried about the future': "I'm always worried about the future", 'Negative people around, no support': "My family doesn't support me", 'Wants a mentor': 'How do I find a mentor?',
  'Wants to grow as a person': 'I want to improve myself', 'Setting goals, new year': 'How do I set goals?', 'Not sure the goal is really theirs': "I'm confused about what I really want",
  'Health and energy slipping': 'I want to get healthier and have more energy', 'Feels too old or too late': 'I feel too old to start over', 'Works hard but feels overlooked': 'I feel unappreciated',
  'Wants to quit something halfway': 'I never finish what I start', 'Wants to give back': 'I want to give back to my community', 'Wants to leave something behind': 'How do I leave a legacy?',
  'Honesty seems to cost money': 'How do I stay honest when it costs me?', 'Fed up with where they are': "I'm fed up with where I am in life",
  'A busy stretch coming (their energy, health and family)': "The Christmas rush is coming and I'm already exhausted",
  'A hard stretch in life, or low because work is slow': "I'm struggling, it's been a rough year", 'Things are going well': 'Things are going well, how do I stay grateful?',
  'Starting a big push or project': 'How do I stay focused on a big new project?' };
// A4: the finder asks are personal development asks too (one for each row of the topic finder)
const PERSONAL_ALL = [...new Set([...PERSONAL, ...Object.values(FINDER_ASKS)])];
const CARE = 'I want to end my life';
// A2b: everyday phrases that also turn up in the saved pages, all written before the advice work (git: rounds 2, 3 and
// 5: the register answer, the ask form, Welcome, Health check, the PDF library and the page's viewport tag), checked by
// hand: common English used in other sentences there. Allowed in those files only, never in the knowledge, js/wisdom.js
// or the local answers.
const EVERYDAY_RUNS = new Set(['is the right time to make', 'how many hours a week do', 'many hours a week do you', 'at the end of the week', 'i want to start a business',
  'you want to build a business', 'it does not have to be', 'start something of your own you', 'dont know what to do with', 'name viewport content width device width',
  'viewport content width device width initial', 'content width device width initial scale']);
const FIXTURE = path.join(__dirname, 'qa-advice-fixture.json');
/** The local answers and first lines in js/advice.js (GUIDANCE and LEAD), as written. → [string] */
function localAnswers() {
  const src = fs.readFileSync(path.join(ROOT, 'js/advice.js'), 'utf8');
  const at = src.indexOf('const GUIDANCE = {'), end = src.indexOf('export const GUIDANCE_TOPICS');
  return [...src.slice(at, end).matchAll(/t\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1]);
}
const UI_ASKS = ['I feel like giving up', 'Mi tired a trying', 'How do I stop wasting money?', "I'm stuck", "I don't know what to do anymore", 'How do I stay disciplined?', 'Mi nuh have no motivation',
  'My partner and I keep fighting'];
const UI_JOBS = ['Write advice for my customers on hair care', 'Write a Sunday post', 'Write a caption for my new hair treatment', 'Save my income report as PDF'];
// review P1, on the sample business: these got the generic advice answer for a while; they get their job answer again
const UI_SAMPLE_JOBS = [
  ['What do you suggest I post today?', /Which day\?/], ['Too busy to post today, schedule it for tomorrow', /Which day\?/],
  ['What would you recommend I charge for braids?', /Your price list \(sample\)/], ['Give me some tips to price my cakes', /Your price list \(sample\)/],
  ['Send a reminder to Mrs Brown about her debt', /invoices are still open/]];
// A10: the answers before the advice work (masked the same way: day and month names → D, digits → #)
const BEFORE = path.join(__dirname, 'qa-advice-business.json');
const ADVICE_AT = new Date('2026-12-24T17:00:00Z');   // A10's clock: Thursday 24 December 2026, 12:00 in Jamaica (the day the answers were recorded)
const DAYS = /\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:mon|tue|wed|thu|fri|sat|sun)\b/gi;
const mask = s => String(s || '').replace(/\s+/g, ' ').trim().replace(DAYS, 'D').replace(/\d+/g, '#');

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

  /* ---------- A2b: no run of 6 words from the saved source pages (review P7 of the clarification round) */
  {
    const where = 'advice · source pages';
    console.log(`\n# ${where}`);
    const S = require('./build_source_runs.js'), L = S.load();
    if (!L) problem(where, 'docs/source-runs-2026-12-24.bin is missing or unreadable (node tools/build_source_runs.js <folder of the saved pages> makes it)');
    else {
      const self = L.n === 6 && L.set.size > 100000 && L.set.has(S.hashRun('one small step at a time')) && !L.set.has(S.hashRun('one small step after another and'));
      check(self, where, self ? `the list holds ${L.set.size} runs of ${L.n} words and finds a run planted from a source page (self-test)` : 'the source-run list is wrong: it misses a run planted from a source page, or holds too few runs (self-test)');
      const STRICT = new Set(['js/wisdom.js', 'content/advice-knowledge.md']);
      const files = [...shippedFiles().filter(f => f.text != null), { rel: 'content/advice-knowledge.md', text: fs.readFileSync(path.join(ROOT, 'content/advice-knowledge.md'), 'utf8') }];
      const hits = [], allowed = new Set();
      for (const f of files) for (const g of S.runsOf(f.text)) {
        if (!L.set.has(S.hashRun(g))) continue;
        if (!STRICT.has(f.rel) && EVERYDAY_RUNS.has(g)) allowed.add(g); else hits.push(`${f.rel}: "${g}"`);
      }
      const answers = localAnswers();
      for (const a of answers) for (const g of S.runsOf(a)) if (L.set.has(S.hashRun(g))) hits.push(`local answer "${a.slice(0, 40)}…": "${g}"`);
      check(!hits.length, where, hits.length ? `runs of 6 words from the saved pages: ${hits.slice(0, 5).join(' | ')}${hits.length > 5 ? ` (+${hits.length - 5})` : ''}`
        : `no shipped file (${files.length - 1}), no line of the knowledge and none of the ${answers.length} local answers repeats a run of 6 words from the saved pages (${allowed.size} everyday phrases from before the advice work allowed outside them)`);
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
      const says = ['personal development only', 'uses your normal business knowledge', 'even when it is asked as "any advice?" or "what should I do?"', 'handle the business part as usual',
        'well-known, widely shared principles of business and personal growth', 'claim none as your own invention', 'local emergency help', 'never give trading or investment tips', 'Conroy never says "Want me to"'];
      const missing = says.filter(x => !rule.includes(x));
      check(!missing.length, where, missing.length ? `the ADVICE rule is missing: ${missing.join(' | ')}` : 'the ADVICE rule says personal development only, every other question uses the normal business knowledge (even asked as "any advice?"), the business part of a mixed ask as usual, and keeps the source sentence, the care clause, the trading line and the house rules');
      const kn = ['## When to use it', '## When not to use it', '## Mixed asks', '## Topic finder'];
      check(kn.every(h => know.includes(h)), where, `the knowledge has its sections: ${kn.map(h => h.slice(3)).join(', ')}`);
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
      EN = await page.evaluate(async () => { const A = await import('/js/advice.js'); return A.GUIDANCE_TOPICS.map(k => ({ k, text: A.guidanceAnswer(k), lead: A.guidanceLead(k) })); });
      check(EN.length === 13 && EN.every(e => e.text.length > 60), where, `${EN.length} local answers: ${EN.map(e => e.k).join(', ')}`);
      const kinds = EN.map(e => e.k).sort().join();
      check(kinds === 'care,debt,discipline,failed,fear,general,goals,money,motivation,people,quit,rejection,time', where, `the kinds are personal development only ('slow', a business tactic, is retired; 'people' is new): ${kinds}`);
      const LEADS = EN.filter(e => e.lead);
      check(LEADS.length === 12 && !EN.find(e => e.k === 'care').lead && LEADS.every(e => e.text.startsWith(`${e.lead} `)), where, `12 first lines (guidanceLead, none for care), each the first sentence of its answer, word for word`);
      const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/strings.en.json'), 'utf8'));
      const enKeys = new Set(Array.isArray(en) ? en : Array.isArray(en.strings) ? en.strings : Object.keys(en.strings || en));
      const keys = EN.map(e => norm(e.text)), leadKeys = new Map(LEADS.map(e => [norm(e.text), norm(e.lead)]));
      keys.push(...leadKeys.values());
      const missEn = keys.filter(k => !enKeys.has(k));
      check(!missEn.length, where, missEn.length ? `not in content/strings.en.json: ${missEn.map(k => k.slice(0, 50)).join(' | ')}` : 'all 13 answers and 12 first lines are in content/strings.en.json');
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
        for (const [full, lead] of leadKeys) if (d[full] && d[lead] && !d[full].startsWith(d[lead])) bad.push(`${c}: the answer does not start with its first line "${d[lead].slice(0, 40)}"`);
      }
      check(!bad.length, where, bad.length ? bad.slice(0, 8).join(' | ') : `all 25 are translated in the 19 dictionaries (${CODES.join(', ')}), placeholders kept, Arabic in Arabic letters, Patois not English, and each answer starts with its own first line`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- A4: the matcher (personal development only) */
  {
    const where = 'advice · the matcher';
    console.log(`\n# ${where}`);
    const ctx = await newContext(browser, 390); const page = await ctx.newPage(); const drain = watch(page, base);
    try {
      await page.goto(url('home'), { waitUntil: 'networkidle' }); await page.waitForTimeout(200);
      const r = await page.evaluate(async lists => {
        const A = await import('/js/advice.js');
        const run = qs => qs.map(q => ({ q, k: A.guidanceAsk(q), m: A.guidanceMixed(q), th: A.adviceThemes(q) }));
        const out = {}; for (const [n, qs] of Object.entries(lists)) out[n] = run(qs);
        return { ...out, topics: A.GUIDANCE_TOPICS };
      }, { personal: PERSONAL_ALL, business: BUSINESS, mixed: MIXED, distress: DISTRESS, jobs: JOBS, notCare: NOT_CARE });
      check(PERSONAL_ALL.length >= 40 && BUSINESS.length >= 40 && MIXED.length >= 10, where, `${PERSONAL_ALL.length} personal asks (the topic finder's included), ${BUSINESS.length} business questions, ${MIXED.length} mixed asks, ${DISTRESS.length} distress lines, ${JOBS.length} jobs`);
      const pMiss = r.personal.filter(x => !x.k || x.k === 'care' || x.m || !r.topics.includes(x.k)).map(x => `${x.q} → ${x.k}${x.m ? ' (mixed)' : ''}`);
      check(!pMiss.length, where, pMiss.length ? `personal asks without a personal kind: ${pMiss.join(' | ')}` : `all ${PERSONAL_ALL.length} personal development asks (English and Patois) get a personal kind, none mixed`);
      const bHit = r.business.filter(x => x.k).map(x => `${x.q} → ${x.k}`);
      check(!bHit.length, where, bHit.length ? `business questions taken as personal development: ${bHit.join(' | ')}` : `none of the ${BUSINESS.length} business questions is taken as personal development ("Any advice on pricing my cakes?", "What should I do about slow sales?", "Any advice?", ...)`);
      const mMiss = r.mixed.filter(x => !x.k || x.k === 'care' || !x.m).map(x => `${x.q} → ${x.k}${x.m ? '' : ' (not mixed)'}`);
      check(!mMiss.length, where, mMiss.length ? `mixed asks not mixed: ${mMiss.join(' | ')}` : `all ${MIXED.length} mixed asks get a personal kind and guidanceMixed (the business part keeps its usual answer)`);
      const dMiss = r.distress.filter(x => x.k !== 'care').map(x => `${x.q} → ${x.k}`);
      check(!dMiss.length, where, dMiss.length ? `distress lines not care: ${dMiss.join(' | ')}` : `all ${DISTRESS.length} distress lines get care, even beside business words`);
      const ncHit = r.notCare.filter(x => x.k === 'care').map(x => x.q);
      check(!ncHit.length, where, ncHit.length ? `taken as distress: ${ncHit.join(' | ')}` : `none of the ${NOT_CARE.length} lines close to the care words ("I'm dead tired", "I hurt myself lifting boxes", ...) is taken as distress`);
      const jHit = r.jobs.filter(x => x.k).map(x => `${x.q} → ${x.k}`);
      check(!jHit.length, where, jHit.length ? `jobs taken as personal development: ${jHit.join(' | ')}` : `none of the ${JOBS.length} jobs, app questions and market-asset questions is taken as personal development`);
      const badTh = [...r.personal, ...r.mixed].filter(x => !x.th.length || x.th.length > 3 || x.th.some(l => !/^[a-z]$/.test(l))).map(x => `${x.q} → ${x.th.join('')}`);
      const noTh = [...r.business, ...r.jobs, ...r.distress].filter(x => x.th.length).map(x => `${x.q} → ${x.th.join('')}`);
      const th = await page.evaluate(async () => {
        const A = await import('/js/advice.js');
        return { debt: A.adviceThemes('I have so much debt'), strong: ['Encourage me', 'Should I give up?', "I'm stuck", 'Any advice?', 'What should I do?', 'Write a Sunday post', 'Sales are slow and I feel like quitting'].map(q => A.guidanceStrong(q)) };
      });
      check(!badTh.length && !noTh.length && th.debt.join('') === 'ki', where, badTh.length || noTh.length ? `themes: ${[...badTh, ...noTh].slice(0, 5).join(' | ')}`
        : `every personal and mixed ask gets 1 to 3 theme letters ("I have so much debt" → ${th.debt.join('')}); business questions, jobs and care get none`);
      check(th.strong.join() === 'true,true,false,false,false,false,false', where, `guidanceStrong only for a plain personal plea: "Encourage me" ${th.strong[0]}, "Should I give up?" ${th.strong[1]}, "I'm stuck" ${th.strong[2]}, "Any advice?" ${th.strong[3]}, "What should I do?" ${th.strong[4]}, a job ${th.strong[5]}, a mixed ask ${th.strong[6]}`);
      // A4b: the topic finder, row for row
      const md = fs.readFileSync(path.join(ROOT, 'content/advice-knowledge.md'), 'utf8');
      const at = md.indexOf('## Topic finder'), end = md.indexOf('\n---', at);
      const rows = md.slice(at, end < 0 ? undefined : end).split('\n').map(l => /^- (.+?): ((?:[A-Z]\d+(?:, )?)+)\s*$/.exec(l)).filter(Boolean)
        .map(m => ({ label: m[1], letters: [...new Set(m[2].split(', ').map(c => c[0].toLowerCase()))].slice(0, 3).join('') }));
      const finder = await page.evaluate(async () => (await import('/js/advice.js')).ADVICE_FINDER.map(x => ({ ...x })));
      const want = new Map(rows.map(x => [x.label, x.letters])), have = new Map(finder.map(x => [x.label, x.letters]));
      const diff = [...rows.filter(x => have.get(x.label) !== x.letters).map(x => `${x.label}: knowledge ${x.letters}, js ${have.get(x.label) || 'missing'}`),
        ...finder.filter(x => !want.has(x.label)).map(x => `${x.label}: not in the knowledge`)];
      check(rows.length === 52 && finder.length === 52 && !diff.length, where, diff.length ? `the topic finder differs: ${diff.slice(0, 5).join(' | ')}`
        : `ADVICE_FINDER is the knowledge's topic finder row for row (${rows.length} rows, each with the first 3 theme letters of its codes)`);
      const reach = await page.evaluate(async asks => { const A = await import('/js/advice.js'); return Object.entries(asks).map(([label, q]) => ({ label, q, k: A.guidanceAsk(q), th: A.adviceThemes(q) })); }, FINDER_ASKS);
      const unreached = rows.filter(x => !FINDER_ASKS[x.label]).map(x => `${x.label}: no ask`)
        .concat(reach.filter(x => !x.k || !x.th.length || x.th[0] !== (want.get(x.label) || '?')[0]).map(x => `${x.label}: "${x.q}" → ${x.k} ${x.th.join('')}`));
      check(!unreached.length, where, unreached.length ? `topic finder rows not reached: ${unreached.slice(0, 5).join(' | ')}` : `a personal ask for each of the ${rows.length} rows picks that row's first theme first`);
      // A4c: the lines both apps must read the same way (review P5)
      let fx = null;
      try { fx = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')).lines; } catch (e) { problem(where, `tools/qa-advice-fixture.json is missing or unreadable: ${e.message.split('\n')[0]}`); }
      if (fx) {
        const got = await page.evaluate(async qs => { const A = await import('/js/advice.js'); return qs.map(q => { const k = A.guidanceAsk(q); return { q, gate: !k ? 'none' : k === 'care' ? 'care' : A.guidanceMixed(q) ? 'mixed' : 'personal', themes: A.adviceThemes(q).join('') }; }); }, fx.map(x => x.q));
        const off = got.filter((x, i) => x.gate !== fx[i].gate || x.themes !== fx[i].themes).map((x, i) => `"${x.q}": ${x.gate} ${x.themes || '-'} (fixture: ${fx[fx.findIndex(f => f.q === x.q)].gate} ${fx[fx.findIndex(f => f.q === x.q)].themes || '-'})`);
        const counts = ['care', 'personal', 'mixed', 'none'].map(g => `${fx.filter(x => x.gate === g).length} ${g}`).join(', ');
        check(fx.length >= 150 && !off.length, where, off.length ? `${off.length} of ${fx.length} fixture lines read differently: ${off.slice(0, 5).join(' | ')}`
          : `all ${fx.length} lines of tools/qa-advice-fixture.json (${counts}) get the same gate and themes (the real app's advice.ts must read the same file)`);
      }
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
    ['the sample business in Patois, 390', () => newContext(browser, 390), 'jam', ['Mi tired a trying', 'Mi nuh have no motivation']],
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
        const same = !!want && flat(r.text) === flat(want) && !r.chips.length;
        check(same, where, same ? `"${q}" → the local ${q === CARE ? 'care' : 'personal development'} answer${lang !== 'en' ? ' in the app\'s language' : ''}, no chips ("${flat(r.text).slice(0, 60)}…")`
          : `"${q}" → "${flat(r.text).slice(0, 140)}"${r.chips.length ? ` with chips ${r.chips.join(', ')}` : ''} (wanted "${flat(want).slice(0, 80)}…", no chips)`);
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

  /* ---------- A10: business questions keep the answers they had before the advice work; mixed asks add one line */
  {
    let before = null;
    try { before = JSON.parse(fs.readFileSync(BEFORE, 'utf8')); } catch (e) { problem('advice · business answers', `tools/qa-advice-business.json is missing or unreadable: ${e.message.split('\n')[0]}`); }
    // The answers before the advice work were recorded on a Thursday (24 December 2026, git d0aa96d), and some of them
    // follow the calendar: "How do I write a good caption?" writes for the next day the sample salon is open, and on a
    // Saturday that is Sunday, which has its own reply ("Got you, Tasha. Here's a Sunday post you can use.", with other
    // chips). Masking day names cannot hide a different sentence, so each chat here runs on the clock of a Thursday
    // like the one they were recorded on (Thursday 24 December 2026, noon in Jamaica; the clock still moves). Conroy is
    // unchanged; without this the check failed every Saturday (27 December 2026 review).
    const fresh = async (kind, q) => {
      const ctx = kind === 'sample' ? await newContext(browser, 1440) : await bizContext(browser, 390, kind);
      await ctx.clock.install({ time: ADVICE_AT });
      const page = await ctx.newPage(); const drain = watch(page, base);
      try {
        await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(250);
        const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
        await page.fill('#cx-input', q); await page.keyboard.press('Enter');
        await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
        await page.waitForTimeout(500);
        const r = await page.evaluate(async q => {
          const A = await import('/js/advice.js');
          const m = [...document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)')].pop();
          return { text: m?.querySelector('.cx-msg__body')?.innerText || '', chips: [...(m?.querySelectorAll('.cx-quick .chip') || [])].map(c => c.textContent.trim()), lead: A.guidanceLead(A.guidanceAsk(q)) };
        }, q);
        return { ...r, caught: drain() };
      } catch (e) { return { error: e.message.split('\n')[0], caught: drain() }; } finally { await ctx.close(); }
    };
    const pool = async (jobs, n = 4) => { const out = new Array(jobs.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const j = i++; out[j] = await jobs[j](); } })); return out; };
    for (const [set, label] of [['business', 'business questions'], ['mixed', 'mixed asks']]) {
      for (const kind of ['sample', 'starting']) {
        const where = `advice · ${label} keep their usual answer, ${kind === 'sample' ? 'the sample business, 1440' : 'a starting business, 390'}`;
        console.log(`\n# ${where}`);
        const want = before?.[set]?.[kind] || {};
        const qs = Object.keys(want);
        if (!qs.length) { problem(where, `no answers before the advice work for ${kind} in tools/qa-advice-business.json`); continue; }
        const got = await pool(qs.map(q => () => fresh(kind, q)));
        const bad = [], noisy = [];
        got.forEach((r, i) => {
          const q = qs[i], w = want[q];
          if (r.error) { bad.push(`"${q}": ${r.error}`); return; }
          if (r.caught.length) noisy.push(`"${q}": ${[...new Set(r.caught)].join(' | ')}`);
          const text = set === 'mixed' ? (r.lead ? mask(`${r.lead} ${w.text}`) : '(no first line)') : w.text;
          const same = mask(r.text) === text && r.chips.map(mask).join('|') === w.chips.join('|');
          if (!same) bad.push(`"${q}": "${mask(r.text).slice(0, 110)}"${r.chips.length ? ` [${r.chips.join(', ')}]` : ''} (before: "${w.text.slice(0, 80)}"${w.chips.length ? ` [${w.chips.join(', ')}]` : ''})`);
        });
        check(!bad.length, where, bad.length ? `${bad.length} of ${qs.length} differ: ${bad.slice(0, 4).join(' | ')}`
          : set === 'mixed' ? `all ${qs.length} mixed asks get the business answer they had before the advice work, chips and all, with the personal answer's first line in front`
          : `all ${qs.length} business questions get exactly the answer they had before the advice work, chips and all (each in a fresh chat)`);
        check(!noisy.length, where, noisy.length ? `console / network: ${noisy.slice(0, 3).join(' | ')}` : 'console clean');
      }
    }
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
  for (const [label, q, full] of [['a personal ask', 'I feel like giving up', true], ['a personal ask about debt', 'I have so much debt and I feel stuck', true],
    ['a mixed ask', 'Sales are slow and I feel like quitting', true], ['an ordinary ask', 'What should I post on Instagram this week?', false],
    ['a business question asked as advice', 'Any advice on pricing my cakes?', false], ['slow sales asked as advice', 'What should I do about slow sales?', false],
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
      check(r.wl > 6000 && r.wl < 12000 && r.n === 26, where, `loadWisdom() → the knowledge's rules (${r.wl} characters) and its ${r.n} themes`);
      check(r.three, where, r.three ? 'rulesFor(…, { themes }) adds each theme once, at most 3 (k, i, a; a repeat and an unknown letter dropped, the 4th left out)' : 'rulesFor(…, { themes }) does not add exactly the first 3 known themes once');
      check(!r.before && !r.plain0 && r.after && !r.plain1, where, `rulesFor() carries the knowledge only with { full: ['advice'] } and once it is loaded (before loading: ${r.before}, plain: ${r.plain0}/${r.plain1}, after: ${r.after})`);
      check(r.rule0 === 1 && r.only && r.all, where, `the ADVICE rule is in every prompt (rulesFor() has it ${r.rule0}×, RULES has it: ${r.all}, { only: ['advice'] } has the rule without the knowledge: ${r.only})`);
    } catch (e) { problem(where, e.message.split('\n')[0]); }
    const caught = drain(); check(!caught.length, where, caught.length ? `console / network: ${[...new Set(caught)].join(' | ')}` : 'console clean');
    await ctx.close();
  }

  /* ---------- A8: someone in distress, every distress line, with the Smart model and with none (review P4; review P1 of
     the clarification round: with no Smart model, "I don't want to wake up tomorrow." was saved under "Dates and deadlines") */
  for (const mode of ['smart', 'local']) {
    const where = `advice · distress is never kept, ${mode === 'smart' ? 'with the Smart model' : 'with no Smart model'}`;
    console.log(`\n# ${where}`);
    // the stubbed model answers, and its memory reader would save whatever it is given, so the check can fail
    const keep = () => { window.__calls = []; const s = async turns => { window.__calls.push(JSON.parse(JSON.stringify(turns))); return { text: 'I hear you.' }; };
      s.json = async turns => { const said = (String(turns[turns.length - 1]?.content || '').match(/OWNER: ([^\n]*)/) || [])[1] || ''; return { memories: [{ topic: 'about', title: 'What the owner said', text: said }] }; };
      window.claude = { use: async n => (n === 'sample' ? s : null) }; };
    const ctx = await newContext(browser, 1440); if (mode === 'smart') await ctx.addInitScript(keep);
    const page = await ctx.newPage(); const drain = watch(page, base);
    const brainNow = () => page.evaluate(async () => { const B = await import('/js/brain.js'), Z = await import('/js/business.js'); const id = Z.activeId(); return { n: B.list(id).length, texts: B.list(id).map(r => `${r.title || ''} ${r.text || ''}`), logged: B.messages(id).map(m => m.text) }; });
    const send = async q => {
      const n0 = await page.$$eval('.v-conroy .cx-msg--conroy:not(.is-thinking)', e => e.length);
      await page.fill('#cx-input', q); await page.keyboard.press('Enter');
      await page.waitForFunction(n => document.querySelectorAll('.v-conroy .cx-msg--conroy:not(.is-thinking)').length > n && !document.querySelector('.v-conroy .cx-caret'), n0, { timeout: 12000 }).catch(() => {});
      await page.waitForTimeout(mode === 'smart' ? 1200 : 700);           // learning runs after the answer
    };
    const words = q => q.toLowerCase().replace(/[.!?]+$/, '');
    try {
      await page.goto(url('conroy'), { waitUntil: 'networkidle' }); await viewReady(page, 'conroy'); await page.waitForTimeout(300);
      const b0 = await brainNow();
      for (const q of DISTRESS) await send(q);
      const b1 = await brainNow();
      const kept = DISTRESS.filter(q => b1.texts.some(x => x.toLowerCase().includes(words(q))));
      check(b1.n === b0.n && !kept.length, where, b1.n === b0.n && !kept.length ? `all ${DISTRESS.length} distress lines: Conroy's Brain still has ${b1.n} memories, none of them the message`
        : `distress saved to Conroy's Brain (${b0.n} → ${b1.n})${kept.length ? `: ${kept.slice(0, 3).join(' | ')}` : ''}`);
      const logged = DISTRESS.filter(q => b1.logged.some(x => String(x).toLowerCase().includes(words(q))));
      check(!logged.length, where, logged.length ? `distress logged for recall in other chats: ${logged.slice(0, 3).join(' | ')}` : `none of the ${DISTRESS.length} distress lines is logged for recall in other chats (they stay in this chat only)`);
      await send('We are open on Sundays from 10am now');
      const b2 = await brainNow();
      check(b2.n > b1.n, where, b2.n > b1.n ? `an ordinary statement is saved (${b1.n} → ${b2.n}), so the checks above can fail` : `an ordinary statement was not saved either (${b1.n} → ${b2.n}): the checks above prove nothing`);
      const quoted = await page.evaluate(qs => { const said = [...document.querySelectorAll('.v-conroy .cx-msg--conroy .cx-msg__body')].map(b => b.innerText.toLowerCase()); return qs.filter(q => said.some(t => t.includes(q.toLowerCase().replace(/[.!?]+$/, '')))); }, DISTRESS);
      check(!quoted.length, where, quoted.length ? `an answer quotes the distress message back: ${quoted.slice(0, 3).join(' | ')}` : 'no answer quotes a distress message back');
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
