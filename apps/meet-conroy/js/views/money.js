// #money · Money, payments by Whop (docs/CHANGES-2026-12-16.md D1-D4, D7). Owned by Build A. Contract: docs/VIEW-CONTRACT.md §16.
// CSS: css/views/money.css (.v-money, class prefix mo-).
//
// Meet Conroy is not a financial app: every money screen says Whop, Inc. provides payments, identity checks and
// payouts (plan v2 item 139), and the preview makes no Whop calls: every figure and Whop object is sample data with the
// "Sample" pill. The fee is explained in one place here, "How payments work" (D4).
//
// Layout: header (Whop line, fraud reminder) · set-up card (until Whop is set up; never for the sample salon) · four quick
// actions · tabs kept in the hash (#money?tab=paid|locked|more):
//   Get paid (open)          payment links, sales, receipts, invoices, promo codes, customers
//   Balance and card (code)  balance, payouts, Whop card, refunds and disputes. Until money.unlockMoney() resolves true
//                            this panel holds ONLY the lock panel: no balance, payout or card markup is in the page.
//                            It locks again on leaving, after 2 minutes without use, in the background, on a business
//                            switch and on [Lock now] (js/money.js); the panel is then rebuilt as the lock panel.
//   More from Whop           every other Whop seller feature with its status
// Card security: the sample card shows the last four digits only; no full number, CVC or PIN exists anywhere here.
// Everything a person typed (titles, buyers, notes, codes) is escaped wherever it is shown.
import * as M from '../money.js';
import * as business from '../business.js';
import * as password from '../password.js';
import { esc, icon, dlButton, bindDownload, openSheet, toast, announce, fitDisplay, wireTabs } from '../ui.js';
import { csv, slug } from '../downloads.js';
import { t } from '../i18n.js';
import { jaToday, fmtDate, DEMO, WHOP, WHOP_FEE_TEXT } from '../data.js';
import { ownInvoices } from './invoice.js';

export const meta = { title: 'Money' };

// The view shown before this mount. 'money' again means a remount (a business switch or a new language), not an
// arrival: arriving on #money?tab=locked asks for the code at once; a remount shows the lock panel and waits.
let lastView = null;
document.addEventListener('mc:view', e => { lastView = e.detail?.id || null; });

const TABS = ['paid', 'locked', 'more'];
const tr = (s, v) => esc(t(s, v));                                    // translated, then escaped (values may be typed by a person)
const usd = c => `<bdi class="tnum">${esc(M.fmtUSD(c))}</bdi>`;
// a name or title a person typed, isolated so its own direction holds in a right-to-left page: "Monique B." keeps its
// full stop at the end in Arabic (U7). Escaped first, always.
const nm = s => `<bdi translate="no">${esc(s)}</bdi>`;
// a translated sentence with one typed value in it: the sentence is escaped, the value is escaped and isolated (U7)
const trn = (s, key, val, vars = {}) => esc(t(s, { ...vars, [key]: '\uE000' })).replace('\uE000', nm(val));
const day = iso => (iso ? esc(fmtDate(iso, { day: 'numeric', month: 'short' })) : '');
const SALE_PILL = { paid: 'pill--success', waiting: 'pill--warn', refunded: 'pill--quiet', 'part-refunded': 'pill--warn', disputed: 'pill--danger' };
// literal t('…') calls: the sample shows only Active and Sold out, so the string crawl never meets Ended or Stopped (release check)
const LINK_PILL = { active: [() => t('Active'), 'pill--success'], ended: [() => t('Ended'), 'pill--quiet'], 'sold-out': [() => t('Sold out'), 'pill--warn'], stopped: [() => t('Stopped'), 'pill--quiet'] };
// the locked part: literal t('…') calls, because the string crawl cannot unlock (CHANGES-2026-12-16 A3)
const PAYOUT_WORDS = { paid: [() => t('Paid'), 'pill--success'], 'on-its-way': [() => t('On its way'), 'pill--warn'], failed: [() => t('Failed'), 'pill--danger'] };
const TX_WORDS = { done: [() => t('Done'), 'pill--quiet'], pending: [() => t('Pending'), 'pill--warn'], declined: [() => t('Declined'), 'pill--danger'] };

/* "More from Whop" (D3.12): what it is, and where it stands in Meet Conroy. */
// Instant payout waits on Whop (payout fees and timing: Confirm with Whop 6), so it is "Coming when Whop allows it" here
// and in the Withdraw sheet alike (U10).
const MORE = {
  now: ['Payment links', 'Receipts', 'Invoices with a Whop pay link', 'Your Whop balance', 'Payout history', 'Withdraw through Whop',
    'Payout method through Whop', 'Whop card: look, freeze and spending', 'Refunds', 'Disputes: answer in text', 'Promo codes', 'Customers'],
  next: ['Monthly memberships: pause, cancel, extend', 'Sales reports and exports', 'Affiliates', 'Reviews', 'Shipping for physical items',
    'Card spending limits', 'Dispute photos'],
  wait: ['Several items in one link (cart)', 'Pausing a link', 'Letting buyers pick how many', 'Whop cards for sellers in your country',
    'Apple Pay and Google Pay for the card', 'Marking an invoice paid in cash inside Whop', 'Paying your Meet Conroy plan from your Whop balance',
    "Re-sending Whop's receipt email", 'Instant payout'],
};
// An "In Meet Conroy now" row opens the feature itself (U13), in the same order as MORE.now: the link maker, a section
// of Get paid, the invoice with a Whop pay link, or a card behind the code (asked first, as everywhere).
const MORE_OPEN = ['link', ['paid', 'mo-rc-h'], 'invoice', ['locked', 'mo-bal-h'], ['locked', 'mo-pay-h'], 'withdraw',
  ['locked', 'mo-pay-h'], ['locked', 'mo-card-h'], ['locked', 'mo-ref-h'], ['locked', 'mo-ref-h'], ['paid', 'mo-pr-h'], ['paid', 'mo-cu-h']];
// [group heading, row pill, pill colour]
const MORE_STATUS = { now: ['In Meet Conroy now', 'In Meet Conroy now', 'pill--success'], next: ['Coming next', 'Coming next', 'pill--gold'], wait: ['Waiting on Whop', M.soonWords, 'pill--quiet'] };
const MORE_SAYS = {                                                   // "now" rows open the feature itself (U13)
  next: 'Meet Conroy will add this next.',
  wait: 'Meet Conroy will add this when Whop allows it.',
};

