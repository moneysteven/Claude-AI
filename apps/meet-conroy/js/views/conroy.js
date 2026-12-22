// #conroy · Conroy chat (master prompt section 7 item 4; CHANGES 0.3, 0.6, 0.10, 8, 10, 10b, 10c). Owned by the conroy
// builder; CSS lives in css/views/conroy.css under .v-conroy (plus its own sheet classes .cx-proc / .cx-past / .cx-pv).
// Contract: docs/VIEW-CONTRACT.md.
//
// What lives here:
//   - a full-height chat for the ACTIVE business (ctx.biz). The sample salon opens on its sample chat; any other
//     business opens on Conroy's first message: "I'm here for you, <name>." + what Conroy knows + suggestions for
//     its industry (the starter state).
//   - the living Conroy mark IS the door to Conroy's Brain: a real button with a gold counter badge on the C ring.
//     Idle → the mark morphs into the #brain hero (View Transition, shared name "conroy-brain"). Busy → the
//     "What I'm processing" sheet with the live, real steps of this answer (brain.startRun / step / endRun).
//   - replies: js/ai.js (the active language + the business profile + what Conroy remembers, brain.gather) when AI is
//     there (only on Send, never on load); otherwise local replies labelled "Demo reply" that start at once (no waits).
//   - every message is logged (brain.logMessage) and each finished exchange teaches the Brain in the background
//     (brain.learnFrom). A quiet chip "Saved to Conroy's Brain · <section>" with Undo follows a reply that saved something.
//   - menu: What I remember, Past conversations (sheet: search, read, TXT/PDF), Download chat (TXT/PDF), Privacy, New chat
//   - the draft in the composer saves itself per business; the chat is kept per business
//   - mic: no real microphone in the preview, so listening is simulated (type, or tap a phrase: it is sent at once)
//   - deep links: #conroy?voice=1 starts listening · #conroy?ask=<text> fills the composer · #conroy?past=1 opens Past conversations
//   - money (docs/CHANGES-2026-12-16.md D5, js/conroy-money.js): "Make a payment link…", "Send Tasha a receipt…", "What's my
//     balance?", "Freeze my card", "Refund that order", "Withdraw my money", "Make a promo code…" become a card under
//     Conroy's message (payments by Whop). Nothing is made, sent, refunded, paid out or frozen until Confirm; the balance
//     and the Whop card need the code first, are never stored or sent to the Smart model, and turn into "Locked. Ask
//     again to see it." when Money locks. Conroy never writes a card number (scrubbed), and a typed one is never sent.
//
// For the home builder (#brain): the hero mark of #brain should carry `view-transition-name: conroy-brain` so the
// morph from this chat lands on it.

import { icon } from '../icons.js';
import * as data from '../data.js';
import { esc, store, announce, openSheet, openDownloadSheet, haptic, reduceMotion, setShell, dlButton, bindDownload, keepAsWritten, toast } from '../ui.js';
import { makePDF, makeZip, slug, MIME } from '../downloads.js';
import { ask, lastError, available as aiAvailable } from '../ai.js';
import * as cm from '../conroy-money.js';
import * as brain from '../brain.js';
import { t } from '../i18n.js';
import { hasOwnName, get as getBusiness } from '../business.js';
import { BLOCKS } from '../house-style.js';
import { rulesFor, registerNudge, setRegisterNudge, registerQuestion, registerAnswer, registryName, ENTERPRISE_FACT, planOf, planPrompt, countryOf, saysMadeMoney, taxAnswer, capitalAnswer, planPriceAnswer, productOf, takeArmedAsk } from '../advice.js';
import * as crm from '../crm.js';
import { countryName, countryNameEn, countryInfo, money as moneyIn } from '../country.js';

export const meta = { title: 'Conroy', tabbar: false, back: 'home' };

const { DEMO } = data;
const TZ = data.TZ || 'America/Jamaica';
const KEY_BUILD = 'conroy-build', KEY_OUTBOX = 'conroy-autopost-outbox', KEY_HINT = 'conroy-brain-hint', KEY_SEEDLOG = 'conroy-seedlog-v1';
const SEED_THREAD = 't-sample-sunday';
const STOP_SVG = '<svg class="cx-go__i" data-i="stop" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2.6" fill="currentColor"/></svg>';
const VT_NAME = 'conroy-brain';
// what the AI is sent: the newest owner message whole (cut in the middle only past TURN_HARD_MAX characters, about 40,000
// words), and up to TURNS_BUDGET characters of the conversation before it
const TURN_HARD_MAX = 200000, TURNS_BUDGET = 24000;

/* ------------------------------------------------------------------ small helpers */
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const hhmm = ms => timeFmt.format(new Date(ms)).replace(/[\s ]*([AP])M$/i, (m, a) => a.toLowerCase() + 'm');
const hhmmUI = ms => data.timeIn(data.jaParts(new Date(ms)).time);   // on screen: "10:02am", "10:02", "오전 10:02" by language
const dayOf = ms => data.jaParts(new Date(ms)).iso;
const dayLabel = iso => data.relDay(iso);
const shortDay = at => data.fmtDate(dayOf(Date.parse(at) || Date.now()), { day: 'numeric', month: 'short' });
let uidN = 0;
const uid = () => `m${Date.now().toString(36)}${(uidN++).toString(36)}`;
const svc = id => DEMO.services.find(s => s.id === id);
const SP = () => data.jmd(svc('silk-press')?.price || 4500);
const firstName = n => String(n || '').trim().split(/\s+/)[0] || '';
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const lowerFirst = s => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const capFirst = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function hoursText(k) {
  const s = (DEMO.hours[k] || [])[0];
  return s ? `${data.fmtTime(s[0])} to ${data.fmtTime(s[1])}` : '';
}
function nextOpenDays(n) {
  const out = []; let iso = data.jaToday();
  for (let i = 0; i < 14 && out.length < n; i++) { iso = data.addDays(iso, 1); const k = DAY_KEYS[data.weekday(iso)]; if ((DEMO.hours[k] || []).length) out.push(k); }
  return out;
}

