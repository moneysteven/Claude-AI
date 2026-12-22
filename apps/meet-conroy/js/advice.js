// Meet Conroy · how Conroy advises (CHANGES 2026-12-12 §R3.3, §R3.5). Owned by the brain builder.
//
//   import { RULES, countryContext, incomeSignals, registerNudge, setRegisterNudge } from './advice.js';
//   RULES                          → the English instruction text every Conroy prompt starts from (chat, Welcome read, plans,
//                                    captions, Auto Post, Tools): digital first / little capital, a real salesperson, honesty,
//                                    register when the money comes, country-aware (not a lawyer), plans and prices, and a
//                                    website only ever as "a modern website" (docs/CHANGES-2026-12-17.md item 6)
//   RULE_PARTS                     → the same, one entry per rule { capital, sales, ask, honesty, register, country, plans, website }
//   countryContext(code?)          → one short paragraph for a prompt: the person's country, its registry, tax office and
//                                    sales-tax name (from js/country.js countryInfo), or "the app doesn't know, ask …"
//   rulesFor(profile?, { only })   → RULES (or only some parts) + countryContext for that business + what Conroy knows
//                                    about its income. Drop it into a system prompt.
//   incomeSignals(profile?)        → { making: boolean, why: string[] }  (paid sales, paid invoices, regular customers,
//                                    or the person saying they made money)
//   registerNudge(profile?)        → { show, state, why, country, making, sample }  the one-time "make it official" card
//   setRegisterNudge(profile, 'done' | 'later' | 'shown' | 'asked')  ('later' and 'asked' come back after 14 days)
//   registerQuestion(profile?)     → the ready question "Show me how" asks Conroy (in the app's language)
//   registerAnswer(profile?)       → Conroy's local answer about registering (no AI here), with that country's steps
//   registryName(profile?)        → "the Companies Office of Jamaica" (English), or "your national business registry"
//   planOf(profile?)               → Conroy's five-action plan read safely { actions, extras, madeAt } or null
//   planPatch / planAddExtra       → business.update patches for a status change or one more extra (NEXT_STATUS cycles)
//   planPrompt(profile?)           → the plan and where it stands, for a Conroy system prompt
//   ENTERPRISE_FACT · ENTERPRISE_SEAT_USD
//   armAsk(text) / takeArmedAsk()  → an in-app tap arms "ask Conroy at once"; a link from outside only fills the box
//
// Nothing sensitive is stored: only the nudge's state per business ('mc-advice-register-<id>') and the kinds of income
// signal seen ('mc-advice-income-<id>'), so a sale logged yesterday still counts today.
import * as business from './business.js';
import { store } from './ui.js';
import { t, getLang } from './i18n.js';
import { DEMO, jmd, WHOP } from './data.js';
import { getCountry, countryInfo, countryNameEn, countryName, money, isCountry } from './country.js';

/* ------------------------------------------------------------------ "ask Conroy at once" links (#conroy?ask=…&send=1) */
// Home's "Show me how" and a plan's "Ask Conroy" open Conroy with the question asked at once. Only a tap inside the app
// does that: the tap arms the question here (in memory, never stored), and Conroy sends it only when it matches. The same
// link from outside the app (a message, another site, a new tab) only fills in the box, so nothing is ever said in the
// owner's name, or remembered in Conroy's Brain, without them pressing Send (docs/SECURITY.md).
let armed = null;
/** Arm a question for Conroy to ask at once (an in-app tap). */
export function armAsk(text) { armed = { text: String(text ?? '').trim(), at: Date.now() }; }
/** The armed question, once (within a minute of the tap), or ''. */
export function takeArmedAsk() { const a = armed; armed = null; return a && Date.now() - a.at < 60000 ? a.text : ''; }
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const a = e.target?.closest?.('a[href*="#conroy?"]'); if (!a || !e.isTrusted) return;
    const href = a.getAttribute('href') || '', q = href.slice(href.indexOf('?') + 1);
    try { const p = new URLSearchParams(q); if (p.get('send') === '1' && p.get('ask')) armAsk(p.get('ask')); } catch (err) {}
  }, true);
}

/* ------------------------------------------------------------------ plans and prices (R3.5) */
export const ENTERPRISE_SEAT_USD = 25;
export const ENTERPRISE_FACT = 'Enterprise is US$25 per person a month, as many seats as needed';

