// #account · you, your businesses, appearance (language, background colour, Night/Day), security (app PIN, Face ID /
// fingerprint), your data (Download all my data, Purchases, Privacy), Delete my account, About. Owned by the Account builder.
// Contract: docs/VIEW-CONTRACT.md. CSS: css/views/account.css (.v-account; sheets opened here carry .acc-sheet).
// Spec: docs/CHANGES-2026-12-03.md §2 (+0.4 ground, 0.5 colour circle, 0.6 businesses, 0.9 unlock, 0.11 app PIN).
//
// Your businesses: every profile on this device (js/business.js), the active one marked with a gold edge. Tap a card to
// switch (the shell's chip and sidebar follow; this view handles the switch itself, meta.remountOnBusiness: false).
// Edit details opens a sheet (live monogram preview, brand colour on the colour circle, and "Conroy's read", which asks
// the AI to read the business again, with a local fallback). Remove opens a calm confirm sheet that offers "Download its
// files first" (a ZIP of its profile + what was made for it, js/made.js) and ends with an Undo toast; once the Undo window
// closes, the files made for that business are cleared from this device. The sample salon can be removed and brought back.
// Add another business → #welcome?add=1 (the Welcome builder's 3-choice setup).
// Round 3 (CHANGES-2026-12-12 §R3.1, R3.4, R3.5; the CRM builder): Accounts (js/accounts.js: every account on this device,
// switch, Open another account → #welcome?account=new; Your businesses lists the current account's own), Language &
// region (Language + Country, js/country.js openCountrySheet), and Plan: Enterprise (US$25 per person a month, unlimited
// seats) when the active business is CRM only (profile.kind 'crm'); other plan names stay [Owner to fill in].
// Appearance: Language (the shared sheet), Background (colour circle, ground mode: the whole app ground changes live while
// the finger moves; only the ground, gold and white stay), Night/Day tiles whose mini previews wear the chosen ground.
// Security: the app PIN (js/pin.js; its sheets are js/lock.js: switch it on / off, Change PIN, Lock after, Forgot PIN?)
// and unlock with Face ID / Touch ID / fingerprint (js/unlock.js), with the honest prototype note (CHANGES 0.9, 0.11).
// A CRM account (docs/CHANGES-2026-12-13.md "Password for CRM accounts", js/password.js) shows its password instead:
// Change password (the current one, then the new one), Forgot password? (the reset email), Lock after; every PIN
// control is hidden (only an older CRM account still guarded by the PIN keeps it, until it creates its password).
// Face ID / fingerprint is per account (js/unlock.js): switching it on asks for this account's own lock first
// (js/lock.js confirmLock: its password, or the PIN when another account on this device uses a password).
// The one orchestrated moment: About. When it scrolls in, the full logo wakes (the brain glows), the giant MEETCONROY
// wordmark rises out of the band's edge with a metallic glint, and the Steven Scale Solutions credit settles in.
// Delete my account: a calm, in-page confirmation (never alert/confirm). It's a demo, so nothing is deleted.
import { colorWheel } from '../color-wheel.js';
import { normHex } from '../color.js';
import { getGround, setGround, applyGround, resetGround, groundColors, isCustom } from '../ground.js';
import { getLang, langInfo, openLanguageSheet, t } from '../i18n.js';
import { support, enable, disable, isEnabled, deviceHasPasskey, friendlyLabel, labelText } from '../unlock.js';
import * as pin from '../pin.js';
import * as password from '../password.js';
import { openPinOn, openPinOff, openPinChange, openForgot, pinEmailField, openPasswordCreate, openPasswordChange, confirmLock } from '../lock.js';
import { listMade } from '../made.js';
import { schedulePurge, cancelPurge, purgeNow, sweepOrphans, runDuePurges } from '../purge.js';
import { ask, lastError } from '../ai.js';
import { dlButton, bindDownload, keepAsWritten } from '../ui.js';
import { slug } from '../downloads.js';
import { person, businessZip, fitCaps, tKeep } from './my-data.js';
import * as brain from '../brain.js';
import * as country from '../country.js';
import * as accounts from '../accounts.js';
import * as crm from '../crm.js';
import { rulesFor } from '../advice.js';

export const meta = { title: 'Account', remountOnBusiness: false };

