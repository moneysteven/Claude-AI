// js/money.js · Money: getting paid with Whop (docs/CHANGES-2026-12-16.md, "Design" D1–D7 and "The API between Build A
// and Build B"). Owned by Build A. Contract: docs/VIEW-CONTRACT.md §16.
//
// Meet Conroy is not a bank, a wallet or a payments app. Payments, identity checks and payouts are provided by Whop, Inc.,
// an independent company (plan v2 item 139). This PREVIEW makes no Whop calls and loads no Whop frames: every money
// number, link URL, card and payout below is SAMPLE data written in this file, and every screen that shows one says so.
//
// The rules (js/data.js WHOP, the owner's): the Meet Conroy fee is 3% of each seller sale (was 8% until 17 December 2026),
// rounded to the nearest cent (half up), with no minimum fee; the lowest seller price is US$9. Money is kept in integer
// cents, and every fee amount is worked out from WHOP.feePct, never typed. Whop's own processing fee is WHOP.processingFee
// ("2.7% + US$0.30" per payment): Whop sets it and can change it. It is shown beside ours and never taken out of
// "You'll receive about …" (that stays "before Whop's processing fee").
//
// The lock (D2). Balance, payouts, the Whop card, refunds and disputes need the person's code EVERY time: unlockMoney()
// asks through lock.askCode() (the app PIN, a CRM account's password, Face ID / fingerprint when that is on). The open
// state lives in this module's memory only (never storage), so a reload starts locked. It locks again when:
//   leave       'mc:view' names a view other than the one where it was opened (Money ↔ Conroy counts as leaving)
//   idle        2 minutes without touchMoney()
//   background  the page goes to the background (visibilitychange → hidden)
//   business    the active business changes ('mc:business' with activeChanged)
//   manual      lockMoney() ([Lock now])
// Every change fires 'mc:money' on document: { unlocked: true, how } or { unlocked: false, why }.
// The functions behind the code return { ok: false, error: 'locked' } while locked, and never more than the last four
// digits of a card (card() builds a fresh object with exactly the documented keys).
//
// Card security: no full card number, CVC or PIN exists anywhere in the preview. In the real app the full details show
// only in Whop's own secure display; Meet Conroy's server never receives them.
//
// Storage (ui.store, prefix "mc-", every key ends with -<businessId> so "Remove business" and js/purge.js erase it):
//   money-links-<id>   payment links made in Money (title, price, billing, limit, end date, made, by, status)
//   invoices-<id>      the Quotes & Invoices list, now also receipts (js/views/invoice.js owns the format)
//   whop-ok-<id>       { notice, noticeAt, agreed, at } from the fraud notice and "Get paid with Whop" (D3.1)
//   money-sample-<id>  preview states only: refunds, dispute answers, card frozen, promo codes, stopped links
// Never stored: whether Money is unlocked, any balance, payout, card or transaction figure, any card number.
//
// Every function returns a value and none throws. English strings come back untranslated: callers pass them through
// t() (a message with {placeholders} comes with `vars`: t(r.message, r.vars)).
import { WHOP, WHOP_FEE_TEXT, jaToday, addDays, daysAgo, daysBetween, fmtDate, money as fmtMoney } from './data.js';
import * as business from './business.js';
import { store, esc, openSheet, toast, announce, dlButton, runDownload } from './ui.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { slug, makeZip, canShareFiles, qrSVG, qrPNG } from './downloads.js';
import * as lock from './lock.js';
import { createThinking, WORDS as TB } from './thinking.js';
import { parseAmount, AMOUNT_FORMAT_MESSAGE } from './amount.js';
import { hasStorefront } from './plans.js';
import { receiptDocs, saveDoc, nextDocId, invoiceState, invoicePDF, receiptPNG, invoiceFilename, receiptText, receiptLinks, docCurrency } from './views/invoice.js';

/* ================================================================== constants and helpers */
export const FEE_PCT = WHOP.feePct;                                   // 3 (the owner's, 17 December 2026; was 8)
export const MIN_PRICE_CENTS = WHOP.minPriceUSD * 100;                // 900 (fixed)
export const MAX_PRICE_CENTS = 100000 * 100;                          // a typing-mistake guard, as Storefront
export const WHOP_LINE = 'Payments, identity checks and payouts are provided by Whop, Inc., an independent company. Meet Conroy does not hold, transfer or store your money.';
export const FRAUD_LINE = 'Fraudulent activity is strictly prohibited. Any attempt to commit fraud will result in serious repercussions.';
export const IDLE_MS = 2 * 60 * 1000;                                 // locks after 2 minutes without use
const SOON = 'Coming when Whop allows it';
/** Money's sheets also open from Storefront, Quotes & Invoices and Conroy: make sure css/views/money.css is in first. */
function ensureCSS() {
  try {
    if (document.querySelector('link[data-view-css="money"], link[data-money-css]')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/views/money.css'; l.dataset.moneyCss = '';
    document.head.appendChild(l);
  } catch (e) {}
}
const sheet = o => { ensureCSS(); return openSheet(o); };

const int = v => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : NaN);
const isoOK = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const rid = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const bizOf = (bizId = null) => (bizId ? business.get(bizId) : null) || business.active();
const idOf = (bizId = null) => bizOf(bizId).id;