/* Conroy's text → safe HTML: paragraphs, "- " bullets, numbered lists. Markdown emphasis is dropped. */
function formatText(tx) {
  const clean = String(tx || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#{1,6}\s+/gm, '').replace(/\r/g, '');
  return clean.split(/\n{2,}/).map(block => {
    const lines = block.split('\n').filter(l => l.trim());
    if (!lines.length) return '';
    if (lines.every(l => /^\s*[-•*]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${esc(l.replace(/^\s*[-•*]\s+/, ''))}</li>`).join('')}</ul>`;
    if (lines.every(l => /^\s*\d+[.)]\s+/.test(l))) return `<ol>${lines.map(l => `<li>${esc(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`).join('')}</ol>`;
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('');
}

/* Live answers mark caption drafts like [[CAPTION]] … [[/CAPTION]] (asked for in the instructions). */
function parseLive(text) {
  const src = String(text || '');
  const drafts = []; let body = '', partial = null, last = 0;
  const re = /\[\[CAPTION\]\]([\s\S]*?)(\[\[\/CAPTION\]\]|$)/g; let m;
  while ((m = re.exec(src))) {
    body += src.slice(last, m.index);
    if (m[2]) { const c = m[1].trim(); if (c) drafts.push(c); last = re.lastIndex; }
    else { partial = m[1].trim(); last = src.length; break; }
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  if (last < src.length) body += src.slice(last);
  body = body.replace(/\[\[?\/?[A-Z]*\]?$/, '').replace(/\n{3,}/g, '\n\n').trim();
  return { body, drafts, partial };
}

/* ------------------------------------------------------------------ suggestions for a business (its industry + stage) */
// Every industry gets a sales chip first (Conroy is a real salesperson, CHANGES 2026-12-12 §R3.3), then a digital,
// low-cost way to find buyers, the price objection, and one of its own.
const OBJECTION = "Answer 'it's too expensive'";
const INDUSTRY = [
  { re: /restaurant|cook\s?shop|cookshop|cater|patt(y|ies)|lunch|jerk|kitchen|meals?|dinner/i,
    s: ['Write a sales message for my lunch special', 'Take lunch orders on WhatsApp', OBJECTION, 'Write a lunch special post'] },
  { re: /food|cook|bake|bakery|pastr|cake|juice|smoothie|snack|cafe|café|coffee|drink|bar\b|ice cream|dessert/i,
    s: ['Write a sales message that brings orders', 'Take orders on WhatsApp', OBJECTION, 'Write a post for this week'] },
  { re: /beauty|hair|salon|nail|barber|lash|make-?up|spa|braid|skin/i,
    s: ['Write a sales message that fills my chairs', 'Get 10 new clients online', OBJECTION, 'Help me set my prices'] },
  { re: /candle|craft|home goods|soap|jewel|art\b|handmade|cloth|fashion|retail|shop|store|boutique|gift/i,
    s: ['Write a sales message that closes', 'Take pre-orders before I buy stock', 'Get my first 10 customers online', OBJECTION] },
  { re: /\bcar\b|cars|auto|mechanic|detail|wash|tyre|tire|battery/i,
    s: ['Write a sales message for this weekend', 'Get repeat customers on WhatsApp', OBJECTION, 'Help me set my prices'] },
  { re: /tutor|teach|class|coach|lesson|school/i,
    s: ['Write a message that signs up students', 'Sell my lessons online', OBJECTION, 'Help me price my lessons'] },
  { re: /clean|repair|plumb|electric|construct|hardware|build|handyman|landscap|garden/i,
    s: ['Write a quote follow-up that closes', 'Get my first 10 jobs online', OBJECTION, 'Help me make a quote'] },
  { re: /farm|agri|produce|fish|vegetable|fruit/i,
    s: ['Write a sales message for this week’s harvest', 'Take pre-orders for my harvest', 'Who could buy in bulk?', OBJECTION] },
  { re: /fitness|gym|trainer|wellness|yoga/i,
    s: ['Write a message that fills my classes', 'Sell a monthly plan online', OBJECTION, 'Help me price a monthly plan'] },
  { re: /event|wedding|party|tour|travel|taxi|transport|photo|video|design|media|market|web|tech|software/i,
    s: ['Write a sales message that closes', 'Get my first 10 clients online', OBJECTION, 'Help me price a package'] },
];
const STAGE_SUGGEST = {
  running: ['Write a sales message that closes', 'Get more customers online', OBJECTION, 'Help me get paid faster', 'Write a post for this week'],
  starting: ['Get my first 10 customers online', 'Write a sales message that closes', 'Help me price what I sell', 'What do I do first?'],
  exploring: ['Which one fits me best?', 'What can I start this weekend with little money?'],
};
/** Four suggestion chips for a non-sample business: its industry first, then its stage. → [{ label, text }] */
const TOPIC_OF = s => /expensive|objection/i.test(s) ? 'objection' : /sales message|that closes|signs up|fills my|follow-up/i.test(s) ? 'sales'
  : /pre-?order|orders on whatsapp/i.test(s) ? 'preorder'
  : /pric|quote/i.test(s) ? 'price' : /\bpost\b/i.test(s) ? 'post' : /customer|client|student|regular|jobs|sell more|coming back/i.test(s) ? 'grow'
  : /\bfirst\b|start/i.test(s) ? 'first' : /paid|invoice/i.test(s) ? 'paid' : /online|storefront/i.test(s) ? 'online' : s;
function suggestionsFor(biz) {
  const out = [];
  const add = (label, text = label) => { if (!out.some(x => x.label === label || TOPIC_OF(x.label) === TOPIC_OF(label)) && out.length < 4) out.push({ label, text }); };
  if (biz.blank) { ['What business could I start?', 'Help me find my business', 'What do I need to start?'].forEach(s => add(s)); return out; }
  // a CRM-only business: its team, its customers and its books (CHANGES-2026-12-12 §R3.4)
  if (biz.kind === 'crm') { ['Add my first customer', 'Set my sales tax rate', 'Invite my accountant', 'How much will my team plan cost a month?'].forEach(s => add(s)); return out; }
  if (biz.stage === 'exploring') {
    (biz.ai?.matches || []).filter(m => m.name).slice(0, 2).forEach(m => add(t('Tell me more about {name}', { name: m.name })));
    STAGE_SUGGEST.exploring.forEach(s => add(s));
    return out;
  }
  const hay = `${biz.industry || ''} ${biz.does || ''} ${biz.name || ''}`;
  const ind = INDUSTRY.find(x => x.re.test(hay));
  (ind ? ind.s : []).forEach(s => add(s));
  (STAGE_SUGGEST[biz.stage] || STAGE_SUGGEST.running).forEach(s => add(s));
  ['How do I get more customers?', 'Help me get paid faster', 'Make me a business card'].forEach(s => add(s));
  return out;
}

/* ------------------------------------------------------------------ selling (CHANGES 2026-12-12 §R3.3): what the person wants to sell */
/**
 * Advice that is not selling (CHANGES-2026-12-12 §R3.3, §R3.5), checked first: 'plan' (Meet Conroy's own price, the
 * Enterprise plan, seats) · 'tax' (filing or paying tax, a return, a deadline) · 'capital' (a loan, a machine, renting a
 * shop) · null. From a message in lower case, padded with spaces.
 */
function adviceIntent(tx) {
  const costWord = /\b(how much|price|prices|cost|costs|pay|paying|per month|a month|monthly|charge|charged|bill|billed|subscription)\b/.test(tx);
  if (costWord && /\b(meet conroy|enterprise|team plan|my plan|our plan|the plan|this app|the app|subscription|seats?|per person|(does|is|will) conroy cost)\b/.test(tx)
    && !/\b(price|sell) (a|my|the) (monthly |yearly )?plan\b/.test(tx)) return 'plan';
  if (/\b(file|filing|filed|pay|paying|return|returns|due|deadline|submit|submitting|owe|owing)\b/.test(tx) && /\b(tax|taxes|gct|vat|gst|hst|itbis|sales tax|income tax|tax return|returns?)\b/.test(tx)
    && !/\b(register|registration|official|incorporate)\b/.test(tx)) return 'tax';
  if (/\b(loan|loans|borrow|borrowing|machine|machines|machinery|equipment|rent (a|the|my)? ?(shop|store|space|place|kitchen|unit)|shop space|investor|invest|investment|start-?up money|capital|how much money (do i|would i|will i) need)\b/.test(tx)) return 'capital';
  return null;
}
/** 'register' | 'objection' | 'preorder' | 'online' | 'bulk' | 'sales' | null, from a message (lower case, padded). */
function salesIntent(tx) {
  if (/\b(register|registration|registered|make it official|official|legal|legally|licen[cs]e|permit|gct|vat|trn|tax|taxes|companies office|incorporate|llc)\b/.test(tx)) return 'register';
  if (/too expensive|too much|too dear|\bexpensive\b|cheaper|can'?t afford|discount|price objection|objection|out of (my|their) budget/.test(tx)) return 'objection';
  if (/pre-?orders?|before (i|we) buy (stock|supplies)|take (lunch |my )?orders|orders on whatsapp|\bdeposits?\b/.test(tx)) return 'preorder';
  if (/\bbulk\b|wholesale|supply (shops|restaurants|hotels|stores)/.test(tx)) return 'bulk';
  if (/first (10|ten)\b|\b(10|ten|more|new|first)\b[^.?!]{0,24}\b(customers?|clients?|students?|jobs|buyers)\b[^.?!]{0,12}\bonline\b|\bsell\b[^.?!]{0,30}\bonline\b|(customers?|clients?) on whatsapp/.test(tx)) return 'online';
  if (/sales message|message that (closes|sells|fills|signs)|follow-?up that closes|that closes|close (the|a|more|my) (sale|deal|sales)|closing line|\bpitch\b|convince|persuade|\bsell (it|this|more|my|them)\b|signs up students|fills my (classes|chairs)/.test(tx)) return 'sales';
  return null;
}
const SAMPLE_PROFILE = () => getBusiness('sample') || { id: 'sample', sample: true, name: DEMO.business.name };
/** A plain benefit line for a kind of business (local replies; never a review, a result or a number). */
function benefitFor(hay) {
  const h = String(hay || '');
  if (/food|restaurant|cook|cater|patt|bake|pastr|juice|snack|lunch|cafe|café|jerk|kitchen|drink/i.test(h)) return 'Hot, fresh and ready when you are';
  if (/beauty|hair|salon|nail|barber|lash|make-?up|spa|braid|skin/i.test(h)) return 'Walk out looking and feeling your best';
  if (/candle|craft|soap|jewel|art\b|handmade|cloth|fashion|gift|home goods/i.test(h)) return 'Made by hand, in small batches';
  if (/\bcar\b|cars|auto|mechanic|detail|wash|tyre|tire|battery/i.test(h)) return 'Done right, so you can get back on the road';
  if (/tutor|teach|class|coach|lesson|school/i.test(h)) return 'Clear lessons that build real confidence';
  if (/clean|repair|plumb|electric|construct|build|handyman|landscap|garden/i.test(h)) return 'Done properly the first time, with a clear price up front';
  if (/farm|agri|produce|fish|vegetable|fruit/i.test(h)) return 'Picked fresh this week';
  if (/fitness|gym|trainer|wellness|yoga/i.test(h)) return 'A plan that fits your week';
  return 'Made with care, ready for you';
}

/* ------------------------------------------------------------------ the sample salon's local replies (from DEMO only) */
function captionFor(k, { price = false, short = false } = {}) {
  const day = data.DAY_NAMES[k], hrs = hoursText(k);
  const close = (DEMO.hours[k] || [])[0]?.[1];
  const ws = data.jmd(svc('wash-set')?.price || 3000), tr = data.jmd(svc('treatment')?.price || 2500);
  if (!hrs) return null;
  if (k === 'sun') {
    if (short) return `Silk Press Sunday, ${hrs}. ${price ? SP() + '. ' : ''}Book on WhatsApp.${price ? '' : ' [YOUR PRICE]'}`;
    return price ? `Silk Press Sunday is here. Sleek, shiny, swing-ready hair, every Sunday ${hrs}. Silk press ${SP()}. Book your chair on WhatsApp.`
      : `Silk Press Sunday is here. Sleek, shiny, swing-ready hair, every Sunday ${hrs}. Book your chair on WhatsApp. [YOUR PRICE]`;
  }
  if (k === 'thu' || k === 'fri') {
    if (short) return `${day}: open till ${data.fmtTime(close)}. Silk press ${SP()}. Book on WhatsApp.`;
    return `${day} we're open till ${data.fmtTime(close)}. Come get your hair done after work: wash & set ${ws}, silk press ${SP()}. Book your chair on WhatsApp.`;
  }
  if (k === 'sat') {
    if (short) return `Saturday ${hrs}. Book your chair on WhatsApp.`;
    return `Saturday ${hrs}. Silk press, braids and treatments, all under one roof. Message us on WhatsApp to book your chair.`;
  }
  if (k === 'tue') return short ? `Treatment Tuesday: deep treatment ${tr}. Book on WhatsApp.` : `Treatment Tuesday: give your hair a drink. Deep treatment with steam, ${tr}. Open ${hrs}. Book on WhatsApp.`;
  return short ? `${day} reset: deep treatment ${tr}. Book on WhatsApp.` : `Midweek reset: deep treatment with steam, ${tr}. Open ${day} ${hrs}. Book your chair on WhatsApp.`;
}
const capDraft = (k, opts = {}) => ({ kind: 'caption', label: data.DAY_NAMES[k], day: k, price: !!opts.price || k !== 'sun', short: !!opts.short,
  caption: captionFor(k, opts), media: k === 'sun' ? 'promo-silk-press' : null });

function priceListCaption() {
  const by = id => data.jmd(svc(id)?.price || 0);
  return `Price list at ${DEMO.business.name}: Silk Press ${by('silk-press')} · Wash & Set ${by('wash-set')} · Braids from ${by('braids')} · Deep Treatment ${by('treatment')} · Trim ${by('trim')}. Book your chair on WhatsApp.`;
}
function owedInvoices() {
  return DEMO.invoices.filter(i => i.status === 'overdue' || i.status === 'sent')
    .map(i => ({ ...i, total: data.invoiceTotal(i), age: data.daysBetween(i.issued, data.jaToday()) })).sort((a, b) => b.age - a.age);
}
function reminderFor(inv) {
  return { kind: 'message', label: `Reminder for ${inv.client}`, invoice: inv.id,
    caption: `Hi ${firstName(inv.client)}, hope you're good. Just a friendly reminder that invoice ${inv.id} for ${data.jmd(inv.total)} is still open. Let me know if you have any questions. Thanks so much. ${DEMO.business.owner}` };
}
function dayIn(tx) {
  const m = tx.match(/\b(sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?\b/);
  if (!m) return null;
  const w = m[1];
  return w.startsWith('sun') ? 'sun' : w.startsWith('mon') ? 'mon' : w.startsWith('tu') ? 'tue' : w.startsWith('we') ? 'wed' : w.startsWith('th') ? 'thu' : w.startsWith('fr') ? 'fri' : 'sat';
}
/* "Build me a website" (docs/CHANGES-2026-12-17.md item 6): Conroy only ever says he'll build them a modern website.
   How it is made (the method, its name, its prompts) stays on the server and is never named, shown or described here. */
// The site must be what they ask for (the object of the verb), not something a post, flyer, video or link mentions:
// "Can you build me a website?", "Mek a website fi mi business", "I need a site for my business", "Help me get a website"
// are asks; "Make a flyer with my website on it", "post for my website", "Make a website post" are other jobs.
// Statements ("I have a website") and questions about one they have ("What do my website visitors like?") are not asks.
const SITE = String.raw`(?:web ?sites?|web ?pages?|landing ?pages?)`;
const SITE_JOB = String.raw`(?:post|posts|caption|captions|card|cards|qr|invoice|receipt|bio|flyer|flyers|flier|video|videos|reel|reels|logo|email|emails|message|messages|link|links|promo|promos|banner|banners|ad|ads|launch|visitors?|traffic|address|url)`;
const ADJ = String.raw`(?:(?:new|own|proper|simple|modern|business|small)\s+)*`;
const OBJ = String.raw`(?:(?:me|mi|us)\s+)?(?:(?:a|an|one|my|mi|our|the)\s+)?${ADJ}`;
const ONE = String.raw`(?:(?:me|mi|us)\s+)?(?:a|an|one)\s+${ADJ}`;            // "get a website", never "get my website on Google"
const THE_SITE = String.raw`(?:${SITE}|site)\b(?!\s+${SITE_JOB}\b)`;          // "a website", not "a website post"
const WEBSITE_ASK = new RegExp([
  String.raw`\b(?:build|make|mek|create|design|set up|setup|start)\s+${OBJ}${THE_SITE}`,
  String.raw`\b(?:get|gimme|give me|do)\s+${ONE}${THE_SITE}`,
  String.raw`\b(?:need|want|wan|waan|wah)\s+${OBJ}${THE_SITE}`,
  String.raw`(?:'d|\bwould|\bwud)\s+like\s+${OBJ}${THE_SITE}`,
  String.raw`\b(?:can|could|may)\s+(?:i|we|mi)\s+(?:have|get)\s+${OBJ}${THE_SITE}`,
  String.raw`\b(?:do|can|could|will|would)\s+you\s+(?:build|make|do|design|create)\s+${OBJ}${THE_SITE}`,
].join('|'));
// looser ways of asking ("How much is a website?", "website fi mi business", "website") count only when no other job is named
const WEBSITE_ASK_LOOSE = new RegExp([
  String.raw`\bhow\s+much\s+(?:is|for|fi|would|does|do|to)\b[^.?!]{0,20}\b${SITE}\b`,
  String.raw`\b${SITE}\b[^.?!]{0,20}\b(?:for me|fi mi|fi me)\b`,
  String.raw`^\s*${SITE}\s*[?.!]?\s*$`,
].join('|'));
const NOT_SITE_JOB = new RegExp(String.raw`\b${SITE_JOB}\b`);
const websiteAsk = tx => WEBSITE_ASK.test(tx) || (WEBSITE_ASK_LOOSE.test(tx) && !NOT_SITE_JOB.test(tx));
const websiteReply = () => ({ text: t('I’ll build you a modern website. The website maker is on its way to the app. Until then, your Storefront lets you sell online with a payment link.'),
  links: [{ label: t('Open your Storefront'), href: '#store', icon: 'store' }] });
/* "What's the fee when I sell?" (docs/CHANGES-2026-12-17.md items 3-5): the local Conroy answers with Meet Conroy's 3%,
   Whop's processing fee and, when they name a US$ price, about what they receive (only the Meet Conroy fee taken off,
   "before Whop's processing fee"). A Meet Conroy plan question ("per month", "seats") is not a fee question. */
const SELL_CTX = /\b(?:store|storefront|sell|selling|sold|sale|sales|whop|payment links?|checkout|online)\b/;
const feeAsk = tx => {
  if (/\b(?:month|monthly|plan|plans|seat|seats|subscription|enterprise|per person)\b/.test(tx)) return false;
  if (/\b(?:fee|fees|commission|commissions)\b/.test(tx) && (SELL_CTX.test(tx) || /\bconroy\b/.test(tx))) return true;
  if (/\b(?:cut|charge|charges|take|takes|keep|keeps)\b/.test(tx) && SELL_CTX.test(tx) && /\b(?:how much|what|what's|wah|percent|percentage)\b|%/.test(tx)
    && /\b(?:whop|conroy|you|they)\b/.test(tx) && !/\bhow long\b|\bwhen\s+(?:do|does|will|would)\b/.test(tx)) return true;
  return /\bhow\s+much\s+(?:do|will|would|does|did|can)\s+(?:i|mi|me|we)\s+(?:get|keep|receive|make)\b/.test(tx) && !!usdIn(tx) && SELL_CTX.test(tx);
};
/** "US$40", "$40", "USD 40" in a message → '40', or '' (a J$ price is not a Storefront price) */
const usdIn = tx => (String(tx).match(/(?:^|[^a-z])(?:us\$|usd\s?|\$)\s?(\d[\d,]*(?:\.\d{1,2})?)/i) || [])[1] || '';
function feeReply(tx) {
  const L = [`${t("Meet Conroy's fee is 3% of each sale. Whop's processing fee: {fee}.", { fee: data.WHOP_FEE_TEXT })} ${t('Whop sets this fee and can change it.')}`];
  const M = cm.loaded(), raw = usdIn(tx), cents = raw ? cm.centsOf(raw) : NaN;      // js/money.js is loaded before this runs
  if (M && Number.isFinite(cents) && cents > 0) {
    L.push(t("You'll receive about {amount} after Meet Conroy's 3% fee, before Whop's processing fee.", { amount: M.fmtUSD(M.feeSplit(cents).afterFeeCents) }));
    if (cents < M.MIN_PRICE_CENTS) L.push(t('The lowest price is US$9.'));
  }
  // a question, not a fact to keep: nothing from it is saved to Conroy's Brain
  return { text: L.join('\n\n'), links: [{ label: t('Open Money'), href: '#money', icon: 'money' }], plain: true, noLearn: true };
}
const YES = /\b(yes|yeah|yah|ya|yep|sure|ok|okay|go ahead|do it|please do|put (it|that|di|the)|add (it|the|di)|make it|write it)\b/;
const NO = /\b(no|nah|not now|later|mi good|i'm good|im good)\b/;
const HELLO = /\b(hi|hello|hey|wah gwaan|wha gwaan|whaap|yo|morning|mornin|good morning|afternoon|evening|evenin|yuh good|you good|how are you|wah deh)\b/;
const THANKS = /\b(thank|thanks|tanks|thx|bless|blessings|respect|appreciate|nice|great|perfect)\b/;

function sampleReply(raw, S) {
  const tx = ` ${String(raw).toLowerCase().replace(/[’`]/g, "'")} `;
  const owner = DEMO.business.owner;
  const lastC = [...S.thread].reverse().find(m => m.from === 'conroy' && m.status !== 'thinking');
  const lastCap = [...S.thread].reverse().flatMap(m => (m.drafts || []).filter(d => d.kind === 'caption').slice(-1)).find(Boolean);
  const yes = YES.test(tx);
  const B = S.build;

  // follow-ups on the last thing Conroy offered
  if (yes && lastC?.ask) {
    const a = lastC.ask;
    if (a === 'price-in-post') return { text: `Done. Here it is with the price in, so people don't have to ask first.`, drafts: [capDraft('sun', { price: true })], chips: ['Make it shorter', 'Write one for Thursday'] };
    if (a === 'price-post') return { text: `Here's a price list post. Pin it to your profile too, so nobody has to ask.`, drafts: [{ kind: 'caption', label: 'Price list', caption: priceListCaption() }], chips: ['Write a Sunday post', 'How mi a do today?'] };
    if (a === 'miss-you') return { text: `Here's a short one you can send on WhatsApp. Warm, no pressure.`, drafts: [{ kind: 'message', label: 'We miss you', caption: `Hi! It's ${owner} from ${DEMO.business.name}. We miss you. Your chair is ready whenever you are. Message me here to book.` }], chips: ['Who owe mi money?'] };
    if (a === 'reminder') { const o = owedInvoices(); return { text: `Here's a friendly reminder for ${o[0].client}. Copy it into WhatsApp, or download it.`, drafts: [reminderFor(o[0])], links: [{ label: `Open ${o[0].id}`, href: `#invoice?id=${o[0].id}`, icon: 'receipt' }] }; }
    if (a === 'tuesday') return { text: `Here's one for Tuesday.`, drafts: [capDraft('tue')], chips: ['Make it shorter'] };
  }
  if (NO.test(tx) && lastC?.ask) return { text: `No problem. I'm right here when you need me.`, chips: ['Write a Sunday post', 'How mi a do today?'], plain: true };
  // a website: only ever "a modern website", never how it is made
  if (websiteAsk(tx)) return websiteReply();
  // Meet Conroy's fee and Whop's processing fee (before the price list and the hours, which "fee" and "when" would reach)
  if (feeAsk(tx)) return feeReply(tx);

  // shorter / price tweaks on the last caption
  if (/\b(shorter|short|cut it|less words|mek it short|make it short|too long)\b/.test(tx) && lastCap) {
    const k = lastCap.day || 'sun';
    const d = lastCap.day ? capDraft(k, { price: lastCap.price, short: true }) : { ...lastCap, caption: lastCap.caption.split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.') };
    return { text: `Shorter, same feel:`, drafts: [d], chips: lastCap.price ? ['Write one for Thursday'] : [`Put ${SP()} in`, 'Write one for Thursday'], plain: true };
  }
  if (/\b(put|add|show|include)\b.*\b(price|j\$|cost)\b/.test(tx) && lastCap?.day) {
    return { text: `Price is in. Here you go:`, drafts: [capDraft(lastCap.day, { price: true, short: lastCap.short })], chips: ['Make it shorter'], plain: true };
  }

  // a message to a client by name ("Text Shanique bout Sunday", "Remind Natalie fi pay")
  const who = DEMO.clients.find(c => tx.includes(` ${firstName(c.name).toLowerCase()}`));
  if (who && /\b(text|message|msg|tell|ask|remind|send|write|whatsapp|call|link)\b/.test(tx)) {
    const inv = owedInvoices().find(i => i.client === who.name);
    if (inv && /\b(pay|paid|owe|owing|money|invoice|bill|remind)\b/.test(tx)) return { text: `Here's a friendly reminder for ${who.name}. ${data.jmd(inv.total)} is still open on ${inv.id} (sample).`, drafts: [reminderFor(inv)], links: [{ label: `Open ${inv.id}`, href: `#invoice?id=${inv.id}`, icon: 'receipt' }] };
    const k = dayIn(tx), hrs = k ? hoursText(k) : '';
    const topic = k && hrs ? `We're open ${data.DAY_NAMES[k]} ${hrs}.${who.note && /sunday morning/i.test(who.note) && k === 'sun' ? ' Want your usual morning chair?' : ' Want me to save you a chair?'}`
      : `It's been a little while since your last ${who.service.toLowerCase()}. Want me to save you a chair this week?`;
    return { text: `Here's a short message for ${firstName(who.name)}. Copy it into WhatsApp.${who.note ? ` Your notes say "${who.note}" (sample).` : ''}`,
      drafts: [{ kind: 'message', label: `For ${who.name}`, caption: `Hi ${firstName(who.name)}, it's ${owner} from ${DEMO.business.name}. ${topic} Message me back and I'll book you in.` }], chips: ['Who owe mi money?'] };
  }

  // advice first: Meet Conroy's own plan price, filing tax, loans and equipment (CHANGES 2026-12-12 §R3.3, §R3.5)
  const adv = adviceIntent(tx);
  if (adv === 'plan') { const org = crm.get('sample'); const r = planPriceAnswer(SAMPLE_PROFILE(), org ? { seats: crm.seats(org) } : null); return { text: `${r.text}\n\n${t('(Sample salon: the team and its seats are sample.)')}`, links: r.links, chips: ['Write a sales message that fills my chairs'] }; }
  if (adv === 'tax') { const r = taxAnswer(SAMPLE_PROFILE()); return { text: `${r.text}\n\n${t('(Sample salon: the offices are real for Jamaica, the business is sample.)')}`, links: [...r.links, { label: t('Open CRM & Accounting'), href: '#crm?tab=accounting', icon: 'org' }], chips: ['Who owe mi money?'] }; }
  if (adv === 'capital') return { text: capitalAnswer().text, chips: ['Write a sales message that fills my chairs', OBJECTION] };
  // selling: the words that close, the price objection, new clients online, registering (CHANGES 2026-12-12 §R3.3)
  const sell = salesIntent(tx);
  if (sell === 'register') { const r = registerAnswer(SAMPLE_PROFILE()); return { text: `${r.text}\n\n${t('(Sample salon: the steps are real for Jamaica, the business is sample.)')}`, links: r.links, chips: ['Write a sales message that fills my chairs'] }; }
  if (sell === 'objection') {
    const sp = svc('silk-press'), ws = svc('wash-set');
    return { text: t("When someone says it's too expensive, don't drop the price. Agree, show what they get, then give them an easier yes. Here's a reply you can send (sample prices):"),
      drafts: [{ kind: 'message', label: t('Reply to “too expensive”'), caption: t("I hear you, and I want it to be worth it for you. The {price} silk press is the full service: {what}, about {mins} minutes, and it holds all week. If you'd like to start smaller, a wash & set is {smaller}. Which one should I book for you this Sunday?", { price: SP(), what: (sp?.note || 'wash, blow-dry and press').toLowerCase(), mins: Math.round((sp?.mins || 90) / 15) * 15, smaller: data.jmd(ws?.price || 3000) }) }],
      chips: ['Write a sales message that fills my chairs', 'Get 10 new clients online'] };
  }
  if (sell === 'online') {
    return { text: [t('Here’s a 7-day plan to get 10 new clients, using your phone and almost no money:'),
      [t('Day 1: send the message below to 30 people in your phone who would want a silk press.'),
        t('Day 2: post your price list on WhatsApp Status and Instagram with “Reply to book”.'),
        t('Day 3: ask Simone and Shanique (your top regulars, sample) to share it with one friend each.'),
        t('Day 4: post a real before-and-after, with the client’s OK.'),
        t('Days 5 to 7: follow up with everyone who replied but didn’t book.')].map(x => `- ${x}`).join('\n'),
      t('Count every new booking and tell me the number. I’ll remember.')].join('\n\n'),
      drafts: [{ kind: 'message', label: t('WhatsApp message'), caption: t('Hi! It’s {owner} from {business}. Sunday chairs are open for a sleek silk press that holds all week, {price}. Reply “Sunday” and I’ll hold a chair for you.', { owner, business: DEMO.business.name, price: SP() }) }],
      chips: [OBJECTION, 'Write a post for Sunday'] };
  }
  if (sell === 'preorder' || sell === 'sales') {
    return { text: t("Here's a message that sells, built the way people decide to buy: what they get first, the price, then one easy step. Send it to your regulars on WhatsApp. If they don't answer, send the follow-up tomorrow."),
      drafts: [{ kind: 'message', label: t('Sales message'), caption: t('Hi [NAME]! Sunday chairs are open at {business}. Walk out with sleek, shiny hair that holds all week: a silk press for {price}, about 90 minutes. Reply “Sunday” and I’ll hold your chair.', { business: DEMO.business.name, price: SP() }) },
        { kind: 'message', label: t('Follow-up'), caption: t('Hi [NAME], just checking in. Want me to hold a Sunday chair for you? The times still open are [Owner to fill in: the real open times]. Reply with the one that suits you and it’s yours.') }],
      chips: [OBJECTION, 'Get 10 new clients online'] };
  }

  // posts, captions, promos
  if (/\b(post|caption|promo|promote|flyer|advert|ad|ads|tell people|instagram|facebook|status|announce|market)\b/.test(tx)) {
    if (/\b(price list|prices)\b/.test(tx)) return { text: `Here's a price list post. Pin it to your profile too, so nobody has to ask.`, drafts: [{ kind: 'caption', label: 'Price list', caption: priceListCaption() }] };
    if (B) {
      const days = nextOpenDays(3);
      return { text: `Build mode is on, so I planned a bit more: a post for each of your next three open days. Each one is ready to copy, send to Auto Post or download.`, drafts: days.map(k => capDraft(k)), chips: ['Make them shorter', 'Who owe mi money?'] };
    }
    const k = dayIn(tx) || 'sun';
    if (!(DEMO.hours[k] || []).length) return { text: `You're closed on ${data.DAY_NAMES[k]}s (sample hours). Want a post for Tuesday instead?`, ask: 'tuesday', chips: ['Yes, do Tuesday', 'No, mi good'] };
    const intro = k === 'sun' ? `Got you, ${owner}. Here's a Sunday post you can use.` : `Here's one for ${data.DAY_NAMES[k]}. Copy it, send it to Auto Post, or download it.`;
    return { text: intro, drafts: [capDraft(k)], chips: k === 'sun' ? [`Put ${SP()} in`, 'Make it shorter'] : ['Make it shorter', 'Write a Sunday post'] };
  }

  // money owed / invoices / reminders
  if (/\b(owe|owing|invoice|invoices|bill|unpaid|pay me|payment|paid|remind|reminder|quote)\b/.test(tx)) {
    const o = owedInvoices(), sum = o.reduce((s, i) => s + i.total, 0);
    const lines = o.map(i => `- ${i.client}: ${data.jmd(i.total)} (${i.id}, ${i.status === 'overdue' ? 'overdue' : 'sent'})`).join('\n');
    if (B) return { text: `Build mode is on, so I wrote a friendly reminder for each one. ${data.jmd(sum)} is still owed (sample):\n\n${lines}`, drafts: o.map(reminderFor), links: [{ label: 'Open Quotes & Invoices', href: '#invoice', icon: 'receipt' }] };
    return { text: `${o.length} invoices are still open, ${data.jmd(sum)} in all (sample):\n\n${lines}\n\nWant me to write a friendly reminder for ${o[0].client}? Theirs is the oldest.`, ask: 'reminder', chips: ['Yes, write it', 'Not now'], links: [{ label: 'Open Quotes & Invoices', href: '#invoice', icon: 'receipt' }] };
  }

  // prices
  if (/\b(how much|price|prices|cost|charge|rate|rates|wah it cost)\b/.test(tx)) {
    const list = DEMO.services.map(s => `- ${s.name}: ${data.jmd(s.price)}`).join('\n');
    if (B) return { text: `Your price list (sample):\n\n${list}\n\nBuild mode is on, so here's a price post too. People ask before they book, so this saves you replies.`, drafts: [{ kind: 'caption', label: 'Price list', caption: priceListCaption() }] };
    return { text: `Your price list (sample):\n\n${list}\n\nWant a price list post? People ask the price before they book.`, ask: 'price-post', chips: ['Yes, make a price post', 'Make an invoice'] };
  }

  // daily target
  if (/\b(target|sales|mek today|make today|made today|how (mi|me|i|wi|we) (a |deh |doing|do)|how am i doing|how's business|how is business|money today)\b/.test(tx)) {
    const T = DEMO.target, left = Math.max(0, T.goal - T.sofar), pct = Math.round((T.sofar / T.goal) * 100), n = Math.ceil(left / (svc('silk-press')?.price || 4500));
    return { text: `You're at ${data.jmd(T.sofar)} of your ${data.jmd(T.goal)} target today (sample). That's ${pct}%. ${left ? `${n === 1 ? 'One more silk press' : `${n === 2 ? 'Two' : n} more silk presses`} would get you there.` : 'You hit it. Well done.'}`, chips: ['Write a post to fill a chair', "What's slowing me down?"] };
  }

  // bottlenecks
  if (/\b(slow|slowing|bottleneck|problem|wrong|improve|better|grow|stuck|week)\b/.test(tx)) {
    const b = DEMO.bottlenecks.items[0];
    return { text: `The biggest one this week (sample): ${b.title.toLowerCase()}. ${b.impact}.\n\nEasy fix: ${b.fix}`, links: [{ label: 'See the Monday report', href: '#home', icon: 'chart' }], chips: ['Write a Sunday post', 'Run a health check'] };
  }
  if (/\bhealth\b/.test(tx)) return { text: `Good idea. The health check looks at money, customers, marketing and time, then gives you three things to work on.`, links: [{ label: 'Run a Business health check', href: '#health', icon: 'pulse' }] };

  // hours
  if (/\b(hours|open|close|closing|what time|wha time|when)\b/.test(tx)) {
    const list = data.DAY_ORDER.map(k => `- ${data.DAY_NAMES[k]}: ${hoursText(k) || 'closed'}`).join('\n');
    return { text: `Your hours (sample):\n\n${list}`, chips: ['Write a Sunday post'] };
  }

  // clients
  if (/\b(client|clients|customer|customers|regular|regulars)\b/.test(tx)) {
    const away = DEMO.clients.filter(c => data.daysBetween(c.last, data.jaToday()) > 21);
    const top = [...DEMO.clients].sort((a, b) => b.visits - a.visits)[0];
    return { text: `You have ${DEMO.clients.length} clients in your list (sample). ${top.name} comes the most, ${top.visits} visits.${away.length ? ` ${away.map(c => c.name).join(' and ')} haven't been in for over three weeks. Want a friendly "we miss you" message for them?` : ''}`, ask: away.length ? 'miss-you' : null, chips: away.length ? ['Yes, write it', 'Not now'] : [] };
  }

  // invoice making
  if (/\b(make|new|create|send)\b.*\b(invoice|quote)\b/.test(tx)) return { text: `Quotes & Invoices makes the PDF right on your phone. Then you send it on WhatsApp.`, links: [{ label: 'Make an invoice', href: '#invoice', icon: 'receipt' }] };

  // hello, thanks
  if (HELLO.test(tx)) return { text: `${data.greeting().word}, ${owner}. I'm good, thanks. What are we selling today?`, chips: ['Write a sales message that fills my chairs', 'Write a Sunday post', 'Who owe mi money?'], plain: true };
  if (THANKS.test(tx)) return { text: `Anytime, ${owner}. I'm right here.`, chips: ['Write one for Thursday', "What's slowing me down?"], plain: true };

  return { text: `Got you. This is a demo, so I only know a few things here: posts, sales messages, prices, hours, invoices, your clients, your daily target and what's slowing the business. Try one of these.`, chips: ['Write a sales message that fills my chairs', 'Write a Sunday post', 'Who owe mi money?'], fallback: true };
}
/* ------------------------------------------------------------------ answers outlive the screen (CHANGES 10c) */
// Leaving the chat while Conroy is answering never cancels the answer: it finishes, is saved to the chat, logged and
// learned from, and its run ends "done", so #brain shows it live under "Right now". Only Stop and New chat cancel it.
// While an answer (or the background save to the Brain) is still going, the business's chat state lives here, and
// the chat screen that is mounted for it (if any) is the one that shows it. bizId → { S, view, n }
const INFLIGHT = new Map();
const NOVIEW = Object.freeze({ live: () => false, append() {}, update() {}, memChip: () => null, presence() {}, glint() {}, pulse() {},
  syncGo() {}, syncBrain() {}, spark() {}, toEnd() {}, nearBottom: () => false, announce() {} });

/* ------------------------------------------------------------------ prices the owner gave (local replies never guess one) */
const MONEY = /(?:J\$|US\$|JMD ?|USD ?|\$)\s?\d+(?:,\d{3})*(?:\.\d{1,2})?/i;
const PRICE_WORD = /\b(?:price|prices|priced|pricing|cost|costs|charge|charges|charging|sell|sells|selling|sold|each|per)\b/i;
const COST_WORD = /\b(?:costs? (?:me|us)|cost to make|to make (?:it|one|them)|it takes me|spend|spent|pay for|my cost|materials?|ingredients?)\b/i;
const EARN_WORD = /\b(?:made|make|earn|earned|sales|target|profit|owe|owes|owed|owing|paid|spent|budget|saved|save)\b/i;
const NOT_ITEM = /\b(?:i|me|my|we|us|you|your|it|that|this|what|how|help|tell|want|need|know|so|and|but|if|is|are|was|now|today|target|made|make|week|month|day|post|write|caption|owe|owes|owed|owing|paid|pay|earned|sales|profit)\b/i;
const ITEM_GLUE = /\s*\b(?:price|prices|priced|cost|costs|is|are|was|now|just|only|at|for|of|to|up|going|go|goes|sell|sells|sold|selling|charge|charges|be|will|would|me|us)$/i;
function okItem(x) {
  x = String(x || '').replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim();
  if (!x || x.length > 36 || x.split(' ').length > 4 || !/^\p{L}[\p{L}'’ -]*$/u.test(x) || NOT_ITEM.test(x)) return '';
  return /^\p{Lu}\p{Ll}/u.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x;
}
function itemBefore(pre) {
  let x = pre.trim().replace(/[,:=–-]+$/, '').trim();
  for (let i = 0; i < 5 && ITEM_GLUE.test(x); i++) x = x.replace(ITEM_GLUE, '').replace(/[,:=–-]+$/, '').trim();
  x = x.replace(/['’]s$/i, '')
    .replace(/^.*\b(?:my|our|the|a|an|one|each|di|mi)\s+/i, '')                 // what comes after the last "my", "the", "a" …
    .replace(/^(?:i|we|mi|wi)\s+(?:sell|charge|do|make|offer|have)\s+/i, '');
  return okItem(x);
}
function itemAfter(post) {
  const m = post.match(/^\s*(?:for|per|each for|fi)\s+(?:(?:a|an|the|one|each|my|our|di)\s+)?([\p{L}'’-]+(?:\s+[\p{L}'’-]+){0,3})/iu);
  if (!m) return '';
  const w = m[1].split(/\s+/), stop = w.findIndex(x => /^(?:and|but|so|because|now|today|this|that|if|to|please|or|with|at|on|in|is|are)$/i.test(x));
  return okItem((stop < 0 ? w : w.slice(0, stop)).join(' '));
}
/**
 * The price the owner gave in a message: "My lunch box price is J$1,200" → { amount: 'J$1,200', item: 'lunch box', cost: false }.
 * cost: true when it is what one costs THEM ("Each box costs me J$600 to make"). null when there is none ("I made
 * J$30,000 this week" is not a price). loose: any amount counts (the owner asked for a post and put a price in it).
 */
function priceFact(text, { loose = false } = {}) {
  for (const sent of String(text || '').replace(/[ \t]+/g, ' ').split(/(?<=[.!?;])\s+|\n+/)) {
    const m = MONEY.exec(sent); if (!m) continue;
    const amount = m[0].replace(/\s+/g, '').replace(/^JMD/i, 'J$').replace(/^USD/i, 'US$');
    const cost = COST_WORD.test(sent);
    const item = itemBefore(sent.slice(0, m.index)) || itemAfter(sent.slice(m.index + m[0].length));
    if (!item && !cost && (EARN_WORD.test(sent) || (!loose && !PRICE_WORD.test(sent)))) continue;   // takings, targets, debts: not a price
    return { amount, item, cost };
  }
  return null;
}
const priceSay = pr => (pr.item ? `${pr.item} at ${pr.amount}` : pr.amount);
const doubled = amount => {
  const v = parseFloat(String(amount).replace(/[^\d.]/g, '')), cur = String(amount).match(/^[^\d]*/)[0];
  return Number.isFinite(v) && v > 0 ? `${cur}${(v * 2).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '';
};

// Quick-reply chips that are really links, not messages
const CHIP_LINKS = { 'Make an invoice': '#invoice', 'Run a health check': '#health', 'Set up my business': '#welcome?add=1', 'Open your Storefront': '#store',
  'Add my first customer': '#crm?tab=customers', 'Set my sales tax rate': '#crm?tab=accounting', 'Invite my accountant': '#crm' };

/* ------------------------------------------------------------------ mount */
export function mount(root, ctx) {
  const reduce = ctx.reduceMotion || reduceMotion();
  const biz = ctx.biz;
  const sample = ctx.business.isSample(biz);
  const owner = firstName(biz.owner);
  const KEY_THREAD = `conroy-thread-${biz.id}`, KEY_DRAFT = `conroy-draft-${biz.id}`;
  const suggestions = sample ? null : suggestionsFor(biz);
  // an answer still being made (or saved to the Brain) when the chat was left carries on: coming back picks it up
  const flying = INFLIGHT.get(biz.id) || null;
  const S = flying ? flying.S : {
    thread: [], threadId: '',
    build: false, busy: false, listening: false, presence: 'idle', ctl: null, runId: null,
  };
  if (!flying) { const th = loadThread(); S.thread = th.msgs; S.threadId = th.id; }
  S.build = store.get(KEY_BUILD, false) === true;
  S.listening = false;                                   // listening belongs to the screen, not to the answer
  if (sample) logSeedOnce();
  const timers = new Set();
  const later = (fn, ms) => { const tm = setTimeout(() => { timers.delete(tm); fn(); }, ms); timers.add(tm); return tm; };
  let view = null;                                       // this screen's way to show an answer (set below)
  ctx.onCleanup(() => {
    timers.forEach(clearTimeout);
    // leaving never cancels the answer: it finishes and is saved without this screen
    const f = INFLIGHT.get(biz.id); if (f && f.view === view) f.view = null;
  });

  const heroSize = ctx.isDesktop() ? 168 : 140;
  const starters = sample ? ['Write a post for Sunday', 'Write a sales message that fills my chairs', 'How mi a do today?', 'Who owe mi money?', OBJECTION].map(s => ({ label: s, text: s })) : suggestions;
  const sayThese = sample ? ['Mi need a post fi Thursday', 'How mi a do today?', 'Who owe mi money?'] : suggestions.slice(0, 3).map(s => s.text);
  const hintSeen = Number(store.get(KEY_HINT, 0)) || 0;
  store.set(KEY_HINT, hintSeen + 1);

  const chipHTML = (s, extra = '') => CHIP_LINKS[s.label]
    ? `<a class="chip chip--neural${extra}" href="${CHIP_LINKS[s.label]}">${icon('arrow-up-right')}<span>${esc(s.label)}</span></a>`
    : `<button type="button" class="chip chip--neural${extra}" data-act="send" data-text="${esc(s.text)}">${icon('sparkle')}<span>${esc(s.label)}</span></button>`;
  const title = owner
    ? `<span class="mask"><span>Talk to me,</span></span><span class="mask"><span class="gold" translate="no">${esc(owner)}.</span></span>`
    : `<span class="mask"><span>Talk to</span></span><span class="mask"><span class="gold">me.</span></span>`;
  const lede = sample ? 'Ask in plain words or Patois. I keep it short, and anything I make is yours to download.'
    : biz.blank ? "Ask me anything. I keep it short, and anything I make is yours to download."
    : !hasOwnName(biz) ? 'Ask me anything about your business. I keep it short, and anything I make is yours to download.'
    : t('Ask me anything about {name}. I keep it short, and anything I make is yours to download.', { name: biz.name });

  root.innerHTML = `
  <div class="cx" data-presence="idle">
    <header class="cx-hero" aria-labelledby="cx-title">
      <div class="ambient" aria-hidden="true"></div>
      <div class="cx-hero__stage" style="--m:${heroSize}px">
        <svg class="cx-orbit" viewBox="0 0 200 200" aria-hidden="true">
          <circle class="cx-orbit__r1" cx="100" cy="100" r="97"/>
          <circle class="cx-orbit__r2" cx="100" cy="100" r="88" pathLength="100"/>
          <g class="cx-orbit__pads"><circle cx="100" cy="3" r="2.6"/><circle cx="197" cy="100" r="2"/><circle cx="31.4" cy="168.6" r="2.2"/><circle cx="168.6" cy="31.4" r="1.6"/></g>
        </svg>
        <button type="button" class="cx-brain cx-brain--hero" data-act="brain" aria-label="Conroy's Brain">
          <conroy-mark class="cx-hero__mark" size="${heroSize}" state="idle"></conroy-mark>
          <span class="cx-count" aria-hidden="true" hidden><span class="cx-count__n tnum" data-count>0</span></span>
        </button>
        <p class="cx-presence" aria-hidden="true"><span class="cx-presence__dot"></span><span data-presence-text>I'm here for you</span></p>
      </div>
      <p class="cx-hint"${hintSeen < 3 ? '' : ' hidden'}>${icon('brain', { size: 15 })}<span>Tap my brain to see what I remember.</span></p>
      <div class="cx-hero__words">
        <p class="eyebrow eyebrow--gold eyebrow--diamond cx-hero__eyebrow">Your business best friend</p>
        <h1 class="display cx-title" id="cx-title">${title}</h1>
        <p class="cx-hero__lede">${esc(lede)}</p>
        <p class="cx-remember" data-remember></p>
      </div>
      <div class="cx-side">
        <p class="eyebrow">Try asking</p>
        <div class="cx-side__starters">${starters.map(s => chipHTML(s)).join('')}</div>
        <p class="eyebrow cx-side__dl-eyebrow">This chat</p>
        <div class="cx-side__dl">
          <button type="button" class="btn btn--ghost btn--sm" data-act="dl-chat" data-fmt="txt">${icon('download')}<span>Download TXT</span></button>
          <button type="button" class="btn btn--ghost btn--sm" data-act="dl-chat" data-fmt="pdf">${icon('pdf')}<span>Download PDF</span></button>
          <button type="button" class="btn btn--ghost btn--sm" data-act="past">${icon('clock')}<span>Past conversations</span></button>
        </div>
      </div>
    </header>

    <div class="cx-main">
      <div class="cx-bar">
        <div class="cx-bar__id">
          <button type="button" class="cx-brain cx-brain--bar" data-act="brain" aria-label="Conroy's Brain">
            <conroy-mark size="40" state="idle"></conroy-mark>
            <span class="cx-count cx-count--sm" aria-hidden="true" hidden><span class="cx-count__n tnum" data-count>0</span></span>
          </button>
          <span class="cx-bar__who" aria-hidden="true"><span class="cx-bar__name" translate="no">Conroy</span><span class="cx-bar__status" data-presence-text>I'm here for you</span></span>
        </div>
        <p class="eyebrow cx-bar__label">Conversation</p>
        <span class="pill cx-usage" data-usage></span>
        <a class="btn btn--quiet btn--sm cx-bar__brain" href="#brain" aria-label="Conroy's Brain">${icon('brain')}<span class="cx-bar__brain-t">Conroy's Brain</span></a>
        <div class="cx-menu-wrap">
          <button type="button" class="btn btn--icon btn--quiet cx-menu-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="cx-menu" aria-label="Chat options">${icon('more')}</button>
          <div class="cx-menu" id="cx-menu" role="menu" aria-label="Chat options" hidden>
            <button type="button" role="menuitem" tabindex="-1" data-act="go-brain">${icon('brain')}<span>What I remember</span></button>
            <button type="button" role="menuitem" tabindex="-1" data-act="past">${icon('clock')}<span>Past conversations</span></button>
            <button type="button" role="menuitem" tabindex="-1" data-act="dl-chat" data-fmt="txt">${icon('file')}<span>Download chat <span class="cx-menu__fmt">TXT</span></span></button>
            <button type="button" role="menuitem" tabindex="-1" data-act="dl-chat" data-fmt="pdf">${icon('pdf')}<span>Download chat <span class="cx-menu__fmt">PDF</span></span></button>
            <button type="button" role="menuitem" tabindex="-1" data-act="privacy">${icon('shield')}<span>Privacy</span></button>
            <hr class="cx-menu__rule">
            <button type="button" role="menuitem" tabindex="-1" data-act="new-chat">${icon('plus')}<span>New chat</span></button>
          </div>
        </div>
      </div>

      <h2 class="sr-only" id="cx-conv">Conversation with Conroy</h2>
      <ol class="cx-thread" role="log" aria-live="off" aria-labelledby="cx-conv"></ol>

      <form class="cx-dock" novalidate>
        <div class="cx-dock__card">
        <div class="cx-privacy" role="group" aria-labelledby="cx-pv-t" hidden>
          <span class="icon-tile icon-tile--neural">${icon('shield')}</span>
          <div class="cx-privacy__text"><p class="cx-privacy__title" id="cx-pv-t">Private details</p><p class="cx-privacy__sub" data-pv-what>It has a phone number in it. Send it to Conroy anyway?</p></div>
          <div class="cx-privacy__acts"><button type="button" class="btn btn--quiet btn--sm" data-act="pv-edit">Edit first</button><button type="button" class="btn btn--solid btn--sm" data-act="pv-send">Send anyway</button></div>
        </div>
        <div class="cx-listen" hidden>
          <div class="cx-wave" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<span style="--i:${i};--h:${(0.22 + 0.78 * Math.sin(Math.PI * (i + 0.5) / 28)).toFixed(2)}"></span>`).join('')}</div>
          <p class="cx-listen__title" role="status"><span class="neural-text">Listening</span></p>
          <p class="cx-listen__note">This preview has no microphone. Type what you'd say, or tap one to say it:</p>
          <div class="chips chips--scroll cx-listen__say" role="group" aria-label="Things to say">${sayThese.map(s => `<button type="button" class="chip chip--neural" data-act="say" data-text="${esc(s)}">${icon('mic')}<span>${esc(s)}</span></button>`).join('')}</div>
        </div>
        <div class="cx-mode">
          <button type="button" class="switch" role="switch" aria-checked="${S.build}" aria-labelledby="cx-bm-l" aria-describedby="cx-bm-d" data-act="build"><span class="switch__track"></span></button>
          <p class="cx-mode__text"><span class="cx-mode__label" id="cx-bm-l">Build mode</span><span class="cx-mode__desc" id="cx-bm-d"></span></p>
        </div>
        <div class="cx-field">
          <span class="cx-saved" aria-hidden="true">${icon('check', { size: 14 })}<span data-saved-text>Draft saved</span></span>
          <label class="sr-only" for="cx-input">Message Conroy</label>
          <textarea class="cx-input" id="cx-input" rows="1" enterkeyhint="send" autocomplete="off" placeholder="Message Conroy" translate="no"></textarea>
          <button type="button" class="btn btn--gold btn--icon cx-go" data-mode="mic" aria-label="Talk to Conroy">
            ${icon('mic', { cls: 'cx-go__i' })}${icon('send', { cls: 'cx-go__i' })}${STOP_SVG}${icon('close', { cls: 'cx-go__i' })}
          </button>
        </div>
        </div>
      </form>
    </div>
  </div>`;

  const $ = s => root.querySelector(s);
  const cx = $('.cx'), thread = $('.cx-thread'), bar = $('.cx-bar');
  const input = $('#cx-input'), go = $('.cx-go'), dock = $('.cx-dock'), listen = $('.cx-listen'), privacy = $('.cx-privacy');
  const brainBtns = [...root.querySelectorAll('.cx-brain')];
  const marks = brainBtns.map(b => b.querySelector('conroy-mark'));
  const saved = $('.cx-saved'), savedText = $('[data-saved-text]');
  const menuBtn = $('.cx-menu-btn'), menu = $('#cx-menu');
  const hint = $('.cx-hint');
  const sig = { signal: ctx.signal };
  // keep shell toasts above the composer dock (it changes height: listening, privacy, keyboard)
  if ('ResizeObserver' in window) {
    const lift = () => setShell({ toastLift: dock.getBoundingClientRect().height + 8 });
    const ro = new ResizeObserver(lift); ro.observe(dock); lift();
    ctx.onCleanup(() => ro.disconnect());
  }

  // tag the four morphing icons of the main button (mic → send → stop → close)
  const iconOrder = ['mic', 'send', 'stop', 'close'];
  go.querySelectorAll('svg').forEach((s, i) => { s.classList.add('cx-go__i'); if (!s.dataset.i) s.dataset.i = iconOrder[i]; });

  /* ---------------------------------------------------------------- presence (marks + status text) */
  const PRESENCE_TEXT = { idle: "I'm here for you", reading: t('Reading…'), remembering: t('Remembering…'), thinking: t('Thinking…'), speaking: t('Writing…'), listening: t('Listening…') };
  const MARK_STATE = { reading: 'thinking', remembering: 'thinking' };
  function setPresence(p) {
    S.presence = p;
    cx.dataset.presence = MARK_STATE[p] || p;
    marks.forEach(m => { m.state = MARK_STATE[p] || p; });
    root.querySelectorAll('[data-presence-text]').forEach(el => { el.textContent = PRESENCE_TEXT[p] || PRESENCE_TEXT.idle; });
  }
  function glint() { setPresence('idle'); marks.forEach(m => m.success?.()); }   // status reads "I'm here for you" while the gold glint plays
  const speakPulse = () => marks.forEach(m => m.speak?.(.45 + Math.random() * .55));

  /* ---------------------------------------------------------------- the brain door: counter badge + names */
  const visibleMark = () => (bar.classList.contains('is-compact') && !ctx.isDesktop() ? brainBtns[1] : brainBtns[0]);
  function syncBrain({ tick = false } = {}) {
    const on = brain.isOn(), n = on ? brain.count(biz.id) : 0;
    const busy = !!(S.runId && brain.currentRun(biz.id));
    root.querySelectorAll('.cx-count').forEach(c => {
      c.hidden = !n;
      c.querySelector('[data-count]').textContent = n > 99 ? '99+' : String(n);
      if (tick && !reduce) { c.classList.remove('is-tick'); void c.offsetWidth; c.classList.add('is-tick'); }
    });
    const label = busy ? "Conroy's Brain: working on your message. See what I'm processing"
      : `Conroy's Brain: ${n === 1 ? '1 thing' : `${n} things`} I remember. Open`;
    brainBtns.forEach(b => { b.setAttribute('aria-label', label); b.classList.toggle('is-busy', busy); });
    const rem = $('[data-remember]');
    rem.innerHTML = on ? `${icon('brain', { size: 16 })}<span>I remember our past conversations.</span>`
      : `${icon('brain', { size: 16 })}<span>I'm not saving anything right now.</span>`;
  }
  syncBrain();
  document.addEventListener('mc:brain', e => { const d = e.detail || {}; if (!d.businessId || d.businessId === biz.id || d.type === 'toggle' || d.type === 'sync') syncBrain(); }, sig);

  /* ---------------------------------------------------------------- usage pill + Build mode */
  function syncBuild() {
    const sw = $('[data-act="build"]');
    sw.setAttribute('aria-checked', String(S.build));
    $('#cx-bm-d').textContent = S.build ? 'On: for bigger jobs. Uses more of your plan.' : 'Off: quick answers, lowest usage.';
    const pill = $('[data-usage]');
    pill.className = `pill cx-usage ${S.build ? 'pill--gold' : 'pill--neural'}`;
    pill.innerHTML = S.build ? `${icon('hammer')}<span class="cx-usage__t">Build mode</span>` : `${icon('bolt')}<span class="cx-usage__t">Lowest usage</span>`;
    cx.classList.toggle('is-build', S.build);
  }
  syncBuild();

  /* ---------------------------------------------------------------- Conroy's first message for a new business */
  function helloModel() {
    const big = owner ? t("I'm here for you, {name}.", { name: owner }) : "I'm here for you.";
    const ai = biz.ai || {};
    const parts = [];                                   // { html, text }
    const p = (html, text) => parts.push({ html, text });
    const own = s => `<span translate="no">${esc(s)}</span>`;
    if (biz.blank) {
      p(`<p>Tell me about the business you have, or the one you want to start, and I'll help from there.</p>`, "Tell me about the business you have, or the one you want to start, and I'll help from there.");
    } else if (biz.stage === 'exploring') {
      const ms = (ai.matches || []).filter(m => m.name);
      if (ms.length) {
        p(`<p>You don't have to know yet. From what you told me, these could fit you:</p>`, "You don't have to know yet. From what you told me, these could fit you:");
        p(`<ul class="cx-hello__list">${ms.map(m => `<li><strong translate="no">${esc(m.name)}</strong>${m.why ? `<span class="cx-hello__why" translate="no">${esc(m.why)}</span>` : ''}</li>`).join('')}</ul>`,
          ms.map(m => `- ${m.name}${m.why ? ': ' + m.why : ''}`).join('\n'));
        p(`<p>Pick one to talk through, or ask me anything.</p>`, 'Pick one to talk through, or ask me anything.');
      } else p(`<p>You don't have to know yet. Tell me what you love to do and how much time you have, and I'll find a business that fits you.</p>`, "You don't have to know yet. Tell me what you love to do and how much time you have, and I'll find a business that fits you.");
    } else {
      if (ai.summary) p(`<p><span class="cx-hello__k">What I know so far:</span> ${own(ai.summary)}</p>`, `What I know so far: ${ai.summary}`);
      else if (biz.does) p(`<p><span class="cx-hello__k">What I know so far:</span> ${own(biz.does)}</p>`, `What I know so far: ${biz.does}`);
      const five = planOf(biz);
      const steps = biz.stage === 'starting' && ai.firstSteps?.length ? ai.firstSteps : null;
      const list = steps || ai.focus || [];
      if (five) {
        // the five things Conroy committed to in Welcome (§R3.2); the ones already done are left out
        const open = five.actions.filter(a => a.status !== 'done');
        const head = open.length ? "Here's what I'll do with you:" : 'All five are done. Proud of you.';
        p(`<p class="cx-hello__k">${head}</p>${open.length ? `<ol class="cx-hello__list">${open.map(a => `<li>${esc(a.do)}</li>`).join('')}</ol>` : ''}`,
          `${head}${open.length ? '\n' + open.map((a, i) => `${i + 1}. ${a.do}`).join('\n') : ''}`);
      } else if (list.length) {
        const head = steps ? 'Your first steps:' : "Where I'll help first:";
        const tag = steps ? 'ol' : 'ul';
        p(`<p class="cx-hello__k">${head}</p><${tag} class="cx-hello__list">${list.slice(0, 4).map(x => `<li translate="no">${esc(x)}</li>`).join('')}</${tag}>`,
          `${head}\n${list.slice(0, 4).map((x, i) => (steps ? `${i + 1}. ` : '- ') + x).join('\n')}`);
      }
      p(`<p>Ask me anything, or pick one below.</p>`, 'Ask me anything, or pick one below.');
    }
    return { big, parts, text: [big, ...parts.map(x => x.text)].join('\n\n') };
  }
  function helloHTML() {
    const h = helloModel();
    return `<p class="cx-hello__big">${esc(h.big)}</p>${h.parts.map(x => x.html).join('')}`;
  }

  /* ---------------------------------------------------------------- thread rendering */
  function mediaOf(d) { return d.media ? data.findLibrary(d.media) : null; }
  function draftHTML(m, d, i) {
    const lib = mediaOf(d), isCap = d.kind !== 'message';
    const sent = (m.sent || []).includes(i);
    const eyebrow = isCap ? 'Caption draft' : 'Message draft';
    return `<article class="card card--neural cx-draft${d.partial ? ' is-writing' : ''}" data-di="${i}">
      <div class="cx-draft__head">
        <p class="eyebrow eyebrow--neural">${icon(isCap ? 'sparkle' : 'message-share', { size: 14 })}<span>${esc(eyebrow)}</span></p>
        ${lib ? '<span class="pill pill--caps pill--gold">Sample</span>' : ''}
      </div>
      <div class="cx-draft__body">
        ${lib ? `<figure class="cx-draft__media"><img src="${esc(lib.thumb?.w480 || lib.src)}" width="480" height="600" alt="${esc(lib.title)}, sample image" loading="lazy" decoding="async"></figure>` : ''}
        <p class="cx-draft__text" translate="no">${esc(d.caption)}${d.partial ? '<span class="cx-caret" aria-hidden="true"></span>' : ''}</p>
      </div>
      ${d.partial ? '' : `<p class="cx-draft__meta tnum">${d.label ? `<span translate="no">${esc(d.day && d.label === data.DAY_NAMES[d.day] ? data.dayName(d.day, { cap: true }) : d.label)}</span> · ` : ''}<span>${d.caption.length} characters</span>${lib ? ' · <span>image attached</span>' : ''}</p>
      <div class="cx-draft__acts">
        <button type="button" class="btn btn--ghost btn--sm" data-act="copy" data-mid="${m.id}" data-di="${i}">${icon('copy')}<span>Copy</span></button>
        ${isCap ? (sent ? `<a class="btn btn--ghost btn--sm is-done" href="#autopost">${icon('check')}<span>In Auto Post · Open</span></a>`
          : `<button type="button" class="btn btn--ghost btn--sm" data-act="autopost" data-mid="${m.id}" data-di="${i}">${icon('autopost')}<span>Send to Auto Post</span></button>`) : ''}
        <button type="button" class="btn btn--solid btn--sm cx-draft__dl" data-act="dl-draft" data-mid="${m.id}" data-di="${i}">${icon('download')}<span>Download</span></button>
      </div>`}
    </article>`;
  }
  function thinkHTML(m) {
    const word = { reading: 'Reading', remembering: 'Remembering', thinking: 'Thinking', speaking: 'Writing' }[m.stage] || 'Thinking';
    return `<div class="cx-think" aria-hidden="true">
      <svg class="cx-think__net" viewBox="0 0 72 24"><path d="M4 14 18 6l14 12 14-10 14 8 8-6"/>${[[4, 14], [18, 6], [32, 18], [46, 8], [60, 16], [68, 10]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.6" style="--i:${i}"/>`).join('')}</svg>
      <span class="cx-think__txt">${word}</span></div>`;
  }
  function savedChipHTML(m) {
    if (m.unsaved) return `<p class="cx-mem cx-mem--off" role="status">${icon('check', { size: 14 })}<span>Not saved. I forgot it.</span></p>`;
    const sv = m.saved || [], up = m.updated || [];
    if (!sv.length && !up.length) return '';
    const first = sv[0] || up[0];
    const head = sv.length ? (sv.length === 1 ? "Saved to Conroy's Brain" : t("Saved {n} things to Conroy's Brain", { n: sv.length })) : "Updated in Conroy's Brain";
    const sec = brain.topicInfo ? brain.topicInfo(first.topic).title : '';
    return `<div class="cx-mem">
      <a class="cx-mem__link" href="#brain"><span class="cx-mem__i" aria-hidden="true">${icon('brain', { size: 18 })}</span><span class="cx-mem__txt"><span class="cx-mem__t">${head}</span>${sec ? `<span class="cx-mem__sec"><span class="sr-only">. </span>${esc(sec)}</span>` : ''}</span></a>
      ${sv.length ? `<button type="button" class="btn btn--quiet btn--sm cx-mem__undo" data-act="unsave" data-mid="${m.id}">Undo</button>` : ''}
    </div>`;
  }
  function conroyBody(m) {
    if (m.hello) return `<div class="cx-hello">${helloHTML()}</div>`;
    if (m.status === 'thinking') return thinkHTML(m);
    const txt = m.text ? formatText(m.text) : '';
    const caret = m.status === 'streaming' && !m.partialDraft ? '<span class="cx-caret" aria-hidden="true"></span>' : '';
    let html = txt ? txt.replace(/<\/(p|li)>((?:<\/[uo]l>)?)$/, `${caret}</$1>$2`) : (caret ? `<p>${caret}</p>` : '');
    if (m.live && html) html = `<div class="cx-live" translate="no">${html}</div>`;
    if (m.stopped && !m.text) html = `<p class="cx-muted">You stopped this answer. Ask again any time.</p>`;
    const drafts = [...(m.drafts || [])];
    if (m.partialDraft != null) drafts.push({ kind: 'caption', caption: m.partialDraft, partial: true });
    if (drafts.length) html += `<div class="cx-drafts">${drafts.map((d, i) => draftHTML(m, d, i)).join('')}</div>`;
    if (m.status === 'done' && m.links?.length) html += `<div class="cx-links">${m.links.map(l => `<a class="btn btn--ghost btn--sm" href="${esc(l.href)}">${icon(l.icon || 'arrow-right')}<span>${esc(l.label)}</span></a>`).join('')}</div>`;
    if (m.truncated) html += `<p class="cx-muted">That answer was cut short. Ask for less at a time.</p>`;
    if (m.status === 'done') html += savedChipHTML(m);
    return html;
  }
  function tagFor(m) {
    if (m.seed) return '<span class="cx-tag">Sample</span>';
    if (m.demo) return `<span class="cx-tag">${esc(t('Demo reply'))}</span>`;
    if (m.live) return '<span class="cx-tag cx-tag--live">Live</span>';
    return '';
  }
  function messageHTML(m, isLast) {
    if (m.from === 'owner') {
      return `<li class="cx-msg cx-msg--owner" data-id="${m.id}">
        <p class="sr-only">You said:</p>
        <div class="cx-bubble" translate="no">${formatText(m.text)}</div>
        <p class="cx-msg__time tnum"><time datetime="${new Date(m.at).toISOString()}">${hhmmUI(m.at)}</time>${m.voice ? ` · ${icon('mic', { size: 13 })}<span>said</span>` : ''}</p>
      </li>`;
    }
    const chips = isLast && m.status === 'done' && m.chips?.length
      ? `<div class="chips cx-quick" role="group" aria-label="Quick replies">${m.chips.map(c => CHIP_LINKS[c]
        ? `<a class="chip chip--neural" href="${CHIP_LINKS[c]}">${icon('arrow-up-right')}<span>${esc(c)}</span></a>`
        : `<button type="button" class="chip chip--neural" data-act="send" data-text="${esc(m.chipText?.[c] || c)}">${esc(c)}</button>`).join('')}</div>` : '';
    return `<li class="cx-msg cx-msg--conroy${m.status === 'thinking' ? ' is-thinking' : ''}${m.hello ? ' cx-msg--hello' : ''}" data-id="${m.id}">
      <div class="cx-msg__head">
        <conroy-mark size="30" static></conroy-mark>
        <span class="cx-msg__name" translate="no">Conroy</span>
        <time class="cx-msg__when tnum" datetime="${new Date(m.at).toISOString()}">${hhmmUI(m.at)}</time>
        ${tagFor(m)}
      </div>
      <div class="cx-msg__body"${m.status !== 'done' ? ' aria-busy="true"' : ''}>${conroyBody(m)}</div>
      ${chips}
    </li>`;
  }
  function dividerHTML(iso, seed) {
    return `<li class="cx-day" role="presentation"><span>${esc(dayLabel(iso))}</span>${seed ? '<span class="cx-day__sep" aria-hidden="true">·</span><span>Sample chat</span>' : ''}</li>`;
  }
  function emptyHTML() {
    const list = (starters || []).slice(0, 3);
    return `<li class="cx-empty">
      <p class="cx-empty__title">A fresh <span class="gold">start.</span></p>
      <p class="cx-empty__sub">Ask me anything about the business. I still remember what matters from before.</p>
      <div class="chips cx-quick" role="group" aria-label="Ideas to start">${list.map(s => `<button type="button" class="chip chip--neural" data-act="send" data-text="${esc(s.text)}">${esc(s.label)}</button>`).join('')}</div>
    </li>`;
  }
  function renderThread() {
    if (!S.thread.length) { thread.innerHTML = emptyHTML(); return; }
    let html = '', lastDay = '';
    S.thread.forEach((m, i) => {
      const d = dayOf(m.at);
      if (d !== lastDay) { html += dividerHTML(d, m.seed); lastDay = d; }
      html += messageHTML(m, i === S.thread.length - 1);
      if (m.money) html += cm.moneyCardHTML(m.money);            // its money card (D5) right under the message
    });
    thread.innerHTML = html;
  }
  function appendMessage(m) {
    thread.querySelector('.cx-empty')?.remove();
    thread.querySelectorAll('.cx-quick').forEach(q => q.remove());
    const prev = S.thread[S.thread.length - 2];
    let html = '';
    if (!prev || dayOf(prev.at) !== dayOf(m.at)) html += dividerHTML(dayOf(m.at), m.seed);
    html += messageHTML(m, true);
    thread.insertAdjacentHTML('beforeend', html);
    const li = thread.lastElementChild;
    if (!reduce) li.classList.add('is-new');
    return li;
  }
  function updateMessage(m, { final = false } = {}) {
    const li = thread.querySelector(`[data-id="${m.id}"]`); if (!li) return;
    if (final) {
      const tmp = document.createElement('template'); tmp.innerHTML = messageHTML(m, S.thread[S.thread.length - 1] === m).trim();
      const nu = tmp.content.firstElementChild;
      li.replaceWith(nu);
      if (m.money) { thread.querySelector(`[data-money-card="${CSS.escape(m.money.id)}"]`)?.remove(); nu.insertAdjacentHTML('afterend', cm.moneyCardHTML(m.money)); }
      if (!reduce) { nu.querySelectorAll('.cx-draft').forEach((c, i) => { c.style.setProperty('--i', i); c.classList.add('is-pop'); }); nu.querySelector('.cx-quick')?.classList.add('is-pop'); nu.querySelector('.cx-links')?.classList.add('is-pop'); }
      return;
    }
    li.classList.toggle('is-thinking', m.status === 'thinking');
    const body = li.querySelector('.cx-msg__body'); body.innerHTML = conroyBody(m);
  }
  function updateMemChip(m) {
    const li = thread.querySelector(`[data-id="${m.id}"]`); if (!li) return null;
    li.querySelector('.cx-mem')?.remove();
    const html = savedChipHTML(m); if (!html) return null;
    li.querySelector('.cx-msg__body').insertAdjacentHTML('beforeend', html);
    const chip = li.querySelector('.cx-mem');
    if (!reduce) chip.classList.add('is-pop');
    return chip;
  }

  /* ---------------------------------------------------------------- the one-time "make it official" suggestion (§R3.3) */
  // Signs of income (advice.incomeSignals) → Conroy suggests registering once, kindly, with this country's registry. It sits
  // in the conversation where the chat opened; new messages come after it. "Later" brings it back in 14 days.
  let reg = registerNudge(biz);
  function regCardHTML() {
    const office = registryName(biz), country = countryName(reg.country);
    return `<li class="cx-reg-li" data-reg>
      <aside class="card card--neural cx-reg" aria-labelledby="cx-reg-t">
        <div class="cx-reg__head">
          <p class="eyebrow eyebrow--neural">${icon('sparkle', { size: 14 })}<span>Conroy’s suggestion</span></p>
          ${reg.sample ? '<span class="pill pill--caps pill--gold">Sample</span>' : ''}
        </div>
        <h3 class="cx-reg__t" id="cx-reg-t">You’re making money. Let’s make it <span class="gold">official.</span></h3>
        <p class="cx-reg__p">${keepAsWritten(t('Registering with {office} protects you and opens the door to a business bank account and bigger customers. I’ll show you the steps for {country}.', { office, country }), [office])}</p>
        ${reg.why.length ? `<p class="cx-reg__why"><span class="cx-reg__k">Why I think so:</span> ${reg.why.map(w => `<span class="cx-reg__w">${esc(w)}</span>`).join('<span aria-hidden="true" class="cx-reg__dot"> · </span>')}</p>` : ''}
        <div class="cx-reg__acts">
          <button type="button" class="btn btn--solid btn--sm" data-act="reg-how">${icon('arrow-right', { cls: 'arrow' })}<span>Show me how</span></button>
          <button type="button" class="btn btn--ghost btn--sm" data-act="reg-done">${icon('check')}<span>Already registered</span></button>
          <button type="button" class="btn btn--quiet btn--sm" data-act="reg-later">Later</button>
        </div>
      </aside>
    </li>`;
  }
  function placeRegCard() {
    if (!reg.show || thread.querySelector('[data-reg]')) return;
    thread.insertAdjacentHTML('beforeend', regCardHTML());
    setRegisterNudge(biz, 'shown');
  }
  function answerReg(state) {
    setRegisterNudge(biz, state);
    reg = { ...reg, show: false, state };
    const li = thread.querySelector('[data-reg]');
    if (li) li.remove();
    input.focus({ preventScroll: true });
    if (state === 'done') toast(t('Good. I won’t bring it up again.'), { tone: 'success', icon: 'check' });
    else if (state === 'later') toast(t('No problem. I’ll ask again in two weeks.'), { icon: 'clock' });
  }

  /* ---------------------------------------------------------------- scrolling */
  const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 180;
  const toEnd = (smooth = true) => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' });

  /* ---------------------------------------------------------------- persistence (per business) */
  function loadThread() {
    const st = store.get(KEY_THREAD, null);
    if (st && st.v === 2 && Array.isArray(st.msgs)) {
      const ok = st.msgs.filter(m => m && (m.from === 'owner' || m.from === 'conroy') && (typeof m.text === 'string' || m.hello) && Number.isFinite(m.at))
        .map(m => ({ ...m, text: m.text || '', status: 'done', drafts: Array.isArray(m.drafts) ? m.drafts.filter(d => d && typeof d.caption === 'string') : [],
          money: m.money ? cm.restoreCard(m.money, `c${m.id}`) : undefined }));
      if (ok.length || st.fresh) return { id: st.thread || brain.newThreadId(), msgs: ok };
    }
    if (sample) return { id: SEED_THREAD, msgs: seedThread() };
    return { id: brain.newThreadId(), msgs: [helloMsg()] };
  }
  /** Conroy's first message for a new business (its words are built at render time, in the language in use). */
  function helloMsg() { return { id: 'hello-' + uid(), from: 'conroy', hello: true, text: '', at: Date.now(), status: 'done', drafts: [], links: [],
    chips: (suggestions || []).map(s => s.label), chipText: Object.fromEntries((suggestions || []).map(s => [s.label, s.text])) }; }
  function seedThread() {
    const base = Date.parse(`${data.daysAgo(1)}T10:02:00-05:00`), offs = [0, 40, 190, 225];
    const sp = SP();
    return (DEMO.chat || []).map((m, i, arr) => ({
      id: 'seed-' + i, from: m.from === 'conroy' ? 'conroy' : 'owner', text: m.text, at: base + (offs[i] ?? i * 60) * 1000, seed: true, status: 'done',
      drafts: m.draft ? [{ kind: 'caption', label: 'Sunday', day: 'sun', price: false, caption: m.draft.caption, media: m.draft.media }] : [],
      chips: i === arr.length - 1 ? [`Yes, put ${sp} in`, 'Make it shorter', 'Write one for Thursday'] : [],
      ask: i === arr.length - 1 ? 'price-in-post' : null,
    }));
  }
  /** The sample chat goes into Conroy's memory of every conversation once (so "Past conversations" lists it). */
  function logSeedOnce() {
    if (store.get(KEY_SEEDLOG, false) || !brain.isOn()) return;
    store.set(KEY_SEEDLOG, true);
    const have = brain.messages('sample', SEED_THREAD).length;
    if (have) return;
    seedThread().forEach(m => brain.logMessage('sample', { role: m.from === 'owner' ? 'owner' : 'conroy', text: m.text, thread: SEED_THREAD, at: new Date(m.at).toISOString() }));
  }
  function saveThread(fresh = false) {
    const msgs = S.thread.filter(m => m.status === 'done').slice(-60).map(({ id, from, text, at, seed, demo, live, drafts, chips, chipText, links, ask, sent, voice, stopped, hello, saved: sv, updated, unsaved, memo, money }) =>
      ({ id, from, text, at, seed, demo, live, drafts, chips, chipText, links, ask, sent, voice, stopped, hello, saved: sv, updated, unsaved, memo,
        money: money ? cm.persistCard(money) : undefined }));   // never a figure, a last four, a buyer's email or phone (D5)
    store.set(KEY_THREAD, { v: 2, thread: S.threadId, msgs, fresh: fresh || !msgs.length });
  }

  /* ---------------------------------------------------------------- composer: autosize, draft autosave, main button */
  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 168) + 'px'; }
  let draftT = 0;
  function onType() {
    autosize(); syncGo();
    clearTimeout(draftT);
    draftT = setTimeout(() => {
      const v = input.value;
      // a card number or a security code is never kept on this phone, not even as a draft (fix batch 1, U1)
      if (v.trim() && cardDetails(v)) { store.remove(KEY_DRAFT); showSaved(t('Not kept: it has card details')); return; }
      if (v.trim()) { store.set(KEY_DRAFT, v); showSaved('Draft saved'); } else { store.remove(KEY_DRAFT); saved.classList.remove('is-on'); }
    }, 380);
  }
  /** A card number (13 to 19 digits) or a card's security code ("CVC 123"): never stored, never sent as typed. */
  function cardDetails(tx) {
    return /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{1,4}\b/.test(tx) || cm.hasCardNumber(tx) || /\b(?:cvc2?|cvv2?|csc|cid|security\s+code)\b\s*(?:is|:)?\s*\d{3,4}\b/i.test(tx);
  }
  ctx.onCleanup(() => clearTimeout(draftT));
  let savedAnnounced = false;
  function showSaved(txt) {
    savedText.textContent = txt; saved.classList.remove('is-on'); void saved.offsetWidth; saved.classList.add('is-on');
    if (!savedAnnounced) { savedAnnounced = true; announce(`${txt}. Your message is kept even if you leave.`); }
  }
  function syncGo() {
    const mode = S.busy ? 'stop' : input.value.trim() ? 'send' : S.listening ? 'close' : 'mic';
    go.dataset.mode = mode;
    go.setAttribute('aria-label', { mic: 'Talk to Conroy', send: 'Send', stop: 'Stop the answer', close: 'Stop listening' }[mode]);
  }
  const restored = store.get(KEY_DRAFT, '');
  const asked = ctx.params.get('ask');
  // asked at once only after a tap inside the app (advice.armAsk): the same link from outside just fills in the box
  const armedAsk = asked ? takeArmedAsk() : '';
  const askTrusted = !!asked && !!armedAsk && armedAsk === asked.trim();
  if (asked) input.value = askTrusted ? asked : asked.slice(0, 2000);
  else if (typeof restored === 'string' && restored.trim() && cardDetails(restored)) store.remove(KEY_DRAFT);   // kept before U1: gone
  else if (typeof restored === 'string' && restored.trim()) { input.value = restored; requestAnimationFrame(() => showSaved('Draft kept')); }
  requestAnimationFrame(autosize);
  syncGo();

  /* ---------------------------------------------------------------- privacy prompt (8.23): phone numbers, emails, card numbers */
  function sensitive(tx) {
    if (cardDetails(tx)) return 'what looks like a card number';
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(tx)) return 'an email address';
    if (/(\+?1[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}\b/.test(tx)) return 'a phone number';
    return null;
  }
  let pendingPrivate = null;
  function askPrivacy(text, what) {
    pendingPrivate = text;
    // a card number is never sent (CHANGES-2026-12-16 D5): "Send without it" takes it out first
    const card = what === 'what looks like a card number';
    if (card) { clearTimeout(draftT); store.remove(KEY_DRAFT); }              // and never kept as a draft (U1)
    $('[data-pv-what]').textContent = card ? t('This message has what looks like a card number in it. I never need your card number. Whop keeps it safe.')
      : `This message has ${what} in it. Send it to Conroy anyway?`;
    const go = privacy.querySelector('[data-act="pv-send"]');
    go.querySelector('span') ? (go.querySelector('span').textContent = card ? t('Send without it') : t('Send anyway')) : (go.textContent = card ? t('Send without it') : t('Send anyway'));
    go.dataset.strip = card ? '1' : '';
    privacy.hidden = false; dock.classList.add('has-privacy');
    requestAnimationFrame(() => go.focus());
  }
  function closePrivacy() { privacy.hidden = true; dock.classList.remove('has-privacy'); pendingPrivate = null; }

  /* ---------------------------------------------------------------- this screen shows the answer (CHANGES 10c) */
  view = { live: () => root.isConnected, append: appendMessage, update: updateMessage, memChip: updateMemChip, presence: setPresence,
    glint, pulse: speakPulse, syncGo, syncBrain, spark: sparkInto, toEnd, nearBottom, announce };
  /** Where an answer shows itself: the chat screen mounted for this business right now, or nowhere (it still finishes). */
  const V = () => { const f = INFLIGHT.get(biz.id); return (f ? f.view : root.isConnected ? view : null) || NOVIEW; };
  /** Keep this business's chat state alive until the answer and its save to the Brain are done. → release() */
  function hold() {
    let f = INFLIGHT.get(biz.id);
    if (!f) { f = { S, view: root.isConnected ? view : null, n: 0 }; INFLIGHT.set(biz.id, f); }
    f.n++;
    let done = false;
    return () => { if (done) return; done = true; if (--f.n <= 0 && INFLIGHT.get(biz.id) === f) INFLIGHT.delete(biz.id); };
  }
  if (flying) {
    flying.view = view;
    // back in the middle of an answer: the mark and the status pick up where it is
    const cur = S.busy && [...S.thread].reverse().find(m => m.from === 'conroy' && m.status !== 'done');
    if (cur) setPresence(cur.status === 'streaming' ? 'speaking' : cur.stage || 'thinking');
  }

  /* ---------------------------------------------------------------- send + reply */
  async function send(text, { voice = false, confirmed = false } = {}) {
    text = String(text || '').trim();
    if (!text || S.busy) return;
    if (!confirmed) { const w = sensitive(text); if (w) { askPrivacy(text, w); return; } }
    closePrivacy();
    if (S.listening) stopListening({ quiet: true });
    input.value = ''; autosize(); store.remove(KEY_DRAFT); saved.classList.remove('is-on'); clearTimeout(draftT);
    const me = { id: uid(), from: 'owner', text, at: Date.now(), voice, status: 'done' };
    S.thread.push(me); appendMessage(me); haptic(8);
    if (brain.isOn()) brain.logMessage(biz.id, { role: 'owner', text, thread: S.threadId });
    // "I made my first sale!" (CHANGES-2026-12-12 §R3.3 "register when the money comes"): the chat is saved first so the
    // income signal is seen right away (by the AI's instructions and the register card), not after a reload
    const money = !sample && !biz.blank && saysMadeMoney(text);
    if (money) saveThread();
    await reply(text);
    if (money && root.isConnected) { reg = registerNudge(biz); placeRegCard(); }
  }

  /** What Conroy is told before it answers (ai.js adds the language and the business profile). */
  function instructions(g) {
    const who = owner || 'the owner';
    const L = [
      `You are Conroy, the AI business best friend inside the Meet Conroy app (meetconroy.si), made in Jamaica for small-business owners and founders. You are chatting with ${who}${biz.blank ? '' : `, who runs ${biz.name}`}.`,
      sample ? 'IMPORTANT: this is the built-in SAMPLE business. Every number below is sample data. Never present it as real outside this chat.'
        : "This is the person's own business. You only know their profile, what they tell you and what you remember. Never invent prices, numbers, reviews, results or facts about it; if something is unknown, say so plainly, ask, or write [Owner to fill in: …].",
      'VOICE: a warm, sharp best friend who knows business and knows how to sell. Short sentences. Plain words a 12-year-old can follow. Light Jamaican warmth only in a greeting, never forced. Never judgy, never pushy with the owner, no fake urgency, no hype. No emoji. Plain text only: no headings, no tables, no bold. If a list helps, use at most 5 short lines that start with "- ".',
      'LANGUAGE: they may write in Jamaican Patois or any language. Understand it fully. Never correct their words and never translate them back to them. Answer in the language set below.',
      S.build ? 'MODE: Build mode is ON. They want a bigger job done: you may use up to 200 words, lay out steps, and give up to 3 caption drafts.'
        : 'MODE: Lowest usage mode. Keep answers under 70 words. One caption draft at most.',
      `FACTS: Only use the business data and memories given here. Never make up stats, reviews or results. Never quote Meet Conroy plan prices or usage numbers, except this one: ${ENTERPRISE_FACT}. The Meet Conroy seller fee is ${data.WHOP.feePct}% of each sale and the smallest product price on a storefront is US$${data.WHOP.minPriceUSD}. Whop's own processing fee (${data.WHOP.processingFee} per payment) comes off as well: Whop sets it and can change it, so say "before Whop's processing fee" for what a seller receives. Money looks like ${moneyIn(4500, bizCurrency())} (${bizCurrency()}), or US$9 on the storefront. Conroy prepares money actions as cards the person confirms. He never says a card number.`,
      // how Conroy advises (CHANGES 2026-12-12 §R3.3): digital first, a real salesperson, honest, register when the money
      // comes, country-aware; then this business's country and what Conroy knows about its income
      rulesFor(biz),
      // Conroy's five-action plan from Welcome (and where it stands on Home), so "Help me with this: …" picks up the thread
      planPrompt(biz),
      'CAPTIONS: when they ask for a social media post, caption or promo, write each ready-to-post caption between a line [[CAPTION]] and a line [[/CAPTION]]. Under 280 characters, no emoji, at most 2 hashtags. If a price is unknown write [YOUR PRICE]. Put a one-line intro before the caption.',
      // the Studio style (CHANGES 0.8): every caption Conroy writes follows the house style's words block, silently
      `STUDIO STYLE for every caption, post or message you draft: ${String(BLOCKS.copy || '').replace(/^##[^\n]*\n+/, '').replace(/\s*\n\s*/g, ' ').trim()}`,
      'APP: Things they can open in the app: Quotes & Invoices (makes a PDF on the phone to send on WhatsApp), Auto Post (schedules posts), Create (promos, videos, 3D), Business health check, Business Card, QR codes, Smart Notes, Storefront (sell on Whop), Money (payments by Whop: payment links, receipts, balance, payouts and the Whop card), Library, and Conroy\'s Brain (what you remember). Everything they make can be downloaded, and downloading never uses their plan.',
      todayLine(),
    ];
    if (sample) {
      const svcs = DEMO.services.map(s => `${s.name} ${data.jmd(s.price)} (${s.mins} min${s.note ? ', ' + s.note : ''})`).join('; ');
      const hrs = data.DAY_ORDER.map(k => `${data.DAY_NAMES[k]} ${hoursText(k) || 'closed'}`).join('; ');
      const owed = owedInvoices().map(i => `${i.id} ${i.client} ${data.jmd(i.total)} ${i.status}, issued ${i.age} days ago`).join('; ');
      const T = DEMO.target;
      const bn = DEMO.bottlenecks.items.map(b => `${b.rank}) ${b.title}: ${b.impact}. Fix: ${b.fix}`).join(' ');
      const clients = DEMO.clients.map(c => `${c.name} (${c.visits} visits, last ${data.daysBetween(c.last, data.jaToday())} days ago, ${c.service})`).join('; ');
      L.push(`BUSINESS DATA (sample): Services and prices: ${svcs}. Opening hours: ${hrs}. Today's target ${data.jmd(T.goal)}, made so far ${data.jmd(T.sofar)}, ${T.bookings} bookings. Open invoices: ${owed}. This week's bottlenecks: ${bn} Clients: ${clients}.`);
    } else {
      L.push('STARTER: this business is new in the app, so it has no invoices, sales, clients or posts here yet. Help with what they ask, and point to the right part of the app when it helps.');
    }
    if (g.text) L.push(g.text, 'When you use something you remember or something from an earlier conversation, say so naturally ("You told me…", "On 21 Nov you said…"). Never recite the list.');
    L.push('Reply to their latest message now.');
    return L.filter(Boolean).join('\n\n');
  }
  /**
   * The conversation for the AI. The newest owner message is ALWAYS sent whole (CHANGES-2026-12-12 §R3.2: everything
   * they write reaches Conroy); only past a hard limit far above any real message is its middle cut, with a visible
   * "[…]". The older turns share a budget, newest first, and stop at the first one that no longer fits.
   */
  /** This business's currency (its own, else its country's). */
  function bizCurrency() { return sample ? 'JMD' : biz.currency || countryInfo(countryOf(biz)).currency || 'JMD'; }
  /** Today's date where the person is: the sample salon in Jamaica; any other business on this device's time zone. */
  function todayLine() {
    if (sample) return `TODAY: ${data.eyebrowDate().toLowerCase()} in Jamaica (America/Jamaica time).`;
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    let day = '';
    try { day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...(tz ? { timeZone: tz } : {}) }).format(new Date()); } catch (e) { day = new Date().toDateString(); }
    return `TODAY: ${day}${tz ? ` (${tz} time, from this device)` : ''}. The owner is in ${countryNameEn(countryOf(biz))}.`;
  }
  function buildTurns() {
    const msgs = S.thread.filter(m => m.status === 'done' && !m.hello && (m.text || m.drafts?.length)).slice(-16);
    const mapped = msgs.map(m => {
      let c = m.text || '';
      if (m.from === 'conroy' && m.drafts?.length) c += m.drafts.map(d => `\n\n[[CAPTION]]\n${d.caption}\n[[/CAPTION]]`).join('');
      return { role: m.from === 'owner' ? 'user' : 'assistant', content: c.trim() || '…' };
    });
    while (mapped.length && mapped[mapped.length - 1].role !== 'user') mapped.pop();
    if (!mapped.length) return mapped;
    const last = mapped.pop();
    if (last.content.length > TURN_HARD_MAX) {
      const head = Math.floor(TURN_HARD_MAX * 0.6), tail = TURN_HARD_MAX - head;
      last.content = `${last.content.slice(0, head)}\n\n[…]\n\n${last.content.slice(-tail)}`;
    }
    let budget = TURNS_BUDGET;
    const older = [];
    for (let i = mapped.length - 1; i >= 0; i--) {
      budget -= mapped[i].content.length;
      if (budget < 0) break;
      older.unshift(mapped[i]);
    }
    while (older.length && older[0].role !== 'user') older.shift();
    return [...older, last];
  }

  /** A line from memory for local replies: the past message that matters, or one thing Conroy remembers. */
  function memoryLines(g) {
    const out = { before: '', after: '', memo: [] };
    const p = g.past.find(x => x.role === 'owner');
    if (p) out.before = `On ${shortDay(p.at)} you told me: “${clip(p.text, 170)}”`;
    const used = new Set(S.thread.slice(-10).flatMap(m => m.memo || []));
    const r = g.relevant.find(x => !used.has(x.id) && !(p && p.text.includes(x.text)));
    if (r) { out.after = `From what I remember: ${clip(r.text, 170)}`; out.memo = [r.id]; }
    return out;
  }

  /** Conroy never writes a card number (D5): anything that looks like one is taken out of what he says. */
  function clean(p) {
    return { ...p, body: cm.scrubCardNumbers(p.body), drafts: p.drafts.map(cm.scrubCardNumbers), partial: p.partial == null ? p.partial : cm.scrubCardNumbers(p.partial) };
  }
  /**
   * A money request → Conroy's short line ("… It runs through Whop.") + a card under it. → true when it handled the turn.
   * Local words first (conroy-money.js moneyIntent); the Smart model only when they find nothing and the message names a
   * money word, and it is sent the person's own words only (no balance, sales, card or client data).
   */
  async function moneyReply(text, msg, ctl) {
    if (!cm.hasMoneyWords(text) && !/\b(?:how\s+much\s+(?:money\s+)?(?:do\s+)?(?:i|mi)\s+(?:have|got|av)|withdraw|cash\s*out|money\s+back|wha(?:t|'s)?\s+mi\s+(?:have|av))\b/i.test(text)) return false;
    const M = await cm.ready();
    if (!M) { cm.notReady(); return false; }
    let intent = null;
    try { intent = cm.moneyIntent(text); } catch (e) { console.error(e); intent = null; }
    const aiOn = await aiAvailable().catch(() => false);
    if (!intent && aiOn && cm.hasMoneyWords(text) && !ctl.signal.aborted) {
      msg.stage = 'thinking'; V().presence('thinking'); V().update(msg);
      intent = await cm.smartMoneyIntent(text, { signal: ctl.signal });
    }
    if (!intent || ctl.signal.aborted) return false;
    const card = cm.newCard(intent, { id: `c${msg.id}`, bizId: biz.id });
    Object.assign(msg, { text: cm.leadFor(intent.action), money: card, demo: !aiOn, live: false, drafts: [], chips: [], links: [], status: 'done' });
    delete msg.stage; delete msg.partialDraft;
    S.busy = false; S.ctl = null;
    const v = V(), pin = v.nearBottom();
    v.update(msg, { final: true }); v.syncGo(); v.presence('idle');
    if (pin) requestAnimationFrame(() => V().toEnd());
    v.announce([msg.demo ? t('Conroy, demo reply: {text}', { text: msg.text }) : t('Conroy: {text}', { text: msg.text }), t('A card with Confirm and Cancel follows.')].join(' '));
    saveThread();
    if (brain.isOn()) brain.logMessage(biz.id, { role: 'conroy', text: msg.text, thread: S.threadId });   // the line only, never the card
    return true;
  }

  async function reply(text) {
    const release = hold();
    const threadId = S.threadId;                         // the answer belongs to the chat it was asked in
    S.busy = true; V().syncGo();
    const msg = { id: uid(), from: 'conroy', text: '', at: Date.now(), status: 'thinking', stage: 'reading', drafts: [], chips: [], links: [] };
    S.thread.push(msg); V().append(msg);
    requestAnimationFrame(() => V().toEnd());
    const ctl = new AbortController(); S.ctl = ctl;
    // money first (CHANGES-2026-12-16 D5): a payment link, a receipt, the balance, the Whop card, a refund, a payout or a
    // promo code becomes a card the person checks and confirms. Local words first; the Smart model only reads their words.
    if (await moneyReply(text, msg, ctl)) { release(); return; }
    const run = brain.startRun({ businessId: biz.id, kind: 'chat', label: t('Answering "{q}"', { q: clip(text, 40) }) });
    S.runId = run; V().syncBrain();
    const stage = p => { msg.stage = p; V().presence(p); if (msg.status === 'thinking') V().update(msg); };
    let failed = false, noLearn = false;
    try {
      // 1. read
      stage('reading');
      brain.step(run, { stage: 'read', detail: `“${clip(text, 140)}”` });
      V().announce('Conroy is thinking');
      // 2–3. recall + what I remember
      stage('remembering');
      const on = brain.isOn();
      const g = brain.gather(biz.id, { query: text, thread: threadId });
      brain.step(run, { stage: 'recall', detail: !on ? 'Memory is off, so I did not look back' : g.past.length === 1 ? t('Found 1 past message') : g.past.length ? t('Found {n} past messages', { n: g.past.length }) : 'Nothing earlier on this',
        items: g.past.map(p => ({ title: `${shortDay(p.at)} · ${p.role === 'owner' ? t('You') : 'Conroy'}`, text: p.text, at: p.at })) });
      brain.step(run, { stage: 'brain', detail: !on ? 'Memory is off' : g.relevant.length === 1 ? t('Using 1 thing I remember') : g.relevant.length ? t('Using {n} things I remember', { n: g.relevant.length }) : 'Nothing I remember is about this yet',
        items: g.relevant.map(r => ({ title: `${brain.topicInfo(r.topic).title} · ${r.title}`, text: r.text, href: '#brain' })) });
      // 4. think: the AI call (with the language, the business and the memories)
      stage('thinking');
      brain.step(run, { stage: 'think' });
      let started = false, streamed = '';
      const begin = () => { if (started) return; started = true; msg.status = 'streaming'; V().presence('speaking'); brain.step(run, { stage: 'write' }); };
      const answer = await ask({
        system: instructions(g), input: buildTurns(), business: biz, signal: ctl.signal, tier: S.build ? 'default' : 'quick',
        onText: whole => {
          if (ctl.signal.aborted) return;
          streamed = whole; begin();
          const v = V(), pin = v.nearBottom();
          const p = clean(parseLive(whole));
          msg.text = p.body; msg.drafts = p.drafts.map(c => ({ kind: 'caption', caption: c })); msg.partialDraft = p.partial; msg.live = true;
          v.update(msg); v.pulse(); if (pin) v.toEnd(false);
        },
      });
      if (typeof answer === 'string' && answer.trim()) {
        begin();
        const p = clean(parseLive(answer));
        Object.assign(msg, { text: p.body, drafts: p.drafts.map(c => ({ kind: 'caption', caption: c })), partialDraft: null, live: true });
      } else if (ctl.signal.aborted || lastError()?.code === 'cancelled') {
        const p = clean(parseLive(streamed));
        Object.assign(msg, { text: p.body, drafts: p.drafts.map(c => ({ kind: 'caption', caption: c })), partialDraft: null, stopped: true, live: !!p.body });
      } else {
        // 5. no AI here (or it failed): the local reply, at once (a fee question first loads js/money.js, for feeSplit)
        if (feeAsk(` ${String(text).toLowerCase().replace(/[’`]/g, "'")} `)) await cm.ready().catch(() => null);
        const r = sample ? sampleReply(text, S) : starterReply(text, S, g);
        if (r.noLearn) noLearn = true;
        const mem = r.plain ? { before: '', after: '', memo: [] } : memoryLines(g);
        const full = [mem.before, r.text, mem.after].filter(Boolean).join('\n\n');
        msg.demo = true; msg.live = false; msg.text = ''; msg.drafts = []; msg.partialDraft = null;
        begin(); V().update(msg);
        await revealText(full, tx => { const v = V(), pin = v.nearBottom(); msg.text = tx; v.update(msg); v.pulse(); if (pin) v.toEnd(false); }, ctl.signal);
        if (!ctl.signal.aborted) Object.assign(msg, { text: full, drafts: r.drafts || [], chips: r.chips || [], links: r.links || [], ask: r.ask || null, memo: mem.memo, chipText: r.chipText });
        else msg.stopped = true;
      }
    } catch (e) {
      console.error(e); failed = true;
      if (!msg.text) msg.text = "Sorry, something went wrong on my side. Ask me again?";
    }
    msg.status = 'done'; msg.partialDraft = null; delete msg.stage;
    S.busy = false; S.ctl = null;
    try {
      // the screen showing this chat (if any) gets the finished answer; with none, it is simply saved for later
      const v = V(), pin = v.nearBottom();
      v.update(msg, { final: true });
      v.syncGo();
      if (msg.drafts?.length) v.glint(); else v.presence('idle');
      if (pin) requestAnimationFrame(() => V().toEnd());
      const nd = msg.drafts?.length || 0;
      v.announce([msg.demo ? t('Conroy, demo reply: {text}', { text: msg.text }) : t('Conroy: {text}', { text: msg.text }),
        nd === 1 ? t('Plus a draft with Copy, Send to Auto Post and Download.') : nd ? t('Plus {n} drafts with Copy, Send to Auto Post and Download.', { n: nd }) : ''].filter(Boolean).join(' '));
    } catch (e) { console.error(e); }
    saveThread();
    const said = [msg.text, ...(msg.drafts || []).map(d => d.caption)].filter(Boolean).join('\n\n');
    if (brain.isOn() && said) brain.logMessage(biz.id, { role: 'conroy', text: said, thread: threadId });
    // 6. learn, in the background (never holds the reply back)
    learn(run, text, msg, { stopped: !!msg.stopped, failed, skip: noLearn }).finally(release);
  }

  async function learn(run, userText, msg, { stopped, failed, skip = false }) {
    let status = failed ? 'error' : stopped ? 'cancelled' : 'done';
    try {
      if (skip) { if (!stopped && !failed && brain.isOn()) brain.step(run, { stage: 'learn', detail: 'Nothing new to save' }); }   // a question, not a fact
      else if (!stopped && !failed && brain.isOn()) {
        // "Remembering…" only shows when saving really takes a moment (the AI reader), never as theatre
        const slow = setTimeout(() => { if (S.runId === run && !S.busy && !S.listening) V().presence('remembering'); }, 160);
        const got = await brain.learnFrom({ businessId: biz.id, userText, conroyText: msg.text, source: { kind: 'chat', label: 'From our chat' } }).finally(() => clearTimeout(slow));
        const fresh = got.filter(r => !r.merged), merged = got.filter(r => r.merged);
        brain.step(run, { stage: 'learn', detail: got.length ? t('Saved {n} to my Brain', { n: got.length }) : 'Nothing new to save', items: got.map(r => ({ title: `${brain.topicInfo(r.topic).title} · ${r.title}`, text: r.text, href: '#brain' })) });
        if (got.length) {
          // kept on the message even when the chat is closed, so the "Saved to Conroy's Brain" chip is there on return
          msg.saved = fresh.map(r => ({ id: r.id, topic: r.topic, title: r.title }));
          msg.updated = merged.map(r => ({ id: r.id, topic: r.topic, title: r.title }));
          saveThread();
          const v = V();
          const chip = v.memChip(msg);
          v.syncBrain({ tick: true });
          v.spark(chip);
          v.announce(fresh.length ? t("Saved to Conroy's Brain: {list}", { list: fresh.map(r => r.title).join(', ') }) : "Updated in Conroy's Brain");
        }
      }
    } catch (e) { console.error(e); status = 'error'; }
    brain.endRun(run, { status });
    if (S.runId === run) { S.runId = null; if (!S.busy && !S.listening && S.presence === 'remembering') V().presence('idle'); }
    V().syncBrain();
  }

  /** The local reply streams in fast (at most ~360 ms), only for the feel of it: it starts at once. */
  function revealText(full, onUpdate, signal) {
    if (reduce) { onUpdate(full); return Promise.resolve(); }
    const parts = full.match(/\S+\s*/g) || [full];
    const dur = Math.min(360, 90 + parts.length * 6);
    const t0 = performance.now();
    return new Promise(res => {
      const tick = now => {
        if (signal.aborted || !V().live()) return res();          // no chat on screen: the whole answer at once
        const k = Math.min(1, (now - t0) / dur);
        onUpdate(parts.slice(0, Math.max(1, Math.round(parts.length * k))).join(''));
        if (k < 1) requestAnimationFrame(tick); else res();
      };
      requestAnimationFrame(tick);
    });
  }

  /** A gold spark travels from the "Saved" chip into the brain; the brain pulses once and the counter ticks up. */
  function sparkInto(from) {
    const btn = visibleMark();
    marks.forEach(m => m.success?.());
    if (reduce || !from || !btn) return;
    const a = from.getBoundingClientRect(), b = btn.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const x0 = a.left + 26, y0 = a.top + a.height / 2;
    const dx = b.left + b.width * .55 - x0, dy = b.top + b.height * .47 - y0;
    const dot = document.createElement('span'); dot.className = 'cx-spark'; dot.setAttribute('aria-hidden', 'true');
    dot.style.left = `${x0}px`; dot.style.top = `${y0}px`;
    root.appendChild(dot);
    const anim = dot.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * .2}px), calc(-50% + ${dy * .2 - 40}px)) scale(1)`, opacity: 1, offset: .25 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.5)`, opacity: .9 },
    ], { duration: 720, easing: 'cubic-bezier(.45,0,.25,1)' });
    anim.finished.catch(() => {}).then(() => {
      dot.remove();
      btn.classList.remove('is-pulse'); void btn.offsetWidth; btn.classList.add('is-pulse');
    });
  }

  /* ---------------------------------------------------------------- local replies for a new business (no AI here) */
  /**
   * The price the owner has given, newest first: in this message, earlier in this chat, in what Conroy remembers
   * (Products, services and prices), then in earlier conversations. Never a guess: null when nobody said one.
   */
  function knownPrice(raw, g, thread, { loose = false } = {}) {
    const now = priceFact(raw, { loose });
    if (now) return { ...now, from: 'now' };
    const firm = p => (p && !p.cost ? p : null);
    for (const m of thread.filter(x => x.from === 'owner' && !x.seed).slice(-12).reverse()) { const p = firm(priceFact(m.text)); if (p) return { ...p, from: 'chat' }; }
    const mems = brain.isOn() ? [...(g?.relevant || []), ...brain.list(biz.id, { topic: 'offers' })] : [];
    for (const r of mems) if (r.topic === 'offers') { const p = firm(priceFact(r.text)); if (p) return { ...p, from: 'brain' }; }
    for (const x of g?.past || []) if (x.role === 'owner') { const p = firm(priceFact(x.text)); if (p) return { ...p, from: 'past' }; }
    return null;
  }

  function starterReply(raw, S2, g = null) {
    const tx = ` ${String(raw).toLowerCase().replace(/[’`]/g, "'")} `;
    const ai = biz.ai || {};
    const focus = ai.focus || [], steps = ai.firstSteps || [], matches = (ai.matches || []).filter(m => m.name);
    const sug = suggestions || [];
    const chipsOf = list => ({ chips: list.map(s => s.label), chipText: Object.fromEntries(list.map(s => [s.label, s.text])) });
    const lastC = [...S2.thread].reverse().find(m => m.from === 'conroy' && m.status === 'done');
    const service = /beauty|hair|salon|nail|barber|lash|spa|tutor|teach|lesson|coach|clean|repair|fitness|class|wash|detail|photo|event/i.test(`${biz.industry} ${biz.does}`);
    const verb = service ? 'book' : 'order';
    const theme = (k, q = tx) => k ? `This ${data.DAY_NAMES[k]}` : /lunch special|lunch/.test(q) ? 'Lunch special' : /harvest/.test(q) ? "This week's harvest"
      : /first (sale|post)|launch|opening|now open/.test(q) ? 'Now open' : /weekend/.test(q) ? 'This weekend' : /this week/.test(q) ? 'This week' : '';
    // a price the owner gave goes into the post; without one, the post keeps a [YOUR PRICE] tag to fill in
    // what they sell (CHANGES-2026-12-12 §R3.3: the words that sell it), never their first sentence pasted in; the
    // business's name only when the owner gave it (never an auto name such as "Food and drink business")
    const product = productOf(biz), what = product ? capFirst(product) : '[WHAT YOU SELL]';
    const named = hasOwnName(biz) && !biz.blank;
    const caption = (k, q, pr = null) => {
      const th = theme(k, q), when = th ? `${th}: ` : '';
      const price = pr && !pr.cost ? `${pr.item ? capFirst(pr.item) : 'Price'}: ${pr.amount}. ` : '', tag = price ? '' : ' [YOUR PRICE]';
      if (!product && !biz.does) return `${when}Something new is coming${named ? ` from ${biz.name}` : ''}. ${price}Message us on WhatsApp to hear first.${tag}`;
      return `${when}${what}${named ? `, from ${biz.name}` : ''}. Made with care, ready for you. ${price}Message us on WhatsApp to ${verb}.${tag}`;
    };
    const priceOf = (opts = {}) => { const p = knownPrice(raw, g, S2.thread, opts); return p && !p.cost ? p : null; };
    const planFor = (title, first) => [t("Here's a simple plan for {title}, digital first and with very little money:", { title }),
      [first ? t('This week: {step}.', { step: lowerFirst(first).replace(/[.!]+$/, '') }) : t('This week: try it once with three people you know.'),
        t('Write down what one sale costs you, so you can set a price with profit.'),
        t('Tell 20 people on WhatsApp and take pre-orders or a deposit before you spend on stock or equipment.'),
        t('Ask for the sale: “Reply YES and I’ll put you down for one.”')].map(x => `- ${x}`).join('\n'),
      t('Come back and tell me how it went. I’ll remember.')].join('\n\n');

    if (YES.test(tx) && lastC?.ask) {
      const a = lastC.ask;
      if (a === 'post') {
        const pr = priceOf();
        return { text: pr ? `Here's one you can use, with your price in (${priceSay(pr)}). Copy it or send it to Auto Post.` : `Here's one you can use. Fill in your price, then copy it or send it to Auto Post.`,
          drafts: [{ kind: 'caption', label: 'Post', caption: caption(null, ' ', pr) }], chips: ['Make it shorter'] };
      }
      if (a.startsWith('plan:')) { const m = matches.find(x => x.name === a.slice(5)); return { text: planFor(m ? m.name : 'it', m?.firstStep) }; }
      if (a === 'sales') return starterReply('write a sales message', { ...S2, thread: [] }, g);
      if (a === 'preorder') return starterReply('take pre-orders', { ...S2, thread: [] }, g);
      if (a === 'register') { const r = registerAnswer(biz); return { text: r.text, links: r.links, chips: ['Write a sales message that closes'] }; }
    }
    if (NO.test(tx) && lastC?.ask) return { text: `No problem. I'm right here when you need me.`, ...chipsOf(sug.slice(0, 3)), plain: true };

    // a business match by name (exploring)
    const m = matches.find(x => tx.includes(x.name.toLowerCase()));
    if (m && !/\bplan\b/.test(tx)) return { text: `${m.name}${m.why ? `: ${m.why.replace(/[.!]+$/, '')}.` : '.'}\n\nA small first step: ${m.firstStep ? m.firstStep.replace(/[.!]+$/, '') + '.' : 'try it once with three people you know.'}\n\nWant me to make a simple plan for it?`, ask: 'plan:' + m.name, chips: ['Yes, make a plan', 'Which one fits me best?'] };
    if (m || (/\bplan\b/.test(tx) && matches.length)) { const x = m || matches[0]; return { text: planFor(x.name, x.firstStep) }; }
    if (matches.length && /\b(fit|best|which|choose|pick|weekend|start)\b/.test(tx)) {
      const lines = matches.map(x => `- ${x.name}${x.firstStep ? `: ${lowerFirst(x.firstStep).replace(/[.!]+$/, '')}` : ''}`).join('\n');
      return { text: `Pick the one you'd still enjoy on a slow week, and that you can test this weekend for very little money. A first step for each:\n\n${lines}\n\nTell me which one feels right and I'll help you start.`, chips: matches.slice(0, 3).map(x => t('Tell me more about {name}', { name: x.name })) };
    }

    // help with one action of Conroy's plan (Home › "Ask Conroy about this"): answer the action itself
    const act = String(raw).match(/^\s*help me (?:with|do) this:\s*([\s\S]+)$/i);
    if (act && !S2._planHelp) {
      const step = act[1].trim();
      const inner = starterReply(step, { ...S2, _planHelp: true }, g);
      if (!inner.fallback) return inner;
      return { text: [t('Let’s do “{step}” today. Here’s how I’d go about it:', { step }),
        [t('Decide who it’s for and what they get. One clear offer, with the price.'),
          t('Do it on your phone first: WhatsApp, your Status and your Storefront link cost nothing extra.'),
          verb === 'book' ? t('Ask for the sale at the end: “Reply YES and I’ll book you in.”') : t('Ask for the sale at the end: “Reply YES and I’ll put one aside for you.”'),
          t('Follow up tomorrow with everyone who answered.')].map((x, i) => `${i + 1}. ${x}`).join('\n'),
        t('Want me to write the message for it?')].join('\n\n'), ask: 'sales', chips: ['Yes, write it', OBJECTION] };
    }

    // they made money (CHANGES-2026-12-12 §R3.3 "register when the money comes"): well done, then, once, register
    if (!biz.blank && saysMadeMoney(raw)) {
      const n = registerNudge(biz), country = countryName(countryOf(biz));
      const well = t('Well done! That’s real money coming in, and it counts. I’ll remember it.');
      if (n.state === 'done') return { text: `${well}\n\n${t('Let’s turn it into more sales. Want a message for the people who bought, asking them to tell a friend?')}`, ask: 'sales', chips: ['Yes, write it', 'Get my first 10 customers online'] };
      return { text: `${well}\n\n${t('That’s the moment to make it official. Want the steps for {country}?', { country })}`, ask: 'register', chips: ['Yes, show me the steps', 'Write a sales message that closes'] };
    }

    // a website: only ever "a modern website", never how it is made (docs/CHANGES-2026-12-17.md item 6)
    if (websiteAsk(tx)) return websiteReply();
    // Meet Conroy's fee and Whop's processing fee (before the plan price, the prices and the hours)
    if (feeAsk(tx)) return feeReply(tx);

    // advice first: Meet Conroy's own plan price, filing tax, loans and equipment (CHANGES 2026-12-12 §R3.3, §R3.5)
    const adv = adviceIntent(tx);
    if (adv === 'plan') {
      const org = crm.get(biz.id);
      const r = planPriceAnswer(biz, org ? { seats: crm.seats(org) } : null);
      return { text: r.text, links: r.links, chips: biz.kind === 'crm' ? ['Add my first customer', 'Invite my accountant'] : ['Write a sales message that closes'] };
    }
    if (adv === 'tax') {
      const r = taxAnswer(biz), org = crm.get(biz.id);
      return { text: r.text, links: [...r.links, ...(org ? [{ label: t('Open CRM & Accounting'), href: '#crm?tab=accounting', icon: 'org' }] : [])], chips: biz.kind === 'crm' ? ['Set my sales tax rate'] : ['Write a sales message that closes'] };
    }
    if (adv === 'capital') return { text: capitalAnswer().text, ask: 'preorder', chips: ['Yes, write it', OBJECTION] };

    // selling: the words that close, the price objection, the first customers online, pre-orders, registering (§R3.3)
    const sell = salesIntent(tx);
    if (sell === 'register') { const r = registerAnswer(biz); return { text: r.text, links: r.links, chips: ['Write a sales message that closes'] }; }
    if (sell && biz.stage === 'exploring' && !biz.does) return { text: `Let's pick the business first, then I'll write the words that sell it. Start with the one you could test this weekend for very little money.`, chips: matches.slice(0, 3).map(x => t('Tell me more about {name}', { name: x.name })) };
    if (sell) {
      const pr = priceOf({ loose: true });
      const price = pr ? pr.amount : '[YOUR PRICE]', yes = verb === 'book' ? t('I’ll book you in') : t('I’ll put one aside for you');
      const benefit = t(benefitFor(`${biz.industry} ${biz.does}`));
      const priceNote = pr ? ` ${t('I used your price ({price}).', { price: priceSay(pr) })}` : ` ${t('Fill in [YOUR PRICE] first: I never guess a price.')}`;
      const productNote = product ? '' : ` ${t('Put what you sell in place of [WHAT YOU SELL].')}`;
      const v = { what, thing: product || '[WHAT YOU SELL]', business: biz.name, benefit, price, yes, owner: owner || '[YOUR NAME]' };
      if (sell === 'objection') return { text: `${t('When someone says it’s too expensive, don’t drop the price. Agree, show what they get, then give them an easier yes.')}${priceNote}${productNote} ${t('Here’s a reply you can send:')}`,
        drafts: [{ kind: 'message', label: t('Reply to “too expensive”'), caption: t('I hear you, and I want it to be worth it for you. For {price} you get {thing}: {benefit}. If you’d like to start smaller, I can do [a smaller option and its price]. Which one works for you?', { ...v, benefit: lowerFirst(benefit) }) }],
        chips: ['Write a sales message that closes', 'Help me set my prices'] };
      if (sell === 'preorder') return { text: `${t('Take orders before you spend: you only buy stock for what’s already sold, and a deposit keeps people committed. Post this, then send it on WhatsApp to everyone who has bought from you or asked about it.')}${priceNote}${productNote}`,
        drafts: [{ kind: 'caption', label: t('Pre-orders'), caption: named ? t('Pre-orders are open: {thing} from {business}. {benefit}. {price}. Order by [DAY] and yours is ready [DAY]. A deposit of [AMOUNT] holds your order. Message us on WhatsApp to order.', v)
          : t('Pre-orders are open: {thing}. {benefit}. {price}. Order by [DAY] and yours is ready [DAY]. A deposit of [AMOUNT] holds your order. Message us on WhatsApp to order.', v) }],
        links: [{ label: t('Open your Storefront'), href: '#store', icon: 'store' }], chips: ['Write a sales message that closes', OBJECTION] };
      if (sell === 'bulk') return { text: t('Bulk buyers are usually shops, restaurants, hotels, schools and offices near you. Make a list of 10, then send each one this. Offer a sample first, never a made-up discount.'),
        drafts: [{ kind: 'message', label: t('To a bulk buyer'), caption: named ? t('Good day! I’m {owner} from {business}. We do {thing}. {benefit}. I can supply you every week at {price} [per unit]. Can I drop off a sample this week so you can try it?', v)
          : t('Good day! I’m {owner}. We do {thing}. {benefit}. I can supply you every week at {price} [per unit]. Can I drop off a sample this week so you can try it?', v) }],
        chips: ['Take pre-orders for my harvest', OBJECTION] };
      if (sell === 'online') return { text: [t('Here’s a 7-day plan to get your first 10 customers online, with your phone and almost no money:'),
        [t('Day 1: send the message below to 30 people in your phone who could buy.'),
          verb === 'book' ? t('Day 2: post it on WhatsApp Status and Instagram with “Reply to book”.') : t('Day 2: post it on WhatsApp Status and Instagram with “Reply to order”.'),
          t('Day 3: ask 3 people who like you to share it with one friend each.'),
          t('Day 4: put your offer in your Storefront and share the link.'),
          t('Days 5 to 7: follow up with everyone who replied but didn’t buy.')].map(x => `- ${x}`).join('\n'),
        `${t('Count every sale and tell me the number. I’ll remember.')}${priceNote}${productNote}`].join('\n\n'),
        drafts: [{ kind: 'message', label: t('WhatsApp message'), caption: named ? t('Hi! I’ve started {business}: {thing}. {benefit}. You’re one of the first people I’m telling. {price}. Reply “YES” and {yes}.', v)
          : t('Hi! I’ve started something new: {thing}. {benefit}. You’re one of the first people I’m telling. {price}. Reply “YES” and {yes}.', v) }],
        links: [{ label: t('Open your Storefront'), href: '#store', icon: 'store' }], chips: [OBJECTION, 'Write a sales message that closes'] };
      return { text: `${t('Here’s a message that sells, built the way people decide to buy: what they get first, the price, then one easy step. Send it on WhatsApp. If they don’t answer, send the follow-up tomorrow.')}${priceNote}${productNote}`,
        drafts: [{ kind: 'message', label: t('Sales message'), caption: named ? t('Hi [NAME]! {what} from {business}. {benefit}. {price}. Reply “YES” and {yes}.', v) : t('Hi [NAME]! {what}. {benefit}. {price}. Reply “YES” and {yes}.', v) },
          { kind: 'message', label: t('Follow-up'), caption: t('Hi [NAME], just checking in about {thing}. Do you want me to keep one for you? Reply “YES” and it’s yours.', v) }],
        chips: [OBJECTION, 'Get my first 10 customers online'] };
    }

    // help with one of the focus points
    const f = focus.find(x => tx.includes(x.toLowerCase().slice(0, 18)));
    if (f) return { text: `Let's work on “${f}”. Three small steps:\n\n1. Write down where you are today, in one number.\n2. Pick one thing to try this week, and only one.\n3. Tell me how it went, and I'll help with the next step.`, chips: ['Write a post for this week'] };

    // posts
    if (/\b(post|caption|promo|promote|flyer|advert|ad|ads|tell people|instagram|facebook|status|announce|market|special|sale)\b/.test(tx)) {
      if (biz.stage === 'exploring' && !biz.does) return { text: `You don't have a business to post about yet. Pick one of your matches and I'll write its first post.`, chips: matches.slice(0, 3).map(x => t('Tell me more about {name}', { name: x.name })) };
      const k = dayIn(tx), pr = priceOf({ loose: true });
      if (pr) return { text: `Here's a post you can use, with your price in (${priceSay(pr)}). Copy it, or send it to Auto Post.`, drafts: [{ kind: 'caption', label: theme(k) || 'Post', caption: caption(k, tx, pr) }], chips: ['Make it shorter'] };
      return { text: `Here's a post you can use. I don't know your prices yet, so fill in [YOUR PRICE] before you post it.`, drafts: [{ kind: 'caption', label: theme(k) || 'Post', caption: caption(k) }], chips: ['Make it shorter', 'Help me set my prices'] };
    }
    if (/\b(shorter|short|cut it|too long)\b/.test(tx)) {
      const lastCap = [...S2.thread].reverse().flatMap(x => (x.drafts || []).filter(d => d.kind === 'caption').slice(-1)).find(Boolean);
      const pr = priceOf();
      if (lastCap) return { text: 'Shorter, same feel:', drafts: [{ ...lastCap, caption: pr ? `${biz.name}. ${pr.item ? capFirst(pr.item) : 'Price'}: ${pr.amount}. Message us on WhatsApp to ${verb}.` : `${biz.name}. Message us on WhatsApp to ${verb}. [YOUR PRICE]` }], plain: true };
    }
    // prices
    if (/\b(price|prices|pricing|how much|charge|cost|costs|rate|rates|menu)\b/.test(tx)) {
      const pr = knownPrice(raw, g, S2.thread);
      if (pr?.cost && pr.from === 'now') {
        const dbl = doubled(pr.amount), cur = x => String(x).match(/^[^\d]*/)[0], val = x => parseFloat(String(x).replace(/[^\d.]/g, '')) || 0;
        const sold = knownPrice('', g, S2.thread);                              // a selling price they gave before
        const same = sold && !sold.cost && cur(sold.amount) === cur(pr.amount) && (!sold.item || !pr.item || sold.item === pr.item);
        const vs = !same ? (dbl ? ` A simple start is to charge at least double that, so at least ${dbl}.` : '')
          : val(sold.amount) >= 2 * val(pr.amount) ? ` You told me you charge ${sold.amount}, which is at least double what it costs you. That leaves room for profit.`
          : ` You told me you charge ${sold.amount}. That's less than double what it costs you${dbl ? `, so think about moving toward ${dbl}` : ''}.`;
        return { text: `Got it: one costs you ${pr.amount}${pr.item ? ` (${pr.item})` : ''}.${vs} Then adjust for your time and what your customers will pay.\n\nHow long does one take you? Tell me and I'll check there's profit in it.`, chips: ['Write a post for this week'] };
      }
      if (pr && !pr.cost) {
        const said = pr.from === 'now' ? `Got it: ${priceSay(pr)}.${brain.isOn() ? " I'll keep that in mind." : ''}` : `Going by the price you gave me: ${priceSay(pr)}.`;
        return { text: `${said}\n\nTo check there's profit in it, tell me what one costs you to make or do (materials, packaging, travel) and how long it takes. If it costs you more than half of ${pr.amount}, we should look at the price again.\n\nWant a post with that price in it?`, ask: 'post', chips: ['Yes, write the post', 'Not now'] };
      }
      return { text: `I don't know your prices yet, so I won't guess. Tell me two things:\n\n- what one costs you to make or do (materials, packaging, travel)\n- how long it takes you\n\nThen I'll work out a price with room for profit. A simple start: charge at least double what it costs you, then adjust.`, chips: ['Write a post for this week'] };
    }
    // customers / growth
    if (/\b(customer|customers|client|clients|regular|regulars|students|sell more|more sales|grow|get more|jobs|repeat|coming back)\b/.test(tx)) {
      return { text: `Four things that bring customers without spending much:\n\n- Today, send a short offer to 30 people in your phone on WhatsApp: what it is, the price, how to buy.\n- Post three times a week, always with a price and "Reply to ${verb}".\n- Ask your happiest customers to share a post or bring a friend.\n- Follow up within a day with everyone who asks, and ask for the sale.\n\nWant me to write the WhatsApp message?`, ask: 'sales', chips: ['Yes, write it', 'Not now'] };
    }
    // first steps
    if (/\b(first|start|begin|steps|what do i do|where do i)\b/.test(tx)) {
      const list = steps.length ? steps : focus;
      if (list.length) return { text: `${t('Here’s where we start:')}\n\n${list.slice(0, 4).map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n${t('Do the first one this week, then tell me how it went.')}`, chips: ['Write my first post', 'Help me price what I sell'] };
      return { text: [t('Start small, and digital first:'), [t('Write down exactly what you sell, who buys it and what one costs you.'), t('Tell 30 people on WhatsApp and take pre-orders before you buy stock.'),
        verb === 'book' ? t('Post it once with the price and “Reply to book”, and see who asks.') : t('Post it once with the price and “Reply to order”, and see who asks.')].map((x, i) => `${i + 1}. ${x}`).join('\n'),
        t('Tell me about the first one and I’ll help you sell it.')].join('\n\n'), chips: ['Get my first 10 customers online', 'Write a sales message that closes'] };
    }
    // money owed, invoices, quotes
    if (/\b(owe|owing|invoice|invoices|bill|unpaid|paid|payment|get paid|quote)\b/.test(tx)) {
      return { text: `You haven't made an invoice in the app yet. Quotes & Invoices makes a clean PDF on your phone, ready to send on WhatsApp. Once you send some, I'll help you follow up on who still owes you.`, links: [{ label: 'Make an invoice', href: '#invoice', icon: 'receipt' }] };
    }
    if (/\b(online|website|sell online|storefront|whop|shop online)\b/.test(tx)) {
      return { text: `Your Storefront lets you sell online with a payment link, on Whop, before you ever rent a shop. Add one product, set the price (at least US$9), and share the link on WhatsApp, in your bio and in every post.`, links: [{ label: 'Open your Storefront', href: '#store', icon: 'store' }], chips: ['Get my first 10 customers online'] };
    }
    if (/\b(card|business card)\b/.test(tx)) return { text: `Your Business Card is one clean picture with a QR code on the front. Make it once, share it everywhere.`, links: [{ label: 'Make a business card', href: '#card', icon: 'card' }] };
    if (/\b(qr)\b/.test(tx)) return { text: `A QR code can open your WhatsApp, a payment link or your page. Make it as unique as you like.`, links: [{ label: 'Make a QR code', href: '#qr', icon: 'qr' }] };
    if (/\b(hours|open|close|closing)\b/.test(tx)) return { text: `I don't know your hours yet. Tell me, and I'll remember them for your posts.` };
    if (HELLO.test(tx)) return { text: `${data.greeting().word}${owner ? `, ${owner}` : ''}. I'm here for you. What are we working on for ${biz.blank ? 'the business' : hasOwnName(biz) ? biz.name : 'your business'} today?`, ...chipsOf(sug.slice(0, 3)), plain: true };
    if (THANKS.test(tx)) return { text: `Anytime${owner ? `, ${owner}` : ''}. I'm right here.`, ...chipsOf(sug.slice(0, 2)), plain: true };
    return { text: `Got you. I'm answering from this device right now, so I keep it simple. Here's where I can help${biz.blank || !hasOwnName(biz) ? '' : ` with ${biz.name}`} first:`, ...chipsOf(sug), fallback: true };
  }

  /* ---------------------------------------------------------------- listening (simulated: no real mic in the preview) */
  function startListening() {
    if (S.busy || S.listening) return;
    S.listening = true; closePrivacy();
    listen.hidden = false; dock.classList.add('is-listening');
    input.placeholder = "Or type what you'd say…";
    setPresence('listening'); syncGo();
    announce("Listening. This preview has no microphone, so type what you'd say, or pick a phrase to say it.");
    if (ctx.isDesktop()) input.focus({ preventScroll: true });
    else listen.querySelector('[data-act="say"]')?.focus({ preventScroll: true });
  }
  function stopListening({ quiet = false } = {}) {
    if (!S.listening) return;
    S.listening = false;
    listen.hidden = true; dock.classList.remove('is-listening', 'is-hearing');
    input.placeholder = 'Message Conroy';
    if (!S.busy) setPresence('idle');
    syncGo();
    if (!quiet) announce('Stopped listening.');
  }
  /** A phrase tapped while listening is "said" and sent at once (no typing theatre in front of it). */
  function say(phrase) {
    if (S.busy) return;
    speakPulse();
    send(phrase, { voice: true, confirmed: true });
  }

  /* ---------------------------------------------------------------- menu (role="menu") */
  const items = () => [...menu.querySelectorAll('[role="menuitem"]')];
  function openMenu(focusLast = false) {
    menu.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); bar.classList.add('menu-open');
    const it = items(); (focusLast ? it[it.length - 1] : it[0]).focus();
    document.addEventListener('pointerdown', outside, true);
  }
  function closeMenu(refocus = true) {
    if (menu.hidden) return;
    menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); bar.classList.remove('menu-open');
    document.removeEventListener('pointerdown', outside, true);
    if (refocus) menuBtn.focus();
  }
  function outside(e) { if (!e.target.closest('.cx-menu-wrap')) closeMenu(false); }
  ctx.onCleanup(() => document.removeEventListener('pointerdown', outside, true));
  menuBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()), sig);
  menuBtn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(e.key === 'ArrowUp'); } }, sig);
  menu.addEventListener('keydown', e => {
    const it = items(), i = it.indexOf(document.activeElement);
    const to = { ArrowDown: (i + 1) % it.length, ArrowUp: (i - 1 + it.length) % it.length, Home: 0, End: it.length - 1 }[e.key];
    if (to != null) { e.preventDefault(); it[to].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'Tab') closeMenu(false);
  }, sig);

  /* ---------------------------------------------------------------- the brain door: tap → Brain (idle) or "What I'm processing" (busy) */
  function openBrain(btn) {
    if (S.runId && brain.currentRun(biz.id)) { openProcessing(S.runId); return; }
    goBrain(btn);
  }
  function goBrain(btn) {
    store.set(KEY_HINT, 99); if (hint) hint.hidden = true;
    const mark = btn?.querySelector('conroy-mark');
    if (reduce || !mark || typeof document.startViewTransition !== 'function') { ctx.navigate('#brain'); return; }
    btn.classList.add('is-opening');
    mark.style.viewTransitionName = VT_NAME;
    try {
      const vt = document.startViewTransition(() => new Promise(res => {
        mark.style.viewTransitionName = '';            // the leaving copy must not keep the shared name
        let done = false;
        const fin = () => { if (!done) { done = true; res(); } };
        document.addEventListener('mc:view', fin, { once: true });
        setTimeout(fin, 900);
        ctx.navigate('#brain');
      }));
      vt.finished?.catch(() => {});
      vt.ready?.catch(() => {});
    } catch (e) { mark.style.viewTransitionName = ''; ctx.navigate('#brain'); }
  }

  /** "What I'm processing": the real steps of the run, live (CHANGES 10c). */
  function openProcessing(runId) {
    const body = document.createElement('div');
    body.className = 'cx-proc';
    const open = new Set();
    const live = document.createElement('p'); live.className = 'sr-only'; live.setAttribute('aria-live', 'polite');
    const view = document.createElement('div');
    body.append(view, live);
    let lastCount = 0;
    const getRun = () => brain.runs(biz.id, { max: 10 }).find(r => r.id === runId) || null;
    function paint() {
      const run = getRun(); if (!run) { view.innerHTML = `<p class="cx-proc__empty">${t('Nothing running right now.')}</p>`; return; }
      view.innerHTML = processingHTML(run, open);
      const steps = run.steps || [];
      if (steps.length !== lastCount || run.status !== 'running') {
        const s = steps[steps.length - 1];
        live.textContent = run.status === 'running' ? `${t(s ? s.label : 'Starting')}${s?.detail ? '. ' + t(s.detail) : ''}` : run.status === 'done' ? t('Done.') : run.status === 'cancelled' ? t('Stopped.') : t('Something went wrong.');
        lastCount = steps.length;
      }
    }
    paint();
    view.addEventListener('click', e => {
      const b = e.target.closest('[data-step]'); if (!b) return;
      const k = b.dataset.step; open.has(k) ? open.delete(k) : open.add(k);
      paint();
      view.querySelector(`[data-step="${k}"]`)?.focus();
    });
    const s = openSheet({ title: "What I'm processing", eyebrow: "Conroy's Brain", body, size: 'md', className: 'cx-proc-sheet',
      foot: `<a class="btn btn--ghost btn--block" href="#brain" data-sheet-close>${icon('brain')}<span>Open Conroy's Brain</span>${icon('chevron-right')}</a>
             <button type="button" class="btn btn--solid btn--block" data-sheet-close>Close</button>` });
    const onAct = e => { if (e.detail?.runId === runId || e.detail?.type === 'sync') paint(); };
    document.addEventListener('mc:brain-activity', onAct);
    // they were watching the answer being made: bring them to it when the sheet closes
    s.closed.then(() => { document.removeEventListener('mc:brain-activity', onAct); if (!ctx.signal.aborted && location.hash.startsWith('#conroy')) requestAnimationFrame(() => toEnd()); });
    ctx.onCleanup(() => document.removeEventListener('mc:brain-activity', onAct));
  }

  /* ---------------------------------------------------------------- Past conversations (CHANGES 10b) */
  function openPast() {
    const body = document.createElement('div');
    body.className = 'cx-past';
    let q = '', openThread = null;
    const convs = () => brain.conversations(biz.id).map(c => ({ ...c, title: c.title || 'Conversation' }));
    function listHTML() {
      const all = convs();
      const nq = q.trim().toLowerCase();
      const shown = nq ? all.filter(c => (c.title + ' ' + brain.messages(biz.id, c.thread).map(m => m.text).join(' ')).toLowerCase().includes(nq)) : all;
      if (!brain.isOn() && !all.length) return `<p class="cx-past__none">Memory is off, so I'm not keeping conversations right now. Turn it on in Conroy's Brain.</p>`;
      if (!all.length) return `<p class="cx-past__none">No conversations yet. Everything we talk about is kept here, so I never forget it.</p>`;
      if (!shown.length) return `<p class="cx-past__none" role="status">No conversation mentions “<span translate="no">${esc(q.trim())}</span>”.</p>`;
      return `<p class="cx-past__count" role="status">${plural(shown.length, 'conversation', 'conversations')}</p>
        <ul class="list cx-past__list" role="list">${shown.map(c => `<li><button type="button" class="list-row cx-past__row" data-thread="${esc(c.thread)}">
          <span class="icon-tile">${icon('chat')}</span>
          <span class="list-row__body"><span class="list-row__title cx-past__rt" translate="no">${esc(clip(c.title, 70))}</span>
            <span class="list-row__sub cx-past__rs tnum">${c.thread === S.threadId ? '<span class="cx-past__now">This chat</span>' : ''}<span>${esc(dayLabel(dayOf(Date.parse(c.lastAt))))} · ${plural(c.count, 'message', 'messages')}${/^t-sample/.test(c.thread) ? ' · Sample' : ''}</span></span></span>
          <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span>
        </button></li>`).join('')}</ul>`;
    }
    function threadHTML(c) {
      const msgs = brain.messages(biz.id, c.thread);
      return `<button type="button" class="btn btn--quiet btn--sm cx-past__back" data-back>${icon('chevron-left')}<span>All conversations</span></button>
        <p class="cx-past__title" translate="no">${esc(clip(c.title, 90))}</p>
        <p class="cx-past__meta tnum"><span>${esc(data.fmtDate(dayOf(Date.parse(c.startedAt)), { weekday: 'long', day: 'numeric', month: 'long' }))}</span> · <span>${plural(msgs.length, 'message', 'messages')}</span>${/^t-sample/.test(c.thread) ? ' · <span>Sample</span>' : ''}</p>
        <ol class="cx-past__msgs" aria-label="Messages">${msgs.map(m => `<li class="cx-past__m cx-past__m--${m.role === 'owner' ? 'owner' : 'conroy'}">
          <p class="cx-past__who"><span>${m.role === 'owner' ? 'You' : 'Conroy'}</span> · <time class="tnum" datetime="${esc(m.at)}">${esc(hhmmUI(Date.parse(m.at)))}</time></p>
          <p class="cx-past__text" translate="no">${esc(m.text)}</p></li>`).join('')}</ol>
        <div class="cx-past__dl">${dlButton({ label: 'Download TXT', variant: 'ghost', attrs: 'data-pdl="txt"' })}${dlButton({ label: 'Download PDF', variant: 'solid', attrs: 'data-pdl="pdf"' })}</div>`;
    }
    function paint(focus) {
      if (openThread) {
        body.innerHTML = threadHTML(openThread);
        const c = openThread;
        bindDownload(body.querySelector('[data-pdl="txt"]'), async () => ({ filename: `conversation-${dayOf(Date.parse(c.startedAt))}-${slug(c.title).slice(0, 40) || 'conroy'}.txt`, mime: MIME.txt, data: pastTXT(c) }), { name: 'Conversation' });
        bindDownload(body.querySelector('[data-pdl="pdf"]'), async () => ({ filename: `conversation-${dayOf(Date.parse(c.startedAt))}-${slug(c.title).slice(0, 40) || 'conroy'}.pdf`, mime: MIME.pdf, data: await pastPDF(c) }), { name: 'Conversation' });
        if (focus) body.querySelector('[data-back]').focus();
      } else {
        body.innerHTML = `<div class="field cx-past__search"><label class="label sr-only" for="cx-past-q">Search past conversations</label>
          <div class="input-wrap">${icon('search')}<input class="input input--pill" id="cx-past-q" type="search" placeholder="Search past conversations" autocomplete="off" value="${esc(q)}" translate="no"></div></div>
          <div class="cx-past__results">${listHTML()}</div>`;
        const inp = body.querySelector('#cx-past-q');
        inp.addEventListener('input', () => { q = inp.value; body.querySelector('.cx-past__results').innerHTML = listHTML(); });
        if (focus === 'search') inp.focus();
        else if (focus) body.querySelector(`[data-thread="${CSS.escape(focus)}"]`)?.focus();
      }
    }
    body.addEventListener('click', e => {
      const row = e.target.closest('[data-thread]');
      if (row) { openThread = convs().find(c => c.thread === row.dataset.thread) || null; paint(true); return; }
      if (e.target.closest('[data-back]')) { const id = openThread?.thread; openThread = null; paint(id); }
    });
    paint();
    openSheet({ title: 'Past conversations', eyebrow: "Conroy's Brain", body, size: 'lg', className: 'cx-past-sheet', initialFocus: '#cx-past-q',
      foot: `<p class="cx-past__note">${icon('shield', { size: 16 })}<span>Kept on this device. How long chats are kept: [Owner to fill in]</span></p>` });
  }
  function pastLines(c) {
    const you = owner || 'You';
    return brain.messages(biz.id, c.thread).map(m => ({ who: m.role === 'owner' ? you : 'Conroy', when: `${shortDay(m.at)}, ${hhmm(Date.parse(m.at))}`, text: m.text }));
  }
  function pastTXT(c) {
    const L = ['MEET CONROY · A CONVERSATION WITH CONROY', `${biz.name}${sample ? ' (demo business, sample data)' : ''}`, c.title, '', '─'.repeat(44), ''];
    pastLines(c).forEach(l => L.push(`${l.who} · ${l.when}`, l.text, ''));
    L.push('─'.repeat(44), "A copy for you to keep. Downloading doesn't use your plan.", 'Made with Meet Conroy · meetconroy.si', '');
    return L.join('\r\n');
  }
  function pastPDF(c) {
    const lines = pastLines(c);
    return makePDF({
      business: biz, eyebrow: 'Conversation', title: clip(c.title, 80), subtitle: `${biz.name} · with Conroy`,
      meta: [data.fmtDate(dayOf(Date.parse(c.startedAt)), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), plural(lines.length, 'message', 'messages')],
      blocks: lines.length ? [{ table: { head: ['Who', 'Message'], rows: lines.map(l => [`${l.who}\n${l.when}`, l.text]), align: ['left', 'left'], widths: [1.25, 4] } }] : [{ p: 'This conversation is empty.' }],
      footer: 'Made with Meet Conroy · meetconroy.si',
    });
  }

  /* ---------------------------------------------------------------- downloads (item 140) */
  const stamp = () => data.jaToday();
  function transcriptLines() {
    const you = owner || 'You';
    return S.thread.filter(m => m.status === 'done').map(m => ({
      who: m.from === 'owner' ? you : 'Conroy', when: `${dayLabel(dayOf(m.at))}, ${hhmm(m.at)}`,
      text: (m.hello ? helloModel().text : (m.text || (m.stopped ? '(stopped)' : ''))) + (m.demo ? ' [demo reply]' : '') + (m.voice ? ' [said]' : ''),
      drafts: (m.drafts || []).map(d => ({ label: d.kind === 'message' ? (d.label || 'Message draft') : `Caption draft${d.label ? ' (' + d.label + ')' : ''}`, text: d.caption })),
    }));
  }
  function chatTXT() {
    const now = new Date();
    const L = ['MEET CONROY · CHAT WITH CONROY', `${biz.name}${sample ? ' (demo business, sample data)' : ''}`,
      `Downloaded ${data.fmtDate(stamp(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${hhmm(now.getTime())} (Jamaica time)`, '', '─'.repeat(44), ''];
    const lines = transcriptLines();
    if (!lines.length) L.push('(This chat is empty.)', '');
    lines.forEach(l => {
      L.push(`${l.who} · ${l.when}`, l.text || '');
      l.drafts.forEach(d => L.push('', `  [${d.label}]`, ...d.text.split('\n').map(x => '  ' + x)));
      L.push('');
    });
    L.push('─'.repeat(44), 'This is a copy for you. Your chat stays in Meet Conroy.', "Downloading doesn't use your plan.", 'Made with Meet Conroy · meetconroy.si', '');
    return L.join('\r\n');
  }
  async function chatPDF() {
    const lines = transcriptLines();
    const rows = lines.map(l => [`${l.who}\n${l.when}`, [l.text, ...l.drafts.map(d => `${d.label}:\n${d.text}`)].filter(Boolean).join('\n\n')]);
    return makePDF({
      business: biz, eyebrow: 'Chat transcript', title: 'Chat with Conroy', subtitle: `${biz.name}${sample ? ' · sample chat' : ''}`,
      meta: [data.fmtDate(stamp(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), plural(lines.length, 'message', 'messages')],
      blocks: [
        rows.length ? { table: { head: ['Who', 'Message'], rows, align: ['left', 'left'], widths: [1.25, 4] } } : { p: 'This chat is empty.' },
        { note: "This is a copy for you. Your chat stays in Meet Conroy. Downloading doesn't use your plan." },
      ],
      footer: 'Made with Meet Conroy · meetconroy.si',
    });
  }
  function openChatDownload(fmt = 'txt') {
    const txt = chatTXT(), n = S.thread.filter(m => m.status === 'done').length;
    openDownloadSheet({
      title: 'Chat with Conroy', subtitle: `${n} message${n === 1 ? '' : 's'}${sample ? ' · sample chat' : ''}`, thumb: { icon: 'chat' },
      formats: [
        { id: 'txt', label: 'TXT', ext: 'txt', mime: MIME.txt, filename: `chat-with-conroy-${stamp()}.txt`, sizeHint: new Blob([txt]).size, make: () => chatTXT() },
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: MIME.pdf, filename: `chat-with-conroy-${stamp()}.pdf`, make: () => chatPDF() },
      ],
      defaultFormat: fmt,
      note: 'A copy for you to keep. Your chat stays here too.',
    });
  }
  function findDraft(el) {
    const m = S.thread.find(x => x.id === el.dataset.mid); const d = m?.drafts?.[Number(el.dataset.di)];
    return { m, d, i: Number(el.dataset.di) };
  }
  function openDraftDownload(m, d) {
    const lib = mediaOf(d), isCap = d.kind !== 'message';
    const base = slug(`${d.label || (isCap ? 'post' : 'message')}-${isCap ? 'caption' : 'draft'}`);
    const text = d.caption.trim() + '\r\n';
    const formats = [];
    if (lib) formats.push({ id: 'zip', label: 'ZIP', ext: 'zip', mime: MIME.zip, filename: `${base}.zip`,
      make: () => makeZip([{ name: `${base}.txt`, data: text }, { name: `${slug(lib.title)}.png`, url: lib.src }]) });
    formats.push({ id: 'txt', label: 'TXT', ext: 'txt', mime: MIME.txt, filename: `${base}.txt`, sizeHint: new Blob([text]).size, make: () => text });
    if (lib) formats.push({ id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', filename: `${slug(lib.title)}.png`, url: lib.src });
    openDownloadSheet({
      title: isCap ? `${d.label ? d.label + ' post' : 'Post'} caption` : (d.label || 'Message draft'),
      subtitle: lib ? 'Caption from your chat · image is a sample' : 'From your chat with Conroy',
      thumb: lib ? { src: lib.thumb?.w480 || lib.src, alt: '' } : { icon: isCap ? 'note' : 'message-share' },
      formats, defaultFormat: lib ? 'zip' : 'txt',
      note: lib ? 'ZIP has the caption and the image together. PNG is the image alone, TXT the caption alone.' : '',
    });
  }
  async function copyText(tx, btn) {
    let ok = false;
    try { await navigator.clipboard.writeText(tx); ok = true; } catch (e) {
      try { const ta = document.createElement('textarea'); ta.value = tx; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:-999px'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
    }
    const lbl = btn.querySelector('span');
    if (ok) {
      btn.classList.add('is-done'); lbl.textContent = 'Copied'; btn.querySelector('svg').outerHTML = icon('check'); haptic(10); announce('Copied. Paste it anywhere.');
      later(() => { if (!btn.isConnected) return; btn.classList.remove('is-done'); lbl.textContent = 'Copy'; btn.querySelector('svg').outerHTML = icon('copy'); }, 2200);
    } else {
      openSheet({ title: 'Copy the caption', eyebrow: 'Copy', body: `<p class="small muted">This browser blocked copying. Press and hold the text to copy it.</p><p class="cx-copybox" translate="no">${esc(tx)}</p>` });
    }
  }
  function sendToAutoPost(m, i, d) {
    const box = store.get(KEY_OUTBOX, []);
    const list = Array.isArray(box) ? box : [];
    list.push({ id: `${m.id}-${i}`, caption: d.caption, media: d.media || null, at: Date.now(), from: 'conroy', businessId: biz.id });
    store.set(KEY_OUTBOX, list.slice(-30));
    m.sent = [...new Set([...(m.sent || []), i])];
    saveThread();
    const card = thread.querySelector(`[data-id="${m.id}"] .cx-draft[data-di="${i}"]`);
    const btn = card?.querySelector('[data-act="autopost"]');
    if (btn) {
      const a = document.createElement('a'); a.className = 'btn btn--ghost btn--sm is-done is-pop'; a.href = '#autopost';
      a.innerHTML = `${icon('check')}<span>In Auto Post · Open</span>`; btn.replaceWith(a); a.focus();
    }
    haptic([10, 40, 16]); if (!S.busy && !S.listening) glint();
    announce('Sent to Auto Post as a draft. Open Auto Post to schedule it.');
  }
  function unsave(m) {
    (m.saved || []).forEach(r => brain.forget(r.id));
    m.saved = []; m.updated = []; m.unsaved = true;
    saveThread(); updateMemChip(m); syncBrain();
    announce("Forgotten. It's not in Conroy's Brain any more.");
    later(() => { m.unsaved = false; saveThread(); if (root.isConnected) updateMemChip(m); }, 3200);
  }

  /* ---------------------------------------------------------------- sheets: privacy, new chat */
  function privacySheet() {
    openSheet({
      title: 'Your chat, your call', eyebrow: 'Privacy', size: 'md',
      body: `<div class="cx-pv">
        <ul class="cx-pv__list" role="list">
          <li>${icon('download')}<span><strong>It's yours to keep.</strong> Download this chat any time as TXT or PDF. Downloading doesn't use your plan.</span></li>
          <li>${icon('brain')}<span><strong>I remember what matters.</strong> Important things go to Conroy's Brain, where you can change or forget them. Turn it off any time.</span></li>
          <li>${icon('shield')}<span><strong>Private details get a check.</strong> If a message has a phone number, email or card number in it, Conroy asks before it's sent.</span></li>
          <li>${icon('check-circle')}<span><strong>A copy, not a delete.</strong> Downloading keeps a copy for you. It doesn't delete the chat or your account.</span></li>
          <li>${icon('user')}<span><strong>Everything else is in Account.</strong> Download all my data, and Delete my account, live there.</span></li>
        </ul>
        <p class="cx-pv__open">[Owner to fill in: how long chats are kept, and who can see them]</p>
      </div>`,
      foot: `<a class="btn btn--ghost btn--block" href="#brain" data-sheet-close>${icon('brain')}<span>See what Conroy remembers</span></a>
             <a class="btn btn--ghost btn--block" href="#account" data-sheet-close>${icon('user')}<span>Open Account</span></a>`,
    });
  }
  function newChatSheet() {
    const s = openSheet({
      title: 'Start a new chat?', eyebrow: 'New chat', size: 'sm',
      body: `<p class="cx-sheet-p">Nothing is forgotten: this chat stays in Past conversations, and I keep what I remember. Want a copy of it first?</p>`,
      foot: `<button type="button" class="btn btn--ghost btn--block" data-nc="dl">${icon('download')}<span>Download this chat first</span></button>
             <button type="button" class="btn btn--solid btn--block" data-nc="go">${icon('plus')}<span>Start a new chat</span></button>`,
    });
    s.foot.querySelector('[data-nc="dl"]').addEventListener('click', () => { s.close(); s.closed.then(() => openChatDownload('txt')); });
    s.foot.querySelector('[data-nc="go"]').addEventListener('click', () => {
      S.ctl?.abort(); S.threadId = brain.newThreadId();
      S.thread = sample ? [] : [helloMsg()];
      saveThread(true); renderThread(); placeRegCard(); setPresence('idle'); s.close();
      s.closed.then(() => { input.focus({ preventScroll: true }); announce('New chat started.'); });
    });
  }

  /* ---------------------------------------------------------------- events */
  input.addEventListener('input', onType, sig);
  input.addEventListener('keydown', e => {
    // the phone keyboard labels Enter "Send" (enterkeyhint), so Enter sends everywhere; Shift+Enter is a new line
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
    if (e.key === 'Escape' && S.listening) { e.preventDefault(); stopListening(); }
  }, sig);
  dock.addEventListener('submit', e => { e.preventDefault(); submit(); }, sig);
  function submit() { if (S.busy) return; if (input.value.trim()) send(input.value, { voice: S.listening }); }
  go.addEventListener('click', () => {
    const mode = go.dataset.mode;
    if (mode === 'stop') { S.ctl?.abort(); announce('Stopped.'); }
    else if (mode === 'send') submit();
    else if (mode === 'close') stopListening();
    else startListening();
  }, sig);
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && S.listening && !document.querySelector('.sheet-layer')) stopListening(); }, sig);

  root.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el || !root.contains(el)) return;
    const act = el.dataset.act;
    if (el.getAttribute('role') === 'menuitem') closeMenu(false);
    if (act === 'send') { send(el.dataset.text); }
    else if (act === 'say') say(el.dataset.text);
    else if (act === 'brain') openBrain(el);
    else if (act === 'go-brain') goBrain(visibleMark());
    else if (act === 'past') openPast();
    else if (act === 'build') {
      S.build = !S.build; store.set(KEY_BUILD, S.build); syncBuild();
      announce(S.build ? 'Build mode on. For bigger jobs. Uses more of your plan.' : 'Build mode off. Quick answers, lowest usage.');
      if (S.build) { $('[data-usage]').classList.add('is-pop'); }
    }
    else if (act === 'dl-chat') openChatDownload(el.dataset.fmt);
    else if (act === 'privacy') privacySheet();
    else if (act === 'new-chat') newChatSheet();
    else if (act === 'reg-how') { answerReg('asked'); send(registerQuestion(biz), { confirmed: true }); }
    else if (act === 'reg-done') answerReg('done');
    else if (act === 'reg-later') answerReg('later');
    else if (act === 'unsave') { const m = S.thread.find(x => x.id === el.dataset.mid); if (m) unsave(m); }
    else if (act === 'pv-send') {
      let tx = pendingPrivate; const strip = el.dataset.strip === '1'; closePrivacy();
      if (strip) { tx = cm.scrubCardNumbers(tx).replace(/\b(cvc2?|cvv2?|csc|cid|security\s+code)\b(\s*(?:is|:)?\s*)\d{3,4}\b/gi, '$1$2***'); store.remove(KEY_DRAFT); announce(t('I took the card number out.')); }
      send(tx, { confirmed: true, voice: S.listening });
    }
    else if (act === 'pv-edit') { const tx = pendingPrivate; closePrivacy(); input.value = tx || input.value; autosize(); syncGo(); input.focus(); }
    else if (act.startsWith('money-')) {
      if (act === 'money-confirm') return;                 // Confirm submits its card's form (below)
      const li = el.closest('[data-money-card]'), card = moneyCard(li);
      if (card) cm.handleMoneyAct(act, li, { el, card, bizId: biz.id, changed: () => saveThread() });
    }
    else if (act === 'copy' || act === 'autopost' || act === 'dl-draft') {
      const { m, d, i } = findDraft(el); if (!d) return;
      if (act === 'copy') copyText(d.caption, el);
      else if (act === 'autopost') sendToAutoPost(m, i, d);
      else openDraftDownload(m, d);
    }
  }, sig);

  /* ---------------------------------------------------------------- money cards (CHANGES-2026-12-16 D5) */
  function moneyCard(li) { const id = li?.dataset.moneyCard; return id ? S.thread.find(m => m.money && m.money.id === id)?.money || null : null; }
  // Confirm (and Enter in a field) submits the card's form: nothing happens before it
  root.addEventListener('submit', e => {
    const form = e.target.closest('[data-money-form]'); if (!form) return;
    e.preventDefault();
    const li = form.closest('[data-money-card]'), card = moneyCard(li);
    const btn = form.querySelector('[data-act="money-confirm"]');
    if (card && btn && !btn.disabled) cm.handleMoneyAct('money-confirm', li, { el: btn, card, bizId: biz.id, changed: () => saveThread() });
  }, sig);
  // typing in a card: its summary line and Confirm follow; what was typed is kept with the chat (D5: typed fields only)
  root.addEventListener('input', e => { const li = e.target.closest?.('[data-money-card]'); if (li) cm.onCardInput(li, moneyCard(li), e); }, sig);
  root.addEventListener('change', e => { const li = e.target.closest?.('[data-money-card]'); if (li) { cm.onCardInput(li, moneyCard(li), e); saveThread(); } }, sig);
  // Money locked again (leaving, 2 minutes, background, business switch, Lock now): balance and card answers go
  document.addEventListener('mc:money', e => {
    if (e.detail?.unlocked !== false) return;
    if (cm.lockCards(thread, S.thread.map(m => m.money).filter(Boolean))) saveThread();
  }, sig);

  // the sticky bar shows Conroy's face (the small brain door) once the hero mark has scrolled away (phones)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([en]) => { bar.classList.toggle('is-compact', !en.isIntersecting); }, { rootMargin: `-${64 + 56}px 0px 0px 0px` });
    io.observe($('.cx-hero__mark'));
    ctx.onCleanup(() => io.disconnect());
  }
  // keep the composer above the on-screen keyboard where visualViewport exists (phones)
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const onVV = () => { const gap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); cx.style.setProperty('--kb', gap > 80 ? gap + 'px' : '0px'); };
    vv.addEventListener('resize', onVV, sig);
  }
  // offline: a gentle note in the status (local replies still work offline)
  const net = () => cx.classList.toggle('is-offline', navigator.onLine === false);
  addEventListener('online', net, sig); addEventListener('offline', net, sig); net();

  /* ---------------------------------------------------------------- first paint + the one orchestrated moment */
  renderThread();
  // money cards in this chat need js/money.js to draw: load it, then draw them properly
  if (S.thread.some(m => m.money) && !cm.loaded()) cm.ready().then(M => {
    if (!M || !root.isConnected) return;
    S.thread.forEach(m => { if (!m.money) return; const li = thread.querySelector(`[data-money-card="${CSS.escape(m.money.id)}"]`); if (li) cm.paint(li, m.money, { focus: false }); });
  });
  placeRegCard();
  thread.querySelectorAll(':scope > li').forEach((li, i) => li.style.setProperty('--i', Math.min(i, 5)));
  const launching = document.documentElement.classList.contains('launch-on');
  const resumeAtEnd = S.thread.some(m => !m.seed && !m.hello);
  // above the fold is never hidden waiting for an animation: only while the cinematic launch covers the screen
  if (!reduce && launching) cx.classList.add('is-pre');
  else cx.classList.add('is-in', 'is-wake');
  if (resumeAtEnd) requestAnimationFrame(() => toEnd(false));
  ctx.launch.then(() => {
    if (!root.isConnected) return;
    requestAnimationFrame(() => {
      cx.classList.remove('is-pre'); cx.classList.add('is-in');
      if (!reduce) later(() => { if (S.presence === 'idle' && !S.busy && !S.listening) marks.forEach(m => m.success?.()); }, 260);   // the gold glint: Conroy is awake
      if (ctx.params.get('voice') === '1') startListening();
      // #conroy?ask=…&send=1 (Home's "Show me how", a plan action): ask it at once, then drop the params so a re-mount never asks twice
      if (asked && askTrusted && ctx.params.get('send') === '1' && input.value.trim()) {
        try { history.replaceState(history.state, '', '#conroy'); } catch (e) {}
        submit();
      } else if (asked && ctx.params.get('send') === '1') {
        // a link from outside the app: the words wait in the box until the owner reads them and presses Send
        try { history.replaceState(history.state, '', '#conroy'); } catch (e) {}
        toast(t('I put the message from the link in the box. Read it, then send it if you want to.'), { icon: 'info' });
        input.focus({ preventScroll: true });
      }
      if (ctx.params.get('past') === '1') openPast();
    });
  });
}

/** "Goals and plans · Sunday special": the first part is the app's words (the dictionary translates it), the rest is
 *  the person's own words, kept as written. */
function itemTitle(title) {
  const s = String(title || ''), i = s.indexOf(' · ');
  return i < 0 ? esc(s) : `<span>${esc(s.slice(0, i))}</span> · <span translate="no">${esc(s.slice(i + 3))}</span>`;
}

/** The timeline of one run (steps, what was used and saved). Also usable by other screens. */
export function processingHTML(run, open = new Set()) {
  const steps = run.steps || [];
  const running = run.status === 'running';
  const items = (s, k) => {
    if (!s.items?.length) return '';
    const isOpen = open.has(k);
    return `<button type="button" class="cx-step__more" data-step="${k}" aria-expanded="${isOpen}" aria-controls="cx-step-${k}">${icon('chevron-down', { size: 16 })}<span>${s.stage === 'learn' ? (isOpen ? t('Hide what I saved ({n})', { n: s.items.length }) : t('Show what I saved ({n})', { n: s.items.length })) : (isOpen ? t('Hide what I used ({n})', { n: s.items.length }) : t('Show what I used ({n})', { n: s.items.length }))}</span></button>
      <ul class="cx-step__items" id="cx-step-${k}"${isOpen ? '' : ' hidden'}>${s.items.map(it => `<li><p class="cx-step__it-t">${itemTitle(it.title)}</p>${it.text ? `<p class="cx-step__it-x" translate="no">${esc(it.text)}</p>` : ''}</li>`).join('')}</ul>`;
  };
  const STG = brain.STAGES;
  const end = !running ? `<li class="cx-step is-done cx-step--end${run.status === 'done' ? '' : ' is-off'}">
      <span class="cx-step__dot" aria-hidden="true">${icon(run.status === 'done' ? 'check' : run.status === 'error' ? 'alert' : 'close', { size: 16 })}</span>
      <div class="cx-step__main"><p class="cx-step__label">${run.status === 'done' ? 'Done' : run.status === 'cancelled' ? 'Stopped' : 'Something went wrong'}</p></div></li>` : '';
  return `<p class="cx-proc__run"><span class="cx-proc__state${running ? ' is-live' : ''}">${running ? '<span class="cx-proc__dot" aria-hidden="true"></span>Working on it' : run.status === 'done' ? 'Done' : run.status === 'cancelled' ? 'Stopped' : 'Stopped with a problem'}</span>
      <span class="cx-proc__label" translate="no">${esc(run.label || '')}</span></p>
    <ol class="cx-steps">${steps.map((s, i) => {
      const now = running && i === steps.length - 1;
      const ic = (STG[s.stage] || STG.think).icon;
      return `<li class="cx-step ${now ? 'is-now' : 'is-done'}">
        <span class="cx-step__dot" aria-hidden="true">${now ? icon(ic, { size: 16 }) : icon('check', { size: 16 })}</span>
        <div class="cx-step__main">
          <p class="cx-step__label">${esc(s.label)}${now ? `<span class="sr-only"> ${t('(now)')}</span>` : ''}</p>
          ${s.detail ? `<p class="cx-step__detail"${s.stage === 'read' ? ' translate="no"' : ''}>${esc(s.detail)}</p>` : ''}
          ${items(s, i)}
        </div>
      </li>`;
    }).join('')}${end}</ol>
    <p class="cx-proc__honest">These are the real steps I took. Nothing here is made up.</p>`;
}
