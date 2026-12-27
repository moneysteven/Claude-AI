// #store · Storefront (Whop), the seller side (CHANGES §7, §8). Owned by the store builder. Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/store.css (.v-store).
//
// The owner's facts (js/data.js WHOP): the Meet Conroy fee is 3% of each sale (was 8% until 17 December 2026); the lowest
// price for a product is US$9; Whop's processing fee is "2.7% + US$0.30" per payment, set by Whop (it can change it), and
// shown with "Whop sets this fee and can change it." once in each explanation. Unknowns stay visible: the payout schedule
// and the real Whop sign-in are [Owner to fill in: …].
// The shop is the seller's (the owner, 27 December 2026: "No leave it out of the sellers shop page"): no app line of any
// kind on the shop page buyers see, so the checkout page preview carries no "Made with Meet Conroy" line (that open
// question is settled: removed) and this screen has no "Powered by" line (js/powered.js NO_POWERED). "Payments by Whop" and the seller's own words stay.
// "You get" is the price minus the Meet Conroy fee, worked out from WHOP.feePct, shown as "before Whop's processing fee"
// (Whop's fee is never taken out of it).
//
// The one orchestrated moment: the shop window. The product covers stand stacked, then fan out like books on a
// display table, and a gold glint crosses the front cover (reduced motion: they rest fanned).
//
// Sections: shop window + Whop status · sales so far (sample) or "your first sale in three steps" + product ideas
// (starter) · Your products (+ Add a product sheet) · Each sale, explained · Payment links (copy, share, QR via
// qr-art.js) · Checkout page preview (accent via the colour circle) · Sales · Payouts.
// Buyers' rules (item 125): a sale is "Paid · confirmed by Whop" only after Whop's server-side confirmation; until then
// it is "Waiting for Whop to confirm" and the buyer's file stays locked. Sellers can always download their own files.
//
// AI (js/ai.js, never on load): "Write it for me" (the product description, Studio copy) and, for a new business,
// "Ask Conroy for more ideas" (three products to sell). Both have local fallbacks.
// Storage (per business, ui.store → localStorage, never throws): store-products-<id>, store-accent-<id>.
// Product files picked from the phone go into the made-store (js/made.js) so they are kept on this device.
//
// 16 Dec 2026 (docs/CHANGES-2026-12-16.md D4): the "Meet Conroy fee: 8% of each sale" line at the top (.st-hero__fee) is
// gone; the fee stays wherever payments are explained: the Whop card and steps, "Each sale, explained" (price, fee,
// Whop's fee, you get), the price step of Add a product, the sales stats and CSV, the Payouts card, js/data.js WHOP,
// Purchases and Conroy. Payment links, receipts, balance, payouts and the Whop card are in Money (#money, js/money.js);
// "Connect Whop" opens Money's "Get paid with Whop" (fraud notice first). The sample data and the fee / US$9 helpers now
// live in js/money.js (one source for both screens).
import * as AQ from '../ask.js';
import { dlButton, runDownload, showPreview } from '../ui.js';
import { csv, slug, fetchBlob, qrSVG, qrPNG, fmtBytes, platform } from '../downloads.js';
import { listMade, getMadeBlob, addMade } from '../made.js';
import { colorWheel } from '../color-wheel.js';
import { ensureContrast, contrast, textOn, hexToOklch, oklchToHex, normHex } from '../color.js';
import { copyPrompt } from '../house-style.js';
import { ask } from '../ai.js';
import { BOOKS, bookPDF } from './purchases.js';
import { WHOP, WHOP_FEE_TEXT } from '../data.js';
import { t } from '../i18n.js';   // for module-level labels (mount() uses ctx.t)
import { rulesFor } from '../advice.js';
import { createThinking, withThinking, retryable, WORDS as TB } from '../thinking.js';
import { SAMPLE_PRODUCTS, SAMPLE_SALES, splitSale, parsePrice, openGetPaid, whopStage, promoClash, fitPromos, isolateTitle } from '../money.js';
import { hasStorefront, plansWith } from '../plans.js';
export { splitSale, parsePrice };

export const meta = { title: 'Storefront' };

const SALES_SHOWN = 5;
const FEE_PCT = WHOP.feePct;        // Meet Conroy fee, % of each sale (3, js/data.js WHOP: the owner's, 17 December 2026)
const MIN_PRICE = WHOP.minPriceUSD; // lowest product price, US$ (fixed: 9, js/data.js WHOP)
const KINDS = [
  { id: 'E-book', kick: 'An e-book' }, { id: 'Guide', kick: 'A practical guide' }, { id: 'Template', kick: 'Templates' },
  { id: 'Course', kick: 'A short course' }, { id: 'Other', kick: 'Digital download' },
];
const LAYOUTS = ['editorial', 'luxe', 'neon', 'sunset'];
const STATUS = {
  live: { label: 'Live', cls: 'pill--success' },
  paused: { label: 'Paused', cls: '' },
  ready: { label: 'Ready to sell', cls: 'pill--gold' },
  draft: { label: 'Draft', cls: 'pill--quiet' },
};

/* The sample salon's store (SAMPLE: made-up products, buyers and sales for the demo): SAMPLE_PRODUCTS and SAMPLE_SALES
   are in js/money.js, so Storefront and Money show the same ones. */