/** 'US$40.00' from cents (always two decimals). */
export function fmtUSD(cents) {
  const n = int(cents) || 0, a = Math.abs(n);
  return `${n < 0 ? '-' : ''}US$${(a / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
/** What one sale splits into, in cents: the Meet Conroy fee (FEE_PCT, 3%) to the nearest cent, half up (US$0.50 → 2¢,
 *  US$9 → 27¢). Whop's processing fee is not taken out here: afterFeeCents is "before Whop's processing fee". */
export function feeSplit(priceCents) {
  const p = Math.max(0, int(priceCents) || 0), fee = Math.floor((p * FEE_PCT + 50) / 100);
  return { priceCents: p, feeCents: fee, afterFeeCents: p - fee };
}
/** Storefront's split (moved here, one source of the fee): price in US dollars → { price, fee, you } in cents. */
export function splitSale(price) { const c = Math.round(Number(price) * 100) || 0; const x = feeSplit(c); return { price: x.priceCents, fee: x.feeCents, you: x.afterFeeCents }; }
/** Storefront's price reader (moved here, one source of the US$9 rule): { value } or { value?, error: 'empty'|'nan'|'min'|'max' }. */
// The typed number is read by js/amount.js parseAmount, the one reader for every amount: "9,99" is US$9.99, not US$999
// (fix batch 1, F4). error 'comma': only digits and marks, but not a clear amount ("1.234", "1,2345").
export function parsePrice(raw) {
  const r = parseAmount(typeof raw === 'number' ? Math.round(raw * 100) / 100 : raw);
  if (!r.ok) return { error: r.error === 'empty' ? 'empty' : /^[\s\d.,\u00A0\u202F$]*(?:us|usd)?[\s\d.,\u00A0\u202F$]*$/i.test(String(raw ?? '').trim()) ? 'comma' : 'nan' };
  const v = r.cents / 100;
  if (r.cents < MIN_PRICE_CENTS) return { value: v, error: 'min' };
  if (r.cents > MAX_PRICE_CENTS) return { value: v, error: 'max' };
  return { value: v };
}
export const PRICE_MESSAGES = {
  empty: 'Add a price in US dollars, like 12.',
  nan: 'Use numbers only, like 12 or 12.50.',
  comma: AMOUNT_FORMAT_MESSAGE,
  min: 'The lowest price is US$9, so you always keep more than the fees.',
  max: 'That price looks very high. Check the number.',
};
export { parseAmount, AMOUNT_FORMAT_MESSAGE };
export const SMALL_PRICE_WARNING = 'Fees are a big share of small prices. Consider bundling or a higher price.';
/** A typed price → { ok: true, cents } | { ok: false, error, message }. */
export function checkPrice(raw) {
  const r = parsePrice(raw);
  if (r.error) return { ok: false, error: r.error, message: PRICE_MESSAGES[r.error] };
  return { ok: true, cents: Math.round(r.value * 100) };
}
export function isSampleBiz(bizId = null) {
  const b = bizId ? business.get(bizId) : business.active();
  return !!(b ? b.sample : bizId === 'sample');
}

/* ================================================================== sample data (SAMPLE: made up for the demo salon) */
/** The sample salon's Storefront products (moved here from js/views/store.js so Storefront and Money share one list). */
export const SAMPLE_PRODUCTS = [
  // Tasha's own title and a Studio cover: the painted "Salon Pricing Playbook" cover says "Sample seller" on it and
  // belongs to the book she BOUGHT (Purchases), so her store never shows the same book as someone else's.
  { id: 'sp-playbook', sample: true, title: 'Salon Pricing Workbook', kind: 'E-book', format: 'PDF', price: 12, status: 'live', accent: '#1D6B60',
    desc: 'Set prices that pay you properly, and say them with confidence. Three short chapters and a fill-in price worksheet for every service.',
    cover: { type: 'studio', layout: 'sunset' },
    file: { source: 'gen', gen: 'playbook', name: 'salon-pricing-workbook-sample.pdf', ext: 'pdf', mime: 'application/pdf' } },
  { id: 'sp-aftercare', sample: true, title: 'Silk Press Aftercare Guide', kind: 'Guide', format: 'PDF', price: 9, status: 'live', accent: '#9A3F62',
    desc: 'Keep a silk press sleek for longer. Simple routines for the first night, rainy days and wash day, plus a hair diary to fill in.',
    cover: { type: 'studio', layout: 'editorial' },
    file: { source: 'gen', gen: 'aftercare', name: 'silk-press-aftercare-guide-sample.pdf', ext: 'pdf', mime: 'application/pdf' } },
  { id: 'sp-pricelist', sample: true, title: 'Salon Price List Templates', kind: 'Template', format: 'PDF', price: 15, status: 'draft', accent: '#2E5E8C',
    desc: 'A clean price list and booking cards you can fill in, print or share on WhatsApp.',
    cover: { type: 'studio', layout: 'luxe' },
    file: { source: 'gen', gen: 'pricelist', name: 'salon-price-list-templates-sample.pdf', ext: 'pdf', mime: 'application/pdf' } },
];
/** The sample salon's Storefront sales (moved here from js/views/store.js). ago: days before today (Jamaica). */
export const SAMPLE_SALES = [
  { id: 's9', buyer: 'Rochelle T.', product: 'sp-playbook', ago: 0, status: 'waiting' },
  { id: 's8', buyer: 'Monique B.', product: 'sp-aftercare', ago: 0, status: 'paid' },
  { id: 's7', buyer: 'Kadian L.', product: 'sp-playbook', ago: 1, status: 'paid' },
  { id: 's6', buyer: 'Tamika D.', product: 'sp-aftercare', ago: 2, status: 'paid' },
  { id: 's5', buyer: 'Sasha-Gaye H.', product: 'sp-playbook', ago: 3, status: 'paid' },
  { id: 's4', buyer: 'Danielle F.', product: 'sp-playbook', ago: 5, status: 'paid' },
  { id: 's3', buyer: 'Abigail S.', product: 'sp-aftercare', ago: 6, status: 'paid' },
  { id: 's2', buyer: 'Chantal R.', product: 'sp-playbook', ago: 9, status: 'paid' },
  { id: 's1', buyer: 'Kimberley W.', product: 'sp-playbook', ago: 12, status: 'paid' },
];
const SALE_TIME = { s9: '12:40', s8: '10:20', s7: '16:05', s6: '11:30', s5: '18:10', s4: '09:45', s3: '14:20', s2: '13:00', s1: '17:35' };

/** Everything else the sample salon's Money section shows. Card: the last four digits only, by design. */
export const MONEY_SAMPLE = Object.freeze({
  links: [
    { id: 'ml-deposit', title: 'Silk press appointment deposit', priceCents: 2000, billing: 'one_time', limit: null, endsIn: null, madeAgo: 21 },
    { id: 'ml-kit', title: 'Deep treatment home kit', priceCents: 3500, billing: 'one_time', limit: 20, endsIn: 25, madeAgo: 14 },
    { id: 'ml-club', title: 'Silk Press Club', priceCents: 4500, billing: 'monthly', limit: null, endsIn: null, madeAgo: 30 },
  ],
  linkSales: [
    { id: 'ws5', buyer: 'Jodi-Ann C.', link: 'ml-deposit', ago: 0, at: '11:05', status: 'paid' },
    { id: 'ws4', buyer: 'Shanice P.', link: 'ml-club', ago: 0, at: '09:40', status: 'paid' },
    { id: 'ws3', buyer: 'Monique B.', link: 'ml-kit', ago: 0, at: '08:15', status: 'paid' },
    { id: 'ws2', buyer: 'Tamara G.', link: 'ml-club', ago: 4, at: '15:50', status: 'paid' },
    { id: 'ws1', buyer: 'Kerry-Ann M.', link: 'ml-deposit', ago: 8, at: '15:20', status: 'disputed', answerIn: 6 },
  ],
  balance: { availableCents: 18420, pendingCents: 9660, onItsWayCents: 12000, settlesIn: 3 },
  payouts: [
    { id: 'po4', amountCents: 12000, status: 'on-its-way', ago: 1 },
    { id: 'po3', amountCents: 15640, status: 'paid', ago: 8 },
    { id: 'po2', amountCents: 4000, status: 'failed', ago: 12 },
    { id: 'po1', amountCents: 9800, status: 'paid', ago: 15 },
  ],
  card: { last4: '4821', expMonth: 8, expYear: 2029, monthLimitCents: 50000, spentThisMonthCents: 6240 },
  cardTransactions: [
    { id: 'ct5', merchant: 'Hair supply store', amountCents: 2150, ago: 1, status: 'done' },
    { id: 'ct4', merchant: 'Phone top-up', amountCents: 1500, ago: 3, status: 'done' },
    { id: 'ct3', merchant: 'Wholesale wigs', amountCents: 8900, ago: 4, status: 'declined' },
    { id: 'ct2', merchant: 'Design app', amountCents: 1290, ago: 6, status: 'done' },
    { id: 'ct1', merchant: 'Courier', amountCents: 1300, ago: 9, status: 'done' },
  ],
  // leaveOut: the US$9 guide is left out, so the sample follows the US$9 rule too (fix batch 1, U5)
  promos: [{ code: 'WELCOME10', percentOff: 10, amountOffCents: null, endsIn: null, appliesTo: null, leaveOut: ['sf-sp-aftercare'], used: 3 }],
  // Receipts in the Quotes & Invoices format (js/views/invoice.js); prices in the document's currency units
  receipts: [
    { id: 'R-0002', client: 'Monique B.', ago: 0, paidBy: 'whop', currency: 'USD', saleIds: ['s8'],
      items: [{ desc: 'Silk Press Aftercare Guide', qty: 1, price: 9 }], note: 'Thank you for your order!' },
    { id: 'R-0001', client: 'Kerry-Ann M.', ago: 5, paidBy: 'cash', currency: 'JMD', saleIds: [],
      items: [{ desc: 'Braids (knotless, medium)', qty: 1, price: 9000 }, { desc: 'Deep Treatment', qty: 1, price: 2500 }, { desc: 'Edge control', qty: 2, price: 600 }], note: 'Thank you for choosing us!' },
  ],
});
/** The two sample receipts as Quotes & Invoices documents (dates made relative to today). */
export function sampleReceiptDocs(today = jaToday()) {
  return MONEY_SAMPLE.receipts.map(r => {
    const d = daysAgo(r.ago, today);
    return { id: r.id, type: 'receipt', client: r.client, issued: d, due: d, status: 'paid', items: r.items.map(i => ({ ...i })), note: r.note,
      made: `${d}T12:00:00-05:00`, currency: r.currency, paidBy: r.paidBy, paidOn: d, email: '', phone: '', saleIds: [...r.saleIds], by: 'you', sample: true };
  });
}

/* ================================================================== preview state on this device (money-sample-<id>) */
const SKEY = id => `money-sample-${id}`;
function sState(id) {
  const v = store.get(SKEY(id), null);
  const o = v && typeof v === 'object' ? v : {};
  return {
    refunds: o.refunds && typeof o.refunds === 'object' ? o.refunds : {},
    disputes: o.disputes && typeof o.disputes === 'object' ? o.disputes : {},
    frozen: !!o.frozen,
    promos: Array.isArray(o.promos) ? o.promos.filter(p => p && /^[A-Z0-9]{3,20}$/.test(p.code)) : [],
    promoOff: Array.isArray(o.promoOff) ? o.promoOff.map(String) : [],
    promoGone: Array.isArray(o.promoGone) ? o.promoGone.map(String) : [],
    stopped: Array.isArray(o.stopped) ? o.stopped.map(String) : [],
    // items left out of a code after it was made (a new link or Storefront price it would take below US$9), by code
    promoLeave: o.promoLeave && typeof o.promoLeave === 'object' && !Array.isArray(o.promoLeave) ? o.promoLeave : {},
  };
}
const sSave = (id, st) => store.set(SKEY(id), st);

/* ================================================================== Whop set-up (D3.1) */
const OKKEY = id => `whop-ok-${id}`;
const okRec = id => { const v = store.get(OKKEY(id), null); return v && typeof v === 'object' ? v : {}; };
/** Whop is set up for this business (always for the sample salon; the preview: once "Get paid with Whop" is agreed). */
export function whopReady(bizId = null) {
  const id = idOf(bizId);
  if (isSampleBiz(id)) return true;
  return okRec(id).agreed === 1;
}
/** 'none' | 'notice' (fraud notice accepted) | 'agreed' (waiting for the ID check in the real app) | 'sample' */
export function whopStage(bizId = null) {
  const id = idOf(bizId);
  if (isSampleBiz(id)) return 'sample';
  const r = okRec(id);
  return r.agreed === 1 ? 'agreed' : r.notice === 1 ? 'notice' : 'none';
}
/** What "Get paid with Whop" saved (for "Download all my data"): { notice, noticeAt, agreed, at } or null. */
export function whopSetUp(bizId = null) { const r = okRec(idOf(bizId)); return r.notice || r.agreed ? { notice: r.notice || 0, noticeAt: r.noticeAt || null, agreed: r.agreed || 0, at: r.at || null } : null; }

const ownerLink = label => `${esc(t(label))} <span class="mo-owner">${esc(t('[Owner to fill in: link]'))}</span>`;
/** The fraud notice (plan v2 item 135): blocking, no close button, Escape does nothing. → Promise<true> */
function fraudNotice() {
  return new Promise(resolve => {
    const body = `
      <p class="mo-fraudnote__line"><strong>${esc(t(FRAUD_LINE))}</strong></p>
      <p>${esc(t('By tapping I understand, you agree to the MeetConroy Seller Terms.'))}</p>`;
    const foot = `<button class="btn btn--gold btn--lg btn--block" type="button" data-agree>${icon('check')}<span>${esc(t('I understand'))}</span></button>
      <button class="btn btn--quiet btn--block" type="button" data-terms>${esc(t('Read the Seller Terms'))}</button>`;
    const s = sheet({ title: t('Before you sell with Whop'), eyebrow: t('Payments by Whop'), body, foot, size: 'sm', dismissible: false, className: 'mo-sheet mo-fraudnote', initialFocus: '[data-agree]' });
    s.sheet.querySelector('.sheet__close')?.remove();
    s.sheet.querySelector('.sheet__grab')?.remove();
    s.foot.querySelector('[data-agree]').addEventListener('click', () => s.close('agree'));
    s.foot.querySelector('[data-terms]').addEventListener('click', () => {
      sheet({ title: t('Seller Terms'), eyebrow: 'Meet Conroy', size: 'sm', className: 'mo-sheet',
        body: `<p class="mo-owner">${esc(t('[Attorney to confirm: Seller Terms]'))}</p>`,
        foot: `<button class="btn btn--solid btn--block" type="button" data-sheet-close>${esc(t('Back'))}</button>` });
    });
    s.closed.then(() => resolve(true));
  });
}
/** "Get paid with Whop" (plan v2 §8.16, word for word except the processing fee and the links). → Promise<boolean> */
function getPaidSheet(id) {
  return new Promise(resolve => {
    const lines = [
      // a CRM-only business has no Storefront (the owner, 23 December 2026), so its sheet never offers one (review P6)
      hasStorefront(bizOf(id)) ? 'Sell with your own Checkout Page, payment links, QR codes, "Pay now" buttons and an e-book Storefront.'
        : 'Sell with your own Checkout Page, payment links, QR codes and "Pay now" buttons.',
      // "including to Jamaican bank accounts" is not confirmed with Whop yet (Confirm with Whop item 17), so it sits
      // in its own "Coming when Whop allows it" line below until Whop confirms it (fix batch 2, U8)
      'See what you\'ve earned and withdraw it through Whop, right here in the app.',
      'Whop, Inc., a separate company from Meet Conroy, will confirm your ID through Sumsub, a verification company, and check your bank details before it pays you.',
      'Meet Conroy never sees or keeps your ID, card or bank details. Whop and its partners keep them protected and encrypted.',
    ];
    const body = document.createElement('div');
    body.className = 'mo-getpaid';
    body.innerHTML = `
      <p class="mo-getpaid__lead">${esc(t(WHOP_LINE))} ${ownerLink('Whop Terms')} · ${ownerLink('Whop Privacy Policy')}</p>
      <ol class="mo-getpaid__list" role="list">
        ${lines.map(l => `<li>${esc(t(l))}</li>`).join('')}
        <li><span>${esc(t("Meet Conroy's fee is 3% of each sale. Whop's processing fee: {fee}.", { fee: WHOP_FEE_TEXT }))}</span> <span>${esc(t('Whop sets this fee and can change it.'))}</span> <span>${esc(t('Lowest price US$9.'))}</span></li>
      </ol>
      <p class="mo-soonrow"><span>${esc(t('Payouts to Jamaican bank accounts'))}</span><span class="pill pill--quiet">${esc(t(SOON))}</span></p>
      <label class="mo-check mo-getpaid__agree"><input type="checkbox" data-agree-box>
        <span class="mo-check__box" aria-hidden="true">${icon('check', { stroke: 3 })}</span>
        <span><strong>${esc(t('I understand and agree.'))}</strong> ${esc(t("I agree to Whop's Terms and Privacy Policy and Meet Conroy's Terms, and I agree that Whop and its partners may check my ID and payment details."))}</span></label>
      <div class="mo-getpaid__more" id="mo-gp-more" hidden>
        <p><strong>${esc(t("What you'll need:"))}</strong> ${esc(t('your name, date of birth and address, a photo of your ID, a quick selfie, and your bank details. It takes about 5 minutes, once.'))}</p>
        <p><strong>${esc(t('Who checks it:'))}</strong> ${esc(t('Sumsub confirms your ID for Whop, and Whop checks that your bank account is in your name before paying you.'))}</p>
        <p><strong>${esc(t("How it's protected:"))}</strong> ${esc(t("you enter everything in Whop's own secure screens, so it goes straight to Whop and Sumsub, never to Meet Conroy. Both protect it with strong security and encryption."))}</p>
        <p><strong>${esc(t('Who handles the money:'))}</strong> ${esc(t('Whop, Inc. is a separate company from Steven Scale Solutions (trading as MeetConroy). Meet Conroy does not hold, transfer or store your money. Whop processes payments through its financial partners, such as Stripe, Checkout.com, Adyen and Airwallex.'))}</p>
        <p><strong>${esc(t('Fees:'))}</strong> <span>${esc(t("Meet Conroy's fee is 3% of each sale. Whop's processing fee: {fee}.", { fee: WHOP_FEE_TEXT }))}</span> <span>${esc(t('Whop sets this fee and can change it.'))}</span> <span>${esc(t('The lowest price is US$9, so you always keep more than the fees.'))}</span> <span>${esc(t("Whop's payout fees apply when you withdraw."))}</span></p>
        <p class="small">${ownerLink('Whop Terms')} · ${ownerLink('Whop Privacy Policy')} · ${ownerLink('Sumsub Privacy Notice')} · ${esc(t('Meet Conroy Terms'))} · ${esc(t('Meet Conroy Privacy Policy'))}</p>
      </div>`;
    const foot = `<button class="btn btn--gold btn--lg btn--block" type="button" data-continue disabled aria-describedby="mo-gp-hint">${esc(t('Continue'))}</button>
      <p class="hint mo-getpaid__hint" id="mo-gp-hint">${esc(t('Tick the box above to continue.'))}</p>
      <div class="mo-getpaid__row">
        <button class="btn btn--ghost" type="button" data-more aria-expanded="false" aria-controls="mo-gp-more">${esc(t('Learn more'))}</button>
        <button class="btn btn--quiet" type="button" data-sheet-close>${esc(t('Not now'))}</button></div>`;
    const s = sheet({ title: t('Get paid with Whop'), eyebrow: t('Payments by Whop'), body, foot, size: 'md', className: 'mo-sheet mo-gp' });
    let agreed = false;
    const box = body.querySelector('[data-agree-box]'), go = s.foot.querySelector('[data-continue]'), more = s.foot.querySelector('[data-more]');
    const hint = s.foot.querySelector('#mo-gp-hint');
    // the greyed Continue says why it is off: "Tick the box above to continue." (fix batch 2, U17)
    box.addEventListener('change', () => { go.disabled = !box.checked; hint.hidden = box.checked; });
    more.addEventListener('click', () => {
      const p = body.querySelector('#mo-gp-more'), open = p.hidden;
      p.hidden = !open; more.setAttribute('aria-expanded', String(open));
      if (open) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    go.addEventListener('click', () => {
      if (!box.checked) return;
      const r = okRec(id);
      store.set(OKKEY(id), { ...r, notice: 1, agreed: 1, at: new Date().toISOString() });
      agreed = true;
      s.close('agreed');
      toast(t("Sample: in the real app, Whop's secure screens open next to check your ID."), { icon: 'shield' });
      document.dispatchEvent(new CustomEvent('mc:money', { detail: { unlocked: LOCK.unlocked, how: LOCK.how, setUp: true } }));
    });
    s.closed.then(() => resolve(agreed));
  });
}
/** The fraud notice if not yet accepted, then "Get paid with Whop". → Promise<boolean> (true once agreed) */
export function openGetPaid({ bizId = null } = {}) {
  const id = idOf(bizId);
  if (whopReady(id)) return Promise.resolve(true);
  return (async () => {
    try {
      if (okRec(id).notice !== 1) {
        await fraudNotice();
        store.set(OKKEY(id), { ...okRec(id), notice: 1, noticeAt: new Date().toISOString() });
      }
      return await getPaidSheet(id);
    } catch (e) { return false; }
  })();
}

/* ================================================================== the lock (D2) */
const LOCK = { unlocked: false, how: null, view: null, biz: null, timer: 0 };
let asking = null, askLayer = null, askView = null;
const emit = detail => document.dispatchEvent(new CustomEvent('mc:money', { detail }));
// Sheets that show what is behind the code (Withdraw with the balance, card details with the last four, refunds,
// disputes, the card freeze confirm). When Money locks they close at once and their contents go first, so no figure
// stays on screen (or in the app switcher's snapshot) after the panel behind them has locked (fix batch 1, F2).
const FIGURE_SHEETS = new Set();
/** Register a sheet ({ layer, sheet, body, foot, close, closed } from ui.openSheet) that holds a figure behind the code. */
export function guardSheet(s) {
  if (!s || typeof s.close !== 'function') return s;
  FIGURE_SHEETS.add(s);
  s.closed?.then(() => FIGURE_SHEETS.delete(s));
  return s;
}
function dropSheets() {
  FIGURE_SHEETS.forEach(s => {
    try {
      const layer = s.layer || s.sheet?.closest('.sheet-layer');
      if (layer) layer.style.visibility = 'hidden';
      s.body?.replaceChildren(); s.foot?.replaceChildren();
      s.close('locked');
    } catch (e) {}
  });
  FIGURE_SHEETS.clear();
}
/** The code pad left open when the person leaves the screen that asked for it: it closes (askCode answers "no"). */
function dropPad() {
  const l = askLayer; askLayer = null;
  if (l && l.isConnected) l.querySelector('.sheet__close')?.click();
}
const viewNow = () => document.querySelector('#view > [data-view]')?.dataset.view || null;
function arm() { clearTimeout(LOCK.timer); LOCK.timer = setTimeout(() => lockMoney('idle'), IDLE_MS); }

export function lockState() { return { unlocked: LOCK.unlocked, how: LOCK.unlocked ? LOCK.how : null }; }
/** Ask for the code (every time it is locked). Already unlocked: touches the timer and resolves true at once. */
export function unlockMoney({ reason = '' } = {}) {
  if (LOCK.unlocked) { touchMoney(); return Promise.resolve(true); }
  if (asking) return asking;
  asking = (async () => {
    let r = null;
    // reason: a sentence for the lead ("Type your PIN to refund this sale."), or a short code that is not shown
    const lead = /\s/.test(String(reason)) && /[.?]$/.test(String(reason)) ? t(String(reason)) : '';
    const before = new Set(document.querySelectorAll('.sheet-layer'));
    const p = lock.askCode({ title: t('Unlock Money'), lead });
    askLayer = [...document.querySelectorAll('.sheet-layer')].reverse().find(l => !before.has(l)) || null;   // the pad (opened at once)
    askView = viewNow();                       // the screen that asked (already in the page while it mounts, before its mc:view)
    try { r = await p; } catch (e) { r = null; }
    askLayer = null; askView = null;
    if (!r || !r.ok) return false;
    LOCK.unlocked = true; LOCK.how = r.how || 'none'; LOCK.view = viewNow(); LOCK.biz = business.active().id;
    arm();
    emit({ unlocked: true, how: LOCK.how });
    return true;
  })().finally(() => { asking = null; });
  return asking;
}
/** why: 'manual' | 'leave' | 'idle' | 'background' | 'business' */
export function lockMoney(why = 'manual') {
  if (!LOCK.unlocked) return;
  clearTimeout(LOCK.timer);
  LOCK.unlocked = false; LOCK.how = null; LOCK.view = null; LOCK.biz = null; LOCK.timer = 0;
  dropSheets();
  emit({ unlocked: false, why });
}
/** Restarts the 2-minute idle timer (no-op while locked). */
export function touchMoney() { if (LOCK.unlocked) arm(); }
document.addEventListener('mc:view', e => {
  if (LOCK.unlocked && e.detail?.id !== LOCK.view) lockMoney('leave');
  if (askLayer && askView && e.detail?.id !== askView) dropPad();        // the pad asked on another screen (F2)
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') lockMoney('background'); });
document.addEventListener('mc:business', e => { if (e.detail?.activeChanged !== false) { lockMoney('business'); dropPad(); } });
const open = () => LOCK.unlocked && LOCK.biz === business.active().id;
const LOCKED = Object.freeze({ ok: false, error: 'locked' });

/* ================================================================== products and sales (open to read) */
function productsOf(id) {
  if (isSampleBiz(id)) {
    const v = store.get(`store-products-${id}`, null);
    return Array.isArray(v) ? v.filter(p => p && p.id && p.title) : SAMPLE_PRODUCTS;
  }
  const v = store.get(`store-products-${id}`, null);
  return Array.isArray(v) ? v.filter(p => p && p.id && p.title) : [];
}
/** Storefront products, for name matching: [{ id, title, priceCents }] */
export function listProducts({ bizId = null } = {}) {
  return productsOf(idOf(bizId)).map(p => ({ id: String(p.id), title: String(p.title), priceCents: Math.round((Number(p.price) || 0) * 100) }));
}
const paidAtOf = (date, at = '12:00') => `${date}T${at}:00-05:00`;
function rawSales(id, today = jaToday()) {
  if (!isSampleBiz(id)) return [];
  const prods = SAMPLE_PRODUCTS;
  const fromStore = SAMPLE_SALES.map(s => {
    const p = prods.find(x => x.id === s.product) || prods[0];
    return { id: s.id, buyer: s.buyer, items: [{ title: p.title, qty: 1, unitCents: Math.round(p.price * 100) }], status: s.status, date: daysAgo(s.ago, today), at: SALE_TIME[s.id] || '12:00', linkId: null, productId: p.id };
  });
  const fromLinks = MONEY_SAMPLE.linkSales.map(s => {
    const l = MONEY_SAMPLE.links.find(x => x.id === s.link);
    return { id: s.id, buyer: s.buyer, items: [{ title: l.title, qty: 1, unitCents: l.priceCents }], status: s.status, date: daysAgo(s.ago, today), at: s.at, linkId: l.id, answerBy: s.answerIn != null ? addDays(today, s.answerIn) : null };
  });
  return [...fromStore, ...fromLinks];
}
function salesOf(id, today = jaToday()) {
  const st = sState(id), rec = new Map();
  receiptDocs(bizOf(id)).forEach(r => (r.saleIds || []).forEach(s => { if (!rec.has(s)) rec.set(s, r.id); }));
  return rawSales(id, today).map(s => {
    const total = s.items.reduce((a, i) => a + i.qty * i.unitCents, 0), x = feeSplit(total);
    const refunded = Math.min(total, Math.max(0, int(st.refunds[s.id]) || 0));
    const d = st.disputes[s.id];
    let status = s.status;
    if (refunded >= total && total > 0) status = 'refunded';
    else if (refunded > 0) status = 'part-refunded';
    if (status === 'disputed' && d && d.state === 'accepted') status = 'refunded';
    return { id: s.id, buyer: s.buyer, items: s.items.map(i => ({ ...i })), totalCents: total, feeCents: x.feeCents, afterFeeCents: x.afterFeeCents,
      status, paidAt: paidAtOf(s.date, s.at), linkId: s.linkId, receiptId: rec.get(s.id) || null,
      refundedCents: refunded, dispute: s.status === 'disputed' ? { answerBy: s.answerBy, state: d ? d.state : 'open', at: d ? d.at : null } : null, sample: true };
  }).sort((a, b) => (a.paidAt < b.paidAt ? 1 : a.paidAt > b.paidAt ? -1 : 0));
}
/** day 'YYYY-MM-DD' (Jamaica) → Sale[] newest first */
export function listSales({ day = null, limit = 50, bizId = null } = {}) {
  const list = salesOf(idOf(bizId)).filter(s => !day || s.paidAt.slice(0, 10) === day);
  return list.slice(0, Math.max(0, int(limit) || 0) || list.length);
}
/** An id, or the newest sale whose buyer name starts with text. → Sale | null */
export function findSale(text, { bizId = null } = {}) {
  const q = String(text ?? '').trim().toLowerCase(); if (!q) return null;
  const all = salesOf(idOf(bizId));
  return all.find(s => s.id.toLowerCase() === q) || all.find(s => s.buyer.toLowerCase().startsWith(q)) || null;
}
/** Buyers from the sales: { name, count, totalCents, last, email, phone } (email / phone only when typed on a receipt). */
export function listCustomers({ bizId = null } = {}) {
  const id = idOf(bizId), map = new Map(), recs = listReceipts({ bizId: id });
  salesOf(id).forEach(s => {
    const k = s.buyer.toLowerCase(), c = map.get(k) || { name: s.buyer, count: 0, totalCents: 0, last: s.paidAt.slice(0, 10), email: '', phone: '' };
    c.count += 1; if (s.status !== 'refunded') c.totalCents += s.totalCents - (s.refundedCents || 0);
    if (s.paidAt.slice(0, 10) > c.last) c.last = s.paidAt.slice(0, 10);
    map.set(k, c);
  });
  map.forEach(c => { const r = recs.find(x => x.buyer.toLowerCase() === c.name.toLowerCase() && (x.email || x.phone)); if (r) { c.email = r.email; c.phone = r.phone; } });
  return [...map.values()].sort((a, b) => (a.last < b.last ? 1 : -1));
}
/** Sales as CSV rows (formula-safe through downloads.csv()). */
export function salesRows({ bizId = null } = {}) {
  const sample = isSampleBiz(idOf(bizId));
  return listSales({ bizId, limit: 500 }).map(s => ({ Date: s.paidAt.slice(0, 10), Buyer: sample ? `${s.buyer} (sample)` : s.buyer,
    Items: s.items.map(i => `${i.qty} × ${i.title}`).join('; '), 'Total (US$)': (s.totalCents / 100).toFixed(2),
    [`Meet Conroy fee ${FEE_PCT}% (US$)`]: (s.feeCents / 100).toFixed(2), "Whop's processing fee (rate, set by Whop)": WHOP.processingFee,
    [`Yours after the ${FEE_PCT}% fee, before Whop's fee (US$)`]: (s.afterFeeCents / 100).toFixed(2), Status: STATUS_WORDS[s.status] || s.status, Receipt: s.receiptId || '' }));
}
export const STATUS_WORDS = { paid: 'Paid', waiting: 'Waiting', refunded: 'Refunded', 'part-refunded': 'Part refunded', disputed: 'Disputed' };

