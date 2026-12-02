// #tools · the free business tools. Owned by the tools builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/tools.css (.v-tools, sheets: .tls).
// Six cinematic tiles, each with a small living artwork, what it downloads as, and a Download:
//   Business Card → #card · Client List → sheet + CSV · Quotes & Invoices → #invoice · Expense & Sales Log → sheet + CSV
//   Daily Target → sheet + PDF · QR Codes → #qr
// The one orchestrated moment: the toolkit assembles (tiles rise, 40 ms apart) and every artwork plays once.
// Everything here is SAMPLE data for the demo salon. The expense rows below are sample rows for this view only.
import { DEMO, jaToday, daysAgo, daysBetween, relDay, fmtDate, jmd, openNow, invoiceTotal } from '../data.js';
import { csv, makePDF, qrSVG, qrPNG, slug } from '../downloads.js';
import { esc, icon, dlButton, bindDownload, openDownloadSheet, openSheet, ring, countUp } from '../ui.js';

export const meta = { title: 'Tools' };

/* ------------------------------------------------------------------ sample Expense & Sales Log (last 7 days)
   Sales come from the demo data (today's bookings from the Daily Target, the paid invoice, a paid visit);
   the two expenses are sample rows. Shown with a Sample label; amounts in JMD. */
function ledger() {
  const t = jaToday(), paid = DEMO.invoices.filter(i => i.status === 'paid');
  const visit = DEMO.clients.find(c => /bank transfer/i.test(c.note || ''));
  const svc = visit && DEMO.services.find(s => s.name === visit.service);
  const rows = [
    { date: t, type: 'Sale', what: `Today${'’'}s bookings (${DEMO.target.bookings})`, who: '', cat: 'Services', amount: DEMO.target.sofar, pay: 'Mixed' },
    ...paid.map(i => ({ date: i.issued, type: 'Sale', what: `Invoice ${i.id}`, who: i.client, cat: 'Services', amount: invoiceTotal(i), pay: 'Paid invoice' })),
    { date: daysAgo(3, t), type: 'Expense', what: 'Heat protectant, 4 bottles', who: 'Supplier', cat: 'Supplies', amount: 3200, pay: 'Cash' },
    ...(visit && svc ? [{ date: visit.last, type: 'Sale', what: svc.name, who: visit.name, cat: 'Services', amount: svc.price, pay: 'Bank transfer' }] : []),
    { date: daysAgo(5, t), type: 'Expense', what: 'Shampoo and conditioner restock', who: 'Supplier', cat: 'Supplies', amount: 5800, pay: 'Card' },
  ].filter(r => daysBetween(r.date, t) <= 6).sort((a, b) => (a.date < b.date ? 1 : -1));
  const into = rows.filter(r => r.type === 'Sale').reduce((s, r) => s + r.amount, 0);
  const out = rows.filter(r => r.type === 'Expense').reduce((s, r) => s + r.amount, 0);
  return { rows, into, out, net: into - out };
}
const clientsCSV = () => csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, Service: c.service, Visits: c.visits, Notes: c.note || '' })),
  ['Name', 'Phone', 'Last visit', 'Service', 'Visits', 'Notes']);
const ledgerCSV = () => csv(ledger().rows.map(r => ({ Date: r.date, Type: r.type, Description: r.what, Who: r.who, Category: r.cat, 'Amount (JMD)': r.type === 'Expense' ? -r.amount : r.amount, Payment: r.pay })),
  ['Date', 'Type', 'Description', 'Who', 'Category', 'Amount (JMD)', 'Payment']);
