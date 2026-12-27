// #crm · CRM & Accounting (CHANGES-2026-12-12 §R3.4, §R3.5). Owned by the CRM builder. CSS: css/views/crm.css
// (.v-crm; sheets opened here carry .crm-sheet). Data: js/crm.js (per business), accounts: js/accounts.js.
//
// Top: the company's name, large, with "CRM & Accounting" under it, then the organisation chart: the owner → each
// department (its manager) → that department's people (line staff). Add / rename / remove departments; add, change or
// remove people (name, email, Manager or Staff, access areas with department defaults). Places (from Welcome's
// "People per department") show as "Waiting for a name" until the owner names them; they are not billed until then.
// "View as" (owner only) re-renders the whole screen with only the areas that person may use (tabs, accounting cards,
// the cloud computer, the team, the plan) and says plainly that the real app enforces it on the server.
// The same CRM for everyone (tabs): Customers (search, add, notes, CSV) · Deals (New → Talking → Quote sent → Won / Lost)
// · Tasks (who, due, done) · Accounting (Invoices → #invoice, Money in, Expenses & bills, Accounts, Reports as PDFs,
// Sales tax named for the country with the rate they enter) · Cloud computer (a labelled preview: the country's tax
// website in the address bar, an upload tray from the CRM or the phone, a filing checklist; Meet Conroy never stores the
// tax login). Plan and people (Part C, decided 23 December 2026; every price from js/crm.js): the business price
// (US$35 until the cloud computer opens, then US$39), US$14 for each extra person, US$20 for each 10 client companies
// (a stepper), the bill, places waiting for a name (not billed), the extras and their monthly limit.
// The menu: View as, Plan and people, Rename company, Quotes & Invoices, Open another account (#welcome?account=new).
// No CRM yet for this business: a short setup (company, you, departments with people per department, the plan) right here.
// Country facts come from js/country.js (loaded softly: Jamaica's pack is the fallback until it is there).
import * as crm from '../crm.js';
import * as AQ from '../ask.js';
import { ownInvoices } from './invoice.js';
import { csv, makePDF, slug } from '../downloads.js';
import { CREDIT_SITE } from '../credit.js';
import { keepAsWritten, runDownload, dlButton } from '../ui.js';

export const meta = { title: 'CRM & Accounting' };

/* ------------------------------------------------------------------ country (js/country.js, loaded softly) */
let C = null;
const countryReady = import('../country.js').then(m => { C = m; }).catch(() => {});
const JAMAICA = { code: 'JM', name: 'Jamaica', currency: 'JMD', salesTax: 'GCT',
  registry: { name: 'Companies Office of Jamaica', url: 'https://www.orcjamaica.com' },
  tax: { name: 'Tax Administration Jamaica', url: 'https://www.jamaicatax.gov.jm' }, known: true };
function countryInfo(code) {
  try { const i = C && C.countryInfo ? C.countryInfo(code) : null; if (i && i.code) return i; } catch (e) {}
  return JAMAICA;
}
const hostOf = url => { try { return new URL(url).host.replace(/^www\./, ''); } catch (e) { return ''; } };   // shown like a phone browser's address bar

/* ------------------------------------------------------------------ helpers shared by setup + main */
function initials(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] || '') + (w[1]?.[0] || '')).toUpperCase();
}

export async function mount(root, ctx) {
  await countryReady;                                            // a local module, already prefetched: no network wait
  const org = crm.get(ctx.biz.id);
  if (!org) return mountSetup(root, ctx, () => mountMain(root, ctx));
  return mountMain(root, ctx);
}

/* ================================================================== setup: a business without a CRM yet */
function mountSetup(root, ctx, done) {
  const { ui, icon, esc, t, business, data } = ctx;
  const biz = ctx.biz;
  const deptLabel = n => DEPT_LABEL(t, n);
  if (biz.blank) {
    root.innerHTML = `
    <div class="crm crm--setup">
      <header class="crm-hero crm-hero--setup">
        <div class="crm-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
        <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>CRM &amp; Accounting</span></p>
        <h1 class="display crm-hero__title"><span class="mask"><span>Your team.</span></span><span class="mask"><span class="gold">One place.</span></span></h1>
        <p class="lede">Add a business first, then your CRM gets your company's name at the top.</p>
      </header>
      <div class="crm-setup__go">
        <a class="btn btn--gold" href="#welcome?add=1">${icon('plus')}<span>Add a business</span></a>
        <a class="btn btn--ghost" href="#welcome?account=new">${icon('users')}<span>Open another account</span></a>
      </div>
    </div>`;
    requestAnimationFrame(() => root.querySelector('.crm-hero')?.classList.add('is-in'));
    return;
  }
  const S = {
    company: business.hasOwnName(biz) ? biz.name : '', name: biz.owner || '', email: '',
    depts: [{ name: 'Sales', seats: 1 }, { name: 'Accounting', seats: 1 }],
  };
  const wrap = document.createElement('div');
  wrap.className = 'crm crm--setup';
  wrap.innerHTML = `
    <header class="crm-hero crm-hero--setup">
      <div class="crm-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
      <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>CRM &amp; Accounting</span></p>
      <h1 class="display crm-hero__title"><span class="mask"><span>Your team.</span></span><span class="mask"><span class="gold">One place.</span></span></h1>
      <p class="lede">Customers, deals, tasks and your accounts, for everyone on your team. Your company's name sits at the top.</p>
    </header>
    <form class="card card--raised crm-setup" novalidate>
      <div class="field"><label class="label" for="crm-s-co">What's your company called?</label>
        <input class="input" id="crm-s-co" autocomplete="organization" maxlength="120" translate="no" aria-describedby="crm-s-co-err">
        <span class="hint crm-err" id="crm-s-co-err" hidden>Give your company a name, even a working one.</span></div>
      <div class="crm-setup__two">
        <div class="field"><label class="label" for="crm-s-name">Your name</label><input class="input" id="crm-s-name" autocomplete="name" maxlength="80" translate="no"></div>
        <div class="field"><label class="label" for="crm-s-email">Your email</label><input class="input" id="crm-s-email" type="email" autocomplete="email" maxlength="160" translate="no" aria-describedby="crm-s-email-err">
          <span class="hint crm-err" id="crm-s-email-err" hidden>Type an email like name@example.com.</span></div>
      </div>
      <fieldset class="crm-setup__depts">
        <legend class="label">Departments</legend>
        <p class="hint">Pick the ones you have. You can rename any of them later.</p>
        <div class="chips" role="group" aria-label="Suggested departments" data-chips></div>
        <div class="crm-setup__name">
          <label class="sr-only" for="crm-s-new">Name a department</label>
          <input class="input" id="crm-s-new" maxlength="60" placeholder="Name a department" translate="no">
          <button class="btn btn--ghost" type="button" data-add-dept>${icon('plus')}<span>Add</span></button>
        </div>
      </fieldset>
      <section class="crm-setup__people" aria-labelledby="crm-s-ppl-h">
        <h2 class="label" id="crm-s-ppl-h">People per department</h2>
        <p class="hint">How many people in each department need access?</p>
        <ul class="crm-steppers" role="list" data-steppers></ul>
      </section>
      <section class="crm-setup__plan" aria-labelledby="crm-s-plan-h">
        <h2 class="crm-setup__plan-h" id="crm-s-plan-h">Your plan</h2>
        <p class="crm-setup__line">${esc(t('{business} a month for your business · {extra} for each extra person', { business: data.usd(crm.businessUSD()), extra: data.usd(crm.EXTRA_PERSON_USD) }))}</p>
        <p class="crm-setup__sum tnum" aria-live="polite" data-sum></p>
        <p class="crm-sub">${esc(crm.priceWords().billing)}</p>
        ${crm.priceWords().cloudNote ? `<p class="crm-sub">${esc(crm.priceWords().cloudNote)}</p>` : ''}
      </section>
      <button class="btn btn--gold btn--block" type="submit">${icon('check')}<span>Set up my CRM</span></button>
    </form>
    <p class="crm-setup__other"><a class="link" href="#welcome?account=new">Open another account</a> <span class="crm-sub">for another business, under another email.</span></p>`;
  root.replaceChildren(wrap);
  requestAnimationFrame(() => wrap.querySelector('.crm-hero')?.classList.add('is-in'));
  const $ = s => wrap.querySelector(s);
  const co = $('#crm-s-co'), nm = $('#crm-s-name'), em = $('#crm-s-email'), nw = $('#crm-s-new');
  co.value = S.company; nm.value = S.name;
  const chipsEl = $('[data-chips]'), stepEl = $('[data-steppers]'), sumEl = $('[data-sum]');
  const has = n => S.depts.some(d => d.name.toLowerCase() === n.toLowerCase());
  function paint() {
    const custom = S.depts.filter(d => !crm.SUGGESTED_DEPARTMENTS.includes(d.name)).map(d => d.name);
    chipsEl.innerHTML = [...crm.SUGGESTED_DEPARTMENTS, ...custom].map(n => {
      const l = deptLabel(n);
      return `<button class="chip" type="button" aria-pressed="${has(n)}" data-chip="${esc(n)}">${has(n) ? icon('check') : icon('plus')}${l != null ? esc(l) : `<span translate="no"><bdi>${esc(n)}</bdi></span>`}</button>`;
    }).join('');
    stepEl.innerHTML = S.depts.length ? S.depts.map((d, i) => {
      const l = deptLabel(d.name), label = l != null ? esc(l) : `<span translate="no"><bdi>${esc(d.name)}</bdi></span>`;
      return `<li class="crm-step"><span class="crm-step__name" id="crm-s-st-${i}">${label}</span>
        <span class="crm-step__ctl" role="group" aria-labelledby="crm-s-st-${i}">
          <button class="btn btn--icon btn--sm" type="button" data-step="-1" data-i="${i}" aria-label="${esc(t('Fewer people in {dept}', { dept: l ?? d.name }))}" ${d.seats <= 0 ? 'disabled' : ''}>${icon('minus')}</button>
          <span class="crm-step__n tnum" aria-live="polite">${esc(d.seats === 1 ? t('1 person') : t('{n} people', { n: d.seats }))}</span>
          <button class="btn btn--icon btn--sm" type="button" data-step="1" data-i="${i}" aria-label="${esc(t('More people in {dept}', { dept: l ?? d.name }))}">${icon('plus')}</button>
        </span></li>`;
    }).join('') : `<li class="crm-sub">Pick a department above, or name your own.</li>`;
    // you + every place counted here (none has a name yet, so this is the total once everyone has joined)
    const n = 1 + S.depts.reduce((k, d) => k + d.seats, 0), total = data.usd(crm.priceFor({ people: n }));
    sumEl.textContent = n === 1 ? t('1 person (you) · {total} a month', { total }) : t('{n} people, you included · {total} a month when everyone has joined', { n, total });
  }
  paint();
  wrap.addEventListener('click', e => {
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      const n = chip.dataset.chip;
      if (has(n)) S.depts = S.depts.filter(d => d.name.toLowerCase() !== n.toLowerCase());
      else S.depts.push({ name: n, seats: 1 });
      paint(); wrap.querySelector(`[data-chip="${CSS.escape(n)}"]`)?.focus({ preventScroll: true });
      return;
    }
    const st = e.target.closest('[data-step]');
    if (st) {
      const d = S.depts[Number(st.dataset.i)]; if (!d) return;
      d.seats = Math.max(0, Math.min(500, d.seats + Number(st.dataset.step)));
      const key = `[data-step="${st.dataset.step}"][data-i="${st.dataset.i}"]`;
      paint();
      const again = wrap.querySelector(key);
      (again && !again.disabled ? again : wrap.querySelector(`[data-step="1"][data-i="${st.dataset.i}"]`))?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-add-dept]')) addNamed();
  });
  function addNamed() {
    const n = nw.value.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!n) { nw.focus(); return; }
    if (!has(n)) S.depts.push({ name: n, seats: 1 });
    nw.value = ''; paint(); nw.focus();
    ui.announce(t('Added {dept}', { dept: n }));
  }
  nw.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addNamed(); } });
  co.addEventListener('input', () => { $('#crm-s-co-err').hidden = true; });
  em.addEventListener('input', () => { $('#crm-s-email-err').hidden = true; });
  wrap.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const company = co.value.replace(/\s+/g, ' ').trim();
    if (!company) { $('#crm-s-co-err').hidden = false; co.focus(); return; }
    const email = em.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $('#crm-s-email-err').hidden = false; em.focus(); return; }
    const org = crm.create({ businessId: biz.id, company, owner: { name: nm.value.trim(), email }, departments: S.depts });
    if (!org) { ui.toast(t("Couldn't set up the CRM. Try again."), { tone: 'warn', icon: 'alert' }); return; }
    if (!crm.saved()) ui.toast(t("This device's storage is full, so the CRM lives until you close the app."), { tone: 'warn', icon: 'alert' });
    else ui.toast(t('Your CRM is ready'), { tone: 'success', icon: 'check' });
    done();
    requestAnimationFrame(() => root.querySelector('h1')?.focus({ preventScroll: true }));
  });
}

/* department and category names: the suggested ones are UI words (translated), the rest are the person's own */
function DEPT_LABEL(t, name) {
  switch (name) {
    case 'Sales': return t('Sales');
    case 'Accounting': return t('Accounting');
    case 'Customer service': return t('Customer service');
    case 'Operations': return t('Operations');
    case 'Marketing': return t('Marketing');
    case 'Human resources': return t('Human resources');
    default: return null;
  }
}
function CAT_LABEL(t, name) {
  switch (name) {
    case 'Stock and supplies': return t('Stock and supplies');
    case 'Rent': return t('Rent');
    case 'Utilities': return t('Utilities');
    case 'Wages': return t('Wages');
    case 'Marketing': return t('Marketing');
    case 'Transport': return t('Transport');
    case 'Equipment': return t('Equipment');
    case 'Other costs': return t('Other costs');
    default: return null;
  }
}

