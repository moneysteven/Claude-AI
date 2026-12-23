// #tools · the business tools. Owned by the tools builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/tools.css (.v-tools, sheets: .tls).
// Six cinematic tiles, each with a small living artwork, what it downloads as, and a Download:
//   Business Card → #card · Client List → sheet + CSV · Quotes & Invoices → #invoice · Expense & Sales Log → sheet + CSV
//   Daily Target → sheet + PDF · QR Codes → #qr
// Round 3 (CHANGES-2026-12-12 §R3.4): a wide CRM & Accounting tile under the six → #crm (the company's people when it has
// one, and the plan's price from js/crm.js: Part C, decided 23 December 2026).
// 16 December 2026 (CHANGES-2026-12-16 D6.4): the seventh tool, Money (payment links, receipts, balance and card, by Whop),
// one wide tile under the six → #money. The headline counts seven.
// The sample salon shows its sample data (labelled Sample). Any other business gets its own starter tools, prefilled from
// its profile: its real card and QR code in the tiles, and a client list, a log and a daily target it fills in itself
// (kept on this phone, per business). The one orchestrated moment: the toolkit assembles (tiles rise, 40 ms apart) and
// every artwork plays once.
import { DEMO, jaToday, daysAgo, daysBetween, relDay, fmtDate, jmd, money, openNow, invoiceTotal, usd as usdFmt } from '../data.js';
import { csv, qrSVG, qrPNG, slug } from '../downloads.js';
import { esc, icon, dlButton, bindDownload, openDownloadSheet, openSheet, ring, countUp, store, toast, haptic, fitDisplay, announce, keepAsWritten } from '../ui.js';
import * as business from '../business.js';
import * as crm from '../crm.js';
import { mix } from '../color.js';
import { t } from '../i18n.js';

export const meta = { title: 'Tools' };

/* ------------------------------------------------------------------ sample Expense & Sales Log (last 7 days)
   Sales come from the demo data (today's bookings from the Daily Target, the paid invoice, a paid visit);
   the two expenses are sample rows. Shown with a Sample label; amounts in JMD. */
function sampleLedger() {
  const td = jaToday(), paid = DEMO.invoices.filter(i => i.status === 'paid');
  const visit = DEMO.clients.find(c => /bank transfer/i.test(c.note || ''));
  const svc = visit && DEMO.services.find(s => s.name === visit.service);
  const rows = [
    { date: td, type: 'Sale', what: `Today${'’'}s bookings (${DEMO.target.bookings})`, who: '', cat: 'Services', amount: DEMO.target.sofar, pay: 'Mixed' },
    ...paid.map(i => ({ date: i.issued, type: 'Sale', what: `Invoice ${i.id}`, who: i.client, cat: 'Services', amount: invoiceTotal(i), pay: 'Paid invoice' })),
    { date: daysAgo(3, td), type: 'Expense', what: 'Heat protectant, 4 bottles', who: 'Supplier', cat: 'Supplies', amount: 3200, pay: 'Cash' },
    ...(visit && svc ? [{ date: visit.last, type: 'Sale', what: svc.name, who: visit.name, cat: 'Services', amount: svc.price, pay: 'Bank transfer' }] : []),
    { date: daysAgo(5, td), type: 'Expense', what: 'Shampoo and conditioner restock', who: 'Supplier', cat: 'Supplies', amount: 5800, pay: 'Card' },
  ].filter(r => daysBetween(r.date, td) <= 6).sort((a, b) => (a.date < b.date ? 1 : -1));
  return sums(rows);
}
function sums(rows) {
  const td = jaToday(), week = rows.filter(r => daysBetween(r.date, td) <= 6);
  const into = week.filter(r => r.type === 'Sale').reduce((s, r) => s + r.amount, 0);
  const out = week.filter(r => r.type === 'Expense').reduce((s, r) => s + r.amount, 0);
  return { rows, week, into, out, net: into - out };
}
const initials = n => String(n || '').trim().split(/[\s-]+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '·';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const num = v => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };

/* ------------------------------------------------------------------ a non-sample business's own tools (on this phone) */
const KEYS = { clients: id => `tools-clients-${id}`, ledger: id => `tools-ledger-${id}`, target: id => `target-${id}` };
function ownClients(id) {
  const v = store.get(KEYS.clients(id), []);
  return (Array.isArray(v) ? v : []).filter(c => c && typeof c.name === 'string').slice(0, 500)
    .map(c => ({ id: String(c.id || uid()), name: c.name.slice(0, 60), phone: String(c.phone || '').slice(0, 24), note: String(c.note || '').slice(0, 120), added: String(c.added || jaToday()) }));
}
function ownLedger(id) {
  const v = store.get(KEYS.ledger(id), []);
  const rows = (Array.isArray(v) ? v : []).filter(r => r && (r.type === 'Sale' || r.type === 'Expense')).slice(0, 1000)
    .map(r => ({ id: String(r.id || uid()), date: String(r.date || jaToday()), type: r.type, what: String(r.what || '').slice(0, 80), amount: Math.max(0, num(r.amount)), who: '', cat: '', pay: '' }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return sums(rows);
}
function ownTarget(id) {
  const v = store.get(KEYS.target(id), null) || {}, td = jaToday();
  const goal = Math.max(0, num(v.goal)), sofar = v.date === td ? Math.max(0, num(v.sofar)) : 0;
  return { goal, sofar, date: td, bookings: null };
}

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const biz = ctx.biz || business.active(), sample = business.isSample(biz), id = biz.id || 'sample';
  const cur = sample ? 'JMD' : biz.currency || 'JMD', fmt = n => (sample ? jmd(n) : money(n, cur));
  const B = DEMO.business, bizName = sample ? B.name : biz.name || t('My business'), base = slug(bizName || 'business');
  const today = jaToday();
  let clients = sample ? null : ownClients(id);
  let L = sample ? sampleLedger() : ownLedger(id);
  let T = sample ? { ...DEMO.target } : ownTarget(id);
  const waiting = sample ? DEMO.invoices.filter(i => i.status === 'sent' || i.status === 'overdue') : [];
  const open = sample ? openNow(DEMO.hours) : null;
  const brand = sample ? '#E2B85E' : (biz.colors?.brand || '#E2B85E');

  const days = Array.from({ length: 7 }, (_, i) => daysAgo(6 - i, today));
  const GHOST = [0.34, 0.52, 0.42, 0.7, 0.56, 0.86, 0.64];
  const bars = () => {
    if (!L.rows.length) return GHOST.map((h, i) => `<span class="ta-bars__day is-ghost" style="--r:${i}"><span class="ta-bars__in" style="--h:${h}"></span></span>`).join('');
    const per = days.map(d => ({ inn: L.rows.filter(r => r.date === d && r.type === 'Sale').reduce((s, r) => s + r.amount, 0), out: L.rows.filter(r => r.date === d && r.type === 'Expense').reduce((s, r) => s + r.amount, 0) }));
    const peak = Math.max(1, ...per.map(p => Math.max(p.inn, p.out)));
    return per.map((p, i) => `<span class="ta-bars__day" style="--r:${Math.min(i, 6)}"><span class="ta-bars__in" style="--h:${(p.inn / peak).toFixed(3)}"></span><span class="ta-bars__out" style="--h:${(p.out / peak).toFixed(3)}"></span></span>`).join('');
  };
  const pctOf = () => (T.goal ? Math.min(1, T.sofar / T.goal) : 0);
  const listArt = () => {
    const rows = sample ? DEMO.clients.slice(0, 3).map(c => ({ name: c.name, n: c.visits })) : clients.slice(0, 3).map(c => ({ name: c.name, n: '' }));
    const ghost = Array.from({ length: Math.max(0, 3 - rows.length) }, () => ({ ghost: true }));
    return [...rows, ...ghost].map((c, i) => c.ghost
      ? `<span class="ta-list__row is-ghost" style="--r:${i}"><span class="ta-list__av">${icon('plus', { size: 14 })}</span><span class="ta-list__bars"><span></span><span></span></span></span>`
      : `<span class="ta-list__row" style="--r:${i}"><span class="ta-list__av" translate="no">${esc(initials(c.name))}</span><span class="ta-list__bars"><span></span><span></span></span><span class="ta-list__n">${c.n}</span></span>`).join('');
  };
  const desc = {
    card: () => (sample ? 'Your card, with the QR code on the front.' : 'Your card with your QR code. One picture to send.'),
    clients: () => (sample ? `${DEMO.clients.length} clients, with visits and notes.` : clients.length ? (clients.length === 1 ? '1 client saved on this phone.' : `${clients.length} clients saved on this phone.`) : 'Keep every customer’s number in one place.'),
    invoice: () => (sample ? 'Live J$ totals. A PDF to send.' : 'A clean quote or invoice, as a PDF.'),
    ledger: () => (sample || L.rows.length ? 'What came in, what went out.' : 'Log what comes in and what goes out.'),
    target: () => (T.goal ? `${fmt(T.sofar)} of ${fmt(T.goal)} today.` : 'Set a number for today and watch it fill.'),
    qr: () => 'WhatsApp, links, Wi-Fi and more, in any design.',
  };
  const badge = {
    card: () => (open ? `<span class="pill ${open.open ? 'pill--success pill--live' : 'tl-pill--closed'}"><span class="pill__dot"></span>${open.open ? 'Open now' : 'Closed now'}</span>` : ''),
    invoice: () => (waiting.length ? `<span class="pill pill--warn"><span class="tnum">${waiting.length}</span>&nbsp;waiting</span>` : ''),
    ledger: () => (L.week.length ? `<span class="pill pill--quiet tl-pill--net tnum">${L.net < 0 ? '−' : '+'}${fmt(Math.abs(L.net))}</span>` : ''),
    target: () => '',
  };
  const TILES = [
    { id: 'card', title: 'Business Card', fmts: ['PNG', 'vCard'], href: '#card', dl: true,
      art: `<div class="ta-card" style="--c1:${sample ? '#1E2130' : mix(brand, '#0C0D13', 0.72)};--c2:${sample ? '#0C0D13' : mix(brand, '#0C0D13', 0.86)}"><span class="ta-card__sheet ta-card__sheet--back"></span>
        <span class="ta-card__sheet ta-card__sheet--front"><span class="ta-card__mono"></span><span class="ta-card__name" translate="no">${esc((bizName.split(' ')[0] || '').toUpperCase())}</span><span class="ta-card__line"></span><span class="ta-card__line ta-card__line--s"></span><img class="ta-card__img" alt="" hidden></span></div>` },
    { id: 'clients', title: 'Client List', fmts: ['CSV'], sheet: true, dl: true, art: `<div class="ta-list" data-art="clients">${listArt()}</div>` },
    { id: 'invoice', title: 'Quotes & Invoices', fmts: ['PDF'], href: '#invoice', dl: sample,
      art: `<div class="ta-paper"><span class="ta-paper__band"${sample ? '' : ` style="background:${esc(brand)}"`}></span><span class="ta-paper__head"><span></span><span></span></span>
        <span class="ta-paper__row"><span></span><span></span></span><span class="ta-paper__row"><span></span><span></span></span><span class="ta-paper__row ta-paper__row--s"><span></span><span></span></span>
        <span class="ta-paper__total tnum">${sample ? jmd(invoiceTotal(DEMO.invoices[0])) : `<span class="ta-paper__new">${esc(t('New'))}</span>`}</span></div>` },
    { id: 'ledger', title: 'Expense & Sales Log', fmts: ['CSV'], sheet: true, dl: true, art: `<div class="ta-bars" data-art="ledger">${bars()}</div>` },
    { id: 'target', title: 'Daily Target', fmts: ['PDF'], sheet: true, dl: sample || T.goal > 0,
      art: `<div class="ta-ring" data-art="target" style="--pct:${pctOf().toFixed(3)}">${ring({ value: 0, size: 112, stroke: 9, label: `<span class="ta-ring__n tnum">${T.goal ? `${Math.round(pctOf() * 100)}%` : esc(t('Set it'))}</span>` })}</div>` },
    { id: 'qr', title: 'QR Codes', fmts: ['PNG', 'SVG'], href: '#qr', dl: true,
      art: `<div class="ta-qr"><span class="ta-qr__c ta-qr__c--tl"></span><span class="ta-qr__c ta-qr__c--tr"></span><span class="ta-qr__c ta-qr__c--bl"></span><span class="ta-qr__c ta-qr__c--br"></span><span class="ta-qr__plate"><span class="ta-qr__code"></span></span><span class="ta-qr__beam"></span></div>` },
  ];
  const dlHTML = tl => (tl.dl ? dlButton({ variant: 'icon', name: tl.title, format: tl.fmts.join(' or ') }) : '');
  // the seventh tool: Money (payments by Whop), one wide tile under the six → #money (CHANGES-2026-12-16 D6.4)
  const moneyTile = () => `<a class="card card--raised card--interactive circuit tl-money" href="#money">
    <span class="tl-money__ic" aria-hidden="true">${icon('money', { size: 28 })}</span>
    <span class="tl-money__text"><span class="tl-money__eyes"><span class="eyebrow eyebrow--gold">Payments by Whop</span>${sample ? '<span class="pill pill--caps">Sample</span>' : ''}</span>
      <span class="tl-money__t">Money</span>
      <span class="tl-money__d">Payment links, receipts, balance and card. By Whop.</span></span>
    <span class="tl-money__go" aria-hidden="true">${icon('arrow-right')}</span>
  </a>`;
  // round 3: CRM & Accounting, one wide tile (the team, customers, deals, tasks and the books) → #crm
  function crmTile() {
    let org = null; try { org = biz.blank ? null : crm.get(id); } catch (e) {}
    const n = org ? crm.peopleCount(org) : 0;
    const sub = org ? `<span translate="no"><bdi>${esc(org.company || bizName)}</bdi></span> · <span>${esc(n === 1 ? t('1 person') : t('{n} people', { n }))}</span>`
      : 'Run your team, customers and accounts in one place.';
    return `<a class="card card--gold card--interactive circuit tl-crm" href="#crm">
    <span class="tl-crm__ic" aria-hidden="true">${icon('org', { size: 28 })}</span>
    <span class="tl-crm__text"><span class="tl-crm__eyes"><span class="eyebrow eyebrow--gold">Your team</span>${org?.sample ? '<span class="pill pill--caps">Sample</span>' : ''}</span>
      <span class="tl-crm__t">CRM &amp; Accounting</span>
      <span class="tl-crm__d">${sub}</span>
      <span class="tl-crm__p">${esc(t('{business} a month for your business · {extra} for each extra person', { business: usdFmt(crm.businessUSD()), extra: usdFmt(crm.EXTRA_PERSON_USD) }))}</span></span>
    <span class="tl-crm__go" aria-hidden="true">${icon('arrow-right')}</span>
  </a>`;
  }

  root.innerHTML = `
  <header class="tl-hero">
    <div class="tl-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="tl-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Business tools</p>${sample ? '<span class="pill pill--caps">Sample</span>' : `<span class="pill pill--gold tl-for" translate="no">${esc(bizName)}</span>`}</div>
    <h1 class="display tl-title"><span class="mask"><span>SEVEN TOOLS.</span></span><span class="mask"><span class="gold">ALL YOURS.</span></span></h1>
    <p class="tl-lede">${sample ? 'Cards, invoices, lists and codes. Make them on your phone, download them and send them anywhere.'
      : 'Cards, invoices, lists and codes, already set up with your business. Make them on your phone and send them anywhere.'}</p>
    <ul class="tl-promises" role="list">
      <li>${icon('shield')}<span>Yours to keep</span></li>
      <li>${icon('cloud')}<span>Works offline</span></li>
      <li>${icon('download')}<span>Everything downloads</span></li>
    </ul>
    <div class="tl-orbit" aria-hidden="true">
      <span class="tl-orbit__ring"></span><span class="tl-orbit__ring tl-orbit__ring--in"></span><span class="tl-orbit__trail"></span>
      <span class="tl-orbit__core">${icon('download')}</span>
      <span class="tl-orbit__spin">${['PDF', 'CSV', 'PNG', 'vCard', 'SVG'].map((f, i) => `<span class="tl-orbit__arm" style="--a:${i * 72 - 90}deg"><span class="tl-orbit__f">${f}</span></span>`).join('')}</span>
    </div>
  </header>

  <ul class="tl-grid" role="list">
    ${TILES.map((tl, i) => `
    <li class="tl tl--${tl.id}" style="--i:${Math.min(i, 5)}" data-tile="${tl.id}">
      <div class="tl__art circuit" aria-hidden="true"><span class="tl__glow"></span>${tl.art}</div>
      <div class="tl__badge" data-badge="${tl.id}">${badge[tl.id]?.() || ''}</div>
      <div class="tl__body">
        <h2 class="tl__title">${tl.href ? `<a class="tl__link" href="${tl.href}">${tl.title}</a>` : `<button class="tl__link" type="button" data-open="${tl.id}">${tl.title}</button>`}</h2>
        <p class="tl__desc" data-desc="${tl.id}">${esc(desc[tl.id]())}</p>
        <div class="tl__foot">
          <span class="tl__fmts"><span class="sr-only">Downloads as </span>${tl.fmts.join(' · ')}</span>
          <span class="tl__dl" data-dl="${tl.id}">${dlHTML(tl)}</span>
        </div>
      </div>
      <span class="tl__go" aria-hidden="true">${icon('arrow-up-right')}</span>
    </li>`).join('')}
  </ul>

  ${moneyTile()}

  ${crmTile()}

  <a class="card card--neural card--interactive tl-ask" href="#conroy">
    <conroy-mark size="54" static></conroy-mark>
    <span class="tl-ask__text"><span class="eyebrow eyebrow--neural">Not sure which one?</span>
      <span class="tl-ask__q">${sample ? `Just tell me. ${'“'}Make an invoice for Kerry-Ann${'”'} works fine.` : keepAsWritten(t('Just tell me. “Make a business card for {name}” works fine.', { name: bizName }), [bizName])}</span></span>
    <span class="tl-ask__go" aria-hidden="true">${icon('arrow-right')}</span>
  </a>`;

  const $ = s => root.querySelector(s);
  const grid = $('.tl-grid');
  fitDisplay($('.tl-title'));
  const tile = idd => TILES.find(x => x.id === idd);

  /* ---------------------------------------------------------------- refresh a tile after its sheet changes things */
  function refresh(which) {
    const d = $(`[data-desc="${which}"]`); if (d) d.textContent = desc[which]();
    const b = $(`[data-badge="${which}"]`); if (b && badge[which]) b.innerHTML = badge[which]();
    if (which === 'clients') $('[data-art="clients"]').innerHTML = listArt();
    if (which === 'ledger') $('[data-art="ledger"]').innerHTML = bars();
    if (which === 'target') {
      const a = $('[data-art="target"]'); a.style.setProperty('--pct', pctOf().toFixed(3));
      const n = a.querySelector('.ta-ring__n'); if (n) n.textContent = T.goal ? `${Math.round(pctOf() * 100)}%` : t('Set it');
      const dl = $('[data-dl="target"]'); const want = sample || T.goal > 0;
      if (want && !dl.querySelector('.dl')) dl.innerHTML = dlHTML({ ...tile('target'), dl: true });
      if (!want) dl.innerHTML = '';
    }
  }

  /* ---------------------------------------------------------------- the real card + the real QR in the tiles (lazy) */
  const cardMod = import('./card.js').catch(() => null);
  const qrMod = import('./qr.js').catch(() => null);
  const artMod = import('../qr-art.js').catch(() => null);
  (async () => {
    const m = await cardMod; if (!m || !root.isConnected) return;
    try {
      const c = await m.renderCard({ biz, width: 640 });
      const img = $('.ta-card__img'); if (!img || !root.isConnected) return;
      img.src = c.toDataURL('image/png'); img.hidden = false; img.closest('.ta-card').classList.add('has-img');
      const ds = m.cardDesign(biz); const box = $('.ta-card'); box.style.setProperty('--c1', ds.color); box.style.setProperty('--c2', mix(ds.color, '#000000', 0.25));
    } catch (e) {}
  })();
  async function qrInfo() {
    const q = await qrMod, st = q ? q.loadState(biz) : null;
    let o = q && st ? q.qrValue(st) : { error: true };
    if (o.error) o = { value: sample ? `https://wa.me/${B.whatsapp}` : [bizName, biz.does, biz.area].filter(Boolean).join(' · ') || bizName, opens: '' };
    return { ...o, kind: st?.kind || 'text' };
  }
  (async () => {
    const [art, o] = await Promise.all([artMod, qrInfo()]);
    const box = $('.ta-qr__code'); if (!box || !root.isConnected) return;
    try {
      if (art) {
        const svg = await art.renderQR({ text: o.value, style: { ...art.loadSavedStyle(id), frame: { kind: 'none' }, transparent: false }, size: 240, format: 'svg' });
        box.innerHTML = `<img alt="" src="${'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}">`; box.closest('.ta-qr').classList.add('is-art');
      } else box.innerHTML = await qrSVG(o.value, { margin: 0, dark: '#0C0D13', light: '#FFFFFF', size: 200 });
    } catch (e) { try { box.innerHTML = await qrSVG(o.value, { margin: 0, dark: '#0C0D13', light: '#FFFFFF', size: 200 }); } catch (_) {} }
  })();

  /* ---------------------------------------------------------------- open: the quick tools' sheets */
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-open]'); if (b) { openTool(b.dataset.open); return; }
    const dl = e.target.closest('[data-dl] .dl'); if (dl) downloadTool(dl.closest('[data-dl]').dataset.dl);
  }, { signal: ctx.signal });

  const csvFoot = () => `${dlButton({ label: 'Download CSV', variant: 'gold', size: 'lg', block: true })}<p class="trust">${icon('shield')}<span>Opens in Excel or Google Sheets · Made on this device</span></p>`;
  const clientsCSV = () => (sample
    ? csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, Service: c.service, Visits: c.visits, Notes: c.note || '' })), ['Name', 'Phone', 'Last visit', 'Service', 'Visits', 'Notes'])
    : csv(clients.map(c => ({ Name: c.name, Phone: c.phone, Notes: c.note, Added: c.added })), ['Name', 'Phone', 'Notes', 'Added']));
  const ledgerCSV = () => csv(L.rows.map(r => ({ Date: r.date, Type: r.type, Description: r.what, Who: r.who, Category: r.cat, [`Amount (${cur})`]: r.type === 'Expense' ? -r.amount : r.amount, Payment: r.pay })),
    ['Date', 'Type', 'Description', 'Who', 'Category', `Amount (${cur})`, 'Payment']);
  // the Daily Target PDF is Home's builder (js/views/home.js), so the same target makes the same document in both places
  const homeMod = () => import('./home.js');
  const targetPDF = async () => (await homeMod()).dailyTargetPDF(biz, sample ? {} : { goal: T.goal, sofar: T.sofar });
  const targetFile = async () => (await homeMod()).dailyTargetFilename(biz);

  function openTool(which) {
    if (which === 'clients') return sample ? sampleClientsSheet() : clientsSheet();
    if (which === 'ledger') return sample ? sampleLedgerSheet() : ledgerSheet();
    if (which === 'target') return targetSheet();
  }
  function sampleClientsSheet() {
    const body = `
      <p class="tls__lede">Your ${DEMO.clients.length} clients, newest visit first. <span class="pill pill--caps">Sample</span></p>
      <ul class="list tls__list" role="list">
        ${[...DEMO.clients].sort((a, b) => (a.last < b.last ? 1 : -1)).map(c => `<li class="list-row tls__row">
          <span class="tls__av" aria-hidden="true">${esc(initials(c.name))}</span>
          <span class="list-row__body"><span class="list-row__title">${esc(c.name)}</span><span class="list-row__sub">${esc(c.service)} · <span class="tnum">${c.visits}</span> visit${c.visits === 1 ? '' : 's'}${c.note ? ` · ${esc(c.note)}` : ''}</span></span>
          <span class="list-row__trail tls__when">${esc(relDay(c.last))}</span></li>`).join('')}
      </ul>`;
    const s = openSheet({ title: 'Client List', eyebrow: 'Business tool', body, size: 'lg', className: 'tls', foot: csvFoot() });
    s.closed.then(bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: `${base}-clients.csv`, mime: 'text/csv;charset=utf-8', data: clientsCSV() }), { name: 'Client list' }));
  }
  function sampleLedgerSheet() {
    const body = `
      <div class="tls__sum">
        <div><span class="tls__k">Came in</span><span class="tls__v tls__v--in tnum">${jmd(L.into)}</span></div>
        <div><span class="tls__k">Went out</span><span class="tls__v tnum">${jmd(L.out)}</span></div>
        <div><span class="tls__k">Kept</span><span class="tls__v tls__v--net tnum">${jmd(L.net)}</span></div>
      </div>
      <p class="tls__lede">Last 7 days. <span class="pill pill--caps">Sample</span></p>
      <ul class="list tls__list" role="list">
        ${L.rows.map(r => `<li class="list-row tls__row">
          <span class="icon-tile tls__ic${r.type === 'Expense' ? ' is-out' : ''}">${icon(r.type === 'Expense' ? 'bag' : 'money')}</span>
          <span class="list-row__body"><span class="list-row__title">${esc(r.what)}</span><span class="list-row__sub"><span>${esc(relDay(r.date))}</span>${r.who ? ` · <span>${esc(r.who)}</span>` : ''} · <span>${esc(r.pay)}</span></span></span>
          <span class="list-row__trail tls__amt tnum${r.type === 'Expense' ? ' is-out' : ''}">${r.type === 'Expense' ? '−' : '+'}${jmd(r.amount)}</span></li>`).join('')}
      </ul>
      <p class="small muted">Receipt photos download with the log once you add them. There are none in this demo.</p>`;
    const s = openSheet({ title: 'Expense & Sales Log', eyebrow: 'Business tool', body, size: 'lg', className: 'tls', foot: csvFoot() });
    s.closed.then(bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: `${base}-expense-and-sales-log.csv`, mime: 'text/csv;charset=utf-8', data: ledgerCSV() }), { name: 'Expense and sales log' }));
  }

  /* a non-sample business: its own client list */
  function clientsSheet() {
    const body = document.createElement('div');
    body.className = 'tls__stack';
    body.innerHTML = `
      <p class="tls__lede tls__lede--text">${keepAsWritten(t('For {name}. Saved on this phone.', { name: bizName }), [bizName])}</p>
      <form class="tls__add" data-form novalidate>
        <div class="tls__addgrid">
          <div class="field"><label class="label" for="tls-c-name">Name</label><input class="input" id="tls-c-name" name="name" autocomplete="off" maxlength="60" required></div>
          <div class="field"><label class="label" for="tls-c-phone">Phone <span class="muted">(optional)</span></label><input class="input" id="tls-c-phone" name="phone" type="tel" inputmode="tel" autocomplete="off" maxlength="24"></div>
          <div class="field tls__wide"><label class="label" for="tls-c-note">Note <span class="muted">(optional)</span></label><input class="input" id="tls-c-note" name="note" autocomplete="off" maxlength="120" placeholder="Pays on Fridays"></div>
        </div>
        <p class="tls__err" role="alert" hidden></p>
        <button class="btn btn--solid tls__addbtn" type="submit">${icon('plus')}<span>Add client</span></button>
      </form>
      <div data-list></div>`;
    const s = openSheet({ title: 'Client List', eyebrow: 'Business tool', body, size: 'lg', className: 'tls', foot: csvFoot() });
    const list = body.querySelector('[data-list]'), form = body.querySelector('[data-form]'), err = body.querySelector('.tls__err');
    const draw = (fresh = '') => {
      list.innerHTML = clients.length ? `<ul class="list tls__list" role="list">${clients.map(c => `<li class="list-row tls__row${c.id === fresh ? ' is-new' : ''}">
          <span class="tls__av" aria-hidden="true" translate="no">${esc(initials(c.name))}</span>
          <span class="list-row__body"><span class="list-row__title" translate="no">${esc(c.name)}</span><span class="list-row__sub"><span translate="no">${esc([c.phone, c.note].filter(Boolean).join(' · '))}</span>${c.phone || c.note ? ' · ' : ''}${esc(relDay(c.added))}</span></span>
          <button class="btn btn--icon btn--quiet tls__rm" type="button" data-rm="${esc(c.id)}" aria-label="${esc(t('Remove {name}', { name: c.name }))}">${icon('trash')}</button></li>`).join('')}</ul>`
        : `<div class="tls__empty">${icon('users')}<p><strong>No clients yet.</strong> Add the first one above. Everyone you add stays on this phone and downloads as a CSV.</p></div>`;
    };
    draw();
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(form), name = String(f.get('name') || '').trim();
      if (!name) { err.hidden = false; err.textContent = t('Type a name first.'); form.name.focus(); return; }
      err.hidden = true;
      const row = { id: uid(), name, phone: String(f.get('phone') || '').trim(), note: String(f.get('note') || '').trim(), added: jaToday() };
      clients = [row, ...clients];
      store.set(KEYS.clients(id), clients); haptic(8); draw(row.id); refresh('clients'); form.reset(); form.name.focus();
      announce(t('{name} added', { name }));
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-rm]'); if (!b) return;
      const at = clients.findIndex(c => c.id === b.dataset.rm); if (at < 0) return;
      const gone = clients[at];
      clients = clients.filter(c => c.id !== gone.id); store.set(KEYS.clients(id), clients); draw(); refresh('clients');
      toast(t('{name} removed', { name: gone.name }), { duration: 6000, action: { label: t('Undo'), onClick: () => {
        if (clients.some(c => c.id === gone.id)) return;
        clients = [...clients.slice(0, at), gone, ...clients.slice(at)]; store.set(KEYS.clients(id), clients); if (list.isConnected) draw(); refresh('clients');
      } } });
    });
    s.closed.then(bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: `${base}-clients.csv`, mime: 'text/csv;charset=utf-8', data: clientsCSV() }), { name: 'Client list' }));
  }

  /* a non-sample business: its own expense & sales log */
  function ledgerSheet() {
    const body = document.createElement('div');
    body.className = 'tls__stack';
    let type = 'Sale';
    body.innerHTML = `
      <div class="tls__sum" data-sum></div>
      <form class="tls__add" data-form novalidate>
        <div class="seg tls__type" role="radiogroup" aria-label="Type">
          <button type="button" role="radio" data-type="Sale" aria-checked="true" tabindex="0">Money in</button>
          <button type="button" role="radio" data-type="Expense" aria-checked="false" tabindex="-1">Money out</button>
        </div>
        <div class="tls__addgrid">
          <div class="field"><label class="label" for="tls-l-what">What</label><input class="input" id="tls-l-what" name="what" autocomplete="off" maxlength="80" placeholder="Today’s sales"></div>
          <div class="field"><label class="label" for="tls-l-amt">Amount <span class="muted">(${esc(cur)})</span></label><input class="input tnum" id="tls-l-amt" name="amount" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="0"></div>
        </div>
        <p class="tls__err" role="alert" hidden></p>
        <button class="btn btn--solid tls__addbtn" type="submit">${icon('plus')}<span>Add to the log</span></button>
      </form>
      <div data-list></div>`;
    const s = openSheet({ title: 'Expense & Sales Log', eyebrow: 'Business tool', body, size: 'lg', className: 'tls', foot: csvFoot() });
    const list = body.querySelector('[data-list]'), form = body.querySelector('[data-form]'), err = body.querySelector('.tls__err'), sum = body.querySelector('[data-sum]');
    const segBtns = [...body.querySelectorAll('[data-type]')];
    const pick = b => {
      type = b.dataset.type; segBtns.forEach(x => { const y = x === b; x.setAttribute('aria-checked', y); x.tabIndex = y ? 0 : -1; });
      form.what.placeholder = type === 'Expense' ? t('Supplies') : t('Today’s sales');
    };
    segBtns.forEach((b, i) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const n = segBtns[(i + k + 2) % 2]; n.focus(); pick(n); });
    });
    const draw = (fresh = '') => {
      sum.innerHTML = `<div><span class="tls__k">Came in</span><span class="tls__v tls__v--in tnum">${fmt(L.into)}</span></div>
        <div><span class="tls__k">Went out</span><span class="tls__v tnum">${fmt(L.out)}</span></div>
        <div><span class="tls__k">Kept</span><span class="tls__v tls__v--net tnum">${L.net < 0 ? '−' : ''}${fmt(Math.abs(L.net))}</span></div>`;
      list.innerHTML = L.rows.length ? `<p class="tls__lede tls__lede--text">Totals are for the last 7 days. Newest first, kept on this phone.</p><ul class="list tls__list" role="list">${L.rows.map(r => `<li class="list-row tls__row${r.id === fresh ? ' is-new' : ''}">
          <span class="icon-tile tls__ic${r.type === 'Expense' ? ' is-out' : ''}">${icon(r.type === 'Expense' ? 'bag' : 'money')}</span>
          <span class="list-row__body"><span class="list-row__title" translate="no">${esc(r.what || (r.type === 'Expense' ? t('Money out') : t('Money in')))}</span><span class="list-row__sub">${esc(relDay(r.date))}</span></span>
          <span class="list-row__trail tls__amt tnum${r.type === 'Expense' ? ' is-out' : ''}">${r.type === 'Expense' ? '−' : '+'}${fmt(r.amount)}</span>
          <button class="btn btn--icon btn--quiet tls__rm" type="button" data-rm="${esc(r.id)}" aria-label="${esc(t('Remove {name}', { name: r.what || fmt(r.amount) }))}">${icon('trash')}</button></li>`).join('')}</ul>`
        : `<div class="tls__empty">${icon('chart')}<p><strong>Nothing logged yet.</strong> Add today’s first sale or expense. In a week you will see what you kept.</p></div>`;
    };
    draw();
    const save = rows => { store.set(KEYS.ledger(id), rows.map(({ id: i, date, type: ty, what, amount }) => ({ id: i, date, type: ty, what, amount }))); L = ownLedger(id); };
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(form), amount = num(f.get('amount'));
      if (!(amount > 0)) { err.hidden = false; err.textContent = t('Type an amount, like 1500.'); form.amount.focus(); return; }
      err.hidden = true;
      const row = { id: uid(), date: jaToday(), type, what: String(f.get('what') || '').trim(), amount };
      save([row, ...L.rows]);
      haptic(8); draw(row.id); refresh('ledger'); form.reset(); form.what.focus();
      announce(t('Added to the log'));
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-rm]'); if (!b) return;
      const gone = L.rows.find(r => r.id === b.dataset.rm); if (!gone) return;
      save(L.rows.filter(r => r.id !== gone.id)); draw(); refresh('ledger');
      toast(t('Removed from the log'), { duration: 6000, action: { label: t('Undo'), onClick: () => {
        if (L.rows.some(r => r.id === gone.id)) return;
        save([gone, ...L.rows]); if (list.isConnected) draw(); refresh('ledger');
      } } });
    });
    s.closed.then(bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: `${base}-expense-and-sales-log.csv`, mime: 'text/csv;charset=utf-8', data: ledgerCSV() }), { name: 'Expense and sales log' }));
  }

  /* the daily target (the sample salon's, or the person's own) */
  function targetSheet() {
    const body = document.createElement('div');
    body.className = 'tls__stack';
    const ringHTML = () => ring({ value: pctOf(), size: 168, stroke: 10, label: `<span class="num num--sm tnum" data-pct>${Math.round(pctOf() * 100)}%</span><span class="small muted">of target</span>`, title: `${Math.round(pctOf() * 100)}% of today's target` });
    body.innerHTML = `
      <div class="tls__target">
        <div data-ring>${ringHTML()}</div>
        <div class="tls__tnums">
          <p class="num tnum" data-so>${fmt(T.sofar)}</p>
          <p class="muted"><span>of <span class="tnum" data-goal>${fmt(T.goal)}</span> today</span>${sample ? '<span class="pill pill--caps">Sample</span>' : ''}</p>
          <ul class="tls__facts" role="list"><li>${icon('target', { size: 18 })}<span><strong class="tnum" data-left>${fmt(Math.max(0, T.goal - T.sofar))}</strong> to go</span></li>${T.bookings != null ? `<li>${icon('calendar', { size: 18 })}<span><strong class="tnum">${T.bookings}</strong> bookings so far</span></li>` : ''}</ul>
        </div>
      </div>
      ${sample ? '' : `<form class="tls__add" data-form novalidate>
        <div class="tls__addgrid">
          <div class="field"><label class="label" for="tls-t-goal">Today’s target <span class="muted">(${esc(cur)})</span></label><input class="input tnum" id="tls-t-goal" name="goal" inputmode="decimal" autocomplete="off" maxlength="12" value="${T.goal || ''}" placeholder="10000"></div>
          <div class="field"><label class="label" for="tls-t-add">Add a sale <span class="muted">(${esc(cur)})</span></label><input class="input tnum" id="tls-t-add" name="add" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="0"></div>
        </div>
        <p class="tls__err" role="alert" hidden></p>
        <div class="tls__row2"><button class="btn btn--solid tls__addbtn" type="submit">${icon('check')}<span>Update today</span></button>
          <button class="btn btn--quiet btn--sm" type="button" data-zero>${icon('refresh')}<span>Start today again</span></button></div>
        <p class="hint">It starts from zero every morning, Jamaica time. Your target stays.</p>
      </form>`}`;
    const s = openSheet({ title: 'Daily Target', eyebrow: 'Business tool', body, size: 'md', className: 'tls', foot: dlButton({ label: 'Download PDF', variant: 'gold', size: 'lg', block: true }) });
    const so = body.querySelector('[data-so]'), pdfBtn = s.foot.querySelector('.dl');
    const syncPdf = () => { pdfBtn.disabled = !T.goal; };
    countUp(so, T.sofar, { format: n => fmt(Math.round(n)), whenVisible: false });
    const draw = () => {
      body.querySelector('[data-ring]').innerHTML = ringHTML();
      so.textContent = fmt(T.sofar); body.querySelector('[data-goal]').textContent = fmt(T.goal);
      body.querySelector('[data-left]').textContent = fmt(Math.max(0, T.goal - T.sofar)); syncPdf();
    };
    if (!sample) {
      syncPdf();
      const form = body.querySelector('[data-form]'), err = body.querySelector('.tls__err');
      const save = () => { store.set(KEYS.target(id), { goal: T.goal, sofar: T.sofar, date: jaToday() }); refresh('target'); };
      form.addEventListener('submit', e => {
        e.preventDefault();
        const f = new FormData(form), goal = num(f.get('goal')), add = num(f.get('add'));
        if (!(goal > 0)) { err.hidden = false; err.textContent = t('Type a target for today, like 10000.'); form.goal.focus(); return; }
        err.hidden = true;
        const was = pctOf();
        T.goal = goal; T.sofar = Math.max(0, T.sofar + add); save(); draw(); form.add.value = ''; haptic(8);
        if (pctOf() >= 1 && was < 1) toast(t('Target reached. Well done.'), { tone: 'success' });
        else announce(t('Updated'));
      });
      body.querySelector('[data-zero]').addEventListener('click', () => { T.sofar = 0; save(); draw(); announce(t('Back to zero for today')); });
    }
    s.closed.then(bindDownload(pdfBtn, async () => ({ filename: await targetFile(), mime: 'application/pdf', data: await targetPDF() }), { name: 'Daily target' }));
  }

  /* ---------------------------------------------------------------- tile downloads → the shared Download sheet */
  async function downloadTool(which) {
    const note = sample ? ' · Sample' : '';
    if (which === 'clients') return openDownloadSheet({ title: 'Client list', subtitle: `${sample ? DEMO.clients.length : clients.length} clients${note}`, thumb: { icon: 'users' },
      formats: [{ id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv;charset=utf-8', filename: `${base}-clients.csv`, make: clientsCSV }] });
    if (which === 'ledger') return openDownloadSheet({ title: 'Expense & sales log', subtitle: `${L.rows.length} entries${note}`, thumb: { icon: 'chart' },
      formats: [{ id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv;charset=utf-8', filename: `${base}-expense-and-sales-log.csv`, make: ledgerCSV }] });
    if (which === 'target') return openDownloadSheet({ title: 'Daily target', subtitle: `${fmtDate(today)}${note}`, thumb: { icon: 'target' },
      formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', filename: await targetFile(), make: targetPDF }] });
    if (which === 'invoice' && sample) {
      const m = await import('./invoice.js'), inv = DEMO.invoices[0], st = m.invoiceState(inv.id);
      return openDownloadSheet({ title: `Invoice ${inv.id}`, subtitle: `${st.client} · Sample`, thumb: { icon: 'receipt' },
        formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', filename: m.invoiceFilename(st), make: () => m.invoicePDF(st) }] });
    }
    if (which === 'card') {
      const m = await cardMod; if (!m) return;
      const d = m.cardDetails(biz), ds = m.cardDesign(biz), cb = slug(d.biz || bizName);
      let thumb = { icon: 'card' };
      try { const c = await m.renderCard({ biz, details: d, design: ds, width: 480 }); thumb = { src: c.toDataURL('image/png'), alt: t('The front of the card'), fit: 'contain' }; } catch (e) {}
      return openDownloadSheet({ title: `${d.biz || bizName} · ${t('business card')}`, subtitle: sample ? 'Sample' : '2100 × 1200 px', thumb, defaultFormat: 'png',
        formats: [{ id: 'png', label: 'PNG picture', ext: 'png', mime: 'image/png', filename: `${cb}-card.png`, make: () => m.cardPNG({ biz, details: d, design: ds }) },
          { id: 'vcf', label: 'vCard', ext: 'vcf', mime: 'text/vcard;charset=utf-8', filename: `${cb}.vcf`, make: () => m.cardVCF(d, biz) }] });
    }
    if (which === 'qr') {
      const [art, o] = await Promise.all([artMod, qrInfo()]);
      const style = art ? { ...art.loadSavedStyle(id) } : null;
      const name = `${base}-qr-${o.kind}`;
      let thumb = { icon: 'qr' };
      try { if (art) thumb = { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(await art.renderQR({ text: o.value, style, size: 240, format: 'svg', label: art.cta(o.kind) })), alt: t('Your QR code'), fit: 'contain' }; } catch (e) {}
      return openDownloadSheet({ title: t('QR code'), subtitle: o.opens || (sample ? 'Sample' : ''), thumb,
        formats: [{ id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', filename: `${name}.png`, make: () => (art ? art.renderQR({ text: o.value, style, size: 1024, format: 'png', label: art.cta(o.kind) }) : qrPNG(o.value, { size: 1024, margin: 4 })) },
          { id: 'svg', label: 'SVG', ext: 'svg', mime: 'image/svg+xml', filename: `${name}.svg`, make: () => (art ? art.renderQR({ text: o.value, style, size: 1024, format: 'svg', label: art.cta(o.kind) }) : qrSVG(o.value, { margin: 4, size: 1024 })) }] });
    }
  }

  /* ---------------------------------------------------------------- the one orchestrated moment */
  if (ctx.reduceMotion) grid.classList.add('is-live', 'is-done');
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelector('.tl-hero').classList.add('is-in');
    if (ctx.reduceMotion) return;
    if (!('IntersectionObserver' in window)) { grid.classList.add('is-live'); return; }
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); grid.classList.add('is-live'); } }, { threshold: .08 });
    io.observe(grid); ctx.onCleanup(() => io.disconnect());
    const tm = setInterval(() => { if (grid.classList.contains('is-live')) { clearInterval(tm); setTimeout(() => grid.classList.add('is-done'), 1900); } }, 120);
    ctx.onCleanup(() => clearInterval(tm));
  }));
}
