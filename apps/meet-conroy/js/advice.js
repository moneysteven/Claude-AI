// Meet Conroy · how Conroy advises (CHANGES 2026-12-12 §R3.3, §R3.5). Owned by the brain builder.
//
//   import { RULES, countryContext, incomeSignals, registerNudge, setRegisterNudge } from './advice.js';
//   RULES                          → the English instruction text every Conroy prompt starts from (chat, Welcome read, plans,
//                                    captions, Auto Post, Tools): digital first / little capital, a real salesperson, honesty,
//                                    register when the money comes, country-aware (not a lawyer), plans and prices, and a
//                                    website only ever as "a modern website" (docs/CHANGES-2026-12-17.md item 6)
//   RULE_PARTS                     → the same, one entry per rule { capital, sales, ask, honesty, register, country, portals,
//                                    plans, trading, website } (portals: on tax and government websites the person signs in and
//                                    presses Submit, never Conroy; pricing paper 2.3; trading: Meet Conroy doesn't include
//                                    trading help, and Conroy never gives trade tips or trades for anyone: the owner, 23 December 2026)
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
//   CRM_FACT · ENTERPRISE_FACT    → the only Meet Conroy plan prices Conroy may state (Part C, decided by the owner on
//                                    23 December 2026: docs/design-2026-12-23/pricing-crm-enterprise.md), built from the
//                                    constants (the CRM's in js/crm.js, Judy Enterprise's here), so no number is typed twice
//   ENTERPRISE_ORG_USD 400 · ENTERPRISE_PERSON_USD 25 · ENTERPRISE_MIN_PEOPLE 10 · ENTERPRISE_MAX_SELF_SERVE 300 ·
//   ENTERPRISE_SHARED_BASE_USD 100 · ENTERPRISE_SHARED_PER_PERSON_USD 10 · ENTERPRISE_SMALLEST_USD 650 · TEAM_SEAT_USD [50, 110]
//   planPriceAnswer(profile, bill, which, quote?, topic?) → Conroy's local answer about Meet Conroy's own price (no AI here)
//   planWhich(text, hasCrm) → 'sso' | 'cloud' | 'enterprise' | 'crm' | 'both' · planQuoteFrom(text) → { people, heads,
//                                    clientCompanies, named, team } | null (people counts the owner for the CRM: "me and 4
//                                    staff" → 5; heads is the number as said, for Judy Enterprise and Judy Team)
//   planTopic(text) → 'hours' | 'cloud' | 'questions' | 'storage' | 'sso' | 'yearly' | 'other' | null (the add-on,
//                                    single sign-on, yearly or unpriced plan a price question is about)
//   portalAnswer(profile?, text?)  → Conroy's local answer to "log in to TAJ for me": the person signs in and presses Submit
//   armAsk(text) / takeArmedAsk()  → an in-app tap arms "ask Conroy at once"; a link from outside only fills the box
//
// Nothing sensitive is stored: only the nudge's state per business ('mc-advice-register-<id>') and the kinds of income
// signal seen ('mc-advice-income-<id>'), so a sale logged yesterday still counts today.
import * as business from './business.js';
import { store } from './ui.js';
import { t, getLang } from './i18n.js';
import { DEMO, jmd, WHOP } from './data.js';
import { getCountry, countryInfo, countryNameEn, countryName, money, isCountry } from './country.js';
import * as crm from './crm.js';
import * as plans from './plans.js';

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

/* ------------------------------------------------------------------ plans and prices (R3.5; Part C, 23 December 2026) */
// Decided by the owner on 23 December 2026 ("Yes to all with the highest margin"): the CRM (its constants live in
// js/crm.js) and Judy Enterprise (here). English: these go to the Smart model and are never shown as they are.
export const ENTERPRISE_ORG_USD = 400, ENTERPRISE_PERSON_USD = 25, ENTERPRISE_MIN_PEOPLE = 10, ENTERPRISE_MAX_SELF_SERVE = 300;
export const ENTERPRISE_SHARED_BASE_USD = 100, ENTERPRISE_SHARED_PER_PERSON_USD = 10;
export const ENTERPRISE_YEARLY_OFF_PCT = 5;
export const ENTERPRISE_SMALLEST_USD = ENTERPRISE_ORG_USD + ENTERPRISE_PERSON_USD * ENTERPRISE_MIN_PEOPLE;   // 650
export const TEAM_SEAT_USD = Object.freeze([50, 110]);
export const TEAM_MIN_SEATS = 2, TEAM_MAX_SEATS = 150;                      // Judy Team: 2 to 150 people (content/plans.json)
const US = n => `US$${Number(n).toLocaleString('en-US')}`;
const AL = crm.ALLOWANCE;
export const CRM_FACT = `The CRM (CRM & Accounting) is ${US(crm.BUSINESS_BEFORE_CLOUD_USD)} a month for the business until the cloud computer opens: the `
  + `owner is the first person, any number of departments, and ${AL.business.questions} Smart assistant questions and ${AL.business.gb} GB a month, shared. When the `
  + `cloud computer opens it becomes ${US(crm.BUSINESS_USD)} a month with ${AL.business.hours} cloud computer hours, from each customer's first renewal after it `
  + `opens, with 30 days' notice. Each extra person is ${US(crm.EXTRA_PERSON_USD)} a month (adds ${AL.person.questions} questions and ${AL.person.gb} GB). Accountants and bookkeepers `
  + `add ${US(crm.CLIENT_BLOCK_USD)} a month for each ${crm.CLIENT_BLOCK_SIZE} active client companies, rounded up (adds ${AL.block.questions} questions and ${AL.block.gb} GB, and ${AL.block.hours} cloud computer hours `
  + `once it opens). Extras: ${crm.PACKS.questions} more questions ${US(crm.QUESTIONS_PACK_USD)}, ${crm.PACKS.gb} GB more storage ${US(crm.STORAGE_PACK_USD)} a month, ${crm.PACKS.hours} more cloud computer hours ${US(crm.HOURS_PACK_USD)} `
  + `once it opens, inside a monthly limit for extras of ${US(crm.EXTRAS_LIMIT_USD)} unless the owner changes it. Billed monthly in US dollars `
  + `through Whop. The cloud computer and client company folders are not open yet`;
export const ENTERPRISE_FACT = `Judy Enterprise is ${US(ENTERPRISE_ORG_USD)} a month for the organisation plus ${US(ENTERPRISE_PERSON_USD)} a month for each person, `
  + `for ${ENTERPRISE_MIN_PEOPLE} to ${ENTERPRISE_MAX_SELF_SERVE} people (the smallest bill is ${US(ENTERPRISE_SMALLEST_USD)} a month for ${ENTERPRISE_MIN_PEOPLE} people; above ${ENTERPRISE_MAX_SELF_SERVE} people they talk to us first). It `
  + `includes all of Meet Conroy and the CRM for everyone, and ${US(ENTERPRISE_SHARED_BASE_USD)} of shared use a month plus ${US(ENTERPRISE_SHARED_PER_PERSON_USD)} for each person, at `
  + `Enterprise rates. Use beyond that is paid ahead, inside a monthly spend limit the organisation must set. Yearly by invoice at ${ENTERPRISE_YEARLY_OFF_PCT}% off after three monthly payments. Single sign-on and directory sync are not available yet. Judy Team `
  + `is unchanged at ${US(TEAM_SEAT_USD[0])} or ${US(TEAM_SEAT_USD[1])} a seat a month, without the CRM; on an Enterprise bill a Team seat can take the place `
  + `of a person's ${US(ENTERPRISE_PERSON_USD)}, at Team's monthly price, and it counts toward the ${ENTERPRISE_MIN_PEOPLE} people. With fewer than ${ENTERPRISE_MIN_PEOPLE} people, say Judy Enterprise starts at ${ENTERPRISE_MIN_PEOPLE} people and the smallest bill is `
  + `${US(ENTERPRISE_SMALLEST_USD)} a month, never quote a smaller Enterprise total, and give the Judy Team or CRM price for their number instead`;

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
  // the person drives the cloud computer (pricing paper 2.3, decided 23 December 2026; content/plans.json cloud-computer)
  portals: 'PORTALS: On government and tax websites (for example Tax Administration Jamaica), the person signs in with their own login, answers any text check or one-time code, uploads, checks every figure and presses Submit, and pays from their own bank or device or at a tax office. Conroy never signs in, never types or asks for a password, never presses Submit, File or Pay, and never sees the cloud computer\'s screen; he prepares the figures and a numbered checklist (the filing pack comes when the cloud computer opens, and it is not open yet). An accountant uses their own login, never a client\'s password.',
  // the individual plans, the Storefront on every plan except the CRM and Judy Enterprise as the biggest plan come from
  // content/plans.json (js/plans.js INDIVIDUAL_FACT; the owner's answers of 23 December 2026); Judy Team's seats from the
  // build plan's section 5.2 (js/plans.js TEAM_FACT, filled in on 23 December 2026)
  plans: `PLANS: ${CRM_FACT}. ${ENTERPRISE_FACT}. ${plans.INDIVIDUAL_FACT}. ${plans.TEAM_FACT ? `${plans.TEAM_FACT}. ` : ''}Never make up any other Meet Conroy plan price or usage number. Never say or suggest that the cloud computer, its hours, client company folders or single sign-on can be used today. On a Storefront and with payment links the Meet Conroy seller fee is ${WHOP.feePct}% of each sale and the smallest product price is US$${WHOP.minPriceUSD}. Whop's own processing fee comes off each payment as well: ${WHOP.processingFee}. Whop sets that fee and can change it. When you work out what a seller receives, take off only the Meet Conroy fee and say it is before Whop's processing fee.`,
  // the owner, 23 December 2026 ("Okay, I'm choosing #3, leave it out"): the trading guide is removed completely and is
  // on no plan; the safety rule stays, on every route (planFeatureAsk / tradingAsk answer the same offline)
  trading: 'TRADING: Meet Conroy doesn\'t include trading help. When someone asks about trading on a market (forex, CFDs, stocks, crypto, IC Markets, TradingView and the like), say in one short line that Meet Conroy doesn\'t include trading help, with no link and no plan. Never give trade tips, signals or predictions, never tell anyone to open a trading account or to buy or sell on the financial markets, and never watch or place trades for anyone, by any means (chat, voice, the browser or the cloud computer). Ordinary business words are not this: a business trading under a name, trading hours, a trade licence, a trader at the market.',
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
export function capitalAnswer(profile = business.active()) {
  return { text: [
    t("Before you borrow or rent anything, prove people will pay. Here's the low-cost way to start:"),
    // a CRM-only business has no Storefront (the owner, 23 December 2026)
    [plans.hasStorefront(profile) ? t('Sell it on WhatsApp, social media and your Storefront first: no shop rent.') : t('Sell it on WhatsApp and social media first: no shop rent.'),
      t('Take pre-orders and deposits, then buy only the stock that is already sold.'),
      t('Rent, borrow or share the equipment, or use a shared kitchen or space, until sales pay for your own.'),
      t('Borrow only after real sales show the machine or the shop will pay for itself.')].map((x, i) => `${i + 1}. ${x}`).join('\n'),
    t('Next, I’ll write the pre-order message, so you can test it this week.'),
  ].join('\n\n') };
}