const CREDIT_URL = 'https://stevenscalesolutions.com';
const GOLD = '#E2B85E';
const UNDO_MS = 10000;                      // how long the Undo toast stays (CHANGES 9: about 10 s)
const PURGE_MS = UNDO_MS + 1500;            // "Delete everything": its files and memories are erased once Undo has passed
const hexOr = (h, d = GOLD) => normHex(h) || d;
// The purge itself lives in js/purge.js: it is stored ('mc-purge'), so closing or reloading the app inside the Undo window
// still erases the business's files, memories, conversations and runs (the app runs due purges at start, and so does
// this screen). sweepOrphans() also clears Brain data left by businesses that are gone.

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc, business } = ctx;
  const A = DEMO.account;

  root.innerHTML = `
  <div class="acc">
    <div class="acc__glow" aria-hidden="true"><div class="ambient"></div></div>

    <header class="acc-hero">
      <div class="acc-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond"><span>Account</span></p></div>
      <h1 class="display acc-hero__title"><span class="mask"><span>Your account.</span></span><span class="mask"><span class="gold">Your way.</span></span></h1>
      <p class="lede">Your businesses, your look and your data, all in one place.</p>
    </header>

    <section class="card card--raised acc-profile" aria-labelledby="acc-name" data-profile></section>

    <section class="acc-bizs" aria-labelledby="acc-biz-h">
      <div class="acc-sec-head acc-bizs__head">
        <p class="eyebrow">Businesses</p>
        <h2 id="acc-biz-h" tabindex="-1">Your businesses</h2>
        <p class="acc-sub">Switch any time. Each one keeps its own plan and its own work.</p>
        <p class="acc-sub acc-bizs__acct" data-biz-acct hidden></p>
      </div>
      <ul class="acc-bizs__list" role="list" data-bizs></ul>
      <div class="acc-kept" data-kept hidden></div>
    </section>

    <section class="card acc-accts" aria-labelledby="acc-accts-h">
      <div class="acc-sec-head">
        <p class="eyebrow">Accounts</p>
        <h2 id="acc-accts-h" tabindex="-1">Your accounts</h2>
        <p class="acc-sub">Each account has its own email and its own businesses. Switch any time.</p>
      </div>
      <ul class="list list--plain acc-list acc-accts__list" role="list" data-accts></ul>
      <p class="acc-sub acc-accts__note">${icon('info')}<span>Prototype: accounts are kept on this device. In the real app each account signs in with its own email, and its own PIN or password.</span></p>
    </section>

    <section class="card acc-region" aria-labelledby="acc-region-h">
      <div class="acc-sec-head">
        <p class="eyebrow">Language &amp; region</p>
        <h2 id="acc-region-h">Your language and country</h2>
        <p class="acc-sub">Conroy uses your country for money, tax and registering a business. Your language stays as it is.</p>
      </div>
      <ul class="list list--plain acc-list" role="list">
        <li><button class="list-row" type="button" data-lang aria-describedby="acc-lang-now">
          <span class="icon-tile">${icon('globe')}</span>
          <span class="list-row__body"><span class="list-row__title">Language</span><span class="list-row__sub" id="acc-lang-now"><span translate="no" lang="${esc(langInfo().tag)}" dir="${esc(langInfo().dir)}">${esc(langInfo().name)}</span></span></span>
          <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>
        <li><button class="list-row" type="button" data-country aria-describedby="acc-country-now">
          <span class="icon-tile">${icon('map-pin')}</span>
          <span class="list-row__body"><span class="list-row__title">Country</span><span class="list-row__sub" id="acc-country-now" data-country-now></span></span>
          <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>
      </ul>
    </section>

    <section class="card acc-look" aria-labelledby="acc-look-h">
      <div class="acc-sec-head">
        <p class="eyebrow">Appearance</p>
        <h2 id="acc-look-h">Make it yours</h2>
        <p class="acc-sub">The gold and the white always stay. Pick your background, then Night or Day.</p>
      </div>
      <div class="acc-ground">
        <div class="acc-ground__row"><div class="acc-ground__wheel" data-wheel></div>
          <button class="btn btn--quiet btn--sm acc-ground__reset" type="button" data-ground-reset hidden>${icon('refresh')}<span>Logo black</span></button></div>
        <p class="acc-sub acc-ground__how">Press and move on the circle to try a colour. Lift to choose. Only the background changes.</p>
      </div>
      <h3 class="acc-look__sub" id="acc-theme-h">Night or Day</h3>
      <div class="acc-theme__opts" role="radiogroup" aria-labelledby="acc-theme-h">
        ${themeTile('night', 'Night', 'moon', 'Easy on the eyes')}
        ${themeTile('day', 'Day', 'sun', 'Clear in the sun')}
      </div>
      <p class="acc-sub acc-theme__note">${icon('check-circle')}<span>Saved on this device. Change it any time.</span></p>
    </section>

    <section class="card acc-sec" aria-labelledby="acc-sec-h" data-sec></section>

    <section class="card acc-data" aria-labelledby="acc-data-h">
      <div class="acc-sec-head">
        <p class="eyebrow">Your data</p>
        <h2 id="acc-data-h">Data and privacy</h2>
      </div>
      <ul class="list list--plain acc-list" role="list" data-datalist></ul>
    </section>

    <section class="acc-delete" aria-labelledby="acc-del-h">
      <div class="acc-delete__bar">
        <div class="acc-delete__text">
          <h2 id="acc-del-h">Delete my account</h2>
          <p class="acc-sub">Removes your account, every business and everything in it. Take a copy first if you want one.</p>
        </div>
        <button class="btn btn--danger acc-delete__open" type="button" aria-expanded="false" aria-controls="acc-del-panel">${icon('trash')}<span>Delete my account</span></button>
      </div>
      <div class="acc-del" id="acc-del-panel" hidden>
        <div class="acc-del__ask">
          <p class="acc-del__lead" tabindex="-1">This deletes your account and everything in it. Want a copy of your data first?</p>
          <a class="btn btn--solid acc-del__copy" href="#my-data">${icon('download')}<span>Download my data first</span></a>
          <label class="acc-del__check"><input type="checkbox" data-understand><span class="acc-del__box" aria-hidden="true">${icon('check', { stroke: 3 })}</span><span>I understand this can't be undone.</span></label>
          <div class="acc-del__row">
            <button class="btn btn--ghost" type="button" data-keep>Keep my account</button>
            <button class="btn acc-del__final" type="button" data-final disabled>${icon('trash')}<span>Delete my account</span></button>
          </div>
        </div>
        <div class="acc-del__done" hidden>
          <p class="acc-del__lead" tabindex="-1">${icon('info')}<span>This is a demo, so nothing was deleted.</span></p>
          <p class="acc-sub">In the real app, this is where your account would close. <span class="acc-owner">[Owner to fill in: what happens next, for example a waiting period and a confirmation email]</span></p>
          <button class="btn btn--ghost" type="button" data-done>Done</button>
        </div>
      </div>
    </section>

    <section class="acc-about" aria-labelledby="acc-about-h">
      <div class="acc-about__light" aria-hidden="true"></div>
      <h2 class="eyebrow eyebrow--gold eyebrow--diamond acc-about__h" id="acc-about-h"><span>About</span></h2>
      <div class="acc-about__logo">
        <img src="${esc(data.MEDIA.logo.w960)}" width="960" height="960" loading="lazy" decoding="async"
          alt="The Meet Conroy logo: a gold C around a glowing blue and violet brain, with the words MEETCONROY and Super Intelligence">
        <span class="acc-about__brain" aria-hidden="true"></span>
      </div>
      <p class="acc-about__line">Your business best friend. Built in Jamaica for small businesses and founders.</p>
      <p class="acc-about__ver">Version: app prototype · December 2026 · sample data</p>
      <a class="acc-about__credit" href="${CREDIT_URL}" target="_blank" rel="noopener">
        <span class="acc-about__by">Built by</span><span class="acc-about__name"><span class="acc-about__sss" translate="no">Steven Scale Solutions</span>${icon('arrow-up-right')}</span><span class="sr-only">(opens a new tab)</span>
      </a>
      <p class="acc-about__site" translate="no">meetconroy.si</p>
      <div class="acc-about__word" aria-hidden="true" translate="no"><span>MEETCONROY</span></div>
    </section>
  </div>`;

  function themeTile(id, label, ic, sub) {
    return `<button class="acc-opt acc-opt--${id}" type="button" role="radio" aria-checked="false" data-theme="${id}">
      <span class="acc-opt__prev" aria-hidden="true">
        <span class="acc-opt__bar"><span class="acc-opt__c"></span><span class="acc-opt__l acc-opt__l--s"></span></span>
        <span class="acc-opt__l"></span><span class="acc-opt__l acc-opt__l--m"></span>
        <span class="acc-opt__btn"></span>
      </span>
      <span class="acc-opt__lab"><span class="acc-opt__ic">${icon(ic)}</span><span class="acc-opt__txt"><strong>${label}</strong><span>${sub}</span></span><span class="acc-opt__tick">${icon('check', { stroke: 3 })}</span></span>
    </button>`;
  }

  fitCaps(root.querySelector('.acc-hero__title'));
  const acc = root.querySelector('.acc');
  ctx.launch.then(() => { if (root.isConnected) requestAnimationFrame(() => acc.classList.add('is-in')); });
  runDuePurges(); sweepOrphans();

  /* ================================================================ you (the profile card) */
  const profileEl = root.querySelector('[data-profile]');
  function renderProfile() {
    const me = person(DEMO, accounts.businessesOf(), business.active());   // this account's own (never another account's owner)
    const since = me.since ? data.fmtDate(me.since, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const n = accounts.businessesOf().length, cur = business.active();
    const crmOnly = cur.kind === 'crm' && !cur.blank, org = crmOnly ? crm.get(cur.id) : null;
    profileEl.innerHTML = `
      <div class="acc-profile__top">
        <span class="avatar acc-avatar" aria-hidden="true" translate="no">${esc((me.name || cur.name || 'M').trim()[0].toUpperCase())}</span>
        <div class="acc-profile__who">
          <h2 class="acc-profile__name" id="acc-name">${me.name ? `<span translate="no">${esc(me.name)}</span>` : 'You'}</h2>
          <p class="acc-profile__biz">${cur.blank ? '<span>No business yet</span>' : `<span translate="no">${esc(cur.name)}</span>`}${me.sample ? ' <span class="acc-profile__demo">· Demo</span>' : ''}</p>
        </div>
      </div>
      <dl class="acc-profile__kv">
        ${me.sample ? `<div><dt>Email</dt><dd translate="no">${esc(me.email)}</dd></div>` : ''}
        <div><dt>Businesses</dt><dd class="tnum">${n}</dd></div>
        <div><dt>Plan</dt>${crmOnly ? `<dd class="acc-plan">Enterprise · US$25 per person a month, unlimited seats</dd>` : `<dd class="acc-owner">${esc(A.plan)}</dd>`}</div>
        ${org ? `<div><dt>Seats</dt><dd><a class="acc-seats" href="#crm">${esc(t('{n} seats · {total} a month', { n: crm.seats(org), total: data.usd(crm.monthlyUSD(org)) }))}</a></dd></div>` : ''}
        <div><dt>Left this month</dt><dd class="acc-owner">${esc(A.usage)}</dd></div>
        ${since ? `<div><dt>With Conroy since</dt><dd>${esc(since)}${me.sample ? ' <span class="muted">(sample)</span>' : ''}</dd></div>` : ''}
      </dl>`;
  }

  /* ================================================================ your businesses */
  const listEl = root.querySelector('[data-bizs]'), bizHead = root.querySelector('#acc-biz-h');
  const nid = id => `acc-bn-${String(id).replace(/[^\w-]/g, '')}`;
  function bizItem(p, on, fresh) {
    const made = listMade(p.id).length;
    const sub = p.sample ? 'Sample business · demo data' : p.kind === 'crm' ? 'CRM & Accounting' : business.stageLabel(p.stage);   // a CRM-only business reads like the switcher (§R3.4)
    const sum = p.ai?.summary || p.does || '';
    const matches = !p.sample && p.stage === 'exploring' ? (p.ai?.matches || []).filter(m => m.name).length : 0;
    const inner = `
      <span class="acc-biz__mono" aria-hidden="true" translate="no" style="--brand:${esc(hexOr(p.colors?.brand))}">${esc(business.monogram(p.name))}</span>
      <span class="acc-biz__body">
        ${on ? '<span class="acc-biz__live">Active</span>' : ''}
        <span class="acc-biz__name" id="${nid(p.id)}" translate="no">${esc(p.name)}</span>
        <span class="acc-biz__sub"><span>${esc(sub)}</span>${matches ? `<span>${matches === 1 ? '1 business match' : `${matches} business matches`}</span>` : ''}${made ? `<span class="tnum">${made === 1 ? '1 file' : `${made} files`}</span>` : ''}</span>
        ${sum ? `<span class="acc-biz__sum"${p.sample ? '' : ' translate="no"'}>${esc(sum)}</span>` : ''}
        ${on ? '' : `<span class="acc-biz__go"><span>Switch to this business</span><span class="acc-biz__arrow" data-mirror>${icon('arrow-right')}</span></span>`}
      </span>`;
    return `<li class="acc-biz${on ? ' is-on' : ''}${fresh ? ' is-fresh' : ''}" data-id="${esc(p.id)}" style="--brand:${esc(hexOr(p.colors?.brand))}">
      ${on ? `<div class="acc-biz__main" tabindex="-1">${inner}</div>`
        : `<button class="acc-biz__main" type="button" data-switch aria-label="${esc(t('Switch to {name}', { name: p.name }))}">${inner}</button>`}
      <div class="acc-biz__acts">
        <button class="btn btn--quiet btn--sm" type="button" data-edit aria-describedby="${nid(p.id)}">${icon('edit')}<span>Edit details</span></button>
        <button class="btn btn--quiet btn--sm acc-biz__rm" type="button" data-remove aria-describedby="${nid(p.id)}">${icon('trash')}<span>Remove business</span></button>
      </div>
    </li>`;
  }
  function renderBizs({ fresh = null } = {}) {
    const acct = accounts.current(), first = acct.id === accounts.FIRST_ID;
    const all = accounts.businessesOf(acct.id), cur = business.activeId(), kept = business.archived().filter(p => accounts.accountOf(p) === acct.id);
    const sampleGone = first && !business.list().some(p => p.sample) && !business.archived().some(p => p.id === 'sample');
    const many = accounts.list().length > 1, acctEl = root.querySelector('[data-biz-acct]');
    acctEl.hidden = !many;
    acctEl.innerHTML = many ? keepAs(t('In the account {name}', { name: accounts.label(acct) }), [accounts.label(acct)]) : '';
    listEl.innerHTML = all.map(p => bizItem(p, p.id === cur, p.id === fresh)).join('') + `
      <li class="acc-biz acc-biz--add"><a class="acc-add" href="#welcome?add=1">
        <span class="acc-add__plus" aria-hidden="true">${icon('plus', { stroke: 2.4 })}</span>
        <span class="acc-add__text"><span class="acc-add__t">${all.some(p => !p.sample) ? 'Add another business' : 'Add your business'}</span>
          <span class="acc-add__s">Have one, start one, or let Conroy help you find one.</span></span>
        <span class="acc-add__arrow" data-mirror aria-hidden="true">${icon('arrow-right')}</span></a></li>
      ${sampleGone ? `<li class="acc-biz acc-biz--back">
        <div class="acc-biz__main">
          <span class="acc-biz__mono" aria-hidden="true" translate="no">${esc(business.monogram(DEMO.business.name))}</span>
          <span class="acc-biz__body"><span class="acc-biz__name" translate="no">${esc(DEMO.business.name)}</span>
            <span class="acc-biz__sub"><span>Sample business · removed</span></span>
            <span class="acc-biz__sum">Bring it back to explore a busy week of demo data.</span></span>
        </div>
        <div class="acc-biz__acts"><button class="btn btn--ghost btn--sm" type="button" data-restore>${icon('refresh')}<span>Bring it back</span></button></div>
      </li>` : ''}`;
    root.querySelector('.acc-bizs').classList.toggle('is-empty', !all.length);
    renderKept(kept);
  }
  const keepAs = (text, keep) => keepAsWritten(text, keep);
  /* Kept businesses (removed with "Keep everything"): Bring back · Delete everything (CHANGES 9) */
  const keptEl = root.querySelector('[data-kept]');
  function renderKept(kept = business.archived().filter(p => accounts.accountOf(p) === accounts.current().id)) {
    keptEl.hidden = !kept.length;
    keptEl.innerHTML = kept.length ? `
      <h3 class="acc-kept__h" id="acc-kept-h">Kept businesses</h3>
      <p class="acc-sub">Removed from your list. Their files, notes and what Conroy remembers are still safe on this device.</p>
      <ul class="acc-bizs__list acc-kept__list" role="list" aria-labelledby="acc-kept-h">${kept.map(p => {
        const made = listMade(p.id).length, mem = brain.count(p.id);
        return `<li class="acc-biz acc-biz--kept" data-id="${esc(p.id)}" style="--brand:${esc(hexOr(p.colors?.brand))}">
          <div class="acc-biz__main">
            <span class="acc-biz__mono" aria-hidden="true" translate="no">${esc(business.monogram(p.name))}</span>
            <span class="acc-biz__body"><span class="acc-biz__name" id="${nid(p.id)}" translate="no">${esc(p.name)}</span>
              <span class="acc-biz__sub"><span>${esc(p.sample ? t('Sample business · kept') : t('Kept on this device'))}</span>${made ? `<span class="tnum">${made === 1 ? '1 file' : `${made} files`}</span>` : ''}${mem ? `<span class="tnum">${mem === 1 ? '1 memory' : `${mem} memories`}</span>` : ''}</span></span>
          </div>
          <div class="acc-biz__acts">
            <button class="btn btn--ghost btn--sm" type="button" data-bring aria-describedby="${nid(p.id)}">${icon('refresh')}<span>Bring back</span></button>
            <button class="btn btn--quiet btn--sm acc-biz__rm" type="button" data-erase aria-describedby="${nid(p.id)}">${icon('trash')}<span>Delete everything</span></button>
          </div>
        </li>`; }).join('')}</ul>` : '';
  }
  keptEl.addEventListener('click', e => {
    const li = e.target.closest('.acc-biz'); if (!li) return;
    const p = business.archived().find(x => x.id === li.dataset.id); if (!p) return;
    if (e.target.closest('[data-bring]')) {
      freshId = p.id;
      business.bringBack(p.id, { activate: business.active().blank });
      ui.toast(t('{name} is back', { name: p.name }), { tone: 'success', icon: 'check', keep: [p.name] });
      requestAnimationFrame(() => listEl.querySelector(`[data-id="${CSS.escape(p.id)}"] .acc-biz__main`)?.focus({ preventScroll: true }));
    } else if (e.target.closest('[data-erase]')) openErase(p);
  }, { signal: ctx.signal });
  /** A kept business, erased for good: asks once. */
  function openErase(p) {
    const body = document.createElement('div');
    body.className = 'acc-rm';
    body.innerHTML = `<p class="acc-rm__lead">${tKeep('Everything for {name} is erased from this device: its files, notes, invoices and what Conroy remembers. This can\'t be undone.', { name: p.name }, esc)}</p>
      <div class="acc-rm__copy"><div data-dl>${dlButton({ label: 'Download its files first', variant: 'ghost', block: true })}</div>
        <p class="acc-sub">One ZIP with its profile, what was made for it and what Conroy remembers. Yours to keep.</p></div>`;
    const foot = `<button class="btn btn--ghost acc-rm__keep" type="button" data-sheet-close>Cancel</button>
      <button class="btn acc-rm__go" type="button" data-confirm>${icon('trash')}<span>Delete everything</span></button>`;
    const s = ui.openSheet({ title: t('Delete everything for {name}?', { name: p.name }), eyebrow: 'Kept businesses', body, foot, size: 'sm', className: 'acc-sheet acc-sheet--rm', initialFocus: '.acc-rm__keep' });
    const unbind = bindDownload(body.querySelector('.dl'), async progress => ({
      filename: `meet-conroy-${slug(p.name)}-${data.jaToday()}.zip`, mime: 'application/zip', data: await businessZip(p, progress),
    }), { name: t('the files for {name}', { name: p.name }) });
    s.closed.then(() => unbind());
    s.foot.querySelector('[data-confirm]').addEventListener('click', () => {
      s.close('confirmed');
      business.eraseArchived(p.id); purgeNow(p.id); crm.forget(p.id);   // its CRM (team, customers, books) goes too
      ui.toast(t('Deleted everything for {name}', { name: p.name }), { icon: 'trash', keep: [p.name] });
      ui.announce(t('Deleted everything for {name}', { name: p.name }));
      requestAnimationFrame(() => bizHead.focus({ preventScroll: true }));
    });
  }

  listEl.addEventListener('click', e => {
    const li = e.target.closest('.acc-biz'); if (!li) return;
    const id = li.dataset.id;
    if (e.target.closest('[data-switch]')) switchTo(id);
    else if (e.target.closest('[data-edit]')) openEdit(id, e.target.closest('[data-edit]'));
    else if (e.target.closest('[data-remove]')) openRemove(id);
    else if (e.target.closest('[data-restore]')) {
      const p = business.restoreSample({ activate: business.active().blank });
      ui.toast(t('{name} is back', { name: p?.name || DEMO.business.name }), { tone: 'success', icon: 'check', keep: [p?.name || DEMO.business.name] });
      requestAnimationFrame(() => listEl.querySelector('[data-id="sample"] [data-edit]')?.focus({ preventScroll: true }));
    }
  }, { signal: ctx.signal });

  let freshId = null;
  function switchTo(id) {
    const p = business.get(id); if (!p) return;
    freshId = id;
    business.setActive(id);                                       // fires mc:business → render (below)
    ui.toast(t('Switched to {name}', { name: p.name }), { tone: 'success', icon: 'check', quiet: true, keep: [p.name] });
    ui.announce(t('Switched to {name}', { name: p.name }));
    ui.haptic(10);
    requestAnimationFrame(() => listEl.querySelector(`[data-id="${CSS.escape(id)}"] .acc-biz__main`)?.focus({ preventScroll: true }));
  }

  /* ---------------------------------------------------------------- Edit details (sheet) */
  function openEdit(id) {
    const p = business.get(id); if (!p) return;
    const ai0 = p.ai || {};
    const d = { stage: p.stage, brand: hexOr(p.colors?.brand), ai: { summary: ai0.summary || '', focus: [...(ai0.focus || [])], firstSteps: [...(ai0.firstSteps || [])] } };
    let aiChanged = false, ctl = null;
    const body = document.createElement('div');
    body.className = 'acc-edit';
    body.innerHTML = `
      <div class="acc-edit__preview" aria-hidden="true">
        <span class="acc-biz__mono acc-edit__mono" translate="no"></span>
        <span class="acc-edit__pv"><span class="acc-edit__pvname" translate="no"></span><span class="acc-edit__pvsub"></span></span>
      </div>
      ${p.sample ? `<p class="acc-note">${icon('info')}<span>This is the sample salon. Your changes stay on this device.</span></p>` : ''}
      <div class="field"><label class="label" for="acc-e-name">Business name</label>
        <input class="input" id="acc-e-name" autocomplete="organization" maxlength="80" aria-describedby="acc-e-name-err">
        <span class="hint acc-edit__err" id="acc-e-name-err" hidden>Give it a name, even a working one.</span></div>
      <div class="field"><span class="label" id="acc-e-stage-l">Where it is now</span>
        <div class="seg acc-edit__stage" role="radiogroup" aria-labelledby="acc-e-stage-l">
          ${Object.keys(business.STAGES).map(s => `<button type="button" role="radio" data-stage="${s}" aria-checked="false">${esc(business.stageLabel(s, true))}</button>`).join('')}
        </div></div>
      <div class="field"><label class="label" for="acc-e-does">What it does</label>
        <textarea class="textarea acc-edit__grow acc-edit__does" id="acc-e-does" rows="1" placeholder="Silk presses and braids from my home salon"></textarea></div>
      <div class="acc-edit__two">
        <div class="field"><label class="label" for="acc-e-ind">Industry</label><input class="input" id="acc-e-ind" maxlength="80" placeholder="Beauty and hair"></div>
        <div class="field"><label class="label" for="acc-e-area">Town or parish</label><input class="input" id="acc-e-area" maxlength="60" autocomplete="address-level2" placeholder="Kingston"></div>
      </div>
      <div class="field"><label class="label" for="acc-e-owner">Your name</label><input class="input" id="acc-e-owner" maxlength="60" autocomplete="given-name"></div>
      ${p.sample ? '' : `<div class="field"><span class="label" id="acc-e-ctry-l">Country</span>
        <button class="list-row acc-edit__ctry" type="button" data-e-country aria-labelledby="acc-e-ctry-l acc-e-ctry-v" aria-describedby="acc-e-ctry-h">
          <span class="icon-tile">${icon('map-pin')}</span>
          <span class="list-row__body"><span class="list-row__title" id="acc-e-ctry-v" data-e-ctry-v></span></span>
          <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button>
        <span class="hint" id="acc-e-ctry-h">Conroy uses this business’s country for registering, tax and its money.</span></div>`}
      <div class="field"><label class="label" for="acc-e-about">In your words</label>
        <textarea class="textarea acc-edit__grow acc-edit__about" id="acc-e-about" rows="4" aria-describedby="acc-e-about-h acc-e-about-n"></textarea>
        <span class="hint" id="acc-e-about-h">Say as much as you like. There’s no limit. Your customers, your hours, what you want next: the more you tell me, the better I can help.</span>
        <span class="hint acc-edit__count tnum" id="acc-e-about-n" data-e-count></span></div>
      <div class="field acc-edit__brand"><span class="label" id="acc-e-brand-l">Brand colour</span><div data-brand></div>
        <span class="hint">Used on your monogram, invoices and designs. Gold stays as the accent.</span></div>
      <section class="card card--neural acc-read" aria-labelledby="acc-read-h">
        <div class="acc-read__head"><conroy-mark size="40"></conroy-mark>
          <div><p class="eyebrow">Conroy's read</p><h3 class="acc-read__h" id="acc-read-h">What I understood</h3></div></div>
        <div class="acc-read__out" aria-live="polite" data-read></div>
        <button class="btn btn--neural btn--sm acc-read__go" type="button" data-reread>${icon('sparkle')}<span class="neural-text">Read it again</span></button>
        <p class="acc-sub acc-read__note" data-read-note hidden></p>
      </section>`;
    const foot = `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button>
      <button class="btn btn--gold" type="button" data-save>${icon('check')}<span>Save changes</span></button>`;
    const s = ui.openSheet({ title: 'Edit details', eyebrow: p.sample ? 'Sample business' : 'Your business', body, foot, size: 'md', className: 'acc-sheet acc-sheet--edit' });
    const $ = sel => body.querySelector(sel);
    const f = { name: $('#acc-e-name'), does: $('#acc-e-does'), industry: $('#acc-e-ind'), area: $('#acc-e-area'), owner: $('#acc-e-owner'), about: $('#acc-e-about') };
    f.name.value = p.name || ''; f.does.value = p.does || ''; f.industry.value = p.industry || ''; f.area.value = p.area || ''; f.owner.value = p.owner || ''; f.about.value = p.about || '';
    const stages = [...body.querySelectorAll('[data-stage]')];
    const mono = $('.acc-edit__mono'), pvName = $('.acc-edit__pvname'), pvSub = $('.acc-edit__pvsub'), err = $('.acc-edit__err');
    const draft = () => ({ ...p, name: f.name.value.trim(), does: f.does.value.trim(), industry: f.industry.value.trim(), area: f.area.value.trim(),
      owner: f.owner.value.trim(), about: f.about.value.trim(), stage: d.stage, colors: { ...(p.colors || {}), brand: d.brand }, ai: { ...ai0, ...d.ai } });
    /* the describing boxes grow with what they hold (no limit, CHANGES-2026-12-12 §R3.2), to about half the screen, then
       scroll inside; the word count only encourages */
    const growBox = el => { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight + 2, Math.max(160, Math.round(innerHeight * 0.5)))}px`; };
    const countEl = $('[data-e-count]');
    const paintCount = () => {
      const n = (f.about.value.match(/\S+/g) || []).length;
      countEl.textContent = n === 0 ? t('Start anywhere. Even one line helps.') : n === 1 ? t('1 word. Keep going if you like.') : t('{n} words. Keep going if you like. I read every word.', { n });
    };
    /* the business's own country (CHANGES-2026-12-12 §R3.3): what Conroy and the CRM say about registering and tax, and
       the money sign. The account's country (Language & region) is the default for new businesses only. */
    const ctryOf = x => (x.country && country.isCountry(x.country) ? String(x.country).toUpperCase() : country.getCountry());
    d.country = ctryOf(p);
    const ctryBtnE = $('[data-e-country]'), ctryV = $('[data-e-ctry-v]');
    const paintCtry = () => { if (ctryV) ctryV.innerHTML = `<span translate="no"><bdi>${esc(country.countryName(d.country))}</bdi></span> · <span translate="no">${esc(country.currencyOf(d.country))}</span>`; };
    paintCtry();
    ctryBtnE?.addEventListener('click', async () => {
      const code = await country.openCountrySheet({ eyebrow: 'This business', current: d.country, save: false });
      if (code) { d.country = code; paintCtry(); }
      if (s.layer.isConnected) ctryBtnE.focus({ preventScroll: true });
    });
    function preview() {
      const x = draft();
      mono.textContent = business.monogram(x.name || p.name);
      mono.style.setProperty('--brand', d.brand);
      pvName.textContent = x.name || t('Your business');
      pvSub.textContent = [p.sample ? t('Sample business') : p.kind === 'crm' ? t('CRM & Accounting') : t(business.stageLabel(d.stage)), x.area].filter(Boolean).join(' · ');
    }
    function paintStage() { stages.forEach(b => { const on = b.dataset.stage === d.stage; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); }
    stages.forEach((b, i) => {
      b.addEventListener('click', () => { d.stage = b.dataset.stage; paintStage(); preview(); paintRead(); });
      b.addEventListener('keydown', e => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
        e.preventDefault(); const dirK = document.documentElement.dir === 'rtl' && /Left|Right/.test(e.key) ? -k : k;
        const n = stages[(i + dirK + stages.length) % stages.length]; n.focus(); n.click();
      });
    });
    Object.values(f).forEach(el => el.addEventListener('input', () => {
      if (el === f.name) err.hidden = true;
      if (el.tagName === 'TEXTAREA') growBox(el);
      if (el === f.about) paintCount();
      preview();
    }));
    paintStage(); preview(); paintCount();
    requestAnimationFrame(() => { growBox(f.does); growBox(f.about); });

    const cw = colorWheel({ label: 'Brand colour', mode: 'any', value: d.brand, resetTo: GOLD,
      onInput: hex => { d.brand = hex; preview(); }, onChange: hex => { d.brand = hex; preview(); } });
    $('[data-brand]').append(cw);

    /* Conroy's read: AI (Studio voice, the picked language) with a local fallback */
    const out = $('[data-read]'), note = $('[data-read-note]'), go = $('[data-reread]'), mark = $('conroy-mark');
    const listKey = () => (d.stage === 'running' ? 'focus' : d.stage === 'starting' ? 'firstSteps' : null);
    function paintRead() {
      const k = listKey(), items = k ? d.ai[k] : [];
      const sum = d.ai.summary || '';
      out.innerHTML = sum || items.length ? `${sum ? `<p class="acc-read__sum"${p.sample && !aiChanged ? '' : ' translate="no"'}>${esc(sum)}</p>` : ''}
        ${items.length ? `<p class="acc-read__lt">${k === 'focus' ? 'What I\'ll help with first' : 'Your first steps'}</p>
          <ol class="acc-read__list"${p.sample && !aiChanged ? '' : ' translate="no"'}>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}`
        : '<p class="acc-read__sum acc-read__sum--empty">Tell me what it does and I\'ll say back what I understood.</p>';
    }
    paintRead();
    const localRead = x => [x.does || x.industry, x.does && x.industry ? x.industry : '', x.area].filter(Boolean).join(' · ');
    go.addEventListener('click', async () => {
      const x = draft();
      if (!x.does && !x.industry && !x.about) { note.hidden = false; note.textContent = 'Add what it does first, then I can read it.'; f.does.focus(); return; }
      ctl?.abort(); ctl = new AbortController();
      go.disabled = true; go.querySelector('.neural-text').textContent = t('Reading it…');
      out.classList.add('is-busy'); note.hidden = true; mark.state = 'thinking';
      const k = listKey();
      const r = await ask({
        system: 'You are Conroy, a warm, sharp business best friend for small-business owners in Jamaica, the Caribbean and beyond. The person just updated '
          + `their business details. Say back in one short, plain sentence what you understood about the business${k === 'focus' ? ', then the three things you will help with first' : k === 'firstSteps' ? ', then the first three small steps to start it' : ''}. `
          + 'Use only what they wrote. Never invent prices, numbers, reviews or places.\n\n'
          // how Conroy advises everywhere (CHANGES-2026-12-12 §R3.3), with this business's country
          + rulesFor({ ...x, country: d.country || x.country }, { only: ['capital', 'sales', 'honesty', 'country'] }),
        input: `Business details:\n- Name: ${x.name || '(none yet)'}\n- Stage: ${business.stageLabel(x.stage)}\n- What it does: ${x.does || '(not given)'}\n`
          + `- Industry: ${x.industry || '(not given)'}\n- Area: ${x.area || '(not given)'}\n- In their words: ${x.about || '(not given)'}\n\n`
          + `Answer as JSON: {"summary": "one sentence"${k ? `, "${k}": ["short item", "short item", "short item"]` : ''}}`,
        json: true, business: false, signal: ctl.signal,
      });
      if (!s.layer.isConnected) return;
      go.disabled = false; go.querySelector('.neural-text').textContent = t('Read it again');
      out.classList.remove('is-busy');
      const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
      if (r && typeof r === 'object' && clean(r.summary)) {
        d.ai.summary = clean(r.summary).slice(0, 300);
        if (k && Array.isArray(r[k])) { const l = r[k].map(v => clean(typeof v === 'object' ? v?.title || v?.text || v?.name : v)).filter(Boolean).slice(0, 3); if (l.length) d.ai[k] = l; }
        mark.state = 'idle'; mark.success?.();
        note.hidden = false; note.textContent = 'Read again just now. Save changes to keep it.';
      } else {
        if (lastError()?.code === 'cancelled') { mark.state = 'idle'; return; }
        d.ai.summary = localRead(x) || d.ai.summary;
        mark.state = 'idle';
        note.hidden = false;
        note.textContent = lastError()?.code === 'unavailable' || lastError()?.code === 'not_granted'
          ? 'A quick read made on this phone. With AI on, Conroy reads it in full.'
          : "I couldn't reach the AI just now, so this is a quick read made on this phone.";
      }
      aiChanged = true; paintRead();
    });

    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      const x = draft();
      if (!x.name) { err.hidden = false; f.name.focus(); return; }
      const patch = { name: x.name, stage: x.stage, does: x.does, industry: x.industry, area: x.area, owner: x.owner, about: x.about, colors: { brand: d.brand } };
      if (aiChanged) patch.ai = { summary: d.ai.summary, focus: d.ai.focus, firstSteps: d.ai.firstSteps };
      // a new country for this business: its currency, and its CRM, follow (Conroy reads profile.country)
      if (!p.sample && d.country && (d.country !== ctryOf(p) || !p.country)) Object.assign(patch, { country: d.country, currency: country.currencyOf(d.country) });
      business.update(p.id, patch);
      if (patch.country) setOrgCountry(p.id, patch.country);
      s.close('saved');
      ui.toast(t('Saved the details for {name}', { name: x.name }), { tone: 'success', icon: 'check', keep: [x.name] });
    });
    s.closed.then(() => { ctl?.abort(); cw.destroy(); });
  }

  /* ---------------------------------------------------------------- Remove business (CHANGES 9): keep everything or delete everything, then Undo */
  function openRemove(id) {
    const p = business.get(id); if (!p) return;
    const made = listMade(p.id).length, mem = brain.count(p.id);
    const cur = business.activeId() === p.id;
    const rest = business.list().filter(x => x.id !== p.id);
    const next = cur ? (rest.find(x => !x.sample) || rest[0] || null) : null;
    const body = document.createElement('div');
    body.className = 'acc-rm';
    body.innerHTML = `
      <div class="acc-rm__who">
        <span class="acc-biz__mono" aria-hidden="true" translate="no" style="--brand:${esc(hexOr(p.colors?.brand))}">${esc(business.monogram(p.name))}</span>
        <span class="acc-rm__text"><span class="acc-rm__name" translate="no">${esc(p.name)}</span><span class="acc-sub">${esc(p.sample ? t('Sample business · demo data') : p.kind === 'crm' ? t('CRM & Accounting') : t(business.stageLabel(p.stage)))}</span>
          <span class="acc-sub tnum">${esc([made ? (made === 1 ? t('1 file') : t('{n} files', { n: made })) : '', mem ? (mem === 1 ? t('1 memory') : t('{n} memories', { n: mem })) : ''].filter(Boolean).join(' · ') || t('Nothing made for it yet'))}</span></span>
      </div>
      <p class="acc-rm__lead" id="acc-rm-q">What should happen to everything you made for it?</p>
      <div class="acc-rm__choices" role="group" aria-labelledby="acc-rm-q">
        <button class="acc-rm__choice" type="button" data-choice="keep">
          <span class="icon-tile">${icon('shield')}</span>
          <span class="acc-rm__ct"><strong>Keep everything</strong><span>${tKeep('{name} leaves your list. Its files, notes, invoices and what Conroy remembers stay safe on this device. Bring it back any time from Account.', { name: p.name }, esc)}</span></span>
        </button>
        <button class="acc-rm__choice acc-rm__choice--del" type="button" data-choice="delete">
          <span class="icon-tile">${icon('trash')}</span>
          <span class="acc-rm__ct"><strong>Delete everything</strong><span>Its files, notes, invoices and Conroy's memories are erased from this device.</span></span>
        </button>
      </div>
      <div class="acc-rm__copy">
        <div data-dl>${dlButton({ label: 'Download its files first', variant: 'ghost', block: true })}</div>
        <p class="acc-sub">${made && mem ? 'One ZIP with its profile, everything made for it and what Conroy remembers. Yours to keep.'
    : made ? 'One ZIP with its profile and everything made for it. Yours to keep.'
      : mem ? 'One ZIP with its profile and what Conroy remembers. Yours to keep.' : 'One ZIP with its profile. Yours to keep.'}</p>
      </div>
      ${next ? `<p class="acc-sub acc-rm__next">${icon('arrow-right', { cls: 'arrow' })}<span>${tKeep('You\'ll switch to {name}.', { name: next.name }, esc)}</span></p>` : ''}`;
    const foot = `<button class="btn btn--ghost btn--block acc-rm__keep" type="button" data-sheet-close>Cancel</button>`;
    const s = ui.openSheet({ title: t('Remove {name}?', { name: p.name }), eyebrow: 'Remove business', body, foot, size: 'sm', className: 'acc-sheet acc-sheet--rm', initialFocus: '[data-choice="keep"]' });
    s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    const unbind = bindDownload(body.querySelector('.dl'), async progress => ({
      filename: `meet-conroy-${slug(p.name)}-${data.jaToday()}.zip`, mime: 'application/zip', data: await businessZip(p, progress),
    }), { name: t('the files for {name}', { name: p.name }) });
    s.closed.then(() => unbind());
    body.querySelectorAll('[data-choice]').forEach(b => b.addEventListener('click', () => { s.close('confirmed'); remove(p, { keep: b.dataset.choice === 'keep' }); }));
  }
  function remove(p, { keep = false } = {}) {
    const undo = business.remove(p.id, { keep });                 // fires mc:business → render
    let undone = false;
    if (!keep) schedulePurge(p.id, PURGE_MS);                     // erased only once the Undo window has passed (stored: survives a reload)
    ui.toast(keep ? t('{name} is kept. Bring it back any time.', { name: p.name }) : t('Removed {name} and everything in it', { name: p.name }), {
      icon: keep ? 'shield' : 'trash', duration: UNDO_MS, keep: [p.name],
      action: { label: t('Undo'), onClick: () => {
        if (undone) return; undone = true;
        cancelPurge(p.id);
        undo();
        ui.toast(t('{name} is back', { name: p.name }), { tone: 'success', icon: 'check', keep: [p.name] });
      } },
    });
    const now = business.active();
    ui.announce(now.blank ? t('Removed {name}. No business yet.', { name: p.name }) : t('Removed {name}. Now using {now}.', { name: p.name, now: now.name }));
    requestAnimationFrame(() => bizHead.focus({ preventScroll: true }));
  }

  /* ================================================================ appearance: language */
  root.querySelector('[data-lang]').addEventListener('click', () => { openLanguageSheet({ eyebrow: 'Language & region' }); }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- language & region: country (js/country.js) */
  const ctryBtn = root.querySelector('[data-country]'), ctryNow = root.querySelector('[data-country-now]');
  function paintCountry() {
    const code = country.getCountry(), name = country.countryName(code), cur = country.currencyOf(code);
    ctryNow.innerHTML = `<span translate="no"><bdi>${esc(name)}</bdi></span> · <span translate="no">${esc(cur)}</span>${country.hasChosenCountry() ? '' : ` · ${esc(t('Guessed from this device'))}`}`;
  }
  paintCountry();
  ctryBtn.addEventListener('click', async () => {
    const code = await country.openCountrySheet({ eyebrow: 'Language & region' });
    paintCountry();
    if (code && root.isConnected && await offerBizCountry(code)) return;
    if (code) { const name = country.countryName(code); ui.toast(t('Country: {country}', { country: name }), { tone: 'success', icon: 'check', keep: [name] }); }
    if (root.isConnected) ctryBtn.focus({ preventScroll: true });
  }, { signal: ctx.signal });
  /**
   * The account's country changed, and the business in use is set to another one (CHANGES-2026-12-12 §R3.3: the country
   * shapes what Conroy and the CRM say): ask once, "Use {country} for this business too?". Yes → the business's country
   * and currency, and its CRM, follow. → true when the question was asked (it says what happened itself).
   */
  async function offerBizCountry(code) {
    const p = business.active();
    if (!p || p.sample || p.blank || !p.country || !country.isCountry(p.country) || String(p.country).toUpperCase() === code) return false;
    const was = String(p.country).toUpperCase(), name = country.countryName(code), old = country.countryName(was);
    const body = document.createElement('div');
    body.className = 'acc-ctry-q';
    body.innerHTML = `<p>${keepAsWritten(t('{business} is set to {old}. Conroy’s advice on registering and tax, and the money it shows, follow the business’s country.', { business: p.name, old }), [p.name])}</p>
      <p class="acc-sub">${esc(t('You can change it any time in Edit details.'))}</p>`;
    const foot = `<button class="btn btn--ghost" type="button" data-keep>${esc(t('Keep {country}', { country: old }))}</button>
      <button class="btn btn--gold" type="button" data-use>${icon('check')}<span>${esc(t('Use {country}', { country: name }))}</span></button>`;
    let use = false;
    const sh = ui.openSheet({ title: 'Use this country for your business too?', eyebrow: 'Language & region', body, foot, size: 'sm', className: 'acc-sheet', initialFocus: '[data-use]' });
    sh.foot.querySelector('[data-use]').addEventListener('click', () => { use = true; sh.close('use'); });
    sh.foot.querySelector('[data-keep]').addEventListener('click', () => sh.close('keep'));
    await sh.closed;
    if (use) {
      business.update(p.id, { country: code, currency: country.currencyOf(code) });
      setOrgCountry(p.id, code);
      ui.toast(t('{business} now uses {country}.', { business: p.name, country: name }), { tone: 'success', icon: 'check', keep: [p.name, name] });
    } else ui.toast(t('Country: {country}', { country: name }), { tone: 'success', icon: 'check', keep: [name] });
    if (root.isConnected) ctryBtn.focus({ preventScroll: true });
    return true;
  }
  window.addEventListener('mc:country', () => { if (root.isConnected) { paintCountry(); renderProfile(); } }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- accounts (js/accounts.js) */
  const acctsEl = root.querySelector('[data-accts]'), acctsHead = root.querySelector('#acc-accts-h');
  function renderAccts() {
    const all = accounts.list(), cur = accounts.current();
    acctsEl.innerHTML = all.map(a => {
      const on = a.id === cur.id, n = accounts.businessesOf(a.id).length, title = accounts.label(a);
      const kind = a.kind === 'crm' ? t('CRM & Accounting') : t('Business');
      const bits = [a.name && a.email ? `<span translate="no"><bdi>${esc(a.email)}</bdi></span>` : '', !a.email ? esc(t('No email yet')) : '', esc(kind),
        `<span class="tnum">${esc(n === 1 ? t('1 business') : t('{n} businesses', { n }))}</span>`].filter(Boolean).join(' · ');
      const inner = `<span class="acc-acct__av" aria-hidden="true" translate="no">${esc((title.trim()[0] || '?').toUpperCase())}</span>
        <span class="list-row__body"><span class="list-row__title"><span translate="no"><bdi>${esc(title)}</bdi></span>${on ? ` <span class="pill pill--gold acc-acct__on">In use</span>` : ''}</span>
          <span class="list-row__sub">${bits}</span></span>`;
      return on
        ? `<li><div class="list-row acc-acct is-on" data-id="${esc(a.id)}" tabindex="-1">${inner}${a.email ? '' : `<span class="list-row__trail"><button class="btn btn--quiet btn--sm" type="button" data-acct-email>${icon('mail')}<span>Add email</span></button></span>`}</div></li>`
        : `<li><button class="list-row acc-acct" type="button" data-account="${esc(a.id)}" aria-label="${esc(t('Switch to the account {name}', { name: title }))}">${inner}
            <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>`;
    }).join('') + `
      <li><a class="list-row acc-acct acc-acct--new" href="#welcome?account=new">
        <span class="icon-tile icon-tile--gold">${icon('plus')}</span>
        <span class="list-row__body"><span class="list-row__title">Open another account</span><span class="list-row__sub">For a new or existing business, under another email.</span></span>
        <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></a></li>`;
  }
  acctsEl.addEventListener('click', e => {
    const sw = e.target.closest('[data-account]');
    if (sw) {
      const a = accounts.switchTo(sw.dataset.account); if (!a) return;
      const name = accounts.label(a);
      ui.toast(t('Switched to {name}', { name }), { tone: 'success', icon: 'check', quiet: true, keep: [name] });
      ui.announce(t('Switched to {name}', { name }));
      requestAnimationFrame(() => acctsEl.querySelector('.acc-acct.is-on')?.focus({ preventScroll: true }));
      return;
    }
    if (e.target.closest('[data-acct-email]')) openAcctEmail();
  }, { signal: ctx.signal });
  /** The account in use has no email yet (made before accounts existed): add one. Only the email is kept. */
  function openAcctEmail() {
    const a = accounts.current();
    const body = document.createElement('div');
    body.className = 'acc-mail';
    body.innerHTML = `<div class="field"><label class="label" for="acc-a-mail">Email for this account</label>
        <input class="input" id="acc-a-mail" type="email" autocomplete="email" maxlength="160" translate="no" aria-describedby="acc-a-mail-err acc-a-mail-hint">
        <span class="hint acc-err" id="acc-a-mail-err" hidden>Type an email like name@example.com.</span>
        <span class="hint" id="acc-a-mail-hint">In the real app you sign in with it. Nothing else is kept.</span></div>`;
    const foot = `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>Save</span></button>`;
    const s = ui.openSheet({ title: t('Add an email'), eyebrow: 'Accounts', body, foot, size: 'sm', className: 'acc-sheet', initialFocus: '#acc-a-mail' });
    const inp = body.querySelector('#acc-a-mail'), err = body.querySelector('#acc-a-mail-err');
    const save = () => {
      const v = inp.value.trim();
      if (!accounts.validEmail(v)) { err.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
      accounts.update(a.id, { email: v });
      s.close('saved');
      ui.toast(t('Email saved'), { tone: 'success', icon: 'check' });
      requestAnimationFrame(() => acctsHead.focus({ preventScroll: true }));
    };
    s.foot.querySelector('[data-save]').addEventListener('click', save);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    inp.addEventListener('input', () => { if (!err.hidden && accounts.validEmail(inp.value)) { err.hidden = true; inp.removeAttribute('aria-invalid'); } });
  }

  /* ---------------------------------------------------------------- appearance: background colour (ground) */
  const resetBtn = root.querySelector('[data-ground-reset]');
  const cw = colorWheel({
    label: 'Background colour', mode: 'ground', value: getGround(),
    onInput: (hex, d) => setGround({ h: d.h, c: d.c }, { persist: false }),                  // live, while the finger moves
    onChange: (hex, d) => { setGround({ h: d.h, c: d.c }); resetBtn.hidden = !isCustom(); },   // chosen: saved ('mc-ground')
  });
  root.querySelector('[data-wheel]').append(cw);
  resetBtn.hidden = !isCustom();
  // a press that the browser cancels (a scroll took over) puts the saved ground back
  cw.querySelector('.cw__btn')?.addEventListener('pointercancel', () => setTimeout(() => { applyGround(); cw.setValue(getGround()); }, 60), { signal: ctx.signal });
  resetBtn.addEventListener('click', () => {
    resetGround(); cw.setValue({ h: 0, c: 0 }); resetBtn.hidden = true;
    ui.toast('Back to the logo black', { icon: 'check' });
    cw.querySelector('.cw__btn')?.focus({ preventScroll: true });
  }, { signal: ctx.signal });
  ctx.onCleanup(() => { cw.destroy(); applyGround(); });          // never leave a preview behind
  // the Night/Day mini previews wear the chosen ground (live while the finger moves)
  const paintTiles = g => {
    const { night, day } = groundColors(g);
    acc.style.setProperty('--acc-night', night.ink); acc.style.setProperty('--acc-night-2', night.char2);
    acc.style.setProperty('--acc-day', day.ink);
  };
  paintTiles(getGround());
  document.addEventListener('mc:ground', e => paintTiles(e.detail || getGround()), { signal: ctx.signal });

  /* ---------------------------------------------------------------- appearance: Night / Day */
  const tiles = [...root.querySelectorAll('[role="radio"][data-theme]')];
  const sync = () => {
    const th = ctx.getTheme();
    tiles.forEach(b => { const on = b.dataset.theme === th; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  };
  sync();
  document.addEventListener('mc:theme', sync, { signal: ctx.signal });
  const applyTheme = (th, from) => {
    if (th === ctx.getTheme()) return;
    const swap = () => { ctx.setTheme(th); sync(); };
    const R = document.documentElement, view = document.getElementById('view');
    const say = () => ui.announce(th === 'day' ? t('Day theme on') : t('Night theme on'));
    if (ctx.reduceMotion || !document.startViewTransition) { swap(); say(); return; }
    const r = from.getBoundingClientRect();
    R.style.setProperty('--acc-wx', `${Math.round(r.left + r.width / 2)}px`);
    R.style.setProperty('--acc-wy', `${Math.round(r.top + r.height / 2)}px`);
    R.classList.add('acc-wipe');
    if (view) view.style.viewTransitionName = 'none';           // one snapshot (the whole page) so the circle wipes everything
    let vt;
    try { vt = document.startViewTransition(swap); } catch (e) { swap(); }
    const done = () => { R.classList.remove('acc-wipe'); if (view) view.style.viewTransitionName = ''; };
    if (vt) vt.finished.then(done, done); else done();
    say();
  };
  tiles.forEach((b, i) => {
    b.addEventListener('click', () => applyTheme(b.dataset.theme, b), { signal: ctx.signal });
    b.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      e.preventDefault(); const n = tiles[(i + k + tiles.length) % tiles.length]; n.focus(); applyTheme(n.dataset.theme, n);
    }, { signal: ctx.signal });
  });

  /* ================================================================ security: the app PIN + Face ID / fingerprint */
  const secEl = root.querySelector('[data-sec]');
  const label = friendlyLabel();                    // the same words as Welcome step 3 (js/unlock.js)
  const how = { 'Face ID': t('Open Meet Conroy with a glance.'), 'Touch ID': t('Open Meet Conroy with a touch.'), 'fingerprint or face unlock': t('Open Meet Conroy with a touch or a glance.'),
    'Windows Hello': t('Open Meet Conroy with Windows Hello: your face, fingerprint or Windows PIN.') }[label] || t('Open Meet Conroy with your device\'s own lock.');
  secEl.innerHTML = `
    <div class="acc-sec-head">
      <p class="eyebrow">Security</p>
      <h2 id="acc-sec-h">Your app lock</h2>
    </div>
    <div class="acc-pin acc-pw" data-pw-block hidden>
      <div class="acc-unlock">
        <span class="icon-tile icon-tile--gold acc-unlock__ic">${icon('lock')}</span>
        <span class="acc-unlock__t" id="acc-pw-t">Password</span>
        <span class="acc-pw__on" data-pw-on hidden>${icon('check-circle', { size: 18 })}<span>On</span></span>
      </div>
      <p class="acc-sub acc-unlock__s" id="acc-pw-s" data-pw-sub></p>
      <button class="btn btn--gold acc-pw__create" type="button" data-pw-create hidden>${icon('lock')}<span>Create your password</span></button>
      <div class="acc-pin__more" data-pw-more hidden>
        <form class="acc-pin__email" data-pw-email novalidate hidden>
          <div class="field pin-email-field">
            <label class="label" for="acc-pw-email">Your email, for password resets</label>
            <input class="input" id="acc-pw-email" type="email" inputmode="email" autocomplete="email" spellcheck="false" placeholder="you@example.com" dir="ltr">
            <p class="small muted">If you forget your password, the code to choose a new one goes here.</p>
          </div>
          <p class="pin__msg" role="status" aria-live="polite"></p>
          <button class="btn btn--solid" type="submit">Save</button>
        </form>
        <ul class="acc-list acc-pin__rows" role="list">
          <li><button class="list-row" type="button" data-pw-change><span class="icon-tile">${icon('edit')}</span>
            <span class="list-row__body"><span class="list-row__title">Change password</span><span class="list-row__sub">Your current password first</span></span>
            <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>
          <li><button class="list-row" type="button" data-pw-forgot><span class="icon-tile">${icon('mail')}</span>
            <span class="list-row__body"><span class="list-row__title">Forgot password?</span><span class="list-row__sub" data-pw-mail translate="no"></span></span>
            <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>
        </ul>
        <div class="acc-pin__after">
          <p class="label" id="acc-pw-after">Lock after</p>
          <div class="chips" role="radiogroup" aria-labelledby="acc-pw-after" aria-describedby="acc-pw-after-s" data-pw-after>
            ${password.LOCK_AFTER.map(o => `<button class="chip" type="button" role="radio" data-ms="${o.ms}" aria-checked="false">${esc({ 0: t('Immediately'), 60000: t('After 1 minute'), 300000: t('After 5 minutes'), 900000: t('After 15 minutes') }[o.ms] || o.label)}</button>`).join('')}
          </div>
          <p class="acc-sub" id="acc-pw-after-s">How long the app can sit in the background before it asks for your password again.</p>
        </div>
      </div>
    </div>
    <div class="acc-pin" data-pin-block>
      <div class="acc-unlock">
        <span class="icon-tile icon-tile--gold acc-unlock__ic">${icon('lock')}</span>
        <span class="acc-unlock__t" id="acc-pin-t">App PIN</span>
        <button class="switch" type="button" role="switch" aria-checked="${pin.isSet()}" aria-labelledby="acc-pin-t" aria-describedby="acc-pin-s" data-pin-switch><span class="switch__track"></span></button>
      </div>
      <p class="acc-sub acc-unlock__s" id="acc-pin-s" data-pin-sub></p>
      <div class="acc-pin__more" data-pin-more hidden>
        <form class="acc-pin__email" data-pin-email novalidate hidden>
          ${pinEmailField('acc-pin-email')}
          <p class="pin__msg" role="status" aria-live="polite"></p>
          <button class="btn btn--solid" type="submit">Save</button>
        </form>
        <ul class="acc-list acc-pin__rows" role="list">
          <li><button class="list-row" type="button" data-pin-change><span class="icon-tile">${icon('edit')}</span>
            <span class="list-row__body"><span class="list-row__title">Change PIN</span><span class="list-row__sub">Your current PIN first</span></span>
            <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>
          <li><button class="list-row" type="button" data-pin-forgot><span class="icon-tile">${icon('mail')}</span>
            <span class="list-row__body"><span class="list-row__title">Forgot PIN?</span><span class="list-row__sub" data-pin-mail translate="no"></span></span>
            <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>
        </ul>
        <div class="acc-pin__after">
          <p class="label" id="acc-pin-after">Lock after</p>
          <div class="chips" role="radiogroup" aria-labelledby="acc-pin-after" aria-describedby="acc-pin-after-s" data-pin-after>
            ${pin.LOCK_AFTER.map(o => `<button class="chip" type="button" role="radio" data-ms="${o.ms}" aria-checked="false">${esc({ 0: t('Immediately'), 60000: t('After 1 minute'), 300000: t('After 5 minutes'), 900000: t('After 15 minutes') }[o.ms] || o.label)}</button>`).join('')}
          </div>
          <p class="acc-sub" id="acc-pin-after-s">How long the app can sit in the background before it asks for your PIN again.</p>
        </div>
      </div>
    </div>
    <div class="acc-face" data-face>
    <div class="acc-unlock">
      <span class="icon-tile icon-tile--gold acc-unlock__ic">${icon(label === 'Face ID' ? 'face-id' : 'fingerprint')}</span>
      <span class="acc-unlock__t" id="acc-unlock-t">${esc(t('Unlock with {label}', { label: labelText(label) }))}</span>
      <button class="switch" type="button" role="switch" aria-checked="${isEnabled()}" aria-labelledby="acc-unlock-t" aria-describedby="acc-unlock-s" data-unlock><span class="switch__track"></span></button>
    </div>
    <p class="acc-sub acc-unlock__s" id="acc-unlock-s" data-unlock-sub>${esc(how)}</p>
    <p class="acc-unlock__msg" role="status" aria-live="polite" data-unlock-msg></p>
    </div>
    <p class="acc-honest">${icon('info')}<span data-honest>Prototype: your PIN and passkey are checked on this device only. The real app checks them on the server, and the iPhone and Android apps use the phone's own Face ID or fingerprint.</span></p>`;
  const sw = secEl.querySelector('[data-unlock]'), msg = secEl.querySelector('[data-unlock-msg]'), subEl = secEl.querySelector('[data-unlock-sub]');
  let sup = null;
  const paintUnlock = () => {
    const on = isEnabled();
    sw.setAttribute('aria-checked', on);
    const blocked = sup && !sup.available && !on;
    sw.setAttribute('aria-disabled', blocked ? 'true' : 'false');
    secEl.querySelector('[data-face]').classList.toggle('is-blocked', !!blocked);
    subEl.textContent = blocked ? t(sup.message) : on ? t('On. You\'ll see it each time you open the app.') : how;
  };
  support().then(r => { sup = r; if (root.isConnected) paintUnlock(); }).catch(() => {});
  document.addEventListener('mc:unlock', paintUnlock, { signal: ctx.signal });
  document.addEventListener('mc:accounts', () => { if (root.isConnected) paintUnlock(); }, { signal: ctx.signal });   // the passkey is per account
  sw.addEventListener('click', async () => {
    if (sw.getAttribute('aria-busy') === 'true') return;
    if (isEnabled()) {
      disable(); msg.textContent = '';
      ui.toast(deviceHasPasskey() ? t('Unlock is off for this account') : t('Unlock is off on this device'), { icon: 'check' });
      return;
    }
    if (sup && !sup.available) {                                   // say why, where it is already written (no second copy)
      ui.announce(t(sup.message));
      subEl.classList.remove('is-flash'); void subEl.offsetWidth; subEl.classList.add('is-flash');
      return;
    }
    // the account's own lock first (js/lock.js confirmLock): a passkey only ever joins an account by its owner
    sw.setAttribute('aria-busy', 'true');
    const sure = await confirmLock();
    if (!root.isConnected) return;
    if (!sure) { sw.removeAttribute('aria-busy'); sw.focus({ preventScroll: true }); return; }
    msg.textContent = t('Follow the prompt on your device…');
    const r = await enable();
    sw.removeAttribute('aria-busy');
    if (!root.isConnected) return;
    if (r.ok) { msg.textContent = ''; ui.toast(t('Unlock with {label} is on', { label: t(r.label) }), { tone: 'success', icon: 'check' }); }
    else msg.textContent = t(r.message);
    paintUnlock();
  }, { signal: ctx.signal });

  /* the app PIN (CHANGES 0.11): on / off (off needs the current PIN), Change PIN, Lock after, Forgot PIN? */
  const pinBlock = secEl.querySelector('[data-pin-block]'), pinSw = secEl.querySelector('[data-pin-switch]'), pinSub = secEl.querySelector('[data-pin-sub]');
  const pinMore = secEl.querySelector('[data-pin-more]'), pinMail = secEl.querySelector('[data-pin-mail]'), afterChips = [...secEl.querySelectorAll('[data-pin-after] .chip')];
  const pinEmail = secEl.querySelector('[data-pin-email]');
  const paintPin = () => {
    const st = pin.state();
    pinSw.setAttribute('aria-checked', String(st.on));
    const blocked = !st.available && !st.on;
    pinSw.setAttribute('aria-disabled', blocked ? 'true' : 'false');
    pinBlock.classList.toggle('is-blocked', blocked);
    pinSub.textContent = blocked ? t(pin.UNAVAILABLE_MESSAGE)
      : st.on ? t('On. Asked each time the app opens, and after the app has been in the background.') : t('Six digits you type each time you open the app.');
    pinMore.hidden = !st.on;
    const m = pin.masked();
    // the address is kept left to right and whole (Arabic too): it moves to its own line rather than breaking at a hyphen
    const line = m ? t('We’ll email a code to {email}', { email: m }) : t('Change it with a code by email'), at = m ? line.indexOf(m) : -1;
    pinMail.innerHTML = at < 0 ? esc(line) : `${esc(line.slice(0, at))}<span class="pin-email" dir="ltr">${esc(m)}</span>${esc(line.slice(at + m.length))}`;
    // no email for PIN resets yet, or still the sample's demo address now that the person has their own business: ask
    pinEmail.hidden = !st.on || !pin.needsOwnEmail();
    afterChips.forEach(c => { const on = Number(c.dataset.ms) === st.lockAfter; c.setAttribute('aria-checked', String(on)); c.tabIndex = on ? 0 : -1; });
  };
  paintPin();
  document.addEventListener('mc:pin', paintPin, { signal: ctx.signal });
  document.addEventListener('mc:business', paintPin, { signal: ctx.signal });   // a new own business: ask for the person's email

  /* a CRM account's password (docs/CHANGES-2026-12-13.md): it replaces the PIN for this account */
  const pwBlock = secEl.querySelector('[data-pw-block]'), pwSub = secEl.querySelector('[data-pw-sub]'), pwOn = secEl.querySelector('[data-pw-on]');
  const pwCreate = secEl.querySelector('[data-pw-create]'), pwMore = secEl.querySelector('[data-pw-more]'), pwMail = secEl.querySelector('[data-pw-mail]');
  const pwEmail = secEl.querySelector('[data-pw-email]'), pwChips = [...secEl.querySelectorAll('[data-pw-after] .chip')];
  const honest = secEl.querySelector('[data-honest]');
  const paintPw = () => {
    const st = password.state();
    pwBlock.hidden = !st.uses;
    // the stronger lock wins: a CRM account never shows the PIN, unless the PIN still guards it (made before passwords)
    pinBlock.hidden = st.uses && (st.on || !pin.isSet());
    honest.textContent = st.uses ? t("Prototype: your password and passkey are checked on this device only. The real app checks them on the server, and the iPhone and Android apps use the phone's own Face ID or fingerprint.")
      : t("Prototype: your PIN and passkey are checked on this device only. The real app checks them on the server, and the iPhone and Android apps use the phone's own Face ID or fingerprint.");
    if (!st.uses) return;
    pwOn.hidden = !st.on;
    pwCreate.hidden = st.on || !st.available;
    pwBlock.classList.toggle('is-blocked', !st.available && !st.on);
    pwSub.textContent = !st.available && !st.on ? t(password.UNAVAILABLE_MESSAGE)
      : st.on ? t('On. Asked each time the app opens, and after the app has been in the background.')
        : pin.isSet() ? t('Until you create one, your app PIN guards this account.')
          : t('You’ll mostly use your CRM on a computer, so it’s protected with a password you type.');
    pwMore.hidden = !st.on;
    const m = st.email ? password.masked(st.email) : '';
    const line = m ? t('We’ll email a code to {email}', { email: m }) : t('Choose a new one with a code by email'), at = m ? line.indexOf(m) : -1;
    pwMail.innerHTML = at < 0 ? esc(line) : `${esc(line.slice(0, at))}<span class="pin-email" dir="ltr">${esc(m)}</span>${esc(line.slice(at + m.length))}`;
    pwEmail.hidden = !st.on || st.hasEmail;
    pwChips.forEach(c => { const on = Number(c.dataset.ms) === st.lockAfter; c.setAttribute('aria-checked', String(on)); c.tabIndex = on ? 0 : -1; });
  };
  paintPw();
  ['mc:password', 'mc:accounts', 'mc:business', 'mc:pin'].forEach(ev => document.addEventListener(ev, () => { if (root.isConnected) paintPw(); }, { signal: ctx.signal }));
  document.addEventListener('mc:lang', () => { if (root.isConnected) paintPw(); }, { signal: ctx.signal });
  pwCreate.addEventListener('click', async () => {
    await openPasswordCreate();
    if (root.isConnected) { paintPw(); if (password.isSet()) secEl.querySelector('[data-pw-change]').focus({ preventScroll: true }); }
  }, { signal: ctx.signal });
  secEl.querySelector('[data-pw-change]').addEventListener('click', () => openPasswordChange().then(() => root.isConnected && paintPw()), { signal: ctx.signal });
  secEl.querySelector('[data-pw-forgot]').addEventListener('click', async () => {
    const changed = await openForgot({ kind: 'password' });
    if (changed) ui.toast(t('Password changed.'), { tone: 'success', icon: 'lock' });
  }, { signal: ctx.signal });
  pwEmail.addEventListener('submit', e => {
    e.preventDefault();
    const input = pwEmail.querySelector('input'), m = pwEmail.querySelector('.pin__msg');
    if (!password.setEmail(input.value)) { m.textContent = t('Type an email like name@example.com.'); m.dataset.tone = 'bad'; input.focus(); return; }
    m.textContent = ''; delete m.dataset.tone; input.value = '';
    paintPw();
    ui.toast(t('Saved'), { tone: 'success', icon: 'check' });
    secEl.querySelector('[data-pw-forgot]').focus({ preventScroll: true });
  }, { signal: ctx.signal });
  const pickPwAfter = c => {
    if (password.setLockAfter(Number(c.dataset.ms))) { paintPw(); ui.announce(t('Lock after: {when}', { when: c.textContent.trim() })); }
  };
  pwChips.forEach((c, i) => {
    c.addEventListener('click', () => pickPwAfter(c), { signal: ctx.signal });
    c.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      e.preventDefault();
      const dir = getComputedStyle(c).direction === 'rtl' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') ? -k : k;
      const n = pwChips[(i + dir + pwChips.length) % pwChips.length]; n.focus(); pickPwAfter(n);
    }, { signal: ctx.signal });
  });
  pinSw.addEventListener('click', async () => {
    if (pinSw.getAttribute('aria-busy') === 'true') return;
    if (pinSw.getAttribute('aria-disabled') === 'true') {
      ui.announce(t(pin.UNAVAILABLE_MESSAGE));
      pinSub.classList.remove('is-flash'); void pinSub.offsetWidth; pinSub.classList.add('is-flash');
      return;
    }
    pinSw.setAttribute('aria-busy', 'true');
    await (pin.isSet() ? openPinOff() : openPinOn());
    pinSw.removeAttribute('aria-busy');
    if (root.isConnected) paintPin();
  }, { signal: ctx.signal });
  pinEmail.addEventListener('submit', e => {
    e.preventDefault();
    const input = pinEmail.querySelector('input'), m = pinEmail.querySelector('.pin__msg');
    if (!pin.setEmail(input.value)) { m.textContent = t('Type an email like name@example.com.'); m.dataset.tone = 'bad'; input.focus(); return; }
    m.textContent = ''; delete m.dataset.tone; input.value = '';
    paintPin();
    ui.toast(t('Saved'), { tone: 'success', icon: 'check' });
    secEl.querySelector('[data-pin-forgot]').focus({ preventScroll: true });   // the row now names where the code goes
  }, { signal: ctx.signal });
  secEl.querySelector('[data-pin-change]').addEventListener('click', () => openPinChange().then(() => root.isConnected && paintPin()), { signal: ctx.signal });
  secEl.querySelector('[data-pin-forgot]').addEventListener('click', async () => {
    const changed = await openForgot();
    if (changed) ui.toast(t('PIN changed.'), { tone: 'success', icon: 'lock' });
  }, { signal: ctx.signal });
  const pickAfter = c => {
    // the chip's own state shows it; screen readers hear it (no toast, which would lie over the next sheet's keys)
    if (pin.setLockAfter(Number(c.dataset.ms))) { paintPin(); ui.announce(t('Lock after: {when}', { when: c.textContent.trim() })); }
  };
  afterChips.forEach((c, i) => {
    c.addEventListener('click', () => pickAfter(c), { signal: ctx.signal });
    c.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      e.preventDefault();
      const dir = getComputedStyle(c).direction === 'rtl' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') ? -k : k;
      const n = afterChips[(i + dir + afterChips.length) % afterChips.length]; n.focus(); pickAfter(n);
    }, { signal: ctx.signal });
  });

  /* ================================================================ your data */
  const dataEl = root.querySelector('[data-datalist]');
  function renderData() {
    const S = business.list().some(p => p.sample) && business.isSample();
    const readyN = DEMO.purchases.filter(p => p.status === 'confirmed').length, waitN = DEMO.purchases.length - readyN;
    dataEl.innerHTML = `
      <li><a class="list-row" href="#my-data"><span class="icon-tile icon-tile--gold">${icon('zip')}</span>
        <span class="list-row__body"><span class="list-row__title">Download all my data</span><span class="list-row__sub">One ZIP: every business, what you made, and more</span></span>
        <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></a></li>
      <li><a class="list-row" href="#purchases"><span class="icon-tile">${icon('bag')}</span>
        <span class="list-row__body"><span class="list-row__title">Purchases</span>${S
          ? `<span class="list-row__sub tnum">${readyN} ready${waitN ? ` · ${waitN} waiting for payment` : ''}</span>`
          : '<span class="list-row__sub">What you buy, ready to download</span>'}</span>
        <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></a></li>
      <li><button class="list-row" type="button" data-privacy><span class="icon-tile">${icon('shield')}</span>
        <span class="list-row__body"><span class="list-row__title">Privacy</span><span class="list-row__sub">What we keep, and who can see it</span></span>
        <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>`;
  }
  dataEl.addEventListener('click', e => {
    if (!e.target.closest('[data-privacy]')) return;
    ui.openSheet({
      title: 'Your data, in plain words', eyebrow: 'Privacy', size: 'md', className: 'acc-sheet',
      body: `<ul class="acc-pv" role="list">
        <li>${icon('download')}<span><strong>Everything you make is yours.</strong> Every item has a Download button. Downloading is included and doesn't use your plan.</span></li>
        <li>${icon('store')}<span><strong>Your businesses stay on this phone.</strong> In this prototype, your business profiles and what you make are kept on this device only.</span></li>
        <li>${icon('lock')}<span><strong>Only you can open your files.</strong> Private files use secure links that expire after a short time.</span></li>
        <li>${icon('cloud')}<span><strong>Your notes are backed up safely.</strong> Notes and recordings sync to your account as an encrypted backup.</span></li>
        <li>${icon('zip')}<span><strong>Take a copy any time.</strong> Download all my data gives you one ZIP. That's your right to access and move your data under Jamaica's Data Protection Act 2020.</span></li>
        <li>${icon('check-circle')}<span><strong>A copy is not a delete.</strong> Downloading keeps a copy for you. It doesn't delete your account.</span></li>
      </ul>
      <p class="acc-owner acc-pv__open">[Owner to fill in: link to the full Privacy Notice]</p>`,
      foot: `<a class="btn btn--ghost btn--block" href="#my-data" data-sheet-close>${icon('zip')}<span>Download all my data</span></a>`,
    });
  }, { signal: ctx.signal });

  /* ================================================================ render + keep in step with the active business */
  const renderAll = opts => { renderProfile(); renderBizs(opts); renderAccts(); renderData(); };
  renderAll();
  ctx.onCleanup(accounts.onChange(() => { if (root.isConnected) renderAll(); }));
  ctx.onCleanup(crm.onChange(d => { if (root.isConnected && d && d.businessId === business.activeId()) renderProfile(); }));   // seats in Plan
  document.addEventListener('mc:business', () => { renderAll({ fresh: freshId }); freshId = null; }, { signal: ctx.signal });
  document.addEventListener('mc:made', () => renderBizs(), { signal: ctx.signal });

  /* ================================================================ Delete my account: calm, in-page, demo-safe */
  const opener = root.querySelector('.acc-delete__open'), panel = root.querySelector('#acc-del-panel');
  const askEl = panel.querySelector('.acc-del__ask'), doneEl = panel.querySelector('.acc-del__done');
  const check = panel.querySelector('[data-understand]'), final = panel.querySelector('[data-final]');
  const setOpen = (open, focusEl) => {
    opener.setAttribute('aria-expanded', open);
    panel.hidden = !open; root.querySelector('.acc-delete').classList.toggle('is-open', open);
    if (open) { askEl.hidden = false; doneEl.hidden = true; check.checked = false; final.disabled = true; }
    (focusEl || (open ? askEl.querySelector('.acc-del__lead') : opener)).focus();
  };
  opener.addEventListener('click', () => setOpen(opener.getAttribute('aria-expanded') !== 'true'), { signal: ctx.signal });
  check.addEventListener('change', () => { final.disabled = !check.checked; }, { signal: ctx.signal });
  panel.querySelector('[data-keep]').addEventListener('click', () => { setOpen(false); ui.toast('Good. Your account stays just as it is.', { icon: 'check' }); }, { signal: ctx.signal });
  final.addEventListener('click', () => {
    if (!check.checked) return;
    askEl.hidden = true; doneEl.hidden = false;
    doneEl.querySelector('.acc-del__lead').focus();
    ui.announce(t('This is a demo, so nothing was deleted.'));
  }, { signal: ctx.signal });
  panel.querySelector('[data-done]').addEventListener('click', () => setOpen(false), { signal: ctx.signal });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }, { signal: ctx.signal });

  /* ================================================================ the moment: About wakes up as it scrolls in */
  const about = root.querySelector('.acc-about');
  fitWord(about.querySelector('.acc-about__word span'));
  if (ctx.reduceMotion || !('IntersectionObserver' in window)) { about.classList.add('is-on'); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); about.classList.add('is-on'); } }, { threshold: .28 });
  io.observe(about);
  ctx.onCleanup(() => io.disconnect());
}

/** The giant wordmark spans the band: measure "MEETCONROY" in Cinzel once fonts are in, store the width in em. */
/** A business's CRM follows the business's country: its tax office, the sales-tax name and the currency (§R3.3, §R3.4). */
function setOrgCountry(id, code) {
  try { const o = crm.get(id); if (o && !o.sample) crm.update(id, { country: code, currency: country.currencyOf(code) }); } catch (e) {}
}
function fitWord(el) {
  if (!el) return;
  const run = () => {
    const cs = getComputedStyle(el), cv = document.createElement('canvas').getContext('2d');
    cv.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const track = (parseFloat(cs.letterSpacing) || 0) / (parseFloat(cs.fontSize) || 1);
    const tx = el.textContent.trim();
    const em = cv.measureText(tx).width / 100 + track * tx.length;
    if (em > 1) el.style.setProperty('--em', em.toFixed(3));
  };
  run();
  document.fonts?.load('800 40px Cinzel').then(run).catch(() => {});
}
