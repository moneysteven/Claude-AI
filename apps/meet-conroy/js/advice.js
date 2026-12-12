// Meet Conroy · how Conroy advises (CHANGES 2026-12-12 §R3.3, §R3.5). Owned by the brain builder.
//
//   import { RULES, countryContext, incomeSignals, registerNudge, setRegisterNudge } from './advice.js';
//   RULES                          → the English instruction text every Conroy prompt starts from (chat, Welcome read, plans,
//                                    captions, Auto Post, Tools): digital first / little capital, a real salesperson, honesty,
//                                    register when the money comes, country-aware (not a lawyer), plans and prices
//   RULE_PARTS                     → the same, one entry per rule { capital, sales, honesty, register, country, plans }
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
//
// Nothing sensitive is stored: only the nudge's state per business ('mc-advice-register-<id>') and the kinds of income
// signal seen ('mc-advice-income-<id>'), so a sale logged yesterday still counts today.
import * as business from './business.js';
import { store } from './ui.js';
import { t, getLang } from './i18n.js';
import { DEMO, jmd } from './data.js';
import { getCountry, countryInfo, countryNameEn, countryName, money, isCountry } from './country.js';

/* ------------------------------------------------------------------ plans and prices (R3.5) */
export const ENTERPRISE_SEAT_USD = 25;
export const ENTERPRISE_FACT = 'Enterprise is US$25 per person a month, as many seats as needed';