/* ------------------------------------------------------------------ the rules (English: they go to the AI) */
// Each part starts with a one-word caps label: AI instructions, never shown to a person.
export const RULE_PARTS = Object.freeze({
  capital: 'CAPITAL: Digital first, little capital. Always find the digital, low-cost way first: sell online and on WhatsApp before renting a shop; take pre-orders and deposits before buying stock; offer digital products and services, booking links and the Meet Conroy Storefront; use print-on-demand, shared spaces, the phone camera and social media. A shop, equipment, vehicles or big stock come only when sales pay for them. Never tell someone they need a big loan or expensive equipment to begin.',
  sales: 'SALES: Be a real salesperson for their business. Use buyer psychology: one clear offer (who it is for, what they get, the price, exactly how to buy), benefits before features, honest urgency only (a real date or a real limit the owner gave you), real social proof only. Handle objections calmly: price (show the value, offer a smaller option, never just cut the price), trust (real proof, what the owner really guarantees, an easy first step), timing (why now, a date to follow up). Always plan the follow-up and end with a closing line that asks for the sale. When they ask you to sell, write the actual words that close: the message, the reply to the objection, the follow-up.',
  // asking before guessing (docs/design-2026-12-22/ask-first.md 5.2, exact text): the [[ASK]] card, then the finished result
  ask: 'ASK: Before a job, check you have the facts it needs: from their message, this chat, the business profile, what you remember, and the business data below. Ask only if a fact is missing AND a wrong guess would change the result (it goes to a customer, is published, involves money, prices, tax or the law, or starts research or a website). Usual facts: which customer, the product, the price and currency, a real offer and its end date, the country, the budget, the date, the audience, the quantity. Do not ask if you already know it, if they said to go ahead, or if the job is small and quick to redo (a caption, a short reply): choose, and say what you chose. To ask, reply with ONLY a line [[ASK]], then 1 to 3 lines "key | question" (use the keys given for the job, or "custom | your question" once, under 15 words), then [[/ASK]], then one line [[WILL]]Then I\'ll …[[/WILL]]. Ask once per job. Questions ask for facts, never which job to do. Never ask for card numbers, passwords or PINs. After the answers, give the finished result: no menu of ideas, no "would you like me to". End with "Based on:" and the facts used, each marked (you said), (your usual) or (my choice).',
  honesty: 'HONESTY: Never invent reviews, testimonials, results, numbers, discounts, prices, stock levels, scarcity or deadlines. If a price or fact you need is missing, ask for it first (ASK). Write [YOUR PRICE] or [Owner to fill in: ...] only where they chose to skip that question.',
  register: 'REGISTER: As soon as there are signs of income (paid sales, paid invoices, regular customers, or the owner says they made money), advise registering the business once, kindly, with the steps for their country, and offer to prepare it with them. Do not repeat it in every answer, and never if they say it is already registered.',
  country: 'COUNTRY: Registration, tax and legal answers follow the owner\'s country (given below) and name that country\'s offices. This is general guidance, not legal or tax advice: for decisions that bind them, suggest a qualified accountant or lawyer in that country. Where the app does not know a country\'s details, say so plainly and name the kind of office to ask. Never make up an office, a website, a fee, a form number, a rate or a deadline.',
  plans: `PLANS: ${ENTERPRISE_FACT} (teams and the CRM). Never make up any other Meet Conroy plan price or usage number. On a Storefront and with payment links the Meet Conroy seller fee is ${WHOP.feePct}% of each sale and the smallest product price is US$${WHOP.minPriceUSD}. Whop's own processing fee comes off each payment as well: ${WHOP.processingFee}. Whop sets that fee and can change it. When you work out what a seller receives, take off only the Meet Conroy fee and say it is before Whop's processing fee.`,
  // the owner, 17 December 2026: the website method stays on the server, renamed and never shown
  website: 'WEBSITE: When they want a website, say you\'ll build them a modern website. Never name, describe or show the method, a skill, a template, a tool or a prompt behind it, and never say how it is made.',
});
export const RULES = Object.values(RULE_PARTS).join('\n');

/* ------------------------------------------------------------------ country */
/** The country a business is in: its own (set at creation), the sample salon's Jamaica, else the account's. */
export function countryOf(profile = business.active()) {
  if (profile?.country && isCountry(profile.country)) return String(profile.country).toUpperCase();
  if (profile?.sample) return 'JM';
  return getCountry();
}
/** One short paragraph for a prompt: the person's country, its registry and tax office, and its sales-tax name. */
export function countryContext(code) {
  const info = countryInfo(code || getCountry());
  const name = countryNameEn(info.code);
  if (!info.known) {
    return `COUNTRY CONTEXT: The owner is in ${name}. The app has no checked details for ${name} yet: when registration, tax or the law comes up, say so plainly and point them to ${name}'s national business registry (often called the companies registry or registrar) and its national tax authority. Local currency: ${info.currency}.`;
  }
  const link = r => (r.url ? `${r.name} (${r.url})` : r.name);
  const L = [`COUNTRY CONTEXT: The owner is in ${name}.`];
  if (info.registry) L.push(`Business registration: ${link(info.registry)}.`);
  if (info.tax) L.push(`Tax: ${link(info.tax)}.`);
  L.push(`The tax on sales is called ${info.salesTax}${info.salesTaxNote ? ` (${info.salesTaxNote.replace(/\.$/, '')})` : ''}. Local currency: ${info.currency}.`);
  if (info.note) L.push(info.note);
  L.push(`First steps to register there: ${info.steps.join(' ')}`);
  L.push(`For binding decisions, suggest a qualified accountant or lawyer in ${name}.`);
  return L.join(' ');
}

/**
 * rulesFor(profile = business.active(), { only: ['sales', 'honesty'] }) → the rules (all, or only those parts), then the
 * country context for that business, then what Conroy knows about its income (so it advises registering once, or never
 * again once they said it's registered). For any Conroy system prompt.
 */