/* ================================================================== payment links (open) */
const LKEY = id => `money-links-${id}`;
function storedLinks(id) {
  const v = store.get(LKEY(id), []);
  return (Array.isArray(v) ? v : []).filter(l => l && typeof l === 'object' && /^ml-[a-z0-9-]+$/.test(String(l.id)) && l.title).slice(0, 200);
}
function decorate(l, id, sales, st, today) {
  const sold = sales.filter(s => s.linkId === l.id && s.status !== 'waiting').length;
  const stopped = l.status === 'stopped' || st.stopped.includes(l.id);
  const status = stopped ? 'stopped' : l.endsOn && l.endsOn < today ? 'ended' : l.limit != null && sold >= l.limit ? 'sold-out' : 'active';
  return { id: l.id, title: String(l.title), priceCents: int(l.priceCents) || 0, billing: l.billing === 'monthly' ? 'monthly' : 'one_time',
    limit: l.limit == null ? null : int(l.limit), endsOn: isoOK(l.endsOn) ? l.endsOn : null, url: String(l.url || ''), status, sold,
    made: String(l.made || ''), by: l.by === 'conroy' ? 'conroy' : 'you', sample: !!l.sample, fromStore: !!l.fromStore };
}
const storeSlugOf = b => slug(b.name || 'my-store') || 'my-store';
/** → Link[] newest first (Storefront product links last, read-only, fromStore: true) */
export function listLinks({ bizId = null } = {}) {
  const b = bizOf(bizId), id = b.id, today = jaToday(), st = sState(id), sales = salesOf(id, today), sample = isSampleBiz(id);
  const own = storedLinks(id);
  const samples = sample ? MONEY_SAMPLE.links.map(l => ({ ...l, endsOn: l.endsIn != null ? addDays(today, l.endsIn) : null, made: `${daysAgo(l.madeAgo, today)}T10:00:00-05:00`,
    url: `https://${WHOP.sampleLinkHost}/${storeSlugOf(b)}/${slug(l.title)}`, by: 'you', sample: true })) : [];
  const made = [...own, ...samples].map(l => decorate(l, id, sales, st, today)).sort((a, c) => (a.made < c.made ? 1 : -1));
  const prods = sample ? productsOf(id).filter(p => p.file && (p.status === 'live' || p.status === 'paused')).map(p => decorate({
    id: `sf-${p.id}`, title: p.title, priceCents: Math.round((Number(p.price) || 0) * 100), billing: 'one_time', limit: null, endsOn: null,
    url: `https://${WHOP.sampleLinkHost}/${storeSlugOf(b)}/${slug(p.title)}`, made: `${daysAgo(40, today)}T10:00:00-05:00`, by: 'you', sample: true, fromStore: true }, id, [], st, today)) : [];
  prods.forEach(p => { p.sold = sales.filter(s => s.items[0] && s.items[0].title === p.title && !s.linkId && s.status !== 'waiting').length; });
  return [...made, ...prods];
}
const linkMsg = (field, error, message, vars = {}) => ({ ok: false, error, field, message, vars });
/** → { ok: true, link } | { ok: false, error: 'title'|'price'|'billing'|'limit'|'ends'|'not-ready', field, message } */
export function makeLink({ title, priceCents, billing = 'one_time', limit = null, endsOn = null, by = 'you', bizId = null } = {}) {
  try {
    const b = bizOf(bizId), id = b.id, today = jaToday();
    if (!whopReady(id)) return linkMsg(null, 'not-ready', 'Set up Whop to get paid first.');
    const tt = clean(title, 200);
    if (!tt || tt.length > 80) return linkMsg('title', 'title', 'Say what you are selling, in 80 characters or fewer.');
    const p = int(priceCents);
    if (!Number.isFinite(p) || p < MIN_PRICE_CENTS) return linkMsg('price', 'price', PRICE_MESSAGES.min);
    if (p > MAX_PRICE_CENTS) return linkMsg('price', 'price', PRICE_MESSAGES.max);
    if (billing !== 'one_time' && billing !== 'monthly') return linkMsg('billing', 'billing', 'Pick one time or every month.');
    let lim = null;
    if (limit !== null && limit !== '' && limit !== undefined) { lim = int(limit); if (!Number.isFinite(lim) || lim < 1 || lim > 9999) return linkMsg('limit', 'limit', 'Use a number from 1 to 9999, or no limit.'); }
    let ends = null;
    if (endsOn) {
      if (!isoOK(endsOn) || endsOn <= today || endsOn > addDays(today, 365)) return linkMsg('ends', 'ends', 'Pick a date from tomorrow up to a year from now.');
      ends = endsOn;
    }
    const newId = rid('ml').toLowerCase();
    const all = storedLinks(id), base = slug(tt) || 'link';
    const taken = new Set(listLinks({ bizId: id }).map(l => l.url));
    let url = `https://${WHOP.sampleLinkHost}/${storeSlugOf(b)}/${base}`, n = 2;
    while (taken.has(url)) url = `https://${WHOP.sampleLinkHost}/${storeSlugOf(b)}/${base}-${n++}`;
    const rec = { id: newId, title: tt, priceCents: p, billing, limit: lim, endsOn: ends, url, status: 'active', made: new Date().toISOString(), by: by === 'conroy' ? 'conroy' : 'you', sample: true };
    if (!store.set(LKEY(id), [rec, ...all].slice(0, 200))) return linkMsg(null, 'not-ready', "This phone couldn't save it. Try again.");
    // a code made before the link never takes it below US$9: an "All your links" code leaves it out (F3)
    const fit = fitPromos({ items: [{ id: newId, title: tt, priceCents: p }], bizId: id });
    return { ok: true, link: decorate(rec, id, [], sState(id), today), leftOutOf: fit.ok ? fit.leftOutOf : [] };
  } catch (e) { return linkMsg(null, 'not-ready', "That didn't work. Try again."); }
}
/** Stop a link: people who open it can no longer pay; its sales stay. → boolean */
export function stopLink(id, { bizId = null } = {}) {
  const b = bizOf(bizId), list = storedLinks(b.id), i = list.findIndex(l => l.id === id);
  if (i >= 0) { list[i] = { ...list[i], status: 'stopped', stoppedAt: new Date().toISOString() }; return store.set(LKEY(b.id), list); }
  if (isSampleBiz(b.id) && MONEY_SAMPLE.links.some(l => l.id === id)) { const st = sState(b.id); if (!st.stopped.includes(id)) st.stopped.push(id); return sSave(b.id, st); }
  return false;
}
const findLink = (id, bizId) => listLinks({ bizId }).find(l => l.id === id) || null;
export const billingWords = l => (l.billing === 'monthly' ? 'Every month' : 'One time');
const shareText = l => `${l.title} · ${fmtUSD(l.priceCents)}${l.billing === 'monthly' ? ` ${t('a month')}` : ''}\n${l.url}`;
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(t(okMsg), { tone: 'success', icon: 'check' }); return true; } catch (e) {}
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;inset-inline-start:-9999px';
    document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
    if (ok) { toast(t(okMsg), { tone: 'success', icon: 'check' }); return true; }
  } catch (e) {}
  toast(t('Press and hold the link to copy it'), { icon: 'info' });
  return false;
}
/** A sheet titled with something a person typed (a link or product title): kept as written (never translated) and
 *  isolated in <bdi>, so "Box braids." keeps its full stop at the end in a right-to-left page (fix batch 2, U7). */