export async function mount(root, ctx) {
  const biz = ctx.biz || business.active(), sample = M.isSampleBiz(biz.id), today = jaToday(), arrived = lastView !== 'money';
  const pwAcct = (() => { try { return password.uses(password.currentId()); } catch (e) { return false; } })();
  let tab = TABS.includes(ctx.params.get('tab')) ? ctx.params.get('tab') : 'paid';
  let showAllSales = false, showAllCustomers = false;
  const unbinds = { paid: [], locked: [] };
  const sig = { signal: ctx.signal };
  root.dataset.tab = tab;

  root.innerHTML = `
  <header class="mo-hero">
    <div class="mo-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="mo-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">${tr('Payments by Whop')}</p>${sample ? `<span class="pill pill--caps">${tr('Sample')}</span>` : ''}</div>
    <h1 class="display mo-title"><span class="mask"><span>${tr('GET PAID')}</span></span><span class="mask"><span class="gold">${tr('WITH WHOP.')}</span></span></h1>
    <p class="mo-whopline">${icon('shield')}<span>${tr(M.WHOP_LINE)}</span></p>
    <p class="mo-fraud">${icon('alert')}<span>${tr(M.FRAUD_LINE)}</span></p>
  </header>

  <section class="card mo-setup" data-mo-setup aria-labelledby="mo-setup-h" hidden></section>

  <section class="mo-quick" aria-label="${tr('Quick actions')}">
    <button class="btn btn--gold mo-quick__b" type="button" data-act="link">${icon('link')}<span>${tr('Make a payment link')}</span></button>
    <a class="btn btn--ghost mo-quick__b" href="#invoice?type=receipt&amp;from=money">${icon('check-circle')}<span>${tr('Make a receipt')}</span></a>
    <button class="btn btn--ghost mo-quick__b" type="button" data-act="today">${icon('receipt')}<span>${tr("Receipts for today's sales")}</span></button>
    <button class="btn btn--ghost mo-quick__b" type="button" data-act="invoice">${icon('money')}<span>${tr('Invoice with a Whop pay link')}</span></button>
  </section>

  <div class="mo-layout">
    <section class="card mo-how" aria-labelledby="mo-how-h">
      <p class="eyebrow eyebrow--gold">${tr('The fee, explained once')}</p>
      <h2 class="mo-how__h" id="mo-how-h" data-how-h>${tr('How payments work')}</h2>
      <div class="mo-how__body" id="mo-how-body">
        <ol class="mo-how__list" role="list">
          <li>${tr('Your buyer pays through Whop.')}</li>
          <li>${tr("Meet Conroy's fee is 3% of each sale. There's no minimum fee.")}</li>
          <li><span>${tr("Whop's processing fee: {fee}.", { fee: WHOP_FEE_TEXT })}</span> <span>${tr('Whop sets this fee and can change it.')}</span></li>
          <li>${tr('The rest goes to your Whop balance. You withdraw it through Whop.')}</li>
          <li>${tr('The lowest price is US$9, so you always keep more than the fees.')}</li>
        </ol>
        <p class="mo-how__whop">${icon('shield')}<span>${tr(M.WHOP_LINE)}</span></p>
      </div>
    </section>
    <div class="mo-main">
      <div class="tabs mo-tabs" role="tablist" aria-label="${tr('Money')}">
        <button class="tab" type="button" role="tab" id="mo-t-paid" aria-controls="mo-p-paid" data-tab="paid">${tr('Get paid')}</button>
        <button class="tab" type="button" role="tab" id="mo-t-locked" aria-controls="mo-p-locked" data-tab="locked" aria-label="${tr('Balance and card')}">${icon('lock')}<span class="mo-tab__long">${tr('Balance and card')}</span><span class="mo-tab__short" aria-hidden="true">${tr('Balance')}</span></button>
        <button class="tab" type="button" role="tab" id="mo-t-more" aria-controls="mo-p-more" data-tab="more" aria-label="${tr('More from Whop')}"><span class="mo-tab__long">${tr('More from Whop')}</span><span class="mo-tab__short" aria-hidden="true">${tr('More')}</span></button>
      </div>
      <section class="tab-panel mo-panel" id="mo-p-paid" role="tabpanel" aria-labelledby="mo-t-paid" tabindex="0"></section>
      <section class="tab-panel mo-panel" id="mo-p-locked" role="tabpanel" aria-labelledby="mo-t-locked" tabindex="0"></section>
      <section class="tab-panel mo-panel" id="mo-p-more" role="tabpanel" aria-labelledby="mo-t-more" tabindex="0"></section>
    </div>
  </div>`;

  const $ = s => root.querySelector(s);
  const panels = { paid: $('#mo-p-paid'), locked: $('#mo-p-locked'), more: $('#mo-p-more') };
  fitDisplay($('.mo-title'));

  /* ---------------------------------------------------------------- "How payments work" (U6) */
  // Phones and tablets: right under the quick actions, as one row that opens (a disclosure button inside the heading),
  // so the fee is explained near the top without pushing the tabs down. Laptops (1280+): the open side card beside the
  // tabs, with a plain heading. The words are the same in both.
  const wide = window.matchMedia('(min-width: 1280px)');
  function paintHow() {
    const h = $('[data-how-h]'), body = $('#mo-how-body'), title = tr('How payments work');
    if (wide.matches) { h.innerHTML = title; body.hidden = false; return; }
    const open = h.querySelector('button')?.getAttribute('aria-expanded') === 'true';
    h.innerHTML = `<button class="mo-how__btn" type="button" aria-expanded="${open}" aria-controls="mo-how-body"><span>${title}</span>${icon('chevron-down', { cls: 'mo-how__chev' })}</button>`;
    body.hidden = !open;
    h.querySelector('button').addEventListener('click', e => { const b = e.currentTarget, now = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(now)); body.hidden = !now; });
  }
  paintHow();
  wide.addEventListener('change', paintHow, sig);

  /* ---------------------------------------------------------------- set-up card (D1.2) */
  function renderSetup() {
    const el = $('[data-mo-setup]'), stage = M.whopStage(biz.id);
    if (sample || stage === 'sample') { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = stage === 'agreed' ? `
      <span class="icon-tile">${icon('clock')}</span>
      <div class="mo-setup__t"><h2 class="mo-setup__h" id="mo-setup-h">${tr('Whop set-up: waiting for your ID check')}</h2>
        <p class="small muted">${tr("Sample: in the real app, Whop's secure screens check your ID, then you can sell.")}</p></div>
      <span class="pill pill--caps">${tr('Sample')}</span>` : `
      <span class="icon-tile">${icon('shield')}</span>
      <div class="mo-setup__t"><h2 class="mo-setup__h" id="mo-setup-h">${tr('Set up Whop to get paid')}</h2>
        <p class="small muted">${tr('Whop takes the payments, checks your ID and pays you out. It takes about 5 minutes, once.')}</p></div>
      <button class="btn btn--solid" type="button" data-act="setup">${tr('Get paid with Whop')}</button>`;
  }

  /* ---------------------------------------------------------------- Get paid (open) */
  const secHead = (id, title, extra = '') => `<div class="mo-sec__head"><h2 class="mo-sec__h" id="${id}">${tr(title)}</h2>${extra ? `<div class="mo-sec__act">${extra}</div>` : ''}</div>`;
  function linksHTML() {
    const list = M.listLinks({ bizId: biz.id });
    const rows = list.map(l => {
      const [w, c] = LINK_PILL[l.status] || LINK_PILL.active;
      const sold = l.limit != null ? tr('{n} of {max} sold', { n: l.sold, max: l.limit }) : tr('{n} sold', { n: l.sold });
      return `<li class="mo-item mo-link" data-link="${esc(l.id)}">
        <div class="mo-item__main">
          <p class="mo-item__t" translate="no">${nm(l.title)}</p>
          <p class="mo-item__s">${usd(l.priceCents)} · <span>${tr(M.billingWords(l))}</span> · <span class="tnum">${sold}</span>${l.endsOn ? ` · <span>${tr('Ends {date}', { date: fmtDate(l.endsOn, { day: 'numeric', month: 'short' }) })}</span>` : ''}</p>
          <p class="mo-item__s"><code class="mo-url" translate="no">${esc(l.url.replace(/^https:\/\//, ''))}</code></p>
        </div>
        <div class="mo-item__tags">${l.fromStore ? `<span class="pill pill--quiet">${tr('From your Storefront')}</span>` : ''}<span class="pill ${c}">${esc(w())}</span>${l.sample ? `<span class="pill pill--caps">${tr('Sample')}</span>` : ''}</div>
        <div class="mo-item__act" role="group" aria-label="${tr('Actions for {title}', { title: l.title })}">
          <button class="btn btn--solid btn--sm" type="button" data-lk="copy" ${l.status === 'stopped' ? 'disabled' : ''}>${icon('copy')}<span>${tr('Copy')}</span></button>
          <button class="btn btn--ghost btn--sm" type="button" data-lk="share" ${l.status === 'stopped' ? 'disabled' : ''}>${icon('share')}<span>${tr('Share')}</span></button>
          <button class="btn btn--ghost btn--sm" type="button" data-lk="qr" ${l.status === 'stopped' ? 'disabled' : ''}>${icon('qr')}<span>${tr('QR')}</span></button>
          <button class="btn btn--ghost btn--sm" type="button" data-lk="sales">${icon('chart')}<span>${tr('Sales')}</span></button>
          ${l.fromStore ? `<a class="btn btn--quiet btn--sm" href="#store">${tr('Open Storefront')}</a>` : l.status !== 'stopped' ? `<button class="btn btn--quiet btn--sm" type="button" data-lk="more" aria-label="${tr('More for {title}', { title: l.title })}">${icon('more')}<span>${tr('More')}</span></button>` : ''}
        </div>
      </li>`;
    }).join('');
    return `<section class="mo-sec" aria-labelledby="mo-links-h">
      ${secHead('mo-links-h', 'Payment links', `<button class="btn btn--ghost btn--sm" type="button" data-act="link">${icon('plus')}<span>${tr('New link')}</span></button>`)}
      ${list.length ? `<ul class="mo-list" role="list">${rows}</ul>` : `<p class="mo-empty">${icon('link')}<span>${M.whopReady(biz.id) ? tr('No payment links yet. Make one and share it on WhatsApp or as a QR code.') : tr('Set up Whop to make payment links.')}</span></p>`}
    </section>`;
  }
  function saleRow(s) {
    const refundedWord = s.status === 'refunded' ? (sample ? 'Refunded (Sample)' : 'Refunded') : s.status === 'part-refunded' ? (sample ? 'Part refunded (Sample)' : 'Part refunded') : M.STATUS_WORDS[s.status];
    const link = s.linkId ? M.listLinks({ bizId: biz.id }).find(l => l.id === s.linkId) : null;
    const items = s.items.map(i => `${i.qty} × ${nm(i.title)}`).join(', ');
    return `<li class="mo-item mo-sale" data-sale="${esc(s.id)}">
      <div class="mo-item__main">
        <p class="mo-item__t">${nm(s.buyer)} <span class="mo-item__amt">${usd(s.totalCents)}</span></p>
        <p class="mo-item__s" translate="no">${items}</p>
        <p class="mo-item__s"><span>${tr('Yours after the 3% fee')}</span>: ${usd(s.afterFeeCents)} · <span class="tnum">${day(s.paidAt.slice(0, 10))}</span>${link ? ` · <span>${trn('From the link {title}', 'title', link.title)}</span>` : ''}</p>
        ${s.dispute && s.dispute.state === 'open' ? `<p class="mo-item__warn">${icon('alert')}<span>${tr("The buyer's bank is asking about this sale. Answer by {date}.", { date: fmtDate(s.dispute.answerBy, { day: 'numeric', month: 'short' }) })}</span></p>` : ''}
      </div>
      <div class="mo-item__tags"><span class="pill ${SALE_PILL[s.status] || ''}">${tr(refundedWord)}</span></div>
      <div class="mo-item__act" role="group" aria-label="${tr('Actions for the sale to {name}', { name: s.buyer })}">
        ${s.receiptId ? `<button class="btn btn--ghost btn--sm" type="button" data-sl="open-receipt">${icon('check-circle')}<span translate="no">${esc(s.receiptId)}</span></button>`
          : s.status === 'waiting' ? '' : `<button class="btn btn--ghost btn--sm" type="button" data-sl="receipt">${icon('check-circle')}<span>${tr('Receipt')}</span></button>`}
        ${s.status === 'paid' || s.status === 'part-refunded' ? `<button class="btn btn--quiet btn--sm" type="button" data-sl="refund">${icon('lock')}<span>${tr('Refund')}</span></button>` : ''}
        ${s.dispute && s.dispute.state === 'open' ? `<button class="btn btn--quiet btn--sm" type="button" data-sl="dispute">${icon('lock')}<span>${tr('Answer')}</span></button>` : ''}
      </div>
    </li>`;
  }
  function salesHTML() {
    const all = M.listSales({ bizId: biz.id, limit: 500 }), shown = showAllSales ? all : all.slice(0, 6);
    return `<section class="mo-sec" aria-labelledby="mo-sales-h">
      ${secHead('mo-sales-h', 'Sales through Whop', all.length ? dlButton({ label: t('Download sales (spreadsheet)'), format: 'CSV', variant: 'ghost', size: 'sm', attrs: 'data-dl="sales"' }) : '')}
      ${all.length ? `<ul class="mo-list" role="list">${shown.map(saleRow).join('')}</ul>
        ${all.length > shown.length ? `<button class="btn btn--quiet btn--sm mo-more" type="button" data-act="all-sales">${tr('Show all {n} sales', { n: all.length })}</button>` : ''}`
        : `<p class="mo-empty">${icon('chart')}<span>${tr('Your sales through Whop show here.')}</span></p>`}
      <p class="mo-note">${icon('lock')}<span>${tr('Refunds and disputes need your code.')}</span></p>
    </section>`;
  }
  function receiptsHTML() {
    const list = M.listReceipts({ bizId: biz.id });
    const rows = list.slice(0, 12).map(r => `<li class="mo-item mo-rcpt" data-rcpt="${esc(r.id)}">
        <div class="mo-item__main">
          <p class="mo-item__t"><button class="mo-item__link" type="button" data-rc="open"><span class="tnum" translate="no">${esc(r.id)}</span> · ${nm(r.buyer)}</button> <span class="mo-item__amt"><bdi class="tnum">${esc(M.fmtIn(r.totalCents, r.currency))}</bdi></span></p>
          <p class="mo-item__s"><span>${tr(M.PAID_BY_WORDS[r.paidBy] || 'Other')}</span> · <span class="tnum">${day(r.paidOn)}</span> · <span>${tr(r.items.length === 1 ? '1 item' : '{n} items', { n: r.items.length })}</span></p>
        </div>
        <div class="mo-item__tags">${r.sample ? `<span class="pill pill--caps">${tr('Sample')}</span>` : ''}${r.by === 'conroy' ? `<span class="pill pill--quiet">${tr('Made by Conroy')}</span>` : ''}</div>
        <div class="mo-item__act" role="group" aria-label="${tr('Send or download {id}', { id: r.id })}">
          ${dlButton({ label: t('PDF'), variant: 'ghost', size: 'sm', name: `${t('Receipt')} ${r.id}`, attrs: `data-rdl="pdf" data-id="${esc(r.id)}"` })}
          ${dlButton({ label: t('Image'), format: 'PNG', variant: 'ghost', size: 'sm', name: `${t('Receipt')} ${r.id}`, attrs: `data-rdl="png" data-id="${esc(r.id)}"` })}
          <button class="btn btn--quiet btn--sm" type="button" data-rc="whatsapp">${icon('message-share')}<span>${tr('WhatsApp')}</span></button>
          <button class="btn btn--quiet btn--sm" type="button" data-rc="email">${icon('mail')}<span>${tr('Email')}</span></button>
        </div>
      </li>`).join('');
    return `<section class="mo-sec" aria-labelledby="mo-rc-h">
      ${secHead('mo-rc-h', 'Receipts', `<a class="btn btn--ghost btn--sm" href="#invoice?type=receipt&amp;from=money">${icon('plus')}<span>${tr('Make a receipt')}</span></a>
        <button class="btn btn--ghost btn--sm" type="button" data-act="today">${icon('receipt')}<span>${tr("Receipts for today's sales")}</span></button>`)}
      ${list.length ? `<ul class="mo-list" role="list">${rows}</ul>${list.length > 12 ? `<p class="small muted">${tr('The rest are in Quotes & Invoices.')}</p>` : ''}`
        : `<p class="mo-empty">${icon('check-circle')}<span>${tr('No receipts yet. A receipt can hold one sale or several things they bought.')}</span></p>`}
    </section>`;
  }
  function invoicesHTML() {
    const unpaid = sample ? DEMO.invoices.filter(i => i.status !== 'paid' && i.status !== 'quote').length
      : ownInvoices(biz).filter(i => i.type === 'invoice' && i.status !== 'paid').length;
    return `<section class="mo-sec" aria-labelledby="mo-inv-h">
      ${secHead('mo-inv-h', 'Invoices')}
      <a class="list-row mo-inv" href="#invoice?from=money">
        <span class="icon-tile">${icon('receipt')}</span>
        <span class="list-row__body"><span class="list-row__title">${!unpaid ? tr('No invoices waiting.') : unpaid === 1 ? tr('1 invoice waiting to be paid') : tr('{n} invoices waiting to be paid', { n: unpaid })}</span>
          <span class="list-row__sub">${!unpaid ? tr('Make one with a Whop pay link.') : tr('Turn on "Let them pay online through Whop" on an invoice to add a Whop pay link.')}</span></span>
        ${icon('chevron-right', { cls: 'mo-chev' })}
      </a>
    </section>`;
  }
  function promosHTML() {
    const list = M.listPromos({ bizId: biz.id });
    const rows = list.map(p => `<li class="mo-item mo-promo" data-promo="${esc(p.code)}">
        <div class="mo-item__main">
          <p class="mo-item__t"><code class="mo-code" translate="no">${esc(p.code)}</code> <span>${p.percentOff != null ? tr('{n}% off', { n: p.percentOff }) : tr('{amount} off', { amount: M.fmtUSD(p.amountOffCents) })}</span></p>
          <p class="mo-item__s"><span>${tr(p.used === 1 ? 'Used once' : 'Used {n} times', { n: p.used })}</span>${p.endsOn ? ` · <span>${tr('Ends {date}', { date: fmtDate(p.endsOn, { day: 'numeric', month: 'short' }) })}</span>` : ''}</p>
        </div>
        <div class="mo-item__tags"><span class="pill ${p.active ? 'pill--success' : 'pill--quiet'}">${tr(p.active ? 'Active' : 'Off')}</span>${p.sample ? `<span class="pill pill--caps">${tr('Sample')}</span>` : ''}</div>
        <div class="mo-item__act">
          <button class="btn btn--ghost btn--sm" type="button" data-pr="${p.active ? 'off' : 'on'}">${tr(p.active ? 'Turn off' : 'Turn on')}</button>
          <button class="btn btn--quiet btn--sm" type="button" data-pr="remove">${icon('trash')}<span>${tr('Remove')}</span></button>
        </div>
      </li>`).join('');
    return `<section class="mo-sec" aria-labelledby="mo-pr-h">
      ${secHead('mo-pr-h', 'Promo codes', `<button class="btn btn--ghost btn--sm" type="button" data-act="promo">${icon('plus')}<span>${tr('New code')}</span></button>`)}
      ${list.length ? `<ul class="mo-list" role="list">${rows}</ul>` : `<p class="mo-empty">${icon('sparkle')}<span>${tr('No promo codes yet. A code never takes a price below US$9.')}</span></p>`}
    </section>`;
  }
  function customersHTML() {
    const list = M.listCustomers({ bizId: biz.id });
    const shown = showAllCustomers ? list : list.slice(0, 5);
    const rows = shown.map(c => `<li class="mo-item mo-cust">
        <div class="mo-item__main">
          <p class="mo-item__t" translate="no">${nm(c.name)}</p>
          <p class="mo-item__s"><span>${tr(c.count === 1 ? '1 purchase' : '{n} purchases', { n: c.count })}</span> · ${usd(c.totalCents)} · <span>${tr('Last {date}', { date: fmtDate(c.last, { day: 'numeric', month: 'short' }) })}</span></p>
          ${c.email || c.phone ? `<p class="mo-item__s" translate="no">${esc([c.email, c.phone].filter(Boolean).join(' · '))}</p>` : ''}
        </div>
        <div class="mo-item__act"><a class="btn btn--ghost btn--sm" href="#invoice?type=receipt&amp;from=money&amp;buyer=${encodeURIComponent(c.name)}">${icon('check-circle')}<span>${tr('Make a receipt')}</span></a></div>
      </li>`).join('');
    return `<section class="mo-sec" aria-labelledby="mo-cu-h">
      ${secHead('mo-cu-h', 'Customers')}
      ${list.length ? `<ul class="mo-list" role="list">${rows}</ul>
        ${list.length > shown.length ? `<button class="btn btn--quiet btn--sm mo-more" type="button" data-act="all-customers">${tr('Show all {n} customers', { n: list.length })}</button>` : ''}`
        : `<p class="mo-empty">${icon('users')}<span>${tr('The people who buy from you show here.')}</span></p>`}
    </section>`;
  }
  function renderPaid() {
    unbinds.paid.splice(0).forEach(f => { try { f(); } catch (e) {} });
    const p = panels.paid;
    p.innerHTML = `${sample ? `<p class="mo-sample">${icon('info')}<span>${tr('Sample. In the real app these come from Whop.')}</span></p>` : ''}
      ${linksHTML()}${salesHTML()}${receiptsHTML()}${invoicesHTML()}${promosHTML()}${customersHTML()}`;
    const sb = p.querySelector('[data-dl="sales"]');
    if (sb) unbinds.paid.push(bindDownload(sb, async () => ({ filename: `${slug(biz.name) || 'my-store'}-whop-sales${sample ? '-sample' : ''}.csv`, mime: 'text/csv', data: csv(M.salesRows({ bizId: biz.id })) }), { name: t('Sales through Whop') }));
    p.querySelectorAll('[data-rdl]').forEach(b => unbinds.paid.push(bindDownload(b, () => M.receiptFile(b.dataset.id, { format: b.dataset.rdl, bizId: biz.id }), { name: `${t('Receipt')} ${b.dataset.id}` })));
  }

  /* ---------------------------------------------------------------- Balance and card (code) */
  function lockHTML() {
    return `<div class="mo-lock" data-mo-lock>
      <span class="mo-lock__icon" aria-hidden="true">${icon('lock', { size: 28 })}</span>
      <h2 class="mo-lock__h">${tr('Your balance and card are locked')}</h2>
      <p class="mo-lock__p">${pwAcct ? tr('Type your password to see them. They lock again when you leave Money, after 2 minutes without use, or when you switch apps.')
        : tr('Type your PIN to see them. They lock again when you leave Money, after 2 minutes without use, or when you switch apps.')}</p>
      <button class="btn btn--gold btn--lg" type="button" data-unlock>${icon('lock')}<span>${tr('Unlock')}</span></button>
      <p class="mo-lock__whop small">${icon('shield')}<span>${tr(M.WHOP_LINE)}</span></p>
    </div>`;
  }
  function balanceHTML(b) {
    return `<section class="card mo-bal" data-mo-balance aria-labelledby="mo-bal-h">
      <div class="mo-sec__head"><div><h2 class="mo-sec__h" id="mo-bal-h">${tr('Your Whop balance')}</h2><p class="small muted">${tr('Held and paid out by Whop')}</p></div>${b.sample ? `<span class="pill pill--caps">${tr('Sample')}</span>` : ''}</div>
      ${b.sample ? `<p class="mo-sample">${icon('info')}<span>${tr('Sample. In the real app these numbers come from Whop.')}</span></p>` : `<p class="mo-sample">${icon('info')}<span>${tr('Your sales through Whop show here.')}</span></p>`}
      <dl class="mo-bal__big">
        <div><dt>${tr('Available')}</dt><dd>${usd(b.availableCents)}</dd></div>
        <div><dt>${tr('Pending')}</dt><dd>${usd(b.pendingCents)}</dd>${b.settlesOn ? `<p class="small muted">${tr('Settles {date}', { date: fmtDate(b.settlesOn, { day: 'numeric', month: 'short' }) })}</p>` : ''}</div>
        <div><dt>${tr('On its way to your bank')}</dt><dd>${usd(b.onItsWayCents)}</dd></div>
      </dl>
      <h3 class="mo-h3">${tr('This month')}</h3>
      <dl class="kv mo-kv">
        <dt>${tr('Sold')}</dt><dd>${usd(b.monthSoldCents)}</dd>
        <dt>${tr('Meet Conroy fee (3%)')}</dt><dd><bdi class="tnum">−${esc(M.fmtUSD(b.monthFeeCents))}</bdi></dd>
        <dt>${tr('After the 3% fee')}</dt><dd>${usd(b.monthAfterFeeCents)}</dd>
        <dt>${tr("Whop's processing fee")}</dt><dd><bdi class="tnum" data-whop-fee>${esc(WHOP.processingFee)}</bdi></dd>
      </dl>
      <p class="small muted mo-bal__whopfee">${tr('Whop sets this fee and can change it.')}</p>
    </section>`;
  }
  // U9: Withdraw only where it can work. Whop not set up: "Set up Whop first to withdraw." with [Get paid with Whop] in its
  // place. Set up with nothing available: Withdraw is off, and the line beside it says why.
  function withdrawHTML(p, b) {
    if (!p.connected) return `<div class="mo-pay__cta"><p class="small muted" id="mo-wd-why">${tr('Set up Whop first to withdraw.')}</p>
      <button class="btn btn--gold" type="button" data-act="setup" aria-describedby="mo-wd-why">${tr('Get paid with Whop')}</button></div>`;
    if (!(b.availableCents > 0)) return `<div class="mo-pay__cta"><button class="btn btn--gold" type="button" data-act="withdraw" disabled aria-describedby="mo-wd-why">${icon('arrow-up-right')}<span>${tr('Withdraw')}</span></button>
      <p class="small muted" id="mo-wd-why">${tr('Nothing to withdraw yet.')}</p></div>`;
    return `<button class="btn btn--gold" type="button" data-act="withdraw">${icon('arrow-up-right')}<span>${tr('Withdraw')}</span></button>`;
  }
  function payoutsHTML(p, b) {
    const rows = p.list.map(x => { const [w, c] = PAYOUT_WORDS[x.status] || PAYOUT_WORDS.paid; return `<li class="mo-item">
        <div class="mo-item__main"><p class="mo-item__t">${usd(x.amountCents)}</p><p class="mo-item__s"><span class="tnum">${day(x.date)}</span> · <span>${tr('To your bank account')}</span></p></div>
        <div class="mo-item__tags"><span class="pill ${c}">${esc(w())}</span></div></li>`; }).join('');
    return `<section class="card mo-pay" data-mo-payouts aria-labelledby="mo-pay-h">
      <div class="mo-sec__head"><h2 class="mo-sec__h" id="mo-pay-h">${tr('Payouts')}</h2>${withdrawHTML(p, b)}</div>
      ${rows ? `<ul class="mo-list" role="list">${rows}</ul>` : `<p class="mo-empty">${icon('money')}<span>${tr('Your payouts from Whop show here.')}</span></p>`}
      <div class="mo-pay__method"><div><h3 class="mo-h3">${tr('Payout method')}</h3><p class="small muted">${tr("Set up and change it on Whop's secure screen.")}</p></div>
        <button class="btn btn--ghost btn--sm" type="button" data-act="payout-method">${tr("Open Whop's payout screen (Sample)")}</button></div>
      <p class="mo-fraud small">${icon('alert')}<span>${tr(M.FRAUD_LINE)}</span></p>
      <p class="mo-whopline small">${icon('shield')}<span>${tr(M.WHOP_LINE)}</span></p>
    </section>`;
  }
  function cardHTML(c, tx) {
    if (!c.card) {
      return `<section class="card mo-card" data-mo-card aria-labelledby="mo-card-h">
        <div class="mo-sec__head"><h2 class="mo-sec__h" id="mo-card-h">${tr('Get a Whop card')}</h2></div>
        <ol class="mo-steps" role="list"><li>${tr('Whop checks your ID')}</li><li>${tr('You apply for the card on Whop')}</li><li>${tr('Whop approves it')}</li></ol>
        <button class="btn btn--ghost" type="button" disabled aria-describedby="mo-card-why">${tr('Coming when Whop allows it')}</button>
        <p class="small muted" id="mo-card-why">${tr("Whop cards depend on your country and on Whop's approval. We'll switch this on when Whop confirms it for Meet Conroy sellers.")}</p>
      </section>`;
    }
    const k = c.card, frozen = k.status === 'frozen', pct = k.monthLimitCents ? Math.min(100, Math.round(k.spentThisMonthCents * 100 / k.monthLimitCents)) : 0;
    const rows = (tx.list || []).map(x => { const [w, cl] = TX_WORDS[x.status] || TX_WORDS.done; return `<li class="mo-item">
        <div class="mo-item__main"><p class="mo-item__t" translate="no">${nm(x.merchant)}</p><p class="mo-item__s">${day(x.date)}</p></div>
        <div class="mo-item__tags"><span class="mo-item__amt">${usd(x.amountCents)}</span><span class="pill ${cl}">${esc(w())}</span></div></li>`; }).join('');
    return `<section class="card mo-card" data-mo-card aria-labelledby="mo-card-h">
      <div class="mo-sec__head"><h2 class="mo-sec__h" id="mo-card-h">${tr('Whop card')}</h2>${c.sample ? `<span class="pill pill--caps">${tr('Sample')}</span>` : ''}</div>
      <div class="mo-face${frozen ? ' is-frozen' : ''}" role="img" aria-label="${tr('Whop card ending in {last4}, {status}', { last4: k.last4, status: frozen ? t('Frozen') : t('Active') })}">
        <span class="mo-face__brand">${tr('Whop card')}</span>
        <span class="mo-face__num tnum" translate="no">•••• ${esc(k.last4)}</span>
        <span class="mo-face__row"><span class="tnum" translate="no">${String(k.expMonth).padStart(2, '0')}/${String(k.expYear).slice(-2)}</span><span class="pill ${frozen ? 'pill--warn' : 'pill--success'}" data-card-status>${frozen ? tr('Frozen') : tr('Active')}</span></span>
      </div>
      <p class="mo-spent">${tr('Spent this month')} <strong>${usd(k.spentThisMonthCents)}</strong> ${tr('of')} ${usd(k.monthLimitCents)}</p>
      <div class="mo-meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${tr('Spent this month')}"><span style="width:${pct}%"></span></div>
      <div class="mo-card__act">
        <button class="btn btn--ghost btn--sm" type="button" data-act="${frozen ? 'unfreeze' : 'freeze'}">${icon(frozen ? 'refresh' : 'lock')}<span>${frozen ? tr('Unfreeze card') : tr('Freeze card')}</span></button>
        <button class="btn btn--quiet btn--sm" type="button" data-act="card-details">${icon('eye')}<span>${tr('Show card details')}</span></button>
      </div>
      <h3 class="mo-h3">${tr('Card payments')}</h3>
      ${rows ? `<ul class="mo-list" role="list">${rows}</ul>` : `<p class="mo-empty">${tr('No card payments yet.')}</p>`}
    </section>`;
  }
  function refundsHTML() {
    const all = M.listSales({ bizId: biz.id, limit: 500 }), list = all.filter(s => s.dispute || s.refundedCents > 0);
    // U16: the newest sales that can be refunded, each with [Refund], right here (Money is already open)
    const can = all.filter(s => (s.status === 'paid' || s.status === 'part-refunded') && !(s.dispute && s.dispute.state === 'open')).slice(0, 3);
    const canRows = can.map(s => `<li class="mo-item" data-sale="${esc(s.id)}">
        <div class="mo-item__main"><p class="mo-item__t">${nm(s.buyer)} <span class="mo-item__amt">${usd(s.totalCents)}</span></p>
          <p class="mo-item__s"><span class="tnum">${day(s.paidAt.slice(0, 10))}</span>${s.refundedCents ? ` · <span>${tr('Refunded {amount}', { amount: M.fmtUSD(s.refundedCents) })}</span>` : ''}</p></div>
        <div class="mo-item__act"><button class="btn btn--ghost btn--sm" type="button" data-sl="refund">${tr('Refund')}</button></div>
      </li>`).join('');
    const rows = list.map(s => {
      const open = s.dispute && s.dispute.state === 'open';
      const word = s.dispute ? (s.dispute.state === 'open' ? t('Disputed') : s.dispute.state === 'sent' ? t('Your side was sent (Sample)') : t('Accepted (Sample)'))
        : s.status === 'refunded' ? t('Refunded (Sample)') : t('Part refunded (Sample)');
      return `<li class="mo-item" data-sale="${esc(s.id)}">
        <div class="mo-item__main"><p class="mo-item__t">${nm(s.buyer)} <span class="mo-item__amt">${usd(s.totalCents)}</span></p>
          ${open ? `<p class="mo-item__warn">${icon('alert')}<span>${tr("The buyer's bank is asking about this sale. Answer by {date}.", { date: fmtDate(s.dispute.answerBy, { day: 'numeric', month: 'short' }) })}</span></p>`
            : s.refundedCents ? `<p class="mo-item__s">${tr('Refunded {amount}', { amount: M.fmtUSD(s.refundedCents) })}</p>` : ''}</div>
        <div class="mo-item__tags"><span class="pill ${open ? 'pill--danger' : 'pill--quiet'}">${esc(word)}</span></div>
        ${open ? `<div class="mo-item__act"><button class="btn btn--ghost btn--sm" type="button" data-sl="dispute-send">${tr('Send your side')}</button>
          <button class="btn btn--quiet btn--sm" type="button" data-sl="dispute-accept">${tr('Accept it')}</button></div>` : ''}
      </li>`;
    }).join('');
    return `<section class="card mo-ref" data-mo-refunds aria-labelledby="mo-ref-h">
      <div class="mo-sec__head"><h2 class="mo-sec__h" id="mo-ref-h">${tr('Refunds and disputes')}</h2></div>
      ${rows ? `<ul class="mo-list" role="list">${rows}</ul>` : `<p class="mo-empty">${tr('No refunds or disputes.')}</p>`}
      ${can.length ? `<h3 class="mo-h3" id="mo-ref-can-h">${tr('Refund a sale')}</h3>
        <ul class="mo-list" role="list" aria-labelledby="mo-ref-can-h">${canRows}</ul>
        ${all.length > can.length ? `<button class="btn btn--quiet btn--sm mo-more" type="button" data-act="to-sales">${tr('Show all {n} sales', { n: all.length })}</button>` : ''}` : ''}
      <p class="small muted">${tr('Whop emails the buyer about the refund.')}</p>
    </section>`;
  }
  function renderLocked() {
    unbinds.locked.splice(0).forEach(f => { try { f(); } catch (e) {} });
    const p = panels.locked, st = M.lockState();
    if (!st.unlocked) { p.innerHTML = lockHTML(); return; }
    const b = M.balance(), po = M.payouts(), c = M.card(), tx = M.cardTransactions({ limit: 10 });
    if (!b.ok || !po.ok || !c.ok) { p.innerHTML = lockHTML(); return; }
    p.innerHTML = `
      <div class="mo-open"><p class="mo-open__t" role="status" tabindex="-1">${icon('check-circle')}<span>${tr('Unlocked. Locks after 2 minutes without use.')}</span></p>
        <button class="btn btn--quiet btn--sm" type="button" data-act="lock-now">${icon('lock')}<span>${tr('Lock now')}</span></button></div>
      ${st.how === 'none' ? `<p class="mo-warn">${icon('alert')}<span>${tr('No code on this device.')}</span><a class="btn btn--ghost btn--sm" href="#account">${tr('Set one')}</a></p>` : ''}
      <div class="mo-grid">${balanceHTML(b)}${payoutsHTML(po, b)}${cardHTML(c, tx)}${refundsHTML()}</div>`;
  }

  /* ---------------------------------------------------------------- More from Whop */
  function renderMore() {
    panels.more.innerHTML = `
      <p class="mo-more__lead">${tr('Everything else Whop does for sellers, and where it stands in Meet Conroy.')}</p>
      ${Object.keys(MORE).map(k => { const [w, pw, c] = MORE_STATUS[k]; return `<section class="mo-sec" aria-labelledby="mo-more-${k}">
        <div class="mo-sec__head"><h2 class="mo-sec__h" id="mo-more-${k}">${tr(w)}</h2></div>
        <ul class="mo-list mo-list--more" role="list">${MORE[k].map((name, i) => `<li><button class="list-row mo-more__row" type="button" data-more="${k}:${i}">
          <span class="list-row__body"><span class="list-row__title">${tr(name)}</span></span><span class="pill ${c}">${tr(pw)}</span>${icon('chevron-right', { cls: 'mo-chev' })}</button></li>`).join('')}</ul>
      </section>`; }).join('')}
      <p class="mo-whopline small">${icon('shield')}<span>${tr(M.WHOP_LINE)}</span></p>`;
  }

  /* ---------------------------------------------------------------- tabs (kept in the hash) */
  const tabEls = [...root.querySelectorAll('[role="tab"]')];
  const selectTab = wireTabs($('.mo-tabs'), {
    onChange: el => {
      tab = el.dataset.tab; root.dataset.tab = tab;
      try { history.replaceState(history.state, '', `#money${tab === 'paid' ? '' : `?tab=${tab}`}`); } catch (e) {}
    },
  });
  // RTL: the arrows follow reading order (ui.wireTabs counts left to right)
  $('.mo-tabs').addEventListener('keydown', e => {
    if (document.documentElement.dir !== 'rtl' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const i = tabEls.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const n = tabEls.length, to = e.key === 'ArrowLeft' ? (i + 1) % n : (i - 1 + n) % n;
    selectTab(to, true);
  }, { capture: true, signal: ctx.signal });
  $('#mo-t-locked').addEventListener('click', () => { if (!M.lockState().unlocked) unlock(); }, sig);

  /* ---------------------------------------------------------------- the lock */
  // show: false when a sheet follows (a refund or a dispute from the sales list): the tab stays where the person is
  async function unlock(reason = '', { show = true } = {}) {
    const ok = await M.unlockMoney({ reason });
    if (!root.isConnected) return false;
    if (ok) { renderLocked(); if (show) { if (tab !== 'locked') selectTab(TABS.indexOf('locked')); panels.locked.querySelector('.mo-open__t')?.focus?.(); } }
    return ok;
  }
  document.addEventListener('mc:money', e => {
    if (!root.isConnected) return;
    const d = e.detail || {};
    if (d.setUp) { renderSetup(); renderPaid(); renderLocked(); return; }
    renderLocked();
    if (d.unlocked === false) announce(t('Money locked'));
  }, sig);
  const touch = () => M.touchMoney();
  ['pointerdown', 'keydown', 'input'].forEach(ev => document.addEventListener(ev, touch, { capture: true, passive: true, signal: ctx.signal }));
  window.addEventListener('scroll', touch, { passive: true, signal: ctx.signal });
  ctx.onCleanup(() => { M.lockMoney('leave'); unbinds.paid.concat(unbinds.locked).forEach(f => { try { f(); } catch (e) {} }); });

  /* ---------------------------------------------------------------- sheets */
  const lockedNow = () => { toast(t('Money locked. Unlock it to carry on.'), { icon: 'lock' }); };
  function linkSalesSheet(l) {
    const list = M.listSales({ bizId: biz.id, limit: 500 }).filter(s => (l.fromStore ? !s.linkId && s.items[0] && s.items[0].title === l.title : s.linkId === l.id));
    const body = list.length ? `<ul class="mo-list" role="list">${list.map(s => `<li class="mo-item"><div class="mo-item__main"><p class="mo-item__t">${nm(s.buyer)} <span class="mo-item__amt">${usd(s.totalCents)}</span></p>
        <p class="mo-item__s"><span class="tnum">${day(s.paidAt.slice(0, 10))}</span> · <span>${tr(M.STATUS_WORDS[s.status] || 'Paid')}</span></p></div></li>`).join('')}</ul>`
      : `<p class="mo-empty">${tr('No sales with this link yet.')}</p>`;
    M.isolateTitle(openSheet({ title: l.title, eyebrow: t('Sales with this link'), body, size: 'sm', className: 'mo-sheet' }), l.title);
  }
  async function stopLinkFlow(l) {
    const ok = await M.confirmSheet({ title: t('Stop this link?'), eyebrow: t('Payment link'), body: `<p>${tr('People who open it can no longer pay. Sales made with it stay.')}</p><p class="small muted">${nm(l.title)}</p>`,
      confirm: t('Stop the link'), cancel: t('Keep it'), danger: true });
    if (!ok) return;
    if (M.stopLink(l.id, { bizId: biz.id })) { toast(t('Link stopped.'), { tone: 'success', icon: 'check' }); renderPaid(); }
    else toast(t("That didn't work. Try again."), { tone: 'warn' });
  }
  function linkMoreSheet(l) {
    const body = `<p class="mo-soonrow"><span>${tr('Pause the link')}</span><span class="pill pill--quiet">${tr(M.soonWords)}</span></p>
      <p class="small muted">${tr('Stopping a link is for good.')}</p>`;
    const foot = `<button class="btn btn--danger btn--block" type="button" data-stop>${icon('close')}<span>${tr('Stop this link')}</span></button>
      <button class="btn btn--quiet btn--block" type="button" data-sheet-close>${tr('Close')}</button>`;
    const s = openSheet({ title: l.title, eyebrow: t('Payment link'), body, foot, size: 'sm', className: 'mo-sheet' });
    M.isolateTitle(s, l.title);
    s.foot.querySelector('[data-stop]').addEventListener('click', () => { s.close('stop'); stopLinkFlow(l); });
  }
  async function makeSaleReceipt(sale) {
    const ok = await M.confirmSheet({ title: t('Make a receipt for this sale?'), eyebrow: t('Receipts'),
      body: `<p>${nm(sale.buyer)} · ${usd(sale.totalCents)}</p><p class="small muted">${tr('Paid by card through Whop. You can download it or send it from your phone.')}</p>`,
      confirm: t('Make the receipt'), cancel: t('Not now') });
    if (!ok) return;
    const r = M.receiptsForSales([sale.id], { bizId: biz.id });
    if (!r.ok) { toast(t(r.message), { tone: 'warn', icon: 'alert' }); return; }
    const id = r.receipts[0].id;
    renderPaid();
    toast(t('Receipt {id} is ready.', { id }), { tone: 'success', icon: 'check', action: { label: t('Open'), onClick: () => M.openReceipt(id) } });
  }
  async function refundFlow(sale) {
    if (!M.lockState().unlocked) { const ok = await unlock('Type your code to refund this sale.', { show: false }); if (!ok) return; }
    const left = sale.totalCents - (sale.refundedCents || 0);
    const body = document.createElement('form');
    body.className = 'mo-refund'; body.noValidate = true; body.id = 'mo-rf-form';
    body.innerHTML = `
      <p>${nm(sale.buyer)} · ${usd(sale.totalCents)}${sale.refundedCents ? ` · <span>${tr('Refunded {amount}', { amount: M.fmtUSD(sale.refundedCents) })}</span>` : ''}</p>
      <div class="seg mo-seg" role="radiogroup" aria-label="${tr('How much')}">
        <button type="button" role="radio" data-rf="all" aria-checked="true" tabindex="0">${tr('Refund all')}</button>
        <button type="button" role="radio" data-rf="part" aria-checked="false" tabindex="-1">${tr('Refund part')}</button></div>
      <div class="field" data-rf-amount hidden><label class="label" for="mo-rf-amt">${tr('Amount (US$)')}</label>
        <input class="input input--num" id="mo-rf-amt" inputmode="decimal" autocomplete="off" aria-describedby="mo-rf-amt-h mo-rf-amt-e">
        <p class="hint" id="mo-rf-amt-h">${tr('Up to {left}', { left: M.fmtUSD(left) })}</p><p class="mo-err" id="mo-rf-amt-e" role="status" aria-live="polite"></p></div>
      <div class="field"><label class="label" for="mo-rf-why">${tr('Reason (optional)')}</label>
        <textarea class="textarea" id="mo-rf-why" rows="2" maxlength="200" translate="no"></textarea></div>
      <p class="small muted">${tr('Whop emails the buyer about the refund.')}</p>
      <p class="mo-whopline small">${icon('shield')}<span>${tr(M.WHOP_LINE)}</span></p>`;
    const foot = `<button class="btn btn--danger btn--lg btn--block" type="submit" form="mo-rf-form" data-go aria-describedby="mo-rf-amt-e">${tr('Refund {amount}', { amount: M.fmtUSD(left) })}</button>
      <button class="btn btn--quiet btn--block" type="button" data-sheet-close>${tr('Keep the sale')}</button>`;
    const s = M.guardSheet(openSheet({ title: t('Refund this sale'), eyebrow: sample ? t('Payments by Whop · Sample') : t('Payments by Whop'), body, foot, size: 'sm', className: 'mo-sheet' }));
    let part = false;
    const go = s.foot.querySelector('[data-go]'), amtIn = body.querySelector('#mo-rf-amt'), err = body.querySelector('#mo-rf-amt-e');
    // js/amount.js reads it: "4,5" is US$4.50 (it was read as US$45.00), F4
    const amount = () => { if (!part) return left; const r = M.parseAmount(amtIn.value); return r.ok ? r.cents : NaN; };
    // U11: the button only ever names an amount that can be refunded; otherwise it says "Refund", is off, and the line
    // under the field says why ("You can refund up to US$20.00."). A half-typed "12." is not called wrong while the person
    // is still typing; once they leave the field it is.
    let typing = false;
    const why = () => {
      if (!part) return '';
      const raw = amtIn.value.trim(), a = amount();
      if (!raw) return '';
      if (!Number.isFinite(a)) return typing && /[.,]$/.test(raw) ? '' : t(M.AMOUNT_FORMAT_MESSAGE);
      if (a > left) return t('You can refund up to {left}.', { left: M.fmtUSD(left) });
      if (a < 1) return t('Use an amount from US$0.01 up to {left}.', { left: M.fmtUSD(left) });
      return '';
    };
    const label = () => {
      const a = amount(), fine = Number.isFinite(a) && a >= 1 && a <= left, msg = why();
      go.textContent = fine ? t('Refund {amount}', { amount: M.fmtUSD(a) }) : t('Refund');
      go.disabled = !fine;
      err.textContent = msg;
      if (msg) amtIn.setAttribute('aria-invalid', 'true'); else amtIn.removeAttribute('aria-invalid');
    };
    const segs = [...body.querySelectorAll('[data-rf]')];
    const pick = b => { part = b.dataset.rf === 'part'; segs.forEach(x => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); body.querySelector('[data-rf-amount]').hidden = !part; if (part) amtIn.focus(); label(); };
    segs.forEach((b, i) => { b.addEventListener('click', () => pick(b)); b.addEventListener('keydown', e => { const rtl = document.documentElement.dir === 'rtl'; const d = { ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = segs[(i + d + segs.length) % segs.length]; n.focus(); pick(n); }); });
    amtIn.addEventListener('input', () => { typing = true; label(); });
    amtIn.addEventListener('change', () => { typing = false; label(); });
    body.addEventListener('submit', e => {
      e.preventDefault();
      const a = amount();
      if (!Number.isFinite(a) || a < 1 || a > left) { err.textContent = part && amtIn.value.trim() && !Number.isFinite(a) ? t(M.AMOUNT_FORMAT_MESSAGE) : t('Use an amount from US$0.01 up to {left}.', { left: M.fmtUSD(left) }); amtIn.setAttribute('aria-invalid', 'true'); amtIn.focus(); return; }
      const r = M.refund(sale.id, { amountCents: part ? a : null, reason: body.querySelector('#mo-rf-why').value });
      if (!r.ok) { if (r.error === 'locked') { s.close('locked'); lockedNow(); return; } err.textContent = t(r.message || "That didn't work. Try again.", r.vars || {}); return; }
      s.close('done');
      const word = r.sale.status === 'refunded' ? t('Refunded (Sample).') : t('Part refunded (Sample).');
      toast(word, { tone: 'success', icon: 'check' }); announce(word);
      renderPaid(); renderLocked();
    });
  }
  async function disputeFlow(sale, accept) {
    if (!M.lockState().unlocked) { const ok = await unlock('Type your code to answer this dispute.', { show: false }); if (!ok) return; }
    if (accept) {
      const ok = await M.confirmSheet({ title: t('Accept this dispute?'), eyebrow: t('Payments by Whop'), body: `<p>${tr('The money stays with the buyer.')}</p><p class="small muted">${nm(sale.buyer)} · ${usd(sale.totalCents)}</p>`,
        confirm: t('Accept it'), cancel: t('Not now'), danger: true, guard: true });
      if (!ok) return;
      const r = M.answerDispute(sale.id, { accept: true });
      if (!r.ok) { if (r.error === 'locked') lockedNow(); else toast(t(r.message), { tone: 'warn' }); return; }
      toast(t('Dispute accepted (Sample).'), { tone: 'success', icon: 'check' }); renderPaid(); renderLocked();
      return;
    }
    const body = document.createElement('form');
    body.className = 'mo-dispute'; body.noValidate = true; body.id = 'mo-dp-form';
    body.innerHTML = `
      <p>${tr("The buyer's bank is asking about this sale. Answer by {date}.", { date: fmtDate(sale.dispute.answerBy, { day: 'numeric', month: 'short' }) })}</p>
      <p class="small muted">${nm(sale.buyer)} · ${usd(sale.totalCents)}</p>
      <div class="field"><label class="label" for="mo-dp-text">${tr('What happened, in your own words')}</label>
        <textarea class="textarea" id="mo-dp-text" rows="5" maxlength="2000" translate="no" aria-describedby="mo-dp-e"></textarea>
        <p class="mo-err" id="mo-dp-e" role="status" aria-live="polite"></p></div>
      <p class="mo-soonrow"><span>${tr('Adding photos')}</span><span class="pill pill--gold">${tr('Coming next')}</span></p>`;
    const foot = `<button class="btn btn--gold btn--lg btn--block" type="submit" form="mo-dp-form">${tr('Send your side (Sample)')}</button>
      <button class="btn btn--quiet btn--block" type="button" data-sheet-close>${tr('Not now')}</button>`;
    const s = M.guardSheet(openSheet({ title: t('Send your side'), eyebrow: t('Payments by Whop'), body, foot, size: 'sm', className: 'mo-sheet', initialFocus: '#mo-dp-text' }));
    body.addEventListener('submit', e => {
      e.preventDefault();
      const r = M.answerDispute(sale.id, { text: body.querySelector('#mo-dp-text').value });
      if (!r.ok) { if (r.error === 'locked') { s.close('locked'); lockedNow(); return; } body.querySelector('#mo-dp-e').textContent = t(r.message); return; }
      s.close('done'); toast(t('Your side was sent (Sample).'), { tone: 'success', icon: 'check' }); renderPaid(); renderLocked();
    });
  }
  function withdrawFlow() {
    const b = M.balance(); if (!b.ok) { lockedNow(); return; }
    if (!M.whopReady(biz.id)) { toast(t('Set up Whop first to withdraw.'), { icon: 'info' }); return; }            // U9
    if (!(b.availableCents > 0)) { toast(t('Nothing to withdraw yet.'), { icon: 'info' }); return; }
    const body = document.createElement('form');
    body.className = 'mo-withdraw'; body.noValidate = true; body.id = 'mo-wd-form';
    body.innerHTML = `
      <div class="field"><label class="label" for="mo-wd-amt">${tr('Amount (US$)')}</label>
        <div class="input-wrap mo-money"><span class="mo-money__cur" aria-hidden="true"><bdi>US$</bdi></span><input class="input input--num" id="mo-wd-amt" inputmode="decimal" autocomplete="off" value="${esc((b.availableCents / 100).toFixed(2))}" aria-describedby="mo-wd-h mo-wd-e"></div>
        <p class="hint" id="mo-wd-h">${tr('Up to {max}', { max: M.fmtUSD(b.availableCents) })}</p><p class="mo-err" id="mo-wd-e" role="status" aria-live="polite"></p></div>
      <p>${tr('Whop shows its fee and when it arrives before you confirm.')}</p>
      <p class="mo-soonrow"><span>${tr('Instant payout')}</span><span class="pill pill--quiet">${tr(M.soonWords)}</span></p>
      <p class="mo-fraud small">${icon('alert')}<span>${tr(M.FRAUD_LINE)}</span></p>
      <p class="mo-whopline small">${icon('shield')}<span>${tr(M.WHOP_LINE)}</span></p>`;
    const foot = `<button class="btn btn--gold btn--lg btn--block" type="submit" form="mo-wd-form" data-wd-go></button>
      <button class="btn btn--quiet btn--block" type="button" data-sheet-close>${tr('Not now')}</button>`;
    const s = M.guardSheet(openSheet({ title: t('Withdraw'), eyebrow: t('Payouts by Whop'), body, foot, size: 'sm', className: 'mo-sheet', initialFocus: '#mo-wd-amt' }));
    // the amount as read is on the button (as Refund does), so "1,50" is plainly US$1.50 before anyone confirms (F4)
    const amtIn = body.querySelector('#mo-wd-amt'), go = s.foot.querySelector('[data-wd-go]');
    const read = () => { const r = M.parseAmount(amtIn.value); return r.ok ? r.cents : NaN; };
    const label = () => { const c = read(); go.textContent = Number.isFinite(c) && c > 0 ? t('Withdraw {amount} (Sample)', { amount: M.fmtUSD(c) }) : t('Continue to Whop (Sample)'); };
    label();
    amtIn.addEventListener('input', () => { body.querySelector('#mo-wd-e').textContent = ''; amtIn.removeAttribute('aria-invalid'); label(); });
    body.addEventListener('submit', e => {
      e.preventDefault();
      const cents = read();
      if (amtIn.value.trim() && !Number.isFinite(cents)) { body.querySelector('#mo-wd-e').textContent = t(M.AMOUNT_FORMAT_MESSAGE); amtIn.setAttribute('aria-invalid', 'true'); amtIn.focus(); return; }
      const r = M.withdraw({ amountCents: cents });
      if (!r.ok) { if (r.error === 'locked') { s.close('locked'); lockedNow(); return; } body.querySelector('#mo-wd-e').textContent = t(r.message, r.vars || {}); return; }
      s.close('done'); toast(t('Sample: nothing was paid out.'), { icon: 'info' });
    });
  }
  async function freezeFlow(freeze) {
    const ok = await M.confirmSheet(freeze
      ? { title: t('Freeze your Whop card?'), eyebrow: t('Whop card'), body: `<p>${tr('Payments with it stop until you unfreeze it.')}</p>`, confirm: t('Freeze card'), cancel: t('Keep it on'), icon: 'lock', guard: true }
      : { title: t('Unfreeze your Whop card?'), eyebrow: t('Whop card'), body: `<p>${tr('You can pay with it again.')}</p>`, confirm: t('Unfreeze card'), cancel: t('Keep it frozen'), icon: 'refresh', guard: true });
    if (!ok) return;
    const r = M.setCardFrozen(freeze);
    if (!r.ok) { if (r.error === 'locked') lockedNow(); return; }
    const msg = freeze ? t('Card frozen (Sample).') : t('Card unfrozen (Sample).');
    toast(msg, { tone: 'success', icon: 'check' }); announce(msg); renderLocked();
  }
  function cardDetailsSheet() {
    const c = M.card(); if (!c.ok) { lockedNow(); return; }
    M.guardSheet(openSheet({ title: t('Card details'), eyebrow: t('Whop card'), size: 'sm', className: 'mo-sheet',
      body: `<p>${tr("In the real app, your full card number shows only on Whop's own secure screen, never in Meet Conroy. Meet Conroy never sees it.")}</p>
        ${c.card ? `<p class="mo-face__num tnum" translate="no">•••• ${esc(c.card.last4)}</p>` : ''}`,
      foot: `<button class="btn btn--solid btn--block" type="button" data-sheet-close>${tr('Got it')}</button>` }));
  }
  function todaySheet() {
    const sales = M.listSales({ bizId: biz.id, day: today, limit: 500 });
    if (!sales.length) { toast(t('No sales through Whop today.'), { icon: 'info' }); return; }
    const body = document.createElement('div');
    body.className = 'mo-today';
    body.innerHTML = `
      <fieldset class="mo-today__list"><legend class="label">${tr("Today's sales")}</legend>
        ${sales.map(s => { const can = !s.receiptId && s.status !== 'waiting' && s.status !== 'refunded'; return `<label class="mo-check${can ? '' : ' is-off'}">
          <input type="checkbox" value="${esc(s.id)}" data-buyer="${esc(s.buyer.toLowerCase())}" ${can ? 'checked' : 'disabled'}>
          <span class="mo-check__box" aria-hidden="true">${icon('check', { stroke: 3 })}</span>
          <span class="mo-check__t">${nm(s.buyer)} · ${usd(s.totalCents)}
            ${s.receiptId ? `<span class="pill pill--quiet">${tr('Has {id}', { id: s.receiptId })}</span>` : s.status === 'waiting' ? `<span class="pill pill--warn">${tr('Waiting')}</span>` : ''}</span></label>`; }).join('')}
      </fieldset>
      <div class="field"><span class="label" id="mo-td-how">${tr('How many receipts')}</span>
        <div class="mo-radios" role="radiogroup" aria-labelledby="mo-td-how">
          <label class="mo-radio"><input type="radio" name="mo-td" value="each" checked><span>${tr('One receipt for each sale')}</span></label>
          <label class="mo-radio"><input type="radio" name="mo-td" value="all" data-all><span>${tr('One receipt for all of them')}</span></label>
        </div>
        <p class="hint" data-td-hint hidden>${tr('Different buyers: one receipt each.')}</p></div>
      <div class="mo-today__done" data-td-done hidden></div>`;
    const foot = `<button class="btn btn--gold btn--lg btn--block" type="button" data-td-make>${icon('receipt')}<span>${tr('Make receipts')}</span></button>
      <button class="btn btn--quiet btn--block" type="button" data-sheet-close>${tr('Not now')}</button>`;
    const s = openSheet({ title: t("Receipts for today's sales"), eyebrow: sample ? t('Receipts · Sample') : t('Receipts'), body, foot, size: 'md', className: 'mo-sheet' });
    const boxes = [...body.querySelectorAll('input[type=checkbox]')], allR = body.querySelector('[data-all]'), eachR = body.querySelector('input[value=each]');
    const make = s.foot.querySelector('[data-td-make]');
    const sync = () => {
      const on = boxes.filter(b => b.checked), buyers = new Set(on.map(b => b.dataset.buyer));
      const same = on.length > 1 && buyers.size === 1;
      allR.disabled = !same; if (!same && allR.checked) eachR.checked = true;
      body.querySelector('[data-td-hint]').hidden = !(on.length > 1 && buyers.size > 1);
      make.disabled = !on.length;
    };
    boxes.forEach(b => b.addEventListener('change', sync)); sync();
    let unbind = null;
    make.addEventListener('click', () => {
      const ids = boxes.filter(b => b.checked).map(b => b.value);
      const r = M.receiptsForSales(ids, { combine: allR.checked && !allR.disabled, bizId: biz.id });
      if (!r.ok) { toast(t(r.message), { tone: 'warn', icon: 'alert' }); return; }
      const made = r.receipts.map(x => x.id), done = body.querySelector('[data-td-done]');
      body.querySelectorAll('fieldset, .field').forEach(n => { n.hidden = true; });
      done.hidden = false;
      // U14: every new receipt can go straight to its buyer (WhatsApp, Email, the phone's Share); the one file holds them all
      done.innerHTML = `<p class="mo-today__ok">${icon('check-circle')}<span>${made.length === 1 ? tr('Made {id}.', { id: made[0] }) : tr('Made {n} receipts: {ids}.', { n: made.length, ids: made.join(', ') })}</span></p>
        ${made.length === 1 ? dlButton({ label: t('Download PDF'), variant: 'gold', size: 'lg', block: true, attrs: 'data-td-all' }) : dlButton({ label: t('Save all receipts in one file'), format: 'ZIP', variant: 'gold', size: 'lg', block: true, attrs: 'data-td-all' })}
        <ul class="mo-list mo-today__rcpts" role="list">${r.receipts.map(x => `<li class="mo-today__rc" data-rcpt="${esc(x.id)}">
          <p class="mo-today__rc-t"><span class="tnum" translate="no">${esc(x.id)}</span> · ${nm(x.buyer)} · <span class="mo-item__amt"><bdi class="tnum">${esc(M.fmtIn(x.totalCents, x.currency))}</bdi></span></p>
          <div class="mo-today__rc-act" role="group" aria-label="${tr('Send or download {id}', { id: x.id })}">
            <button class="btn btn--ghost btn--sm" type="button" data-rc="whatsapp">${icon('message-share')}<span>${tr('WhatsApp')}</span></button>
            <button class="btn btn--ghost btn--sm" type="button" data-rc="email">${icon('mail')}<span>${tr('Email')}</span></button>
            <button class="btn btn--ghost btn--sm" type="button" data-rc="device">${icon('share')}<span>${tr('Share')}</span></button>
          </div></li>`).join('')}</ul>
        <p class="small muted">${tr('It goes from your phone. Meet Conroy never sends it for you.')}</p>`;
      s.foot.innerHTML = `<button class="btn btn--quiet btn--block" type="button" data-sheet-close>${tr('Done')}</button>`;
      done.addEventListener('click', ev => { const b = ev.target.closest('[data-rc]'); if (b) M.shareReceipt(b.closest('[data-rcpt]').dataset.rcpt, b.dataset.rc, { bizId: biz.id }); });
      const dl = done.querySelector('[data-td-all]');
      unbind = bindDownload(dl, () => (made.length === 1 ? M.receiptFile(made[0], { bizId: biz.id }) : M.receiptsZip(made, { bizId: biz.id })), { name: made.length === 1 ? `${t('Receipt')} ${made[0]}` : t("Today's receipts") });
      dl.focus();
      announce(t('Receipts ready.'));
      renderPaid();
    });
    s.closed.then(() => { if (unbind) unbind(); });
  }
  function promoSheet() {
    const links = M.listLinks({ bizId: biz.id }).filter(l => l.status === 'active');
    const body = document.createElement('form');
    body.className = 'mo-promo-form'; body.noValidate = true; body.id = 'mo-pr-form';
    body.innerHTML = `
      <div class="field"><label class="label" for="mo-pr-code">${tr('The code')}</label>
        <input class="input mo-code-in" id="mo-pr-code" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="mo-pr-code-h mo-pr-code-e" translate="no">
        <p class="hint" id="mo-pr-code-h">${tr('3 to 20 letters or numbers, like WELCOME10.')}</p><p class="mo-err" id="mo-pr-code-e" role="status" aria-live="polite"></p></div>
      <div class="field"><span class="label" id="mo-pr-kind-l">${tr('Discount')}</span>
        <div class="seg mo-seg" role="radiogroup" aria-labelledby="mo-pr-kind-l">
          <button type="button" role="radio" data-kind="pct" aria-checked="true" tabindex="0">${tr('Percent off')}</button>
          <button type="button" role="radio" data-kind="amt" aria-checked="false" tabindex="-1">${tr('Amount off')}</button></div></div>
      <div class="field"><label class="label" for="mo-pr-amount" data-amt-l>${tr('Percent (1 to 90)')}</label>
        <input class="input input--num" id="mo-pr-amount" inputmode="decimal" autocomplete="off" aria-describedby="mo-pr-amount-e">
        <p class="mo-err" id="mo-pr-amount-e" role="status" aria-live="polite"></p></div>
      <div class="field"><label class="label" for="mo-pr-for">${tr('Only for')}</label>
        <select class="input" id="mo-pr-for"><option value="">${tr('All your links')}</option>${links.map(l => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('')}</select></div>
      <div class="field"><label class="label" for="mo-pr-ends">${tr('Ends on (optional)')}</label>
        <input class="input" id="mo-pr-ends" type="date" aria-describedby="mo-pr-ends-e"><p class="mo-err" id="mo-pr-ends-e" role="status" aria-live="polite"></p></div>
      <div data-leave-wrap></div>
      <p class="small muted">${tr('A code never takes a price below US$9.')}</p>`;
    const foot = `<button class="btn btn--gold btn--lg btn--block" type="submit" form="mo-pr-form">${tr('Make the code')}</button>`;
    const s = openSheet({ title: t('New promo code'), eyebrow: t('Payments by Whop'), body, foot, size: 'sm', className: 'mo-sheet', initialFocus: '#mo-pr-code' });
    let kind = 'pct';
    const segs = [...body.querySelectorAll('[data-kind]')];
    const pick = b => { kind = b.dataset.kind; segs.forEach(x => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); body.querySelector('[data-amt-l]').textContent = kind === 'pct' ? t('Percent (1 to 90)') : t('Amount (US$)'); };
    segs.forEach((b, i) => { b.addEventListener('click', () => pick(b)); b.addEventListener('keydown', e => { const rtl = document.documentElement.dir === 'rtl'; const d = { ArrowRight: rtl ? -1 : 1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = segs[(i + d + segs.length) % segs.length]; n.focus(); pick(n); }); });
    // a code that would take some items below US$9: ask to leave them out (ticked), not fail on submit (U5, F3)
    const amtIn = body.querySelector('#mo-pr-amount'), forIn = body.querySelector('#mo-pr-for'), wrap = body.querySelector('[data-leave-wrap]');
    let keep = [];
    const offNow = () => { const pa = M.parseAmount(String(amtIn.value).trim().replace(/\s*%$/, '')); return pa.ok ? (kind === 'pct' ? { percentOff: pa.cents / 100 } : { amountOffCents: pa.cents }) : null; };
    const leaveNow = () => { const o = offNow(); return o && !forIn.value && !(o.percentOff != null && (o.percentOff < 1 || o.percentOff > 90 || o.percentOff % 1)) ? M.promoBelow({ ...o, bizId: biz.id }) : []; };
    const paintLeave = () => {
      const below = leaveNow();
      wrap.innerHTML = !below.length ? '' : `<fieldset class="mo-leave"><legend class="label">${tr('Below US$9')}</legend>
        <p class="small">${below.length === 1 ? tr('This code would take {title} below US$9. Leave it out?', { title: below[0].title }) : tr('This code would take these below US$9. Leave them out?')}</p>
        ${below.map(i => `<label class="mo-check"><input type="checkbox" name="leave" value="${esc(i.id)}"${keep.includes(i.id) ? '' : ' checked'}><span class="mo-check__box" aria-hidden="true">${icon('check', { stroke: 3 })}</span>
          <span class="mo-check__t">${tr('Leave out {title}', { title: `${i.title} · ${M.fmtUSD(i.priceCents)}` })}</span></label>`).join('')}</fieldset>`;
    };
    wrap.addEventListener('change', () => { keep = [...wrap.querySelectorAll('input[name="leave"]')].filter(b => !b.checked).map(b => b.value); });
    amtIn.addEventListener('input', paintLeave); forIn.addEventListener('change', paintLeave);
    segs.forEach(b => { b.addEventListener('click', paintLeave); b.addEventListener('keydown', () => setTimeout(paintLeave)); });
    const codeIn = body.querySelector('#mo-pr-code');
    codeIn.addEventListener('input', () => { const p = codeIn.selectionStart; codeIn.value = codeIn.value.toUpperCase(); try { codeIn.setSelectionRange(p, p); } catch (e) {} });
    body.addEventListener('submit', e => {
      e.preventDefault();
      ['code', 'amount', 'ends'].forEach(k => { body.querySelector(`#mo-pr-${k}-e`).textContent = ''; body.querySelector(`#mo-pr-${k}`).removeAttribute('aria-invalid'); });
      const raw = String(body.querySelector('#mo-pr-amount').value).trim().replace(/\s*%$/, '');
      const pa = M.parseAmount(raw), num = pa.ok ? pa.cents / 100 : NaN;          // "12,50" is 12.50 (F4)
      const r = M.makePromo({ code: codeIn.value, percentOff: kind === 'pct' ? (Number.isFinite(num) ? num : -1) : null, amountOffCents: kind === 'amt' ? (Number.isFinite(num) ? Math.round(num * 100) : -1) : null,
        endsOn: body.querySelector('#mo-pr-ends').value || null, appliesTo: body.querySelector('#mo-pr-for').value || null,
        leaveOut: [...wrap.querySelectorAll('input[name="leave"]:checked')].map(b => b.value), bizId: biz.id });
      if (!r.ok) {
        const f = r.field || 'code', el = body.querySelector(`#mo-pr-${f}`);
        body.querySelector(`#mo-pr-${f}-e`).textContent = t(r.message, r.vars || {});
        if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
        return;
      }
      s.close('made'); toast(t('Promo code ready.'), { tone: 'success', icon: 'check' }); renderPaid();
    });
  }
  async function promoAction(code, what) {
    if (what === 'remove') {
      const ok = await M.confirmSheet({ title: t('Remove this code?'), eyebrow: t('Promo codes'), body: `<p><code class="mo-code" translate="no">${esc(code)}</code></p><p class="small muted">${tr('Buyers can no longer use it.')}</p>`, confirm: t('Remove'), cancel: t('Keep it'), danger: true });
      if (!ok) return;
      if (M.removePromo(code, { bizId: biz.id })) toast(t('Code removed.'), { tone: 'success', icon: 'check' });
    } else {
      const r = M.setPromoActive(code, what === 'on', { bizId: biz.id });          // turning on runs the US$9 rule again (F3)
      if (r.ok) toast(what === 'on' ? t('Code turned on.') : t('Code turned off.'), { tone: 'success', icon: 'check' });
      else toast(t(r.message, r.vars || {}), { tone: 'warn', icon: 'alert' });
    }
    renderPaid();
  }
  // a section of the page, in view and focused (its heading), on the tab that holds it (U13)
  function showSection(key, id) {
    if (tab !== key) selectTab(TABS.indexOf(key));
    const h = root.querySelector(`#${id}`); if (!h) return;
    h.setAttribute('tabindex', '-1');
    h.scrollIntoView({ block: 'start' });
    h.focus({ preventScroll: true });
  }
  async function openFeature(i) {
    const to = MORE_OPEN[i];
    if (to === 'link') { M.openLinkMaker().then(l => { if (l && root.isConnected) renderPaid(); }); return; }
    if (to === 'invoice') { invoiceWithWhop(); return; }
    const [key, id] = to === 'withdraw' ? ['locked', 'mo-pay-h'] : to;
    if (key === 'locked' && !M.lockState().unlocked) { const ok = await unlock('', { show: false }); if (!ok || !root.isConnected) return; }
    showSection(key, id);
    if (to === 'withdraw' && M.whopReady(biz.id)) { const b = M.balance(); if (b.ok && b.availableCents > 0) withdrawFlow(); }
  }
  function moreSheet(key) {
    const [k, i] = key.split(':'), name = MORE[k] && MORE[k][+i];
    if (!name) return;
    if (k === 'now') { openFeature(+i); return; }                                   // U13: open the feature itself
    const [, w, c] = MORE_STATUS[k];
    openSheet({ title: t(name), eyebrow: t('More from Whop'), size: 'sm', className: 'mo-sheet',
      body: `<p><span class="pill ${c}">${tr(w)}</span></p><p>${tr(MORE_SAYS[k])}</p><p class="mo-whopline small">${icon('shield')}<span>${tr('Provided by Whop')}. ${tr(M.WHOP_LINE)}</span></p>`,
      foot: `<button class="btn btn--solid btn--block" type="button" data-sheet-close>${tr('Got it')}</button>` });
  }
  async function invoiceWithWhop() {
    if (!M.whopReady(biz.id)) { const ok = await M.openGetPaid({ bizId: biz.id }); if (!ok || !root.isConnected) return; }
    ctx.navigate(`#invoice?new=${Date.now().toString(36)}&type=invoice&pay=whop&from=money`);
  }

  /* ---------------------------------------------------------------- clicks (one listener) */
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (a && !a.disabled) {
      const act = a.dataset.act;
      if (act === 'link') { M.openLinkMaker().then(l => { if (l && root.isConnected) { renderPaid(); if (tab !== 'paid') selectTab(0); } }); return; }
      if (act === 'today') return todaySheet();
      if (act === 'invoice') return invoiceWithWhop();
      if (act === 'setup') { M.openGetPaid({ bizId: biz.id }).then(() => { if (root.isConnected) { renderSetup(); renderPaid(); renderLocked(); } }); return; }
      if (act === 'all-sales') { showAllSales = true; renderPaid(); panels.paid.querySelector('#mo-sales-h')?.scrollIntoView({ block: 'start' }); return; }
      if (act === 'all-customers') { showAllCustomers = true; renderPaid(); showSection('paid', 'mo-cu-h'); return; }   // U6
      if (act === 'to-sales') { showAllSales = true; renderPaid(); showSection('paid', 'mo-sales-h'); return; }       // U16
      if (act === 'promo') return promoSheet();
      if (act === 'lock-now') { M.lockMoney('manual'); toast(t('Money locked'), { icon: 'lock' }); panels.locked.querySelector('[data-unlock]')?.focus(); return; }
      if (act === 'withdraw') return withdrawFlow();
      if (act === 'payout-method') { toast(t("Sample: in the real app, Whop's payout screen opens here."), { icon: 'info' }); return; }
      if (act === 'freeze') return freezeFlow(true);
      if (act === 'unfreeze') return freezeFlow(false);
      if (act === 'card-details') return cardDetailsSheet();
      return;
    }
    if (e.target.closest('[data-unlock]')) { unlock(); return; }
    const lk = e.target.closest('[data-lk]');
    if (lk && !lk.disabled) {
      const id = lk.closest('[data-link]').dataset.link, l = M.listLinks({ bizId: biz.id }).find(x => x.id === id);
      if (!l) return;
      const acts = M.linkActions(id, { bizId: biz.id });
      if (lk.dataset.lk === 'copy') acts?.copy();
      else if (lk.dataset.lk === 'share') acts?.share();
      else if (lk.dataset.lk === 'qr') acts?.qr();
      else if (lk.dataset.lk === 'sales') linkSalesSheet(l);
      else if (lk.dataset.lk === 'more') linkMoreSheet(l);
      return;
    }
    const sl = e.target.closest('[data-sl]');
    if (sl) {
      const id = sl.closest('[data-sale]').dataset.sale, sale = M.listSales({ bizId: biz.id, limit: 500 }).find(x => x.id === id);
      if (!sale) return;
      const what = sl.dataset.sl;
      if (what === 'open-receipt') M.openReceipt(sale.receiptId);
      else if (what === 'receipt') makeSaleReceipt(sale);
      else if (what === 'refund') refundFlow(sale);
      else if (what === 'dispute' || what === 'dispute-send') disputeFlow(sale, false);
      else if (what === 'dispute-accept') disputeFlow(sale, true);
      return;
    }
    const rc = e.target.closest('[data-rc]');
    if (rc) {
      const id = rc.closest('[data-rcpt]').dataset.rcpt;
      if (rc.dataset.rc === 'open') M.openReceipt(id); else M.shareReceipt(id, rc.dataset.rc, { bizId: biz.id });
      return;
    }
    const pr = e.target.closest('[data-pr]');
    if (pr) { promoAction(pr.closest('[data-promo]').dataset.promo, pr.dataset.pr); return; }
    const mo = e.target.closest('[data-more]');
    if (mo) moreSheet(mo.dataset.more);
  }, sig);

  /* ---------------------------------------------------------------- first paint */
  renderSetup(); renderPaid(); renderLocked(); renderMore();
  selectTab(TABS.indexOf(tab));
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => { root.querySelector('.mo-hero')?.classList.add('is-in'); }));
  if (tab === 'locked' && arrived && !M.lockState().unlocked) unlock();
}
