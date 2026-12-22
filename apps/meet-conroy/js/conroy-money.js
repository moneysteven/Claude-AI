// js/conroy-money.js · Conroy's money actions (docs/CHANGES-2026-12-16.md D5; Build B). Owned by Build B.
//
// Conroy can PREPARE any money action, but nothing is created, sent, refunded, paid out or frozen until the person
// presses Confirm on a card they can correct. Payments run through Whop, Inc. (a separate company): every card says so.
//
//   moneyIntent(text)                 the local matcher (English + common Patois) → { action, fields, missing } | null
//   smartMoneyIntent(text, { signal }) the Smart model, only the person's own words → the same (a pre-fill only) | null
//   MONEY_SYSTEM                      what the Smart model is told (asks for { action, fields } JSON, nothing else)
//   newCard(intent, { bizId })        a card object for a message (msg.money); moneyCardHTML(card) draws it
//   handleMoneyAct(act, li, opts)     the data-act="money-*" buttons (Confirm, Cancel, Open in Money, Unlock, …)
//   persistCard(card) / restoreCard() what the chat history may keep (D5): never a figure, a last four or a buyer's
//                                     email or phone; balance, card and payout cards are kept only as "money-locked"
//   scrubCardNumbers(text)            replaces anything that looks like a card number (13 to 19 digits)
//
// js/money.js (Build A) is loaded with a dynamic import (ready()), never a static one: if it is missing, Conroy says
// "Money isn't ready yet." and stays usable. money.unlockMoney() is the only door to the code; this file never calls
// lock.js, pin.js or password.js. The sale last shown or named in this chat (for "Refund that order") is held in
// memory only.
import { icon } from './icons.js';
import { esc, toast, announce, dlButton, runDownload } from './ui.js';
import { t } from './i18n.js';
import { ask } from './ai.js';
import * as data from './data.js';
import * as business from './business.js';
import { amountCents } from './amount.js';
import { needed as askNeeded, usedLine, FRAME as ASKF, signOf } from './ask.js';

export const ACTIONS = ['link', 'receipt', 'receipts-today', 'balance', 'card', 'card-freeze', 'card-unfreeze', 'refund', 'withdraw', 'promo'];
/** Nothing about these shows before the code, and they are never kept in the chat history (only "money-locked"). */
export const CODE_FIRST = new Set(['balance', 'card', 'card-freeze', 'card-unfreeze', 'withdraw']);
// A receipt typed on a card is paid by cash, bank transfer or other: "Card through Whop" is only on a receipt made from
// the Whop sale itself (receipts-today, or the sale in Money), so a hand-typed one can never pass as paid through Whop (F5)
const PAID_BY = ['cash', 'bank', 'other'];

/* ================================================================== js/money.js, loaded on demand */
let M = null, loading = null;
/** → Promise<money module | null> */
export function ready() {
  if (M) return Promise.resolve(M);
  if (!loading) loading = import('./money.js').then(m => (M = m)).catch(() => { loading = null; return null; });
  return loading;
}
export const loaded = () => M;
export function notReady() { toast(t('Money isn’t ready yet.'), { icon: 'info' }); }
/** Keeps an open Money section open while the person works on a card. */
export function touch() { try { M?.touchMoney(); } catch (e) {} }