export function isolateTitle(s, text) {
  const h = s && s.sheet && s.sheet.querySelector('.sheet__title'); if (!h) return;
  const b = document.createElement('bdi'); b.textContent = String(text ?? '');
  h.setAttribute('translate', 'no'); h.replaceChildren(b);
}
function openLinkShare(l) {
  const msg = shareText(l), body = document.createElement('div');
  body.className = 'mo-share';
  body.innerHTML = `
    <p class="label">${esc(t('Your message'))}</p>
    <p class="mo-share__msg" translate="no">${esc(msg).replace(/\n/g, '<br>')}</p>
    <div class="mo-share__btns">
      <a class="btn btn--solid btn--block" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" data-wa>${icon('message-share')}<span>${esc(t('Send on WhatsApp'))}</span></a>
      <button class="btn btn--ghost btn--block" type="button" data-copy-msg>${icon('copy')}<span>${esc(t('Copy message'))}</span></button>
      ${navigator.share ? `<button class="btn btn--ghost btn--block" type="button" data-native>${icon('share')}<span>${esc(t('More ways to share'))}</span></button>` : ''}
    </div>
    <p class="small muted">${esc(t('It goes from your phone. Meet Conroy never sends it for you.'))}</p>`;
  const s = sheet({ title: l.title, eyebrow: t('Share your payment link'), body, size: 'sm', className: 'mo-sheet' });
  isolateTitle(s, l.title);
  body.querySelector('[data-copy-msg]').addEventListener('click', () => copyText(msg, 'Message copied'));
  body.querySelector('[data-native]')?.addEventListener('click', async () => { try { await navigator.share({ title: l.title, text: msg }); } catch (e) {} });
  return s;
}
function openLinkQR(l, bizId) {
  const b = bizOf(bizId), url = l.url, label = t('Scan to pay');
  const el = document.createElement('div');
  el.className = 'mo-qr';
  el.innerHTML = `
    <div class="mo-qr__art" data-art aria-busy="true"></div>
    <div class="mo-qr__dl">
      ${dlButton({ label: t('Download PNG'), variant: 'solid', attrs: 'data-qdl="png"' })}
      ${dlButton({ label: t('Download SVG'), variant: 'ghost', attrs: 'data-qdl="svg"' })}
    </div>
    <p class="hint">${esc(t('Uses your saved design from QR Codes. The link inside:'))} <code translate="no">${esc(url.replace(/^https:\/\//, ''))}</code></p>`;
  // A30: the grey square goes; a medium brain with "Making your QR code…" waits inside it
  el.querySelector('[data-art]').append(createThinking({ size: 'medium', label: TB.qr(), slowAfter: 'off', className: 'tb--on-paper' }));
  let art = null, style = null, gone = false;
  const ready = (async () => { try { art = await import('./qr-art.js'); style = art.normalizeStyle(art.loadSavedStyle(b.id)); } catch (e) { art = null; } })();
  const styleNow = () => { const s = JSON.parse(JSON.stringify(style)); if (s.frame && s.frame.kind === 'none') s.frame.kind = 'label'; return s; };
  const svgOf = async size => { await ready; try { if (art) return await art.renderQR({ text: url, style: styleNow(), size, format: 'svg', label }); } catch (e) {} return qrSVG(url, { size }); };
  (async () => {
    let svg = ''; try { svg = await svgOf(1024); } catch (e) { svg = ''; }
    if (gone) return;
    const artEl = el.querySelector('[data-art]');
    await artEl.querySelector('conroy-thinking')?.done();
    if (gone) return;
    artEl.innerHTML = svg || `<p class="small muted">${esc(t("Couldn't draw the code. Try again."))}</p>`;
    artEl.removeAttribute('aria-busy');
    const svgEl = artEl.querySelector('svg');
    if (svgEl) { svgEl.setAttribute('role', 'img'); svgEl.setAttribute('aria-label', t('QR code for the payment link')); svgEl.removeAttribute('width'); svgEl.removeAttribute('height'); }
  })();
  const base = slug(`${l.title} payment qr`) || 'payment-qr';
  el.querySelectorAll('[data-qdl]').forEach(btn => btn.addEventListener('click', () => runDownload(btn, async () => {
    if (btn.dataset.qdl === 'svg') { const svg = await svgOf(1024); return { filename: `${base}.svg`, mime: 'image/svg+xml', data: new Blob([svg], { type: 'image/svg+xml' }) }; }
    await ready;
    let png = null; try { if (art) png = await art.renderQR({ text: url, style: styleNow(), size: 2048, format: 'png', label }); } catch (e) { png = null; }
    if (!png) png = await qrPNG(url, { size: 1024 });
    return { filename: `${base}.png`, mime: 'image/png', data: png };
  }, { name: t('QR code for {title}', { title: l.title }) })));
  const s = sheet({ title: l.title, eyebrow: t('Payment link · QR code'), body: el, size: 'md', className: 'mo-sheet' });
  isolateTitle(s, l.title);
  s.closed.then(() => { gone = true; });
  return s;
}
/** → { copy: () => Promise<boolean>, share: () => void, qr: () => void } | null */
export function linkActions(id, { bizId = null } = {}) {
  const l = findLink(id, bizId);
  if (!l || !l.url) return null;
  return { copy: () => copyText(l.url, 'Link copied'), share: () => { openLinkShare(l); }, qr: () => { openLinkQR(l, bizId); } };
}