/* ------------------------------------------------------------------ money: cents, so the fee never drifts */
// splitSale(price) -> { price, fee, you } in cents and parsePrice(raw) -> { value } | { value?, error } are js/money.js's.
const toCents = v => Math.round(Number(v) * 100);
const money = c => `US$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PRICE_MSG = {
  empty: 'Add a price in US dollars, like 12.',
  nan: 'Use numbers only, like 12 or 12.50.',
  comma: 'Use a dot for cents, like 9.99.',
  min: 'The lowest price is US$9. Try US$9 or more.',
  max: 'That price looks very high. Check the number.',
};

/* ------------------------------------------------------------------ cover colours from one accent */
function tones(accent) {
  const o = hexToOklch(normHex(accent) || '#E2B85E');
  const c = Math.max(o.c, 0.02);
  return {
    deep: oklchToHex({ l: 0.23, c: Math.min(0.075, c * 0.7), h: o.h }),
    mid: oklchToHex({ l: 0.42, c: Math.min(0.13, c), h: o.h }),
    glow: oklchToHex({ l: 0.62, c: Math.min(0.16, c), h: o.h }),
    light: oklchToHex({ l: 0.965, c: Math.min(0.02, c * 0.25), h: o.h }),
    ink: oklchToHex({ l: 0.27, c: Math.min(0.09, c), h: o.h }),
  };
}
/** An accent that a "Buy now" button can wear with readable text (AA with white or ink). */
const ON_LIGHT = '#F5F3EE', ON_DARK = '#16151C';   // the two text colours textOn() picks from
const buttonSafe = hex => (contrast(hex, ON_LIGHT) >= 4.5 || contrast(hex, ON_DARK) >= 4.5 ? hex : ensureContrast(hex, ON_LIGHT, 4.5));
const kickFor = kind => (KINDS.find(k => k.id === kind) || KINDS[4]).kick;
/** The kind's name on screen, in the language in use (the stored id stays English). */
const kindLabel = id => ({ 'E-book': t('E-book'), Guide: t('Guide'), Template: t('Template'), Course: t('Course'), Other: t('Other') })[id] || id;
const firstSentence = s => { const m = String(s || '').trim().match(/^.*?[.!?](\s|$)/); return (m ? m[0] : String(s || '')).trim(); };
const uid = () => 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ------------------------------------------------------------------ a CRM-only business: no Storefront */
// The owner, 23 December 2026: "No the CRM doesn't get a storefront" (docs/OWNER-ANSWERS-2026-12-23-plans-storefront-
// browserbase.md). A #store link on a CRM-only business (profile.kind 'crm') shows this short, kind screen instead: the
// plans that have the Storefront, smallest first, with their prices (content/plans.json via js/plans.js; plan names are
// proper nouns, never translated), the way back to its CRM, and Conroy. Each plan is one line ("Teeny Plan · US$25 a month").
function noStoreHTML({ esc, icon, t }) {
  const usd = n => `US$${Number(n).toLocaleString('en-US')}`;
  // Judy Enterprise: its person price is a month too, and it starts at 10 people (the smallest bill is US$650), so a
  // one-person CRM business never reads it as US$425 (reviews P5, W-03); Judy Team: its two seat prices (build plan 5.2)
  // and its smallest team, 2 people, so a one-person business never reads it as US$50 for them (review F7)
  const seatPrices = p => (p.priceOptions || []).filter(o => o && o.amount);
  const price = p => (p.perPerson ? t('{org} a month, plus {person} a month for each person, from {min} people', { org: usd(p.price.amount), person: usd(p.perPerson.amount), min: p.minPeople || 10 })
    : seatPrices(p).length === 2 ? t('{standard} or {premium} a seat a month, from {min} people', { standard: usd(seatPrices(p)[0].amount), premium: usd(seatPrices(p)[1].amount), min: (p.seats && p.seats.min) || 2 })
      : t('{amount} a month', { amount: usd(p.price.amount) }));
  const ask = encodeURIComponent(t('Which plan has the Storefront?'));
  return `
  <section class="st-none" aria-labelledby="st-none-h" data-no-store>
    <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>${esc(t('Storefront'))}</span></p>
    <h1 class="display st-none__title" id="st-none-h">${esc(t("The CRM plan doesn't include the Storefront"))}</h1>
    <p class="lede st-none__lede">${esc(t('Your CRM keeps your customers, invoices and books. The Storefront, for selling online, comes with these plans:'))}</p>
    <ul class="st-none__plans" role="list">${plansWith('storefront').map(p => `<li><span class="st-none__name" translate="no">${esc(p.name)}</span> · <span class="st-none__price tnum">${esc(price(p))}</span></li>`).join('')}</ul>
    <div class="st-none__acts">
      <a class="btn btn--gold" href="#crm">${icon('org')}<span>${esc(t('Open CRM & Accounting'))}</span></a>
      <a class="btn btn--quiet" href="#conroy?ask=${ask}&amp;send=1">${icon('chat')}<span>${esc(t('Ask Conroy'))}</span></a>
    </div>
  </section>`;
}

export async function mount(root, ctx) {
  const { data, ui, icon, esc, t, DEMO } = ctx;
  const biz = ctx.biz;
  if (!hasStorefront(biz)) { root.innerHTML = noStoreHTML(ctx); return; }
  const isSample = ctx.business.isSample(biz);
  const connected = isSample;                                          // the demo store; others: Money's Get paid with Whop
  const storeSlug = slug(biz.name);
  const today = data.jaToday();
  const desktop = () => platform() === 'desktop';

  /* ---------------------------------------------------------------- state */
  const KEY = `store-products-${biz.id}`, AKEY = `store-accent-${biz.id}`;
  const loadProducts = () => {
    const v = ui.store.get(KEY, null);
    if (Array.isArray(v)) return v.filter(p => p && p.id && p.title);
    return isSample ? SAMPLE_PRODUCTS.map(p => JSON.parse(JSON.stringify(p))) : [];
  };
  let products = loadProducts();
  const persist = () => ui.store.set(KEY, products);
  const brand = normHex(biz.colors?.brand) || '#E2B85E';
  let draftAccent = normHex(ui.store.get(AKEY, '')) || buttonSafe(brand === '#E2B85E' ? '#B07A2E' : brand);
  const sales = isSample ? SAMPLE_SALES.map(s => {
    const p = SAMPLE_PRODUCTS.find(x => x.id === s.product);
    return { ...s, title: p.title, price: p.price, date: data.daysAgo(s.ago, today) };
  }) : [];
  const paid = sales.filter(s => s.status === 'paid'), waiting = sales.filter(s => s.status !== 'paid');
  const soldOf = id => paid.filter(s => s.product === id).length;
  const totals = paid.reduce((a, s) => { const x = splitSale(s.price); a.price += x.price; a.fee += x.fee; a.you += x.you; return a; }, { price: 0, fee: 0, you: 0 });
  const linkFor = p => (connected && p.file && (p.status === 'live' || p.status === 'paused') ? `https://whop.example/${storeSlug}/${slug(p.title)}` : null);
  const linkText = url => url.replace(/^https:\/\//, '');
  const live = () => products.filter(p => p.status === 'live' && linkFor(p));
  const find = id => products.find(p => p.id === id);
  let coId = (products.find(p => p.status === 'live') || products[0] || {}).id || null;   // checkout preview product
  let splitPrice = (find(coId) || {}).price || (isSample ? 12 : 15);

  /* ---------------------------------------------------------------- pieces of markup */
  const statusPill = p => { const s = STATUS[p.status] || STATUS.draft; return `<span class="pill ${s.cls}">${p.status === 'live' ? '<span class="pill__dot"></span>' : ''}${s.label}</span>`; };
  function coverHTML(p, { cls = '' } = {}) {
    if (p.cover?.type === 'image') {
      return `<span class="st-cover st-cover--img ${cls}" aria-hidden="true"><img src="${esc(p.cover.w480)}" srcset="${esc(p.cover.w480)} 480w, ${esc(p.cover.w960 || p.cover.w480)} 960w" sizes="(min-width: 1024px) 240px, 40vw" width="480" height="720" alt="" decoding="async"></span>`;
    }
    const k = tones(p.accent || draftAccent), layout = LAYOUTS.includes(p.cover?.layout) ? p.cover.layout : 'editorial';
    return `<span class="st-cover st-cover--${layout} ${cls}" aria-hidden="true" style="--deep:${k.deep};--mid:${k.mid};--glow:${k.glow};--light:${k.light};--cink:${k.ink}">
      <span class="st-cover__kick">${esc(p.placeholder ? 'Your next idea' : kickFor(p.kind))}</span>
      <span class="st-cover__title"${p.placeholder ? '' : ' translate="no"'}>${esc(p.title || 'Your product')}</span>
      <span class="st-cover__rule"></span>
      <span class="st-cover__by" translate="no">${esc(biz.name)}</span>
    </span>`;
  }
  const placeholder = () => ({ placeholder: true, title: t('Your first product'), kind: 'Guide', accent: draftAccent, cover: { type: 'studio', layout: 'editorial' } });

  function windowHTML() {
    const list = products.slice(0, 3);
    const items = list.length ? list : [placeholder()];
    // DOM order: left, centre (the featured one, on top), right
    const slots = [items[1] || null, items[0], items[2] || null];
    return slots.map((p, i) => (p
      ? `<span class="st-window__item st-window__item--${['l', 'c', 'r'][i]}">${coverHTML(p)}${i === 1 ? '<span class="st-window__glint"></span>' : ''}</span>`
      : `<span class="st-window__item st-window__item--${['l', 'c', 'r'][i]} st-window__item--ghost"><span class="st-window__ghost">${icon('plus', { stroke: 1.6 })}</span></span>`)).join('')
      + '<span class="st-window__floor"></span>';
  }

  function whopHTML() {
    return connected ? `
      <span class="st-whop__mark" aria-hidden="true">${icon('store')}</span>
      <div class="st-whop__text">
        <p class="st-whop__h"><span class="st-whop__dot" aria-hidden="true"></span>Connected to Whop</p>
        <p class="st-whop__sub">Sample store · payments, checkout and payouts run on Whop.</p>
      </div>
      <button class="btn btn--ghost btn--sm" type="button" data-whop>Details</button>` : `
      <span class="st-whop__mark st-whop__mark--off" aria-hidden="true">${icon('store')}</span>
      ${whopStage(biz.id) === 'agreed' ? `<div class="st-whop__text">
        <p class="st-whop__h">Whop set-up started</p>
        <p class="st-whop__sub">Waiting for your ID check with Whop (Sample). Payments, checkout and payouts run on Whop.</p>
      </div>
      <a class="btn btn--ghost btn--sm" href="#money">Open Money</a>` : `<div class="st-whop__text">
        <p class="st-whop__h">Not connected to Whop yet</p>
        <p class="st-whop__sub">Connect your Whop account to sell. Payments, checkout and payouts run on Whop.</p>
      </div>
      <button class="btn btn--solid btn--sm" type="button" data-whop>Connect Whop</button>`}`;
  }

  function statsHTML() {
    return `
      <div class="st-stat"><span class="st-stat__k">Paid sales</span><span class="st-stat__v tnum" data-count="${paid.length}">${paid.length}</span><span class="st-stat__s">confirmed by Whop</span></div>
      <div class="st-stat"><span class="st-stat__k">Sales total</span><span class="st-stat__v tnum">${money(totals.price)}</span><span class="st-stat__s">from paid sales</span></div>
      <div class="st-stat st-stat--you"><span class="st-stat__k">Yours after the 3% fee</span><span class="st-stat__v tnum">${money(totals.you)}</span><span class="st-stat__s">before Whop's processing fee</span></div>`;
  }

  function stepsHTML() {
    const has = products.length > 0;
    const step = (n, done, title, sub, btn) => `<li class="st-step${done ? ' is-done' : ''}">
        <span class="st-step__n" aria-hidden="true">${done ? icon('check', { stroke: 2.6 }) : n}</span>
        <span class="st-step__text"><span class="st-step__t">${title}</span><span class="st-step__s">${sub}</span></span>${btn || ''}</li>`;
    return `
      <div class="st-steps__head"><p class="eyebrow eyebrow--gold">Your first sale</p><h2 class="st-steps__h" id="st-steps-h">Three steps and you're selling</h2></div>
      <ol class="st-steps__list" role="list">
        ${step(1, false, 'Connect Whop', 'Whop takes the payments and pays you out.', '<button class="btn btn--ghost btn--sm" type="button" data-whop>Connect</button>')}
        ${step(2, has, has ? 'Your first product is in' : 'Add your first product', has ? 'Add more any time. Each one starts at US$9.' : 'A guide, a template or a short course. From US$9.', has ? '' : '<button class="btn btn--ghost btn--sm" type="button" data-add>Add</button>')}
        ${step(3, false, 'Share your payment link', 'Copy it, send it on WhatsApp or print it as a QR code.', '')}
      </ol>`;
  }

  function ideasFor(p) {
    const txt = `${p.industry || ''} ${p.does || ''} ${(p.ai?.matches || []).map(m => m.name).join(' ')}`.toLowerCase();
    if (/candle|soap|craft|home goods|decor/.test(txt)) return [
      { title: 'Candle Care Guide', kind: 'Guide', why: 'Buyers get more burn time and come back for more.' },
      { title: 'Scent Pairing Guide', kind: 'E-book', why: 'Helps people pick gifts, so they buy two.' },
      { title: 'Make Your First Candle', kind: 'Course', why: 'Turns what you know into a short class.' }];
    if (/food|patty|cater|bake|cook|restaurant|lunch/.test(txt)) return [
      { title: 'Signature Recipes E-book', kind: 'E-book', why: 'Your best-known dishes, for people who cook at home.' },
      { title: 'Lunch-Box Menu Template', kind: 'Template', why: 'Other cooks and offices can plan the week with it.' },
      { title: 'Weekly Meal-Prep Planner', kind: 'Template', why: 'A simple page people use every week.' }];
    if (/hair|beauty|salon|nail|lash|barber/.test(txt)) return [
      { title: 'Hair Aftercare Guide', kind: 'Guide', why: 'Clients keep their style longer and trust you more.' },
      { title: 'Salon Price List Template', kind: 'Template', why: 'Other stylists can fill it in and use it today.' },
      { title: 'At-Home Styling Class', kind: 'Course', why: 'Teach the basics; book the clients who want more.' }];
    if (/car|auto|detail|tyre|tire|mechanic/.test(txt)) return [
      { title: 'Car Care Checklist', kind: 'Template', why: 'A simple monthly checklist drivers keep.' },
      { title: 'Detailing at Home Guide', kind: 'Guide', why: 'Shows what you know and brings in bigger jobs.' },
      { title: 'Start a Car Wash Guide', kind: 'E-book', why: 'What you learn starting out, for the next person.' }];
    const field = (p.industry || 'business').replace(/\s+and\s+.*/i, '').trim();
    const cap = field.charAt(0).toUpperCase() + field.slice(1);
    return [
      { title: `${cap} Starter Guide`, kind: 'Guide', why: 'What you wish you knew on day one, for the next person.' },
      { title: 'Price List Template', kind: 'Template', why: 'Something others in your field can use today.' },
      { title: 'New Client Checklist', kind: 'Template', why: 'A simple page that saves people time.' }];
  }
  let ideas = isSample ? [] : ideasFor(biz), ideasFromAI = false;
  function ideasHTML() {
    return `
      <div class="st-ideas__head">
        <p class="eyebrow eyebrow--neural">${ideasFromAI ? 'From Conroy' : 'Ideas to start with'}</p>
        <h2 class="st-ideas__h" id="st-ideas-h">${t('What {name} could sell', { name: `<span translate="no">${esc(biz.name)}</span>` })}</h2>
      </div>
      <ul class="st-ideas__list" role="list">
        ${ideas.map((d, i) => `<li><button class="st-idea" type="button" data-idea="${i}">
          <span class="st-idea__icon" aria-hidden="true">${icon(d.kind === 'Course' ? 'play' : d.kind === 'Template' ? 'grid' : 'file')}</span>
          <span class="st-idea__text"><span class="st-idea__t"${ideasFromAI ? ' translate="no"' : ''}>${esc(d.title)}</span><span class="st-idea__s"${ideasFromAI ? ' translate="no"' : ''}>${esc(d.why)}</span></span>
          <span class="st-idea__go">${icon('plus', { stroke: 2.2 })}<span class="sr-only">Add this product</span></span></button></li>`).join('')}
      </ul>
      <div class="st-ideas__foot">
        <button class="btn btn--neural btn--sm" type="button" data-ideas-ai>${icon('sparkle')}<span class="neural-text">Ask Conroy for more ideas</span></button>
        <p class="st-ideas__status small muted" role="status" aria-live="polite" data-ideas-status></p>
      </div>`;
  }

  function productsHTML() {
    const cards = products.map(p => `
      <article class="st-prod" data-id="${esc(p.id)}" aria-labelledby="st-p-${esc(p.id)}">
        <div class="st-prod__cover">${coverHTML(p)}</div>
        <div class="st-prod__body">
          <div class="st-prod__tags">${statusPill(p)}${p.sample ? '<span class="pill pill--caps">Sample</span>' : ''}</div>
          <h3 class="st-prod__title" id="st-p-${esc(p.id)}" translate="no"><bdi>${esc(p.title)}</bdi></h3>
          <p class="st-prod__kind">${esc(p.kind)} · ${esc(p.format || 'File')}</p>
          <p class="st-prod__meta"><span class="st-prod__price tnum">${esc(data.usd(p.price))}</span><span class="st-prod__sold">${soldOf(p.id) === 1 ? '1 sold' : `${soldOf(p.id)} sold`}</span></p>
          <div class="st-prod__act">
            <button class="btn btn--ghost btn--sm" type="button" data-open="${esc(p.id)}">Open</button>
            ${p.file ? dlButton({ variant: 'icon', name: `your file for ${p.title}`, format: (p.file.ext || '').toUpperCase(), attrs: `data-dl-product="${esc(p.id)}"` }) : '<span class="st-prod__nofile">No file yet</span>'}
          </div>
        </div>
      </article>`).join('');
    const add = `<button class="st-prod st-prod--add${products.length ? '' : ' st-prod--wide'}" type="button" data-add>
        <span class="st-prod__plus" aria-hidden="true">${icon('plus', { stroke: 2 })}</span>
        <span class="st-prod__addtext"><span class="st-prod__addt">Add a product</span><span class="st-prod__adds">Guides, templates, courses. From US$9.</span></span></button>`;
    const restore = isSample && !products.length ? `<p class="st-restore"><button class="btn btn--quiet btn--sm" type="button" data-restore>Bring back the sample products</button></p>` : '';
    return cards + add + restore;
  }

  function splitChipsHTML() {
    if (!products.length) return '';
    return `<div class="chips chips--scroll st-split__chips" role="radiogroup" aria-label="Use a product's price">
      ${products.map(p => `<button class="chip" type="button" role="radio" aria-checked="${toCents(p.price) === toCents(splitPrice)}" tabindex="-1" data-split="${esc(p.id)}"><span translate="no">${esc(p.title)}</span><span class="count tnum">${esc(data.usd(p.price))}</span></button>`).join('')}
    </div>`;
  }
  function splitRowsHTML() {
    const x = splitSale(splitPrice), you = x.price ? x.you / x.price : 0;
    return `
      <div class="st-bar" role="img" aria-label="${esc(t('Of {price}, {you} is yours and {fee} is the Meet Conroy fee, before Whop\'s processing fee.', { price: money(x.price), you: money(x.you), fee: money(x.fee) }))}">
        <span class="st-bar__you" style="--w:${(you * 100).toFixed(2)}%"></span><span class="st-bar__fee" style="--w:${(100 - you * 100).toFixed(2)}%"></span>
      </div>
      <dl class="st-split__rows">
        <div class="st-split__row"><dt>Price</dt><dd class="tnum">${money(x.price)}</dd></div>
        <div class="st-split__row st-split__row--fee"><dt><span class="st-key st-key--fee" aria-hidden="true"></span>Meet Conroy fee (3%)</dt><dd class="tnum"><bdi>−${money(x.fee)}</bdi></dd></div>
        <div class="st-split__row st-split__row--whop"><dt><span class="st-key st-key--whop" aria-hidden="true"></span>Whop's processing fee</dt><dd><bdi class="tnum" data-whop-fee>${esc(WHOP.processingFee)}</bdi></dd></div>
        <div class="st-split__row st-split__row--you"><dt><span class="st-key st-key--you" aria-hidden="true"></span>You get</dt><dd><span class="st-split__you tnum">${money(x.you)}</span><span class="st-split__note">before Whop's processing fee</span></dd></div>
      </dl>`;
  }

  function linksHTML() {
    const list = live();
    if (!list.length) {
      return `<div class="st-none">
        <span class="icon-tile">${icon('link')}</span>
        <p>${connected ? 'Add a product with its file and its payment link shows up here, ready to copy, share or print as a QR code.'
          : 'Once you connect Whop, every product gets its own payment link here, ready to copy, share or print as a QR code.'}</p></div>`;
    }
    return `<ul class="st-links__list" role="list">${list.map(p => {
      const url = linkFor(p);
      return `<li class="st-link" data-id="${esc(p.id)}">
        <span class="st-link__cover">${coverHTML(p, { cls: 'st-cover--sm' })}</span>
        <span class="st-link__body"><span class="st-link__t" translate="no"><bdi>${esc(p.title)}</bdi></span><code class="st-link__url" translate="no">${esc(linkText(url))}</code></span>
        <span class="st-link__act">
          <button class="btn btn--solid btn--sm" type="button" data-copy="${esc(p.id)}">${icon('copy')}<span>Copy</span></button>
          <button class="btn btn--ghost btn--sm" type="button" data-share="${esc(p.id)}">${icon('share')}<span>Share</span></button>
          <button class="btn btn--ghost btn--sm" type="button" data-qr="${esc(p.id)}">${icon('qr')}<span>QR code</span></button>
        </span></li>`;
    }).join('')}</ul>
    <p class="st-links__note">${icon('info')}<span>Sample links for the demo. Real links come from Whop when you connect your store.</span></p>
    <p class="st-links__money">${icon('money')}<span>All your payment links, receipts, balance and card are in Money.</span><a class="btn btn--ghost btn--sm" href="#money">Open Money</a></p>`;
  }

  function coChipsHTML() {
    if (products.length < 2) return '';
    return `<div class="chips chips--scroll" role="radiogroup" aria-label="Show the checkout page for">
      ${products.map(p => `<button class="chip" type="button" role="radio" aria-checked="${p.id === coId}" tabindex="${p.id === coId ? 0 : -1}" data-co="${esc(p.id)}"><span translate="no">${esc(p.title)}</span></button>`).join('')}</div>`;
  }
  function checkoutHTML() {
    const p = find(coId) || { ...placeholder(), price: 15, desc: t('One line on what your buyer gets, then a few words on why it helps.'), format: 'PDF' };
    const acc = buttonSafe(p.accent || draftAccent);
    return `
      <div class="st-phone__screen" style="--acc:${acc};--on-acc:${textOn(acc)}">
        <div class="st-co__bar"><span>${icon('lock')}Secure checkout</span><span class="st-co__by" translate="no">Whop</span></div>
        <div class="st-co__shop"><span class="st-co__mono" aria-hidden="true" translate="no">${esc(ctx.business.monogram(biz.name))}</span><span class="st-co__name" translate="no">${esc(biz.name)}</span></div>
        <div class="st-co__cover">${coverHTML(p)}</div>
        <p class="st-co__title"${p.placeholder ? '' : ' translate="no"'}><bdi>${esc(p.title)}</bdi></p>
        <p class="st-co__promise"${p.placeholder ? '' : ' translate="no"'}>${esc(firstSentence(p.desc) || t('What your buyer gets, in one line.'))}</p>
        <p class="st-co__price tnum">${esc(data.usd(p.price))}</p>
        <ul class="st-co__get" role="list">
          <li>${icon('file')}<span>${esc(p.format || 'File')} download</span></li>
          <li>${icon('shield')}<span>Unlocks after Whop confirms your payment</span></li>
        </ul>
        <span class="st-co__field">Your email</span>
        <span class="st-co__field st-co__field--pay">${icon('card')}Payment details, by Whop</span>
        <span class="st-co__buy"><span>Buy now · <span class="tnum">${esc(data.usd(p.price))}</span></span></span>
      </div>`;
  }

  function salesHTML() {
    if (!sales.length) {
      return `<div class="st-none st-none--sales">
        <span class="icon-tile">${icon('bag')}</span>
        <p><strong>No sales yet.</strong> When someone buys, the sale shows up here. It says <span class="st-q">Paid · confirmed by Whop</span> once Whop confirms the payment.</p></div>`;
    }
    const initials = n => n.split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const cut = sales.length > SALES_SHOWN + 1 ? SALES_SHOWN : sales.length;
    return `<ul class="st-sales__list" role="list">${sales.map((s, i) => `
      <li class="st-sale"${i >= cut ? ' hidden' : ''}>
        <span class="st-sale__av" aria-hidden="true" translate="no">${esc(initials(s.buyer))}</span>
        <span class="st-sale__body"><span class="st-sale__who" translate="no"><bdi>${esc(s.buyer)}</bdi></span>
          <span class="st-sale__what"><bdi translate="no">${esc(s.title)}</bdi> · <time datetime="${esc(s.date)}">${esc(data.relDay(s.date))}</time></span></span>
        <span class="st-sale__amt tnum">${esc(data.usd(s.price))}</span>
        <span class="st-sale__st">${s.status === 'paid'
          ? `<span class="pill pill--success">${icon('check-circle')}Paid · confirmed by Whop</span>`
          : '<span class="pill pill--warn"><span class="pill__dot"></span>Waiting for Whop to confirm</span>'}</span>
      </li>`).join('')}</ul>${cut < sales.length ? `<button class="btn btn--quiet btn--sm st-sales__more" type="button" data-more-sales aria-expanded="false">${icon('chevron-down')}<span>${esc(t('Show all {n} sales', { n: sales.length }))}</span></button>` : ''}`;
  }

  /* ---------------------------------------------------------------- the page */
  root.innerHTML = `
  <div class="st${isSample ? '' : ' st--starter'}">
    <div class="st__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>

    <header class="st-hero">
      <div class="st-hero__text">
        <div class="st-hero__eyes">
          <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>Storefront</span></p>
          ${isSample ? '<span class="pill pill--caps">Sample</span>' : ''}
        </div>
        <h1 class="display st-hero__title"><span class="mask"><span>Sell what</span></span><span class="mask"><span class="gold">you make.</span></span></h1>
        <p class="lede st-hero__lede">${isSample ? 'Your products, payment links and checkout page, all in one place. Payments and payouts run on Whop.'
          : 'Turn what you know into guides, templates and short courses people can buy any time. Payments and payouts run on Whop.'}</p>
        <div class="st-hero__act">
          <button class="btn btn--gold btn--lg" type="button" data-add>${icon('plus', { stroke: 2.2 })}<span>Add a product</span></button>
        </div>
      </div>
      <div class="st-window" aria-hidden="true" data-window>${windowHTML()}</div>
    </header>

    <div class="st-dash${isSample ? '' : ' st-dash--starter'}">
      <section class="card st-whop${connected ? ' is-on' : ''}" aria-label="Whop connection" data-whopcard>${whopHTML()}</section>
      ${isSample ? `<section class="st-stats" aria-label="Sales so far (sample)" data-stats>${statsHTML()}</section>` : `
      <section class="card st-steps" aria-labelledby="st-steps-h" data-steps>${stepsHTML()}</section>
      <section class="card card--neural st-ideas" aria-labelledby="st-ideas-h" data-ideas>${ideasHTML()}</section>`}
    </div>

    <section class="st-sec st-products" aria-labelledby="st-prod-h">
      <div class="section-head"><div class="section-head__text"><p class="eyebrow">Your products</p><h2 id="st-prod-h">What you sell</h2></div>
        <span class="st-count small muted" data-pcount${products.length ? '' : ' hidden'}>${products.length === 1 ? '1 product' : `${products.length} products`}</span></div>
      <div class="st-products__grid" data-products>${productsHTML()}</div>
    </section>

    <div class="st-pair">
      <section class="card card--gold circuit st-split" aria-labelledby="st-split-h">
        <p class="eyebrow eyebrow--gold">Each sale, explained</p>
        <h2 class="st-split__h" id="st-split-h">Where every dollar goes</h2>
        <div class="st-split__price">
          <label class="label" for="st-split-in">Try a price</label>
          <div class="st-stepper">
            <button class="btn btn--icon btn--solid" type="button" data-step="-1" aria-label="US$1 less">${icon('minus')}</button>
            <span class="st-money"><span class="st-money__cur" aria-hidden="true"><bdi>US$</bdi></span><input class="input input--num st-money__in" id="st-split-in" inputmode="decimal" autocomplete="off" value="${esc(String(splitPrice))}" aria-describedby="st-split-msg"></span>
            <button class="btn btn--icon btn--solid" type="button" data-step="1" aria-label="US$1 more">${icon('plus')}</button>
          </div>
          <p class="st-msg" id="st-split-msg" role="status" aria-live="polite" data-split-msg></p>
        </div>
        <div data-split-chips>${splitChipsHTML()}</div>
        <div class="st-split__out" data-split-rows>${splitRowsHTML()}</div>
        <p class="st-split__foot">The Meet Conroy fee is always 3% of the price, rounded to the nearest cent. Whop's own processing fee comes off as well: <bdi class="tnum">${esc(WHOP_FEE_TEXT)}</bdi>. <span>Whop sets this fee and can change it.</span></p>
      </section>

      <section class="st-sec st-links" aria-labelledby="st-links-h">
        <div class="section-head"><div class="section-head__text"><p class="eyebrow">Payment links</p><h2 id="st-links-h">Send it, get paid</h2></div></div>
        <div data-links>${linksHTML()}</div>
      </section>
    </div>

    <section class="st-sec st-checkout" aria-labelledby="st-co-h">
      <div class="st-checkout__side">
        <div class="section-head__text"><p class="eyebrow">Checkout page</p><h2 id="st-co-h">What your buyers see</h2></div>
        <p class="muted st-checkout__lede">One clean page with one clear button. Your accent colour runs through it; the payment itself happens on Whop.</p>
        <ul class="st-checkout__list" role="list">
          <li>${icon('image')}<span>Your cover, your title and one line on what the buyer gets.</span></li>
          <li>${icon('receipt')}<span>One price and one button. No countdowns and no pressure.</span></li>
          <li>${icon('lock')}<span>The file unlocks only after Whop confirms the payment.</span></li>
        </ul>
        <div data-co-chips>${coChipsHTML()}</div>
        <div class="st-checkout__wheel" data-co-wheel></div>
      </div>
      <figure class="st-phone">
        <div class="st-phone__frame" data-co-frame>${checkoutHTML()}</div>
        <figcaption class="st-phone__cap">Preview${isSample ? ' · sample' : ''}. Nothing here takes a payment.</figcaption>
      </figure>
    </section>

    <div class="st-pair st-pair--sales">
      <section class="st-sec st-sales" aria-labelledby="st-sales-h">
        <div class="section-head"><div class="section-head__text"><p class="eyebrow">Sales</p><h2 id="st-sales-h">Who bought what</h2></div>
          ${sales.length ? `<span class="st-sales__sum"><span class="pill pill--success"><span class="tnum">${paid.length}</span> paid</span>${waiting.length ? `<span class="pill pill--warn"><span class="tnum">${waiting.length}</span> waiting</span>` : ''}</span>` : ''}</div>
        ${salesHTML()}
        <div class="st-sales__foot">
          <p class="st-sales__rule">${icon('lock')}<span>A buyer's file unlocks only after Whop confirms the payment to our server. A "payment worked" screen alone never unlocks it.</span></p>
          ${sales.length ? dlButton({ label: 'Download sales (CSV)', variant: 'ghost', attrs: 'data-dl-sales' }) : ''}
        </div>
      </section>

      <section class="card st-payouts" aria-labelledby="st-pay-h">
        <span class="icon-tile icon-tile--lg st-payouts__icon">${icon('money')}</span>
        <p class="eyebrow eyebrow--gold">Payouts</p>
        <h2 class="st-payouts__h" id="st-pay-h">Paid out by Whop</h2>
        <p class="muted">Whop pays out what your sales earn, to the payout method on your Whop account.</p>
        <dl class="kv st-payouts__kv">
          <dt>Schedule</dt><dd class="st-owner">[Owner to fill in: schedule]</dd>
          ${isSample ? `<dt>Earned so far (sample)</dt><dd class="tnum">${money(totals.you)}</dd>` : '<dt>Earned so far</dt><dd class="tnum">US$0.00</dd>'}
          <dt>Whop's processing fee</dt><dd><bdi class="tnum">${esc(WHOP.processingFee)}</bdi></dd>
        </dl>
        <p class="small muted">${isSample ? '<span>Earned so far is after the 3% Meet Conroy fee and before Whop\'s processing fee.</span>' : '<span>Your first payout shows up here after your first paid sale.</span>'} <span>Whop sets this fee and can change it.</span></p>
        <a class="btn btn--ghost btn--sm st-payouts__money" href="#money?tab=locked">${icon('lock')}<span>Open Money</span></a>
      </section>
    </div>

    ${isSample ? '' : `<p class="st-sample"><button class="btn btn--quiet btn--sm" type="button" data-sample-salon>${icon('eye')}<span>See a busy week in the sample salon</span></button></p>`}
  </div>`;

  const $ = s => root.querySelector(s);
  ui.fitDisplay($('.st-hero__title'));
  const live$ = { products: $('[data-products]'), window: $('[data-window]'), links: $('[data-links]'), co: $('[data-co-frame]'), coChips: $('[data-co-chips]'),
    splitChips: $('[data-split-chips]'), splitRows: $('[data-split-rows]'), splitIn: $('#st-split-in'), splitMsg: $('[data-split-msg]'), steps: $('[data-steps]'),
    pcount: $('[data-pcount]'), ideas: $('[data-ideas]') };

  /* ---------------------------------------------------------------- refresh after a change */
  function refresh({ fresh } = {}) {
    live$.window.innerHTML = windowHTML();
    live$.products.innerHTML = productsHTML();
    live$.pcount.textContent = products.length === 1 ? t('1 product') : t('{n} products', { n: products.length });
    live$.pcount.hidden = !products.length;
    live$.links.innerHTML = linksHTML();
    if (!find(coId)) coId = (products[0] || {}).id || null;
    live$.coChips.innerHTML = coChipsHTML();
    paintCheckout();
    live$.splitChips.innerHTML = splitChipsHTML();
    if (live$.steps) live$.steps.innerHTML = stepsHTML();
    if (fresh) {
      const card = live$.products.querySelector(`.st-prod[data-id="${CSS.escape(fresh)}"]`);
      if (card) { card.classList.add('is-new'); card.scrollIntoView({ block: 'nearest', behavior: ctx.reduceMotion ? 'auto' : 'smooth' }); }
    }
  }
  function paintCheckout() {
    live$.co.innerHTML = checkoutHTML();
    const p = find(coId);
    coWheel?.setValue(buttonSafe(p?.accent || draftAccent), { silent: true });
  }

  /* ---------------------------------------------------------------- the checkout accent: the colour circle */
  const coWheel = colorWheel({
    label: 'Accent colour', mode: 'any', value: buttonSafe((find(coId) || {}).accent || draftAccent), constrain: buttonSafe,
    onInput: hex => {                                    // live on the preview while the finger moves
      const scr = live$.co.querySelector('.st-phone__screen');
      if (scr) { scr.style.setProperty('--acc', hex); scr.style.setProperty('--on-acc', textOn(hex)); }
      const cov = live$.co.querySelector('.st-cover:not(.st-cover--img)');
      if (cov) { const k = tones(hex); Object.entries({ '--deep': k.deep, '--mid': k.mid, '--glow': k.glow, '--light': k.light, '--cink': k.ink }).forEach(([a, b]) => cov.style.setProperty(a, b)); }
    },
    onChange: hex => {
      const p = find(coId);
      if (p) { p.accent = hex; persist(); live$.window.innerHTML = windowHTML(); live$.products.innerHTML = productsHTML(); live$.links.innerHTML = linksHTML(); $('.st-window').classList.add('is-fanned'); }
      else { draftAccent = hex; ui.store.set(AKEY, hex); live$.window.innerHTML = windowHTML(); $('.st-window').classList.add('is-fanned'); }
      paintCheckout();
    },
  });
  $('[data-co-wheel]').append(coWheel);
  ctx.onCleanup(() => coWheel.destroy());

  /* ---------------------------------------------------------------- Each sale, explained */
  function setSplit(v, { fromInput = false } = {}) {
    const r = parsePrice(v);
    live$.splitIn.setAttribute('aria-invalid', r.error ? 'true' : 'false');
    live$.splitMsg.textContent = r.error ? t(PRICE_MSG[r.error]) : '';
    live$.splitMsg.classList.toggle('is-on', !!r.error); live$.splitMsg.classList.remove('is-calm');
    if (r.error) return;
    splitPrice = r.value;
    if (!fromInput) live$.splitIn.value = String(r.value);
    live$.splitRows.innerHTML = splitRowsHTML();
    live$.splitChips.querySelectorAll('[data-split]').forEach(c => c.setAttribute('aria-checked', String(toCents(find(c.dataset.split)?.price) === toCents(splitPrice))));
  }
  live$.splitIn.addEventListener('input', () => setSplit(live$.splitIn.value, { fromInput: true }), { signal: ctx.signal });
  live$.splitIn.addEventListener('blur', () => { const r = parsePrice(live$.splitIn.value); if (!r.error) live$.splitIn.value = String(r.value); }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- copy · share · QR */
  async function copyText(text, okMsg = 'Link copied') {
    try { await navigator.clipboard.writeText(text); ui.toast(t(okMsg), { tone: 'success', icon: 'check' }); return true; } catch (e) {}
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;inset-inline-start:-9999px';
      document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
      if (ok) { ui.toast(t(okMsg), { tone: 'success', icon: 'check' }); return true; }
    } catch (e) {}
    showPreview({ title: t('Copy it from here'), result: { where: t('Select the text and copy it.'), text } });
    return false;
  }
  const shareMessage = p => `${p.title} · ${data.usd(p.price)}\n${firstSentence(p.desc)}\n${linkFor(p)}`.replace(/\n\n+/g, '\n');

  function openShare(p) {
    const url = linkFor(p); if (!url) return;
    const msg = shareMessage(p);
    const body = document.createElement('div');
    body.className = 'st-share';
    body.innerHTML = `
      <p class="label">Your message</p>
      <p class="st-share__msg" translate="no">${esc(msg).replace(/\n/g, '<br>')}</p>
      <div class="st-share__btns">
        <a class="btn btn--solid btn--block" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${icon('message-share')}<span>Send on WhatsApp</span></a>
        <button class="btn btn--ghost btn--block" type="button" data-copy-msg>${icon('copy')}<span>Copy message</span></button>
        ${navigator.share ? `<button class="btn btn--ghost btn--block" type="button" data-native>${icon('share')}<span>More ways to share</span></button>` : ''}
      </div>`;
    const s = ui.openSheet({ title: p.title, eyebrow: 'Share your payment link', body, size: 'sm', className: 'st-sheet' });
    isolateTitle(s, p.title);
    body.querySelector('[data-copy-msg]').addEventListener('click', () => copyText(msg, 'Message copied'));
    body.querySelector('[data-native]')?.addEventListener('click', async () => { try { await navigator.share({ title: p.title, text: msg }); } catch (e) {} });
  }

  /** A QR panel for a payment link: drawn with qr-art.js (lazy; falls back to downloads.qrSVG), scan check, ink colour, downloads. */
  function qrPanel(p) {
    const url = linkFor(p), label = t('Scan to pay');
    const el = document.createElement('div');
    el.className = 'st-qr';
    el.innerHTML = `
      <div class="st-qr__art" data-art aria-busy="true"></div>
      <p class="st-qr__check" role="status" aria-live="polite" data-check><span class="pill">${icon('refresh')}Checking it scans…</span></p>
      <div class="st-qr__wheel" data-wheel></div>
      <div class="st-qr__dl">
        ${dlButton({ label: 'Download PNG', variant: 'solid', attrs: 'data-qdl="png"' })}
        ${dlButton({ label: 'Download SVG', variant: 'ghost', attrs: 'data-qdl="svg"' })}
        ${dlButton({ label: 'Download PDF sign', variant: 'ghost', attrs: 'data-qdl="pdf"' })}
      </div>
      <p class="hint st-qr__hint">Uses your saved design from QR Codes. The link inside: <code translate="no">${esc(linkText(url))}</code></p>`;
    const artEl = el.querySelector('[data-art]'), checkEl = el.querySelector('[data-check]');
    // A25: the grey square goes; a medium brain waits inside the empty square (the pill says the words)
    artEl.append(createThinking({ size: 'medium', label: TB.qr(), labelHidden: true, announce: 'off', slowAfter: 'off' }));
    let art = null, style = null, gen = 0, gone = false, wheel = null, raf = 0;
    const styleNow = () => { const s = JSON.parse(JSON.stringify(style)); if (s.frame.kind === 'none') s.frame.kind = 'label'; return s; };
    const ready = (async () => {
      try { art = await import('../qr-art.js'); style = art.normalizeStyle(art.loadSavedStyle(biz.id)); } catch (e) { art = null; }
    })();
    async function draw({ check = true } = {}) {
      await ready; const my = ++gen;
      let svg = '';
      try { svg = art ? await art.renderQR({ text: url, style: styleNow(), size: 1024, format: 'svg', label }) : await qrSVG(url, { size: 512 }); }
      catch (e) { try { svg = await qrSVG(url, { size: 512 }); } catch (_) { svg = ''; } }
      if (gone || my !== gen) return;
      await artEl.querySelector('conroy-thinking')?.done();
      if (gone || my !== gen) return;
      artEl.innerHTML = svg || `<p class="small muted">${esc(t("Couldn't draw the code. Try again."))}</p>`;
      artEl.removeAttribute('aria-busy');
      const svgEl = artEl.querySelector('svg');
      if (svgEl) { svgEl.setAttribute('role', 'img'); svgEl.setAttribute('aria-label', t('QR code for the payment link')); svgEl.removeAttribute('width'); svgEl.removeAttribute('height'); }
      if (!check) return;
      if (!art) { checkEl.innerHTML = ''; return; }
      checkEl.innerHTML = `<span class="pill">${icon('refresh')}${esc(t('Checking it scans…'))}</span>`;
      try {
        const c = await art.renderQR({ text: url, style: styleNow(), size: 640, format: 'canvas', label });
        const r = await art.scanCheck(c, { expect: url, background: style.transparent ? '#FFFFFF' : style.bg });
        if (gone || my !== gen) return;
        checkEl.innerHTML = r.ok ? `<span class="pill pill--success">${icon('check-circle')}${esc(t('Scans well'))}</span>`
          : `<span class="pill pill--warn">${icon('alert')}${esc(t('Hard to scan: try more contrast or a smaller logo'))}</span>`;
      } catch (e) { if (!gone) checkEl.innerHTML = ''; }
    }
    ready.then(() => {
      if (!art) el.querySelector('[data-qdl="pdf"]')?.setAttribute('hidden', '');
      if (gone || !art) return;
      const dark = style.look !== 'light';
      wheel = colorWheel({
        label: 'Code colour', mode: dark ? 'ink' : 'paper', value: style.dotColor,
        constrain: hex => ensureContrast(hex, style.transparent ? (dark ? '#FFFFFF' : '#0C0D13') : style.bg, 4.5),
        onInput: hex => { style.dotColor = style.eyeColor = hex; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw({ check: false })); },
        onChange: hex => { style.dotColor = style.eyeColor = hex; draw(); },
      });
      el.querySelector('[data-wheel]').append(wheel);
    });
    draw();
    const base = slug(`${p.title} payment qr`);
    el.querySelectorAll('[data-qdl]').forEach(b => b.addEventListener('click', () => runDownload(b, async () => {
      await ready;
      const kind = b.dataset.qdl;
      if (kind === 'svg') {
        const svg = art ? await art.renderQR({ text: url, style: styleNow(), size: 1024, format: 'svg', label }) : await qrSVG(url, { size: 1024 });
        return { filename: `${base}.svg`, mime: 'image/svg+xml', data: new Blob([svg], { type: 'image/svg+xml' }) };
      }
      if (kind === 'pdf' && art) {
        // the seller's own poster for a product they sell: no app credit on it (credit: false), like everything else from
        // the shop (the owner, 27 December 2026: no app line on the seller's shop; plan v2 item 140)
        const blob = await art.renderQR({ text: url, style: styleNow(), format: 'pdf', label, pdf: { name: biz.name, headline: label, opens: [`${p.title} · ${data.usd(p.price)}`, linkText(url)], sample: isSample, business: biz, credit: false } });
        return { filename: `${base}-sign.pdf`, mime: 'application/pdf', data: blob };
      }
      const png = art ? await art.renderQR({ text: url, style: styleNow(), size: 2048, format: 'png', label }) : await qrPNG(url, { size: 1024 });
      return { filename: `${base}.png`, mime: 'image/png', data: png };
    }, { name: t('QR code for {title}', { title: p.title }) })));
    el.destroy = () => { gone = true; cancelAnimationFrame(raf); wheel?.destroy(); };
    return el;
  }
  function openQR(p) {
    if (!linkFor(p)) return;
    const panel = qrPanel(p);
    const s = ui.openSheet({ title: p.title, eyebrow: 'Payment link · QR code', body: panel, size: 'md', className: 'st-sheet' });
    s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    s.closed.then(() => panel.destroy());
  }

  /* ---------------------------------------------------------------- the seller's own file (always downloadable) */
  const genCache = new Map();
  async function productFile(p) {
    const f = p.file;
    if (!f) throw new Error('This product has no file yet.');
    if (f.source === 'gen') {
      const key = `${p.id}|${p.title}|${p.accent}|${p.kind}`;
      if (!genCache.has(key)) {
        genCache.set(key, bookPDF(BOOKS[f.gen] || BOOKS.playbook, {
          title: p.title, by: biz.name, kind: kickFor(p.kind), accent: p.accent,
          coverJPG: p.cover?.type === 'image' ? p.cover.jpg : '',
          footer: `${p.title} · ${isSample ? 'Sample · ' : ''}sold by ${biz.name}`,
          note: `${isSample ? 'Sample product for the Meet Conroy demo. The book and its sales are made up. ' : ''}Your own copy as the seller of ${p.title} (${data.usd(p.price)}).`,
        }).catch(e => { genCache.delete(key); throw e; }));
      }
      return { filename: f.name || `${slug(p.title)}.pdf`, mime: 'application/pdf', data: await genCache.get(key) };
    }
    if (f.source === 'made') {
      const b = await getMadeBlob(f.id);
      if (!b) throw Object.assign(new Error('gone'), { code: 'gone' });
      return { filename: f.name, mime: f.mime || b.type, data: b };
    }
    return { filename: f.name, mime: f.mime, data: await fetchBlob(f.url) };
  }
  async function downloadProduct(btn, p) {
    if (p.file?.source === 'made' && !(await getMadeBlob(p.file.id))) {
      ui.toast(t("That file isn't on this device any more. Open the product and add the file again."), { tone: 'warn', icon: 'alert' });
      return;
    }
    runDownload(btn, () => productFile(p), { name: p.title });
  }

  /* ---------------------------------------------------------------- Whop connection sheet */
  function openWhop() {
    if (!connected) {                       // Money's set-up: the fraud notice first, then "Get paid with Whop" (plan v2 §8.16)
      if (whopStage(biz.id) === 'agreed') { ctx.toast(t("Sample: in the real app, Whop's secure screens open next to check your ID."), { icon: 'info' }); return; }
      openGetPaid({ bizId: biz.id }).then(ok => { const c = root.querySelector('[data-whopcard]'); if (ok && c && c.isConnected) c.innerHTML = whopHTML(); });
      return;
    }
    const body = document.createElement('div');
    body.className = 'st-whopsheet';
    body.innerHTML = connected ? `
      <dl class="kv">
        <dt>Status</dt><dd><span class="pill pill--success"><span class="pill__dot"></span>Connected</span></dd>
        <dt>Store</dt><dd>Sample store</dd>
        <dt>Meet Conroy fee</dt><dd>3% of each sale</dd>
        <dt>Whop's processing fee</dt><dd><bdi class="tnum">${esc(WHOP.processingFee)}</bdi></dd>
        <dt>Payouts</dt><dd class="st-owner">[Owner to fill in: schedule]</dd>
      </dl>
      <p class="small muted">Whop sets this fee and can change it.</p>
      <p class="muted">This is the sample store for the demo, so no real money moves. In the real app you set up Whop once, and your products, payment links, sales and payouts show up here and in Money.</p>` : `
      <ol class="st-whopsheet__steps" role="list">
        <li><span class="st-step__n" aria-hidden="true">1</span><span>Sign in to Whop, or make a Whop account.</span></li>
        <li><span class="st-step__n" aria-hidden="true">2</span><span>Allow Meet Conroy to set up your products and payment links.</span></li>
        <li><span class="st-step__n" aria-hidden="true">3</span><span>Come back here. Your store is ready to sell.</span></li>
      </ol>
      <p class="muted">Whop takes the payments and pays you out. Meet Conroy's fee is 3% of each sale. Whop's own processing fee: <bdi class="tnum">${esc(WHOP_FEE_TEXT)}</bdi>. <span>Whop sets this fee and can change it.</span></p>
      <div class="st-whopsheet__note"><span class="icon-tile">${icon('info')}</span><p>Connecting isn't switched on in this preview yet: <span class="st-owner">[Owner to fill in: Whop sign-in (OAuth) for the real app]</span>. You can still add products and see your checkout page.</p></div>`;
    ui.openSheet({ title: connected ? 'Connected to Whop' : 'Connect Whop', eyebrow: 'Storefront', body, size: 'sm', className: 'st-sheet',
      foot: '<button class="btn btn--solid btn--block" type="button" data-sheet-close>Got it</button>' });
  }

  /* ---------------------------------------------------------------- product sheet (Open) */
  function openProduct(p) {
    const url = linkFor(p), x = splitSale(p.price);
    const body = document.createElement('div');
    body.className = 'st-ps';
    body.innerHTML = `
      <div class="st-ps__top">
        <span class="st-ps__cover">${coverHTML(p)}</span>
        <div class="st-ps__facts">
          <div class="st-prod__tags">${statusPill(p)}${p.sample ? '<span class="pill pill--caps">Sample</span>' : ''}</div>
          <p class="st-ps__price tnum">${esc(data.usd(p.price))}</p>
          <p class="small muted">${esc(p.kind)} · ${esc(p.format || 'File')} · ${soldOf(p.id) === 1 ? '1 sold' : `${soldOf(p.id)} sold`}</p>
          ${p.file ? `<p class="st-ps__file">${icon('file')}<span translate="no">${esc(p.file.name)}</span></p>` : `<p class="st-ps__file st-ps__file--none">${icon('alert')}<span>No file yet. Add one to start selling.</span></p>`}
        </div>
      </div>
      ${p.desc ? `<p class="st-ps__desc" translate="no">${esc(p.desc)}</p>` : ''}
      <dl class="kv st-ps__kv">
        <dt>Price</dt><dd class="tnum">${money(x.price)}</dd>
        <dt>Meet Conroy fee (3%)</dt><dd class="tnum"><bdi>−${money(x.fee)}</bdi></dd>
        <dt>Whop's processing fee</dt><dd><bdi class="tnum">${esc(WHOP.processingFee)}</bdi></dd>
        <dt class="total">You get</dt><dd class="total tnum">${money(x.you)}</dd>
      </dl>
      <p class="small muted st-ps__before"><span>You get is before Whop's processing fee.</span> <span>Whop sets this fee and can change it.</span></p>
      ${url ? `
      <div class="st-ps__link">
        <p class="label">Payment link</p>
        <code class="st-link__url" translate="no">${esc(linkText(url))}</code>
        <div class="st-ps__linkbtns">
          <button class="btn btn--solid btn--sm" type="button" data-ps-copy>${icon('copy')}<span>Copy</span></button>
          <a class="btn btn--ghost btn--sm" href="https://wa.me/?text=${encodeURIComponent(shareMessage(p))}" target="_blank" rel="noopener">${icon('message-share')}<span>Send on WhatsApp</span></a>
          <button class="btn btn--ghost btn--sm" type="button" data-ps-qr aria-expanded="false">${icon('qr')}<span>QR code</span></button>
        </div>
        <div class="st-ps__qr" data-ps-qrhost hidden></div>
      </div>` : `<p class="st-ps__nolink">${icon('link')}<span>${!p.file ? 'Add the file and this product gets its own payment link.' : connected ? 'Switch selling on to get its payment link.' : 'Connect Whop and this product gets its own payment link.'}</span></p>`}
      ${connected && p.file ? `<div class="toggle-row st-ps__toggle"><span id="st-ps-sell">Selling now</span><button class="switch" type="button" role="switch" aria-checked="${p.status === 'live'}" aria-labelledby="st-ps-sell" data-ps-sell><span class="switch__track"></span></button></div>` : ''}
      <div class="st-ps__more">
        <button class="btn btn--ghost btn--sm" type="button" data-ps-preview>${icon('eye')}<span>See its checkout page</span></button>
        <button class="btn btn--ghost btn--sm" type="button" data-ps-edit>${icon('edit')}<span>Edit details</span></button>
        <button class="btn btn--quiet btn--sm st-ps__remove" type="button" data-ps-remove>${icon('trash')}<span>Remove from my store</span></button>
      </div>`;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = p.file ? `${dlButton({ label: 'Download your file', format: (p.file.ext || '').toUpperCase(), variant: 'gold', size: 'lg', block: true, attrs: 'data-ps-dl' })}
      <p class="small muted st-ps__yours">${icon('shield')}<span>Your own copy. Sellers can always download their files.</span></p>`
      : '<button class="btn btn--gold btn--lg btn--block" type="button" data-ps-addfile>Add the file</button>';
    const s = ui.openSheet({ title: p.title, eyebrow: 'Your product', body, foot, size: 'md', className: 'st-sheet' });
    s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    let panel = null;
    s.closed.then(() => panel?.destroy());
    const after = fn => { s.close(); s.closed.then(fn); };

    s.foot.querySelector('[data-ps-dl]')?.addEventListener('click', e => downloadProduct(e.currentTarget, p));
    s.foot.querySelector('[data-ps-addfile]')?.addEventListener('click', () => after(() => openEditor(p, { focus: 'file' })));
    body.querySelector('[data-ps-copy]')?.addEventListener('click', () => copyText(url));
    body.querySelector('[data-ps-qr]')?.addEventListener('click', e => {
      const b = e.currentTarget, host = body.querySelector('[data-ps-qrhost]'), open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open)); host.hidden = !open;
      if (open && !panel) { panel = qrPanel(p); host.append(panel); }
      if (open) host.scrollIntoView({ block: 'nearest', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
    });
    body.querySelector('[data-ps-sell]')?.addEventListener('click', e => {
      const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
      e.currentTarget.setAttribute('aria-checked', String(on));
      p.status = on ? 'live' : 'paused'; persist(); refresh();
      body.querySelector('.st-ps__facts .st-prod__tags').innerHTML = statusPill(p) + (p.sample ? '<span class="pill pill--caps">Sample</span>' : '');
      ui.announce(on ? t('Selling now. Its payment link takes payments.') : t('Paused. Its payment link stops taking payments until you switch it back on.'));
    });
    body.querySelector('[data-ps-preview]').addEventListener('click', () => {
      s.close(); coId = p.id; live$.coChips.innerHTML = coChipsHTML(); paintCheckout();
      $('.st-checkout').scrollIntoView({ behavior: ctx.reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
    body.querySelector('[data-ps-edit]').addEventListener('click', () => after(() => openEditor(p)));
    body.querySelector('[data-ps-remove]').addEventListener('click', () => {
      const i = products.indexOf(p); if (i < 0) return;
      products.splice(i, 1); persist(); refresh(); s.close();
      ui.toast(t('Removed {title}', { title: p.title }), { action: { label: t('Undo'), onClick: () => { products.splice(Math.min(i, products.length), 0, p); persist(); refresh(); } } });
    });
  }

  /* ---------------------------------------------------------------- Add a product / Edit (one sheet) */
  function openEditor(existing, { title: preTitle = '', kind: preKind = '', focus = '' } = {}) {
    const editing = !!existing;
    const st = {
      title: existing?.title || preTitle, kind: existing?.kind || preKind || '', desc: existing?.desc || '', result: '', buyer: '',
      price: existing ? String(existing.price) : '', accent: buttonSafe(existing?.accent || draftAccent),
      layout: existing?.cover?.type === 'studio' ? existing.cover.layout : existing?.cover?.type === 'image' ? 'image' : LAYOUTS[(products.length + 1) % LAYOUTS.length],
      file: existing?.file || null, pending: null,
    };
    // the title hint comes from THIS business (never the sample salon's product for anyone else; CHANGES §7 / §8)
    const titleHint = isSample ? 'For example: Silk Press Aftercare Guide'
      : t('For example: {title}', { title: (ideas[0] || ideasFor(biz)[0])?.title || t('Your price list as a PDF guide') });
    const body = document.createElement('form');
    body.className = 'st-form'; body.noValidate = true;
    body.innerHTML = `
      <div class="st-form__cover">
        <div class="st-form__art" data-art></div>
        <div class="st-form__side">
          <p class="label">Cover</p>
          <p class="hint">Made in the Studio style from your title and colour.</p>
          <button class="btn btn--ghost btn--sm" type="button" data-look>${icon('wand')}<span>New look</span></button>
          <div data-accent></div>
          <button class="st-studio" type="button" data-studio aria-expanded="false" aria-controls="stf-studio">${icon('sparkle')}<span>Studio style on · <span class="st-studio__q">What's this?</span></span></button>
          <p class="st-studio__more" id="stf-studio" hidden>Conroy designs your cover the way a premium studio would: your title in a refined display face, a deep tone of your accent colour, generous space and a touch of gold. Everything Conroy makes follows the same art direction.</p>
        </div>
      </div>
      <div class="field">
        <label class="label" for="stf-title">Title</label>
        <input class="input" id="stf-title" maxlength="80" autocomplete="off" placeholder="${esc(titleHint)}" aria-describedby="stf-title-e">
        <p class="st-msg" id="stf-title-e" role="status" aria-live="polite"></p>
      </div>
      <div class="field">
        <span class="label" id="stf-kind-l">${esc(AQ.BANK['st.kind'].q({}))}</span>
        <div class="chips" role="radiogroup" aria-labelledby="stf-kind-l">${KINDS.map((k, i) => `<button class="chip" type="button" role="radio" data-kind="${k.id}" aria-checked="${k.id === st.kind}" tabindex="${k.id === st.kind || (!st.kind && i === 0) ? 0 : -1}">${kindLabel(k.id)}</button>`).join('')}</div>
      </div>
      <div class="field">
        <div class="st-form__row"><label class="label" for="stf-desc">Description</label>
          <button class="btn btn--neural btn--sm" type="button" data-write>${icon('sparkle')}<span class="neural-text">Write it for me</span></button></div>
        <textarea class="textarea" id="stf-desc" rows="4" aria-describedby="stf-desc-h"></textarea>
        <p class="hint" id="stf-desc-h" role="status" aria-live="polite" data-desc-hint>One line on what the buyer gets, then a few words on why it helps.</p>
        <div class="st-form__ask" data-desc-ask></div>
      </div>
      <div class="field">
        <label class="label" for="stf-price">Price</label>
        <span class="st-money st-money--wide"><span class="st-money__cur" aria-hidden="true"><bdi>US$</bdi></span><input class="input input--num st-money__in" id="stf-price" inputmode="decimal" autocomplete="off" placeholder="9" aria-describedby="stf-price-h stf-price-e"></span>
        <p class="hint" id="stf-price-h" data-price-hint>The lowest price is US$9.</p>
        <p class="st-msg" id="stf-price-e" role="status" aria-live="polite"></p>
      </div>
      <div class="field">
        <span class="label" id="stf-file-l">The file buyers get</span>
        <div class="st-file" data-file></div>
        <div class="st-form__filebtns" role="group" aria-labelledby="stf-file-l">
          <button class="btn btn--solid btn--sm" type="button" data-from-lib aria-expanded="false" aria-controls="stf-lib">${icon('library')}<span>From your Library</span></button>
          <button class="btn btn--solid btn--sm" type="button" data-from-device>${icon(desktop() ? 'download' : 'phone')}<span>${desktop() ? 'From this computer' : 'From your phone'}</span></button>
          <input type="file" hidden data-file-input aria-label="Choose a file">
        </div>
        <div class="st-lib" id="stf-lib" hidden data-lib></div>
      </div>`;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn--gold btn--lg btn--block" type="button" data-save>${editing ? 'Save changes' : 'Add to my store'}</button>
      <p class="small muted st-form__note" data-save-note></p>`;
    const s = ui.openSheet({ title: editing ? existing.title : 'Add a product', eyebrow: editing ? 'Edit product' : 'Storefront', body, foot, size: 'lg', className: 'st-sheet', ...(focus === 'file' ? { initialFocus: '[data-from-device]' } : {}) });
    if (editing) s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    const q = sel => body.querySelector(sel);
    const titleIn = q('#stf-title'), descIn = q('#stf-desc'), priceIn = q('#stf-price'), fileEl = q('[data-file]'), lib = q('[data-lib]');
    titleIn.value = st.title; descIn.value = st.desc; priceIn.value = st.price;
    let aiCtl = null;

    const coverP = () => ({ title: titleIn.value.trim() || t('Your product'), kind: st.kind || 'Other', accent: st.accent,
      cover: st.layout === 'image' ? existing.cover : { type: 'studio', layout: st.layout } });
    const looks = existing?.cover?.type === 'image' ? ['image', ...LAYOUTS] : LAYOUTS;
    const paintCover = () => { q('[data-art]').innerHTML = coverHTML(coverP()); };
    paintCover();
    const accent = colorWheel({ label: 'Accent colour', mode: 'any', value: st.accent, constrain: buttonSafe,
      onInput: hex => { st.accent = hex; const c = q('.st-cover:not(.st-cover--img)'); if (c) { const k = tones(hex); Object.entries({ '--deep': k.deep, '--mid': k.mid, '--glow': k.glow, '--light': k.light, '--cink': k.ink }).forEach(([a, b]) => c.style.setProperty(a, b)); } },
      onChange: hex => { st.accent = hex; paintCover(); } });
    q('[data-accent]').append(accent);
    q('[data-look]').addEventListener('click', () => {
      const i = looks.indexOf(st.layout); st.layout = looks[(i + 1) % looks.length]; paintCover();
      ui.announce(t('New cover look'));
    });
    q('[data-studio]').addEventListener('click', e => {   // inline, so the form never sits under a second sheet
      const b = e.currentTarget, open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open)); q('#stf-studio').hidden = !open;
    });
    titleIn.addEventListener('input', () => { const c = q('.st-cover__title'); if (c) c.textContent = titleIn.value.trim() || t('Your product'); if (titleIn.value.trim()) setErr('title', ''); });

    // kind chips (radio group with arrow keys)
    const kindChips = [...body.querySelectorAll('[data-kind]')];
    const pickKind = c => { st.kind = c.dataset.kind; kindChips.forEach(x => { const on = x === c; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); const k = q('.st-cover__kick'); if (k) k.textContent = t(kickFor(st.kind)); };
    kindChips.forEach((c, i) => {
      c.addEventListener('click', () => pickKind(c));
      c.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = kindChips[(i + d + kindChips.length) % kindChips.length]; n.focus(); pickKind(n); });
    });

    // price: calm, live validation + what you get
    const setErr = (which, msg) => {
      const el = q(which === 'title' ? '#stf-title-e' : '#stf-price-e'), input = which === 'title' ? titleIn : priceIn;
      el.textContent = msg ? t(msg) : ''; el.classList.toggle('is-on', !!msg); input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (which === 'price') q('[data-price-hint]').hidden = !!msg;   // the message already says it; never twice
    };
    const priceHint = () => {
      const r = parsePrice(priceIn.value), h = q('[data-price-hint]');
      if (r.error) { h.textContent = t('The lowest price is US$9.'); return r; }
      const x = splitSale(r.value);
      h.textContent = t('You get {you} of each sale before Whop\'s processing fee. The Meet Conroy fee is {fee} (3%).', { you: money(x.you), fee: money(x.fee) });
      return r;
    };
    priceHint();
    priceIn.addEventListener('input', () => { const r = priceHint(); if (!r.error || r.error === 'empty') setErr('price', ''); else if (r.error === 'nan' || r.error === 'comma') setErr('price', PRICE_MSG[r.error]); });
    priceIn.addEventListener('blur', () => { const r = parsePrice(priceIn.value); if (r.error && r.error !== 'empty') setErr('price', PRICE_MSG[r.error]); else if (!r.error) priceIn.value = String(r.value); });

    // the file: from the Library (made on this device + the sample's real files) or from the phone
    const fileRow = () => {
      const f = st.pending || st.file;
      fileEl.innerHTML = f ? `<span class="icon-tile">${icon(/^image/.test(f.mime || '') ? 'image' : /^video/.test(f.mime || '') ? 'video' : /pdf/.test(f.mime || '') ? 'pdf' : 'file')}</span>
        <span class="st-file__body"><span class="st-file__name" translate="no">${esc(f.name)}</span><span class="st-file__meta">${esc((f.ext || '').toUpperCase())}${f.bytes ? ` · ${esc(fmtBytes(f.bytes))}` : ''}${f.source === 'gen' ? ` · ${esc(t('made for this sample'))}` : ''}</span></span>
        <button class="btn btn--icon btn--quiet" type="button" data-file-clear aria-label="Remove this file">${icon('close')}</button>`
        : `<span class="st-file__empty">${icon('file')}<span>No file yet. You can add it later. Until then, the product stays a draft.</span></span>`;
      fileEl.classList.toggle('has-file', !!f);
      fileEl.querySelector('[data-file-clear]')?.addEventListener('click', () => { st.pending = null; st.file = null; fileRow(); });
    };
    fileRow();
    const libItems = () => {
      const made = listMade(biz.id).map(r => ({ source: 'made', id: r.id, title: r.title, name: `${slug(r.title)}.${r.ext}`, ext: r.ext, mime: r.mime, bytes: r.bytes, thumb: r.thumb }));
      const samples = isSample ? DEMO.library.filter(x => x.src).map(x => ({ source: 'url', url: x.src, title: x.title, name: x.src.split('/').pop(), ext: x.src.split('.').pop(), mime: x.mime, bytes: x.bytes, thumb: x.thumb?.w480 || x.poster, sample: true })) : [];
      return [...made, ...samples];
    };
    q('[data-from-lib]').addEventListener('click', e => {
      const b = e.currentTarget, open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open)); lib.hidden = !open;
      if (!open) return;
      const items = libItems();
      lib.innerHTML = items.length ? `<p class="small muted">Pick one. ${isSample ? 'Sample files are marked.' : ''}</p><ul class="st-lib__list" role="list">${items.map((it, i) => `
        <li><button class="st-lib__item" type="button" data-pick="${i}">
          <span class="st-lib__thumb">${it.thumb ? `<img src="${esc(it.thumb)}" alt="" width="56" height="56" loading="lazy">` : icon(/^image/.test(it.mime || '') ? 'image' : /^video/.test(it.mime || '') ? 'video' : 'file')}</span>
          <span class="st-lib__text"><span class="st-lib__t" translate="no">${esc(it.title)}</span><span class="st-lib__m">${esc((it.ext || '').toUpperCase())}${it.bytes ? ` · ${esc(fmtBytes(it.bytes))}` : ''}${it.sample ? ` · ${esc(t('Sample'))}` : ''}</span></span>
        </button></li>`).join('')}</ul>`
        : `<p class="st-lib__empty">${icon('library')}<span>Nothing in your Library yet. What you make in Create and Tools shows up here. For now, add the file from your ${desktop() ? 'computer' : 'phone'}.</span></p>`;
      lib.querySelectorAll('[data-pick]').forEach(btn => btn.addEventListener('click', () => {
        const it = items[+btn.dataset.pick]; st.pending = null;
        st.file = { source: it.source, id: it.id, url: it.url, name: it.name, ext: it.ext, mime: it.mime, bytes: it.bytes };
        fileRow(); lib.hidden = true; q('[data-from-lib]').setAttribute('aria-expanded', 'false'); q('[data-from-lib]').focus();
        ui.announce(t('File picked'));
      }));
    });
    const input = q('[data-file-input]');
    q('[data-from-device]').addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      const f = input.files && input.files[0]; if (!f) return;
      const ext = (f.name.split('.').pop() || 'file').toLowerCase().slice(0, 8);
      st.pending = { source: 'pending', blob: f, name: f.name, ext, mime: f.type || 'application/octet-stream', bytes: f.size };
      fileRow(); input.value = '';
    });

    // "Write it for me": the Studio copywriter (AI), else a warm local draft to edit
    q('[data-write]').addEventListener('click', async e => {
      const b = e.currentTarget, hint = q('[data-desc-hint]');
      if (aiCtl) { aiCtl.abort(); return; }
      const name = titleIn.value.trim();
      if (!name) { setErr('title', 'Add a title first, so I know what to write about.'); titleIn.focus(); return; }
      if (!st.asked) {
        const host = q('[data-desc-ask]');
        const plan = AQ.needed('store.product', { profile: biz, text: '', ctx: { keys: [st.kind ? '' : 'st.kind', 'st.buyer', 'st.result'].filter(Boolean), vars: { buyers: [] } } });
        if (plan) {
          b.hidden = true;
          const { answers } = await AQ.card(host, plan, { sample: isSample });
          const A = k => (answers[k] && answers[k] !== 'SKIPPED' ? answers[k] : null);
          if (A('st.kind')) { const c = kindChips.find(x => x.dataset.kind === A('st.kind').id); if (c) pickKind(c); }
          st.result = A('st.result')?.value || ''; st.buyer = A('st.buyer')?.value || '';
          st.asked = true; host.innerHTML = AQ.basedOnHTML(AQ.usedFrom(plan, answers)); b.hidden = false;
        } else st.asked = true;
      }
      aiCtl = new AbortController();
      b.setAttribute('aria-busy', 'true'); b.querySelector('.neural-text').textContent = t('Writing… tap to stop');
      // A26: a small brain beside "Conroy is writing…" (the hint is the status), after 300 ms; slow after 20 s, with Try
      // again (one new attempt; "tap to stop" stays the way out)
      const tries = retryable(aiCtl.signal);
      hint.replaceChildren(createThinking({ size: 'small', label: t('Conroy is writing…'), announce: 'off', slowAfter: 20, onRetry: tries.retry }));
      const before = descIn.value;
      const { system, input: task } = copyPrompt(`A digital product called "${name}" (${st.kind}, delivered as a file) sold by ${biz.name}.${st.buyer ? ` It is for: ${st.buyer}.` : ''}${st.result ? ` After it, the buyer can: ${st.result}.` : ''}${before ? ` The seller's notes: ${before}` : ''} Keep it under 60 words. No prices, no invented results, reviews or numbers.`, biz, { kind: 'product' });
      // how Conroy sells (CHANGES-2026-12-12 §R3.3): a real salesperson, never an invented review, result or price
      const sys = `${system}\n\n${rulesFor(biz, { only: ['sales', 'honesty'], country: false, income: false })}`;
      const text = await tries.run(signal => { descIn.value = before; return ask({ system: sys, input: task, signal, onText: s2 => { if (!signal.aborted) descIn.value = s2; } }); });
      const stopped = aiCtl.signal.aborted; aiCtl = null;
      await hint.querySelector('conroy-thinking')?.done();
      b.removeAttribute('aria-busy'); b.querySelector('.neural-text').textContent = t('Write it for me');
      if (text) { descIn.value = String(text).trim().replace(/^"|"$/g, ''); hint.textContent = t('Written by Conroy in the Studio style. Change anything you like.'); return; }
      if (stopped) { hint.textContent = t('Stopped. Keep what you like.'); return; }
      descIn.value = localDescription(name, st.kind || 'Other', st.result);
      hint.textContent = t('Here is a starting point. Change anything you like.');
    });

    // save
    s.foot.querySelector('[data-save]').addEventListener('click', async e => {
      const b = e.currentTarget, note = s.foot.querySelector('[data-save-note]');
      const name = titleIn.value.trim(), r = parsePrice(priceIn.value);
      setErr('title', name ? '' : 'Give your product a title.');
      setErr('price', r.error ? PRICE_MSG[r.error] : '');
      if (!name) { titleIn.focus(); return; }
      if (r.error) { priceIn.focus(); return; }
      // a promo code must never take this price below US$9 (one rule with Money's codes, fix batch 1 F3): a code kept to
      // this product refuses the price; an "All your links" code leaves the product out once it is saved (below)
      const clash = existing ? promoClash({ items: [{ id: `sf-${existing.id}`, title: name, priceCents: Math.round(r.value * 100) }], bizId: biz.id }) : null;
      if (clash) { setErr('price', t('Your code {code} would take this below US$9. Raise the price, or turn that code off.', { code: clash.code })); priceIn.focus(); return; }
      b.disabled = true; b.textContent = t('Saving…');
      try {
        let file = st.file;
        if (st.pending) {
          const kind = /^image\//.test(st.pending.mime) ? 'image' : /^video\//.test(st.pending.mime) ? 'video' : 'doc';
          // A27: a small brain in the button, only if saving the file takes over 300 ms
          const rec = await withThinking(addMade({ businessId: biz.id, kind, title: st.pending.name.replace(/\.[^.]+$/, ''), ext: st.pending.ext, mime: st.pending.mime }, st.pending.blob), { host: b, label: t('Saving…') });
          file = { source: 'made', id: rec.id, name: st.pending.name, ext: st.pending.ext, mime: st.pending.mime, bytes: rec.bytes };
        }
        const status = !file ? 'draft' : !connected ? 'ready' : existing && existing.status === 'paused' ? 'paused' : 'live';
        const fields = { title: name, kind: st.kind || 'Other', desc: descIn.value.trim(), price: r.value, accent: st.accent, file, status,
          format: file ? (file.ext || 'file').toUpperCase() : (existing?.format || 'PDF'),
          cover: st.layout === 'image' ? existing.cover : { type: 'studio', layout: st.layout } };
        let p;
        if (existing) { p = Object.assign(existing, fields); }
        else { p = { id: uid(), createdAt: new Date().toISOString(), ...fields }; products.unshift(p); }
        persist(); coId = p.id; splitPrice = p.price; live$.splitIn.value = String(p.price); setSplit(p.price);
        const fit = fitPromos({ items: [{ id: `sf-${p.id}`, title: p.title, priceCents: Math.round(p.price * 100) }], bizId: biz.id });
        const leftNote = fit.ok && fit.leftOutOf.length ? ` ${t('{codes} won’t lower this one, so it never goes below US$9.', { codes: fit.leftOutOf.join(', ') })}` : '';
        refresh({ fresh: p.id });
        s.close();
        s.closed.then(() => root.querySelector(`.st-prod[data-id="${CSS.escape(p.id)}"] [data-open]`)?.focus({ preventScroll: true }));
        ui.toast((status === 'draft' ? t('Saved as a draft. Add its file to start selling.') : status === 'ready' ? t('{title} is ready. Connect Whop to start selling.', { title: name })
          : existing ? t('Saved') : t('{title} is live in your store', { title: name })) + leftNote, { tone: 'success', icon: 'check' });
      } catch (err) {
        console.error(err);
        b.disabled = false; b.textContent = editing ? t('Save changes') : t('Add to my store');
        note.textContent = t("Couldn't keep that file on this device. Try a smaller file, or pick one from your Library.");
      }
    });
    s.closed.then(() => { aiCtl?.abort(); accent.destroy(); });
  }
  function localDescription(name, kind, result = '') {
    const what = { 'E-book': 'an e-book', Guide: 'a practical guide', Template: 'a set of templates', Course: 'a short course', Other: 'a digital download' }[kind] || 'a digital download';
    // B38: what the buyer can do after it, in the seller's words; skipped → the sentence is left out (never a gap)
    return result ? t('{name} is {what} from {biz}. After it, you can {result}. Clear steps in plain words, ready to download as soon as the payment is confirmed.', { name, what: t(what), biz: biz.name, result: result.replace(/[.!]+$/, '').replace(/^./, c => c.toLowerCase()) })
      : t('{name} is {what} from {biz}. Clear steps in plain words, ready to download as soon as the payment is confirmed.', { name, what: t(what), biz: biz.name });
  }

  /* ---------------------------------------------------------------- starter: ideas from Conroy (AI, with the local list as fallback) */
  // offline, the ideas Conroy already has are scored against the card's answers (what people ask for, who would buy,
  // the price that feels right) and the best one is drafted, as the card promised (B-13)
  const KIND_FOR_RANGE = { 9: ['Template', 'Guide'], 20: ['E-book', 'Guide'], 50: ['Course'] };
  function pickIdea(list, answers) {
    const A = k => { const a = answers?.[k]; return a && a !== 'SKIPPED' ? a : null; };
    const words = x => (String(x || '').toLowerCase().match(/\p{L}{4,}/gu) || []).map(w => w.slice(0, 5));
    const said = new Set(words(`${A('st.asked')?.value || ''} ${A('st.buyer')?.value || ''}`));
    const kinds = KIND_FOR_RANGE[A('st.range')?.id] || [];
    const score = d => words(`${t(d.title)} ${t(d.why)} ${d.title} ${d.why}`).filter(w => said.has(w)).length * 2 + (kinds.includes(d.kind) ? 1 : 0);
    return list.map((d, i) => ({ d, i, n: score(d) })).sort((a, b) => b.n - a.n || a.i - b.i)[0]?.d || null;
  }
  /** the other ideas stay one tap away, behind "See other ideas" (the drafted one is open in the editor) */
  function foldIdeas(best) {
    const listEl = root.querySelector('.st-ideas__list'); if (!listEl || root.querySelector('[data-ideas-more]')) return;
    listEl.id = 'st-ideas-list'; listEl.hidden = true;
    const i = ideas.indexOf(best); if (i >= 0) listEl.querySelector(`[data-idea="${i}"]`)?.closest('li')?.setAttribute('hidden', '');
    listEl.insertAdjacentHTML('beforebegin', `<button class="btn btn--ghost btn--sm st-ideas__more" type="button" data-ideas-more aria-expanded="false" aria-controls="st-ideas-list">${icon('chevron-down')}<span>${esc(t('See other ideas'))}</span></button>`);
  }
  let ideasCtl = null;
  let ideasAnswers = null, ideasAsking = false;
  async function askIdeas(btn) {
    const status = root.querySelector('[data-ideas-status]');
    if (ideasCtl) { ideasCtl.abort(); return; }
    // B39: what people ask them for, who would buy and the price that feels right, then Conroy drafts the best one
    if (!ideasAnswers) {
      if (ideasAsking) return;
      const plan = AQ.needed('store.ideas', { profile: biz, text: '', ctx: { vars: { buyers: [] } } });
      if (plan) {
        ideasAsking = true;
        const host = document.createElement('div'); host.className = 'st-ideas__ask';
        (root.querySelector('.st-ideas__list') || btn).before(host);
        btn.hidden = true;
        const { answers, form } = await AQ.card(host, plan, { sample: isSample, signal: ctx.signal });
        ideasAsking = false; btn.hidden = false;
        if (!root.isConnected) return;
        const res = AQ.save(biz, answers, plan); AQ.savedToast(biz, res);
        AQ.markDone(form);
        form.insertAdjacentHTML('beforeend', AQ.basedOnHTML(AQ.usedFrom(plan, answers)));
        ideasAnswers = answers;
      } else ideasAnswers = {};
    }
    ideasCtl = new AbortController();
    btn.setAttribute('aria-busy', 'true'); btn.querySelector('.neural-text').textContent = t('Thinking… tap to stop');
    // A28: after 300 ms, one medium brain with the words, and 3 grey idea cards under it in place of the list; slow after
    // 20 s, with Try again (one new attempt; "tap to stop" stays the way out)
    status.textContent = '';
    const list = root.querySelector('.st-ideas__list');
    const tries = retryable(ideasCtl.signal);
    let wait = null;
    const waitT = setTimeout(() => {
      if (!list?.isConnected) return;
      wait = document.createElement('div');
      wait.className = 'st-ideas__wait'; wait.setAttribute('aria-busy', 'true');
      wait.append(createThinking({ size: 'medium', label: t('Conroy is thinking about what you could sell…'), delay: 0, slowAfter: 20, onRetry: tries.retry }));
      wait.insertAdjacentHTML('beforeend', `<ul class="st-ideas__skel" role="list" aria-hidden="true">${'<li><span class="skel skel--card"></span></li>'.repeat(3)}</ul>`);
      list.hidden = true; list.before(wait);
    }, 300);
    const r = await tries.run(signal => ask({
      system: 'You are Conroy, a warm, sharp business best friend inside Meet Conroy. Suggest digital products a small business could sell on its own storefront: guides, e-books, templates, checklists or short video courses that come from what the owner already knows. Never suggest prices. Never invent results or numbers.\n\n'
        + rulesFor(biz, { only: ['capital', 'sales', 'honesty'], country: false, income: false }),
      input: `Suggest 3 products for this business, the best fit first.${Object.keys(ideasAnswers || {}).length ? `\nTheir answers:\n${Object.entries(ideasAnswers).map(([k, a]) => `${k} = ${a && a !== 'SKIPPED' ? a.value : 'SKIPPED'}`).join('\n')}` : ''}\nReturn {"ideas":[{"title":"2 to 5 words","kind":"E-book|Guide|Template|Course|Other","why":"one short sentence"}]}`,
      json: true, signal,
    }));
    const stopped = ideasCtl.signal.aborted; ideasCtl = null;
    clearTimeout(waitT);
    if (wait) { await wait.querySelector('conroy-thinking')?.done(); wait.remove(); if (list) list.hidden = false; }
    const got = Array.isArray(r?.ideas) ? r.ideas : Array.isArray(r) ? r : [];
    const clean = got.map(d => ({ title: String(d?.title || '').trim().slice(0, 60), kind: KINDS.some(k => k.id === d?.kind) ? d.kind : 'Guide', why: String(d?.why || '').trim().slice(0, 140) })).filter(d => d.title).slice(0, 3);
    if (!root.isConnected) return;
    if (clean.length) {
      ideas = clean; ideasFromAI = true; live$.ideas.innerHTML = ideasHTML();
      live$.ideas.querySelector('[data-ideas-status]').textContent = t('Three fresh ideas from Conroy. Tap one to start.');
      live$.ideas.classList.add('is-fresh');
      if (!stopped) openEditor(null, { title: clean[0].title, kind: clean[0].kind });       // the one that fits best, drafted
    } else {
      btn.removeAttribute('aria-busy'); btn.querySelector('.neural-text').textContent = t('Ask Conroy for more ideas');
      const best = !stopped && pickIdea(ideas.length ? ideas : ideasFor(biz), ideasAnswers);
      if (!best) { status.textContent = stopped ? t('Stopped.') : t("I can't reach my thinking right now, so here are the ideas I already had. They're a good start."); return; }
      // offline, skipped or answered: the idea that fits best is drafted (never a list to choose from); the rest are folded
      status.textContent = t('I drafted “{title}”, the idea that fits you best. Check it and change any word.', { title: t(best.title) });
      foldIdeas(best);
      openEditor(null, { title: t(best.title), kind: best.kind });
    }
  }

  /* ---------------------------------------------------------------- one click handler for the whole screen */
  root.addEventListener('click', e => {
    const b = e.target.closest('button,[data-open]'); if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if ('add' in d) return openEditor(null);
    if (d.open) { const p = find(d.open); if (p) openProduct(p); return; }
    if (d.dlProduct) { const p = find(d.dlProduct); if (p) downloadProduct(b, p); return; }
    if ('dlSales' in d) return runDownload(b, async () => ({ filename: `${storeSlug}-sales-sample.csv`, mime: 'text/csv', data: salesCSV() }), { name: t('Sales (sample)') });
    if (d.copy) { const p = find(d.copy); if (p) copyText(linkFor(p)); return; }
    if (d.share) { const p = find(d.share); if (p) openShare(p); return; }
    if (d.qr) { const p = find(d.qr); if (p) openQR(p); return; }
    if ('whop' in d) return openWhop();
    if (d.idea != null) { const it = ideas[+d.idea]; if (it) openEditor(null, { title: it.title, kind: it.kind }); return; }
    if ('ideasAi' in d) return askIdeas(b);
    if ('ideasMore' in d) { const l = root.querySelector('#st-ideas-list'); if (l) { const open = l.hidden; l.hidden = !open; b.setAttribute('aria-expanded', String(open)); } return; }
    if (d.co) { coId = d.co; root.querySelectorAll('[data-co]').forEach(c => { if (c.matches('button')) { const on = c.dataset.co === coId; c.setAttribute('aria-checked', String(on)); c.tabIndex = on ? 0 : -1; } }); paintCheckout(); return; }
    if (d.split) { const p = find(d.split); if (p) setSplit(p.price); return; }
    if (d.step) {
      const r = parsePrice(live$.splitIn.value), base = r.error ? Math.max(MIN_PRICE, r.value || MIN_PRICE) : r.value, up = Number(d.step) > 0;
      const next = up ? Math.floor(base) + 1 : Math.ceil(base) - 1;
      setSplit(Math.max(MIN_PRICE, next));
      if (next < MIN_PRICE) { live$.splitMsg.textContent = t('US$9 is the lowest price.'); live$.splitMsg.classList.add('is-on', 'is-calm'); }
      return;
    }
    if ('moreSales' in d) {
      const hid = [...root.querySelectorAll('.st-sale[hidden]')]; hid.forEach(li => li.removeAttribute('hidden'));
      b.remove(); hid[0]?.setAttribute('tabindex', '-1'); hid[0]?.focus({ preventScroll: true });
      ui.announce(t('Showing all {n} sales', { n: sales.length })); return;
    }
    if ('restore' in d) { ui.store.remove(KEY); products = loadProducts(); coId = products[0]?.id || null; refresh(); ui.toast(t('The sample products are back'), { tone: 'success' }); return; }
    if ('sampleSalon' in d) { if (ctx.business.get('sample')) ctx.business.setActive('sample'); else ctx.business.restoreSample({ activate: true }); }
  }, { signal: ctx.signal });
  // arrow keys inside the checkout product chips (radio group)
  root.addEventListener('keydown', e => {
    const c = e.target.closest('[data-co]'); if (!c || !c.matches('button')) return;
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault();
    const all = [...root.querySelectorAll('button[data-co]')], n = all[(all.indexOf(c) + d + all.length) % all.length];
    n.focus(); n.click();
  }, { signal: ctx.signal });

  function salesCSV() {
    return csv(sales.map(s => {
      const x = splitSale(s.price);
      return { Date: s.date, Buyer: `${s.buyer} (sample)`, Product: s.title, 'Price (US$)': (x.price / 100).toFixed(2), [`Meet Conroy fee ${FEE_PCT}% (US$)`]: (x.fee / 100).toFixed(2),
        "Whop's processing fee (rate, set by Whop)": WHOP.processingFee, "You get before Whop's fee (US$)": (x.you / 100).toFixed(2),
        Status: s.status === 'paid' ? 'Paid · confirmed by Whop' : 'Waiting for Whop to confirm' };
    }));
  }

  /* ---------------------------------------------------------------- the moment: the window fans out */
  const win = $('.st-window');
  await ctx.launch;
  if (!root.isConnected) return;
  const hero = $('.st-hero');
  if (ctx.reduceMotion) { hero.classList.add('is-in'); win.classList.add('is-fanned', 'is-still'); return; }
  requestAnimationFrame(() => hero.classList.add('is-in'));
  requestAnimationFrame(() => requestAnimationFrame(() => win.classList.add('is-fanned')));
}