/** Which plan a price question is about: 'sso' (single sign-on or directory sync: not available yet), 'cloud' (the
 *  cloud computer or its hours: not open yet), 'enterprise' (it names Enterprise, Judy or an organisation, or a team plan
 *  when the business has no CRM: a CRM business's "team plan" is its CRM, review F1), 'crm' (it names the CRM, or the
 *  business has a CRM), else 'both'. text: the message, any case. */
export function planWhich(text = '', hasCrm = false) {
  const tx = ` ${String(text).toLowerCase()} `;
  if (/\b(?:single sign-?on|sso|directory sync)\b/.test(tx)) return 'sso';
  if (/\bcloud (?:computers?|hours?)\b/.test(tx)) return 'cloud';
  if (/\b(?:enterprise|judy|organi[sz]ations?)\b/.test(tx)) return 'enterprise';
  if (/\bteam plans?\b/.test(tx) && !hasCrm) return 'enterprise';
  if (/\bcrm\b/.test(tx) || hasCrm) return 'crm';
  return 'both';
}
/** What else a plan price question is about (review F4): 'hours' (cloud computer hours), 'cloud' (the cloud computer),
 *  'questions' (more Smart assistant questions), 'storage' (more storage), 'sso' (single sign-on or directory sync),
 *  'individual' (it names one of the four individual plans: Teeny Plan, Javell Plan, Sanja Plan or Steven Plan, also as
 *  "Teenie", "Saundra" or the dictated "Java plan"; js/plans.js planFromText), 'yearly' (paying for a year), 'other' (a
 *  plan Meet Conroy does not have: plan v2's retired Core Medium, Core Large and Per User), or null. Only the topic:
 *  adviceIntent decides whether the message is a price question at all. */