// The maker's last step: the sheet stays open on the new link with Copy, WhatsApp, Share and QR, like Conroy's
// link card, so the next step is in view (fix batch 2, U12). A typed title sits in <bdi> so it reads right in Arabic.
function linkDone(s, l, bizId, note = '') {
  const what = `<bdi translate="no">${esc(l.title)}</bdi> · ${esc(fmtUSD(l.priceCents))}${l.billing === 'monthly' ? ` ${esc(t('a month'))}` : ''}`;
  const title = s.sheet.querySelector('.sheet__title');
  if (title) { title.textContent = t('Payment link ready.'); title.removeAttribute('translate'); }
  const form = s.body.querySelector('form');
  const done = document.createElement('div');
  done.className = 'mo-done'; done.dataset.lkDone = '';
  done.innerHTML = `
    <p class="mo-done__what">${what}</p>
    ${note ? `<p class="small muted">${esc(note.trim())}</p>` : ''}
    <p class="label" id="mo-done-url-l">${esc(t('Your payment link'))}</p>
    <p class="mo-done__url" aria-labelledby="mo-done-url-l"><code translate="no" data-done-url>${esc(l.url)}</code></p>
    <div class="mo-done__btns">
      <button class="btn btn--gold btn--block" type="button" data-done="copy">${icon('copy')}<span>${esc(t('Copy link'))}</span></button>
      <a class="btn btn--solid btn--block" href="https://wa.me/?text=${encodeURIComponent(shareText(l))}" target="_blank" rel="noopener" data-done="whatsapp">${icon('message-share')}<span>${esc(t('Send on WhatsApp'))}</span></a>
      <button class="btn btn--ghost btn--block" type="button" data-done="share">${icon('share')}<span>${esc(t('Share'))}</span></button>
      <button class="btn btn--ghost btn--block" type="button" data-done="qr">${icon('qr')}<span>${esc(t('QR code'))}</span></button>
    </div>
    <p class="small muted">${esc(t('It goes from your phone. Meet Conroy never sends it for you.'))}</p>
    <p class="mo-whopline small">${icon('shield')}<span>${esc(t(WHOP_LINE))}</span></p>`;
  if (form) form.replaceWith(done); else s.body.replaceChildren(done);
  s.foot.innerHTML = `<button class="btn btn--quiet btn--block" type="button" data-sheet-close>${esc(t('Done'))}</button>`;
  done.addEventListener('click', e => {
    const b = e.target.closest('[data-done]'); if (!b) return;
    if (b.dataset.done === 'copy') copyText(l.url, 'Link copied');
    else if (b.dataset.done === 'share') openLinkShare(l);
    else if (b.dataset.done === 'qr') openLinkQR(l, bizId);
  });
  s.body.scrollTop = 0;
  requestAnimationFrame(() => done.querySelector('[data-done="copy"]')?.focus({ preventScroll: true }));
  toast(t('Payment link ready.') + note, { tone: 'success', icon: 'link' });
  announce(t('Payment link ready.') + note);
  // the button that opened the maker may have been redrawn with the list: land on the new link instead of nowhere
  s.closed.then(() => {
    const a = document.activeElement;
    if (a && a !== document.body && a.isConnected) return;
    const row = document.querySelector(`[data-link="${CSS.escape(l.id)}"]`);
    (row?.querySelector('button:not([disabled])') || row)?.focus({ preventScroll: false });
  });
}
/** The link maker sheet ("New payment link"). prefill has makeLink's fields. → Promise<Link|null> */
export function openLinkMaker(prefill = {}) {
  return (async () => {
    const b = business.active();
    if (!whopReady(b.id)) { const ok = await openGetPaid({ bizId: b.id }); if (!ok) return null; }
    return new Promise(resolve => {
      const today = jaToday(), p = prefill || {};
      const priceIn = p.priceCents ? (int(p.priceCents) / 100).toFixed(2).replace(/\.00$/, '') : '';
      const body = document.createElement('form');
      body.className = 'mo-maker'; body.noValidate = true;
      body.innerHTML = `
        <div class="field"><label class="label" for="mo-lk-title">${esc(t('What are you selling?'))}</label>
          <input class="input" id="mo-lk-title" maxlength="80" autocomplete="off" value="${esc(clean(p.title, 80))}" aria-describedby="mo-lk-title-e" translate="no">
          <p class="mo-err" id="mo-lk-title-e" role="status" aria-live="polite"></p></div>
        <p class="mo-feenote">${icon('info')}<span><span>${esc(t("Meet Conroy's fee is 3% of each sale. Whop's processing fee: {fee}.", { fee: WHOP_FEE_TEXT }))}</span> <span>${esc(t('Whop sets this fee and can change it.'))}</span></span></p>
        <div class="field"><label class="label" for="mo-lk-price">${esc(t('Price (US$)'))}</label>
          <div class="input-wrap mo-money"><span class="mo-money__cur" aria-hidden="true"><bdi>US$</bdi></span><input class="input input--num" id="mo-lk-price" inputmode="decimal" autocomplete="off" value="${esc(priceIn)}" aria-describedby="mo-lk-price-h mo-lk-price-e mo-lk-get"></div>
          <p class="hint" id="mo-lk-price-h">${esc(t('Lowest price US$9.'))}</p>
          <p class="mo-err" id="mo-lk-price-e" role="status" aria-live="polite"></p>
          <p class="mo-get" id="mo-lk-get" data-get></p></div>
        <div class="field"><span class="label" id="mo-lk-bill-l">${esc(t('How often'))}</span>
          <div class="seg mo-seg" role="radiogroup" aria-labelledby="mo-lk-bill-l">
            <button type="button" role="radio" data-bill="one_time" aria-checked="${p.billing !== 'monthly'}" tabindex="${p.billing !== 'monthly' ? 0 : -1}">${esc(t('One time'))}</button>
            <button type="button" role="radio" data-bill="monthly" aria-checked="${p.billing === 'monthly'}" tabindex="${p.billing === 'monthly' ? 0 : -1}">${esc(t('Every month'))}</button></div>
          <p class="hint" data-bill-hint ${p.billing === 'monthly' ? '' : 'hidden'}>${esc(t('The 3% fee also applies to each monthly payment.'))}</p></div>
        <div class="mo-maker__two">
          <div class="field"><label class="label" for="mo-lk-limit">${esc(t('How many can be sold'))}</label>
            <input class="input input--num" id="mo-lk-limit" inputmode="numeric" autocomplete="off" placeholder="${esc(t('No limit'))}" value="${p.limit ? esc(String(int(p.limit))) : ''}" aria-describedby="mo-lk-limit-h mo-lk-limit-e">
            <p class="hint" id="mo-lk-limit-h">${esc(t('Leave it empty for no limit.'))}</p><p class="mo-err" id="mo-lk-limit-e" role="status" aria-live="polite"></p></div>
          <div class="field"><label class="label" for="mo-lk-ends">${esc(t('Ends on (optional)'))}</label>
            <input class="input" id="mo-lk-ends" type="date" min="${addDays(today, 1)}" max="${addDays(today, 365)}" value="${isoOK(p.endsOn) ? esc(p.endsOn) : ''}" aria-describedby="mo-lk-ends-h mo-lk-ends-e">
            <p class="hint" id="mo-lk-ends-h">${esc(t('Meet Conroy stops this link on that date.'))}</p><p class="mo-err" id="mo-lk-ends-e" role="status" aria-live="polite"></p></div>
        </div>
        <ul class="mo-soon" role="list">
          <li><span>${esc(t('Let buyers pick how many'))}</span><span class="pill pill--quiet">${esc(t(SOON))}</span></li>
          <li><span>${esc(t('Pause the link'))}</span><span class="pill pill--quiet">${esc(t(SOON))}</span></li>
        </ul>
        <div class="mo-several"><p>${esc(t('One link sells one thing. To charge for several things at once, make an invoice with a Whop pay link, or a receipt if they paid you already.'))}</p>
          <div class="mo-several__btns"><a class="btn btn--ghost btn--sm" href="#invoice?from=money" data-go>${icon('receipt')}<span>${esc(t('Make an invoice'))}</span></a>
          <a class="btn btn--ghost btn--sm" href="#invoice?type=receipt&amp;from=money" data-go>${icon('check-circle')}<span>${esc(t('Make a receipt'))}</span></a></div></div>
        <p class="mo-whopline small">${icon('shield')}<span>${esc(t(WHOP_LINE))}</span></p>`;
      const foot = `<button class="btn btn--gold btn--lg btn--block" type="submit" form="mo-lk-form" data-make>${icon('link')}<span>${esc(t('Make the link'))}</span></button>`;
      body.id = 'mo-lk-form';
      const s = sheet({ title: t('New payment link'), eyebrow: isSampleBiz(b.id) ? t('Payments by Whop · Sample') : t('Payments by Whop'), body, foot, size: 'md', className: 'mo-sheet mo-lk', initialFocus: '#mo-lk-title' });
      let made = null, billing = p.billing === 'monthly' ? 'monthly' : 'one_time';
      const $ = q => body.querySelector(q);
      const say = (k, msg, bad = true, vars = {}) => { const e = $(`#mo-lk-${k}-e`), inp = $(`#mo-lk-${k}`); if (e) { e.textContent = msg ? t(msg, vars || {}) : ''; e.dataset.tone = bad ? 'bad' : 'warn'; } if (inp) { if (msg && bad) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); } };
      const live = ({ final = false } = {}) => {
        const raw = $('#mo-lk-price').value, r = checkPrice(raw), get = $('[data-get]');
        if (!raw.trim() && !final) { say('price', ''); get.textContent = ''; return r; }
        if (!r.ok) { say('price', r.message); get.textContent = ''; return r; }
        say('price', r.cents < 2000 ? SMALL_PRICE_WARNING : '', false);
        get.textContent = t("You'll receive about {amount} after Meet Conroy's 3% fee, before Whop's processing fee.", { amount: fmtUSD(feeSplit(r.cents).afterFeeCents) });
        return r;
      };
      $('#mo-lk-price').addEventListener('input', () => live());
      live();
      const bills = [...body.querySelectorAll('[data-bill]')];
      const pick = btn => { billing = btn.dataset.bill; bills.forEach(x => { const on = x === btn; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); $('[data-bill-hint]').hidden = billing !== 'monthly'; };
      bills.forEach((btn, i) => {
        btn.addEventListener('click', () => pick(btn));
        btn.addEventListener('keydown', e => {
          const rtl = document.documentElement.dir === 'rtl';
          const d = { ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowUp: -1 }[e.key]; if (!d) return;
          e.preventDefault(); const n = bills[(i + d + bills.length) % bills.length]; n.focus(); pick(n);
        });
      });
      body.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', () => s.close('go')));
      body.addEventListener('submit', e => {
        e.preventDefault();
        ['title', 'price', 'limit', 'ends'].forEach(k => say(k, ''));
        const pr = live({ final: true });
        const r = makeLink({ title: $('#mo-lk-title').value, priceCents: pr.ok ? pr.cents : NaN, billing, limit: $('#mo-lk-limit').value.trim() || null, endsOn: $('#mo-lk-ends').value || null, by: p.by === 'conroy' ? 'conroy' : 'you', bizId: b.id });
        if (!r.ok) {
          const field = r.field || 'title';
          if (field === 'price' && !pr.ok) say('price', pr.message); else say(field, r.message, true, r.vars);
          $(`#mo-lk-${field}`)?.focus();
          if (!r.field) toast(t(r.message, r.vars || {}), { tone: 'warn', icon: 'alert' });
          return;
        }
        made = r.link;
        const note = r.leftOutOf?.length ? ` ${t('{codes} won’t lower this one, so it never goes below US$9.', { codes: r.leftOutOf.join(', ') })}` : '';
        resolve(made); // the list behind the sheet shows the new link straight away
        linkDone(s, made, b.id, note);
      });
      s.closed.then(() => resolve(made));
    });
  })().catch(() => null);
}