/* ================================================================== the CRM */
function mountMain(root, ctx) {
  const { data, ui, icon, esc, t, business, DEMO } = ctx;
  const biz = ctx.biz, bizId = biz.id, sampleBiz = business.isSample(biz);
  let org = crm.get(bizId);
  const S = {
    viewAs: ui.session.get(`crm-viewas-${bizId}`, 'owner'),
    tab: ctx.params.get('tab') || ui.store.get('crm-tab', 'customers'),
    q: '', taskFilter: 'open', allExp: false, allInc: false,
    tray: new Map(),                                              // files picked from the phone this session (never stored)
  };
  if (!crm.person(org, S.viewAs)) S.viewAs = 'owner';

  /* ---- small helpers */
  const today = data.jaToday(), month = today.slice(0, 7);
  const inMonth = iso => String(iso || '').slice(0, 7) === month;
  const monthLabel = () => data.fmtDate(`${month}-01`, { month: 'long', year: 'numeric' });
  // the org's own country (set when the CRM was made, changed with the business in Account), then the business's, then the
  // account's: the same order Conroy uses (advice.countryOf), so the CRM and Conroy always name the same offices
  const info = () => countryInfo(sampleBiz ? 'JM' : (org.country || biz.country || undefined));
  const isOwner = () => S.viewAs === 'owner';
  const can = area => crm.canSee(org, S.viewAs, area);
  const me = () => crm.person(org, S.viewAs) || crm.person(org, 'owner');
  const deptLabel = n => DEPT_LABEL(t, n);
  const deptHTML = n => { const l = deptLabel(n); return l != null ? esc(l) : `<span translate="no"><bdi>${esc(n)}</bdi></span>`; };
  const deptText = n => deptLabel(n) ?? n;
  const catText = n => CAT_LABEL(t, n) ?? n;
  const catHTML = n => { const l = CAT_LABEL(t, n); return l != null ? esc(l) : `<span translate="no"><bdi>${esc(n)}</bdi></span>`; };
  const roleText = r => (r === 'owner' ? t('Owner') : r === 'manager' ? t('Manager') : t('Staff'));
  const nameHTML = p => (p.name ? `<span translate="no"><bdi>${esc(p.name)}</bdi></span>` : `<span class="crm-open">${esc(t('Waiting for a name'))}</span>`);
  const nameText = p => p.name || t('Waiting for a name');
  const money = n => fmtMoney(n, org.currency);
  const sampleTag = () => (org.sample ? `<span class="pill pill--caps crm-sample">Sample</span>` : '');
  const dueText = iso => {
    if (!iso) return '';
    const n = data.daysBetween(today, iso);
    return n === 0 ? t('Due today') : n === 1 ? t('Due tomorrow') : n === -1 ? t('Due yesterday') : n < 0 ? t('{n} days late', { n: -n }) : t('Due {date}', { date: data.fmtDate(iso, { day: 'numeric', month: 'short' }) });
  };
  function fmtMoney(n, cur = 'JMD') {
    const v = Number(n) || 0;
    if (cur === 'JMD') return data.jmd(v);
    if (cur === 'USD') return data.usd(v);
    try { if (C && C.money) return C.money(v, cur); } catch (e) {}
    try { return new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: cur, maximumFractionDigits: Math.round(v) === v ? 0 : 2, numberingSystem: 'latn' }).format(v); }
    catch (e) { return `${cur} ${v.toLocaleString('en')}`; }
  }

  /* ---- the books: invoices (Quotes & Invoices), money in, expenses and bills */
  function invoices() {
    if (sampleBiz) return DEMO.invoices.filter(i => i.status !== 'quote').map(i => ({ id: i.id, client: i.client, issued: i.issued, due: i.due, paid: i.status === 'paid', total: data.invoiceTotal(i) }));
    return ownInvoices(biz).filter(i => i.type === 'invoice' && i.status !== 'draft')
      .map(i => ({ id: i.id, client: i.client, issued: i.issued, due: i.due, paid: i.status === 'paid', total: (i.items || []).reduce((s, x) => s + x.qty * x.price, 0) }));
  }
  function books() {
    const inv = invoices(), sum = (a, f = x => x.amount) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
    const paidInv = inv.filter(i => i.paid && inMonth(i.issued)), owedInv = inv.filter(i => !i.paid);
    const incomeM = org.income.filter(x => inMonth(x.date));
    const costsM = org.expenses.filter(x => inMonth(x.date));
    const cats = {}; costsM.forEach(x => { cats[x.category] = (cats[x.category] || 0) + x.amount; });
    const outM = costsM.filter(x => x.paid);
    const bills = org.expenses.filter(x => x.kind === 'bill' && !x.paid);
    const salesInv = sum(paidInv, x => x.total), salesOther = sum(incomeM), sales = salesInv + salesOther, costs = sum(costsM);
    const rate = org.salesTax.rate, tax = rate != null ? Math.round(sales * rate) / 100 : null;
    return { inv, paidInv, owedInv, incomeM, costsM, cats, outM, bills, salesInv, salesOther, sales, costs, profit: sales - costs,
      cashIn: sales, cashOut: sum(outM), owedToYou: sum(owedInv, x => x.total), billsDue: sum(bills), equipment: sum(org.expenses.filter(x => x.category === 'Equipment')), rate, tax };
  }

  /* ---- the skeleton */
  root.innerHTML = `
  <div class="crm">
    <header class="crm-hero" data-hero></header>
    <div data-viewing></div>
    <div class="crm-lead" data-lead hidden></div>
    <section class="crm-team" aria-labelledby="crm-team-h" data-team></section>
    <section class="crm-work" aria-labelledby="crm-work-h" data-work></section>
    <section class="card card--gold circuit crm-plan" aria-labelledby="crm-plan-h" data-plan></section>
  </div>`;
  const $ = s => root.querySelector(s);
  const heroEl = $('[data-hero]'), viewEl = $('[data-viewing]'), teamEl = $('[data-team]'), workEl = $('[data-work]'), planEl = $('[data-plan]');
  const leadEl = $('[data-lead]');

  /* ================================================================ hero */
  function renderHero() {
    const company = org.company || biz.name, n = crm.peopleCount(org);
    heroEl.innerHTML = `
      <div class="crm-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
      <div class="crm-hero__eyes">
        <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>Your CRM</span></p>${sampleTag()}
      </div>
      <h1 class="display crm-hero__co" translate="no" tabindex="-1"><bdi>${esc(company)}</bdi></h1>
      <p class="crm-hero__sub">CRM &amp; Accounting</p>
      <ul class="crm-hero__facts" role="list">
        <li>${icon('users')}<span class="tnum">${esc(n === 1 ? t('1 person') : t('{n} people', { n }))}</span></li>
        <li>${icon('layers')}<span class="tnum">${esc(org.departments.length === 1 ? t('1 department') : t('{n} departments', { n: org.departments.length }))}</span></li>
        <li>${icon('user')}<span class="tnum">${esc(org.customers.length === 1 ? t('1 customer') : t('{n} customers', { n: org.customers.length }))}</span></li>
      </ul>
      <div class="crm-hero__acts">
        ${isOwner() ? `<button class="btn btn--solid btn--sm" type="button" data-act="viewas" data-fk="viewas">${icon('eye')}<span>View as</span></button>
          <button class="btn btn--icon" type="button" data-act="menu" data-fk="menu" aria-haspopup="dialog" aria-label="CRM menu">${icon('more')}</button>`
        : `<button class="btn btn--solid btn--sm" type="button" data-act="viewas-off" data-fk="viewas-off"><span class="crm-mirror" data-mirror>${icon('chevron-left')}</span><span>Back to my view</span></button>`}
      </div>
      ${jumpHTML()}`;
  }
  /** The work areas, one tap from the top (the chart can be long for a big team): each opens its tab and goes to it. */
  function jumpHTML() {
    const tabs = TABS.filter(x => x.ok()); if (!tabs.length) return '';
    return `<nav class="crm-jump" aria-label="Go to an area"><span class="crm-jump__l" aria-hidden="true">Go to</span>
      <ul class="crm-jump__list" role="list">${tabs.map(x => `<li><button class="chip crm-jump__b" type="button" data-act="jump" data-to="${x.id}" data-fk="jump-${x.id}">${icon(x.ic)}<span>${esc(tabLabel(x.id))}</span></button></li>`).join('')}</ul></nav>`;
  }

  /* ================================================================ "View as" banner */
  function renderViewing() {
    if (isOwner()) { viewEl.innerHTML = ''; return; }
    const p = me(), areas = p.areas.map(a => crm.areaLabel(a));
    viewEl.innerHTML = `
      <div class="card card--neural crm-viewing" role="status">
        <div class="crm-viewing__who">
          <span class="crm-av crm-av--lg${p.name ? '' : ' crm-av--open'}" aria-hidden="true" translate="no">${p.name ? esc(initials(p.name)) : icon('user')}</span>
          <div class="crm-viewing__text">
            <p class="crm-viewing__t">${keepAsWritten(t('Viewing as {name}', { name: nameText(p) }), p.name ? [p.name] : [])}</p>
            <p class="crm-viewing__s">${esc(roleText(p.role))} · ${deptHTML(p.departmentName)}</p>
          </div>
        </div>
        <p class="crm-viewing__areas">${areas.length ? `${esc(t('Sees:'))} ${esc(areas.join(' · '))}` : esc(t('No areas yet. Nothing in the CRM is open to this person.'))}</p>
        <p class="crm-note">${icon('info')}<span>In the real app each person signs in with their own email and password, and the server enforces what they can see.</span></p>
      </div>`;
  }

  /* ================================================================ the organisation chart */
  function nodeHTML(p, d) {
    const areas = p.areas.map(a => crm.areaLabel(a)).join(' · ');
    const edit = can('team');
    const tag = edit ? 'button' : 'div';
    return `<${tag} class="crm-node${p.name ? '' : ' crm-node--open'}"${edit ? ` type="button" data-act="person" data-id="${esc(p.id)}" data-fk="person-${esc(p.id)}"` : ''}>
      <span class="crm-av${p.name ? '' : ' crm-av--open'}" aria-hidden="true" translate="no">${p.name ? esc(initials(p.name)) : icon('plus')}</span>
      <span class="crm-node__body">
        <span class="crm-node__top"><span class="crm-node__name">${nameHTML(p)}</span><span class="pill ${p.role === 'manager' ? 'pill--gold' : ''} crm-role">${esc(roleText(p.role))}</span></span>
        ${p.email ? `<span class="crm-node__mail" translate="no"><bdi>${esc(p.email)}</bdi></span>` : ''}
        <span class="crm-node__areas">${areas ? esc(areas) : esc(t('No areas yet'))}</span>
      </span></${tag}>`;
  }
  /**
   * One department in the chart (CHANGES-2026-12-12 §R3.4, an organisation chart that scales): its head, the manager, then
   * the people under the manager (indented, with a connector line). Places waiting for a name are ONE row ("{n} places
   * waiting for a name", "Not billed until it has a name.", with "Name a person", which opens the next one). A department
   * with more than two rows under the manager starts folded behind "{n} people · {m} waiting for a name"; the choice is
   * kept for this session.
   */
  function deptHTMLFull(d) {
    const named = d.people.filter(p => p.name), open = d.people.filter(p => !p.name), namedN = named.length;   // named people only: places waiting show on their own row
    let lead = named.filter(p => p.role === 'manager');
    if (!lead.length) { const om = open.find(p => p.role === 'manager'); if (om) lead = [om]; }
    // "Who leads this department?" → "Me for now": the owner heads it until someone else does (B46, review R-3)
    const ownerLead = !lead.length && d.lead === 'owner' ? `<ul class="crm-dept__people crm-dept__lead" role="list"><li><div class="crm-node crm-node--owner">
              <span class="crm-av crm-av--gold" aria-hidden="true" translate="no"><bdi>${esc(initials(org.owner.name) || 'O')}</bdi></span>
              <span class="crm-node__body"><span class="crm-node__top"><span class="crm-node__name">${org.owner.name ? `<span translate="no"><bdi>${esc(org.owner.name)}</bdi></span>` : esc(t('You'))}</span><span class="pill pill--gold crm-role">${esc(t('Manager'))}</span></span>
              <span class="crm-node__areas">${esc(t('Me for now'))}</span></span></div></li></ul>` : '';
    const staff = named.filter(p => !lead.includes(p)), seats = open.filter(p => !lead.includes(p));
    const edit = can('team');
    const seatsRow = !seats.length ? '' : seats.length === 1 ? `<li>${nodeHTML(seats[0], d)}</li>`
      : `<li><div class="crm-node crm-node--open crm-node--seats">
          <span class="crm-av crm-av--open" aria-hidden="true">${icon('users')}</span>
          <span class="crm-node__body">
            <span class="crm-node__top"><span class="crm-node__name tnum">${esc(t('{n} places waiting for a name', { n: seats.length }))}</span></span>
            <span class="crm-node__areas">${esc(t('Not billed until it has a name.'))}</span>
          </span>
          ${edit ? `<button class="btn btn--ghost btn--sm crm-node__name-btn" type="button" data-act="person" data-id="${esc(seats[0].id)}" data-fk="seat-${esc(d.id)}" aria-describedby="crm-d-${esc(d.id)}">${icon('plus')}<span>Name a person</span></button>` : ''}</div></li>`;
    const rows = staff.length + (seats.length ? 1 : 0);
    const key = `crm-fold-${bizId}`, folds = ui.session.get(key, {}) || {};
    const shut = rows > 2 ? folds[d.id] !== false : folds[d.id] === true;
    const parts = [staff.length ? (staff.length === 1 ? t('1 person') : t('{n} people', { n: staff.length })) : '',
      seats.length ? t('{n} waiting for a name', { n: seats.length }) : ''].filter(Boolean).join(' · ');
    const under = rows ? `
            ${rows > 2 || folds[d.id] != null ? `<button class="crm-dept__fold" type="button" data-act="fold" data-id="${esc(d.id)}" data-fk="fold-${esc(d.id)}" aria-expanded="${!shut}" aria-controls="crm-ds-${esc(d.id)}">
              <span class="crm-dept__chev" aria-hidden="true">${icon('chevron-down', { size: 18 })}</span><span class="tnum">${esc(parts)}</span><span class="sr-only"> · ${deptHTML(d.name)}</span></button>` : ''}
            <ul class="crm-dept__staff" id="crm-ds-${esc(d.id)}" role="list"${shut ? ' hidden' : ''}>${staff.map(p => `<li>${nodeHTML(p, d)}</li>`).join('')}${seatsRow}</ul>` : '';
    return `
          <li class="crm-dept${shut ? ' is-shut' : ''}" data-dept="${esc(d.id)}">
            <div class="crm-dept__head">
              <h3 class="crm-dept__name" id="crm-d-${esc(d.id)}">${deptHTML(d.name)}</h3>
              <span class="crm-dept__n tnum">${esc(namedN === 1 ? t('1 person') : namedN ? t('{n} people', { n: namedN }) : t('No one yet'))}</span>
              <button class="btn btn--icon btn--quiet crm-dept__more" type="button" data-act="dept" data-id="${esc(d.id)}" data-fk="dept-${esc(d.id)}" aria-label="${esc(t('{dept}: department options', { dept: deptText(d.name) }))}">${icon('more')}</button>
            </div>
            ${lead.length ? `<ul class="crm-dept__people crm-dept__lead" role="list">${lead.map(p => `<li>${nodeHTML(p, d)}</li>`).join('')}</ul>` : ownerLead}
            ${under}
            <button class="crm-dept__add" type="button" data-act="add-person" data-dept="${esc(d.id)}" data-fk="add-${esc(d.id)}" aria-describedby="crm-d-${esc(d.id)}">${icon('plus')}<span>Add a person</span></button>
          </li>`;
  }
  /** From 1024 px the chart draws connector lines when every department fits in one row; with more, the departments wrap
   *  into rows (never a sideways scroller that hides some of them). */
  function fitChart() {
    const box = teamEl.querySelector('.crm-org'), list = box?.querySelector('.crm-org__depts'); if (!box) return;
    const n = list ? list.children.length : 0, w = box.clientWidth;
    box.classList.toggle('is-row', n > 0 && n * 232 <= w);
    box.classList.toggle('is-wrap', n > 0 && n * 232 > w);
  }
  if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => fitChart()); ro.observe(teamEl); ctx.onCleanup(() => ro.disconnect()); }
  function renderTeam() {
    if (!can('team')) {
      // a person without "Team & settings" sees only where they sit
      const p = me(), dept = org.departments.find(d => d.id === p.departmentId);
      const mgr = dept?.people.find(x => x.role === 'manager' && x.id !== p.id) || (dept?.lead === 'owner' && org.owner.name ? { name: org.owner.name } : null);
      teamEl.innerHTML = `
        <div class="crm-sec-head"><div><p class="eyebrow">Your team</p><h2 id="crm-team-h">Where you sit</h2></div></div>
        <div class="card crm-place">
          <p>${keepAsWritten(t('{dept} · {role}', { dept: deptText(p.departmentName), role: roleText(p.role) }), deptLabel(p.departmentName) == null ? [p.departmentName] : [])}</p>
          ${mgr ? `<p class="crm-sub">${keepAsWritten(t('Your manager: {name}', { name: nameText(mgr) }), mgr.name ? [mgr.name] : [])}</p>` : ''}
          <p class="crm-sub">${keepAsWritten(t('The owner, {name}, manages the team.', { name: org.owner.name || t('the owner') }), org.owner.name ? [org.owner.name] : [])}</p>
        </div>`;
      return;
    }
    const o = org.owner;
    teamEl.innerHTML = `
      <div class="crm-sec-head">
        <div><p class="eyebrow">Organisation chart</p><h2 id="crm-team-h">Your team</h2></div>
        <button class="btn btn--gold btn--sm" type="button" data-act="add-person" data-fk="add-person-top">${icon('plus')}<span>Add a person</span></button>
      </div>
      <div class="crm-org">
        <div class="crm-org__top">
          ${isOwner() ? `<button class="crm-node crm-node--owner" type="button" data-act="owner" data-fk="owner">` : '<div class="crm-node crm-node--owner">'}
            <span class="crm-av crm-av--gold" aria-hidden="true" translate="no"><bdi>${esc(initials(o.name) || 'O')}</bdi></span>
            <span class="crm-node__body">
              <span class="crm-node__top"><span class="crm-node__name">${o.name ? `<span translate="no"><bdi>${esc(o.name)}</bdi></span>` : esc(t('You'))}</span><span class="pill pill--gold crm-role">Owner</span></span>
              ${o.email ? `<span class="crm-node__mail" translate="no"><bdi>${esc(o.email)}</bdi></span>` : ''}
              <span class="crm-node__areas">Sees everything</span>
            </span>
          ${isOwner() ? '</button>' : '</div>'}
        </div>
        ${org.departments.length ? `<ol class="crm-org__depts" role="list" style="--n:${org.departments.length}">${org.departments.map(deptHTMLFull).join('')}</ol>` : '<p class="crm-sub crm-org__none">No departments yet. Add one to start your chart.</p>'}
        <button class="crm-org__add" type="button" data-act="add-dept" data-fk="add-dept">${icon('plus')}<span>Add a department</span></button>
      </div>`;
    fitChart();
  }

  /* ================================================================ "Who leads this department?" (B46, review R-3)
   * Nobody is made a manager without asking: each department with no manager gets the crm.department card once, after
   * the CRM sign-up (Welcome or the setup here), on the first open of #crm, and when a department is added. One card at a
   * time, above the chart; the answer heads the department ("Me for now": the owner, until someone else does). A skip is
   * Conroy's choice, "Me for now", said in "Based on". Two whole skips turn asking off for new departments (Memory). */
  const LEAD = { dept: '', done: [] };
  function renderLead() {
    const d = isOwner() && can('team') ? crm.leadToAsk(org) : null;
    if (d && LEAD.dept === d.id && leadEl.querySelector('form.ask')) return;      // the card is up: keep what they picked
    LEAD.dept = '';
    if (!d) {
      leadEl.hidden = !LEAD.done.length || !isOwner();
      leadEl.innerHTML = leadEl.hidden ? '' : `<div class="crm-lead__card">${doneHTML()}</div>`;
      return;
    }
    askLead(d);
  }
  const doneHTML = () => (LEAD.done.length ? `<ul class="crm-lead__done" role="list">${LEAD.done.map(x => `<li><span class="crm-lead__dept">${deptHTML(x.dept)}</span>${x.html}</li>`).join('')}</ul>` : '');
  async function askLead(d) {
    const named = d.people.filter(p => p.name);
    const plan = AQ.needed('crm.department', { profile: biz, ctx: { keys: ['dp.lead'], vars: { people: named.map(p => ({ id: p.id, label: p.name })) } } });
    if (!plan) { queueMicrotask(() => crm.setLead(bizId, d.id, 'owner')); return; }   // "go ahead without asking" (Memory): the owner, for now
    plan.last = {};                                    // a lead is per department: never "Same as last time" from another one
    LEAD.dept = d.id;
    leadEl.hidden = false;
    leadEl.innerHTML = `<div class="crm-lead__card">${doneHTML()}<p class="crm-lead__dept crm-lead__now" id="crm-lead-d">${deptHTML(d.name)}</p><div data-lead-card></div></div>`;
    const host = leadEl.querySelector('[data-lead-card]');
    const pending = AQ.card(host, plan, { signal: ctx.signal });
    host.querySelector('.ask')?.setAttribute('aria-describedby', 'crm-lead-d');   // "Who leads this department?" names which one
    const { answers, form } = await pending;
    if (!root.isConnected || LEAD.dept !== d.id) return;
    const wasIn = leadEl.contains(document.activeElement);   // before the card is locked (a disabled button drops focus)
    const a = answers['dp.lead'];
    let who = 'owner';
    if (a && a !== 'SKIPPED' && a.id !== 'me') who = named.some(p => p.id === a.id) ? a.id : { name: a.value };
    const used = AQ.usedFrom(plan, answers, { 'dp.lead': t('Me for now') });
    AQ.save(biz, answers, plan);                       // two whole skips → "For new departments, go ahead without asking."
    AQ.markDone(form);
    const before = clone(org.departments), line = { dept: d.name, html: AQ.basedOnHTML(used) };
    LEAD.done.push(line); LEAD.dept = '';
    crm.setLead(bizId, d.id, who);                     // → render: the chart's new head, then the next department's card
    ui.announce(AQ.basedOnText(used));
    ui.toast(t('Saved'), { tone: 'success', icon: 'check', action: { label: t('Undo'), onClick: () => { LEAD.done = LEAD.done.filter(x => x !== line); crm.update(bizId, { departments: before }); } } });
    if (wasIn) requestAnimationFrame(() => (leadEl.querySelector('form.ask:not(.is-done) .ask__set input') || root.querySelector(`[data-fk="dept-${CSS.escape(d.id)}"]`))?.focus({ preventScroll: true }));
  }

  /* ================================================================ the workspace (tabs) */
  const TABS = [
    { id: 'customers', ic: 'users', ok: () => can('customers') },
    { id: 'deals', ic: 'target', ok: () => can('deals') },
    { id: 'tasks', ic: 'check-circle', ok: () => can('tasks') },
    { id: 'accounting', ic: 'receipt', ok: () => ['invoices', 'expenses', 'reports', 'tax'].some(can) },
    { id: 'cloud', ic: 'cloud', ok: () => can('tax') },
  ];
  const tabLabel = id => ({ customers: t('Customers'), deals: t('Deals'), tasks: t('Tasks'), accounting: t('Accounting'), cloud: t('Cloud computer') }[id]);
  function renderWork() {
    const tabs = TABS.filter(x => x.ok());
    if (!tabs.length) {
      workEl.innerHTML = `<h2 class="sr-only" id="crm-work-h">Workspace</h2>
        <div class="empty crm-empty"><h3 class="display">Nothing open yet.</h3><p>The owner hasn't given this person any areas.</p></div>`;
      return;
    }
    if (!tabs.some(x => x.id === S.tab)) S.tab = tabs[0].id;
    workEl.innerHTML = `
      <h2 class="sr-only" id="crm-work-h">Workspace</h2>
      <div class="tabs crm-tabs" role="tablist" aria-label="CRM areas">${tabs.map(x => `
        <button class="tab" role="tab" id="crm-t-${x.id}" aria-controls="crm-p-${x.id}" aria-selected="${x.id === S.tab}" tabindex="${x.id === S.tab ? 0 : -1}" data-tab="${x.id}" data-fk="tab-${x.id}">${icon(x.ic)}<span>${esc(tabLabel(x.id))}</span></button>`).join('')}
      </div>
      ${tabs.map(x => `<div class="tab-panel crm-panel" role="tabpanel" id="crm-p-${x.id}" aria-labelledby="crm-t-${x.id}" tabindex="0"${x.id === S.tab ? '' : ' hidden'} data-panel="${x.id}"></div>`).join('')}`;
    ui.wireTabs(workEl.querySelector('[role=tablist]'), { onChange: tab => { S.tab = tab.dataset.tab; ui.store.set('crm-tab', S.tab); } });
    tabs.forEach(x => PANELS[x.id](workEl.querySelector(`[data-panel="${x.id}"]`)));
  }
  const PANELS = {
    customers: renderCustomers, deals: renderDeals, tasks: renderTasks, accounting: renderAccounting, cloud: renderCloud,
  };

  /* ---- Customers */
  function renderCustomers(el) {
    el.innerHTML = `
      <div class="crm-bar">
        <div class="input-wrap crm-search">${icon('search')}<label class="sr-only" for="crm-q">Search customers</label>
          <input class="input input--pill" id="crm-q" type="search" placeholder="Search customers" autocomplete="off" data-fk="q"></div>
        <div class="crm-bar__acts">
          <button class="btn btn--solid btn--sm" type="button" data-act="add-customer" data-fk="add-customer">${icon('plus')}<span>Add customer</span></button>
          ${dlButton({ label: 'Download CSV', variant: 'ghost', size: 'sm', attrs: 'data-dl="customers" data-fk="dl-customers"' })}
        </div>
      </div>
      <p class="crm-count" aria-live="polite" data-count></p>
      <ul class="list crm-list" role="list" data-list></ul>`;
    const q = el.querySelector('#crm-q');
    q.value = S.q;
    q.addEventListener('input', () => { S.q = q.value; paintCustomers(el); });
    paintCustomers(el);
  }
  function paintCustomers(el) {
    const qq = S.q.trim().toLowerCase();
    const all = org.customers, list = qq ? all.filter(c => [c.name, c.phone, c.email, c.notes].some(v => String(v || '').toLowerCase().includes(qq))) : all;
    el.querySelector('[data-count]').innerHTML = `<span>${esc(qq ? t('{n} of {total} customers', { n: list.length, total: all.length })
      : all.length === 1 ? t('1 customer') : t('{n} customers', { n: all.length }))}</span>${all.some(c => c.sample) ? `<span class="pill pill--caps">Sample</span>` : ''}`;
    el.querySelector('[data-list]').innerHTML = list.length ? list.slice(0, 300).map(c => `
      <li><button class="list-row crm-row" type="button" data-act="customer" data-id="${esc(c.id)}" data-fk="cust-${esc(c.id)}">
        <span class="crm-av" aria-hidden="true" translate="no"><bdi>${esc(initials(c.name) || '?')}</bdi></span>
        <span class="list-row__body"><span class="list-row__title" translate="no"><bdi>${esc(c.name)}</bdi></span>
          <span class="list-row__sub" translate="no"><bdi>${esc([c.phone, c.email].filter(Boolean).join(' · '))}</bdi></span>
          ${c.notes ? `<span class="crm-row__note" translate="no"><bdi>${esc(c.notes)}</bdi></span>` : ''}</span>
        <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>`).join('')
      : `<li class="crm-none">${qq ? keepAsWritten(t('No one matches “{q}”.', { q: S.q.trim() }), [S.q.trim()]) : esc(t('No customers yet. Add your first one.'))}</li>`;
  }

  /* ---- Deals */
  function renderDeals(el) {
    const open = org.deals.filter(d => !['won', 'lost'].includes(d.stage));
    el.innerHTML = `
      <div class="crm-bar">
        <p class="crm-bar__sum">${esc(t('Open deals: {n}', { n: open.length }))} · <strong class="tnum">${esc(money(open.reduce((s, d) => s + d.value, 0)))}</strong>${org.deals.some(d => d.sample) ? ` <span class="pill pill--caps">Sample</span>` : ''}</p>
        <button class="btn btn--solid btn--sm" type="button" data-act="add-deal" data-fk="add-deal">${icon('plus')}<span>New deal</span></button>
      </div>
      <div class="crm-board">${crm.DEAL_STAGES.map(st => {
        const ds = org.deals.filter(d => d.stage === st);
        return `<section class="crm-stage crm-stage--${st}" aria-labelledby="crm-st-${st}">
          <h3 class="crm-stage__h" id="crm-st-${st}"><span>${esc(crm.stageLabel(st))}</span><span class="crm-stage__n tnum">${ds.length} · ${esc(money(ds.reduce((s, d) => s + d.value, 0)))}</span></h3>
          <ul class="crm-stage__list" role="list">${ds.map(d => `
            <li class="crm-deal">
              <button class="crm-deal__t" type="button" data-act="deal" data-id="${esc(d.id)}" data-fk="deal-${esc(d.id)}" translate="no"><bdi>${esc(d.title)}</bdi></button>
              <p class="crm-deal__c"><span translate="no"><bdi>${esc(d.customer)}</bdi></span>${d.customer ? ' · ' : ''}<strong class="tnum">${esc(money(d.value))}</strong></p>
              <label class="crm-deal__move"><span class="sr-only">${keepAsWritten(t('Stage for {deal}', { deal: d.title }), [d.title])}</span>
                <select class="select" data-act="deal-stage" data-id="${esc(d.id)}" data-fk="stage-${esc(d.id)}">${crm.DEAL_STAGES.map(s => `<option value="${s}"${s === d.stage ? ' selected' : ''}>${esc(crm.stageLabel(s))}</option>`).join('')}</select></label>
            </li>`).join('') || `<li class="crm-stage__empty">Nothing here yet.</li>`}</ul>
        </section>`;
      }).join('')}</div>`;
  }

  /* ---- Tasks */
  function renderTasks(el) {
    const ppl = crm.people(org).filter(p => p.id === 'owner' || p.name);
    const open = org.tasks.filter(x => !x.done), done = org.tasks.filter(x => x.done);
    const shown = S.taskFilter === 'open' ? open : S.taskFilter === 'done' ? done : org.tasks;
    const who = id => { const p = crm.person(org, id); return p ? (p.id === 'owner' ? (p.name || t('You')) : nameText(p)) : t('Anyone'); };
    const defOwner = isOwner() ? 'owner' : S.viewAs;
    el.innerHTML = `
      <form class="crm-addtask" data-form="task" novalidate>
        <div class="field crm-addtask__what"><label class="label" for="crm-t-title">New task</label>
          <input class="input" id="crm-t-title" maxlength="200" placeholder="What needs doing?" autocomplete="off" translate="no"></div>
        <div class="field"><label class="label" for="crm-t-owner">Who</label>
          <select class="select" id="crm-t-owner" translate="no">${ppl.map(p => `<option value="${esc(p.id)}"${p.id === defOwner ? ' selected' : ''}>${esc(p.id === 'owner' ? `${p.name || t('You')} (${t('Owner')})` : p.name)}</option>`).join('')}</select></div>
        <div class="field"><label class="label" for="crm-t-due">Due</label><input class="input" id="crm-t-due" type="date"></div>
        <button class="btn btn--solid crm-addtask__go" type="submit">${icon('plus')}<span>Add task</span></button>
      </form>
      <div class="chips crm-filter" role="radiogroup" aria-label="Show tasks">
        <button class="chip" type="button" role="radio" aria-checked="${S.taskFilter === 'open'}" data-act="task-filter" data-v="open" data-fk="tf-open">${esc(t('Open · {n}', { n: open.length }))}</button>
        <button class="chip" type="button" role="radio" aria-checked="${S.taskFilter === 'done'}" data-act="task-filter" data-v="done" data-fk="tf-done">${esc(t('Done · {n}', { n: done.length }))}</button>
        <button class="chip" type="button" role="radio" aria-checked="${S.taskFilter === 'all'}" data-act="task-filter" data-v="all" data-fk="tf-all">All</button>
      </div>
      <ul class="crm-tasks" role="list">${shown.map(x => {
        const late = !x.done && x.due && x.due < today;
        return `<li class="crm-task${x.done ? ' is-done' : ''}">
          <label class="crm-check"><input type="checkbox" data-act="task-done" data-id="${esc(x.id)}" data-fk="task-${esc(x.id)}"${x.done ? ' checked' : ''}><span class="crm-task__t" translate="no"><bdi>${esc(x.title)}</bdi></span></label>
          <span class="crm-task__m"><span translate="no"><bdi>${esc(who(x.ownerId))}</bdi></span>${x.due ? ` · <span class="${late ? 'crm-late' : ''}">${esc(dueText(x.due))}</span>` : ''}${x.sample ? ` <span class="pill pill--caps">Sample</span>` : ''}</span>
          <button class="btn btn--icon btn--quiet crm-task__rm" type="button" data-act="task-remove" data-id="${esc(x.id)}" aria-label="${esc(t('Remove task: {task}', { task: x.title }))}">${icon('trash')}</button>
        </li>`;
      }).join('') || `<li class="crm-none">${S.taskFilter === 'done' ? esc(t('Nothing done yet.')) : esc(t('No open tasks. Nice.'))}</li>`}</ul>`;
    el.querySelector('[data-form="task"]').addEventListener('submit', e => {
      e.preventDefault();
      const title = el.querySelector('#crm-t-title');
      if (!title.value.trim()) { title.focus(); ui.announce(t('Type what needs doing first.')); return; }
      S.taskFilter = S.taskFilter === 'done' ? 'open' : S.taskFilter;
      crm.addRow(bizId, 'tasks', { title: title.value, ownerId: el.querySelector('#crm-t-owner').value, due: el.querySelector('#crm-t-due').value, done: false });
      ui.announce(t('Task added'));
      requestAnimationFrame(() => root.querySelector('#crm-t-title')?.focus({ preventScroll: true }));
    });
  }

  /* ---- Accounting */
  function renderAccounting(el) {
    const B = books(), ci = info(), taxName = ci.salesTax || 'Sales tax';
    const flow = [], mid = [], rest = [];                         // flow: two balanced columns on wide screens
    if (can('invoices')) flow.push(`
      <article class="card crm-card" aria-labelledby="crm-a-inv">
        <div class="crm-card__head"><span class="icon-tile">${icon('receipt')}</span><div><h3 id="crm-a-inv">Invoices</h3><p class="crm-sub">Quotes and invoices in your own style, as PDFs.</p></div></div>
        <dl class="kv crm-kv"><dt>Waiting to be paid</dt><dd>${esc(money(B.owedToYou))}</dd><dt>Paid this month</dt><dd>${esc(money(B.salesInv))}</dd></dl>
        <a class="btn btn--ghost btn--sm" href="#invoice">${icon('receipt')}<span>Open Quotes &amp; Invoices</span></a>
      </article>
      <article class="card crm-card" aria-labelledby="crm-a-in">
        <div class="crm-card__head"><span class="icon-tile">${icon('money')}</span><div><h3 id="crm-a-in">Money in</h3><p class="crm-sub">Sales without an invoice: cash, card and transfers.</p></div></div>
        <dl class="kv crm-kv"><dt>This month</dt><dd>${esc(money(B.salesOther))}</dd></dl>
        ${rows(org.income, S.allInc, x => `<li class="crm-line"><span class="crm-line__d"><span translate="no"><bdi>${esc(x.desc || t('Sale'))}</bdi></span><span class="crm-sub">${esc(data.fmtDate(x.date, { day: 'numeric', month: 'short' }))}${x.sample ? ` · <span>Sample</span>` : ''}</span></span>
          <span class="crm-line__a tnum">${esc(money(x.amount))}</span>
          <button class="btn btn--icon btn--quiet" type="button" data-act="income-remove" data-id="${esc(x.id)}" aria-label="${esc(t('Remove {what}', { what: x.desc || t('Sale') }))}">${icon('trash')}</button></li>`, 'inc')}
        <button class="btn btn--solid btn--sm" type="button" data-act="add-income" data-fk="add-income">${icon('plus')}<span>Record a sale</span></button>
      </article>`);
    if (can('expenses')) flow.push(`
      <article class="card crm-card" aria-labelledby="crm-a-exp">
        <div class="crm-card__head"><span class="icon-tile">${icon('bag')}</span><div><h3 id="crm-a-exp">Expenses &amp; bills</h3><p class="crm-sub">What you spend, and the bills still to pay.</p></div></div>
        <dl class="kv crm-kv"><dt>Costs this month</dt><dd>${esc(money(B.costs))}</dd><dt>Bills to pay</dt><dd>${esc(money(B.billsDue))}</dd></dl>
        ${rows(org.expenses, S.allExp, x => `<li class="crm-line">
          <button class="crm-line__d" type="button" data-act="expense" data-id="${esc(x.id)}" data-fk="exp-${esc(x.id)}"><span translate="no"><bdi>${esc(x.desc)}</bdi></span>
            <span class="crm-sub">${catHTML(x.category)} · ${esc(data.fmtDate(x.date, { day: 'numeric', month: 'short' }))}${x.sample ? ` · <span>Sample</span>` : ''}</span></button>
          <span class="crm-line__a tnum">${esc(money(x.amount))}</span>
          ${x.kind === 'bill' ? (x.paid ? `<span class="pill pill--success">Paid</span>`
            : `<button class="btn btn--quiet btn--sm crm-line__pay" type="button" data-act="bill-paid" data-id="${esc(x.id)}" data-fk="pay-${esc(x.id)}" aria-label="${esc(t('Mark {what} paid', { what: x.desc }))}">${esc(x.due ? dueText(x.due) : t('Unpaid'))} · ${esc(t('Mark paid'))}</button>`) : ''}
        </li>`, 'exp')}
        <button class="btn btn--solid btn--sm" type="button" data-act="add-expense" data-fk="add-expense">${icon('plus')}<span>Add expense or bill</span></button>
      </article>`);
    if (can('reports')) {
      const catRows = Object.entries(B.cats).sort((a, b) => b[1] - a[1]);
      mid.push(`
      <article class="card crm-card crm-coa" aria-labelledby="crm-a-coa">
        <div class="crm-card__head"><span class="icon-tile">${icon('layers')}</span><div><h3 id="crm-a-coa">Accounts</h3><p class="crm-sub">${esc(t('A simple chart of accounts for {month}. It fills in from your invoices, sales, expenses and bills.', { month: monthLabel() }))}</p></div></div>
        <div class="crm-coa__groups">
          <div class="crm-coa__g"><h4>Income</h4><dl class="kv crm-kv"><dt>Paid invoices</dt><dd>${esc(money(B.salesInv))}</dd><dt>Cash, card and transfers</dt><dd>${esc(money(B.salesOther))}</dd><dt class="total">Total income</dt><dd class="total">${esc(money(B.sales))}</dd></dl></div>
          <div class="crm-coa__g"><h4>Costs</h4><dl class="kv crm-kv">${catRows.map(([c, v]) => `<dt>${catHTML(c)}</dt><dd>${esc(money(v))}</dd>`).join('') || `<dt>Nothing spent yet</dt><dd>${esc(money(0))}</dd>`}<dt class="total">Total costs</dt><dd class="total">${esc(money(B.costs))}</dd></dl></div>
          <div class="crm-coa__g"><h4>Assets</h4><dl class="kv crm-kv"><dt>Money owed to you</dt><dd>${esc(money(B.owedToYou))}</dd><dt>Equipment bought</dt><dd>${esc(money(B.equipment))}</dd></dl></div>
          <div class="crm-coa__g"><h4>Owing</h4><dl class="kv crm-kv"><dt>Bills to pay</dt><dd>${esc(money(B.billsDue))}</dd><dt>${esc(t('{tax} to set aside', { tax: t(taxName) }))}</dt><dd>${B.tax == null ? `<span class="crm-sub">${esc(t('Add your rate'))}</span>` : esc(money(B.tax))}</dd></dl></div>
        </div>
        <p class="crm-coa__profit"><span>${esc(t('Profit for {month}', { month: monthLabel() }))}</span><strong class="tnum${B.profit < 0 ? ' crm-late' : ''}">${esc(money(B.profit))}</strong></p>
      </article>`);
      rest.push(`
      <article class="card crm-card" aria-labelledby="crm-a-rep">
        <div class="crm-card__head"><span class="icon-tile">${icon('pdf')}</span><div><h3 id="crm-a-rep">Reports</h3><p class="crm-sub">Branded PDFs to keep, send or file.</p></div></div>
        <ul class="crm-reports" role="list">
          <li><span class="crm-reports__t"><strong id="crm-r-pl">Profit and loss</strong><span class="crm-sub">Money in, costs and what's left this month</span></span>${dlButton({ label: 'Download PDF', variant: 'ghost', size: 'sm', attrs: 'data-dl="pl" aria-describedby="crm-r-pl"' })}</li>
          <li><span class="crm-reports__t"><strong id="crm-r-cash">Cash in and out</strong><span class="crm-sub">Every payment in and out this month</span></span>${dlButton({ label: 'Download PDF', variant: 'ghost', size: 'sm', attrs: 'data-dl="cash" aria-describedby="crm-r-cash"' })}</li>
          <li><span class="crm-reports__t"><strong id="crm-r-owed">What's owed</strong><span class="crm-sub">Owed to you, and what you owe</span></span>${dlButton({ label: 'Download PDF', variant: 'ghost', size: 'sm', attrs: 'data-dl="owed" aria-describedby="crm-r-owed"' })}</li>
        </ul>
      </article>`);
    }
    if (can('tax')) rest.push(`
      <article class="card crm-card crm-tax" aria-labelledby="crm-a-tax">
        <div class="crm-card__head"><span class="icon-tile icon-tile--gold">${icon('chart')}</span><div><p class="eyebrow">Sales tax</p><h3 id="crm-a-tax"${/^(GCT|VAT|GST|IVA|TVA|KDV|ITBIS|IVU|HST|PST|MwSt)$/.test(taxName) ? ' translate="no"' : ''}>${esc(t(taxName))}</h3></div></div>
        ${ci.salesTaxNote ? `<p class="crm-tax__note">${icon('info')}<span>${esc(t(ci.salesTaxNote))}</span></p>` : ''}
        ${ci.noSalesTax ? `<p class="crm-sub">${esc(t('There is no rate to enter here. Keep your import papers with your expenses, and ask a local accountant if you are unsure.'))}</p>` : `
        <form class="crm-tax__form" data-form="tax" novalidate>
          <div class="field"><label class="label" for="crm-tax-rate">${esc(t('Your {tax} rate (%)', { tax: t(taxName) }))}</label>
            <input class="input input--num" id="crm-tax-rate" inputmode="decimal" autocomplete="off" placeholder="Your rate" value="${org.salesTax.rate != null ? esc(org.salesTax.rate) : ''}" aria-describedby="crm-tax-hint"></div>
          <button class="btn btn--solid btn--sm" type="submit">${icon('check')}<span>Save rate</span></button>
        </form>
        <p class="crm-sub" id="crm-tax-hint">${ci.code === 'US' ? esc(t('Enter the rate yourself. Conroy never assumes it. Your state (and sometimes your city) sets it: check with your state’s revenue department.'))
          : ci.tax ? keepAsWritten(t('Enter the rate yourself. Conroy never assumes it. Check the current rate with {office}.', { office: ci.tax.name }), [ci.tax.name])
          : esc(t('Enter the rate yourself. Conroy never assumes it. Check the current rate with your tax office.'))}</p>
        <p class="crm-tax__out" aria-live="polite">${B.rate == null ? esc(t('Add your rate to see what to set aside each month.'))
          : esc(t('On {sales} of sales in {month}, {tax} at {rate}% is {amount}, if your prices don\'t already include it.', { sales: money(B.sales), month: monthLabel(), tax: t(taxName), rate: B.rate, amount: money(B.tax) }))}</p>`}
      </article>`);
    el.innerHTML = `<div class="crm-acct">${flow.length ? `<div class="crm-acct__flow">${flow.join('')}</div>` : ''}${mid.join('')}${rest.length ? `<div class="crm-acct__pair">${rest.join('')}</div>` : ''}</div>`;
    el.querySelector('[data-form="tax"]')?.addEventListener('submit', e => {
      e.preventDefault();
      const v = el.querySelector('#crm-tax-rate').value.replace(',', '.').trim();
      const n = v === '' ? null : Number(v.replace(/[^\d.]/g, ''));
      if (n != null && (!Number.isFinite(n) || n < 0 || n > 100)) { ui.toast(t('Type a rate between 0 and 100.'), { tone: 'warn', icon: 'alert' }); return; }
      crm.update(bizId, { salesTax: { rate: n } });
      ui.toast(n == null ? t('Rate cleared') : t('Rate saved'), { tone: 'success', icon: 'check' });
    });
  }
  function rows(list, all, row, key) {
    if (!list.length) return `<p class="crm-none">${key === 'inc' ? esc(t('No sales recorded yet.')) : esc(t('Nothing recorded yet.'))}</p>`;
    const show = all ? list : list.slice(0, 5);
    return `<ul class="crm-lines" role="list">${show.map(row).join('')}</ul>${list.length > 5 ? `<button class="btn btn--quiet btn--sm crm-more" type="button" data-act="more-${key}" data-fk="more-${key}" aria-expanded="${all}">${esc(all ? t('Show fewer') : t('Show all {n}', { n: list.length }))}</button>` : ''}`;
  }

  /* ---- Cloud computer (a labelled preview) */
  const STEPS = () => {
    const ci = info(), tax = t(ci.salesTax || 'Sales tax'), site = ci.tax ? ci.tax.name : t('your tax office\'s website');
    return [
      ['report', t('Download your profit and loss report')],
      ['tax', t('Check your {tax} total for the period', { tax })],
      ['signin', t('Sign in to {site} with your own login', { site })],
      ['upload', t('Upload your return and your receipts')],
      ['file', t('File the return and pay what is due')],
      ['receipt', t('Save the filing receipt back to the CRM')],
    ];
  };
  // The cloud computer's provider is the owner's choice (23 December 2026: "I'm using browserbase for the cloud computer",
  // docs/OWNER-ANSWERS-2026-12-23-plans-storefront-browserbase.md). Customers never see a provider's name: this screen names none.
  function renderCloud(el) {
    const ci = info(), site = ci.tax, host = site ? hostOf(site.url) : '';
    const steps = STEPS(), doneN = steps.filter(([id]) => org.filing[id]).length;
    const tray = [...org.files.map(f => ({ ...f, keep: true })), ...[...S.tray.values()]];
    el.innerHTML = `
      <div class="crm-cc">
        <figure class="crm-cc__win" aria-labelledby="crm-cc-cap">
          <div class="crm-cc__bar">
            <span class="crm-cc__dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="crm-cc__url">${icon('lock')}<span translate="no"><bdi>${esc(host || t('your tax office\'s website'))}</bdi></span></span>
          </div>
          <div class="crm-cc__screen">
            <span class="pill pill--caps crm-cc__pv">Preview</span>
            <span class="crm-cc__seal" aria-hidden="true">${icon('shield')}</span>
            <p class="crm-cc__site"${site ? ' translate="no"' : ''}>${esc(site ? site.name : t('Your tax office'))}</p>
            <p class="crm-cc__hello">Sign in with your own tax login</p>
            <span class="crm-cc__field" aria-hidden="true"></span><span class="crm-cc__field" aria-hidden="true"></span>
            <span class="crm-cc__btn" aria-hidden="true"></span>
            <p class="crm-cc__real">${icon('info')}<span>The cloud computer runs in the real app.</span></p>
          </div>
          <figcaption class="crm-cc__cap" id="crm-cc-cap">${site ? keepAsWritten(t('A private computer in the cloud that opens {site}. You sign in with your own tax login, upload, file and save the receipt back here.', { site: site.name }), [site.name])
            : esc(t('A private computer in the cloud that opens your tax office\'s website. I don\'t know the official site for {country} yet, so ask your tax office for its address.', { country: (C && C.countryName ? C.countryName(ci.code) : ci.name) || t('your country') }))}</figcaption>
        </figure>
        <div class="crm-cc__side">
          <ul class="crm-cc__promises" role="list">
            <li>${icon('lock')}<span>Meet Conroy never stores your tax login.</span></li>
            <li>${icon('refresh')}<span>The cloud computer is wiped when you close it.</span></li>
            <li>${icon('download')}<span>Save the receipt back to the CRM when you're done.</span></li>
          </ul>
          ${crm.cloudOpen() ? '' : `<p class="crm-cc__plan">${esc(t('When the cloud computer opens, your plan includes 3 hours a month, shared by your team, and each 10 client companies add 5 more. 10 more hours: {price}.', { price: data.usd(crm.HOURS_PACK_USD) }))}</p>`}
          <button class="btn btn--solid btn--block" type="button" data-act="cc-open" data-fk="cc-open">${icon('cloud')}<span>Open the cloud computer</span></button>

          <section class="crm-cc__tray" aria-labelledby="crm-cc-tray-h">
            <h3 id="crm-cc-tray-h">Upload tray</h3>
            <p class="crm-sub">Files ready to upload to the tax website.</p>
            <ul class="crm-lines" role="list">${tray.map(f => `<li class="crm-line"><span class="crm-line__d"><span translate="no"><bdi>${esc(f.name)}</bdi></span>
              <span class="crm-sub">${f.from === 'phone' ? esc(t('From this phone')) : esc(t('From the CRM'))}${f.size ? ` · ${esc(ui.fmtBytes ? ui.fmtBytes(f.size) : `${f.size} B`)}` : ''}</span></span>
              <button class="btn btn--icon btn--quiet" type="button" data-act="tray-remove" data-id="${esc(f.id)}" aria-label="${esc(t('Take {file} out of the tray', { file: f.name }))}">${icon('close')}</button></li>`).join('')
              || `<li class="crm-none">${esc(t('Nothing in the tray yet.'))}</li>`}</ul>
            <div class="crm-cc__add">
              <button class="btn btn--ghost btn--sm" type="button" data-act="tray-crm" data-fk="tray-crm">${icon('layers')}<span>Add from the CRM</span></button>
              <label class="btn btn--ghost btn--sm crm-cc__file">${icon('phone')}<span>Add from this phone</span><input class="sr-only" type="file" multiple data-act="tray-phone"></label>
            </div>
          </section>

          <section class="crm-cc__check" aria-labelledby="crm-cc-check-h">
            <h3 id="crm-cc-check-h">Filing checklist</h3>
            <p class="crm-sub tnum" aria-live="polite">${esc(t('{n} of {total} done', { n: doneN, total: steps.length }))}</p>
            <div class="bar crm-cc__bar2" style="--v:${(doneN / steps.length).toFixed(3)}"><span></span></div>
            <ul class="crm-checklist" role="list">${steps.map(([id, text]) => `<li><label class="crm-check"><input type="checkbox" data-act="filing" data-id="${id}" data-fk="filing-${id}"${org.filing[id] ? ' checked' : ''}><span>${esc(text)}</span></label></li>`).join('')}</ul>
          </section>
        </div>
      </div>`;
  }

  /* ================================================================ Plan and people (Part C, decided 23 December 2026) */
  function renderPlan() {
    if (!can('team')) { planEl.hidden = true; planEl.innerHTML = ''; return; }
    planEl.hidden = false;
    const b = crm.bill(org), W = crm.priceWords(), usd = data.usd, amt = n => `<bdi translate="no">${esc(usd(n))}</bdi>`;
    const named = d => d.people.filter(p => p.name).length;
    planEl.innerHTML = `
      <div class="crm-plan__head">
        <p class="eyebrow eyebrow--gold">Your plan</p>
        <h2 id="crm-plan-h">${esc(t('Plan and people'))}</h2>
        <p class="crm-plan__line">${esc(t('CRM & Accounting · {business} a month for your business · {extra} for each extra person · {block} for each 10 client companies', { business: usd(b.business), extra: usd(crm.EXTRA_PERSON_USD), block: usd(crm.CLIENT_BLOCK_USD) }))}</p>
      </div>
      <div class="crm-plan__nums">
        <div><span class="num tnum">${b.people}</span><span class="crm-sub">${esc(b.people === 1 ? t('person') : t('people'))}</span></div>
        <div><span class="num tnum" data-plan-total>${amt(b.total)}</span><span class="crm-sub">a month</span></div>
      </div>
      <div class="crm-plan__bill">
        <ul class="crm-plan__rows" role="list">
          <li><span>${org.owner.name ? keepAsWritten(t('{name} (owner)', { name: org.owner.name }), [org.owner.name]) : esc(t('You (owner)'))}</span><span>${esc(t('Included'))}</span></li>
          ${org.departments.map(d => { const n = named(d); return `<li><span>${deptHTML(d.name)}</span><span class="tnum">${esc(n === 1 ? t('1 person') : n ? t('{n} people', { n }) : t('No one yet'))}</span></li>`; }).join('')}
          ${b.extra ? `<li><span>${esc(crm.extraLine(b.extra))}</span><span class="tnum">${amt(b.extra * crm.EXTRA_PERSON_USD)}</span></li>` : ''}
          <li class="crm-plan__cc"><span class="crm-plan__cc-l" id="crm-cc-l">${esc(t('Client companies'))}</span>
            <span class="crm-step__ctl" role="group" aria-labelledby="crm-cc-l">
              <button class="btn btn--icon btn--sm" type="button" data-act="cc-step" data-step="-1" data-fk="cc-less" aria-label="${esc(t('One less client company'))}"${b.clientCompanies <= 0 ? ' disabled' : ''}>${icon('minus')}</button>
              <input class="input crm-cc-n tnum" type="number" inputmode="numeric" min="0" max="${crm.MAX_CLIENT_COMPANIES}" step="1" value="${b.clientCompanies}" data-act="cc-n" data-fk="cc-n" aria-label="${esc(t('Client companies'))}">
              <button class="btn btn--icon btn--sm" type="button" data-act="cc-step" data-step="1" data-fk="cc-more" aria-label="${esc(t('One more client company'))}"${b.clientCompanies >= crm.MAX_CLIENT_COMPANIES ? ' disabled' : ''}>${icon('plus')}</button>
            </span>
            <span class="tnum crm-plan__cc-usd" data-cc-usd>${b.blocks ? amt(b.blocks * crm.CLIENT_BLOCK_USD) : ''}</span></li>
          <li class="crm-plan__cc-line" data-cc-line${b.blocks ? '' : ' hidden'}><span>${esc(crm.clientsLine(b.clientCompanies))}</span></li>
        </ul>
        <p class="crm-sub">${esc(W.tens)}</p>
        <p class="crm-sub">${esc(W.folders)}</p>
        ${b.open ? `<p class="crm-plan__wait">${esc(b.open === 1 ? t('1 place waiting for a name is not billed. When everyone has joined: {total} a month.', { total: usd(b.planned) }) : t('{n} places waiting for a name are not billed. When everyone has joined: {total} a month.', { n: b.open, total: usd(b.planned) }))}</p>` : ''}
      </div>
      <div class="crm-plan__acts">
        <button class="btn btn--solid btn--sm" type="button" data-act="add-person" data-fk="add-person-plan">${icon('plus')}<span>${esc(t('Add a person'))}</span></button>
        <p class="crm-sub">${esc(t('Each extra person is {extra} a month. Places waiting for a name are not billed.', { extra: usd(crm.EXTRA_PERSON_USD) }))}</p>
      </div>
      <section class="crm-plan__extras" aria-labelledby="crm-plan-x">
        <h3 id="crm-plan-x">${esc(t('Need more before your next bill?'))}</h3>
        <ul class="crm-plan__xlist" role="list">
          <li>${esc(t('200 more Smart assistant questions: {price}', { price: usd(crm.QUESTIONS_PACK_USD) }))}</li>
          <li>${esc(t('10 GB more storage: {price} a month', { price: usd(crm.STORAGE_PACK_USD) }))}</li>
          <li>${esc(crm.cloudOpen() ? t('10 more cloud computer hours: {price}', { price: usd(crm.HOURS_PACK_USD) }) : t('10 more cloud computer hours: {price}, once the cloud computer opens', { price: usd(crm.HOURS_PACK_USD) }))}</li>
        </ul>
        <p class="crm-sub">${esc(t('Your monthly limit for extras is {amount}. Nothing is added past it. You can change it in the real app.', { amount: usd(crm.EXTRAS_LIMIT_USD) }))}</p>
      </section>
      <div class="crm-plan__notes">
        <p class="crm-sub">${esc(W.billing)}</p>
        <p class="crm-sub">${esc(W.departments)}</p>
        ${W.cloudNote ? `<p class="crm-sub">${esc(W.cloudNote)}</p>` : ''}
      </div>
      <p class="crm-note">${icon('info')}<span>Prototype: nothing is charged here. Billing runs in the real app.</span></p>`;
  }
  /** the client companies typed in the Plan and people card: the amount, the counted line, the monthly total and the
   *  steppers change as you type (the 'input' listener below); saved, announced and repainted whole on change */
  function paintClients(v) {
    const n = Math.max(0, Math.min(crm.MAX_CLIENT_COMPANIES, Math.floor(Number(v) || 0))), tens = crm.clientBlocks(n);
    const usdEl = planEl.querySelector('[data-cc-usd]'), line = planEl.querySelector('[data-cc-line]'), total = planEl.querySelector('[data-plan-total]');
    if (usdEl) usdEl.innerHTML = tens ? `<bdi translate="no">${esc(data.usd(tens * crm.CLIENT_BLOCK_USD))}</bdi>` : '';
    if (line) { line.hidden = !tens; line.firstElementChild.textContent = crm.clientsLine(n); }
    if (total) total.innerHTML = `<bdi translate="no">${esc(data.usd(crm.priceFor({ people: crm.peopleCount(org), clientCompanies: n })))}</bdi>`;
    const less = planEl.querySelector('[data-act="cc-step"][data-step="-1"]'), more = planEl.querySelector('[data-act="cc-step"][data-step="1"]');
    if (less) less.disabled = n <= 0;
    if (more) more.disabled = n >= crm.MAX_CLIENT_COMPANIES;
  }
  function setClients(v) {
    const n = Math.max(0, Math.min(crm.MAX_CLIENT_COMPANIES, Math.floor(Number(v) || 0)));
    if (n === crm.clientCompanies(org)) { const box = planEl.querySelector('[data-act="cc-n"]'); if (box) box.value = n; return; }
    crm.update(bizId, { clientCompanies: n });
    // said in the order the card shows it: the counted line, today's total (the big number), then the planned total
    // only while places wait for a name (review W-7)
    const o = crm.get(bizId), now = crm.monthlyUSD(o), planned = crm.plannedUSD(o);
    ui.announce(crm.spoken([crm.clientsLine(n), t('{amount} a month', { amount: data.usd(now) }),
      planned !== now ? t('{amount} a month when everyone has joined', { amount: data.usd(planned) }) : '']));
  }

  /* ================================================================ render (keeps focus where it was) */
  function render() {
    const fk = document.activeElement?.closest?.('[data-fk]')?.dataset.fk;
    renderHero(); renderViewing(); renderLead(); renderTeam(); renderWork(); renderPlan();
    if (fk && !root.contains(document.activeElement)) root.querySelector(`[data-fk="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true });
  }
  render();
  let warned = false;
  ctx.onCleanup(crm.onChange(d => {
    if (!d || d.businessId !== bizId) return;
    org = crm.get(bizId);
    if (!org) { mountSetup(root, ctx, () => mountMain(root, ctx)); return; }
    if (d.saved === false && !warned) { warned = true; ui.toast(t("This device's storage is full, so changes last until you close the app."), { tone: 'warn', icon: 'alert' }); }
    render();
  }));
  window.addEventListener('mc:country', () => { if (root.isConnected) render(); }, { signal: ctx.signal });

  /* ================================================================ actions (one delegated listener) */
  root.addEventListener('click', e => {
    const dl = e.target.closest('[data-dl]');
    if (dl) { download(dl.dataset.dl, dl); return; }
    const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'SELECT' || a.tagName === 'INPUT') return;
    const id = a.dataset.id;
    switch (a.dataset.act) {
      case 'menu': return openMenu();
      case 'viewas': return openViewAs();
      case 'viewas-off': return setViewAs('owner');
      case 'owner': return openOwner();
      case 'person': return openPerson(id);
      case 'dept': return openDept(id);
      case 'add-dept': return openAddDept();
      case 'add-person': return openPerson(null, a.dataset.dept);
      case 'cc-step': return setClients(crm.clientCompanies(org) + Number(a.dataset.step));
      case 'jump': {
        const tab = root.querySelector(`#crm-t-${CSS.escape(a.dataset.to)}`); if (!tab) return;
        tab.click();                                                // ui.wireTabs: selects it and shows its panel
        const top = workEl.getBoundingClientRect().top + scrollY - ((document.querySelector('.topbar')?.offsetHeight || 0) + 12);
        scrollTo({ top: Math.max(0, top), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        tab.focus({ preventScroll: true });
        return;
      }
      case 'fold': {
        const key = `crm-fold-${bizId}`, folds = { ...(ui.session.get(key, {}) || {}) };
        const open = a.getAttribute('aria-expanded') !== 'true';
        folds[id] = open ? false : true;                           // stored as "shut": false = open
        ui.session.set(key, folds);
        a.setAttribute('aria-expanded', String(open));
        const list = root.querySelector(`#crm-ds-${CSS.escape(id)}`); if (list) list.hidden = !open;
        a.closest('.crm-dept')?.classList.toggle('is-shut', !open);
        return;
      }
      case 'add-customer': return openCustomer(null);
      case 'customer': return openCustomer(id);
      case 'add-deal': return openDeal(null);
      case 'deal': return openDeal(id);
      case 'task-filter': S.taskFilter = a.dataset.v; return render();
      case 'task-remove': {
        const x = org.tasks.find(y => y.id === id); if (!x) return;
        crm.removeRow(bizId, 'tasks', id);
        ui.toast(t('Removed the task'), { icon: 'trash', action: { label: t('Undo'), onClick: () => crm.update(bizId, { tasks: [x, ...crm.get(bizId).tasks] }) } });
        requestAnimationFrame(() => root.querySelector('#crm-t-title')?.focus({ preventScroll: true }));
        return;
      }
      case 'add-expense': return openExpense(null);
      case 'expense': return openExpense(id);
      case 'bill-paid': crm.updateRow(bizId, 'expenses', id, { paid: true }); ui.toast(t('Marked paid'), { tone: 'success', icon: 'check' }); return;
      case 'add-income': return openIncome();
      case 'income-remove': {
        const x = org.income.find(y => y.id === id); if (!x) return;
        crm.removeRow(bizId, 'income', id);
        ui.toast(t('Removed the sale'), { icon: 'trash', action: { label: t('Undo'), onClick: () => crm.update(bizId, { income: [x, ...crm.get(bizId).income] }) } });
        requestAnimationFrame(() => root.querySelector('[data-fk="add-income"]')?.focus({ preventScroll: true }));
        return;
      }
      case 'more-exp': S.allExp = !S.allExp; return render();
      case 'more-inc': S.allInc = !S.allInc; return render();
      case 'cc-open': ui.toast(t('The cloud computer runs in the real app.'), { icon: 'cloud' }); return;
      case 'tray-crm': return openTrayFromCRM();
      case 'tray-remove':
        if (S.tray.has(id)) { S.tray.delete(id); render(); } else crm.removeRow(bizId, 'files', id);
        requestAnimationFrame(() => root.querySelector('[data-fk="tray-crm"]')?.focus({ preventScroll: true }));
        return;
      default:
    }
  }, { signal: ctx.signal });
  // the Plan and people card's client companies: the sums follow each key press; the change event saves them
  root.addEventListener('input', e => {
    const a = e.target.closest?.('[data-act="cc-n"]'); if (a) paintClients(a.value);
  }, { signal: ctx.signal });
  root.addEventListener('change', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const id = a.dataset.id;
    if (a.dataset.act === 'deal-stage') {
      crm.updateRow(bizId, 'deals', id, { stage: a.value, updatedAt: new Date().toISOString() });
      ui.announce(t('Moved to {stage}', { stage: crm.stageLabel(a.value) }));
    } else if (a.dataset.act === 'task-done') {
      crm.updateRow(bizId, 'tasks', id, { done: a.checked });
      ui.announce(a.checked ? t('Task done') : t('Task open again'));
    } else if (a.dataset.act === 'cc-n') {
      setClients(a.value);
    } else if (a.dataset.act === 'filing') {
      crm.update(bizId, { filing: { ...org.filing, [id]: a.checked } });
    } else if (a.dataset.act === 'tray-phone') {
      const files = [...(a.files || [])];
      files.forEach(f => { const k = crm.newId('f'); S.tray.set(k, { id: k, name: f.name, size: f.size, from: 'phone' }); });
      if (files.length) { render(); ui.toast(files.length === 1 ? t('Added 1 file to the tray') : t('Added {n} files to the tray', { n: files.length }), { tone: 'success', icon: 'check' }); }
      requestAnimationFrame(() => root.querySelector('[data-fk="tray-crm"]')?.focus({ preventScroll: true }));
    }
  }, { signal: ctx.signal });

  function setViewAs(id) {
    S.viewAs = crm.person(org, id) ? id : 'owner';
    ui.session.set(`crm-viewas-${bizId}`, S.viewAs);
    render();
    const p = me();
    ui.announce(isOwner() ? t('Back to your own view') : t('Viewing as {name}. Only their areas show.', { name: nameText(p) }));
    requestAnimationFrame(() => root.querySelector(isOwner() ? '[data-fk="viewas"]' : '[data-fk="viewas-off"]')?.focus({ preventScroll: true }));
  }

  /* ================================================================ sheets */
  const sheet = (opts) => ui.openSheet({ size: 'sm', ...opts, className: `crm-sheet ${opts.className || ''}` });
  const field = (id, label, input, hint = '') => `<div class="field"><label class="label" for="${id}">${label}</label>${input}${hint}</div>`;
  const okEmail = e => !e || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

  function openMenu() {
    const body = document.createElement('div');
    body.innerHTML = `<ul class="list list--plain crm-menu" role="list">
      <li><button class="list-row" type="button" data-m="viewas"><span class="icon-tile">${icon('eye')}</span><span class="list-row__body"><span class="list-row__title">View as</span><span class="list-row__sub">See the CRM as one of your people sees it</span></span></button></li>
      <li><button class="list-row" type="button" data-m="plan"><span class="icon-tile">${icon('users')}</span><span class="list-row__body"><span class="list-row__title">${esc(t('Plan and people'))}</span><span class="list-row__sub">${esc(t('{business} for your business, {extra} for each extra person', { business: data.usd(crm.businessUSD()), extra: data.usd(crm.EXTRA_PERSON_USD) }))}</span></span></button></li>
      <li><button class="list-row" type="button" data-m="rename"><span class="icon-tile">${icon('edit')}</span><span class="list-row__body"><span class="list-row__title">Rename company</span><span class="list-row__sub">The name at the top of your CRM</span></span></button></li>
      <li><a class="list-row" href="#invoice" data-m="nav"><span class="icon-tile">${icon('receipt')}</span><span class="list-row__body"><span class="list-row__title">Quotes &amp; Invoices</span><span class="list-row__sub">Make a quote or an invoice</span></span></a></li>
      <li><a class="list-row" href="#welcome?account=new" data-m="nav"><span class="icon-tile">${icon('user')}</span><span class="list-row__body"><span class="list-row__title">Open another account</span><span class="list-row__sub">For a new or existing business, under another email</span></span></a></li>
    </ul>`;
    const s = sheet({ title: t('CRM menu'), eyebrow: org.company, body });
    s.sheet.querySelector('.eyebrow')?.setAttribute('translate', 'no');
    body.addEventListener('click', e => {
      const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
      s.close('picked');
      if (m === 'viewas') setTimeout(openViewAs, ctx.reduceMotion ? 0 : 340);
      else if (m === 'rename') setTimeout(openRename, ctx.reduceMotion ? 0 : 340);
      else if (m === 'plan') {
        planEl.scrollIntoView({ behavior: ctx.reduceMotion ? 'auto' : 'smooth', block: 'start' });
        const h = planEl.querySelector('h2');
        if (h) { h.setAttribute('tabindex', '-1'); setTimeout(() => h.focus({ preventScroll: true }), ctx.reduceMotion ? 0 : 360); }
      }
    });
  }

  function openViewAs() {
    // places waiting for a name that would show the same thing (same department, role and areas) are one row with a
    // count, so a team with 40 of them is still a short list
    const ppl = [], same = new Map();
    for (const p of crm.people(org)) {
      if (p.id === 'owner') continue;
      const k = p.name ? '' : `${p.departmentId}|${p.role}|${p.areas.join(',')}`;
      if (k && same.has(k)) { same.get(k).n++; continue; }
      const row = { p, n: 1 }; ppl.push(row); if (k) same.set(k, row);
    }
    const body = document.createElement('div');
    body.innerHTML = `<p class="crm-sub">Pick a person. The CRM shows only the areas they can use.</p>
      ${ppl.length ? `<ul class="list list--plain crm-pick" role="list">${ppl.map(({ p, n }) => `<li><button class="list-row" type="button" data-pick="${esc(p.id)}">
        <span class="crm-av${p.name ? '' : ' crm-av--open'}" aria-hidden="true" translate="no">${p.name ? esc(initials(p.name)) : icon('user')}</span>
        <span class="list-row__body"><span class="list-row__title">${nameHTML(p)}${n > 1 ? ` <span class="pill pill--quiet">${esc(t('{n} places waiting for a name', { n }))}</span>` : ''}</span><span class="list-row__sub">${esc(roleText(p.role))} · ${deptHTML(p.departmentName)}</span>
          <span class="list-row__sub">${esc(p.areas.map(a => crm.areaLabel(a)).join(' · ') || t('No areas yet'))}</span></span></button></li>`).join('')}</ul>`
      : `<p class="crm-none">Add a person to your team first.</p>`}
      <p class="crm-note">${icon('info')}<span>In the real app each person signs in with their own email and password, and the server enforces what they can see.</span></p>`;
    const s = sheet({ title: t('View as'), eyebrow: t('Owner only'), body, size: 'md' });
    body.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; s.close('picked'); setViewAs(b.dataset.pick); });
  }

  function openRename() {
    const body = document.createElement('div');
    body.innerHTML = field('crm-rn', esc(t('Company name')), `<input class="input" id="crm-rn" maxlength="120" autocomplete="organization" translate="no">`);
    const s = sheet({ title: t('Rename company'), eyebrow: t('CRM & Accounting'), body,
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>Save</span></button>` });
    const inp = body.querySelector('input'); inp.value = org.company;
    requestAnimationFrame(() => inp.focus());
    const save = () => { const v = inp.value.replace(/\s+/g, ' ').trim(); if (!v) { inp.focus(); return; } crm.update(bizId, { company: v }); s.close('saved'); ui.toast(t('Saved'), { tone: 'success', icon: 'check' }); };
    s.foot.querySelector('[data-save]').addEventListener('click', save);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  }

  function openOwner() {
    const body = document.createElement('div');
    body.innerHTML = `${field('crm-o-name', esc(t('Your name')), '<input class="input" id="crm-o-name" maxlength="80" autocomplete="name" translate="no">')}
      ${field('crm-o-email', esc(t('Your email')), '<input class="input" id="crm-o-email" type="email" maxlength="160" autocomplete="email" translate="no">', `<span class="hint crm-err" hidden>Type an email like name@example.com.</span>`)}
      <p class="crm-sub">${esc(t('The owner sees everything. You are included in your business price.'))}</p>`;
    const s = sheet({ title: t('Owner'), eyebrow: t('Organisation chart'), body,
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>Save</span></button>` });
    const n = body.querySelector('#crm-o-name'), em = body.querySelector('#crm-o-email'), err = body.querySelector('.crm-err');
    n.value = org.owner.name; em.value = org.owner.email;
    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      if (!okEmail(em.value.trim())) { err.hidden = false; em.focus(); return; }
      crm.update(bizId, { owner: { name: n.value, email: em.value } }); s.close('saved');
      ui.toast(t('Saved'), { tone: 'success', icon: 'check' });
    });
  }

  /** Add a person (personId null; deptId preselects the department) or change one. */
  function openPerson(personId, deptId) {
    if (!org.departments.length) { openAddDept(true); return; }
    const p = personId ? crm.person(org, personId) : null;
    if (personId && !p) return;
    const d0 = p ? p.departmentId : (deptId || org.departments[0].id);
    // B46: nobody is made a manager without asking: a new person starts with no role picked ("What should they be able to do?")
    const st = { role: p ? p.role : '',
      areas: new Set(p ? p.areas : crm.defaultAreas(org.departments.find(d => d.id === d0)?.name)), dept: d0 };
    const body = document.createElement('div');
    body.className = 'crm-person';
    body.innerHTML = `
      ${field('crm-p-name', esc(t('Name')), '<input class="input" id="crm-p-name" maxlength="80" autocomplete="off" translate="no">', `<span class="hint crm-err" id="crm-p-own" data-own-err hidden>${esc(t("That's you. You are already included in your business price."))}</span><span class="hint">${esc(t('Leave it empty to keep a place for someone you\'ll add later. It is not billed until it has a name.'))}</span>`)}
      ${field('crm-p-email', esc(t('Email')), '<input class="input" id="crm-p-email" type="email" maxlength="160" autocomplete="off" translate="no">', `<span class="hint crm-err" data-mail-err hidden>${esc(t('Type an email like name@example.com.'))}</span><span class="hint crm-err" id="crm-p-own-mail" data-own-err hidden>${esc(t("That's you. You are already included in your business price."))}</span><span class="hint">${esc(t('In the real app they sign in with this email and their own password.'))}</span>`)}
      ${field('crm-p-dept', esc(t('Department')), `<select class="select" id="crm-p-dept">${org.departments.map(d => `<option value="${esc(d.id)}"${d.id === d0 ? ' selected' : ''}>${esc(deptText(d.name))}</option>`).join('')}</select>`)}
      <div class="field"><span class="label" id="crm-p-role-l">${esc(t('What should they be able to do?'))}</span>
        <div class="seg" role="radiogroup" aria-labelledby="crm-p-role-l">
          <button type="button" role="radio" data-role="manager">Manager</button><button type="button" role="radio" data-role="staff">Staff</button>
        </div><span class="hint">The manager heads the department. Staff work under them.</span></div>
      <fieldset class="crm-areas"><legend class="label">Access areas</legend>
        <div class="crm-areas__grid">${crm.AREAS.map(a => `<label class="crm-check crm-area"><input type="checkbox" value="${a}"><span>${esc(crm.areaLabel(a))}</span></label>`).join('')}</div>
        <button class="btn btn--quiet btn--sm" type="button" data-defaults>${icon('refresh')}<span>Use the department's defaults</span></button>
      </fieldset>
      ${p ? `<button class="btn btn--quiet btn--sm crm-person__rm" type="button" data-remove>${icon('trash')}<span>Remove from the team</span></button>` : ''}
      ${!p || !p.name ? `<div class="crm-person__cost">
        <p>${esc(t('This adds {extra} a month once they have a name. Your new total would be {total} a month.', { extra: data.usd(crm.EXTRA_PERSON_USD), total: data.usd(crm.priceFor({ people: crm.peopleCount(org) + 1, clientCompanies: crm.clientCompanies(org) })) }))}</p>
        <p class="crm-sub">${esc(t('In the real app this needs your two-step code.'))}</p></div>` : ''}`;
    const s = sheet({ title: p ? (p.name || t('Waiting for a name')) : t('Add a person'), eyebrow: p ? t('Your team') : t('Adds {extra} a month once they have a name', { extra: data.usd(crm.EXTRA_PERSON_USD) }), body, size: 'md',
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>${esc(p ? t('Save') : t('Add person'))}</span></button>` });
    if (p?.name) s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    const $b = q => body.querySelector(q);
    const nameI = $b('#crm-p-name'), emailI = $b('#crm-p-email'), deptS = $b('#crm-p-dept'), err = $b('[data-mail-err]');
    const ownName = $b('#crm-p-own'), ownMail = $b('#crm-p-own-mail');
    if (p) { nameI.value = p.name; emailI.value = p.email; }
    const roles = [...body.querySelectorAll('[data-role]')], boxes = [...body.querySelectorAll('.crm-areas input')];
    const paint = () => {
      roles.forEach((b, i) => { const on = b.dataset.role === st.role; b.setAttribute('aria-checked', on); b.tabIndex = on || (!st.role && i === 0) ? 0 : -1; });
      boxes.forEach(b => { b.checked = st.areas.has(b.value); });
    };
    paint();
    roles.forEach((b, i) => {
      b.addEventListener('click', () => { st.role = b.dataset.role; paint(); });
      b.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const n = roles[(i + k + roles.length) % roles.length]; n.focus(); n.click(); });
    });
    boxes.forEach(b => b.addEventListener('change', () => { if (b.checked) st.areas.add(b.value); else st.areas.delete(b.value); }));
    deptS.addEventListener('change', () => { st.dept = deptS.value; if (!p) { st.areas = new Set(crm.defaultAreas(org.departments.find(d => d.id === st.dept)?.name)); paint(); } });
    $b('[data-defaults]').addEventListener('click', () => { st.areas = new Set(crm.defaultAreas(org.departments.find(d => d.id === deptS.value)?.name)); paint(); ui.announce(t('Department defaults on')); });
    // "That's you": shown (and tied to its box for screen readers) only while it applies
    const ownSay = (hint, box, on) => { hint.hidden = !on; if (on) { box.setAttribute('aria-describedby', hint.id); box.setAttribute('aria-invalid', 'true'); } else { box.removeAttribute('aria-describedby'); box.removeAttribute('aria-invalid'); } };
    emailI.addEventListener('input', () => { err.hidden = true; ownSay(ownMail, emailI, false); });
    nameI.addEventListener('input', () => { ownSay(ownName, nameI, false); });
    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      const email = emailI.value.trim();
      // the owner is the first person, already in the business price: never added again (that would bill them twice)
      if (crm.isOwnerName(org, nameI.value, { full: true })) { ownSay(ownName, nameI, true); nameI.focus(); ui.announce(ownName.textContent); return; }
      if (email && org.owner.email && email.toLowerCase() === org.owner.email.toLowerCase()) { ownSay(ownMail, emailI, true); emailI.focus(); ui.announce(ownMail.textContent); return; }
      if (!okEmail(email)) { err.hidden = false; emailI.focus(); return; }
      const patch = { name: nameI.value, email, role: st.role, areas: crm.AREAS.filter(a => st.areas.has(a)) };
      if (p) crm.updatePerson(bizId, p.id, { ...patch, departmentId: deptS.value });
      else crm.addPerson(bizId, deptS.value, patch);
      s.close('saved');
      const nm = nameI.value.trim();
      ui.toast(p ? t('Saved') : nm ? t('Added {name}. Your plan is now {total} a month.', { name: nm, total: data.usd(crm.monthlyUSD(crm.get(bizId))) }) : t('Added a place waiting for a name'), { tone: 'success', icon: 'check', keep: nm ? [nm] : [] });
    });
    $b('[data-remove]')?.addEventListener('click', () => {
      const before = clone(org.departments);
      crm.removePerson(bizId, p.id);
      if (S.viewAs === p.id) setViewAs('owner');
      s.close('removed');
      ui.toast(p.name ? t('Removed {name} from the team', { name: p.name }) : t('Removed a place waiting for a name'), { icon: 'trash', keep: p.name ? [p.name] : [],
        action: { label: t('Undo'), onClick: () => crm.update(bizId, { departments: before }) } });
    });
  }

  function openDept(deptId) {
    const d = org.departments.find(x => x.id === deptId); if (!d) return;
    // the remove question counts as the department's header does: named people lose access; places waiting for a name
    // have nobody in them, so they only "go too" and are not billed (review W-3)
    const namedN = d.people.filter(p => p.name).length, waitN = d.people.length - namedN, dn = deptText(d.name);
    const removeAsk = waitN === 0
      ? (namedN === 1 ? t('Remove {dept} and its 1 person? That person loses access.', { dept: dn }) : namedN ? t('Remove {dept} and its {n} people? They lose access.', { dept: dn, n: namedN }) : t('Remove {dept}?', { dept: dn }))
      : [t('Remove {dept}?', { dept: dn }),
        namedN === 1 ? t('Its 1 person loses access.') : namedN ? t('Its {n} people lose access.', { n: namedN }) : '',
        waitN === 1 ? t('Its 1 place waiting for a name goes too. Nothing is billed for it.') : t('Its {n} places waiting for a name go too. Nothing is billed for them.', { n: waitN })].filter(Boolean).join(' ');
    const body = document.createElement('div');
    body.innerHTML = `
      ${field('crm-dn', esc(t('Department name')), '<input class="input" id="crm-dn" maxlength="60" autocomplete="off">')}
      <button class="btn btn--solid btn--sm" type="button" data-rename>${icon('check')}<span>Save name</span></button>
      <hr class="crm-hr">
      <button class="btn btn--ghost btn--sm" type="button" data-addp>${icon('plus')}<span>Add a person here</span></button>
      <div class="crm-dept-rm">
        <button class="btn btn--quiet btn--sm crm-person__rm" type="button" data-rm>${icon('trash')}<span>Remove department</span></button>
        <div class="crm-dept-rm__ask" hidden>
          <p>${keepAsWritten(removeAsk, deptLabel(d.name) == null ? [d.name] : [])}</p>
          <div class="crm-row2"><button class="btn btn--ghost btn--sm" type="button" data-keep>Keep it</button><button class="btn btn--danger btn--sm" type="button" data-yes>${icon('trash')}<span>Remove</span></button></div>
        </div>
      </div>`;
    const s = sheet({ title: deptText(d.name), eyebrow: t('Department'), body });
    if (deptLabel(d.name) == null) s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    const inp = body.querySelector('#crm-dn'); inp.value = deptText(d.name);
    if (deptLabel(d.name) == null) inp.setAttribute('translate', 'no');
    const rename = () => { const v = inp.value.replace(/\s+/g, ' ').trim(); if (!v) { inp.focus(); return; } if (v !== deptText(d.name)) crm.renameDepartment(bizId, d.id, v); s.close('saved'); ui.toast(t('Saved'), { tone: 'success', icon: 'check' }); };
    body.querySelector('[data-rename]').addEventListener('click', rename);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); rename(); } });
    body.querySelector('[data-addp]').addEventListener('click', () => { s.close('add'); setTimeout(() => openPerson(null, d.id), ctx.reduceMotion ? 0 : 340); });
    const ask = body.querySelector('.crm-dept-rm__ask');
    body.querySelector('[data-rm]').addEventListener('click', () => { ask.hidden = false; ask.querySelector('[data-keep]').focus(); });
    ask.querySelector('[data-keep]').addEventListener('click', () => { ask.hidden = true; body.querySelector('[data-rm]').focus(); });
    ask.querySelector('[data-yes]').addEventListener('click', () => {
      const before = clone(org.departments);
      if (d.people.some(p => p.id === S.viewAs)) setViewAs('owner');
      crm.removeDepartment(bizId, d.id); s.close('removed');
      ui.toast(t('Removed {dept}', { dept: deptText(d.name) }), { icon: 'trash', keep: deptLabel(d.name) == null ? [d.name] : [], action: { label: t('Undo'), onClick: () => crm.update(bizId, { departments: before }) } });
      requestAnimationFrame(() => root.querySelector('[data-fk="add-dept"]')?.focus({ preventScroll: true }));
    });
  }

  function openAddDept(thenPerson = false) {
    const used = new Set(org.departments.map(d => d.name.toLowerCase()));
    const left = crm.SUGGESTED_DEPARTMENTS.filter(n => !used.has(n.toLowerCase()));
    const body = document.createElement('div');
    body.innerHTML = `
      ${left.length ? `<p class="label">Suggested</p><div class="chips crm-sugg">${left.map(n => `<button class="chip" type="button" data-n="${esc(n)}">${icon('plus')}${esc(deptLabel(n))}</button>`).join('')}</div>` : ''}
      <div class="field"><label class="label" for="crm-nd">Name a department</label>
        <div class="crm-setup__name"><input class="input" id="crm-nd" maxlength="60" autocomplete="off" translate="no"><button class="btn btn--solid" type="button" data-add>${icon('plus')}<span>Add</span></button></div></div>
      <p class="crm-sub">Each department starts with sensible access areas. Change them per person.</p>`;
    const s = sheet({ title: t('Add a department'), eyebrow: t('Organisation chart'), body });
    const add = n => {
      const nm = String(n || '').replace(/\s+/g, ' ').trim(); if (!nm) { body.querySelector('#crm-nd').focus(); return; }
      const id = crm.addDepartment(bizId, nm); s.close('added');
      ui.toast(t('Added {dept}', { dept: deptText(nm) }), { tone: 'success', icon: 'check', keep: deptLabel(nm) == null ? [nm] : [] });
      if (id && thenPerson) setTimeout(() => openPerson(null, id), ctx.reduceMotion ? 0 : 340);
      else requestAnimationFrame(() => root.querySelector(`[data-fk="add-${CSS.escape(id || '')}"]`)?.focus({ preventScroll: true }));
    };
    body.addEventListener('click', e => { const c = e.target.closest('[data-n]'); if (c) add(c.dataset.n); else if (e.target.closest('[data-add]')) add(body.querySelector('#crm-nd').value); });
    body.querySelector('#crm-nd').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(e.target.value); } });
  }

  function openCustomer(cid) {
    const c = cid ? org.customers.find(x => x.id === cid) : null;
    if (cid && !c) return;
    const body = document.createElement('div');
    body.innerHTML = `
      ${field('crm-c-name', esc(t('Name')), '<input class="input" id="crm-c-name" maxlength="100" autocomplete="off" translate="no">', `<span class="hint crm-err" hidden>${esc(t('Give them a name.'))}</span>`)}
      <div class="crm-setup__two">
        ${field('crm-c-phone', esc(t('Phone')), '<input class="input" id="crm-c-phone" type="tel" maxlength="40" autocomplete="off" translate="no">')}
        ${field('crm-c-email', esc(t('Email')), '<input class="input" id="crm-c-email" type="email" maxlength="160" autocomplete="off" translate="no">', `<span class="hint crm-err crm-err--mail" hidden>${esc(t('Type an email like name@example.com.'))}</span>`)}
      </div>
      ${field('crm-c-notes', esc(t('Notes')), '<textarea class="textarea crm-grow" id="crm-c-notes" rows="4" translate="no"></textarea>', `<span class="hint">${esc(t('Anything worth remembering: what they like, when they come, how they pay.'))}</span>`)}
      ${c ? `<button class="btn btn--quiet btn--sm crm-person__rm" type="button" data-remove>${icon('trash')}<span>Remove customer</span></button>` : ''}`;
    const s = sheet({ title: c ? c.name : t('Add customer'), eyebrow: t('Customers'), body, size: 'md',
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>${esc(c ? t('Save') : t('Add customer'))}</span></button>` });
    if (c) s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    const f = { name: body.querySelector('#crm-c-name'), phone: body.querySelector('#crm-c-phone'), email: body.querySelector('#crm-c-email'), notes: body.querySelector('#crm-c-notes') };
    if (c) Object.keys(f).forEach(k => { f[k].value = c[k] || ''; });
    grow(f.notes);
    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      if (!f.name.value.trim()) { body.querySelector('.crm-err').hidden = false; f.name.focus(); return; }
      if (!okEmail(f.email.value.trim())) { body.querySelector('.crm-err--mail').hidden = false; f.email.focus(); return; }
      const row = { name: f.name.value, phone: f.phone.value, email: f.email.value, notes: f.notes.value };
      if (c) crm.updateRow(bizId, 'customers', c.id, row); else crm.addRow(bizId, 'customers', { ...row, createdAt: new Date().toISOString() });
      s.close('saved');
      ui.toast(c ? t('Saved') : t('Added {name}', { name: row.name.trim() }), { tone: 'success', icon: 'check', keep: [row.name.trim()] });
    });
    body.querySelector('[data-remove]')?.addEventListener('click', () => {
      crm.removeRow(bizId, 'customers', c.id); s.close('removed');
      ui.toast(t('Removed {name}', { name: c.name }), { icon: 'trash', keep: [c.name], action: { label: t('Undo'), onClick: () => crm.update(bizId, { customers: [c, ...crm.get(bizId).customers] }) } });
      requestAnimationFrame(() => root.querySelector('[data-fk="add-customer"]')?.focus({ preventScroll: true }));
    });
  }

  function openDeal(did) {
    const d = did ? org.deals.find(x => x.id === did) : null;
    if (did && !d) return;
    const body = document.createElement('div');
    body.innerHTML = `
      ${field('crm-d-title', esc(t('What is the deal?')), '<input class="input" id="crm-d-title" maxlength="140" autocomplete="off" translate="no">', `<span class="hint crm-err" hidden>${esc(t('Say what the deal is.'))}</span>`)}
      ${field('crm-d-cust', esc(t('Customer')), `<input class="input" id="crm-d-cust" maxlength="100" autocomplete="off" list="crm-d-list" translate="no"><datalist id="crm-d-list">${org.customers.slice(0, 300).map(c => `<option value="${esc(c.name)}"></option>`).join('')}</datalist>`)}
      <div class="crm-setup__two">
        ${field('crm-d-val', esc(t('Value ({cur})', { cur: org.currency })), '<input class="input input--num" id="crm-d-val" inputmode="decimal" autocomplete="off">')}
        ${field('crm-d-stage', esc(t('Stage')), `<select class="select" id="crm-d-stage">${crm.DEAL_STAGES.map(s => `<option value="${s}">${esc(crm.stageLabel(s))}</option>`).join('')}</select>`)}
      </div>
      ${d ? `<button class="btn btn--quiet btn--sm crm-person__rm" type="button" data-remove>${icon('trash')}<span>Remove deal</span></button>` : ''}`;
    const s = sheet({ title: d ? d.title : t('New deal'), eyebrow: t('Deals'), body,
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>${esc(d ? t('Save') : t('Add deal'))}</span></button>` });
    if (d) s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    const f = { title: body.querySelector('#crm-d-title'), customer: body.querySelector('#crm-d-cust'), value: body.querySelector('#crm-d-val'), stage: body.querySelector('#crm-d-stage') };
    if (d) { f.title.value = d.title; f.customer.value = d.customer; f.value.value = d.value || ''; f.stage.value = d.stage; }
    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      if (!f.title.value.trim()) { body.querySelector('.crm-err').hidden = false; f.title.focus(); return; }
      const row = { title: f.title.value, customer: f.customer.value, value: f.value.value, stage: f.stage.value, updatedAt: new Date().toISOString() };
      if (d) crm.updateRow(bizId, 'deals', d.id, row); else crm.addRow(bizId, 'deals', row);
      s.close('saved'); ui.toast(d ? t('Saved') : t('Deal added'), { tone: 'success', icon: 'check' });
    });
    body.querySelector('[data-remove]')?.addEventListener('click', () => {
      crm.removeRow(bizId, 'deals', d.id); s.close('removed');
      ui.toast(t('Removed the deal'), { icon: 'trash', action: { label: t('Undo'), onClick: () => crm.update(bizId, { deals: [d, ...crm.get(bizId).deals] }) } });
      requestAnimationFrame(() => root.querySelector('[data-fk="add-deal"]')?.focus({ preventScroll: true }));
    });
  }

  function openExpense(eid) {
    const x = eid ? org.expenses.find(y => y.id === eid) : null;
    if (eid && !x) return;
    const st = { kind: x ? x.kind : 'expense' };
    const body = document.createElement('div');
    body.innerHTML = `
      <div class="field"><span class="label" id="crm-e-kind-l">What is it?</span>
        <div class="seg" role="radiogroup" aria-labelledby="crm-e-kind-l"><button type="button" role="radio" data-kind="expense">Expense (paid)</button><button type="button" role="radio" data-kind="bill">Bill to pay</button></div></div>
      ${field('crm-e-desc', esc(t('What for?')), '<input class="input" id="crm-e-desc" maxlength="140" autocomplete="off" translate="no">', `<span class="hint crm-err" hidden>${esc(t('Say what it was for.'))}</span>`)}
      <div class="crm-setup__two">
        ${field('crm-e-amt', esc(t('Amount ({cur})', { cur: org.currency })), '<input class="input input--num" id="crm-e-amt" inputmode="decimal" autocomplete="off">', `<span class="hint crm-err crm-err--amt" hidden>${esc(t('Type the amount.'))}</span>`)}
        ${field('crm-e-cat', esc(t('Category')), `<select class="select" id="crm-e-cat">${crm.EXPENSE_CATEGORIES.map(c => `<option value="${esc(c)}">${esc(catText(c))}</option>`).join('')}</select>`)}
      </div>
      <div class="crm-setup__two">
        ${field('crm-e-date', esc(t('Date')), '<input class="input" id="crm-e-date" type="date">')}
        <div class="field" data-duef>${`<label class="label" for="crm-e-due">${esc(t('Due'))}</label><input class="input" id="crm-e-due" type="date">`}</div>
      </div>
      ${x ? `<button class="btn btn--quiet btn--sm crm-person__rm" type="button" data-remove>${icon('trash')}<span>Remove</span></button>` : ''}`;
    const s = sheet({ title: x ? x.desc : t('Add expense or bill'), eyebrow: t('Expenses & bills'), body,
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>${esc(x ? t('Save') : t('Add'))}</span></button>` });
    if (x) s.sheet.querySelector('.sheet__title')?.setAttribute('translate', 'no');
    const g = q => body.querySelector(q);
    const kinds = [...body.querySelectorAll('[data-kind]')];
    const paint = () => { kinds.forEach(b => { const on = b.dataset.kind === st.kind; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); g('[data-duef]').hidden = st.kind !== 'bill'; };
    kinds.forEach((b, i) => {
      b.addEventListener('click', () => { st.kind = b.dataset.kind; paint(); });
      b.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const n = kinds[(i + k + kinds.length) % kinds.length]; n.focus(); n.click(); });
    });
    g('#crm-e-desc').value = x ? x.desc : ''; g('#crm-e-amt').value = x ? x.amount : ''; g('#crm-e-cat').value = x ? x.category : 'Stock and supplies';
    g('#crm-e-date').value = x ? x.date : today; g('#crm-e-due').value = x?.due || '';
    paint();
    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      if (!g('#crm-e-desc').value.trim()) { g('.crm-err').hidden = false; g('#crm-e-desc').focus(); return; }
      const amt = Number(String(g('#crm-e-amt').value).replace(/[^\d.]/g, ''));
      if (!amt) { g('.crm-err--amt').hidden = false; g('#crm-e-amt').focus(); return; }
      const row = { desc: g('#crm-e-desc').value, amount: amt, category: g('#crm-e-cat').value, date: g('#crm-e-date').value || today, kind: st.kind,
        paid: st.kind === 'bill' ? (x?.kind === 'bill' ? x.paid : false) : true, due: st.kind === 'bill' ? g('#crm-e-due').value : '' };
      if (x) crm.updateRow(bizId, 'expenses', x.id, row); else crm.addRow(bizId, 'expenses', row);
      s.close('saved'); ui.toast(x ? t('Saved') : st.kind === 'bill' ? t('Bill added') : t('Expense added'), { tone: 'success', icon: 'check' });
    });
    g('[data-remove]')?.addEventListener('click', () => {
      crm.removeRow(bizId, 'expenses', x.id); s.close('removed');
      ui.toast(t('Removed'), { icon: 'trash', action: { label: t('Undo'), onClick: () => crm.update(bizId, { expenses: [x, ...crm.get(bizId).expenses] }) } });
      requestAnimationFrame(() => root.querySelector('[data-fk="add-expense"]')?.focus({ preventScroll: true }));
    });
  }

  function openIncome() {
    const body = document.createElement('div');
    body.innerHTML = `
      ${field('crm-i-desc', esc(t('What was sold?')), '<input class="input" id="crm-i-desc" maxlength="140" autocomplete="off" placeholder="Cash and card sales" translate="no">')}
      <div class="crm-setup__two">
        ${field('crm-i-amt', esc(t('Amount ({cur})', { cur: org.currency })), '<input class="input input--num" id="crm-i-amt" inputmode="decimal" autocomplete="off">', `<span class="hint crm-err" hidden>${esc(t('Type the amount.'))}</span>`)}
        ${field('crm-i-date', esc(t('Date')), '<input class="input" id="crm-i-date" type="date">')}
      </div>`;
    const s = sheet({ title: t('Record a sale'), eyebrow: t('Money in'), body,
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('check')}<span>Add</span></button>` });
    body.querySelector('#crm-i-date').value = today;
    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      const amt = Number(String(body.querySelector('#crm-i-amt').value).replace(/[^\d.]/g, ''));
      if (!amt) { body.querySelector('.crm-err').hidden = false; body.querySelector('#crm-i-amt').focus(); return; }
      crm.addRow(bizId, 'income', { desc: body.querySelector('#crm-i-desc').value || t('Sale'), amount: amt, date: body.querySelector('#crm-i-date').value || today });
      s.close('saved'); ui.toast(t('Sale recorded'), { tone: 'success', icon: 'check' });
    });
  }

  function openTrayFromCRM() {
    const opts = [
      ['pl', t('Profit and loss (PDF)'), reportName('profit-and-loss', 'pdf')],
      ['cash', t('Cash in and out (PDF)'), reportName('cash-in-and-out', 'pdf')],
      ['owed', t('What\'s owed (PDF)'), reportName('whats-owed', 'pdf')],
      ['customers', t('Customers (CSV)'), `${slug(org.company || biz.name)}-customers.csv`],
    ];
    const inTray = new Set(org.files.map(f => f.name));
    const body = document.createElement('div');
    body.innerHTML = `<p class="crm-sub">Pick what to put in the upload tray. The files are made from your CRM.</p>
      <ul class="crm-checklist" role="list">${opts.map(([id, label, file]) => `<li><label class="crm-check"><input type="checkbox" value="${id}"${inTray.has(file) ? ' checked disabled' : ''}><span>${esc(label)}</span></label></li>`).join('')}</ul>`;
    const s = sheet({ title: t('Add from the CRM'), eyebrow: t('Upload tray'), body,
      foot: `<button class="btn btn--ghost" type="button" data-sheet-close>Cancel</button><button class="btn btn--gold" type="button" data-save>${icon('plus')}<span>Add to the tray</span></button>` });
    s.foot.querySelector('[data-save]').addEventListener('click', () => {
      const pick = [...body.querySelectorAll('input:checked:not(:disabled)')].map(b => opts.find(o => o[0] === b.value));
      if (pick.length) crm.update(bizId, { files: [...org.files, ...pick.map(([, , name]) => ({ id: crm.newId('f'), name, size: 0, from: 'crm', addedAt: new Date().toISOString() }))] });
      s.close('saved');
      if (pick.length) ui.toast(pick.length === 1 ? t('Added 1 file to the tray') : t('Added {n} files to the tray', { n: pick.length }), { tone: 'success', icon: 'check' });
    });
  }

  /* ================================================================ downloads: customers CSV, three reports as PDFs */
  const reportName = (what, ext) => `${slug(org.company || biz.name)}-${what}-${month}.${ext}`;
  function download(kind, btn) {
    const company = org.company || biz.name;
    const make = {
      customers: () => ({ filename: `${slug(company)}-customers.csv`, mime: 'text/csv',
        data: csv(org.customers.map(c => [c.name, c.phone, c.email, c.notes, String(c.createdAt || '').slice(0, 10)]), [t('Name'), t('Phone'), t('Email'), t('Notes'), t('Added')]) }),
      pl: async () => ({ filename: reportName('profit-and-loss', 'pdf'), mime: 'application/pdf', data: await reportPDF('pl') }),
      cash: async () => ({ filename: reportName('cash-in-and-out', 'pdf'), mime: 'application/pdf', data: await reportPDF('cash') }),
      owed: async () => ({ filename: reportName('whats-owed', 'pdf'), mime: 'application/pdf', data: await reportPDF('owed') }),
    }[kind];
    if (!make) return;
    const names = { customers: t('the customer list'), pl: t('the profit and loss report'), cash: t('the cash in and out report'), owed: t('the what\'s owed report') };
    runDownload(btn, make, { name: names[kind] });
  }
  async function reportPDF(kind) {
    const B = books(), ci = info(), taxName = t(ci.salesTax || 'Sales tax'), company = org.company || biz.name, m = monthLabel();
    const base = { eyebrow: 'CRM & Accounting', business: { ...biz, name: company }, sample: !!org.sample, date: data.fmtDate(today, { day: 'numeric', month: 'short', year: 'numeric' }),
      // the credit inside the sentence, in the app's language (js/credit.js; the owner, 27 December 2026): makePDF links the name
      footer: t('Created by {site} from the records in your CRM. Check it with your accountant before you file.', { site: CREDIT_SITE }) };
    if (kind === 'pl') {
      return makePDF({ ...base, title: 'Profit and loss', subtitle: m, meta: [m, org.currency],
        blocks: [
          { h: 'Money in' },
          { table: { head: ['What', 'Amount'], rows: [[t('Paid invoices'), money(B.salesInv)], [t('Cash, card and transfers'), money(B.salesOther)]], align: ['left', 'right'], widths: [3, 1] } },
          { h: 'Costs' },
          { table: { head: ['Category', 'Amount'], rows: Object.entries(B.cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => [catText(c), money(v)]).concat(Object.keys(B.cats).length ? [] : [[t('Nothing spent yet'), money(0)]]), align: ['left', 'right'], widths: [3, 1] } },
          { summary: { rows: [['Money in', money(B.sales)], ['Costs', money(B.costs)]], total: { label: B.profit >= 0 ? 'Profit' : 'Loss', value: money(Math.abs(B.profit)), sub: m } } },
          ...(B.tax != null ? [{ note: t('{tax} at {rate}% on these sales: {amount}, if your prices don\'t already include it.', { tax: taxName, rate: B.rate, amount: money(B.tax) }), title: taxName }] : []),
        ] });
    }
    if (kind === 'cash') {
      const moves = [
        ...B.paidInv.map(i => ({ date: i.issued, what: `${i.id} · ${i.client}`, inn: i.total, out: 0 })),
        ...B.incomeM.map(x => ({ date: x.date, what: x.desc || t('Sale'), inn: x.amount, out: 0 })),
        ...B.outM.map(x => ({ date: x.date, what: x.desc, inn: 0, out: x.amount })),
      ].sort((a, b) => a.date.localeCompare(b.date));
      return makePDF({ ...base, title: 'Cash in and out', subtitle: m, meta: [m, org.currency],
        blocks: [
          { table: { head: ['Date', 'What', 'In', 'Out'], rows: moves.length ? moves.map(x => [data.fmtDate(x.date, { day: 'numeric', month: 'short' }), x.what, x.inn ? money(x.inn) : '', x.out ? money(x.out) : '']) : [['', t('No payments recorded yet'), '', '']], align: ['left', 'left', 'right', 'right'], widths: [1.1, 3, 1.3, 1.3] } },
          { summary: { rows: [['Cash in', money(B.cashIn)], ['Cash out', money(B.cashOut)]], total: { label: 'Net cash', value: money(B.cashIn - B.cashOut), sub: m } } },
        ] });
    }
    return makePDF({ ...base, title: "What's owed", subtitle: data.fmtDate(today, { day: 'numeric', month: 'long', year: 'numeric' }), meta: [org.currency],
      blocks: [
        { h: 'Owed to you' },
        { table: { head: ['Invoice', 'Customer', 'Due', 'Amount'], rows: B.owedInv.length ? B.owedInv.map(i => [i.id, i.client, data.fmtDate(i.due, { day: 'numeric', month: 'short' }), money(i.total)]) : [['', t('Nothing owed to you'), '', '']], align: ['left', 'left', 'left', 'right'], widths: [1.2, 2.2, 1.1, 1.3] } },
        { h: 'You owe' },
        { table: { head: ['Bill', 'Due', 'Amount'], rows: B.bills.length ? B.bills.map(x => [x.desc, x.due ? data.fmtDate(x.due, { day: 'numeric', month: 'short' }) : '', money(x.amount)]) : [[t('No bills to pay'), '', '']], align: ['left', 'left', 'right'], widths: [3, 1.2, 1.3] } },
        { kv: [[t('Owed to you'), money(B.owedToYou)], [t('Bills to pay'), money(B.billsDue)], ...(B.tax != null ? [[t('{tax} to set aside', { tax: taxName }), money(B.tax)]] : [])], strong: false },
      ] });
  }
}

/* ------------------------------------------------------------------ small helpers */
const clone = o => JSON.parse(JSON.stringify(o));
/** A textarea that grows as they type (no limit on what they write). */
function grow(ta) {
  const fit = () => { ta.style.height = 'auto'; ta.style.height = `${Math.max(ta.scrollHeight + 2, 120)}px`; };
  ta.addEventListener('input', fit); requestAnimationFrame(fit);
}