const targetPDF = () => {
  const T = DEMO.target, left = Math.max(0, T.goal - T.sofar);
  return makePDF({ eyebrow: 'Daily target', title: `Today${'’'}s target`, subtitle: `${DEMO.business.name} · ${fmtDate(jaToday(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`,
    meta: ['Sample data', 'America/Jamaica time'], footer: 'Made on your phone with Meet Conroy',
    blocks: [{ kv: [['Target', jmd(T.goal)], ['Made so far', jmd(T.sofar)], ['Bookings so far', String(T.bookings)], ['Still to go', jmd(left)]], strong: true },
      { note: `${Math.round(T.sofar / T.goal * 100)}% of today${'’'}s target. ${left ? `${jmd(left)} to go.` : 'Target reached.'}` }] });
};
const initials = n => n.split(/[\s-]+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const T = DEMO.target, pct = Math.min(1, T.sofar / T.goal), L = ledger(), today = jaToday();
  const waiting = DEMO.invoices.filter(i => i.status === 'sent' || i.status === 'overdue');
  const owed = waiting.reduce((s, i) => s + invoiceTotal(i), 0);
  const open = openNow(DEMO.hours);
  const card = await import('./card.js').catch(() => null);
  const cd = card ? card.cardDetails() : { biz: DEMO.business.name };
  const fin = card ? card.cardFinish() : 'midnight';
  const [b1] = String(cd.biz).split(' ');

  // seven bars: sales (gold) and expenses (quiet) per day, oldest first
  const days = Array.from({ length: 7 }, (_, i) => daysAgo(6 - i, today));
  const per = days.map(d => ({ d, inn: L.rows.filter(r => r.date === d && r.type === 'Sale').reduce((s, r) => s + r.amount, 0), out: L.rows.filter(r => r.date === d && r.type === 'Expense').reduce((s, r) => s + r.amount, 0) }));
  const peak = Math.max(1, ...per.map(p => Math.max(p.inn, p.out)));

  const TILES = [
    { id: 'card', title: 'Business Card', desc: 'Your card, with live open hours.', fmts: ['vCard', 'PNG'], href: '#card',
      badge: `<span class="pill ${open.open ? 'pill--success pill--live' : 'tl-pill--closed'}"><span class="pill__dot"></span>${open.open ? 'Open now' : 'Closed now'}</span>`,
      art: `<div class="ta-card ta-card--${esc(fin)}"><span class="ta-card__sheet ta-card__sheet--back"></span>
        <span class="ta-card__sheet ta-card__sheet--front"><span class="ta-card__mono">${esc((b1[0] || 'T').toUpperCase())}</span><span class="ta-card__name">${esc(b1.toUpperCase())}</span><span class="ta-card__line"></span><span class="ta-card__line ta-card__line--s"></span></span></div>` },
    { id: 'clients', title: 'Client List', desc: `${DEMO.clients.length} clients, with visits and notes.`, fmts: ['CSV'], sheet: true,
      art: `<div class="ta-list">${DEMO.clients.slice(0, 3).map((c, i) => `<span class="ta-list__row" style="--r:${i}"><span class="ta-list__av">${esc(initials(c.name))}</span><span class="ta-list__bars"><span></span><span></span></span><span class="ta-list__n">${c.visits}</span></span>`).join('')}</div>` },
    { id: 'invoice', title: 'Quotes & Invoices', desc: 'Live J$ totals. A PDF to send.', fmts: ['PDF'], href: '#invoice',
      badge: waiting.length ? `<span class="pill pill--warn"><span class="tnum">${waiting.length}</span>&nbsp;waiting</span>` : '',
      art: `<div class="ta-paper"><span class="ta-paper__band"></span><span class="ta-paper__head"><span></span><span></span></span>
        <span class="ta-paper__row"><span></span><span></span></span><span class="ta-paper__row"><span></span><span></span></span><span class="ta-paper__row ta-paper__row--s"><span></span><span></span></span>
        <span class="ta-paper__total tnum">${jmd(invoiceTotal(DEMO.invoices[0]))}</span></div>` },
    { id: 'ledger', title: 'Expense & Sales Log', desc: 'What came in, what went out.', fmts: ['CSV'], sheet: true,
      badge: `<span class="pill pill--quiet tl-pill--net tnum">+${jmd(L.net)}</span>`,
      art: `<div class="ta-bars">${per.map((p, i) => `<span class="ta-bars__day" style="--r:${Math.min(i, 6)}"><span class="ta-bars__in" style="--h:${(p.inn / peak).toFixed(3)}"></span><span class="ta-bars__out" style="--h:${(p.out / peak).toFixed(3)}"></span></span>`).join('')}</div>` },
    { id: 'target', title: 'Daily Target', desc: `${jmd(T.sofar)} of ${jmd(T.goal)} today.`, fmts: ['PDF'], sheet: true,
      art: `<div class="ta-ring" style="--pct:${pct.toFixed(3)}">${ring({ value: 0, size: 112, stroke: 9, label: `<span class="ta-ring__n tnum">${Math.round(pct * 100)}%</span>` })}</div>` },
    { id: 'qr', title: 'QR Codes', desc: 'WhatsApp, links or any text.', fmts: ['PNG', 'SVG', 'PDF'], href: '#qr',
      art: `<div class="ta-qr"><span class="ta-qr__c ta-qr__c--tl"></span><span class="ta-qr__c ta-qr__c--tr"></span><span class="ta-qr__c ta-qr__c--bl"></span><span class="ta-qr__c ta-qr__c--br"></span><span class="ta-qr__plate"><span class="ta-qr__code"></span></span><span class="ta-qr__beam"></span></div>` },
  ];

  root.innerHTML = `
  <header class="tl-hero">
    <div class="tl-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <p class="eyebrow eyebrow--gold eyebrow--diamond">Free business tools</p>
    <h1 class="display tl-title"><span class="mask"><span>SIX TOOLS.</span></span><span class="mask"><span class="gold">ALL FREE.</span></span></h1>
    <p class="tl-lede">Cards, invoices, lists and codes. Make them on your phone, download them and send them anywhere.</p>
    <ul class="tl-promises" role="list">
      <li>${icon('shield')}<span>Free to use</span></li>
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
    ${TILES.map((t, i) => `
    <li class="tl tl--${t.id}" style="--i:${Math.min(i, 5)}">
      <div class="tl__art circuit" aria-hidden="true"><span class="tl__glow"></span>${t.art}</div>
      ${t.badge ? `<div class="tl__badge">${t.badge}</div>` : ''}
      <div class="tl__body">
        <h2 class="tl__title">${t.href ? `<a class="tl__link" href="${t.href}">${esc(t.title)}</a>` : `<button class="tl__link" type="button" data-open="${t.id}">${esc(t.title)}</button>`}</h2>
        <p class="tl__desc">${esc(t.desc)}</p>
        <div class="tl__foot">
          <span class="tl__fmts"><span class="sr-only">Downloads as </span>${t.fmts.join(' · ')}</span>
          <span class="tl__dl" data-dl="${t.id}">${dlButton({ variant: 'icon', name: t.title, format: t.fmts.join(' or ') })}</span>
        </div>
      </div>
      <span class="tl__go" aria-hidden="true">${icon('arrow-up-right')}</span>
    </li>`).join('')}
  </ul>

  <a class="card card--neural card--interactive tl-ask" href="#conroy">
    <conroy-mark size="54" static></conroy-mark>
    <span class="tl-ask__text"><span class="eyebrow eyebrow--neural">Not sure which one?</span>
      <span class="tl-ask__q">Just tell me. ${'“'}Make an invoice for Kerry-Ann${'”'} works fine.</span></span>
    <span class="tl-ask__go" aria-hidden="true">${icon('arrow-right')}</span>
  </a>`;

  const grid = root.querySelector('.tl-grid');
  fit(root.querySelector('.tl-title'));

  // the QR artwork is the person's real code (lazy library), never a fake pattern
  const qrBox = root.querySelector('.ta-qr__code');
  const qrMod = await import('./qr.js').catch(() => null);
  const qrState = qrMod ? qrMod.loadState() : null, qrV = qrMod && qrState ? qrMod.qrValue(qrState) : { value: `https://wa.me/${DEMO.business.whatsapp}` };
  const qrVal = qrV.value || `https://wa.me/${DEMO.business.whatsapp}`;
  qrSVG(qrVal, { margin: 0, dark: '#0C0D13', light: '#FFFFFF', size: 200 }).then(svg => { if (qrBox.isConnected) qrBox.innerHTML = svg; }).catch(() => {});

  /* ---------------------------------------------------------------- open: preview sheets for the quick tools */
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-open]'); if (b) { openTool(b.dataset.open); return; }
    const dl = e.target.closest('[data-dl] .dl'); if (dl) downloadTool(dl.closest('[data-dl]').dataset.dl);
  }, { signal: ctx.signal });

  function openTool(id) {
    if (id === 'clients') {
      const body = `
        <p class="tls__lede">Your ${DEMO.clients.length} clients, newest visit first. <span class="pill pill--caps">Sample</span></p>
        <ul class="list tls__list" role="list">
          ${[...DEMO.clients].sort((a, b) => (a.last < b.last ? 1 : -1)).map(c => `<li class="list-row tls__row">
            <span class="tls__av" aria-hidden="true">${esc(initials(c.name))}</span>
            <span class="list-row__body"><span class="list-row__title">${esc(c.name)}</span><span class="list-row__sub">${esc(c.service)} · <span class="tnum">${c.visits}</span> visit${c.visits === 1 ? '' : 's'}${c.note ? ` · ${esc(c.note)}` : ''}</span></span>
            <span class="list-row__trail tls__when">${esc(relDay(c.last))}</span></li>`).join('')}
        </ul>`;
      const s = openSheet({ title: 'Client List', eyebrow: 'Free tool', body, size: 'lg', className: 'tls',
        foot: `${dlButton({ label: 'Download CSV', variant: 'gold', size: 'lg', block: true })}<p class="trust">${icon('shield')}<span>Opens in Excel or Google Sheets · Made on your phone</span></p>` });
      s.closed.then(bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: `${slug(DEMO.business.name)}-clients.csv`, mime: 'text/csv;charset=utf-8', data: clientsCSV() }), { name: 'Client list' }));
    }
    if (id === 'ledger') {
      const body = `
        <div class="tls__sum">
          <div><span class="tls__k">Came in</span><span class="tls__v tls__v--in tnum" data-n="in">${jmd(L.into)}</span></div>
          <div><span class="tls__k">Went out</span><span class="tls__v tnum">${jmd(L.out)}</span></div>
          <div><span class="tls__k">Kept</span><span class="tls__v tls__v--net tnum">${jmd(L.net)}</span></div>
        </div>
        <p class="tls__lede">Last 7 days. <span class="pill pill--caps">Sample</span></p>
        <ul class="list tls__list" role="list">
          ${L.rows.map(r => `<li class="list-row tls__row">
            <span class="icon-tile tls__ic${r.type === 'Expense' ? ' is-out' : ''}">${icon(r.type === 'Expense' ? 'bag' : 'money')}</span>
            <span class="list-row__body"><span class="list-row__title">${esc(r.what)}</span><span class="list-row__sub">${esc(relDay(r.date))}${r.who ? ` · ${esc(r.who)}` : ''} · ${esc(r.pay)}</span></span>
            <span class="list-row__trail tls__amt tnum${r.type === 'Expense' ? ' is-out' : ''}">${r.type === 'Expense' ? '−' : '+'}${jmd(r.amount)}</span></li>`).join('')}
        </ul>
        <p class="small muted">Receipt photos download with the log once you add them. There are none in this demo.</p>`;
      const s = openSheet({ title: 'Expense & Sales Log', eyebrow: 'Free tool', body, size: 'lg', className: 'tls',
        foot: `${dlButton({ label: 'Download CSV', variant: 'gold', size: 'lg', block: true })}<p class="trust">${icon('shield')}<span>Opens in Excel or Google Sheets · Made on your phone</span></p>` });
      s.closed.then(bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: `${slug(DEMO.business.name)}-expense-and-sales-log.csv`, mime: 'text/csv;charset=utf-8', data: ledgerCSV() }), { name: 'Expense and sales log' }));
    }
    if (id === 'target') {
      const left = Math.max(0, T.goal - T.sofar);
      const body = `
        <div class="tls__target">
          ${ring({ value: pct, size: 168, stroke: 10, label: `<span class="num num--sm tnum" data-pct>${Math.round(pct * 100)}%</span><span class="small muted">of target</span>`, title: `${Math.round(pct * 100)}% of today's target` })}
          <div class="tls__tnums">
            <p class="num tnum" data-so>${jmd(T.sofar)}</p>
            <p class="muted">of <span class="tnum">${jmd(T.goal)}</span> today <span class="pill pill--caps">Sample</span></p>
            <ul class="tls__facts" role="list"><li>${icon('target', { size: 18 })}<span><strong class="tnum">${jmd(left)}</strong> to go</span></li><li>${icon('calendar', { size: 18 })}<span><strong class="tnum">${T.bookings}</strong> bookings so far</span></li></ul>
          </div>
        </div>`;
      const s = openSheet({ title: 'Daily Target', eyebrow: 'Free tool', body, size: 'md', className: 'tls',
        foot: `${dlButton({ label: 'Download PDF', variant: 'gold', size: 'lg', block: true })}` });
      countUp(s.body.querySelector('[data-so]'), T.sofar, { format: n => jmd(Math.round(n)), whenVisible: false });
      s.closed.then(bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: `${slug(DEMO.business.name)}-daily-target-${jaToday()}.pdf`, mime: 'application/pdf', data: await targetPDF() }), { name: 'Daily target' }));
    }
  }

  /* ---------------------------------------------------------------- tile downloads → the shared Download sheet */
  async function downloadTool(id) {
    const B = DEMO.business, base = slug(B.name);
    if (id === 'clients') return openDownloadSheet({ title: 'Client list', subtitle: `${DEMO.clients.length} clients · Sample`, thumb: { icon: 'users' },
      formats: [{ id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv;charset=utf-8', filename: `${base}-clients.csv`, make: clientsCSV }] });
    if (id === 'ledger') return openDownloadSheet({ title: 'Expense & sales log', subtitle: `Last 7 days · ${L.rows.length} entries · Sample`, thumb: { icon: 'chart' },
      formats: [{ id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv;charset=utf-8', filename: `${base}-expense-and-sales-log.csv`, make: ledgerCSV }] });
    if (id === 'target') return openDownloadSheet({ title: 'Daily target', subtitle: `${fmtDate(today)} · Sample`, thumb: { icon: 'target' },
      formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', filename: `${base}-daily-target-${today}.pdf`, make: targetPDF }] });
    if (id === 'invoice') {
      const m = await import('./invoice.js'), inv = DEMO.invoices[0], st = m.invoiceState(inv.id);
      return openDownloadSheet({ title: `Invoice ${inv.id}`, subtitle: `${st.client} · Sample`, thumb: { icon: 'receipt' },
        formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', filename: m.invoiceFilename(st), make: () => m.invoicePDF(st) }] });
    }
    if (id === 'card' && card) {
      const d = card.cardDetails(), f = card.cardFinish();
      return openDownloadSheet({ title: `${d.biz} business card`, subtitle: 'Sample', thumb: { icon: 'card' }, defaultFormat: 'png',
        formats: [{ id: 'png', label: 'PNG · front', ext: 'png', mime: 'image/png', filename: `${slug(d.biz)}-card-front.png`, make: () => card.cardPNG({ side: 'front', finish: f, details: d }) },
          { id: 'both', label: 'PNG · both sides', ext: 'png', mime: 'image/png', filename: `${slug(d.biz)}-card.png`, make: () => card.cardPNG({ side: 'both', finish: f, details: d }) },
          { id: 'vcf', label: 'vCard', ext: 'vcf', mime: 'text/vcard;charset=utf-8', filename: `${slug(d.biz)}.vcf`, make: () => card.cardVCF(d) }] });
    }
    if (id === 'qr') {
      const ink = qrMod && qrState ? qrMod.INKS[qrState.ink] : { dark: '#0C0D13', light: '#FFFFFF' };
      return openDownloadSheet({ title: 'QR code', subtitle: qrV.opens || 'Sample', thumb: { icon: 'qr' },
        formats: [{ id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', filename: `${base}-qr.png`, make: () => qrPNG(qrVal, { size: 1024, margin: 4, dark: ink.dark, light: ink.light }) },
          { id: 'svg', label: 'SVG', ext: 'svg', mime: 'image/svg+xml', filename: `${base}-qr.svg`, make: () => qrSVG(qrVal, { margin: 4, dark: ink.dark, light: ink.light, size: 1024 }) }] });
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
    const t = setInterval(() => { if (grid.classList.contains('is-live')) { clearInterval(t); setTimeout(() => grid.classList.add('is-done'), 1900); } }, 120);
    ctx.onCleanup(() => clearInterval(t));
  }));
}

/** Fit a one-line-per-mask Cinzel headline to its container (sets --em). */
function fit(h) {
  if (!h) return;
  const lines = [...h.querySelectorAll('.mask > span')].map(s => s.textContent.trim());
  const run = () => {
    const cv = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(h);
    cv.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const track = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) || 0;
    const em = Math.max(...lines.map(t => cv.measureText(t).width / 100 + track * t.length));
    if (em > 1) h.style.setProperty('--em', (em * 1.04).toFixed(3));
  };
  run(); document.fonts?.load('800 40px Cinzel').then(run).catch(() => {});
}