export function planTopic(text = '') {
  const tx = ` ${String(text).toLowerCase().replace(/[’`]/g, "'")} `;
  if (/\b(?:single sign-?on|sso|directory sync)\b/.test(tx)) return 'sso';
  if (/\bcloud (?:computer )?hours?\b|\bhours? (?:of|on|for|with) (?:the )?cloud computer\b/.test(tx)) return 'hours';
  if (/\bcloud computers?\b/.test(tx)) return 'cloud';
  if (/\b(?:\d+\s+)?more\s+(?:smart\s+(?:assistant\s+)?)?questions\b|\bquestions?\s+(?:pack|top-?up)\b/.test(tx)) return 'questions';
  if (/\bmore\s+storage\b|\b\d+\s?gb\b|\bstorage\s+(?:pack|top-?up)\b/.test(tx)) return 'storage';
  if (plans.planFromText(tx)) return 'individual';
  if (/\b(?:yearly|annually|annual|per year|a year|by the year|for (?:the |a )?(?:whole |full )?year|whole year|12 months)\b/.test(tx)) return 'yearly';
  if (/\b(?:core medium|core large|per user)\s+plan\b/.test(tx)) return 'other';
  return null;
}
/** "How much is the CRM for 5 people?" → { people: 5, clientCompanies: 0 }; "… 3 people and 25 client companies" → both;
 *  null when the message names no number of people or client companies. people always counts the owner (the first
 *  person, in the business price): "5 people" and "5 people including me" are 5; "me and 4 staff", "my 4 employees and
 *  me", "4 staff" (staff, workers, employees, team members work for the owner) and "3 extra people" are the owner + N;
 *  "my team of 14" and "a 14-person team" are 14 (review F6). heads is the number as said (+1 for "and me"), for Judy
 *  Enterprise and Judy Team, where everyone is a person on the bill ("our organisation has 8 staff" → 8). Clients count
 *  as client companies only from an accountant or bookkeeper ("I'm an accountant with 25 clients" → 25; a salon's "40
 *  clients" are its customers). team: the message names Judy Team. */
export function planQuoteFrom(text = '') {
  const tx = ` ${String(text).toLowerCase().replace(/(\d),(\d{3})\b/g, '$1$2').replace(/[’`]/g, "'")} `;
  const p = tx.match(/\b(\d{1,4})\s+(extra\s+)?(people|persons?|users|staff(?:\s+members)?|workers|employees|team\s+members)\b/);
  const tm = p ? null : tx.match(/\bteam\s+of\s+(\d{1,4})\b|\b(\d{1,4})[- ](?:person|people|member)\s+(?:team|firm|office|company|business)\b/);
  const books = /\b(?:accountants?|bookkeep\w*|keep (?:the )?books|books for|accounting (?:firm|practice|office))\b/.test(tx);
  const c = tx.match(/\b(\d{1,4})\s+client compan(?:y|ies)\b/) || (books ? tx.match(/\b(\d{1,4})\s+(?:clients?|compan(?:y|ies))\b/) : null);
  if (!p && !tm && !c) return null;
  let people = 1, heads = 1;
  if (p) {
    const n = Number(p[1]);
    const inclMe = /\b(?:including|counting)\s+(?:me|myself)\b|\b(?:me|myself)\s+included\b/.test(tx);
    const andMe = /\b(?:me|myself)\s+(?:and|plus)\b|\b(?:and|plus)\s+(?:me|myself)\b|\bme\s*\+|\+\s*me\b/.test(tx);
    const theirs = !!p[2] || !/^(?:people|persons?|users)$/.test(p[3]);     // extra people, staff, workers, employees, team members
    people = n + (!inclMe && (theirs || andMe) ? 1 : 0);
    heads = n + (!inclMe && andMe ? 1 : 0);
  } else if (tm) people = heads = Number(tm[1] || tm[2]);
  people = Math.max(1, Math.min(9999, people)); heads = Math.max(1, Math.min(9999, heads));
  return { people, heads, clientCompanies: c ? Math.min(crm.MAX_CLIENT_COMPANIES, Number(c[1])) : 0, named: !!(p || tm), team: /\bjudy team\b/.test(tx) };
}

/* ------------------------------------------------------------------ the plans, from content/plans.json (js/plans.js) */
// The owner's answers of 23 December 2026 (docs/OWNER-ANSWERS-2026-12-23-plans-storefront-browserbase.md): the plan names
// stay Teeny Plan, Javell Plan, Sanja Plan and Steven Plan, then Judy Team and Judy Enterprise; the CRM plan does not
// include the Storefront; Judy Enterprise is the biggest plan, with every feature of the other plans. Plan names are
// proper nouns, shown as written in every language; the CRM's plan is called by its screen name, CRM & Accounting.
const planName = p => (p.id === 'crm' ? t('CRM & Accounting') : p.name);
/** A plan's monthly price as Conroy says it (the CRM: its business price before or after the cloud computer opens). */
const planUSD = p => US(p.id === 'crm' ? crm.businessUSD() : p.price.amount);
/** ['Teeny Plan', 'Javell Plan', 'Judy Enterprise'] → "Teeny Plan, Javell Plan and Judy Enterprise" in the app's
 *  language (Intl.ListFormat where the browser has the language; else the commas and the app's own "and"). */
export function listOf(names = []) {
  const lang = getLang();
  try {
    if (typeof Intl !== 'undefined' && Intl.ListFormat && Intl.ListFormat.supportedLocalesOf([lang]).length) return new Intl.ListFormat(lang, { style: 'long', type: 'conjunction' }).format(names);
  } catch (e) { /* the fallback below */ }
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${t('and')} ${names[names.length - 1]}`;
}
/** A count (messages a month) in the app's language with Latin digits: "2,000" in English, "2.000" in German, "2 000" in
 *  French (review W-05: never "2,000" where the comma is the decimal mark); en-US where the browser lacks the language. */
const count = n => {
  const lang = getLang();
  try { if (typeof Intl !== 'undefined' && Intl.NumberFormat.supportedLocalesOf([lang]).length) return new Intl.NumberFormat(lang, { numberingSystem: 'latn' }).format(Number(n) || 0); } catch (e) { /* below */ }
  return Number(n || 0).toLocaleString('en-US');
};
/** "For 12 people, Judy Team is 12 × US$50 = US$600 a month, or 12 × US$110 = US$1,320 a month, without the CRM." (the
 *  price answers where no "Judy Team doesn't include the CRM" line follows) */
const teamQuoteLine = n => t('For {n} people, Judy Team is {n} × {standard} = {total} a month, or {n} × {premium} = {premiumTotal} a month, without the CRM.',
  { n, standard: US(TEAM_SEAT_USD[0]), premium: US(TEAM_SEAT_USD[1]), total: US(n * TEAM_SEAT_USD[0]), premiumTotal: US(n * TEAM_SEAT_USD[1]) });
/** Judy Team's own answers, where the CRM line comes next (review W2: the CRM said once; each total names its seats):
 *  "For 8 people, that is 8 × US$50 = US$400 a month on Standard seats, or 8 × US$110 = US$880 a month on Premium seats." */
const teamCountLine = n => t('For {n} people, that is {n} × {standard} = {total} a month on Standard seats, or {n} × {premium} = {premiumTotal} a month on Premium seats.',
  { n, standard: US(TEAM_SEAT_USD[0]), premium: US(TEAM_SEAT_USD[1]), total: US(n * TEAM_SEAT_USD[0]), premiumTotal: US(n * TEAM_SEAT_USD[1]) });
/** Judy Enterprise's price line, as Conroy says it everywhere. */
const enterpriseLine = () => t('Judy Enterprise is {org} a month for your organisation, plus {person} a month for each person, from 10 people. The smallest bill is {smallest} a month.',
  { org: US(ENTERPRISE_ORG_USD), person: US(ENTERPRISE_PERSON_USD), smallest: US(ENTERPRISE_SMALLEST_USD) });
/** Judy Enterprise for the number of people said (review F3 of the Conroy review): never an Enterprise total below the
 *  smallest bill (under 10 people, Judy Team and the CRM for their number instead); above 300, talk to us first. */
const enterpriseQuoteLine = n => {
  const SEAT = { standard: US(TEAM_SEAT_USD[0]), premium: US(TEAM_SEAT_USD[1]) };
  if (n < ENTERPRISE_MIN_PEOPLE) {
    if (n < TEAM_MIN_SEATS) return t('Judy Enterprise starts at {min} people. For 1 person, the CRM is {total} a month.', { min: ENTERPRISE_MIN_PEOPLE, total: US(crm.billFor({ people: 1 }).total) });
    const b = crm.billFor({ people: n });
    return t('Judy Enterprise starts at {min} people. For {n} people, Judy Team is {standard} or {premium} a seat a month, and the CRM is {calc} = {total} a month.',
      { min: ENTERPRISE_MIN_PEOPLE, n, ...SEAT, calc: crm.calcText(b), total: US(b.total) });
  }
  if (n > ENTERPRISE_MAX_SELF_SERVE) return t('For {n} people, talk to us first. You can sign up on your own for up to {max} people.', { n: n.toLocaleString('en-US'), max: ENTERPRISE_MAX_SELF_SERVE });
  return t('For {n} people, that is {org} + {n} × {person} = {total} a month, with {shared} of shared use.', { n, org: US(ENTERPRISE_ORG_USD), person: US(ENTERPRISE_PERSON_USD),
    total: US(ENTERPRISE_ORG_USD + n * ENTERPRISE_PERSON_USD), shared: US(ENTERPRISE_SHARED_BASE_USD + n * ENTERPRISE_SHARED_PER_PERSON_USD) });
};
/** Judy Team seats on a Judy Enterprise bill (pricing paper decision 10, 23 December 2026; review F5). */
const teamOnEnterpriseLine = () => t("On a Judy Enterprise bill, a Judy Team seat can take the place of a person's {person}, at Judy Team's monthly price, and it counts toward the {min} people Judy Enterprise starts at.",
  { person: US(ENTERPRISE_PERSON_USD), min: ENTERPRISE_MIN_PEOPLE });
/** Judy Team's two seat prices and its size, without the CRM (the plans list and the comparison with Judy Enterprise). */
const teamListLine = () => t('Judy Team is {standard} or {premium} a seat a month, for {min} to {max} people, without the CRM.',
  { standard: US(TEAM_SEAT_USD[0]), premium: US(TEAM_SEAT_USD[1]), min: TEAM_MIN_SEATS, max: TEAM_MAX_SEATS });
/** More people than Judy Team takes (build plan 5.2: up to 150 seats; review F1): Judy Enterprise instead. */
const teamCapLine = n => t('Judy Team goes up to {max} people. For {n} people, the plan is Judy Enterprise, which gives each person Meet Conroy and the CRM.',
  { max: TEAM_MAX_SEATS, n: Number(n).toLocaleString('en-US') });
/** Judy Team and Judy Enterprise named together ("Judy Team or Judy Enterprise?", "Can a Judy Team seat be on a Judy
 *  Enterprise bill?"; review F5, F9): both plans, the totals for the people said, and Team seats on an Enterprise bill. */
const NAMES_BOTH = tx => /\bjudy\s+team\b/.test(tx) && /\benterprise\b/.test(tx);
/** A plan name and its price kept on one line ("Teeny Plan US$25", with no-break spaces). */
const together = s => String(s).replace(/ /g, '\u00A0');
/** "The plans for one business owner, a month each: Teeny Plan US$25, Javell Plan US$50, Sanja Plan US$110, and Steven Plan
 *  US$230." (the app's own list words, Intl.ListFormat: review W-10) */
const individualLine = () => t('The plans for one business owner, a month each: {list}.', { list: listOf(plans.INDIVIDUAL.map(p => together(`${p.name} ${US(p.price.amount)}`))) });
/** The CRM's price line (the business, each extra person, each 10 client companies), as Conroy says it everywhere. */
const crmPriceLine = () => t('The CRM is {business} a month for your business, and that includes you. Each extra person is {extra} a month. Accountants and bookkeepers add {block} a month for each 10 client companies.',
  { business: US(crm.businessUSD()), extra: US(crm.EXTRA_PERSON_USD), block: US(crm.CLIENT_BLOCK_USD) });
/** Before the cloud computer opens: the CRM's price once it opens (US$39), with 30 days' notice. */
const cloudOpensLine = () => t("When the cloud computer opens, your business price becomes {after} a month, with 3 hours of it included. You get 30 days' notice first.", { after: US(crm.BUSINESS_USD) });
/** "In this preview, …" for a preview-only feature (content/plans.json previewNote, the same words; tools/qa-plans.js
 *  checks they match). Each is a whole sentence in t(), so every language gets it. */
const PREVIEW_NOTE = {
  autopost: () => t('In this preview, nothing is really posted.'),
  storefront: () => t("In this preview, you can set up products, but it can't take payments yet."),
  crm: () => t("In this preview, everything stays on this device, and the real app's server will enforce who sees what."),
  seats: () => t('In this preview, nothing is charged; billing runs in the real app.'),
  'run-my-business': () => t('In this preview, it uses sample data only, and nothing is connected.'),
  'week-check': () => t('In this preview, it uses the sample week or a week you type; calendars connect in the real app.'),
  'handoffs-board': () => t('In this preview, the board is kept on this device.'),
  'next-week-plan': () => t('In this preview, “Book my week” waits for the real app.'),
  'show-me-once': () => t('In this preview, the Quick guide is made on this device.'),
  'give-to-conroy': () => t('In this preview, the test run sends nothing; turning it on is in the real app.'),
  'give-to-person': () => t('In this preview, the task goes into the CRM on this device.'),
  departments: () => t("In this preview, the results are a sample, and ready jobs open Conroy's question card."),
  'weekly-results': () => t('In this preview, the results are a sample.'),
  'numbers-page': () => t('In this preview, the numbers are a sample.'),
  'month-quarter': () => t('In this preview, the PDFs are samples.'),
};
/** The preview note of a preview-only feature, in the app's language, or ''. */
export const previewNoteFor = id => (PREVIEW_NOTE[id] ? PREVIEW_NOTE[id]() : '');
/** Conroy's local answer about one individual plan (topic 'individual'): its price, messages, My Employee and yearly. */
function individualAnswer(id) {
  const p = plans.planById(id); if (!p) return [];
  const a = p.allowances || {}, next = plans.INDIVIDUAL.find(x => x.rank > p.rank && (x.allowances || {}).myEmployeeHours);
  const v = { plan: p.name, price: US(p.price.amount), messages: count(a.messages || 0), x: p.x || '', hours: a.myEmployeeHours || 0,
    next: next ? next.name : '', month: p.yearly && p.yearly.offered ? US(p.yearly.perMonth) : '', year: p.yearly && p.yearly.offered ? US(p.yearly.perYear) : '' };
  return [p.x ? t('{plan} is {price} a month, with {messages} messages a month ({x}).', v) : t('{plan} is {price} a month, with {messages} messages a month.', v),
    v.hours ? t("It has {hours} hours a month of My Employee live work on the cloud computer browser. That isn't ready yet: it's planned for the real app.", v)
      : next ? t('It has My Employee drafts. Live work starts on {next}.', v) : '',
    p.yearly && p.yearly.offered ? t('Paid yearly, it is {month} a month, or {year} for the year.', v) : t('{plan} is monthly only.', v),
  ].filter(Boolean);
}

/**
 * Conroy's local answer about Meet Conroy's own price (no AI here): only the decided facts (Part C, 23 December 2026),
 * every amount from the constants. bill: crm.bill(org) or null; which: planWhich(); quote: planQuoteFrom() or null (the
 * people and client companies the message names); topic: planTopic() (cloud computer hours, more questions or storage,
 * yearly, an individual plan by name, or a plan Meet Conroy does not have; review F4). text: the message (which
 * individual plan it names). Never a price for any other plan, never the cloud computer, client company folders or
 * single sign-on as usable today.
 */
export function planPriceAnswer(profile = business.active(), bill = null, which = 'both', quote = null, topic = null, text = '') {
  const L = [];
  const crmLine = crmPriceLine, entLine = enterpriseLine;
  // "For 5 people (you and 4 more), that is US$35 + 4 × US$14 = US$91 a month." (the people the message names, the owner
  // always among them and said so: "me and 4 staff" and "5 people" are both 5)
  const quoteLine = q => {
    const b = crm.billFor({ people: q.people, clientCompanies: q.clientCompanies });
    const v = { n: q.people, others: q.people - 1, c: q.clientCompanies.toLocaleString('en-US'), calc: crm.calcText(b), total: US(b.total) };
    if (q.clientCompanies) return q.people === 1 ? t('For 1 person and {c} client companies, that is {calc} = {total} a month.', v) : t('For {n} people (you and {others} more) and {c} client companies, that is {calc} = {total} a month.', v);
    return q.people === 1 ? t('For 1 person, that is {total} a month.', v) : t('For {n} people (you and {others} more), that is {calc} = {total} a month.', v);
  };
  // "Your CRM has 5 people, so that is US$35 + 4 × US$14 = US$91 a month." (the business's own CRM: the people with a name)
  const ownLine = b => {
    const v = { n: b.people, c: b.clientCompanies.toLocaleString('en-US'), calc: crm.calcText(b), total: US(b.total) };
    if (b.clientCompanies) return b.people === 1 ? t('Your CRM has 1 person (you) and {c} client companies, so that is {calc} = {total} a month.', v) : t('Your CRM has {n} people and {c} client companies, so that is {calc} = {total} a month.', v);
    return b.people === 1 ? t('Your CRM has 1 person (you), so that is {total} a month.', v) : t('Your CRM has {n} people, so that is {calc} = {total} a month.', v);
  };
  // client company folders are 'coming' (content/plans.json; pricing paper 1.4): a total that counts them says so (review F8)
  let cc = false;
  const pushQuote = q => { L.push(quoteLine(q)); if (q.clientCompanies) cc = true; };
  const pushOwn = b => { L.push(ownLine(b)); if (b.clientCompanies) cc = true; };
  const ccNote = () => { if (cc) L.push(t('Client company folders are not open yet. This is what they will cost when they open.')); cc = false; };
  // Judy Enterprise and Judy Team for the number of people the message names, as said (review F3); never an Enterprise
  // total below the smallest bill: under 10 people, Judy Team and the CRM for their number instead (enterpriseQuoteLine)
  const SEAT = { standard: US(TEAM_SEAT_USD[0]), premium: US(TEAM_SEAT_USD[1]) };
  const entQuote = enterpriseQuoteLine, teamQuote = teamQuoteLine;
  const links = [{ label: t('Open Account'), href: '#account', icon: 'user' }, ...(bill ? [{ label: t('Open CRM & Accounting'), href: '#crm', icon: 'org' }] : [])];
  // an individual plan by name (Teeny Plan, Javell Plan, Sanja Plan, Steven Plan; the dictated "Java plan" is Javell
  // Plan): its price from content/plans.json, then the other individual plans
  if (topic === 'individual') {
    const id = plans.planFromText(text);
    const own = individualAnswer(id);
    if (own.length) return { text: [...own, individualLine(), t('You can see your own plan in Account › Plan.')].join('\n\n'), links };
  }
  // a plan Meet Conroy does not have (plan v2's retired Core Medium, Core Large and Per User): no price for it, never a
  // guess; the plans it does have instead
  if (topic === 'other') return { text: [t("Meet Conroy doesn't have a plan by that name, so I won't guess a price."), individualLine(), crmLine(), entLine()].join('\n\n'), links };
  // yearly (review F4): the CRM is monthly for now; Judy Enterprise yearly by invoice after three monthly payments
  if (topic === 'yearly') {
    if (which !== 'enterprise') L.push(t('The CRM is billed monthly for now.'));
    if (which === 'enterprise' || which === 'both') L.push(t('Judy Enterprise can be paid yearly by invoice at {off}% off, after three monthly payments.', { off: ENTERPRISE_YEARLY_OFF_PCT }));
  }
  if ((topic === 'questions' || topic === 'storage') && which !== 'sso') {
    // the CRM's extras (the only add-on prices decided), inside the monthly limit for extras
    L.push(topic === 'questions' ? t('On the CRM, 200 more Smart assistant questions are {price}, until your next bill.', { price: US(crm.QUESTIONS_PACK_USD) })
      : t('On the CRM, 10 GB more storage is {price} a month.', { price: US(crm.STORAGE_PACK_USD) }),
      t('Extras stop at your monthly limit for extras: {limit} unless you change it.', { limit: US(crm.EXTRAS_LIMIT_USD) }), crmLine());
  } else if (which === 'sso') {
    // single sign-on and directory sync: not available yet, so no price (ENTERPRISE_FACT); then the Enterprise price
    L.push(t("Single sign-on and directory sync are not available yet, so you can't buy them today. They are planned for Judy Enterprise."), entLine());
  } else if (which === 'cloud') {
    // the cloud computer comes only with the CRM; before it opens, what it will include and cost (never usable today)
    if (crm.cloudOpen()) L.push(crmLine(), crm.priceWords().allowance, t('10 more cloud computer hours: {price}', { price: US(crm.HOURS_PACK_USD) }));
    else if (topic === 'hours') {
      // "How much are extra cloud computer hours?": none to buy today
      L.push(t("The cloud computer isn't open yet, so there are no hours to buy today. When it opens, the CRM comes with 3 hours a month, and 10 more hours are {price}.", { price: US(crm.HOURS_PACK_USD) }), crmLine());
    } else {
      L.push(t('The cloud computer for tax websites is not open yet. It comes only with the CRM.'), crmLine(),
        t('When the cloud computer opens, your plan includes 3 hours a month, shared by your team, and each 10 client companies add 5 more. 10 more hours: {price}.', { price: US(crm.HOURS_PACK_USD) }));
    }
    if (quote) pushQuote(quote);
    ccNote();
    if (!crm.cloudOpen()) L.push(cloudOpensLine());
  } else if (which === 'enterprise') {
    const n = quote && quote.named ? quote.heads : 0, inRange = n >= ENTERPRISE_MIN_PEOPLE && n <= ENTERPRISE_MAX_SELF_SERVE;
    if (n && quote.team && n >= TEAM_MIN_SEATS && n <= TEAM_MAX_SEATS) L.push(teamQuote(n));
    L.push(entLine());
    if (n) L.push(entQuote(n));
    if (!n || n >= ENTERPRISE_MIN_PEOPLE) L.push(t('Each month comes with {base} of shared use plus {each} for each person, for all of Meet Conroy and the CRM. After that, you pay ahead, inside a monthly limit you set.', { base: US(ENTERPRISE_SHARED_BASE_USD), each: US(ENTERPRISE_SHARED_PER_PERSON_USD) }));
    if (!n || inRange) L.push(t('It is for 10 to 300 people. Above 300, talk to us first.'));
    if (!n || n >= ENTERPRISE_MIN_PEOPLE) L.push(t('Judy Team stays at {standard} or {premium} a seat a month, without the CRM.', SEAT));
    // Judy Team named with Judy Enterprise: a Team seat on an Enterprise bill (pricing paper decision 10; review F5)
    if (NAMES_BOTH(String(text).toLowerCase())) L.push(teamOnEnterpriseLine());
  } else if (which === 'crm') {
    L.push(crmLine());
    if (quote) pushQuote(quote);
    if (bill && (!quote || quote.people !== bill.people || quote.clientCompanies !== bill.clientCompanies)) pushOwn(bill);
    ccNote();
    if (bill && bill.open) L.push(t('Places waiting for a name are not billed. When everyone has joined, it will be {total} a month.', { total: US(bill.planned) }));
    L.push(t('Your departments share the questions and storage, and everyone signs in as themselves.'));
    if (!crm.cloudOpen()) L.push(cloudOpensLine());
    // "How much is the team plan?" on a business with a CRM: its CRM first, then Judy Team, the plan with "Team" in its
    // name, each person with their own Conroy (review F9)
    if (/\bteam plans?\b/.test(String(text).toLowerCase())) L.push(teamListLine());
  } else {
    L.push(crmLine());
    if (quote) pushQuote(quote);
    ccNote();
    if (!crm.cloudOpen()) L.push(cloudOpensLine());
    L.push(entLine());
    if (!quote) L.push(individualLine());
  }
  L.push(t("I won't guess the price of any other plan. You can see yours in Account › Plan."));
  return { text: L.join('\n\n'), links };
}

/**
 * "Which plan has the Storefront?", "Which plan has the cloud computer browser?", "Does my plan include invoices?",
 * "What's the biggest plan?" (the owner's answers of 23 December 2026) → { kind: 'feature', id } (a feature id from
 * content/plans.json) | { kind: 'biggest' } | { kind: 'list' } ("What plans are there?", "How much are the plans?") |
 * { kind: 'judy-team', id, n, people, price, topic? } ("What does Judy Team include?", "How much is Judy Team for 12
 * people?", "Does Judy Team have the Storefront?": id is the feature it names or null, n the number of people said or 0
 * (as said), people the same with the owner counted (for the CRM), price true for a price question, topic 'storage'
 * for "How much storage does Judy Team have?": an amount, not a price) | { kind: 'team', n, people } ("Which plan is
 * for my team?", "Can my staff each have Conroy?") | { kind: 'team-vs-enterprise', n } ("Judy Team or Judy
 * Enterprise?", "Compare Judy Team and Judy Enterprise", "Can a Judy Team seat be on a Judy Enterprise bill?") |
 * { kind: 'trading' } (tradingAsk below: a clear question about trading on a market, a plan question or not: "Is the
 * trading guide on all the plans?", "Does Meet Conroy help with forex trading?", "Which plan has IC Markets?") | null.
 * Only a question about which plan has something: "How much is the CRM?" stays a price question (adviceIntent) and
 * "Open my Storefront" is not a plan question. A plain price question naming both Judy Team and Judy Enterprise stays
 * the price answer. text: the message, any case.
 */
export function planFeatureAsk(text = '') {
  // the app's own question, in the person's language ("Ask Conroy" on a CRM-only business's #store screen sends
  // t('Which plan has the Storefront?'): review W-01), before the English and Patois words below
  if (sameWords(text, t('Which plan has the Storefront?'))) return { kind: 'feature', id: 'storefront' };
  // trading on a market, first: the trading guide is removed completely (the owner, 23 December 2026, option 3), so no
  // plan has it and no feature word ("guide" is Show me once's) may answer for it
  if (tradingAsk(text)) return { kind: 'trading' };
  const tx = ` ${String(text).toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ')} `;
  if (/\b(?:biggest|largest|highest|top|most complete)\s+(?:meet conroy\s+)?plan\b|\bplan\s+(?:with|that has)\s+(?:everything|every feature|all (?:the )?features)\b/.test(tx)) return { kind: 'biggest' };
  // Judy Team by name (filled in from the build plan's section 5.2 on 23 December 2026), with the feature it names and
  // the number of people said (heads, as said: for Judy Team and Judy Enterprise; people, the owner counted: for the
  // CRM); the app's own chip in the person's language too
  const q = planQuoteFrom(tx), heads = q && q.named ? q.heads : 0, people = q && q.named ? q.people : 0;
  // Judy Team and Judy Enterprise named together and compared, or a Team seat on an Enterprise bill ("Judy Team or Judy
  // Enterprise?", "Compare Judy Team and Judy Enterprise", "Can a Judy Team seat be on a Judy Enterprise bill?"; review F5,
  // F9) → both plans side by side; a plain price question naming both stays the price answer
  if (NAMES_BOTH(tx) && /\b(?:or|vs|versus|compare|compared|comparison|difference|differences|differ|better|which|bill|seats?|together|mix|both)\b/.test(tx)) return { kind: 'team-vs-enterprise', n: heads };
  // a question about it ("How much is Judy Team for 12 people?", "What does Judy Team cost?") → price: its seats, the
  // total for the people said and yearly, first. "How much storage …" (or messages, video, voice, hours, images) asks
  // for an amount, not a price (review F2): storage gets the storage line, the others the whole plan.
  if (sameWords(text, t('What does Judy Team include?')) || (JUDY_TEAM_ASK.test(tx) && !/\b(?:enterprise|difference|differ|compare|comparison|vs|versus|better)\b/.test(tx))) {
    const amount = tx.match(/\bhow much\s+(?:more\s+|extra\s+)?(storage|space|room|gb|data|video|videos|voice|messages?|hours?|images?|pictures?|photos?|leads?)\b/);
    const storage = !!amount && /^(?:storage|space|room|gb|data)$/.test(amount[1]);
    const price = !amount && /\b(?:how much|price|prices|cost|costs|pay)\b/.test(tx);
    return { kind: 'judy-team', id: price || amount ? null : plans.featureFromText(tx.replace(/\bjudy\s+team(?:\s+plan)?\b/g, ' ')), n: heads, people, price, ...(storage ? { topic: 'storage' } : {}) };
  }
  // a team where each person has their own Conroy: Judy Team, before the feature words ("Which plan is for my
  // employees?" is the team, while "Which plan lets me add my employees?" stays the seats feature)
  if (TEAM_ASK.test(tx) && !NOT_TEAM.test(tx)) return { kind: 'team', n: heads, people };
  const asks = /\b(?:which|what|wich|wah)\s+(?:meet conroy\s+)?plans?\b|\bplans?\s+(?:has|have|with|includes?|gets?|comes? with)\b|\b(?:does|do|will)\s+(?:my|the|your|our|this|a)\s+plan\s+(?:have|has|include|includes|come with|get)\b|\b(?:is|are)\b[^.?!]{1,40}\b(?:in|on|part of)\s+(?:my|the|our|this|every|each)\s+plans?\b|\bplans?\s+do\s+(?:i|we)\s+need\b/;
  // the plans themselves ("What plans are there?", "How much are the plans?", "Show me all the plans"): every plan,
  // smallest first (release check of the owner's answers, 23 December 2026). Someone's own plans for the day or the
  // week, a business, sales or 7-day plan, and plans "for my business" are not this question. A feature named with it
  // ("Is the Storefront on all the plans?") stays the feature question.
  const list = PLAN_LIST_ASK.test(tx) && !NOT_PLAN_LIST.test(tx);
  const id = asks.test(tx) || list ? plans.featureFromText(tx) : null;
  if (id) return { kind: 'feature', id };
  return list ? { kind: 'list' } : null;
}
const PLANS_W = String.raw`(?:the |your |all (?:of )?(?:the |your )?)?(?:meet conroy(?:'s)? )?plans\b`;
const PLAN_LIST_ASK = new RegExp([
  String.raw`\b(?:what|which|wah)\s+(?:meet conroy\s+)?plans\s+(?:are there|are available|do you have|do you offer|does meet conroy (?:have|offer)|can i (?:choose|pick|get)|you (?:have|got|offer)|unu have|exist)\b`,
  String.raw`\b(?:what|which) (?:are|is) ${PLANS_W}`, String.raw`\bwhat's ${PLANS_W}`,
  String.raw`\b(?:list|show(?: me)?|compare|explain)\s+${PLANS_W}`,
  String.raw`\bhow much (?:are|do|is|for) ${PLANS_W}`, String.raw`\b(?:prices?|costs?) (?:of|for) ${PLANS_W}`,
  String.raw`\bmeet conroy(?:'s)? plans\b`, String.raw`\bplans and (?:their )?prices\b`, String.raw`\ball (?:of )?(?:the |your )?plans\b`,
].join('|'));
// Judy Team named in a question about it ("What does Judy Team include?", "Tell me about Judy Team", "Does Judy Team have
// the Storefront?", "Judy Team?"), never a message that only mentions it ("I'm on Judy Team, write me a post")
const JUDY_TEAM_ASK = new RegExp([
  String.raw`^\s*(?:the\s+)?judy\s+team(?:\s+plan)?\s*[?.!]*\s*$`,
  String.raw`\b(?:what|what's|whats|wah|tell me|explain|describe|how much|price of|cost of|more about)\b[^.?!]{0,30}\bjudy\s+team\b`,
  String.raw`\b(?:does|do|is|will|would|can|could)\s+(?:the\s+)?judy\s+team\b`,
  String.raw`\bjudy\s+team(?:\s+plan)?\s+(?:includes?|has|have|comes? with|gets?|offers?|costs?|prices?|means?)\b`,
].join('|'));
// a team, staff or employees, each with their own Conroy ("Which plan is for my team?", "What plan should my staff get?",
// "Is there a plan for teams?", "Can all my staff use Conroy?", "I want Conroy for my whole team")
const TEAM_W = String.raw`(?:(?:my|our|a|the|my whole|our whole|the whole|whole|mi)\s+)?(?:team|teams|staff|employees|workers|crew|team members|\d{1,3}\s+(?:people|persons|users|staff|employees|workers))`;
const TEAM_ASK = new RegExp([
  String.raw`\b(?:which|what|wich|wah)\s+(?:meet conroy\s+)?plans?\s+(?:is\s+|are\s+|are there\s+|are available\s+|would be\s+|works?\s+|should i (?:get|choose|pick|buy)\s+|do i (?:get|need|choose)\s+|(?:do|does)\s+(?:you|meet conroy)\s+(?:have|offer)\s+|you (?:have|got)\s+)?(?:(?:the\s+)?(?:best|right|good|better)\s+)?(?:for|fi)\s+${TEAM_W}\b`,
  String.raw`\b(?:which|what)\s+plans?\s+(?:should|do|does|would|can)\s+(?:my|our)\s+(?:team|staff|employees|workers)\s+(?:get|need|use|buy|have|be on)\b`,
  String.raw`\b(?:is there|do you have|have you got|you got|unu have|yuh have)\s+(?:a\s+|any\s+)?(?:plans?\s+for\s+${TEAM_W}|(?:team|teams|staff|group)\s+plans?)\b`,
  String.raw`\b(?:each|every|all)\s+(?:of\s+)?(?:(?:my|our)\s+)?(?:staff|team|employees|workers|team members|person|one)\b[^.?!]{0,30}\b(?:have|get|use|own)\b[^.?!]{0,20}\bconroy\b`,
  String.raw`\b(?:my|our)\s+(?:staff|team|employees|workers|team members)\s+(?:each\s+|all\s+)?(?:have|get|use|need|want|wants)\s+(?:their own\s+|a\s+|meet\s+)?conroy\b`,
  String.raw`\b(?:want|need|get|buy|have|use)\s+(?:meet\s+)?conroy\s+for\s+(?:(?:each|every)\s+(?:person|one|employee|worker|staff member)|${TEAM_W})\b`,
].join('|'));
// someone's own plan for the week, or a sales, business or staff work plan, is not the team plan question; the CRM or
// Judy Enterprise named stays their answer ("What does the Enterprise plan cost for my team?")
const NOT_TEAM = /\b(?:crm|enterprise)\b|\b(?:this|next) (?:week|weekend|month)\b|\b(?:today|tomorrow|tonight)\b|\b(?:sales|marketing|business|content|posting|7-day|seven-day|training|work|shift|meal) plans?\b|\bmeeting\b/;
const NOT_PLAN_LIST = /\b(?:my|our|business|sales|marketing|7-day|seven-day|weekly|daily|content|posting|payment)\s+plans\b|\bplans\s+(?:for|to)\s+(?:today|tonight|tomorrow|this|next|my|our|the (?:week|weekend|day|month))\b/;

/**
 * Is the message a clear question about trading on a market? (The owner, 23 December 2026: "Okay, I'm choosing #3,
 * leave it out": the trading guide is removed completely and is on no plan; the safety rule stays.) True for the
 * market words (forex, CFDs, IC Markets, TradingView, MetaTrader), a trading guide, journal, course, signals or bot,
 * learning to trade, day, stock or crypto trading, trading stocks or crypto, buying or selling stocks or crypto, opening
 * a trading account, watching or placing my or the trades, taking or closing trades with a market word (forex, stocks,
 * a broker …), Conroy, My Employee, the browser, the cloud computer, a bot or a plan trading ("Which plan lets My
 * Employee trade on the browser?", "Can I use the cloud computer to trade?", "Is trading included in Javell Plan?"),
 * the trade-watch words (content/plans.json) with Conroy, the app or a plan in the question, and "trading" alone as what
 * a plan, Conroy or Meet Conroy has, does or helps with ("Which plan has trading?"). Never an ordinary business use
 * (review T1, 23 December 2026): "trading as MeetConroy", trading hours (Boxing Day or Christmas Day ones too), "closed
 * for trading", "my shop is trading well", a market day trader, Christmas trading tips for a shop, taking trades (trade-
 * ins), the trades on a building site, "a fair trade for me", stocks of fabric, an online broker business, a trade
 * licence or name, Trades and repairs. text: the message, any case. planFeatureAsk returns { kind: 'trading' } for it,
 * and planFeatureAnswer says tradingLine(): one short line, no plan, no price, no link.
 */
export function tradingAsk(text = '') {
  const tx = ` ${String(text).toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ')} `;
  if (TRADING_ASK.test(tx) || TRADING_DOER.test(tx)) return true;
  // taking, making or closing trades: a market word in the message, or Conroy, the app or "you" doing it for them
  // ("Can you close my trades on gold and forex?"), never a car dealer's trade-ins or the trades on a building site
  if (TRADE_HANDLE.test(tx) && (MARKET_WORD.test(tx) || (/\b(?:for|fi)\s+(?:me|mi|us)\b/.test(tx) && (DOER.test(tx) || /\b(?:you|unu|yuh)\b/.test(tx))))) return true;
  if (TRADING_NOUN.test(tx) && OFFER_ASK.test(tx)) return true;
  // the trade-watch words (content/plans.json) only with Conroy, My Employee, the browser or computer, a bot, a plan or
  // the app in the question, as before; "a fair trade for me" is a deal, not a trade on a market
  const rest = tx.replace(TRADE_DEAL, ' ');
  return TRADE_WATCH.test(rest) && (DOER.test(rest) || OFFER_ASK.test(rest));
}
// the trade-watch words from content/plans.json ("watch my trades", "place trades", "trade fi mi"), plurals too, found
// even when a longer feature word is in the same message ("place trades for me on the cloud computer")
const TRADE_WATCH = new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${((plans.featureById('trade-watch') || {}).words || ['watch my trades']).map(w => String(w).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?:e?s)?(?=$|[^\\p{L}\\p{N}])`, 'u');
// what follows "trade" or "trading" in an ordinary business message: the hours, a show, a licence, the business itself,
// a time, a place ("trading as …", "trading hours", "trading on Boxing Day", "trade at the market", "trade show")
const BIZ_AFTER = String.raw`(?:as|at|well|badly|slowly|strongly|again|normally|online|locally|internationally|overseas|abroad|from|since|until|till|through|during|over|today|tomorrow|tonight|this|next|daily|hours?|times?|days?|weeks?|weekends?|seasons?|periods?|shows?|fairs?|expos?|events?|licen[cs]es?|permits?|names?|standards?|business(?:es)?|compan(?:y|ies)|estates?|posts?|cards?|accounts?|customers?|clients?|buyers?|suppliers?|prices?|pricing|discounts?|counters?|terms|credit|enquir(?:y|ies)|inquir(?:y|ies)|orders?|unions?|schools?|colleges?|qualifications?|skills?|marks?|secrets?|deals?|partners?|agreements?|routes?|stalls?|pitch(?:es)?|stands?|booths?|sites?|websites?|portals?|magazines?|press|associations?|bod(?:y|ies)|directory|directories|publications?|people|persons?|workers?|apprentic\w*|premises|floors?|history|figures|results|reports?|updates?|news|notices?|announcements?|statements?|conditions|performance|outlook|losses|loss|margins?|summar(?:y|ies)|stock|goods|items|products|questions?|year|month|and profit|profit|with\s+(?:customers?|clients?|suppliers?|businesses|other|local|overseas|china|europe|the (?:us|uk|eu|caribbean))|on (?:boxing|christmas|new year|good friday|easter|sundays?|saturdays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|public|bank|the (?:day|weekend|holiday))|\d)\b`;
// …and after "trade" only: a trade-in, trade up or off, trade places, ideas, stories or shifts, "trade in" (a car, old
// phones; not "trade in gold" or "trade in crypto")
const TRADE_ONLY_AFTER = String.raw`(?:ins?\b(?!\s+(?:the\s+)?(?:gold|silver|oil|commodit\w*|metals|stocks|shares|crypto\w*|bitcoin|forex|fx|currenc\w*|futures|options|indices|(?:stock|financial|forex|crypto) markets?)\b)|up|off|offs|places|stories|favou?rs?|blows|insults|shifts|notes|recipes|tips|ideas)\b`;
// "trade" as a noun (a trade, my trade, fair trade, the building trade) or what a business does (we trade, still
// trading, open and trading, Christmas trading): never the asked-for action
const TRADE_NOUN_BEFORE = String.raw`(?<!\b(?:a|an|the|my|our|your|his|her|their|its|this|that|each|every|any|which|what|fair|good|bad|great|decent|even|skilled|own|new|old|same|whole|retail|wholesale|global|international|world|foreign|export|import|building|construction|tourist|tourism|holiday|christmas|xmas|festive|seasonal|summer|winter|passing|evening|lunchtime|weekend|local|street|market|for|in|we|we're|we are|we'll be|we will be|they|they're|they are|still|now|back|currently|open|opened|reopen|reopened|closed|shut|start|started|starting|stop|stopped|ceased|resume|resumed|keep|kept|continue|continued|been)\s)`;
// …or after a or my and one more word (my plumbing trade, the building trade, a good trade), unless that word is the one
// doing it (my employee, the bot, the browser)
const TRADE_NOUN_BEFORE2 = String.raw`(?<!\b(?:a|an|the|my|our|your|his|her|their|this|that)\s+(?!(?:employee|bot|browser|computer|conroy|plan|app|team)\s)[a-z'-]+\s)`;
const TRADING_BIZ_BEFORE = String.raw`(?<!\b(?:our|their|its|retail|wholesale|street|market|local|weekend|evening|christmas|xmas|holiday|festive|seasonal|summer|winter|easter|sunday|saturday|good|strong|busy|quiet|slow|normal|late|early|we|we're|we are|we'll be|we will be|we've been|they|they're|they are|still|now|back|currently|ceased|stopped|start|started|starting|resume|resumed|keep|kept|continue|continued|been|(?:open|opened|reopen|reopened|reopening|closed|shut)(?:\s+(?:and|for))?)\s)`;
const TRADE_V = String.raw`${TRADE_NOUN_BEFORE}${TRADE_NOUN_BEFORE2}\btrade\b(?![-'])(?!\s+(?:${BIZ_AFTER}|${TRADE_ONLY_AFTER}))`;
const TRADING_V = String.raw`${TRADING_BIZ_BEFORE}\btrading\b(?!-)(?!\s+${BIZ_AFTER})`;
// Conroy, My Employee, the browser, the (cloud) computer, a bot, the app or a plan in the message (the trade-watch
// fallback and taking trades "for me")
const DOER = /\b(?:conroy|meet conroy|my employee|employee|browser|cloud computer|(?:the|your|conroy's|a) computer|bots?|the app|this app|(?:which|what|wich|wah|any|every|each|your|javell|java|teeny|teenie|sanja|saundra|steven|cheapest|smallest|biggest|best)\s+plans?|(?:my|the|this)\s+plan\s+(?:let|lets|allow|allows|include|includes|has|have|get|gets|come with|comes with|cover|covers|offer|offers|do|does)|judy team|judy enterprise)\b/;
// trading as what Conroy, My Employee, the browser, the cloud computer, a bot or a plan would do (review T2: "Which plan
// lets My Employee trade on the browser?", "Can my employee trade gold for me on the browser?", "Can I use the cloud
// computer to trade?"), or trading on, with or in them ("Is trading included in Javell Plan?")
const TRADING_DOER = new RegExp([
  String.raw`${DOER.source}[^.?!]{0,40}(?:${TRADE_V}|${TRADING_V})`,
  String.raw`(?:${TRADE_V}|${TRADING_V})[^.?!]{0,30}\b(?:on|with|in|into|for|by|through|using|from|via)\s+(?:the\s+|my\s+|your\s+|any\s+|every\s+|each\s+|a\s+|which\s+|conroy's\s+|meet\s+)?(?:browser|cloud computer|computer|(?:javell|java|teeny|teenie|sanja|saundra|steven)\s+plan|plans?|judy team|judy enterprise|my employee|conroy|bots?)\b`,
  String.raw`\bdo\s+(?:my|the|all my|all the)\s+trading\b(?!\s+${BIZ_AFTER})`,
].join('|'));
// a holiday, a market or a time before "day trading" (Boxing Day trading hours, a market day trader): not day trading
const DAY_BEFORE = String.raw`(?<!\b(?:boxing|christmas|xmas|year's|years|market|independence|emancipation|labour|labor|easter|heroes|national|public|bank holiday|holiday|mother's|mothers|father's|fathers|valentine's|valentines|patrick's|thanksgiving|memorial|veterans|presidents'?|juneteenth|discovery|heritage|victoria|australia|canada|anzac|polling|election|race|sports|fair|show|open|opening|closing|trading|last|first|one|every|each|full|half|that|this|which|what|same|next|whole|busy|quiet|slow|big|biggest|black friday|cyber|workers'?|may|family|youth|world)\s)`;
// …and after it: the hours, a pitch or stall, or at the market (market day traders pay for a pitch by the day)
const DAY_AFTER = String.raw`(?!\s+(?:hours?|times?|shows?|fairs?|licen[cs]es?|permits?|pitch(?:es)?|stalls?|spots?|places?|spaces?|fees?|rates?|tables?|areas?|starts?|begins?|ends?|welcome|wanted|is\s+(?:slow|busy|quiet|good|great|strong|over|done))\b|\s+(?:at|in|on)\s+(?:the\s+|our\s+|a\s+|my\s+)?(?:[a-z']+\s+){0,2}(?:markets?|stalls?|pitch|fairs?|car boots?|boot sales?|shows?|festivals?|fetes?)\b)`;
// the words after "trading" that make a share, stock or crypto word a verb or a shop's time ("share trading hours")
const PREFIX_AFTER = String.raw`(?!\s+(?:hours?|times?|days?|shows?|fairs?|licen[cs]es?|names?|posts?|cards?|news|updates|info|details|photos|pictures)\b)`;
// the season or a shop before "trading tips" (Christmas trading tips for my shop): a shop's trading, not a market's
const SEASON_BEFORE = String.raw`(?<!\b(?:christmas|xmas|holiday|festive|seasonal|summer|winter|spring|autumn|easter|weekend|boxing day|black friday|retail|shop|store|stall|market|business|high street|sunday|bank holiday|new year's|new year)\s)`;
const FOR_SHOP = String.raw`(?![^.?!]{0,25}\bfor\s+(?:my|our|the|a|your|small|local)\s+(?:[a-z']+\s+)?(?:shops?|stores?|stalls?|business(?:es)?|market|salon|restaurant|cafe|bar|boutique|brand))`;
const TRADING_ASK = new RegExp([
  String.raw`\b(?:forex|cfds?|ic ?markets|tradingview|trading ?view|metatrader|mt[45]|binary options|prop firms?)\b`,
  String.raw`\b${SEASON_BEFORE}trading\s+(?:guides?|journals?|signals?|alerts?|bots?|platforms?|strateg(?:y|ies)|courses?|lessons?|classes|education|calculator|setups?|charts?|mentors?|mentorship)\b`,
  String.raw`\b${SEASON_BEFORE}trading\s+(?:tips?|ideas?|help|tools?|features?|section|apps?)\b${FOR_SHOP}`,
  String.raw`\btrades?\s+(?:journal|signals?|alerts?|bots?|calculator|setups?|copier)\b`,
  String.raw`\b(?:learn|learning|teach me|teach me how)\s+(?:to\s+|how to\s+)?trad(?:e|ing)\b(?!\s+(?:as|a|my|name|licen[cs]e))`,
  String.raw`\b${DAY_BEFORE}day[ -]?trad(?:e|es|ing|er|ers)\b${DAY_AFTER}`,
  String.raw`\b(?:swing|scalp|scalping|algo|algorithmic|stock|stocks|crypto|currency|fx|bitcoin|futures)[ -]?trad(?:e|es|ing|er|ers)\b${PREFIX_AFTER}`,
  String.raw`\b(?:share|index|options|copy|paper|demo)[ -]?trad(?:ing|ers?)\b${PREFIX_AFTER}`,
  String.raw`\b(?:stock|financial|forex|crypto|share) markets?\s+trad(?:e|es|ing|er|ers)\b`,
  String.raw`\btrad(?:e|es|ing)\s+(?:in\s+|on\s+)?(?:the\s+)?(?:stocks|shares|crypto(?:currency|currencies)?|bitcoin|currencies|currency pairs?|futures|indices|(?:stock|financial|crypto|currency|forex|futures) markets?)\b`,
  String.raw`\b(?:buy|sell|buying|selling|invest in|investing in|invest on|put money (?:in|into))\s+(?:some\s+|my\s+|all my\s+|our\s+)?(?:stocks|crypto(?:currency|currencies)?|bitcoin|(?:the\s+)?stock markets?)\b(?!\s+(?:of|for\s+(?:my|our|the|a)\s+(?:[a-z']+\s+)?(?:shops?|stores?|stalls?|business|salon|restaurant|cafe|bar|boutique))\b)`,
  String.raw`\bopen(?:ing)?\s+(?:a|an|my)\s+(?:forex\s+|demo\s+|live\s+|brokerage\s+)?trading\s+account\b|\bbrokerage account\b|\b(?:forex|stock|crypto)\s+brokers?\b`,
  // watching or placing my or the trades (never the trades, the tradespeople, on a building site), placing a trade,
  // Conroy, you or a bot trading for me, a bot's trades
  String.raw`\b(?:watch|watching|monitor|monitoring|place|placing|copy|copying)\s+(?:my|the)\s+trades\b(?!\s+(?:on|at|in)\s+(?:my\s+|the\s+|our\s+|a\s+)?(?:building\s+|construction\s+|work\s+|job\s+)?(?:sites?|jobs?|projects?|houses?|homes?)\b|\s+(?:on site|working|people|men|team|crew)\b)`,
  String.raw`\bplace\s+(?:a|my|the)\s+trade\b`,
  String.raw`\b(?:to|can|could|will|would|should|conroy|you|unu|yuh|bots?|employee|it|please)\s+(?:also\s+|just\s+|actually\s+|automatically\s+)?trade\s+(?:for|fi)\s+(?:me|mi|us)\b`,
  String.raw`\bbots?\s+trades?\b`,
].join('|'));
// taking, making, opening or closing trades: trading on a market only with a market word (TRADE_HANDLE + MARKET_WORD in
// tradingAsk); "Do you take trades?" is a car dealer's trade-ins, "manage the trades on my building site" the builders
const TRADE_HANDLE = /\b(?:take|taking|manage|managing|make|making|close|closing|open|opening|execute|executing|enter|entering|exit|exiting)\s+(?:my\s+|a\s+|the\s+|some\s+|these\s+|our\s+)?trades?\b/;
const MARKET_WORD = /\b(?:forex|fx|stocks|shares|crypto\w*|bitcoin|indices|futures|brokers?|brokerage|trading account|demo account|live account|pips?|leverage|stop[ -]loss|take[ -]profit|stock markets?|financial markets?|the markets|nasdaq|ftse|eur\/?usd|gbp\/?usd|xau\/?usd)\b/;
// a deal, not a trade on a market ("Is this a fair trade for me?"): taken out before the trade-watch words
const TRADE_DEAL = /\b(?:a|an|the|this|that|fair|good|bad|great|decent|even|best|better|right|worth|my|our)\s+trade\s+(?:for|fi)\s+(?:me|mi|us)\b/g;
// "trading" alone as the thing asked about, with nothing after it ("Which plan has trading?", "Does Meet Conroy help
// with my trading?"), never "trading as …", "trading hours" or "trading well", and never "open for trading", "closed
// for trading", "open and trading" or "back trading" (review T1); only with OFFER_ASK (a plan, Judy Team, the CRM,
// Conroy, Meet Conroy or the app having, doing or helping with it)
const TRADING_NOUN = /\b(?<!\b(?:open|opened|reopen|reopened|reopening|closed|shut|ready|fit|licensed|registered|approved|back|still|now)\s)(?:with|include|includes|including|has|have|offer|offers|do|does|about|for|teach|teaches|support|supports|cover|covers|any|get|and)\s+(?:my\s+)?trading\s*(?:[?.!,]|$)/;
const OFFER_ASK = /\b(?:plans?|meet conroy|conroy|the app|this app|you|unu|yuh|judy team|judy enterprise|the crm)\b[^.?!]{0,40}\b(?:have|has|include|includes|come with|comes with|offer|offers|do|does|help|helps|teach|teaches|support|supports|cover|covers|good|best)\b|\b(?:have|has|include|includes|offer|offers|do|does|help|helps|teach|support|cover|can|is)\b[^.?!]{0,30}\b(?:plans?|meet conroy|conroy|you|judy team|judy enterprise|the crm)\b|\b(?:which|what|wah)\s+plans?\b/;
/** Conroy's one line about trading (the trading guide is removed completely; the safety rule stays). */
export const tradingLine = () => t("Meet Conroy doesn't include trading help, and I never tell anyone to buy or sell on the financial markets.");

const sameWords = (a, b) => { const f = s => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/[\s¿?¡!؟。？.]+/g, ' ').trim(); return !!f(a) && f(a) === f(b); };
/**
 * Does the message name the Storefront? "storefront" in English or Patois, or the Storefront's name in the app's
 * language (t('Storefront'): Tienda, Boutique, واجهة المتجر …; review W-01). conroy.js uses it on a CRM-only business,
 * which has no Storefront.
 */
export function namesStorefront(text = '') {
  const tx = String(text || '').toLowerCase();
  if (/\bstore ?fronts?\b/.test(tx)) return true;
  const name = String(t('Storefront') || '').trim().toLowerCase();
  return name.length >= 3 && name !== 'storefront' && tx.includes(name);
}

/**
 * Conroy's local answer to planFeatureAsk (no AI here): from content/plans.json only. A feature → the smallest plan
 * (lowest rank) that has it, by its real name, with its monthly price; a feature that isn't ready yet says so in the
 * same sentence; a feature on every plan never gets a price (the first money). The CRM's features
 * add the CRM's whole price and, before the cloud computer opens, its price once it opens (review P4). A feature the
 * business's own plan has (a CRM-only business) → "Your plan, CRM & Accounting, has it." with no price (P10). A feature
 * the owner has not placed on the individual plans (content/plans.json individual.undecided) → "You can use it here"
 * or "isn't ready yet", and "Which plans include it isn't set yet", never Judy Enterprise's price (P3). A preview-only
 * feature adds its "In this preview, …" note (P12). The Storefront on a CRM-only business → "The CRM plan doesn't
 * include the Storefront.", the plans that do (smallest first) and the smallest of them. 'biggest' → Judy Enterprise,
 * for organisations that want every feature of the other plans inside their organisation, and its price. 'list' → every
 * plan, smallest first: the four individual plans, the CRM, Judy Team and Judy Enterprise, with their prices. 'team',
 * 'judy-team' and 'team-vs-enterprise' → teamAnswer (below). 'trading' → tradingLine() alone: Meet Conroy doesn't
 * include trading help (the trading guide is removed completely, the owner, 23 December 2026), with no plan, no price
 * and no link. → { text, links, chips? }
 */
export function planFeatureAnswer(profile = business.active(), ask = null) {
  if (ask && ask.kind === 'trading') return { text: tradingLine(), links: [] };
  if (ask && (ask.kind === 'team' || ask.kind === 'judy-team' || ask.kind === 'team-vs-enterprise')) return teamAnswer(profile, ask);
  const L = [], links = [];
  const entLine = enterpriseLine;
  // the smallest plan of a list (no pronoun for the feature: its gender differs by language, review W-08)
  const smallest = p => (p.id === 'enterprise' ? [t('That comes with {plan}.', { plan: planName(p) }), entLine()] : [t('The smallest of them is {plan}, at {price} a month.', { plan: planName(p), price: planUSD(p) })]);
  if (!ask) return { text: '', links };
  if (ask.kind === 'biggest') {
    const big = plans.biggestPlan();
    L.push(t('The biggest plan is {plan}. It is for organisations that want every feature of the other plans inside their organisation, with Meet Conroy and the CRM for each person.', { plan: planName(big) }));
    if (big.id === 'enterprise') L.push(entLine(), t('It is for 10 to 300 people. Above 300, talk to us first.'));
    else L.push(t('{plan} is {price} a month.', { plan: planName(big), price: planUSD(big) }));
    links.push({ label: t('Open Account'), href: '#account', icon: 'user' });
    return { text: L.join('\n\n'), links };
  }
  if (ask.kind === 'list') {
    // every plan, smallest first (content/plans.json and the decided prices): the four individual plans, the CRM with
    // its whole price (and, before the cloud computer opens, its price once it opens: review P4), Judy Team, then Judy
    // Enterprise, the biggest plan, for organisations that want every feature of the other plans
    const big = plans.biggestPlan();
    L.push(individualLine(), crmPriceLine());
    if (!crm.cloudOpen()) L.push(cloudOpensLine());
    L.push(teamListLine());
    L.push(t('The biggest plan is {plan}. It is for organisations that want every feature of the other plans inside their organisation, with Meet Conroy and the CRM for each person.', { plan: planName(big) }));
    L.push(big.id === 'enterprise' ? entLine() : t('{plan} is {price} a month.', { plan: planName(big), price: planUSD(big) }));
    L.push(t('You can see your own plan in Account › Plan.'));
    links.push({ label: t('Open Account'), href: '#account', icon: 'user' });
    return { text: L.join('\n\n'), links };
  }
  const f = plans.featureById(ask.id), list = plans.plansWith(ask.id), low = list[0];
  if (!f) return { text: '', links };
  const note = () => { const n = f.status === 'preview-only' ? previewNoteFor(f.id) : ''; if (n) L.push(n); };
  if (ask.id === 'storefront') {
    const names = listOf(list.map(planName));
    if (!plans.hasStorefront(profile)) {
      // the owner, 23 December 2026: "No the CRM doesn't get a storefront"
      L.push(t("The CRM plan doesn't include the Storefront."), t('The Storefront comes with {plans}.', { plans: names }), ...smallest(low));
      links.push({ label: t('Open CRM & Accounting'), href: '#crm', icon: 'org' }, { label: t('Open Account'), href: '#account', icon: 'user' });
    } else {
      L.push(t('The Storefront comes with {plans}.', { plans: names }), ...smallest(low));
      note();
      links.push({ label: t('Open your Storefront'), href: '#store', icon: 'store' });
    }
    return { text: L.join('\n\n'), links };
  }
  const cur = plans.currentPlanId(profile), coming = f.status === 'coming';
  const v = low ? { plan: planName(low), price: planUSD(low) } : {};
  let usable = !!list.length, crmPrice = false;
  if (!list.length) L.push(t("That isn't on any Meet Conroy plan."));
  else if (f.everyPlan) L.push(t('That comes with every plan.'));
  else if (cur && plans.planHas(cur, ask.id)) {
    // already on the business's own plan (a CRM-only business and the CRM's features): no upsell, no price (review P10)
    const own = { plan: planName(plans.planById(cur)) };
    L.push(!coming ? t('Your plan, {plan}, has it.', own) : f.realApp ? t("Your plan, {plan}, has it. It isn't ready yet: it's planned for the real app.", own) : t("Your plan, {plan}, has it. It isn't ready yet.", own));
  } else if (low.id === 'enterprise' && plans.isUndecided(ask.id)) {
    // the owner has not placed it on the individual plans yet: Judy Enterprise lists it because it has every feature,
    // which never means only Judy Enterprise has it (review P3; docs/ROUND-4-PLAN.md R4-D8): no plan name, no price
    if (coming) L.push(f.realApp ? t("That isn't ready yet: it's planned for the real app. Which plans include it isn't set yet.") : t("That isn't ready yet. Which plans include it isn't set yet."));
    else L.push(t("You can use it here. Which plans include it isn't set yet."));
  } else if (ask.id === 'ai-browser') L.push(t("The smallest plan with the cloud computer browser for My Employee is {plan}, at {price} a month. It isn't ready yet: it's planned for the real app.", v));
  else if (ask.id === 'cloud-computer') { L.push(t("The cloud computer for tax websites comes with {plan}, at {price} a month. It isn't open yet: it's planned for the real app.", v)); crmPrice = low.id === 'crm'; }
  else if (low.id === 'enterprise') L.push(coming ? t("That comes with {plan}. It isn't ready yet: it's planned for the real app.", { plan: planName(low) }) : t('That comes with {plan}.', { plan: planName(low) }), entLine());
  else {
    if (coming) L.push(f.realApp ? t("The smallest plan that has it is {plan}, at {price} a month. It isn't ready yet: it's planned for the real app.", v) : t("The smallest plan that has it is {plan}, at {price} a month. It isn't ready yet.", v));
    else L.push(t('The smallest plan that has it is {plan}, at {price} a month.', v));
    crmPrice = low.id === 'crm';
  }
  // the CRM's whole price with its smallest price (each extra person, each 10 client companies), and, before the cloud
  // computer opens, its price once it opens: US$35 alone is never the price of a CRM with a working cloud computer (review P4)
  if (crmPrice) { L.push(crmPriceLine()); if (!crm.cloudOpen()) L.push(cloudOpensLine()); }
  if (usable && !f.everyPlan) note();
  // where to find it, when the app has it (never the Storefront on a CRM-only business)
  if (usable && !coming && f.route && (f.route !== '#store' || plans.hasStorefront(profile))) links.push({ label: t('Open it'), href: f.route, icon: 'arrow-right' });
  links.push({ label: t('Open Account'), href: '#account', icon: 'user' });
  return { text: L.join('\n\n'), links };
}

/**
 * Judy Team (the owner's build plan, section 5.2; content/plans.json judy-team, filled in on 23 December 2026), all from
 * js/plans.js TEAM, so no number is typed twice. → { text, links, chips }
 *   'team' ("Which plan is for my team?", "Can my staff each have Conroy?"): Judy Team, for a team where each person has
 *     their own Conroy, for 2 to 150 people; a Standard seat has everything Javell Plan has and a Premium seat the same
 *     features with Sanja Plan's amounts, each with its price; the totals for the number of people said, each naming
 *     its seats (review W2); no CRM (add the CRM, or Judy Enterprise from 10 people). A CRM-only business first hears
 *     that its CRM already keeps its team, what each extra person costs and its CRM total for the people said (F3).
 *   'judy-team' ("What does Judy Team include?"): the seats and both prices, yearly, the cloud computer browser for My
 *     Employee (not ready yet), 5 GB a seat and storage per seat on the team's bill, one bill, the admin and the shared
 *     workspace, company sign-in from 5 seats (not available yet: email for now), no CRM. A price question: the seats,
 *     the totals, yearly and no CRM. "How much storage …?": the storage line (review F2). With a feature named ("Does
 *     Judy Team have the Storefront?"): "Yes, that comes with Judy Team." (not ready yet, or the preview note, as the
 *     feature says; never "has it" for a plural feature: review W1) and the two seats; the CRM → no CRM; any other
 *     feature → "That doesn't come with Judy Team.", then which plan has it (an undecided feature: which plans include
 *     it isn't set yet).
 *   'team-vs-enterprise' ("Judy Team or Judy Enterprise?", "Can a Judy Team seat be on a Judy Enterprise bill?"; review
 *     F5, F9): Judy Team (its seats, no CRM), Judy Enterprise (Conroy and the CRM for each person, its price), the
 *     totals for the people said, and a Team seat on an Enterprise bill (pricing paper decision 10).
 * More than 150 people (review F1): Judy Team goes up to 150, so Judy Enterprise, with its total (above 300, talk to us
 * first); never "the plan is Judy Team". One person: Judy Team starts at 2 people, and the plans for one business owner.
 * Judy Team ranks above the individual plans and the CRM, so it is never the smallest plan in a feature answer
 * (tools/qa-plans.js checks that no feature's smallest plan is Judy Team).
 */
function teamAnswer(profile, ask) {
  const team = plans.TEAM, st = plans.teamSeat('standard'), pr = plans.teamSeat('premium');
  if (!team || !st || !pr) return { text: '', links: [] };
  const L = [], links = [{ label: t('Open Account'), href: '#account', icon: 'user' }], chips = ['What does Judy Team include?'];
  const seats = team.seats || {}, ent = plans.planById('enterprise'), cur = plans.currentPlanId(profile);
  const n = ask.n || 0, sMin = seats.min || TEAM_MIN_SEATS, sMax = seats.max || TEAM_MAX_SEATS, over = n > sMax;
  const seatLines = () => [
    t('A Standard seat is {price} a month and has everything {plan} has, including {messages} messages a month ({x}).', { price: US(st.amount), plan: st.plan.name, messages: count(st.plan.allowances.messages), x: st.x }),
    t("A Premium seat is {price} a month and has the same features with {plan}'s amounts, including {messages} messages a month ({x}).", { price: US(pr.amount), plan: pr.plan.name, messages: count(pr.plan.allowances.messages), x: pr.x }),
  ].join(' ');
  const min = ent ? ent.minPeople : ENTERPRISE_MIN_PEOPLE;
  const noCrm = () => (cur === 'crm'
    ? t("Judy Team doesn't include the CRM. You would keep your CRM plan as well, or choose Judy Enterprise (from {min} people), which gives each person Meet Conroy and the CRM.", { min })
    : t("Judy Team doesn't include the CRM. To have it too, add the CRM, or choose Judy Enterprise (from {min} people), which gives each person Meet Conroy and the CRM.", { min }));
  // more people than Judy Team takes: Judy Enterprise and its total for them (review F1)
  const overLines = () => [teamCapLine(n), enterpriseLine(), enterpriseQuoteLine(n)];
  // the totals for the people said: each names its seats (2 to 150; review W2), one person → the individual plans, more
  // than 150 → Judy Enterprise
  const quote = () => {
    if (n >= sMin && n <= sMax) L.push(teamCountLine(n));
    else if (n === 1) L.push(`${t('Judy Team starts at {min} people.', { min: sMin })} ${individualLine()}`);
    else if (over) L.push(...overLines());
  };
  const add = (team.storageAddOns || [])[0];
  const storageLine = () => (team.storageGBPerSeat && add ? t("Each seat has {gb} GB of storage. You can add more to a seat on the team's bill, from {price} a month for {more} GB.", { gb: team.storageGBPerSeat, price: US(add.amount), more: add.gb }) : '');
  const done = (c = chips) => ({ text: L.filter(Boolean).join('\n\n'), links, chips: c });
  if (ask.kind === 'team-vs-enterprise') {
    // Judy Team (each person their own Conroy, the two seats), no CRM or Judy Enterprise with it, Judy Enterprise's
    // price, the totals for the people said, then a Team seat on an Enterprise bill
    L.push(`${t('Judy Team is for {min} to {max} people, and each person gets their own seat and their own Conroy. You can mix Standard and Premium seats.', { min: sMin, max: sMax })} ${seatLines()}`);
    if (n >= sMin && n <= sMax) L.push(teamCountLine(n)); else if (over) L.push(teamCapLine(n));
    L.push(noCrm(), enterpriseLine());
    if (n) L.push(enterpriseQuoteLine(n));
    L.push(teamOnEnterpriseLine());
    return done();
  }
  if (ask.kind === 'team') {
    // a CRM-only business: its CRM already keeps its team, at the CRM's price for each extra person, and its CRM total
    // for the people said, the owner counted (review F3: never read as everyone on the US$35)
    if (cur === 'crm' && plans.planHas(cur, 'seats')) {
      L.push(t('Your plan, {plan}, already has room for your team: each person signs in as themselves, and each extra person is {price} a month.', { plan: planName(plans.planById(cur)), price: US(crm.EXTRA_PERSON_USD) }));
      const p = ask.people || 0;
      if (p) {
        const b = crm.billFor({ people: p }), v = { n: p, others: p - 1, calc: crm.calcText(b), total: US(b.total) };
        L.push(p === 1 ? t('For 1 person, that is {total} a month.', v) : t('For {n} people (you and {others} more), that is {calc} = {total} a month.', v));
      }
    }
    if (over) { L.push(...overLines()); return done([]); }
    L.push(t('For a team where each person has their own Conroy, the plan is Judy Team, for {min} to {max} people.', { min: sMin, max: sMax }), seatLines());
    quote();
    L.push(noCrm());
    return done();
  }
  // a price question for more people than Judy Team takes: Judy Enterprise, with its total (review F1)
  if (ask.price && over) { L.push(...overLines()); return done([]); }
  // "How much storage does Judy Team have?": the storage line, not the prices (review F2)
  if (ask.topic === 'storage' && storageLine()) { L.push(storageLine()); return done(); }
  const f = ask.id ? plans.featureById(ask.id) : null;
  if (f && plans.planHas(team.id, f.id)) {
    // "that comes with": no pronoun for the feature, whose number and gender differ by language (review W1, W-08)
    const coming = f.status === 'coming', v = { plan: team.name };
    L.push(f.everyPlan ? t('That comes with every plan.') : !coming ? t('Yes, that comes with {plan}.', v) : f.realApp ? t("Yes, that comes with {plan}. It isn't ready yet: it's planned for the real app.", v) : t("Yes, that comes with {plan}. It isn't ready yet.", v));
    // the preview note, never the Storefront's on a CRM-only business (it has no Storefront to set up)
    const pn = f.status === 'preview-only' && (f.id !== 'storefront' || plans.hasStorefront(profile)) ? previewNoteFor(f.id) : '';
    if (pn) L.push(pn);
    L.push(seatLines());
    quote();
    return done();
  }
  if (f && f.id === 'crm') { L.push(noCrm()); return done(); }
  if (f) {
    // not on Judy Team: say so (an undecided feature is not a "no": which plans include it isn't set yet), then which plan has it
    const other = planFeatureAnswer(profile, { kind: 'feature', id: f.id });
    if (plans.plansWith(f.id).length && !plans.isUndecided(f.id)) L.push(t("That doesn't come with {plan}.", { plan: team.name }));
    return { text: [...L, other.text].filter(Boolean).join('\n\n'), links: other.links, chips };
  }
  // the whole plan, from content/plans.json (a price question: the seats, the totals, yearly and no CRM)
  const sso = (team.signIn || {}).ssoFromSeats;
  L.push(t('Judy Team is for {min} to {max} people, and each person gets their own seat and their own Conroy. You can mix Standard and Premium seats.', { min: sMin, max: sMax }), seatLines());
  quote();
  if (st.yearly && pr.yearly) {
    L.push(t('Paid yearly, a Standard seat is {standardMonth} a month ({standardYear} a year), and a Premium seat is {premiumMonth} a month ({premiumYear} a year).',
      { standardMonth: US(st.yearly.perMonth), standardYear: US(st.yearly.perYear), premiumMonth: US(pr.yearly.perMonth), premiumYear: US(pr.yearly.perYear) }));
  }
  if (ask.price) { L.push(noCrm()); return done(); }
  if (plans.planHas(team.id, 'ai-browser')) L.push(t("Every seat includes the cloud computer browser for My Employee. It isn't ready yet: it's planned for the real app."));
  L.push([storageLine(), t('The whole team is on one bill. An admin invites and removes people and assigns the seats, and everyone works in one shared workspace.')].filter(Boolean).join(' '));
  // single sign-on: planned, not available yet (the 23 December pricing paper flags its cost on 5 seats: content/plans.json
  // judy-team ownerToFill, review F4), so for now everyone signs in with their email
  if (sso) L.push(t('Company sign-in (single sign-on) is planned from {min} seats. It is not available yet, so for now everyone signs in with their email.', { min: sso }));
  L.push(noCrm());
  return done([]);
}

/**
 * Conroy's local answer to "Can you log in to TAJ for me and file my GCT?" (review F2; pricing paper 2.3, decided 23
 * December 2026): the person signs in with their own login and presses Submit; Conroy never signs in, types a password,
 * submits or pays; tax is paid from their own bank or phone, or at a tax office. The cloud computer is never offered as
 * usable today. text: the message (an accountant filing for a client also hears "use your own login"). → { text, links }
 */
export function portalAnswer(profile = business.active(), text = '') {
  const info = countryInfo(countryOf(profile)), tx = String(text).toLowerCase();
  const L = [t('On a tax or government website, you sign in with your own login and you press Submit. I never sign in, type a password or submit for you.')];
  if (!crm.cloudOpen()) L.push(t("The cloud computer isn't open yet. When it opens, I'll have your filing pack and a step-by-step checklist ready, and you do the signing in, the uploading and the Submit."));
  if (/\b(?:clients?|accountants?|bookkeep\w*|for (?:a|my|our) customer)\b/.test(tx)) L.push(t("If you file for a client, use your own login. Never use your client's password."));
  L.push(t('Pay from your own bank or phone, or at a tax office.'));
  const links = info.tax?.url ? [{ label: t('Open {office}', { office: shortOffice(info.tax.name) }), href: info.tax.url, icon: 'arrow-up-right', external: true }] : [];
  return { text: L.join('\n\n'), links };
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