/* ================================================================== receipts (open) */
const PAID_BY = ['whop', 'cash', 'bank', 'other'];
export const PAID_BY_WORDS = { whop: 'Card through Whop', cash: 'Cash', bank: 'Bank transfer', other: 'Other' };
const curOf = b => (b.sample ? 'JMD' : b.currency || 'JMD');
function toReceipt(d, b) {
  const cur = docCurrency(d, b);
  const items = (d.items || []).map(i => ({ desc: String(i.desc || ''), qty: int(i.qty) || 1, unitCents: Math.round((Number(i.price) || 0) * 100) }));
  return { id: d.id, buyer: String(d.client || ''), email: String(d.email || ''), phone: String(d.phone || ''), items, currency: cur,
    totalCents: items.reduce((a, i) => a + i.qty * i.unitCents, 0), paidBy: PAID_BY.includes(d.paidBy) ? d.paidBy : 'cash', paidOn: d.paidOn || d.issued,
    saleIds: Array.isArray(d.saleIds) ? [...d.saleIds] : [], note: String(d.note || ''), made: String(d.made || ''), by: d.by === 'conroy' ? 'conroy' : 'you', sample: !!d.sample };
}
/** → Receipt[] newest first */
export function listReceipts({ bizId = null } = {}) {
  try {
    const b = bizOf(bizId);
    return receiptDocs(b).map(d => toReceipt(d, b)).sort((a, c) => (a.id < c.id ? 1 : -1));
  } catch (e) { return []; }
}
const rFail = (field, error, message) => ({ ok: false, error, field, message, vars: {} });
const validEmail = e => /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(e);
function checkReceipt(input, b) {
  const buyer = clean(input.buyer, 200);
  if (!buyer || buyer.length > 80) return rFail('buyer', 'buyer', 'Say who paid you, in 80 characters or fewer.');
  const items = Array.isArray(input.items) ? input.items : [];
  if (!items.length || items.length > 40) return rFail('items', 'items', 'A receipt needs 1 to 40 lines.');
  const lines = [];
  for (const it of items) {
    const desc = clean(it && it.desc, 200), qty = int(it && it.qty), unit = int(it && it.unitCents);
    if (!desc || desc.length > 120 || !Number.isFinite(qty) || qty < 1 || qty > 99 || !Number.isFinite(unit) || unit < 0 || unit > 9999999999) return rFail('items', 'items', 'Each line needs what it was (up to 120 characters), how many (1 to 99) and a price.');
    lines.push({ desc, qty, unitCents: unit });
  }
  const saleIds = Array.isArray(input.saleIds) ? input.saleIds.map(String).filter(Boolean) : [];
  if (saleIds.length) {
    const all = salesOf(b.id);
    if (saleIds.some(id => !all.some(s => s.id === id))) return rFail('sales', 'sales', "One of those sales isn't on this phone.");
    if (saleIds.some(id => all.find(s => s.id === id).receiptId)) return rFail('sales', 'sales', 'One of those sales already has a receipt.');
    // a receipt for Whop sales says exactly what was paid: its lines and buyer are the sales' own (fix batch 1, F5)
    const sales = saleIds.map(id => all.find(s => s.id === id));
    const want = sales.flatMap(s => s.items.map(i => `${clean(i.title, 200)}|${i.qty}|${i.unitCents}`)).join('\n');
    if (lines.map(l => `${l.desc}|${l.qty}|${l.unitCents}`).join('\n') !== want || sales.some(s => s.buyer.toLowerCase() !== buyer.toLowerCase())) {
      return rFail('items', 'items', 'A receipt for a Whop sale shows what was paid. Make it from the sale in Money.');
    }
  }
  const paidBy = saleIds.length ? 'whop' : input.paidBy;
  // "Card through Whop" only on a receipt made from Whop sales: never typed in by hand (F5)
  if (!saleIds.length && paidBy === 'whop') return rFail('paidBy', 'paidBy', 'Card through Whop is only for sales paid through Whop. Make that receipt from the sale in Money.');
  if (!PAID_BY.includes(paidBy)) return rFail('paidBy', 'paidBy', 'Pick how they paid.');
  const paidOn = input.paidOn || jaToday();
  if (!isoOK(paidOn) || paidOn > jaToday()) return rFail('paidOn', 'paidOn', 'Pick the day they paid (today or before).');
  const currency = saleIds.length || paidBy === 'whop' ? 'USD' : String(input.currency || curOf(b)).toUpperCase();
  if (currency !== 'USD' && currency !== curOf(b)) return rFail('paidBy', 'paidBy', 'Use US dollars or your own currency.');
  const email = clean(input.email, 120).replace(/[\r\n]/g, '');
  if (email && !validEmail(email)) return rFail('email', 'email', 'Type an email like name@example.com.');
  const phone = clean(input.phone, 40);
  if (phone && !/^\+?[\d\s().-]{6,40}$/.test(phone)) return rFail('phone', 'phone', 'Type a phone number with digits only, like +1 876 555 0101.');
  return { ok: true, buyer, lines, saleIds, paidBy, paidOn, currency, email, phone, note: clean(input.note, 400) };
}
function docFrom(v, b, id, by) {
  return { id, type: 'receipt', client: v.buyer, issued: v.paidOn, due: v.paidOn, status: 'paid', note: v.note,
    items: v.lines.map(l => ({ desc: l.desc, qty: l.qty, price: l.unitCents / 100 })), made: new Date().toISOString(),
    currency: v.currency, paidBy: v.paidBy, paidOn: v.paidOn, email: v.email, phone: v.phone, saleIds: v.saleIds, by: by === 'conroy' ? 'conroy' : 'you' };
}
/** → { ok: true, receipt } | { ok: false, error: 'buyer'|'items'|'paidBy'|'paidOn'|'email'|'phone'|'sales', field, message } */
export function makeReceipt({ buyer, items, paidBy, paidOn, currency, email = '', phone = '', saleIds = [], note = '', by = 'you', bizId = null } = {}) {
  try {
    const b = bizOf(bizId), v = checkReceipt({ buyer, items, paidBy, paidOn, currency, email, phone, saleIds, note }, b);
    if (!v.ok) return v;
    const doc = docFrom(v, b, nextDocId('receipt', b), by);
    const rec = saveDoc(b, doc);
    if (!rec) return rFail(null, 'items', "This phone couldn't save it. Try again.");
    return { ok: true, receipt: toReceipt(rec, b) };
  } catch (e) { return rFail(null, 'items', "That didn't work. Try again."); }
}
/** Receipts for Whop sales: one each, or one for all when every sale has the same buyer (combine). */
export function receiptsForSales(saleIds, { combine = false, by = 'you', bizId = null } = {}) {
  try {
    const b = bizOf(bizId), ids = [...new Set((Array.isArray(saleIds) ? saleIds : [saleIds]).map(String).filter(Boolean))];
    if (!ids.length) return { ok: false, error: 'empty', message: 'Pick at least one sale.' };
    const all = salesOf(b.id), sales = ids.map(id => all.find(s => s.id === id)).filter(Boolean);
    if (sales.length !== ids.length) return { ok: false, error: 'empty', message: "One of those sales isn't on this phone." };
    if (sales.some(s => s.receiptId)) return { ok: false, error: 'has-receipt', message: 'One of those sales already has a receipt.' };
    if (sales.some(s => s.status === 'waiting')) return { ok: false, error: 'empty', message: 'A sale still waiting for Whop to confirm gets its receipt once it is paid.' };
    if (combine && new Set(sales.map(s => s.buyer.toLowerCase())).size > 1) return { ok: false, error: 'buyers', message: 'Different buyers: one receipt each.' };
    const groups = combine ? [sales] : sales.map(s => [s]), out = [];
    for (const g of groups) {
      const last = g.map(s => s.paidAt.slice(0, 10)).sort().pop();
      const r = makeReceipt({ buyer: g[0].buyer, items: g.flatMap(s => s.items.map(i => ({ desc: i.title, qty: i.qty, unitCents: i.unitCents }))), paidBy: 'whop', paidOn: last, currency: 'USD', saleIds: g.map(s => s.id), by, bizId: b.id });
      if (!r.ok) return { ok: false, error: r.error === 'sales' ? 'has-receipt' : 'empty', message: r.message, receipts: out };
      out.push(r.receipt);
    }
    return { ok: true, receipts: out };
  } catch (e) { return { ok: false, error: 'empty', message: "That didn't work. Try again." }; }
}
/** format 'pdf' | 'png' → { filename, mime, data: Blob } */
export async function receiptFile(id, { format = 'pdf', bizId = null } = {}) {
  const b = bizOf(bizId), st = invoiceState(id, b);
  if (format === 'png') return { filename: invoiceFilename(st, b).replace(/\.pdf$/, '.png'), mime: 'image/png', data: await receiptPNG(st, b) };
  return { filename: invoiceFilename(st, b), mime: 'application/pdf', data: await invoicePDF(st, { business: b }) };
}
/** One ZIP of receipt PDFs: <business>-receipts-<date>.zip */
export async function receiptsZip(ids, { bizId = null } = {}) {
  const b = bizOf(bizId), files = [];
  for (const id of ids || []) { const f = await receiptFile(id, { bizId: b.id }); files.push({ name: f.filename, data: f.data }); }
  return { filename: `${slug(b.name) || 'receipts'}-receipts-${jaToday()}.zip`, mime: 'application/zip', data: await makeZip(files) };
}
/** The wa.me and mailto: links for a receipt (encoded; CR and LF never in an address or subject). */
export function receiptShareLinks(id, { bizId = null } = {}) {
  const b = bizOf(bizId);
  return receiptLinks(invoiceState(id, b), b);
}
/** channel 'whatsapp' | 'email' | 'device'. Always opens the person's own app; Meet Conroy sends nothing. */
export function shareReceipt(id, channel, { bizId = null } = {}) {
  try {
    const b = bizOf(bizId), links = receiptShareLinks(id, { bizId: b.id });
    if (channel === 'whatsapp') { window.open(links.whatsapp, '_blank', 'noopener'); return; }
    if (channel === 'email') { location.href = links.email; return; }
    (async () => {
      const f = await receiptFile(id, { bizId: b.id });
      const file = new File([f.data], f.filename, { type: f.mime });
      if (canShareFiles() && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: t('Receipt {id}', { id }), text: receiptText(invoiceState(id, b), b, { credit: false }) }); } catch (e) {} return; }   // the file carries the credit
      const { save } = await import('./downloads.js');
      await save({ ...f, prefer: 'download' });
      toast(t('Your phone can’t share files from here, so the PDF downloaded instead.'), { icon: 'info' });
    })().catch(() => {});
  } catch (e) {}
}
export function openReceipt(id) { location.hash = `#invoice?id=${encodeURIComponent(id)}&from=money`; }