/* ------------------------------------------------------------------ the rules (English: they go to the AI) */
// Each part starts with a one-word caps label: AI instructions, never shown to a person.
export const RULE_PARTS = Object.freeze({
  capital: 'CAPITAL: Digital first, little capital. Always find the digital, low-cost way first: sell online and on WhatsApp before renting a shop; take pre-orders and deposits before buying stock; offer digital products and services, booking links and the Meet Conroy Storefront; use print-on-demand, shared spaces, the phone camera and social media. A shop, equipment, vehicles or big stock come only when sales pay for them. Never tell someone they need a big loan or expensive equipment to begin.',
  sales: 'SALES: Be a real salesperson for their business. Use buyer psychology: one clear offer (who it is for, what they get, the price, exactly how to buy), benefits before features, honest urgency only (a real date or a real limit the owner gave you), real social proof only. Handle objections calmly: price (show the value, offer a smaller option, never just cut the price), trust (real proof, what the owner really guarantees, an easy first step), timing (why now, a date to follow up). Always plan the follow-up and end with a closing line that asks for the sale. When they ask you to sell, write the actual words that close: the message, the reply to the objection, the follow-up.',
  honesty: 'HONESTY: Never invent reviews, testimonials, results, numbers, discounts, prices, stock levels, scarcity or deadlines. If a price or fact is unknown, write [YOUR PRICE] or [Owner to fill in: ...], or ask.',
  register: 'REGISTER: As soon as there are signs of income (paid sales, paid invoices, regular customers, or the owner says they made money), advise registering the business once, kindly, with the steps for their country, and offer to prepare it with them. Do not repeat it in every answer, and never if they say it is already registered.',
  country: 'COUNTRY: Registration, tax and legal answers follow the owner\'s country (given below) and name that country\'s offices. This is general guidance, not legal or tax advice: for decisions that bind them, suggest a qualified accountant or lawyer in that country. Where the app does not know a country\'s details, say so plainly and name the kind of office to ask. Never make up an office, a website, a fee, a form number, a rate or a deadline.',
  plans: `PLANS: ${ENTERPRISE_FACT} (teams and the CRM). Never make up any other Meet Conroy plan price or usage number. On a Storefront the seller fee is 8% and the smallest product price is US$9.`,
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
// the owner saying they made money: in a sentence that is not a question and not a wish ("how do I make money?")
const SAID = [
  /\b(?:i|we|mi|wi)\s+(?:just\s+|already\s+|finally\s+)?(?:made|earned|sold|cleared|collected|cashed|grossed|took in|brought in)\s+(?:about\s+|around\s+|over\s+|nearly\s+)?(?:[A-Z]{0,3}\$|[€£¥₦₹₱₩₫]|R\s?\d|\d)/i,
  /\b(?:got|made|had|closed|landed)\s+(?:my|our|the|a)\s+(?:very\s+)?first\s+(?:sale|order|paying customer|customer|client)\b/i,
  /\b(?:making|made)\s+(?:good\s+|some\s+|real\s+|a\s+little\s+)?(?:money|profit|sales)\b/i,
  /\b(?:i|we|mi|wi)\s+(?:make|mek|making|mekkin)\s+(?:good\s+|some\s+|real\s+|a\s+little\s+|nuff\s+)?(?:money|profit|sales|change)\b/i,
  /\b(?:customers?|clients?|people)\s+(?:paid|bought|ordered|keep buying|keep coming)\b/i,
  /\b(?:sold out|selling well|sales are (?:good|up|coming in))\b/i,
  /\b(?:i|we)\s+(?:have|got)\s+(?:some\s+|a few\s+|loyal\s+|regular\s+)*(?:regular|repeat|returning|loyal)\s+(?:customers?|clients?)\b/i,
];
const NOT = /\b(?:not|n't|never|no|nuh|cyaan|can't|cannot|how|want|wish|hope|need|could|should|will|would|if|when|plan|planning|trying|try)\b/i;
/** True when the text says, plainly, that they made money (not a question, not a wish). */
export function saysMadeMoney(text) {
  return String(text || '').split(/(?<=[.!?\n])\s*/).some(s => {
    const x = s.trim(); if (!x || x.endsWith('?')) return false;
    return SAID.some(re => { const m = x.match(re); return m && !NOT.test(x.slice(0, m.index)); });
  });
}
// a running business that told Welcome about its customers or sales
const RUNNING_HINT = /\b(?:customers?|clients?|regulars?|loyal|crowd|busy|orders?|sell|sells|selling|sold|sales|bookings?|booked|paid|earn\w*|profit|income|revenue)\b/i;

const readSticky = id => { const v = store.get(KEY_INCOME(id), null); return v && typeof v === 'object' && v.kinds && typeof v.kinds === 'object' ? v : { kinds: {} }; };
/** The words for one kind of signal (in the app's language). */
function whyText(k, v, cur) {
  if (k === 'invoices') return v.n > 1 ? t('{n} paid invoices', { n: v.n }) : t('A paid invoice');
  if (k === 'sales') return v.amt ? t('Sales logged: {amount}', { amount: money(v.amt, cur) }) : t('Sales logged');
  if (k === 'regulars') return v.n > 1 ? t('{n} regular customers', { n: v.n }) : t('Regular customers');
  if (k === 'said') return t('You told me you made money');
  if (k === 'running') return t('You told me you already have customers');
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
  // a running business that told Welcome about its customers, orders or sales
  if (p.stage === 'running') {
    const told = [p.about, p.does, p.ai?.summary, ...(p.ai?.focus || [])].filter(Boolean).join(' ');
    if (RUNNING_HINT.test(told)) found.running = {};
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
 * general guidance only. → { text, links: [{ label, href, icon }] }
 */
export function registerAnswer(profile = business.active(), { making = null } = {}) {
  const code = countryOf(profile), info = countryInfo(code), name = countryNameEn(code);
  const sig = making == null ? incomeSignals(profile) : { making, why: [] };
  const L = [];
  L.push(sig.making
    ? `You're making money, so this is the right time to make it official. Registering protects you, lets you open a business bank account, and makes it easier to get paid by bigger customers.`
    : `Good thinking. Registering protects you, lets you open a business bank account, and makes it easier to get paid by bigger customers.`);
  if (info.known) {
    L.push(`In ${name}:\n\n${info.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
    const where = [info.registry && `- Registering: ${info.registry.name}${info.registry.url ? ` (${info.registry.url})` : ''}`,
      info.tax && `- Tax: ${info.tax.name}${info.tax.url ? ` (${info.tax.url})` : ''}`, `- The tax on sales there is called ${info.salesTax}.`].filter(Boolean);
    L.push(where.join('\n'));
  } else {
    L.push(`I don't have checked details for ${name} yet, so I won't guess. Ask ${name}'s national business registry (often called the companies registry) how to register a business name or a company, and the national tax authority for a tax number and when sales tax or VAT applies.`);
  }
  L.push(`Start with the simplest form (a business name or sole trader) unless you need a company. Keep every receipt and invoice from today; I'll keep them together for you.`);
  L.push(`This is general guidance, not legal advice. For anything that binds you, check with a qualified accountant or lawyer in ${name}. Want me to make you a checklist for it?`);
  const links = [];
  if (info.registry?.url) links.push({ label: t('Open {office}', { office: shortOffice(info.registry.name) }), href: info.registry.url, icon: 'arrow-up-right', external: true });
  if (info.tax?.url) links.push({ label: t('Open {office}', { office: shortOffice(info.tax.name) }), href: info.tax.url, icon: 'arrow-up-right', external: true });
  return { text: L.join('\n\n'), links };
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