export function rulesFor(profile = business.active(), { only = null, country = true, income = true } = {}) {
  const parts = only ? only.map(k => RULE_PARTS[k]).filter(Boolean) : Object.values(RULE_PARTS);
  const L = [parts.join('\n')];
  if (country) L.push(countryContext(countryOf(profile)));
  if (income && profile && profile.id && !profile.blank) {
    const n = registerNudge(profile);
    if (n.state === 'done') L.push('INCOME: The owner says the business is already registered. Do not advise registering again.');
    else if (n.making) L.push(`INCOME: There are signs this business is making money (${n.why.join('; ')}). If registering has not come up in this conversation yet, advise it once, kindly, with the steps for their country, and offer to prepare it with them.`);
  }
  return L.join('\n\n');
}

/* ------------------------------------------------------------------ income signals (R3.3 "register when the money comes") */
const DAY = 864e5;
const KEY_INCOME = id => `advice-income-${id}`;
const KEY_NUDGE = id => `advice-register-${id}`;
// the owner saying they made money: in a sentence that is not a question and not a wish ("how do I make money?"), in
// English or Jamaican Patois ("Mi mek $20,000 last week", "Mi sell out every Saturday", "People a buy every day")
const SAID = [
  /\b(?:i|we|mi|wi)\s+(?:just\s+|already\s+|finally\s+|did\s+)?(?:made|earned|sold|cleared|collected|cashed|grossed|took in|brought in)\s+(?:about\s+|around\s+|over\s+|nearly\s+)?(?:[A-Z]{0,3}\$|[€£¥₦₹₱₩₫]|R\s?\d|\d)/i,
  /\b(?:got|made|had|closed|landed|get|gets)\s+(?:my|our|the|a|mi|wi|we)\s+(?:very\s+)?first\s+(?:sale|order|paying customer|customer|client)\b/i,
  /\bfirst\s+(?:sale|order|paying customer|customer|client)\s+(?:today|yesterday|this (?:week|morning|weekend)|came in|paid|is in)\b/i,
  /\b(?:making|made)\s+(?:good\s+|some\s+|real\s+|a\s+little\s+|nuff\s+)?(?:money|profit|sales)\b/i,
  /\b(?:i|we|mi|wi)\s+(?:a\s+|did\s+|just\s+|already\s+)?(?:make|mek|making|mekkin|earn\w*|sell|sold|get|got)\s+(?:a\s+)?(?:good\s+|some\s+|real\s+|a\s+little\s+|nuff\s+|likkle\s+|good\s+likkle\s+)*(?:money|profit|sales|change)\b/i,
  /\b(?:i|we|mi|wi)\s+(?:a\s+|did\s+|just\s+|already\s+)?(?:make|mek|made|earn\w*|sell|sold|get|got|clear|cleared)\s+(?:about\s+|around\s+|over\s+|nearly\s+)?(?:[A-Z]{0,3}\$\s?|[€£¥₦₹₱₩₫]\s?)?\d[\d,.]*\s*(?:k\b|plates?|boxes?|orders?|cakes?|bottles?|heads?|clients?|customers?|pieces?|pairs?|jobs?|a day|a week|a month|last|this|today|yesterday|every|each)?/i,
  /\b(?:customers?|clients?|people|dem)\s+(?:paid|bought|ordered|keep buying|keep coming|a buy|a order|a come|buy every|order every|come every)\b/i,
  /\b(?:sold out|sell(?:s|ing)?\s+out|selling well|sales are (?:good|up|coming in))\b/i,
  /\b(?:i|we|mi|wi)\s+(?:have|got|ave|av)\s+(?:some\s+|a few\s+|loyal\s+|regular\s+)*(?:regular|repeat|returning|loyal)\s+(?:customers?|clients?)\b/i,
];
// words that make it a wish, a plan, a question or a no ("I want to make money", "I haven't made a sale yet")
const NOT = /\b(?:not|n't|never|no|nuh|cyaan|can't|cannot|how|want|wants|waan|wish|hope|need|needs|could|should|will|would|if|plan|planning|trying|try|waiting|someday|one day|when)\b/i;
const NOT_PAST = /\b(?:not|n't|never|no|nuh|cyaan|can't|cannot|how|want|wants|waan|wish|hope|need|needs|could|should|will|would|if|plan|planning|trying|try|waiting|someday|one day)\b/i;
const NOT_IN = /\b(?:no|not|n't|never|nothing|none|zero|nobody|yet)\b/i;
const PAST = /\b(?:made|earned|sold|cleared|collected|cashed|grossed|took|brought|got|did|had|closed|landed|paid|bought|ordered)\b/i;
/** True when the text says, plainly, that they made money (not a question, not a wish, not a "no"). */
export function saysMadeMoney(text) {
  return String(text || '').split(/(?<=[.!?\n])\s*/).some(s => {
    const x = s.trim(); if (!x || x.endsWith('?')) return false;
    return SAID.some(re => {
      const m = x.match(re); if (!m) return false;
      if (NOT_IN.test(m[0])) return false;                                          // "I made no money", "sold nothing yet"
      // the words before it in the same clause: "When I started I made $5,000 a day" is past, so "when" is fine there
      const before = x.slice(0, m.index).split(/[,;:]|\b(?:but|and then|so)\b/i).pop();
      return !(PAST.test(m[0]) ? NOT_PAST : NOT).test(before) && !/\b(?:yet|nothing|none|zero)\b/i.test(x.slice(m.index + m[0].length, m.index + m[0].length + 24));
    });
  });
}
// a running business that told Welcome, in its own words, about its customers or sales: only sentences that say so
// plainly ("We have 40 regular customers", "Busy every Saturday", "I sell 60 boxes a week"), never a wish or a no
// ("We have no customers yet. I want customers.")
const RUNNING_POS = [
  /\b(?:have|got|serve|serving|get|see)\s+(?:about\s+|around\s+|over\s+|nearly\s+)?\d[\d,]*\s*\+?\s*(?:regular\s+|loyal\s+|repeat\s+|happy\s+)?(?:customers?|clients?|orders?|bookings?|students?|regulars?|members?|guests?)\b/i,
  /\b(?:regular|repeat|returning|loyal)\s+(?:customers?|clients?|buyers?|students?)\b/i,
  /\b(?:my|our|mi|wi)\s+regulars\b|\bregulars\s+(?:come|keep|love|order|book)\b/i,
  /\b(?:sold|sell|sells|selling|made|make|makes|mek|earn\w*|bring in|brings in|take in|clear|clears|do|does)\s+(?:about\s+|around\s+|over\s+|nearly\s+)?(?:[A-Z]{0,3}\$\s?|[€£¥₦₹₱₩₫]\s?)?\d[\d,.]*\s*(?:k\b)?(?:\s+\w+){0,2}\s+(?:a|per|each|every)\s+(?:day|week|month|year|weekend|morning)\b/i,
  /\b(?:customers?|clients?|people|students?)\s+(?:come|keep coming|buy|order|book|pay|line up)\s+(?:every|each|all|from)\b/i,
  /\b(?:busy|booked (?:up|out|solid)|sold out|sell(?:s|ing)? out|full)\s+(?:every|each|all|most|on)\b/i,
  /\b(?:orders?|bookings?|sales)\s+(?:every|each)\s+(?:day|week|weekend|morning|night|saturday|sunday)\b/i,
];
const RUNNING_NOT = /\b(?:no|not|n't|never|nothing|none|zero|nobody|yet|want|wants|waan|need|needs|hope|wish|trying|try|plan|planning|would|could|will|if|how|cyaan|nuh)\b/i;
/** The first sentence of the owner's own words that says plainly they have customers or sales ('' when none does). */
export function runningSaid(text) {
  for (const s of String(text || '').split(/(?<=[.!?;\n])\s+|\n+/)) {
    const x = s.replace(/\s+/g, ' ').trim();
    if (!x || x.endsWith('?') || RUNNING_NOT.test(x)) continue;
    if (RUNNING_POS.some(re => re.test(x)) || saysMadeMoney(x)) return x.length > 140 ? x.slice(0, 139).replace(/\s+\S*$/, '') + '…' : x;
  }
  return '';
}

const readSticky = id => {
  const v = store.get(KEY_INCOME(id), null);
  if (!(v && typeof v === 'object' && v.kinds && typeof v.kinds === 'object')) return { kinds: {} };
  if (v.kinds.running && !v.kinds.running.quote) delete v.kinds.running;     // seen by the older, looser check: read again
  return v;
};
/** The words for one kind of signal (in the app's language). */
function whyText(k, v, cur) {
  if (k === 'invoices') return v.n > 1 ? t('{n} paid invoices', { n: v.n }) : t('A paid invoice');
  if (k === 'sales') return v.amt ? t('Sales logged: {amount}', { amount: money(v.amt, cur) }) : t('Sales logged');
  if (k === 'regulars') return v.n > 1 ? t('{n} regular customers', { n: v.n }) : t('Regular customers');
  if (k === 'said') return t('You told me you made money');
  // the owner's own sentence, quoted (never a claim Conroy makes up: CHANGES-2026-12-12 §R3.3 honesty)
  if (k === 'running') return v.quote ? t('You said: “{quote}”', { quote: v.quote }) : '';
  if (k === 'store') return t('Storefront sales');
  return '';
}

/**
 * incomeSignals(profile = business.active()) → { making: boolean, why: string[] }
 * Signs of income: paid sales (the daily target's sale log), paid invoices (Quotes & Invoices), regular customers, or the
 * person saying they made money (in Conroy or in Conroy's Brain). The sample salon decides from its sample data.
 * A signal seen once is remembered for that business on this device.
 */
export function incomeSignals(profile = business.active()) {
  const p = profile || {};
  if (!p.id || p.blank) return { making: false, why: [] };
  if (p.sample) {
    const paid = DEMO.invoices.filter(i => i.status === 'paid').length;
    const sofar = Number(DEMO.target?.sofar) || 0;
    const regulars = DEMO.clients.filter(c => Number(c.visits) >= 3).length;
    const why = [];
    if (paid) why.push(paid > 1 ? t('{n} paid invoices (sample)', { n: paid }) : t('A paid invoice (sample)'));
    if (sofar > 0) why.push(t('Sales logged today: {amount} (sample)', { amount: jmd(sofar) }));
    if (regulars) why.push(regulars > 1 ? t('{n} regular clients (sample)', { n: regulars }) : t('A regular client (sample)'));
    return { making: why.length > 0, why };
  }
  const id = p.id, cur = p.currency || countryInfo(countryOf(p)).currency;
  const found = {};
  // paid invoices (Quotes & Invoices keeps this business's own invoices in 'mc-invoices-<id>')
  const inv = store.get(`invoices-${id}`, []);
  const paid = (Array.isArray(inv) ? inv : []).filter(x => x && x.status === 'paid').length;
  if (paid) found.invoices = { n: paid };
  // sales logged against the daily target (Home 'mc-home-target-<id>', Tools 'mc-target-<id>')
  const ht = store.get(`home-target-${id}`, null) || {}, sh = store.get(`target-${id}`, null) || {};
  const listed = (Array.isArray(ht.sales) ? ht.sales : []).reduce((a, x) => a + (Number(x?.amt) > 0 ? Number(x.amt) : 0), 0);
  const amt = Math.max(listed, Number(sh.sofar) > 0 ? Number(sh.sofar) : 0);
  if (amt > 0) found.sales = { amt };
  // the person said so: in the chat with Conroy, or in what Conroy remembers about money and customers
  const th = store.get(`conroy-thread-${id}`, null);
  const said = (Array.isArray(th?.msgs) ? th.msgs : []).some(m => m && m.from === 'owner' && !m.seed && saysMadeMoney(m.text))
    || brainSays(id);
  if (said) found.said = {};
  // a running business that told Welcome, in its own words, that it has customers or sales (the sentence is quoted)
  if (p.stage === 'running' && p.kind !== 'crm') {
    const quote = runningSaid([p.about, p.does].filter(Boolean).join('\n'));
    if (quote) found.running = { quote };
  }
  // remember what was seen (a sale logged yesterday is still a sign today)
  const sticky = readSticky(id);
  let changed = false;
  for (const [k, v] of Object.entries(found)) {
    const old = sticky.kinds[k];
    if (!old || JSON.stringify(old) !== JSON.stringify(v)) { sticky.kinds[k] = { ...(old || {}), ...v, at: old?.at || Date.now() }; changed = true; }
  }
  if (changed) store.set(KEY_INCOME(id), sticky);
  const kinds = { ...sticky.kinds, ...found };
  const order = ['invoices', 'sales', 'store', 'regulars', 'said', 'running'];
  const why = order.filter(k => kinds[k]).map(k => whyText(k, kinds[k], cur)).filter(Boolean);
  return { making: why.length > 0, why };
}
function brainSays(id) {
  try {
    const raw = JSON.parse(localStorage.getItem('mc-brain') || 'null');
    const items = Array.isArray(raw?.items) ? raw.items : [];
    return items.some(r => r && r.businessId === id && (r.topic === 'money' || r.topic === 'customers') && saysMadeMoney(`${r.title || ''}. ${r.text || ''}`));
  } catch (e) { return false; }
}

/* ------------------------------------------------------------------ the one-time card: "You're making money. Let's make it official." */
const NUDGE_STATES = new Set(['done', 'later', 'shown', 'asked']);
const COME_BACK = 14 * DAY;
function readNudge(id) {
  const v = store.get(KEY_NUDGE(id), null);
  return v && typeof v === 'object' && NUDGE_STATES.has(v.state) ? v : null;
}
/**
 * registerNudge(profile = business.active()) → { show, state, why, country, making, sample }
 * state: 'new' (never shown) · 'shown' (seen, not answered) · 'later' / 'asked' (back after 14 days) · 'done' (registered).
 * show: there are signs of income and the person has not said it's registered or "Later" in the last 14 days.
 */
export function registerNudge(profile = business.active()) {
  const p = profile || {};
  const base = { show: false, state: 'new', why: [], country: countryOf(p), making: false, sample: !!p.sample };
  if (!p.id || p.blank) return base;
  const n = readNudge(p.id);
  const state = n?.state || 'new';
  const sig = incomeSignals(p);
  const out = { ...base, state, why: sig.why, making: sig.making };
  if (state === 'done') return out;
  if ((state === 'later' || state === 'asked') && Date.now() - (Number(n.at) || 0) < COME_BACK) return out;
  out.show = sig.making;
  return out;
}
/** Record what the person did with the card: 'done' (already registered) · 'later' (back in 14 days) · 'shown' (seen) ·
 *  'asked' ("Show me how": back in 14 days if still not registered). → the stored state */
export function setRegisterNudge(profile, state) {
  const p = typeof profile === 'string' ? { id: profile } : profile || {};
  if (!p.id || !NUDGE_STATES.has(state)) return null;
  const old = readNudge(p.id);
  if (state === 'shown') {
    if (old && old.state !== 'shown' && !((old.state === 'later' || old.state === 'asked') && Date.now() - (Number(old.at) || 0) >= COME_BACK)) return old.state;
    if (old?.state === 'shown') return 'shown';
  }
  store.set(KEY_NUDGE(p.id), { state, at: Date.now(), firstShown: old?.firstShown || (state === 'shown' ? Date.now() : undefined) });
  try { document.dispatchEvent(new CustomEvent('mc:advice', { detail: { type: 'register', id: p.id, state } })); } catch (e) {}
  return state;
}

/** The ready question "Show me how" asks Conroy. */
export function registerQuestion(profile = business.active()) {
  return t('How do I register my business in {country}? Show me the steps.', { country: countryName(countryOf(profile)) });
}
/** The registry's name for a card: "the Companies Office of Jamaica", or the kind of office when the app doesn't know. */
export function registryName(profile = business.active()) {
  const info = countryInfo(countryOf(profile));
  const name = info.registry?.name;
  if (!name) return t('your national business registry');
  // English reads "with the Companies Office of Jamaica"; names that stand alone ("Companies House") or start with
  // "your" keep no article. Other languages show the office's own name as written.
  return getLang() === 'en' && !/^(your\b|Companies House|Corporations Canada)/i.test(name) ? `the ${name}` : name;
}

/**
 * Conroy's local answer about registering (used when AI isn't available): kind, once, that country's offices and steps,
 * general guidance only. Every line is a whole sentence through t() (placeholders for the country and the offices), so
 * it reads in the app's language. → { text, links: [{ label, href, icon }] }
 */
export function registerAnswer(profile = business.active(), { making = null } = {}) {
  const code = countryOf(profile), info = countryInfo(code), country = countryName(code);
  const sig = making == null ? incomeSignals(profile) : { making, why: [] };
  const L = [];
  L.push(sig.making
    ? t("You're making money, so this is the right time to make it official. Registering protects you, lets you open a business bank account, and makes it easier to get paid by bigger customers.")
    : t('Good thinking. Registering protects you, lets you open a business bank account, and makes it easier to get paid by bigger customers.'));
  if (info.known) {
    L.push(`${t('In {country}:', { country })}\n\n${info.steps.map((st, i) => `${i + 1}. ${t(st)}`).join('\n')}`);
    const office = r => `${r.name}${r.url ? ` (${r.url})` : ''}`;
    const where = [info.registry && `- ${t('Registering: {office}', { office: office(info.registry) })}`,
      info.tax && `- ${t('Tax: {office}', { office: office(info.tax) })}`,
      `- ${t('The tax on sales there is called {tax}.', { tax: t(info.salesTax) })}`].filter(Boolean);
    L.push(where.join('\n'));
  } else {
    L.push(t("I don't have checked details for {country} yet, so I won't guess. Ask the national business registry in {country} (often called the companies registry) how to register a business name or a company, and the national tax authority for a tax number and when sales tax or VAT applies.", { country }));
  }
  L.push(t("Start with the simplest form (a business name or sole trader) unless you need a company. Keep every receipt and invoice from today; I'll keep them together for you."));
  L.push(t('General guidance, not legal advice. For legal decisions, speak to a lawyer.'));
  const links = [];
  if (info.registry?.url) links.push({ label: t('Open {office}', { office: shortOffice(info.registry.name) }), href: info.registry.url, icon: 'arrow-up-right', external: true });
  if (info.tax?.url) links.push({ label: t('Open {office}', { office: shortOffice(info.tax.name) }), href: info.tax.url, icon: 'arrow-up-right', external: true });
  return { text: L.join('\n\n'), links };
}

/**
 * Conroy's local answer about filing and paying tax (not registering): that country's tax office and link, the name of
 * its tax on sales, and the general-guidance line. It never states a date, a rate or a form. → { text, links }
 */
export function taxAnswer(profile = business.active()) {
  const code = countryOf(profile), info = countryInfo(code), country = countryName(code);
  const L = [], links = [];
  if (info.known && info.tax) {
    L.push(t('In {country}, you file and pay tax with {office}.', { country, office: `${info.tax.name}${info.tax.url ? ` (${info.tax.url})` : ''}` }));
    L.push(t('The tax on sales there is called {tax}.', { tax: t(info.salesTax) }) + (info.salesTaxNote ? ` ${t(info.salesTaxNote)}` : ''));
    if (info.tax.url) links.push({ label: t('Open {office}', { office: shortOffice(info.tax.name) }), href: info.tax.url, icon: 'arrow-up-right', external: true });
  } else if (info.known) {
    L.push(t('The tax on sales in {country} is called {tax}.', { country, tax: t(info.salesTax) }) + (info.salesTaxNote ? ` ${t(info.salesTaxNote)}` : ''));
    L.push(t("I don't have a checked tax office for {country}, so ask the national tax authority or an accountant how and when to file.", { country }));
  } else {
    L.push(t("I don't have checked details for {country} yet, so I won't guess dates or rates. Ask the national tax authority in {country} how and when to file, or ask an accountant.", { country }));
  }
  L.push(`- ${t('Keep every invoice, receipt and bill together, month by month. I keep them in one place for you.')}\n- ${t('Put the tax you collect aside in its own account, so it is there when it is due.')}\n- ${t('Before you file, check your totals for the period: sales, the tax you charged and what you spent.')}`);
  const office = info.tax ? shortOffice(info.tax.name) : t('the tax office');
  L.push(t("Check the dates and the rate with {office} or an accountant: I won't guess a deadline or a rate. This is general guidance, not tax advice.", { office }));
  return { text: L.join('\n\n'), links };
}

/** Conroy's local answer to "should I take a loan / buy a machine / rent a shop?": digital first, prove it, then spend. */
export function capitalAnswer() {
  return { text: [
    t("Before you borrow or rent anything, prove people will pay. Here's the low-cost way to start:"),
    [t('Sell it on WhatsApp, social media and your Storefront first: no shop rent.'),
      t('Take pre-orders and deposits, then buy only the stock that is already sold.'),
      t('Rent, borrow or share the equipment, or use a shared kitchen or space, until sales pay for your own.'),
      t('Borrow only after real sales show the machine or the shop will pay for itself.')].map((x, i) => `${i + 1}. ${x}`).join('\n'),
    t('Next, I’ll write the pre-order message, so you can test it this week.'),
  ].join('\n\n') };
}

/**
 * Conroy's local answer about Meet Conroy's own price: the Enterprise fact (the only plan price Conroy states), the team's
 * total when the business has a CRM (seats × US$25), and "I won't guess" for any other plan. org: { seats, monthly } | null
 */
export function planPriceAnswer(profile = business.active(), org = null) {
  const L = [t('Enterprise is US$25 per person a month, as many seats as you need.')];
  if (org && org.seats > 0) {
    L.push(org.seats === 1 ? t('Your team has 1 seat (you), so that is US$25 a month.')
      : t('Your team has {n} seats (you and everyone with access), so that is {n} × US$25 = {total} a month.', { n: org.seats, total: `US$${(org.seats * ENTERPRISE_SEAT_USD).toLocaleString('en-US')}` }));
    L.push(t('Adding a person adds a seat. [Owner to confirm: billed monthly; the owner counts as a seat]'));
  }
  L.push(t("I won't guess the price of any other plan. You can see yours in Account › Plan."));
  return { text: L.join('\n\n'), links: [{ label: t('Open Account'), href: '#account', icon: 'user' }, ...(org ? [{ label: t('Open CRM & Accounting'), href: '#crm', icon: 'org' }] : [])] };
}

/* ------------------------------------------------------------------ what a business sells, from the owner's words */
// "I want to start a candle business" → "candles" · "I bake cakes for weddings" → "cakes" · "I run a juice stall" → ''
// (a place, not a product: the draft then says [WHAT YOU SELL]). English only; anything unclear gives ''.
const LEAD_WANT = /^(?:(?:so|well|ok(?:ay)?|basically|hi|hello|yes)[,!.\s]+)*(?:(?:i|we|mi|wi)\s+(?:really\s+|just\s+)?(?:want|wanna|waan|wah|would like|'d like|’d like|plan|am planning|'m planning|’m planning|hope|am going|'m going|’m going|a go|going|gonna|did want)(?:\s+(?:to|fi))?\s+)?/i;
const LEAD_VERB = /^(?:(?:i|we|mi|wi)\s+(?:(?:am|are|'m|’m|a)\s+)?)?(?:start(?:ing)?|open(?:ing)?|launch(?:ing)?|run(?:ning)?|have|own|build(?:ing)?|set(?:ting)? up|begin|do(?:ing)?|make|making|mek|sell(?:ing)?|bake|baking|cook|cooking|offer(?:ing)?|got|grow(?:ing)?|fix(?:ing)?|repair(?:ing)?)\s+/i;
const PLACE = /\b(?:shop|store|stall|stand|salon|studio|kitchen|bakery|restaurant|caf[eé]|bar|truck|parlou?r|garage|spa|gym|farm|boutique|cookshop|barbershop|business|company|brand|venture|enterprise|agency|service|services|firm)$/i;
const MASS = /^(?:juice|food|coffee|tea|bread|jerk|fish|produce|clothing|jewel(?:le)?ry|art|hair|soup|ice cream|catering|cleaning|tutoring|photography|design|furniture|honey|seafood|meat|fruit|baking|landscaping|plumbing|laundry)$/i;
const plural = w => (/(?:s|x|sh|ch)$/i.test(w) ? w : /[^aeiou]y$/i.test(w) ? w.slice(0, -1) + 'ies' : w + 's');
export function productPhrase(text) {
  if (getLang() !== 'en' && !/^[\x00-\x7F’‘“”]*$/.test(String(text || ''))) return '';
  let s = String(text || '').replace(/\s+/g, ' ').trim()
    .split(/[.!?;:()\n]|,\s|\s(?:with|from|in|at|on|near|that|which|who|where|so|because|but|by|and i|and we|for my|for people|to people)\s/i)[0].trim();
  s = s.replace(LEAD_WANT, '');
  for (let i = 0; i < 2; i++) s = s.replace(LEAD_VERB, '');
  s = s.replace(/^(?:(?:a|an|the|my|our|mi|wi|some|own|little|small|likkle|new|tiny|home-?made)\s+)+/i, '').trim();
  if (!s || /\b(?:i|we|you|my|our|mi|wi|me|us)\b/i.test(s) || s.split(' ').length > 5 || s.length > 40 || !/^[a-z][a-z' &-]*$/i.test(s)) return '';
  const w = s.split(' ');
  // "candle business" → "candles"; "phone repair company" → "phone repairs"; "juice stall" (a place) → ''
  if (/^(?:business|company|brand|venture|enterprise|line)$/i.test(w[w.length - 1]) && w.length > 1) {
    const rest = w.slice(0, -1);
    if (PLACE.test(rest[rest.length - 1])) return '';
    const last = rest[rest.length - 1];
    rest[rest.length - 1] = MASS.test(rest.join(' ')) || MASS.test(last) ? last : plural(last);
    return rest.join(' ').toLowerCase();
  }
  if (PLACE.test(w[w.length - 1])) return '';
  return s.toLowerCase();
}
/** What the business sells, for a sales draft: the phrase Welcome saved, else one read from what it does, else ''. */
export function productOf(profile = business.active()) {
  const p = profile || {};
  if (typeof p.product === 'string') return p.product;
  return productPhrase(p.does || '');
}

const shortOffice = n => String(n).replace(/\s*\([^)]*\)\s*$/, '').replace(/^your\s+/i, '');

/* ------------------------------------------------------------------ Conroy's plan (R3.2 step 3: five actions + extras) */
// profile.plan = { actions: [{ id, do, result, status: 'todo'|'doing'|'done' }] (5), extras: [{ id, text, status }], madeAt }
// written by Welcome (business.update(id, { plan })), read by Home and Conroy. planOf() reads it safely: anything odd is
// skipped, a missing status reads 'todo', and each item keeps its index in the stored array (i) so a status change
// writes back to exactly that item without dropping fields another screen may have added.
export const PLAN_STATUS = Object.freeze(['todo', 'doing', 'done']);
export const NEXT_STATUS = Object.freeze({ todo: 'doing', doing: 'done', done: 'todo' });
/** → { actions: [{ id, i, do, result, status }], extras: [{ id, i, text, status }], madeAt } or null (no five-action plan). */
export function planOf(profile = business.active()) {
  const p = profile && profile.plan;
  if (!p || typeof p !== 'object' || !Array.isArray(p.actions)) return null;
  const st = s => (PLAN_STATUS.includes(s) ? s : 'todo');
  const actions = p.actions.map((x, i) => {
    const text = String((x && typeof x === 'object' ? (x.do ?? x.text) : x) ?? '').trim();
    return text ? { id: String((x && x.id) || `a${i + 1}`), i, do: text, result: String((x && x.result) || '').trim(), status: st(x && x.status) } : null;
  }).filter(Boolean).slice(0, 5);
  if (!actions.length) return null;
  const extras = (Array.isArray(p.extras) ? p.extras : []).map((x, i) => {
    const text = String((x && typeof x === 'object' ? (x.text ?? x.do) : x) ?? '').trim();
    return text ? { id: String((x && x.id) || `x${i + 1}`), i, text, status: st(x && x.status) } : null;
  }).filter(Boolean);
  return { actions, extras, madeAt: p.madeAt || null };
}
/**
 * The stored plan with one item's status changed: planPatch(profile, 'actions' | 'extras', i, status) → the patch for
 * business.update(id, { plan }) (arrays are replaced whole, so every other item and field is kept as stored).
 */
export function planPatch(profile, list, i, status) {
  const p = (profile && profile.plan) || {};
  const arr = Array.isArray(p[list]) ? p[list].slice() : [];
  if (!(i in arr) || !PLAN_STATUS.includes(status)) return null;
  const it = arr[i];
  arr[i] = it && typeof it === 'object' ? { ...it, status } : { id: `${list === 'actions' ? 'a' : 'x'}${i + 1}`, [list === 'actions' ? 'do' : 'text']: String(it), status };
  return { plan: { [list]: arr } };
}
/** The stored plan with one more extra ("Anything else you'd like me to do?"). → the patch for business.update, or null. */
export function planAddExtra(profile, text) {
  const s = String(text || '').trim();
  if (!s) return null;
  const p = (profile && profile.plan) || {};
  const extras = (Array.isArray(p.extras) ? p.extras : []).slice();
  extras.push({ id: `x${Date.now().toString(36)}`, text: s, status: 'todo' });
  return { plan: { extras } };
}
/** For a Conroy system prompt: the plan and where it stands (empty when the business has no five-action plan). */
export function planPrompt(profile = business.active()) {
  const plan = planOf(profile);
  if (!plan) return '';
  const word = { todo: 'to do', doing: 'doing', done: 'done' };
  const acts = plan.actions.map((a, n) => `${n + 1}. ${a.do}${a.result ? ` → ${a.result}` : ''} [${word[a.status]}]`).join(' ');
  const ex = plan.extras.length ? ` Also asked for: ${plan.extras.map(x => `${x.text} [${word[x.status]}]`).join('; ')}.` : '';
  return `CONROY'S PLAN: the five things you committed to do with them, for results. ${acts}${ex} Work through it with them: when they ask for help with one, do that action now (write the words, the post or the message), and suggest the next one that is not done.`;
}