/* ================================================================== promo codes (open) */
function promosOf(id, today = jaToday()) {
  const st = sState(id), sample = isSampleBiz(id);
  const base = sample ? MONEY_SAMPLE.promos.filter(p => !st.promoGone.includes(p.code)).map(p => ({ ...p, endsOn: p.endsIn != null ? addDays(today, p.endsIn) : null, active: !st.promoOff.includes(p.code), sample: true })) : [];
  const own = st.promos.map(p => ({ ...p, active: !st.promoOff.includes(p.code) }));
  const later = c => (Array.isArray(st.promoLeave[c]) ? st.promoLeave[c].map(String) : []);
  return [...own, ...base].map(p => ({ code: p.code, percentOff: p.percentOff == null ? null : int(p.percentOff), amountOffCents: p.amountOffCents == null ? null : int(p.amountOffCents),
    endsOn: isoOK(p.endsOn) ? p.endsOn : null, appliesTo: p.appliesTo || null, leaveOut: [...new Set([...(Array.isArray(p.leaveOut) ? p.leaveOut.map(String) : []), ...later(p.code)])].slice(0, 200),
    active: !!p.active && !(p.endsOn && p.endsOn < today), used: int(p.used) || 0, sample: !!p.sample }));
}
/* ---------------------------------------------------------------- the US$9 rule for codes (fix batch 1, F3 and U5)
 * One rule, run wherever a code or a price changes: making a code (makePromo), turning one back on (setPromoActive),
 * making a payment link (makeLink) and saving a Storefront price (js/views/store.js, promoClash). Before, it ran only
 * when a code was made, against the links of that moment, so a code made first, or turned off and on again, could take
 * a later US$9 link to US$0.90 or below zero.
 * What a code lowers: every active payment link and every Storefront product (for every business, not only the sample),
 * now and later, unless it is kept to one link ("Only for", appliesTo) or the item is left out (leaveOut). Ids are the
 * ones listLinks gives ('sf-<product id>' for Storefront). [Confirm with Whop]: what an unscoped Whop promo code covers;
 * the real app scopes every code to named items (docs/STEP-4B-WHOP-MONEY.md, B1). */
function pricedItems(id, extra = []) {
  const map = new Map();
  listLinks({ bizId: id }).filter(l => l.status === 'active' && !l.fromStore).forEach(l => map.set(l.id, { id: l.id, title: l.title, priceCents: l.priceCents }));
  productsOf(id).forEach(p => map.set(`sf-${p.id}`, { id: `sf-${p.id}`, title: String(p.title), priceCents: Math.round((Number(p.price) || 0) * 100) }));
  extra.forEach(x => map.set(String(x.id), { id: String(x.id), title: String(x.title || ''), priceCents: int(x.priceCents) || 0 }));
  return [...map.values()];
}
const promoCovers = (p, item) => (p.appliesTo ? p.appliesTo === item.id : !(p.leaveOut || []).includes(item.id));
const promoOff = (p, cents) => (p.percentOff != null ? Math.round(cents * p.percentOff / 100) : int(p.amountOffCents) || 0);
/** The items a code would take below US$9 (exactly US$9 is fine). → [{ id, title, priceCents }] */
function belowMin(p, items) { return items.filter(i => promoCovers(p, i) && i.priceCents - promoOff(p, i.priceCents) < MIN_PRICE_CENTS); }
/**
 * A new link or a Storefront price being saved, against every code (on or off, so turning one on later can't break the
 * rule either). A code for everything ("All your links") that would take the item below US$9 leaves that item out
 * (apply: true writes it, and the caller says so); a code kept to that very item ("Only for") refuses the price.
 * items: [{ id, title, priceCents }] → { ok: true, leftOutOf: [code] } | { ok: false, code, title }
 */