/* ================================================================== small helpers */
const tr = (s, v) => esc(t(s, v));
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const low = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'");
const cap1 = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const today = () => data.jaToday();
const usd = c => esc(M ? M.fmtUSD(c) : '');
/** 'US$' or the business's own sign (J$), for "Price each" on the receipt card (U28) */
const curSignOf = code => (!code || String(code).toUpperCase() === 'USD' ? 'US$' : (data.currencySign?.(code) || String(code).toUpperCase()));
/** "40", "40.5", "US$40", "$1,200.00", "9,99" → cents, or NaN (js/amount.js: a comma before 1 or 2 final digits is cents) */
export function centsOf(raw) { return amountCents(raw); }
const dollars = c => (Number.isFinite(c) ? (c / 100).toFixed(2) : '');
const NUM = { a: 1, an: 1, one: 1, wan: 1, two: 2, three: 3, tree: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
// anything that looks like a card number: 13 to 19 digits, spaces or dashes allowed between them
const CARD_RUN = /\b(?:\d[ -]?){12,18}\d\b/g;
export const hasCardNumber = s => { CARD_RUN.lastIndex = 0; const r = CARD_RUN.test(String(s || '')); CARD_RUN.lastIndex = 0; return r; };
export function scrubCardNumbers(s) { return String(s ?? '').replace(CARD_RUN, () => t('[card number removed]')); }

/* ================================================================== what the person wants (local first) */
const WORDS = /\b(?:links?|receipts?|invoices?|balance|cards?|refunds?|withdraw\w*|payouts?|promos?|discounts?|coupons?)\b/i;
/** The Smart path is tried only when the message names one of these money words (and is not about a business card). */
export const hasMoneyWords = s => WORDS.test(String(s || '')) && !/\bbusiness\s+cards?\b|\bv-?card\b/i.test(String(s || ''));
/** A price in the words: US$40, $40, 40 US, 40 dollars, "at 40". → cents or NaN */
function priceIn(text) {
  const s = String(text || '');
  if (priceKind(s) === 'local') return NaN;                // J$2,000 is not US$2,000: the card asks (B30)
  const m = s.match(/(?:\bus\s*\$|\busd\s*|\$)\s*(\d(?:\d|[.,](?=\d))*)/i) || s.match(/\b(\d(?:\d|[.,](?=\d))*)\s*(?:us\b|usd\b|us\s*dollars?\b|dollars?\b|bucks\b)/i)
    || s.match(/\b(?:at|fi|for)\s+(\d(?:\d|[.,](?=\d))*)\b(?!\s*(?:%|percent|per cent|am|pm|o'?clock|people|times|days?|weeks?|months?))/i);
  return m ? centsOf(m[1]) : NaN;
}
/** How a price was said: 'usd' (US$40, $40, 40 dollars), 'local' (J$2,000, TT$50, 2000 JMD), 'bare' (just 40), '' (none) */
const LOCAL_RX = /(?:^|[^a-z])(?!us\$)[a-z]{1,3}\$\s*\d|\b(?:jmd|ttd|bbd|xcd|gyd|bzd|bsd|kyd)\s*\d|\d\s*(?:jmd|ttd|bbd|xcd|gyd|bzd|bsd|kyd)\b|\bjamaican\s+dollars?\b/i;
export function priceKind(text) {
  const s = String(text || '');
  if (LOCAL_RX.test(s)) return 'local';
  if (/\bus\s*\$|\busd\b|(?:^|[^a-z])\$\s*\d|\d\s*(?:us\b|usd\b|us\s*dollars?\b|dollars?\b|bucks\b)/i.test(s)) return 'usd';
  return /\b(?:at|fi|for)\s+\d|\d/.test(s) && Number.isFinite(numIn(s)) ? 'bare' : '';
}
const numIn = s => { const m = String(s || '').match(/(\d(?:\d|[.,](?=\d))*)/); return m ? amountCents(m[1]) : NaN; };
const PRODUCT_STOP = new Set(['my', 'mi', 'the', 'a', 'an', 'di', 'of', 'and']);
/** "braids" → the Storefront product whose title holds every word, else null */
function productFor(words) {
  if (!M || !words) return null;
  const w = low(words).split(/[^a-z0-9]+/).filter(x => x && !PRODUCT_STOP.has(x));
  if (!w.length) return null;
  const list = M.listProducts();
  const stem = x => x.replace(/(?:es|s)$/, '');
  return list.find(p => low(p.title) === low(words)) || list.find(p => { const pw = low(p.title).split(/[^a-z0-9]+/).map(stem); return w.every(x => pw.includes(stem(x))); }) || null;
}
const singular = (word, qty) => {
  if (qty <= 1 || !/s$/i.test(word) || /ss$/i.test(word)) return word;
  if (/(?:x|ch|sh)es$/i.test(word)) return word.slice(0, -2);
  return word.slice(0, -1);
};
/** "2 wigs and a cap" → [{ desc: 'Wig', qty: 2 }, { desc: 'Cap', qty: 1 }] */
function itemsIn(s) {
  return String(s || '').replace(/[.!?]+$/, '').split(/\s*(?:,|&|\+|\band\b|\ban'|\bplus\b)\s*/i).map(x => x.trim()).filter(Boolean).slice(0, 10).map(x => {
    const m = x.match(/^(\d{1,2}|a|an|one|wan|two|three|tree|four|five|six|seven|eight|nine|ten)\s+(.+)$/i);
    let qty = 1, name = x;
    if (m) { qty = /^\d/.test(m[1]) ? Number(m[1]) : NUM[low(m[1])] || 1; name = m[2]; }
    name = name.replace(/\b(?:today|yesterday|tiday)\b.*$/i, '').replace(/^(?:of|di|the)\s+/i, '').trim();
    const ws = name.split(/\s+/); ws[ws.length - 1] = singular(ws[ws.length - 1], qty);
    return { desc: clip(cap1(ws.join(' ')), 120), qty: Math.min(99, Math.max(1, qty)) };
  }).filter(i => i.desc && !/^(?:it|them|dem|that|this)$/i.test(i.desc));
}
const NOT_NAME = /^(?:me|mi|my|a|an|the|di|out|her|him|them|dem|it|that|this|today|receipt|receipts|my|our|us|you)$/i;
/** The buyer's name in "Send Tasha a receipt…" / "receipt for Tasha for…" / "receipt fi Tasha…" (original case). */
function buyerIn(raw) {
  let m = raw.match(/\b(?:send|give|mek|make|write|do|email|whatsapp)\s+(\S+(?:\s+\S+){0,2}?)\s+(?:(?:a|an|di|the)\s+)?receipt\b/i);
  if (m && !NOT_NAME.test(m[1].split(/\s+/)[0]) && /^[\p{L}][\p{L}\p{M}'’.-]*(?:\s+[\p{L}][\p{L}\p{M}'’.-]*)*$/u.test(m[1])) return { name: m[1], rest: raw.slice(m.index + m[0].length) };
  m = raw.match(/\breceipt\s+(?:to|fi|for)\s+([A-Z][\w'’.-]*(?:\s+[A-Z][\w'’.-]*)?)/);
  if (m && !NOT_NAME.test(m[1].split(/\s+/)[0])) return { name: m[1], rest: raw.slice(m.index + m[0].length) };
  return { name: '', rest: raw.replace(/^[\s\S]*?\breceipt\b/i, '') };
}
/** The person's choice of how they were paid, only when they said it. */
function paidByIn(s) {
  if (/\bcash\b/i.test(s)) return 'cash';
  if (/\bbank\s*transfer\b|\btransfer(?:red)?\b/i.test(s)) return 'bank';
  return '';                // "through Whop": not a hand-typed receipt (the card says to make it from the sale)
}

/**
 * The local matcher (D5). → { action, fields, missing: [] } | null.
 * "Invoice Tasha for…" stays on the existing path (Quotes & Invoices), so it returns null.
 */
export function moneyIntent(text) {
  const raw = String(text || '').trim(), s = low(raw);
  if (!raw || raw.length > 600) return null;
  if (/\binvoice\b/.test(s) && !/\breceipts?\b/.test(s)) return null;
  const isBizCard = /\bbusiness\s+cards?\b|\bv-?card\b/.test(s);
  const out = (action, fields = {}) => ({ action, fields, missing: missingOf(action, fields) });

  // the Whop card: unfreeze, freeze, or a question about it
  if (!isBizCard && /\bcard\b/.test(s)) {
    if (/\b(?:unfreeze|un-freeze|unlock|unblock|reactivate|turn\s+(?:back\s+)?on|switch\s+(?:back\s+)?on)\b[^.?!]*\bcard\b/.test(s)) return out('card-unfreeze');
    if (/\b(?:freeze|block|lock|stop|pause|cut\s+off)\b[^.?!]*\bcard\b|\bcard\b[^.?!]*\b(?:freeze|block)\b/.test(s)) return out('card-freeze');
  }
  // receipts for today's sales (a batch)
  if (/\breceipts?\b/.test(s) && /\b(?:today'?s?|tiday'?s?|todays)\b/.test(s) && /\bsales?\b|\borders?\b|\beverybody\b|\ball\b/.test(s)) return out('receipts-today', { mode: 'each' });
  // one receipt
  if (/\breceipt\b/.test(s)) {
    const b = buyerIn(raw);
    const after = b.rest.replace(/^\s*(?:for|fi|fa|with)\s+/i, '').replace(/\b(?:by|on|via|through)\s+(?:whatsapp|email|e-mail)\b.*$/i, '').replace(/\b(?:she|he|they|dem)\s+paid\b.*$/i, '').replace(/\bpaid\s+(?:in\s+)?(?:cash|by\s+bank\s+transfer|through\s+whop)\b.*$/i, '');
    const items = itemsIn(after).map(i => { const p = productFor(i.desc); return { ...i, price: p ? dollars(p.priceCents) : '' }; });
    const then = /\bwhats\s?app\b|\bwa\b/i.test(raw) ? 'whatsapp' : /\be-?mail\b/i.test(raw) ? 'email' : 'make';
    // B34: the day they paid and the currency are not assumed (the card asks), unless the words say "today" or "yesterday"
    const day = /\b(?:today|tiday)\b/i.test(raw) ? today() : /\byesterday\b/i.test(raw) ? data.addDays(today(), -1) : '';
    // the currency when the words say it ("2500 J$", "US$40"); otherwise the card asks it, or Conroy picks it and says so
    const cs = /\bus\s*\$|\busd\b/i.test(raw) ? 'USD' : /\bj\s*\$|\bjmd\b/i.test(raw) ? 'JMD' : '';
    return out('receipt', { buyer: clip(b.name, 80), items, paidBy: paidByIn(raw), paidOn: day || today(), paidSaid: !!day, then, ...(cs ? { currency: cs, currencySaid: true } : {}) });
  }
  // refund
  if (/\brefund\b|\bmoney\s+back\b|\bgive\s+(?:\w+\s+)?(?:back\s+)?(?:her|him|them|dem)\s+(?:back\s+)?(?:her|his|their|dem)?\s*money\b/.test(s)) {
    const m = raw.match(/\brefund\s+(?:to\s+)?([A-Z][\w'’-]+)/);
    const name = m && !/^(?:That|The|This|My|Mi|It|Her|Him|Them|Dem|Di|An?|Last|Today)$/.test(m[1]) ? m[1] : '';
    const c = priceIn(raw);
    return out('refund', { buyer: name, amount: Number.isFinite(c) ? dollars(c) : '', named: !!name && Number.isFinite(c) });
  }
  // withdraw / payout
  if (/\b(?:withdraw|cash\s*out|pay\s*out\s+(?:my|mi)|send\s+(?:my|mi|all\s+(?:my|mi))\s+money\s+to\s+(?:my|mi)\s+bank|(?:move|transfer|put)\s+(?:my|mi)\s+money\s+(?:in)?to\s+(?:my|mi)\s+bank|tek\s+out\s+(?:my|mi)\s+money)\b/.test(s)) {
    const c = priceIn(raw);
    return out('withdraw', { amount: Number.isFinite(c) ? dollars(c) : '' });
  }
  // balance (and "when is my payout?")
  if ((/\bbalance\b/.test(s) && !/\bwork.?life\b|\bbalance\s+(?:of|between)\b/.test(s))
    || /\bhow\s+much\s+(?:money\s+)?(?:do\s+|does\s+)?(?:i|mi)\s+(?:have|got|av|hav|ave)\b/.test(s) || /\bwha(?:t|'s)?\s+mi\s+(?:have|av|got)\b/.test(s)
    || /\bpayouts?\b/.test(s)) return out('balance');
  // a question about the Whop card (its status, limit, "what's my card number")
  if (!isBizCard && /\b(?:my|mi)\s+(?:whop\s+)?card\b|\bwhop\s+card\b|\bcard\s+(?:number|details|limit)\b/.test(s)) return out('card');
  // promo code
  if (/\b(?:promo|discount|coupon)\s*codes?\b|\bcoupons?\b|\bpromo\b[^.?!]*\b\d{1,2}\s*(?:%|percent|per\s+cent)\b|\b\d{1,2}\s*(?:%|percent|per\s+cent)\s+off\b[^.?!]*\bcode\b/.test(s)
    && !/\b(?:post|caption|flyer|video|reel|story|picture)\b/.test(s)) {
    const pm = s.match(/\b(\d{1,2})\s*(?:%|percent|per\s+cent)/);
    const cm = raw.match(/\b(?:code|called|named)\s+([A-Z0-9]{3,20})\b/) || raw.match(/\b([A-Z][A-Z0-9]{2,19})\b/);
    const typed = cm && !/^(?:US|USD|WHOP|FOR|OFF|THE|AND)$/i.test(cm[1]) ? cm[1].toUpperCase() : '';
    // B31: no made-up code. The card asks what people type (SAVE{n} is one tap); "just do it" uses it and says so
    return out('promo', { code: typed || (pm ? `SAVE${pm[1]}` : ''), codeSaid: !!typed, percent: pm ? pm[1] : '', endsOn: '' });
  }
  // payment link
  if (/\blinks?\b/.test(s) && !/\b(?:bio|instagram|insta|facebook|tiktok|website|storefront)\b/.test(s)) {
    const c = priceIn(raw);
    const strong = /\b(?:payment|pay|checkout|whop)\s+links?\b/.test(s);
    const forMy = raw.match(/\blinks?\b[\s\S]*?\b(?:for|fi|fa)\s+(?:my|mi)\s+(.+?)(?=\s+(?:at|for|fi|@)\s+(?:us\s*\$|\$)?\s*\d|\s*[,.;!?]|\s+(?:every|each|per|monthly|a\s+month)\b|\s+\d|$)/i)
      || (strong ? raw.match(/\blinks?\b[\s\S]*?\b(?:for|fi|fa)\s+(?:the|di|a|an)?\s*(.+?)(?=\s+(?:at|for|fi|@)\s+(?:us\s*\$|\$)?\s*\d|\s*[,.;!?]|\s+(?:every|each|per|monthly|a\s+month)\b|\s+\d|$)/i) : null);
    if (!strong && !forMy && !(Number.isFinite(c) && /\b(?:make|mek|create|set\s+up|gimme|give\s+me|new)\b/.test(s))) return null;
    // "for 40", "for US$40", "for 40 dollars" is the amount, not what the payment is for: no title, so the card asks
    // "What is the payment for?" (B-05)
    const said = forMy ? clip(forMy[1].replace(/\b(?:link|payment)\b/gi, ''), 80) : '';
    const words = /^(?:us\s*\$|usd|j\s*\$|jmd|\$)?\s*[\d.,\s]*\d[\d.,\s]*(?:\s*(?:us\s*dollars?|dollars?|usd|jmd|bucks))?$/i.test(said) ? '' : said;
    const p = productFor(words);
    const title = p ? p.title : cap1(words);
    const priceC = Number.isFinite(c) ? c : p ? p.priceCents : NaN;
    const billing = /\b(?:every|evry|ebery|each|per|a)\s+month\b|\bmonthly\b/.test(s) ? 'monthly' : 'one_time';
    // B32: one payment is not assumed when they did not say (the card asks "One payment, or every month?")
    const billingSaid = billing === 'monthly' || /\bone[- ]?(?:time|off)\b|\bonce\b|\bsingle\s+payment\b|\bone\s+payment\b/.test(s);
    const lm = s.match(/\b(?:only|just|limit(?:ed)?(?:\s+to)?)\s+(\d{1,4})\b/);
    return out('link', { title, titleSaid: !!words && !p, price: Number.isFinite(priceC) ? dollars(priceC) : '', billing, billingSaid, priceKind: priceKind(raw), said: dollars(numIn(raw)), limit: lm ? lm[1] : '', endsOn: '' });
  }
  return null;
}
function missingOf(action, f) {
  const miss = [];
  if (action === 'link') { if (!f.title) miss.push('title'); if (!f.price) miss.push('price'); }
  if (action === 'receipt') { if (!f.buyer) miss.push('buyer'); if (!f.items?.length || f.items.some(i => !i.price)) miss.push('items'); if (!f.paidBy) miss.push('paidBy'); }
  if (action === 'promo') { if (!f.code) miss.push('code'); if (!f.percent) miss.push('percent'); }
  return miss;
}

/* ================================================================== the Smart path (only the person's words) */
export const MONEY_SYSTEM = `MONEY: You read ONE message from a small-business owner using the Meet Conroy app and decide which money action they want. Payments run through Whop, a separate company. Answer with JSON only, in this shape: {"action": "...", "fields": {...}}.
Actions and their fields:
- "link": a payment link. fields: title, price (US dollars, a number), billing ("one_time" or "monthly").
- "receipt": a receipt for someone who paid. fields: buyer, items ([{"desc", "qty", "price"}]), paidBy ("cash", "bank" or "other").
- "receipts-today": receipts for today's sales. No fields.
- "balance": they want to see their balance or payouts. No fields.
- "card": a question about their Whop card. No fields.
- "card-freeze" or "card-unfreeze": freeze or unfreeze their Whop card. No fields.
- "refund": refund a sale. fields: buyer, amount (US dollars, a number).
- "withdraw": move money to their bank. fields: amount (US dollars, a number).
- "promo": a promo code. fields: code (letters and numbers), percent (a number).
- "none": anything else, including invoices.
Use only what the message says: never invent a name, an item, a price or an amount; leave a field out when the message does not say it. Never write a card number. ${'Reply with the JSON only.'}`;

/** Clip and check what the Smart model filled in (a pre-fill only: the person still checks it and presses Confirm). */
function fromSmart(action, f) {
  f = f && typeof f === 'object' && !Array.isArray(f) ? f : {};
  const num = v => (typeof v === 'number' || typeof v === 'string' ? centsOf(String(v)) : NaN);
  const out = {};
  if (action === 'link') {
    out.title = clip(scrubCardNumbers(f.title), 80);
    const c = num(f.price); out.price = Number.isFinite(c) && c > 0 ? dollars(c) : '';
    out.billing = f.billing === 'monthly' ? 'monthly' : 'one_time'; out.limit = ''; out.endsOn = '';
  } else if (action === 'receipt') {
    out.buyer = clip(scrubCardNumbers(f.buyer), 80);
    out.items = (Array.isArray(f.items) ? f.items : []).slice(0, 10).map(i => {
      const q = Math.round(Number(i?.qty)); const c = num(i?.price);
      return { desc: clip(scrubCardNumbers(i?.desc), 120), qty: Number.isFinite(q) && q >= 1 && q <= 99 ? q : 1, price: Number.isFinite(c) && c >= 0 ? dollars(c) : '' };
    }).filter(i => i.desc);
    out.paidBy = PAID_BY.includes(f.paidBy) ? f.paidBy : ''; out.paidOn = today(); out.then = 'make';
  } else if (action === 'refund') {
    out.buyer = clip(f.buyer, 40).replace(/[^\p{L}\p{M}' .-]/gu, ''); const c = num(f.amount); out.amount = Number.isFinite(c) && c > 0 ? dollars(c) : '';
  } else if (action === 'withdraw') {
    const c = num(f.amount); out.amount = Number.isFinite(c) && c > 0 ? dollars(c) : '';
  } else if (action === 'promo') {
    const code = String(f.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    out.code = /^[A-Z0-9]{3,20}$/.test(code) ? code : '';
    const p = Math.round(Number(f.percent)); out.percent = Number.isFinite(p) && p >= 1 && p <= 90 ? String(p) : ''; out.endsOn = '';
  } else if (action === 'receipts-today') out.mode = 'each';
  return out;
}
/** → { action, fields, missing, smart: true } | null. Sends only the person's own words (no business data). */
export async function smartMoneyIntent(text, { signal } = {}) {
  const words = scrubCardNumbers(String(text || '')).slice(0, 2000);
  if (!words.trim()) return null;
  let r = null;
  try { r = await ask({ system: MONEY_SYSTEM, input: words, json: true, business: false, tier: 'quick', signal }); } catch (e) { r = null; }
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const action = String(r.action || '');
  if (!ACTIONS.includes(action)) return null;                // 'none', 'invoice' and anything unknown → the normal reply
  const fields = fromSmart(action, r.fields);
  return { action, fields, missing: missingOf(action, fields), smart: true };
}

/* ================================================================== the cards */
const LAST = new Map();                                     // bizId → the sale last shown or named in this chat (memory only)
export const lastSale = bizId => LAST.get(bizId) || null;
export function noteSale(bizId, saleId) { if (bizId && saleId) LAST.set(bizId, String(saleId)); }

/** Conroy's words before a card. Each ends "It runs through Whop." */
const LEAD = {
  link: () => t('Here’s a payment link for you to check. Nothing is made until you press Confirm. It runs through Whop.'),
  receipt: () => t('Here’s the receipt. Fill in what’s missing, then press Confirm. It runs through Whop.'),
  'receipts-today': () => t('Here are today’s sales. Untick any you don’t want, then press Confirm. It runs through Whop.'),
  balance: () => t('Your balance is behind your code. Unlock it and I’ll show you. It runs through Whop.'),
  card: () => t('Your Whop card is behind your code. I only ever show its last four digits. It runs through Whop.'),
  'card-freeze': () => t('I can freeze your Whop card. Type your code first, then confirm. It runs through Whop.'),
  'card-unfreeze': () => t('I can unfreeze your Whop card. Type your code first, then confirm. It runs through Whop.'),
  refund: () => t('Check the sale and the amount. I’ll ask for your code when you press Confirm. It runs through Whop.'),
  withdraw: () => t('Type your code first, then pick how much to withdraw. It runs through Whop.'),
  promo: () => t('Here’s your promo code to check. Nothing is made until you press Confirm. It runs through Whop.'),
};
export const leadFor = action => (LEAD[action] ? LEAD[action]() : '');

const refundable = s => s.status === 'paid' || s.status === 'part-refunded';
/** A new card for a message. intent: { action, fields } */
export function newCard(intent, { id, bizId = business.active().id } = {}) {
  const action = intent.action, f = { ...(intent.fields || {}) };
  const card = { id: String(id || `mc${Date.now().toString(36)}`), action, state: CODE_FIRST.has(action) ? 'locked' : 'pending', f, ref: null, err: {} };
  if (action === 'refund' && M) {
    const sales = M.listSales({ bizId, limit: 500 }).filter(refundable);
    const named = f.buyer ? M.findSale(f.buyer, { bizId }) : null;
    const last = sales.find(x => x.id === LAST.get(bizId));
    const chosen = f.saleId ? sales.find(x => x.id === f.saleId) : null;
    const pick = chosen || (named && refundable(named) ? named : null) || last || sales[0] || null;
    f.saleId = pick ? pick.id : '';
    if (pick && !f.amount) f.amount = dollars(pick.totalCents - (pick.refundedCents || 0));
    f.reason = '';
    if (pick) noteSale(bizId, pick.id);
  }
  if (action === 'receipts-today' && M) {
    const sales = M.listSales({ bizId, day: today(), limit: 500 });
    f.ids = sales.filter(x => !x.receiptId && x.status !== 'waiting' && x.status !== 'refunded').map(x => x.id);
    f.mode = 'each';
    if (sales[0]) noteSale(bizId, sales[0].id);
  }
  if (action === 'receipt') {
    f.items = (f.items || []).length ? f.items : [{ desc: '', qty: 1, price: '' }];
    f.currency = f.currency || ((f.items || []).some(i => i.price) ? 'USD' : ownCurrency(bizId));
    f.phone = clientPhone(f.buyer, bizId);
    f.email = '';
  }
  // open at once when the Money section is already unlocked on this screen
  if (CODE_FIRST.has(action) && M && M.lockState().unlocked) card.state = 'open';
  return card;
}
/* ---------------------------------------------------------------- asking before guessing (round 5 B22, B30 to B35) */
const fmtD = c => (M ? M.fmtUSD(c) : `US$${(c / 100).toFixed(2)}`);
const saleLabel = x => `${x.buyer} · ${fmtD(x.totalCents - (x.refundedCents || 0))}`;
/**
 * The question card a money intent needs before its Whop card (null: nothing to ask, the card comes at once).
 * Asks only what the words did not say: the currency of a bare number or a local amount, one payment or every month,
 * what the payment is for, the code people type, when a code ends, when a buyer paid, which sale to refund.
 */
export function askFor(intent, text, { bizId = business.active().id, profile = null } = {}) {
  if (!intent || !M) return null;
  const f = intent.fields || {}, keys = [], vars = { local: signOf(ownCurrency(bizId)) };
  let job = '';
  if (intent.action === 'link') {
    job = 'fin.payment_link';
    if (f.priceKind === 'bare' || f.priceKind === 'local') { keys.push('link.amount'); vars.amount = f.said ? Number(f.said).toLocaleString('en-US', { maximumFractionDigits: 2 }) : ''; }
    if (!f.billingSaid) keys.push('link.repeat');
    if (!f.title) { keys.push('link.for'); vars.products = M.listProducts({ bizId }).slice(0, 4).map(p => p.title); }
    const c = centsOf(f.price);
    if (f.priceKind === 'usd' && Number.isFinite(c) && c > 0) vars.receive = fmtD(M.feeSplit(c).afterFeeCents);
  } else if (intent.action === 'promo') {
    job = 'fin.discount_code';
    if (!f.codeSaid) { keys.push('dc.code'); vars.percent = f.percent || ''; }
    if (!/\b(?:until|till|ends?|ending|expires?|for\s+\d+\s+days?|this\s+week(?:end)?|today\s+only)\b/i.test(text)) keys.push('dc.ends');
  } else if (intent.action === 'receipt') {
    job = 'fin.receipt';
    if (!f.paidSaid || !/\b(?:us\$|usd|j\$|jmd|dollars?)\b|\$/i.test(text)) keys.push('rc.paid');
  } else if (intent.action === 'refund') {
    job = 'fin.refund';
    if (!f.named) {
      keys.push('rf.sale');
      const sales = M.listSales({ bizId, limit: 500 }).filter(refundable);
      const named = f.buyer ? sales.filter(x => low(x.buyer).startsWith(low(f.buyer))) : sales;
      vars.sales = (named.length ? named : sales).slice(0, 4).map(x => ({ id: x.id, label: saleLabel(x) }));
    }
  }
  if (!job || !keys.length) return null;
  return askNeeded(job, { profile: profile || business.get(bizId) || business.active(), text, ctx: { keys, vars } });
}
/**
 * The answers (or Conroy's choices for anything skipped) go into the intent. Every choice Conroy made is listed in
 * fields.used and shows on the Confirm card: "I used: … Change any of these before you confirm."
 */
export function applyAnswers(intent, answers = {}, { bizId = business.active().id } = {}) {
  const f = intent.fields = { ...(intent.fields || {}) };
  const A = k => { const a = answers[k]; return a && a !== 'SKIPPED' ? a : null; };
  const used = [];
  if (intent.action === 'link') {
    const a = A('link.amount');
    if (f.priceKind === 'bare' || f.priceKind === 'local') {
      if (a && a.id === 'usd') f.price = f.said;
      else if (a && a.id === '__own') { const k = priceKind(a.own || a.value), c = numIn(a.own || a.value); f.price = k === 'local' || !Number.isFinite(c) ? '' : dollars(c); f.minNote = k === 'local'; }
      else if (a && a.id === 'local') { f.price = ''; f.minNote = true; }
      else if (f.priceKind === 'bare') { f.price = f.said; used.push(fmtD(centsOf(f.said))); }
      else { f.price = ''; f.minNote = true; }
    }
    const r = A('link.repeat');
    if (r) f.billing = r.id === 'monthly' ? 'monthly' : 'one_time';
    else if (!f.billingSaid) { f.billing = 'one_time'; used.push(t('one payment')); }
    const w = A('link.for');
    if (w) { const p = productFor(w.value); f.title = p ? p.title : clip(w.value, 80); if (p && !f.price) f.price = dollars(p.priceCents); }
    else if (!f.title && M) {
      // skipped, or "just do it": the product they sell most recently, said in "I used" (ask-first.md, money jobs still confirm)
      const p0 = M.listProducts({ bizId })[0];
      if (p0) { f.title = p0.title; if (!f.price) f.price = dollars(p0.priceCents); }
    }
    // every fact Conroy chose is listed: a title they did not type themselves is "for {thing}" (B-05)
    if (f.title && !w && !f.titleSaid) used.push(t('for {thing}', { thing: f.title }));
  } else if (intent.action === 'promo') {
    const c = A('dc.code');
    if (c) f.code = clip(String(c.value).replace(/\s+/g, '').toUpperCase(), 20);
    else if (!f.codeSaid && f.code) used.push(t('the code {code}', { code: f.code }));
    const e = A('dc.ends');
    if (e && e.date) f.endsOn = e.date;
    else if (!e && 'dc.ends' in answers) used.push(t('no end date'));
  } else if (intent.action === 'receipt') {
    const a = A('rc.paid');
    if (a) {
      f.paidOn = a.id === 'yesterday' ? data.addDays(today(), -1) : a.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : today();
      f.paidSaid = true;
      if (a.id2) f.currency = a.id2 === 'USD' ? 'USD' : ownCurrency(bizId);
    } else if (!f.paidSaid) used.push(t('paid today'));
    // the currency Conroy picked when nobody said one is listed too (money: every chosen fact is shown, B-14)
    if (!(a && a.id2) && !f.currencySaid) {
      f.currency = f.currency || ((f.items || []).some(i => i.price) ? 'USD' : ownCurrency(bizId));
      used.push(signOf(f.currency));
    }
  } else if (intent.action === 'refund') {
    const a = A('rf.sale');
    const sale = a && M ? M.listSales({ bizId, limit: 500 }).find(x => (a.ids || [a.id]).includes(x.id)) : null;
    if (sale) { f.buyer = sale.buyer; f.saleId = sale.id; noteSale(bizId, sale.id); if (a.id2 === 'all') f.amount = dollars(sale.totalCents - (sale.refundedCents || 0)); else if (a.id2 === 'part') f.amount = ''; }
    else if (!f.named) {
      const sales = M ? M.listSales({ bizId, limit: 500 }).filter(refundable) : [];
      const pick = sales.find(x => x.id === LAST.get(bizId)) || sales[0];
      if (pick) used.push(t('the last sale ({sale}), all of it', { sale: saleLabel(pick) }));
    }
  }
  f.used = used;
  intent.missing = missingOf(intent.action, f);
  return intent;
}
const ownCurrency = bizId => { const b = business.get(bizId) || business.active(); return b.sample ? 'JMD' : String(b.currency || 'JMD').toUpperCase(); };
/** The phone from the Client List when exactly one name matches (the full name or the first name). */
function clientPhone(name, bizId) {
  const n = low(clip(name, 80)); if (!n) return '';
  const b = business.get(bizId) || business.active();
  let list = [];
  try {
    if (b.sample) list = data.DEMO.clients || [];
    else { const v = JSON.parse(localStorage.getItem(`mc-tools-clients-${b.id}`) || '[]'); list = Array.isArray(v) ? v.filter(c => c && typeof c.name === 'string') : []; }
  } catch (e) { list = []; }
  const hits = list.filter(c => low(c.name) === n || low(c.name).split(/\s+/)[0] === n);
  return hits.length === 1 ? clip(hits[0].phone, 40) : '';
}

/* ---------------------------------------------------------------- what the history may keep (D5) */
const FIELDS = {
  link: f => ({ title: clip(f.title, 80), price: clip(f.price, 14), billing: f.billing === 'monthly' ? 'monthly' : 'one_time', limit: clip(f.limit, 4), endsOn: /^\d{4}-\d{2}-\d{2}$/.test(f.endsOn || '') ? f.endsOn : '', used: usedOf(f), minNote: !!f.minNote }),
  receipt: f => ({ buyer: clip(f.buyer, 80), items: (Array.isArray(f.items) ? f.items : []).slice(0, 10).map(i => ({ desc: clip(i?.desc, 120), qty: Math.min(99, Math.max(1, Math.round(Number(i?.qty)) || 1)), price: clip(i?.price, 14) })),
    paidBy: PAID_BY.includes(f.paidBy) ? f.paidBy : '', paidOn: /^\d{4}-\d{2}-\d{2}$/.test(f.paidOn || '') ? f.paidOn : today(), currency: clip(f.currency, 3).toUpperCase(), then: ['make', 'whatsapp', 'email'].includes(f.then) ? f.then : 'make' , used: usedOf(f) }),
  'receipts-today': f => ({ ids: (Array.isArray(f.ids) ? f.ids : []).map(x => clip(x, 40)).slice(0, 100), mode: f.mode === 'all' ? 'all' : 'each' }),
  refund: f => ({ saleId: clip(f.saleId, 40), amount: clip(f.amount, 14), reason: clip(f.reason, 200), used: usedOf(f) }),
  promo: f => ({ code: clip(f.code, 20).toUpperCase(), percent: clip(f.percent, 2), appliesTo: clip(f.appliesTo, 40), endsOn: /^\d{4}-\d{2}-\d{2}$/.test(f.endsOn || '') ? f.endsOn : '',
    keep: (Array.isArray(f.keep) ? f.keep : []).map(x => clip(x, 40)).slice(0, 60), used: usedOf(f) }),
};
const usedOf = f => (Array.isArray(f.used) ? f.used : []).map(x => clip(x, 80)).filter(Boolean).slice(0, 6);
/** → what saveThread keeps for msg.money (never a figure, a last four, a buyer email or phone) */
export function persistCard(c) {
  if (!c || !ACTIONS.includes(c.action)) return undefined;
  if (CODE_FIRST.has(c.action) || c.state === 'gone') return { kind: 'money-locked', action: c.action };
  if (c.state === 'cancelled') return { kind: 'money-card', action: c.action, state: 'cancelled' };
  if (c.state === 'done') return { kind: 'money-card', action: c.action, state: 'done', ref: Array.isArray(c.ref) ? c.ref.map(x => clip(x, 40)).slice(0, 100) : clip(c.ref, 40) };
  return { kind: 'money-card', action: c.action, state: 'pending', fields: FIELDS[c.action] ? FIELDS[c.action](c.f || {}) : {} };
}
/** Back from the history: a pending card is pending again (never confirmed by itself). */
export function restoreCard(p, id) {
  if (!p || typeof p !== 'object' || !ACTIONS.includes(p.action)) return undefined;
  const base = { id: String(id || `mc${Date.now().toString(36)}`), action: p.action, f: {}, ref: null, err: {} };
  if (p.kind === 'money-locked' || CODE_FIRST.has(p.action)) return { ...base, state: 'gone' };
  if (p.kind !== 'money-card') return undefined;
  if (p.state === 'cancelled') return { ...base, state: 'cancelled' };
  if (p.state === 'done') return { ...base, state: 'done', ref: Array.isArray(p.ref) ? p.ref.map(x => clip(x, 40)).slice(0, 100) : clip(p.ref, 40) };
  const f = FIELDS[p.action] ? FIELDS[p.action](p.fields || {}) : {};
  if (p.action === 'receipt') { f.phone = clientPhone(f.buyer, business.active().id); f.email = ''; if (!f.items.length) f.items = [{ desc: '', qty: 1, price: '' }]; }
  return { ...base, state: 'pending', f };
}

/* ---------------------------------------------------------------- drawing a card */
const fid = (c, k) => `cxm-${c.id}-${k}`;
function errHTML(c, k) { return `<p class="cx-money__err" id="${fid(c, k)}-e" role="alert">${c.err?.[k] ? esc(c.err[k]) : ''}</p>`; }
const inv = (c, k) => (c.err?.[k] ? ' aria-invalid="true"' : '');
// one-word labels: literal t('…') calls, because the string list only takes loose sentences of two words or more (release check)
const WORD = { confirm: () => t('Confirm'), then: () => t('Then'), code: () => t('Code') };
const lbl = l => (typeof l === 'function' ? esc(l()) : tr(l));
function field(c, k, label, control, hint = '') {
  return `<div class="field cx-money__f cx-money__f--${k}"><label class="label" for="${fid(c, k)}">${lbl(label)}</label>${control}${hint ? `<p class="hint" id="${fid(c, k)}-h">${hint}</p>` : ''}${errHTML(c, k)}</div>`;
}
const desc = (c, k, hint) => `aria-describedby="${hint ? `${fid(c, k)}-h ` : ''}${fid(c, k)}-e"`;
const usdInput = (c, k, val, { hint = false, ph = '' } = {}) => `<div class="input-wrap cx-money__usd"><span class="cx-money__cur" aria-hidden="true"><bdi>US$</bdi></span><input class="input input--num" id="${fid(c, k)}" name="${k}" inputmode="decimal" autocomplete="off"${ph ? ` placeholder="${esc(ph)}"` : ''} value="${esc(val || '')}" ${desc(c, k, hint)}${inv(c, k)}></div>`;
const btn = (c, act, label, { cls = 'btn--quiet', ic = '', dis = false } = {}) => `<button type="${act === 'money-confirm' ? 'submit' : 'button'}" class="btn ${cls} btn--sm" data-act="${act}" data-card="${esc(c.id)}"${dis ? ' disabled' : ''}>${ic ? icon(ic) : ''}<span>${lbl(label)}</span></button>`;
const openBtn = c => btn(c, 'money-open', 'Open in Money', { ic: 'arrow-up-right' });

function shell(c, { title, body = '', sum = '', acts = '', form = false }) {
  const sample = M ? M.isSampleBiz() : false;
  const usedL = c.state !== 'done' && c.state !== 'cancelled' ? usedLine(c.f?.used) : '';
  const note = `${c.f?.minNote && c.state !== 'done' ? `<p class="ask-used">${esc(ASKF.minLink())}</p>` : ''}${usedL ? `<p class="ask-used" data-used>${esc(usedL)}</p>` : ''}`;
  const inner = `${note}${body}${sum ? `<p class="cx-money__sum" data-sum aria-live="polite">${sum}</p>` : ''}
      <p class="cx-money__whop">${icon('shield', { size: 14 })}<span>${tr(M ? M.WHOP_LINE : 'Payments by Whop')}</span></p>
      <div class="cx-money__acts">${acts}</div>`;
  return `<li class="cx-money-li" data-money-card="${esc(c.id)}" data-action="${esc(c.action)}" data-state="${esc(c.state)}">
    <aside class="card cx-money" aria-labelledby="${fid(c, 't')}">
      <div class="cx-money__head">
        <p class="eyebrow eyebrow--gold">${icon('money', { size: 14 })}<span>${tr('Payments by Whop')}</span></p>
        ${sample ? `<span class="pill pill--caps pill--gold">${tr('Sample')}</span>` : ''}
      </div>
      <h3 class="cx-money__t" id="${fid(c, 't')}" tabindex="-1">${title}</h3>
      ${form ? `<form class="cx-money__form" novalidate data-money-form="${esc(c.id)}">${inner}</form>` : inner}
    </aside>
  </li>`;
}
const TITLES = {
  link: 'New payment link', receipt: 'New receipt', 'receipts-today': 'Receipts for today’s sales', balance: 'Your Whop balance', card: 'Your Whop card',
  'card-freeze': 'Freeze your Whop card', 'card-unfreeze': 'Unfreeze your Whop card', refund: 'Refund a sale', withdraw: 'Withdraw', promo: 'New promo code',
};
const titleOf = c => tr(TITLES[c.action] || 'Payments by Whop');

/** The card's HTML (an <li> for the chat list). */
export function moneyCardHTML(c) {
  if (!c) return '';
  if (c.state === 'gone') {
    return `<li class="cx-money-li is-gone" data-money-card="${esc(c.id)}" data-action="${esc(c.action)}" data-state="gone">
      <aside class="card cx-money cx-money--gone" aria-labelledby="${fid(c, 't')}"><p class="cx-money__gone" id="${fid(c, 't')}" tabindex="-1">${icon('lock', { size: 16 })}<span>${tr('Locked. Ask again to see it.')}</span></p></aside></li>`;
  }
  if (c.state === 'cancelled') {
    return `<li class="cx-money-li is-gone" data-money-card="${esc(c.id)}" data-action="${esc(c.action)}" data-state="cancelled">
      <aside class="card cx-money cx-money--gone" aria-labelledby="${fid(c, 't')}"><p class="cx-money__gone" id="${fid(c, 't')}" tabindex="-1">${icon('close', { size: 16 })}<span>${tr('Cancelled. Nothing was made.')}</span></p></aside></li>`;
  }
  if (!M) {
    return `<li class="cx-money-li" data-money-card="${esc(c.id)}" data-action="${esc(c.action)}" data-state="wait">
      <aside class="card cx-money" aria-labelledby="${fid(c, 't')}" aria-busy="true"><p class="cx-money__gone" id="${fid(c, 't')}"><conroy-thinking size="small" label="${esc(tr('Getting it ready…'))}" announce="off"></conroy-thinking></p></aside></li>`;   // A8: a small brain while the card's code loads
  }
  try { return (DRAW[c.action] || (() => ''))(c); } catch (e) { console.error(e); return ''; }
}

const DRAW = {
  link(c) {
    const f = c.f;
    if (c.state === 'done') {
      const l = M.listLinks().find(x => x.id === c.ref);
      if (!l) return shell(c, { title: tr('Payment link ready.'), body: `<p class="cx-money__p">${tr('It’s in Money, under Payment links.')}</p>`, acts: openBtn(c) });
      return shell(c, { title: tr('Payment link ready.'),
        body: `<p class="cx-money__big"><bdi translate="no">${esc(l.title)}</bdi> · <span class="tnum">${usd(l.priceCents)}</span>${l.billing === 'monthly' ? ` <span>${tr('a month')}</span>` : ''}</p>
          <p class="cx-money__url" translate="no">${esc(l.url)}</p>`,
        acts: `${btn(c, 'money-copy', 'Copy link', { cls: 'btn--gold', ic: 'copy' })}${btn(c, 'money-share', 'Share', { ic: 'share' })}${btn(c, 'money-qr', 'QR code', { ic: 'qr' })}${openBtn(c)}` });
    }
    const body = `${field(c, 'title', 'What are you selling?', `<input class="input" id="${fid(c, 'title')}" name="title" maxlength="80" autocomplete="off" translate="no" value="${esc(f.title || '')}" ${desc(c, 'title')}${inv(c, 'title')}>`)}
      ${field(c, 'price', 'Price (US$)', usdInput(c, 'price', f.price))}
      <div class="cx-money__two">
        ${field(c, 'billing', 'How often', `<select class="select" id="${fid(c, 'billing')}" name="billing" ${desc(c, 'billing')}><option value="one_time"${f.billing !== 'monthly' ? ' selected' : ''}>${tr('One time')}</option><option value="monthly"${f.billing === 'monthly' ? ' selected' : ''}>${tr('Every month')}</option></select>`)}
        ${field(c, 'limit', 'How many can be sold', `<input class="input input--num" id="${fid(c, 'limit')}" name="limit" inputmode="numeric" autocomplete="off" placeholder="${tr('No limit')}" value="${esc(f.limit || '')}" ${desc(c, 'limit')}${inv(c, 'limit')}>`)}
      </div>
      ${field(c, 'ends', 'Ends on (optional)', `<input class="input" id="${fid(c, 'ends')}" name="ends" type="date" min="${data.addDays(today(), 1)}" max="${data.addDays(today(), 365)}" value="${esc(f.endsOn || '')}" ${desc(c, 'ends')}${inv(c, 'ends')}>`)}`;
    return shell(c, { title: titleOf(c), body, sum: linkSum(c), form: true,
      acts: `${btn(c, 'money-confirm', WORD.confirm, { cls: 'btn--gold', ic: 'check' })}${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
  },
  receipt(c) {
    const f = c.f;
    if (c.state === 'done') {
      const r = M.listReceipts().find(x => x.id === c.ref);
      if (!r) return shell(c, { title: tr('Receipt made.'), body: `<p class="cx-money__p">${tr('It’s in Quotes & Invoices.')}</p>`, acts: openBtn(c) });
      return shell(c, { title: tr('Receipt {id} made.', { id: r.id }),
        body: `<p class="cx-money__big"><bdi translate="no">${esc(r.buyer)}</bdi> · <span class="tnum">${esc(M.fmtIn(r.totalCents, r.currency))}</span></p>
          <p class="cx-money__p">${r.items.map(i => `<span translate="no">${i.qty} × <bdi>${esc(i.desc)}</bdi></span>`).join('<span aria-hidden="true"> · </span>')}</p>`,
        acts: `${dlButton({ label: 'PDF', variant: 'gold', size: 'sm', name: t('Receipt {id}', { id: r.id }), attrs: `data-act="money-pdf" data-card="${esc(c.id)}"` })}
          ${dlButton({ label: 'Image', format: 'PNG', variant: 'ghost', size: 'sm', name: t('Receipt {id}', { id: r.id }), attrs: `data-act="money-png" data-card="${esc(c.id)}"` })}
          ${btn(c, 'money-wa', 'WhatsApp', { ic: 'message-share' })}${btn(c, 'money-email', 'Email', { ic: 'mail' })}${btn(c, 'money-open', 'Open the receipt', { ic: 'arrow-up-right' })}` });
    }
    const whop = f.paidBy === 'whop';
    const lines = (f.items || []).map((it, i) => `<li class="cx-money__line" data-line="${i}">
        <input class="input" name="desc" maxlength="120" autocomplete="off" translate="no" value="${esc(it.desc || '')}" aria-label="${tr('What, line {n}', { n: i + 1 })}">
        <input class="input input--num" name="qty" inputmode="numeric" autocomplete="off" value="${esc(String(it.qty || 1))}" aria-label="${tr('How many, line {n}', { n: i + 1 })}">
        <input class="input input--num" name="price" inputmode="decimal" autocomplete="off" value="${esc(it.price || '')}" aria-label="${tr('Price each, line {n}', { n: i + 1 })} (${esc(curSignOf(f.currency))})">
      </li>`).join('');
    const opts = ['', ...PAID_BY].map(k => `<option value="${k}"${(f.paidBy || '') === k ? ' selected' : ''}${k ? '' : ' disabled'}>${k ? tr(M.PAID_BY_WORDS[k]) : tr('Pick how they paid')}</option>`).join('');
    const own = ownCurrency(business.active().id);
    // the column row (cx-money__cols) is already in the app's language through tr(), so it is marked translate="no": the
    // page translator would otherwise read the Patois word for How many, How much, as the English key How much (release check)
    const body = `${field(c, 'buyer', 'Received from', `<input class="input" id="${fid(c, 'buyer')}" name="buyer" maxlength="80" autocomplete="off" translate="no" value="${esc(f.buyer || '')}" ${desc(c, 'buyer')}${inv(c, 'buyer')}>`)}
      <fieldset class="cx-money__items" aria-describedby="${fid(c, 'items')}-e">
        <legend class="label">${tr('What they bought')}</legend>
        <div class="cx-money__cols" aria-hidden="true" translate="no"><span>${tr('What')}</span><span>${tr('How many')}</span><span>${tr('Price each')} <bdi data-cur-sign>(${esc(curSignOf(f.currency))})</bdi></span></div>
        <ol class="cx-money__lines" role="list">${lines}</ol>
        ${(f.items || []).length < 10 ? btn(c, 'money-addline', 'Add a line', { ic: 'plus' }) : ''}
        ${errHTML(c, 'items')}
      </fieldset>
      <div class="cx-money__two">
        ${field(c, 'paidBy', 'Paid by', `<select class="select" id="${fid(c, 'paidBy')}" name="paidBy" ${desc(c, 'paidBy', true)}${inv(c, 'paidBy')}>${opts}</select>`, tr('Paid by card through Whop? Make that receipt from the sale in Money.'))}
        ${field(c, 'paidOn', 'Paid on', `<input class="input" id="${fid(c, 'paidOn')}" name="paidOn" type="date" max="${today()}" value="${esc(f.paidOn || today())}" ${desc(c, 'paidOn')}${inv(c, 'paidOn')}>`)}
      </div>
      <div class="cx-money__two">
        ${field(c, 'currency', 'Currency', `<select class="select" id="${fid(c, 'currency')}" name="currency" ${desc(c, 'currency')}${whop ? ' disabled' : ''}><option value="USD"${whop || f.currency === 'USD' ? ' selected' : ''}>US$</option>${own !== 'USD' ? `<option value="${esc(own)}"${!whop && f.currency === own ? ' selected' : ''}>${esc(own)}</option>` : ''}</select>`)}
        ${field(c, 'then', WORD.then, `<select class="select" id="${fid(c, 'then')}" name="then" ${desc(c, 'then')}><option value="make"${f.then === 'make' || !f.then ? ' selected' : ''}>${tr('Just make it')}</option><option value="whatsapp"${f.then === 'whatsapp' ? ' selected' : ''}>${tr('Send by WhatsApp')}</option><option value="email"${f.then === 'email' ? ' selected' : ''}>${tr('Send by email')}</option></select>`)}
      </div>
      <div class="cx-money__two">
        ${field(c, 'phone', 'Their phone (optional)', `<input class="input" id="${fid(c, 'phone')}" name="phone" type="tel" maxlength="40" autocomplete="off" translate="no" value="${esc(f.phone || '')}" ${desc(c, 'phone')}${inv(c, 'phone')}>`)}
        ${field(c, 'email', 'Their email (optional)', `<input class="input" id="${fid(c, 'email')}" name="email" type="email" maxlength="120" autocomplete="off" translate="no" value="${esc(f.email || '')}" ${desc(c, 'email')}${inv(c, 'email')}>`)}
      </div>`;
    const v = receiptOK(c);
    return shell(c, { title: titleOf(c), body, sum: receiptSum(c), form: true,
      acts: `${btn(c, 'money-confirm', WORD.confirm, { cls: 'btn--gold', ic: 'check', dis: !v })}${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
  },
  'receipts-today'(c) {
    if (c.state === 'done') {
      const ids = Array.isArray(c.ref) ? c.ref : [];
      const name = ids.length === 1 ? t('Receipt {id}', { id: ids[0] }) : t('Receipts for today’s sales');
      return shell(c, { title: ids.length === 1 ? tr('1 receipt made.') : tr('{n} receipts made.', { n: ids.length }),
        body: `<p class="cx-money__p tnum" translate="no">${ids.map(esc).join(' · ')}</p>`,
        acts: `${dlButton({ label: 'Download', format: ids.length === 1 ? 'PDF' : 'ZIP', variant: 'gold', size: 'sm', name, attrs: `data-act="money-zip" data-card="${esc(c.id)}"` })}${openBtn(c)}` });
    }
    const sales = M.listSales({ day: today(), limit: 500 });
    if (!sales.length) return shell(c, { title: titleOf(c), body: `<p class="cx-money__p">${tr('No sales through Whop today.')}</p>`, acts: `${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
    const on = new Set(c.f.ids || []);
    const picked = sales.filter(s => on.has(s.id)), oneBuyer = picked.length > 1 && new Set(picked.map(s => s.buyer.toLowerCase())).size === 1;
    if (!oneBuyer && c.f.mode === 'all') c.f.mode = 'each';
    const rows = sales.map(s => {
      const can = !s.receiptId && s.status !== 'waiting' && s.status !== 'refunded';
      return `<label class="cx-money__check${can ? '' : ' is-off'}"><input type="checkbox" name="sale" value="${esc(s.id)}" data-buyer="${esc(s.buyer.toLowerCase())}"${can && on.has(s.id) ? ' checked' : ''}${can ? '' : ' disabled'}>
        <span class="cx-money__check-t"><bdi translate="no">${esc(s.buyer)}</bdi> · <span class="tnum">${usd(s.totalCents)}</span>
        ${s.receiptId ? ` <span class="pill pill--quiet">${tr('Has {id}', { id: s.receiptId })}</span>` : s.status === 'waiting' ? ` <span class="pill pill--warn">${tr('Waiting')}</span>` : s.status === 'refunded' ? ` <span class="pill pill--quiet">${tr('Refunded')}</span>` : ''}</span></label>`;
    }).join('');
    const body = `<fieldset class="cx-money__sales"><legend class="label">${tr('Today’s sales')}</legend>${rows}</fieldset>
      <fieldset class="cx-money__radios"><legend class="label">${tr('How many receipts')}</legend>
        <label class="cx-money__radio"><input type="radio" name="mode" value="each"${c.f.mode !== 'all' ? ' checked' : ''}><span>${tr('One receipt for each sale')}</span></label>
        <label class="cx-money__radio"><input type="radio" name="mode" value="all"${c.f.mode === 'all' ? ' checked' : ''}${oneBuyer ? '' : ' disabled'}><span>${tr('One receipt for all of them')}</span></label>
        <p class="hint" data-mode-hint${picked.length > 1 && !oneBuyer ? '' : ' hidden'}>${tr('Different buyers: one receipt each.')}</p>
      </fieldset>${errHTML(c, 'sales')}`;
    return shell(c, { title: titleOf(c), body, sum: todaySum(c), form: true,
      acts: `${btn(c, 'money-confirm', WORD.confirm, { cls: 'btn--gold', ic: 'check', dis: !(c.f.ids || []).length })}${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
  },
  balance(c) {
    if (c.state !== 'open') return codeFirst(c, 'Unlock to see it');
    const b = M.balance();
    if (!b.ok) return codeFirst(c, 'Unlock to see it');
    if (!b.connected) return shell(c, { title: titleOf(c), body: `<p class="cx-money__p">${tr('Set up Whop to get paid first.')}</p>`, acts: `${btn(c, 'money-getpaid', 'Get paid with Whop', { cls: 'btn--gold', ic: 'arrow-right' })}${openBtn(c)}` });
    const body = `<dl class="cx-money__dl" data-secret>
        <div><dt>${tr('Available')}</dt><dd class="tnum">${usd(b.availableCents)}</dd></div>
        <div><dt>${tr('Pending')}</dt><dd class="tnum">${usd(b.pendingCents)}</dd>${b.settlesOn ? `<p class="hint">${tr('Settles {date}', { date: M.dayText(b.settlesOn) })}</p>` : ''}</div>
        <div><dt>${tr('On its way to your bank')}</dt><dd class="tnum">${usd(b.onItsWayCents)}</dd></div>
      </dl>${b.sample ? `<p class="hint">${tr('Sample figures. In the real app they come from Whop.')}</p>` : ''}`;
    return shell(c, { title: titleOf(c), body, acts: `${btn(c, 'money-lock', 'Lock now', { cls: 'btn--ghost', ic: 'lock' })}${openBtn(c)}` });
  },
  card(c) {
    if (c.state !== 'open') return codeFirst(c, 'Unlock to see it');
    const r = M.card();
    if (!r.ok) return codeFirst(c, 'Unlock to see it');
    if (!r.card) return shell(c, { title: titleOf(c), body: `<p class="cx-money__p">${tr('No Whop card yet.')}</p>`, acts: openBtn(c) });
    const k = r.card, frozen = k.status === 'frozen';
    const body = `<div class="cx-money__cardface" data-secret>
        <p class="cx-money__big tnum" translate="no">•••• ${esc(k.last4)}</p>
        <span class="pill ${frozen ? 'pill--warn' : 'pill--success'}">${frozen ? tr('Frozen') : tr('Active')}</span>
      </div>
      <p class="cx-money__p">${tr('Spent this month')} <strong class="tnum">${usd(k.spentThisMonthCents)}</strong> ${tr('of')} <span class="tnum">${usd(k.monthLimitCents)}</span></p>
      <p class="hint">${tr('In the real app, your full card number shows only on Whop’s own secure screen, never in Meet Conroy. Meet Conroy never sees it.')}</p>`;
    return shell(c, { title: titleOf(c), body, acts: `${btn(c, 'money-lock', 'Lock now', { cls: 'btn--ghost', ic: 'lock' })}${openBtn(c)}` });
  },
  'card-freeze'(c) { return freezeCard(c, true); },
  'card-unfreeze'(c) { return freezeCard(c, false); },
  refund(c) {
    const f = c.f;
    if (c.state === 'done') {
      const s = M.listSales({ limit: 500 }).find(x => x.id === c.ref);
      return shell(c, { title: tr('Refunded (Sample).'),
        body: s ? `<p class="cx-money__big"><bdi translate="no">${esc(s.buyer)}</bdi> · <span class="tnum">${usd(s.refundedCents || 0)}</span></p><p class="cx-money__p">${tr('Whop emails the buyer about the refund.')}</p>` : '',
        acts: openBtn(c) });
    }
    const sales = M.listSales({ limit: 500 }).filter(refundable).slice(0, 30);
    if (!sales.length) return shell(c, { title: titleOf(c), body: `<p class="cx-money__p">${tr('No sales through Whop to refund yet.')}</p>`, acts: `${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
    const cur = sales.find(x => x.id === f.saleId) || sales[0];
    const left = cur.totalCents - (cur.refundedCents || 0);
    // today's sales first, then earlier ones, in two labelled groups (U28): the list reads in the order people look for
    const opt = s => `<option value="${esc(s.id)}"${s.id === cur.id ? ' selected' : ''}>${esc(`${s.buyer} · ${s.items.map(i => i.title).join(', ')} · ${M.fmtUSD(s.totalCents)} · ${M.dayText(s.paidAt.slice(0, 10))}`)}</option>`;
    const nowDay = today(), todays = sales.filter(s => s.paidAt.slice(0, 10) === nowDay), earlier = sales.filter(s => s.paidAt.slice(0, 10) !== nowDay);
    const opts = todays.length && earlier.length ? `<optgroup label="${tr('Today')}">${todays.map(opt).join('')}</optgroup><optgroup label="${tr('Earlier')}">${earlier.map(opt).join('')}</optgroup>`
      : sales.map(opt).join('');
    const body = `${field(c, 'sale', 'Which sale', `<select class="select" id="${fid(c, 'sale')}" name="sale" translate="no" ${desc(c, 'sale')}${inv(c, 'sale')}>${opts}</select>`)}
      ${field(c, 'amount', 'Amount (US$)', usdInput(c, 'amount', f.amount || dollars(left), { hint: true }), tr('Up to {left}', { left: M.fmtUSD(left) }))}
      ${field(c, 'reason', 'Reason (optional)', `<textarea class="textarea" id="${fid(c, 'reason')}" name="reason" rows="2" maxlength="200" translate="no" ${desc(c, 'reason')}>${esc(f.reason || '')}</textarea>`)}
      <p class="cx-money__p">${tr('Whop emails the buyer about the refund.')}</p>`;
    return shell(c, { title: titleOf(c), body, sum: refundSum(c), form: true,
      acts: `${btn(c, 'money-confirm', WORD.confirm, { cls: 'btn--gold', ic: 'lock' })}${btn(c, 'money-cancel', 'Keep the sale')}${openBtn(c)}` });
  },
  withdraw(c) {
    if (c.state === 'done') return shell(c, { title: tr('Sample: nothing was paid out.'), body: `<p class="cx-money__p">${tr('In the real app, Whop pays it out to your bank.')}</p>`, acts: openBtn(c) });
    if (c.state !== 'open') return codeFirst(c, 'Unlock to continue');
    const b = M.balance();
    if (!b.ok) return codeFirst(c, 'Unlock to continue');
    // nothing to withdraw to before Get paid with Whop is set up, as on the Money screen (fix batch 2, U9)
    if (!b.connected) return shell(c, { title: titleOf(c), body: `<p class="cx-money__p">${tr('Set up Whop first to withdraw.')}</p>`, acts: `${btn(c, 'money-getpaid', 'Get paid with Whop', { cls: 'btn--gold', ic: 'arrow-right' })}${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
    const amt = c.f.amount || (b.availableCents ? dollars(b.availableCents) : '');
    const body = `<p class="cx-money__p" data-secret>${tr('Available')} <strong class="tnum">${usd(b.availableCents)}</strong></p>
      ${b.availableCents ? '' : `<p class="hint">${tr('Nothing to withdraw yet.')}</p>`}
      ${field(c, 'amount', 'Amount (US$)', usdInput(c, 'amount', amt, { hint: true }), tr('Up to {max}', { max: M.fmtUSD(b.availableCents) }))}
      <p class="cx-money__p">${tr('Whop shows its fee and when it arrives before you confirm.')}</p>
      <p class="cx-money__fraud">${icon('alert', { size: 14 })}<span>${tr(M.FRAUD_LINE)}</span></p>`;
    return shell(c, { title: titleOf(c), body, form: true,
      acts: `${btn(c, 'money-confirm', WORD.confirm, { cls: 'btn--gold', ic: 'check', dis: !b.availableCents })}${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
  },
  promo(c) {
    const f = c.f;
    if (c.state === 'done') {
      const p = M.listPromos().find(x => x.code === c.ref);
      return shell(c, { title: tr('Promo code ready.'),
        body: `<p class="cx-money__big"><span class="cx-money__code" translate="no">${esc(c.ref || '')}</span>${p ? ` · <span>${esc(t(M.promoWords(p)))}</span>` : ''}</p>`,
        acts: `${btn(c, 'money-copycode', 'Copy code', { cls: 'btn--gold', ic: 'copy' })}${openBtn(c)}` });
    }
    const body = `${field(c, 'code', WORD.code, `<input class="input cx-money__code" id="${fid(c, 'code')}" name="code" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" translate="no" value="${esc(f.code || '')}" ${desc(c, 'code', true)}${inv(c, 'code')}>`, tr('Use 3 to 20 letters or numbers, like WELCOME10.'))}
      <div class="cx-money__two">
        ${field(c, 'percent', 'Percent off', `<input class="input input--num" id="${fid(c, 'percent')}" name="percent" inputmode="numeric" autocomplete="off" placeholder="10" value="${esc(f.percent || '')}" ${desc(c, 'percent')}${inv(c, 'percent')}>`)}
        ${field(c, 'ends', 'Ends on (optional)', `<input class="input" id="${fid(c, 'ends')}" name="ends" type="date" min="${data.addDays(today(), 1)}" max="${data.addDays(today(), 365)}" value="${esc(f.endsOn || '')}" ${desc(c, 'ends')}${inv(c, 'ends')}>`)}
      </div>
      ${field(c, 'for', 'Only for', `<select class="select" id="${fid(c, 'for')}" name="for" translate="no" ${desc(c, 'for', true)}${inv(c, 'for')}><option value="">${tr('All your links')}</option>${promoLinks().map(l => `<option value="${esc(l.id)}"${l.id === f.appliesTo ? ' selected' : ''}>${esc(`${l.title} · ${M.fmtUSD(l.priceCents)}`)}</option>`).join('')}</select>`, tr('A code never takes a price below US$9.'))}
      <div data-leave-wrap>${leaveHTML(c)}</div>`;
    return shell(c, { title: titleOf(c), body, sum: promoSum(c), form: true,
      acts: `${btn(c, 'money-confirm', WORD.confirm, { cls: 'btn--gold', ic: 'check' })}${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
  },
};
function codeFirst(c, label) {
  return shell(c, { title: titleOf(c), body: `<p class="cx-money__p cx-money__lockline">${icon('lock', { size: 16 })}<span>${tr('Locked. Type your code to see it.')}</span></p>`,
    acts: `${btn(c, 'money-unlock', label, { cls: 'btn--gold', ic: 'lock' })}${btn(c, 'money-cancel', 'Cancel')}${openBtn(c)}` });
}
function freezeCard(c, freeze) {
  if (c.state === 'done') {
    return shell(c, { title: freeze ? tr('Card frozen (Sample).') : tr('Card unfrozen (Sample).'),
      body: `<p class="cx-money__p">${freeze ? tr('Payments with it stop until you unfreeze it.') : tr('You can pay with it again.')}</p>`, acts: openBtn(c) });
  }
  if (c.state !== 'open') return codeFirst(c, 'Unlock to continue');
  const r = M.card();
  if (!r.ok) return codeFirst(c, 'Unlock to continue');
  if (!r.card) return shell(c, { title: titleOf(c), body: `<p class="cx-money__p">${tr('No Whop card yet.')}</p>`, acts: openBtn(c) });
  const already = (r.card.status === 'frozen') === freeze;
  const q = freeze ? tr('Freeze your Whop card ending {last4}? Payments with it stop until you unfreeze it.', { last4: r.card.last4 })
    : tr('Unfreeze your Whop card ending {last4}? You can pay with it again.', { last4: r.card.last4 });
  return shell(c, { title: titleOf(c), body: `<p class="cx-money__p" data-secret>${already ? (freeze ? tr('Your card is already frozen.') : tr('Your card is already on.')) : q}</p>`, form: !already,
    acts: already ? openBtn(c) : `${btn(c, 'money-confirm', freeze ? 'Freeze card' : 'Unfreeze card', { cls: 'btn--gold', ic: freeze ? 'lock' : 'refresh' })}${btn(c, 'money-cancel', freeze ? 'Keep it on' : 'Keep it frozen')}${openBtn(c)}` });
}

/* ---------------------------------------------------------------- live summaries + checks */
function linkSum(c) {
  const p = M.checkPrice(c.f.price || '');
  if (!String(c.f.price || '').trim()) return tr('Add a price in US dollars, like 12.');
  if (!p.ok) return tr(p.message);
  return tr('You’ll receive about {amount} after Meet Conroy’s 3% fee, before Whop’s processing fee.', { amount: M.fmtUSD(M.feeSplit(p.cents).afterFeeCents) });
}
const lineOK = i => !!clip(i.desc, 120) && Number.isFinite(centsOf(i.price));
function receiptOK(c) {
  const f = c.f, lines = (f.items || []).filter(i => clip(i.desc, 120) || String(i.price || '').trim());
  return !!clip(f.buyer, 80) && lines.length > 0 && lines.every(lineOK) && PAID_BY.includes(f.paidBy);
}
function receiptSum(c) {
  const f = c.f, lines = (f.items || []).filter(i => clip(i.desc, 120) || String(i.price || '').trim());
  if (!clip(f.buyer, 80)) return tr('Say who paid you.');
  if (!lines.length || !lines.every(lineOK)) return tr('Add a price for each line.');
  if (!PAID_BY.includes(f.paidBy)) return tr('Pick how they paid.');
  const total = lines.reduce((a, i) => a + (Math.round(Number(i.qty)) || 1) * centsOf(i.price), 0);
  return tr('Total paid: {amount}', { amount: M.fmtIn(total, f.paidBy === 'whop' ? 'USD' : f.currency) });
}
function todaySum(c) {
  const n = (c.f.ids || []).length;
  if (!n) return tr('Tick at least one sale.');
  return c.f.mode === 'all' && n > 1 ? tr('One receipt for {n} sales.', { n }) : n === 1 ? tr('1 receipt.') : tr('{n} receipts.', { n });
}
function refundSum(c) {
  const a = centsOf(c.f.amount);
  return Number.isFinite(a) && a > 0 ? tr('Refund {amount}', { amount: M.fmtUSD(a) }) : tr('Use an amount like 12 or 12.50.');
}
/* A percent code that would take some items below US$9: the card asks, in plain words, to leave them out (ticked by
   default) instead of failing on Confirm (fix batch 1, U5). f.keep: the ones the person unticked. */
const pctOf = f => (/^\s*\d{1,2}\s*$/.test(String(f.percent || '')) ? Number(f.percent) : NaN);
function promoBelowNow(c) {
  const pct = pctOf(c.f);
  if (!M || !(pct >= 1 && pct <= 90) || c.f.appliesTo) return [];
  return M.promoBelow({ percentOff: pct, appliesTo: null });
}
function leaveHTML(c) {
  const below = promoBelowNow(c);
  if (!below.length) return '';
  const keep = c.f.keep || [], pct = pctOf(c.f);
  const q = below.length === 1 ? tr('{n}% off would take {title} below US$9. Leave it out?', { n: pct, title: below[0].title })
    : tr('{n}% off would take these below US$9. Leave them out?', { n: pct });
  return `<fieldset class="cx-money__leave"><legend class="label">${tr('Below US$9')}</legend><p class="cx-money__p">${q}</p>
    ${below.map(i => `<label class="cx-money__check"><input type="checkbox" name="leave" value="${esc(i.id)}"${keep.includes(i.id) ? '' : ' checked'}>
      <span class="cx-money__check-t">${tr('Leave out {title}', { title: `${i.title} · ${M.fmtUSD(i.priceCents)}` })}</span></label>`).join('')}</fieldset>`;
}
/** The active payment links a promo code can be kept to ("Only for"). */
const promoLinks = () => M.listLinks().filter(l => l.status === 'active').slice(0, 60);
function promoSum(c) {
  const p = Math.round(Number(c.f.percent));
  if (!(Number.isFinite(p) && p >= 1 && p <= 90 && /^\s*\d{1,2}\s*$/.test(String(c.f.percent || '')))) return tr('Use a percent from 1 to 90.');
  const l = c.f.appliesTo ? promoLinks().find(x => x.id === c.f.appliesTo) : null;
  const out = l ? 0 : promoBelowNow(c).filter(i => !(c.f.keep || []).includes(i.id)).length;
  return l ? tr('{n}% off {title}.', { n: p, title: l.title }) : out ? tr('{n}% off everything you sell with a payment link, except what you left out.', { n: p })
    : tr('{n}% off everything you sell with a payment link.', { n: p });
}

/* ---------------------------------------------------------------- reading what the person typed into a card */
export function readFields(li, c) {
  if (!li || !c) return;
  const v = n => li.querySelector(`[name="${n}"]`);
  const val = n => (v(n) ? v(n).value : undefined);
  const f = c.f;
  if (c.action === 'link') Object.assign(f, { title: val('title') ?? f.title, price: val('price') ?? f.price, billing: val('billing') ?? f.billing, limit: val('limit') ?? f.limit, endsOn: val('ends') ?? f.endsOn });
  if (c.action === 'receipt') {
    const rows = [...li.querySelectorAll('[data-line]')];
    if (rows.length) f.items = rows.map(r => ({ desc: r.querySelector('[name="desc"]').value, qty: Math.min(99, Math.max(1, Math.round(Number(r.querySelector('[name="qty"]').value)) || 1)), price: r.querySelector('[name="price"]').value }));
    Object.assign(f, { buyer: val('buyer') ?? f.buyer, paidBy: val('paidBy') ?? f.paidBy, paidOn: val('paidOn') ?? f.paidOn, then: val('then') ?? f.then, phone: val('phone') ?? f.phone, email: val('email') ?? f.email });
    if (f.paidBy === 'whop') f.currency = 'USD'; else if (val('currency') !== undefined) f.currency = val('currency');
  }
  if (c.action === 'receipts-today') {
    const boxes = [...li.querySelectorAll('input[name="sale"]')];
    if (boxes.length) f.ids = boxes.filter(b => b.checked).map(b => b.value);
    const m = li.querySelector('input[name="mode"]:checked'); if (m) f.mode = m.value;
  }
  if (c.action === 'refund') Object.assign(f, { saleId: val('sale') ?? f.saleId, amount: val('amount') ?? f.amount, reason: val('reason') ?? f.reason });
  if (c.action === 'withdraw') f.amount = val('amount') ?? f.amount;
  if (c.action === 'promo') {
    Object.assign(f, { code: (val('code') ?? f.code ?? '').toUpperCase(), percent: val('percent') ?? f.percent, endsOn: val('ends') ?? f.endsOn, appliesTo: val('for') ?? f.appliesTo });
    const boxes = [...li.querySelectorAll('input[name="leave"]')];
    if (boxes.length) f.keep = boxes.filter(b => !b.checked).map(b => b.value);
  }
}
/** Typing in a card: the summary line and Confirm follow (no redraw, so the caret stays). */
export function onCardInput(li, c, e) {
  if (!M || !li || !c || c.state === 'done') return;
  readFields(li, c);
  const t0 = e?.target;
  if (t0?.name && c.err?.[t0.name]) { delete c.err[t0.name]; const er = li.querySelector(`#${fid(c, t0.name)}-e`); if (er) er.textContent = ''; t0.removeAttribute('aria-invalid'); }
  if (c.action === 'refund' && t0?.name === 'sale') {             // a different sale: its amount, all by default
    const s = M.listSales({ limit: 500 }).find(x => x.id === c.f.saleId);
    if (s) { const left = s.totalCents - (s.refundedCents || 0); c.f.amount = dollars(left); const a = li.querySelector('[name="amount"]'); if (a) a.value = c.f.amount; const h = li.querySelector(`#${fid(c, 'amount')}-h`); if (h) h.textContent = t('Up to {left}', { left: M.fmtUSD(left) }); noteSale(business.active().id, s.id); }
  }
  if (c.action === 'receipt' && t0?.name === 'currency') {                 // the sign beside "Price each" follows (U28)
    const sign = curSignOf(c.f.currency), h = li.querySelector('[data-cur-sign]'); if (h) h.textContent = `(${sign})`;
    li.querySelectorAll('input[name="price"]').forEach((p, i) => p.setAttribute('aria-label', `${t('Price each, line {n}', { n: i + 1 })} (${sign})`));
  }
  if (c.action === 'receipts-today') {
    const on = [...li.querySelectorAll('input[name="sale"]:checked')], buyers = new Set(on.map(b => b.dataset.buyer));
    const all = li.querySelector('input[name="mode"][value="all"]'), each = li.querySelector('input[name="mode"][value="each"]');
    const same = on.length > 1 && buyers.size === 1;
    if (all) { all.disabled = !same; if (!same && all.checked) { each.checked = true; c.f.mode = 'each'; } }
    const h = li.querySelector('[data-mode-hint]'); if (h) h.hidden = !(on.length > 1 && buyers.size > 1);
  }
  if (c.action === 'promo' && (t0?.name === 'percent' || t0?.name === 'for')) {   // the "Leave it out?" question follows
    const w = li.querySelector('[data-leave-wrap]'); if (w) w.innerHTML = leaveHTML(c);
  }
  const sum = li.querySelector('[data-sum]');
  const S = { link: linkSum, receipt: receiptSum, 'receipts-today': todaySum, refund: refundSum, promo: promoSum }[c.action];
  if (sum && S) { const tmp = document.createElement('span'); tmp.innerHTML = S(c); sum.textContent = tmp.textContent; }
  const go = li.querySelector('[data-act="money-confirm"]');
  if (go) {
    if (c.action === 'receipt') go.disabled = !receiptOK(c);
    if (c.action === 'receipts-today') go.disabled = !(c.f.ids || []).length;
  }
  touch();
}

/* ---------------------------------------------------------------- redraw one card in place */
export function paint(li, c, { focus = 'title' } = {}) {
  if (!li) return null;
  const tmp = document.createElement('template'); tmp.innerHTML = moneyCardHTML(c).trim();
  const nu = tmp.content.firstElementChild; if (!nu) return null;
  li.replaceWith(nu);
  if (c.action === 'receipts-today' && M && c.state === 'pending') onCardInput(nu, c);   // the "one for all" rule
  if (focus) {
    const el = focus === 'title' ? nu.querySelector('.cx-money__t, .cx-money__gone') : nu.querySelector(focus);
    try { el?.focus({ preventScroll: false }); } catch (e) {}
  }
  return nu;
}
const showErr = (li, c, field, message, vars) => {
  c.err = { [field || 'title']: t(message, vars || {}) };
  const nu = paint(li, c, { focus: false });
  const inp = nu?.querySelector(`#${fid(c, field)}`) || nu?.querySelector(`[name="${field}"]`) || nu?.querySelector('input,select,textarea');
  inp?.focus();
  return nu;
};

/**
 * A data-act="money-*" button on a card. opts: { el (the button), card, bizId, changed() (save the chat) }.
 * Nothing is created, sent, refunded, paid out or frozen except here, after the person pressed Confirm.
 */
export async function handleMoneyAct(act, li, { el, card: c, bizId = business.active().id, changed = () => {} } = {}) {
  if (!li || !c) return;
  const m = await ready();
  if (!m) { notReady(); return; }
  if (c.state !== 'done' && c.state !== 'gone' && c.state !== 'cancelled') readFields(li, c);
  touch();
  const done = (state, ref, say) => { c.state = state; c.ref = ref; c.err = {}; const nu = paint(li, c); changed(c); if (say) announce(say); return nu; };
  try {
    switch (act) {
      case 'money-cancel': done('cancelled', null, t('Cancelled. Nothing was made.')); return;
      case 'money-open': {
        if (c.action === 'receipt' && c.state === 'done' && c.ref) { m.openReceipt(c.ref); return; }
        location.hash = CODE_FIRST.has(c.action) ? '#money?tab=locked' : '#money';
        return;
      }
      case 'money-getpaid': { await m.openGetPaid(); paint(li, c); return; }
      case 'money-unlock': {
        const ok = await m.unlockMoney({ reason: c.action === 'balance' ? 'Type your code to see your balance.' : c.action === 'card' ? 'Type your code to see your Whop card.' : 'Type your code to continue.' });
        if (!ok || !li.isConnected) { el?.isConnected && el.focus(); return; }
        c.state = 'open'; paint(li, c); changed(c);
        announce(t('Unlocked.'));
        return;
      }
      case 'money-lock': m.lockMoney('manual'); return;
      case 'money-addline': { if ((c.f.items || []).length < 10) c.f.items = [...(c.f.items || []), { desc: '', qty: 1, price: '' }]; const nu = paint(li, c, { focus: false }); nu?.querySelector('[data-line]:last-child [name="desc"]')?.focus(); changed(c); return; }
      case 'money-copy': case 'money-share': case 'money-qr': {
        const a = m.linkActions(c.ref); if (!a) { toast(t('That link isn’t here any more.'), { icon: 'info' }); return; }
        if (act === 'money-copy') await a.copy(); else if (act === 'money-share') a.share(); else a.qr();
        return;
      }
      case 'money-pdf': case 'money-png': {
        await runDownload(el, () => m.receiptFile(c.ref, { format: act === 'money-png' ? 'png' : 'pdf' }), { name: t('Receipt {id}', { id: c.ref }) });
        return;
      }
      case 'money-zip': {
        const ids = Array.isArray(c.ref) ? c.ref : [];
        if (!ids.length) return;
        await runDownload(el, () => (ids.length === 1 ? m.receiptFile(ids[0]) : m.receiptsZip(ids)), { name: ids.length === 1 ? t('Receipt {id}', { id: ids[0] }) : t('Receipts for today’s sales') });
        return;
      }
      case 'money-wa': m.shareReceipt(c.ref, 'whatsapp'); return;
      case 'money-email': m.shareReceipt(c.ref, 'email'); return;
      case 'money-copycode': {
        try { await navigator.clipboard.writeText(String(c.ref || '')); toast(t('Code copied'), { tone: 'success', icon: 'check' }); } catch (e) { toast(t('Couldn’t copy. Select the code and copy it.'), { icon: 'info' }); }
        return;
      }
      case 'money-confirm': return confirm(m, li, c, { el, bizId, done, changed });
      default:
    }
  } catch (e) { console.error(e); toast(t('That didn’t work. Try again.'), { tone: 'warn', icon: 'alert' }); }
}

async function confirm(m, li, c, { bizId, done, changed }) {
  const f = c.f;
  if (c.action === 'link') {
    const p = m.checkPrice(f.price || '');
    if (!clip(f.title, 80)) return showErr(li, c, 'title', 'Say what you are selling, in 80 characters or fewer.');
    if (!p.ok) return showErr(li, c, 'price', p.message);
    if (!m.whopReady(bizId)) { const ok = await m.openGetPaid({ bizId }); if (!ok || !li.isConnected) return; }
    const r = m.makeLink({ title: f.title, priceCents: p.cents, billing: f.billing === 'monthly' ? 'monthly' : 'one_time', limit: String(f.limit || '').trim() || null, endsOn: f.endsOn || null, by: 'conroy', bizId });
    if (!r.ok) return showErr(li, c, r.field === 'ends' ? 'ends' : r.field || 'title', r.message, r.vars);
    done('done', r.link.id, t('Payment link ready.') + (r.leftOutOf?.length ? ` ${t('{codes} won’t lower this one, so it never goes below US$9.', { codes: r.leftOutOf.join(', ') })}` : ''));
    return;
  }
  if (c.action === 'receipt') {
    if (!receiptOK(c)) return showErr(li, c, !clip(f.buyer, 80) ? 'buyer' : !PAID_BY.includes(f.paidBy) ? 'paidBy' : 'items', !clip(f.buyer, 80) ? 'Say who paid you.' : !PAID_BY.includes(f.paidBy) ? 'Pick how they paid.' : 'Add a price for each line.');
    const items = f.items.filter(i => clip(i.desc, 120) || String(i.price || '').trim()).map(i => ({ desc: i.desc, qty: Math.round(Number(i.qty)) || 1, unitCents: centsOf(i.price) }));
    const r = m.makeReceipt({ buyer: f.buyer, items, paidBy: f.paidBy, paidOn: f.paidOn || today(), currency: f.paidBy === 'whop' ? 'USD' : f.currency, email: f.email || '', phone: f.phone || '', by: 'conroy', bizId });
    if (!r.ok) return showErr(li, c, r.field === 'paidOn' ? 'paidOn' : r.field || 'items', r.message, r.vars);
    const then = f.then;
    done('done', r.receipt.id, t('Receipt {id} made.', { id: r.receipt.id }));
    if (then === 'whatsapp' || then === 'email') m.shareReceipt(r.receipt.id, then);   // their own app opens; Conroy sends nothing
    return;
  }
  if (c.action === 'receipts-today') {
    const ids = (f.ids || []).filter(Boolean);
    if (!ids.length) return showErr(li, c, 'sales', 'Pick at least one sale.');
    const r = m.receiptsForSales(ids, { combine: f.mode === 'all' && ids.length > 1, by: 'conroy', bizId });
    if (!r.ok) return showErr(li, c, 'sales', r.message);
    const made = r.receipts.map(x => x.id);
    const nu = done('done', made, made.length === 1 ? t('1 receipt made.') : t('{n} receipts made.', { n: made.length }));
    const b = nu?.querySelector('[data-act="money-zip"]');
    if (b) await runDownload(b, () => (made.length === 1 ? m.receiptFile(made[0]) : m.receiptsZip(made)), { name: made.length === 1 ? t('Receipt {id}', { id: made[0] }) : t('Receipts for today’s sales') });
    return;
  }
  if (c.action === 'promo') {
    const pct = /^\s*\d{1,2}\s*$/.test(String(f.percent || '')) ? Number(f.percent) : NaN;
    if (!Number.isFinite(pct)) return showErr(li, c, 'percent', 'Use a percent from 1 to 90.');
    const leaveOut = f.appliesTo ? [] : promoBelowNow(c).map(i => i.id).filter(id => !(f.keep || []).includes(id));
    const r = m.makePromo({ code: f.code, percentOff: pct, endsOn: f.endsOn || null, appliesTo: f.appliesTo || null, leaveOut, bizId });
    // "would take {title} below US$9" sits under Only for, where the person can keep the code to other links
    if (!r.ok) return showErr(li, c, r.field === 'ends' ? 'ends' : r.error === 'below-min' ? 'for' : r.field === 'amount' ? 'percent' : r.field || 'code', r.message, r.vars);
    done('done', r.promo.code, t('Promo code ready.'));
    return;
  }
  if (c.action === 'refund') {
    const a = centsOf(f.amount);
    if (!f.saleId) return showErr(li, c, 'sale', 'Pick a sale.');
    if (!Number.isFinite(a) || a < 1) return showErr(li, c, 'amount', 'Use an amount like 12 or 12.50.');
    const ok = await m.unlockMoney({ reason: 'Type your code to refund this sale.' });
    if (!ok || !li.isConnected) return;                            // closing the code sheet leaves the card as it was
    const r = m.refund(f.saleId, { amountCents: a, reason: clip(f.reason, 200) });
    if (!r.ok) return showErr(li, c, r.error === 'amount' ? 'amount' : 'sale', r.message, r.vars);
    noteSale(bizId, f.saleId);
    done('done', f.saleId, t('Refunded (Sample).'));
    return;
  }
  if (c.action === 'withdraw') {
    const a = centsOf(f.amount);
    if (!Number.isFinite(a) || a < 1) return showErr(li, c, 'amount', 'Use an amount like 12 or 12.50.');
    if (!m.lockState().unlocked) { const ok = await m.unlockMoney({ reason: 'Type your code to continue.' }); if (!ok || !li.isConnected) return; }
    const r = m.withdraw({ amountCents: a });
    if (!r.ok) return showErr(li, c, 'amount', r.message, r.vars);
    done('done', null, t('Sample: nothing was paid out.'));
    return;
  }
  if (c.action === 'card-freeze' || c.action === 'card-unfreeze') {
    const freeze = c.action === 'card-freeze';
    if (!m.lockState().unlocked) { const ok = await m.unlockMoney({ reason: 'Type your code to continue.' }); if (!ok || !li.isConnected) return; }
    const r = m.setCardFrozen(freeze);
    if (!r.ok) { toast(t(r.error === 'no-card' ? 'No Whop card yet.' : 'That didn’t work. Try again.'), { icon: 'info' }); return; }
    done('done', null, freeze ? t('Card frozen (Sample).') : t('Card unfrozen (Sample).'));
  }
}

/** Money locked again (mc:money): every open balance, card or payout card on screen becomes "Locked. Ask again to see it." */
export function lockCards(thread, cards) {
  let n = 0;
  (cards || []).forEach(c => {
    if (!c || !CODE_FIRST.has(c.action) || c.state === 'gone' || c.state === 'cancelled' || c.state === 'locked') return;
    c.state = 'gone'; c.f = {}; c.ref = null; n++;
    const li = thread?.querySelector(`[data-money-card="${CSS.escape(c.id)}"]`);
    if (li) paint(li, c, { focus: li.contains(document.activeElement) ? 'title' : false });
  });
  return n;
}