export function fitPromos({ items = [], bizId = null, apply = true } = {}) {
  const id = idOf(bizId), ids = new Set(items.map(x => String(x.id)));
  const check = pricedItems(id, items).filter(i => ids.has(i.id));
  const leave = {};
  for (const p of promosOf(id)) {
    const hits = belowMin(p, check);
    if (!hits.length) continue;
    if (p.appliesTo) return { ok: false, code: p.code, title: hits[0].title };
    leave[p.code] = hits.map(h => h.id);
  }
  const codes = Object.keys(leave);
  if (apply && codes.length) {
    const st = sState(id);
    codes.forEach(c => { st.promoLeave[c] = [...new Set([...(Array.isArray(st.promoLeave[c]) ? st.promoLeave[c] : []), ...leave[c]])].slice(0, 200); });
    if (!sSave(id, st)) return { ok: false, code: codes[0], title: check[0]?.title || '' };
  }
  return { ok: true, leftOutOf: codes };
}
/** The same check, without writing: null when fine, or { code, title } when a code kept to that item would clash. */
export function promoClash({ items = [], bizId = null } = {}) { const r = fitPromos({ items, bizId, apply: false }); return r.ok ? null : { code: r.code, title: r.title }; }
/** What a new code would take below US$9, before it is made (Conroy's card and the promo sheet ask to leave them out). */
export function promoBelow({ percentOff = null, amountOffCents = null, appliesTo = null, leaveOut = [], bizId = null } = {}) {
  const pct = percentOff == null || percentOff === '' ? null : int(percentOff), amt = amountOffCents == null || amountOffCents === '' ? null : int(amountOffCents);
  if ((pct == null) === (amt == null)) return [];
  const all = pricedItems(idOf(bizId));
  return belowMin({ percentOff: pct, amountOffCents: amt, appliesTo, leaveOut }, all);
}
export function listPromos({ bizId = null } = {}) { return promosOf(idOf(bizId)); }
const pFail = (field, error, message, vars = {}) => ({ ok: false, error, field, message, vars });
/** → { ok: true, promo } | { ok: false, error: 'code'|'amount'|'below-min'|'ends', field, message, vars } */
// leaveOut: ids of links or Storefront products the code does not cover (an unscoped code only). On 'below-min' for an
// unscoped code, items lists what it would take below US$9 and all is true when that is everything it covers.
export function makePromo({ code, percentOff = null, amountOffCents = null, endsOn = null, appliesTo = null, leaveOut = [], bizId = null } = {}) {
  try {
    const id = idOf(bizId), today = jaToday();
    const c = String(code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(c)) return pFail('code', 'code', 'Use 3 to 20 letters or numbers, like WELCOME10.');
    if (promosOf(id).some(p => p.code === c)) return pFail('code', 'code', 'You already have that code.');
    const pct = percentOff == null || percentOff === '' ? null : int(percentOff), amt = amountOffCents == null || amountOffCents === '' ? null : int(amountOffCents);
    if ((pct == null) === (amt == null)) return pFail('amount', 'amount', 'Pick a percent off or an amount off.');
    if (pct != null && (!Number.isFinite(pct) || pct < 1 || pct > 90)) return pFail('amount', 'amount', 'Use a percent from 1 to 90.');
    if (amt != null && (!Number.isFinite(amt) || amt < 1)) return pFail('amount', 'amount', 'Use an amount of at least US$0.01.');
    if (endsOn && (!isoOK(endsOn) || endsOn <= today || endsOn > addDays(today, 365))) return pFail('ends', 'ends', 'Pick a date from tomorrow up to a year from now.');
    const items = pricedItems(id);
    if (appliesTo && !items.some(i => i.id === appliesTo)) return pFail('code', 'code', "That link isn't active.");
    const out = appliesTo ? [] : [...new Set((Array.isArray(leaveOut) ? leaveOut : []).map(String))].filter(x => items.some(i => i.id === x)).slice(0, 60);
    const rule = { percentOff: pct, amountOffCents: amt, appliesTo: appliesTo || null, leaveOut: out };
    const below = belowMin(rule, items);
    if (below.length) {
      const covered = items.filter(i => promoCovers(rule, i));
      return { ...pFail('amount', 'below-min', 'This would take {title} below US$9. Lower the discount.', { title: below[0].title }),
        items: below.map(i => ({ id: i.id, title: i.title, priceCents: i.priceCents })), all: !!appliesTo || below.length >= covered.length };
    }
    const st = sState(id), promo = { code: c, percentOff: pct, amountOffCents: amt, endsOn: endsOn || null, appliesTo: appliesTo || null, leaveOut: out, used: 0, made: new Date().toISOString() };
    st.promos = [promo, ...st.promos].slice(0, 50);
    if (!sSave(id, st)) return pFail(null, 'code', "This phone couldn't save it. Try again.");
    return { ok: true, promo: { ...promo, active: true, sample: false } };
  } catch (e) { return pFail(null, 'code', "That didn't work. Try again."); }
}
/** Turn a promo code on or off. Turning one on runs the US$9 rule again (F3). → { ok } | { ok: false, error, message, vars } */
export function setPromoActive(code, on, { bizId = null } = {}) {
  const id = idOf(bizId), st = sState(id), c = String(code).toUpperCase();
  const p = promosOf(id).find(x => x.code === c);
  if (!p) return { ok: false, error: 'code', message: "That didn't work. Try again." };
  if (on) { const hit = belowMin(p, pricedItems(id))[0]; if (hit) return { ok: false, error: 'below-min', message: 'This would take {title} below US$9. Lower the discount.', vars: { title: hit.title } }; }
  st.promoOff = st.promoOff.filter(x => x !== c); if (!on) st.promoOff.push(c);
  return sSave(id, st) ? { ok: true } : { ok: false, error: 'save', message: "This phone couldn't save it. Try again." };
}
export function removePromo(code, { bizId = null } = {}) {
  const id = idOf(bizId), st = sState(id), c = String(code).toUpperCase();
  const own = st.promos.some(p => p.code === c);
  if (own) st.promos = st.promos.filter(p => p.code !== c);
  else if (isSampleBiz(id) && MONEY_SAMPLE.promos.some(p => p.code === c)) st.promoGone.push(c);
  else return false;
  st.promoOff = st.promoOff.filter(x => x !== c);
  return sSave(id, st);
}
export function promoWords(p) { return p.percentOff != null ? `${p.percentOff}% off` : `${fmtUSD(p.amountOffCents)} off`; }

/* ================================================================== behind the code */
const monthTotals = (id, today) => {
  const m = today.slice(0, 7);
  return salesOf(id, today).filter(s => s.paidAt.slice(0, 7) === m && (s.status === 'paid' || s.status === 'part-refunded')).reduce((a, s) => {
    const net = s.totalCents - (s.refundedCents || 0), x = feeSplit(net);
    a.sold += x.priceCents; a.fee += x.feeCents; a.after += x.afterFeeCents; return a;
  }, { sold: 0, fee: 0, after: 0 });
};
export function balance() {
  if (!open()) return LOCKED;
  const id = business.active().id, today = jaToday(), sample = isSampleBiz(id), b = MONEY_SAMPLE.balance, m = monthTotals(id, today);
  return { ok: true, sample, connected: whopReady(id), currency: 'USD', availableCents: sample ? b.availableCents : 0, pendingCents: sample ? b.pendingCents : 0,
    onItsWayCents: sample ? b.onItsWayCents : 0, settlesOn: sample ? addDays(today, b.settlesIn) : null, monthSoldCents: m.sold, monthFeeCents: m.fee, monthAfterFeeCents: m.after, asOf: new Date().toISOString() };
}
export function payouts() {
  if (!open()) return LOCKED;
  const id = business.active().id, sample = isSampleBiz(id), today = jaToday();
  return { ok: true, sample, connected: whopReady(id), list: sample ? MONEY_SAMPLE.payouts.map(p => ({ id: p.id, amountCents: p.amountCents, status: p.status, date: daysAgo(p.ago, today) })) : [] };
}
export function card() {
  if (!open()) return LOCKED;
  const id = business.active().id, sample = isSampleBiz(id);
  if (!sample) return { ok: true, sample: false, card: null };
  const c = MONEY_SAMPLE.card, frozen = sState(id).frozen;
  return { ok: true, sample: true, card: { status: frozen ? 'frozen' : 'active', last4: c.last4, expMonth: c.expMonth, expYear: c.expYear, monthLimitCents: c.monthLimitCents, spentThisMonthCents: c.spentThisMonthCents } };
}
export function cardTransactions({ limit = 20 } = {}) {
  if (!open()) return LOCKED;
  const id = business.active().id, sample = isSampleBiz(id), today = jaToday();
  const list = sample ? MONEY_SAMPLE.cardTransactions.map(x => ({ id: x.id, merchant: x.merchant, amountCents: x.amountCents, date: daysAgo(x.ago, today), status: x.status })) : [];
  return { ok: true, sample, list: list.slice(0, Math.max(0, int(limit) || 0) || list.length) };
}
export function setCardFrozen(frozen) {
  if (!open()) return LOCKED;
  const id = business.active().id;
  if (!isSampleBiz(id)) return { ok: false, error: 'no-card' };
  const st = sState(id); st.frozen = !!frozen; sSave(id, st);
  return card();
}
/** null = refund all → { ok: true, sale } | { ok: false, error: 'locked'|'not-found'|'amount'|'status', message } */
export function refund(saleId, { amountCents = null, reason = '' } = {}) {
  if (!open()) return LOCKED;
  const id = business.active().id, s = salesOf(id).find(x => x.id === saleId);
  if (!s) return { ok: false, error: 'not-found', message: "That sale isn't here." };
  if (s.status !== 'paid' && s.status !== 'part-refunded') return { ok: false, error: 'status', message: s.status === 'waiting' ? 'That sale is still waiting for Whop to confirm it.' : s.status === 'disputed' ? "The buyer's bank is asking about this sale. Answer it under Disputes." : 'That sale is already refunded.' };
  const left = s.totalCents - (s.refundedCents || 0), amt = amountCents == null ? left : int(amountCents);
  if (!Number.isFinite(amt) || amt < 1 || amt > left) return { ok: false, error: 'amount', message: 'Use an amount from US$0.01 up to {left}.', vars: { left: fmtUSD(left) } };
  const st = sState(id);
  st.refunds[saleId] = (int(st.refunds[saleId]) || 0) + amt;
  st.refundWhy = { ...(st.refundWhy || {}), [saleId]: clean(reason, 200) };
  sSave(id, st);
  return { ok: true, sale: salesOf(id).find(x => x.id === saleId), sample: true };
}
/** A disputed sale: send your side (text) or accept it. → { ok, sale } */
export function answerDispute(saleId, { accept = false, text = '' } = {}) {
  if (!open()) return LOCKED;
  const id = business.active().id, s = salesOf(id).find(x => x.id === saleId);
  if (!s || !s.dispute) return { ok: false, error: 'not-found', message: "That sale isn't disputed." };
  if (s.dispute.state !== 'open') return { ok: false, error: 'status', message: 'You already answered this one.' };
  const body = clean(text, 2000);
  if (!accept && !body) return { ok: false, error: 'text', message: 'Write what happened, in your own words.' };
  const st = sState(id);
  st.disputes[saleId] = { state: accept ? 'accepted' : 'sent', at: new Date().toISOString() };
  sSave(id, st);
  return { ok: true, sale: salesOf(id).find(x => x.id === saleId), sample: true };
}
/** → { ok: true, sample: true } (nothing paid out) | { ok: false, error: 'locked'|'not-ready'|'amount', message } */
export function withdraw({ amountCents } = {}) {
  if (!open()) return LOCKED;
  // nothing to pay out to before Get paid with Whop is set up (fix batch 2, U9)
  if (!whopReady(business.active().id)) return { ok: false, error: 'not-ready', message: 'Set up Whop first to withdraw.' };
  const b = balance(), amt = int(amountCents);
  if (!Number.isFinite(amt) || amt < 1 || amt > b.availableCents) return { ok: false, error: 'amount', message: b.availableCents ? 'Use an amount up to {max}.' : 'Nothing to withdraw yet.', vars: { max: fmtUSD(b.availableCents) } };
  return { ok: true, sample: true };
}

/* ================================================================== small shared UI */
/** A confirm sheet. → Promise<boolean> */
// guard: true when the sheet is behind the code (card freeze, dispute answers): it closes as "no" the moment Money locks (F2)
export function confirmSheet({ title, eyebrow = '', body = '', confirm, cancel = 'Keep it', danger = false, icon: ic = '', guard = false }) {
  return new Promise(resolve => {
    let yes = false;
    const foot = `<button class="btn ${danger ? 'btn--danger' : 'btn--gold'} btn--lg btn--block" type="button" data-yes>${ic ? icon(ic) : ''}<span>${esc(confirm)}</span></button>
      <button class="btn btn--quiet btn--block" type="button" data-sheet-close>${esc(cancel)}</button>`;
    const s = sheet({ title, eyebrow, body, foot, size: 'sm', className: 'mo-sheet', initialFocus: '[data-yes]' });
    if (guard) guardSheet(s);
    s.foot.querySelector('[data-yes]').addEventListener('click', () => { yes = true; s.close('yes'); });
    s.closed.then(() => resolve(yes));
  });
}
export const soonWords = SOON;
export const fmtIn = (cents, cur) => (String(cur || 'USD').toUpperCase() === 'USD' ? fmtUSD(cents) : fmtMoney((int(cents) || 0) / 100, cur));
export const dayText = iso => fmtDate(iso, { day: 'numeric', month: 'short' });
export const daysLeft = iso => daysBetween(jaToday(), iso);
