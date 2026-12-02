// #invoice · Quotes & Invoices (a Tools screen). Owned by the tools builder. Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/invoice.css (.v-invoice, and .ivs for its sheet).
//   #invoice              a new draft that Conroy started from the most recent client visit (sample)
//   #invoice?id=INV-0042  one of the sample invoices or quotes; edits save on this phone
// Editable line items with live J$ totals, a paper preview that "prints" in (the one orchestrated moment), a real
// Download PDF (jsPDF, made on the phone) and "Send on WhatsApp", which explains the phone's share sheet.
// Everything here is SAMPLE data for the demo salon. Exports invoiceState() + invoicePDF() for the Tools grid.
import { DEMO, jaToday, addDays, daysBetween, fmtDate, jmd, lineTotal } from '../data.js';
import { loadJsPDF, slug } from '../downloads.js';
import { store, esc, icon, dlButton, bindDownload, openSheet, toast, announce, reduceMotion } from '../ui.js';

export const meta = { title: 'Quotes & Invoices' };

const NOTE = 'Thank you for choosing us! Pay by cash or bank transfer.';
const DUE_DAYS = [0, 7, 14, 30];
const STATUS = { draft: ['Draft', ''], sent: ['Sent', 'pill--warn'], paid: ['Paid', 'pill--success'], overdue: ['Overdue', 'pill--danger'], quote: ['Quote', 'pill--gold'] };
const curly = s => String(s).replace(/'/g, '’');
const total = items => items.reduce((s, it) => s + lineTotal(it), 0);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? Math.min(n, 99999999) : 0; };
const fmtN = n => new Intl.NumberFormat('en-JM', { maximumFractionDigits: 2 }).format(n || 0);
const longDate = iso => fmtDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });

/* ------------------------------------------------------------------ state (sample data + this phone's edits) */
function nextId(type) {
  const pre = type === 'quote' ? 'QUO' : 'INV';
  const max = DEMO.invoices.filter(i => i.id.startsWith(pre)).reduce((m, i) => Math.max(m, parseInt(i.id.slice(4), 10) || 0), 0);
  return `${pre}-${String(max + 1).padStart(4, '0')}`;
}
function recentClient() {
  return [...DEMO.clients].sort((a, b) => (a.last < b.last ? 1 : -1))[0];
}
function freshDraft() {
  const c = recentClient(), today = jaToday();
  const svc = DEMO.services.find(s => s.name === c.service) || DEMO.services.find(s => s.name.startsWith(c.service)) || DEMO.services[0];
  return { id: nextId('invoice'), type: 'invoice', client: c.name, issued: today, due: addDays(today, 7), status: 'draft',
    items: [{ desc: svc.name, qty: 1, price: svc.price }], note: NOTE, isNew: true };
}
const storeKey = st => (st.isNew ? 'invoice-draft' : `invoice-${st.id}`);
function restore(base) {
  const s = store.get(storeKey(base), null);
  if (!s || typeof s !== 'object' || !Array.isArray(s.items)) return base;
  const items = s.items.filter(x => x && typeof x === 'object').slice(0, 40)
    .map(x => ({ desc: String(x.desc ?? '').slice(0, 120), qty: Math.max(1, Math.min(99, parseInt(x.qty, 10) || 1)), price: num(x.price) }));
  const type = base.isNew && (s.type === 'quote' || s.type === 'invoice') ? s.type : base.type;
  const dueIn = DUE_DAYS.includes(s.dueIn) ? s.dueIn : null;
  return { ...base, type, id: base.isNew ? nextId(type) : base.id, client: String(s.client ?? base.client).slice(0, 80),
    note: String(s.note ?? base.note).slice(0, 400), items, due: dueIn == null ? base.due : addDays(base.issued, dueIn), edited: true };
}
/** The invoice/quote for an id (sample + edits saved on this phone), or a fresh draft. */
export function invoiceState(id = '') {
  const inv = DEMO.invoices.find(i => i.id === String(id).toUpperCase());
  if (!inv) return restore(freshDraft());
  return restore({ id: inv.id, type: inv.status === 'quote' ? 'quote' : 'invoice', client: inv.client, issued: inv.issued, due: inv.due,
    status: inv.status, items: inv.items.map(x => ({ desc: x.desc, qty: x.qty, price: x.price })), note: NOTE, isNew: false });
}
const dueIn = st => Math.max(0, daysBetween(st.issued, st.due));
const findClient = name => DEMO.clients.find(c => c.name.toLowerCase() === String(name).trim().toLowerCase());

/* ------------------------------------------------------------------ the PDF (stationery for the salon, made on the phone) */
/** A4 PDF Blob of an invoice or quote, styled like the paper preview. */
export async function invoicePDF(st) {
  const jsPDF = await loadJsPDF();
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const B = DEMO.business, W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 54, CW = W - M * 2;
  const INK = [22, 21, 28], MUT = [92, 88, 106], GOLD = [138, 95, 46], GOLD_HI = [226, 184, 94], LINE = [228, 222, 210], CREAM = [250, 246, 236];
  const quote = st.type === 'quote', items = st.items.filter(i => i.desc || i.price), sum = total(items);
  const client = findClient(st.client);
  doc.setProperties({ title: `${quote ? 'Quote' : 'Invoice'} ${st.id} · ${B.name}`, subject: 'Sample · demo data', creator: 'Meet Conroy (made on the phone)' });
  // jsPDF's align ignores charSpace, so letter-spaced text is placed by hand
  const spacedRight = (t, x, y, cs) => doc.text(t, x - doc.getTextWidth(t) - cs * (t.length - 1), y, { charSpace: cs });

  // gold band + header
  doc.setFillColor(...GOLD_HI); doc.rect(0, 0, W, 7, 'F');
  doc.setFillColor(...GOLD); doc.rect(0, 7, W, 1.5, 'F');
  doc.setDrawColor(...GOLD); doc.setLineWidth(1.6); doc.circle(M + 19, 78, 19, 'S');
  doc.setLineWidth(.6); doc.circle(M + 19, 78, 15.5, 'S');
  doc.setFont('times', 'bold'); doc.setFontSize(19); doc.setTextColor(...GOLD); doc.text(B.name.trim()[0].toUpperCase(), M + 19, 84.5, { align: 'center' });
  doc.setFont('times', 'bold'); doc.setFontSize(16.5); doc.setTextColor(...INK); doc.text(B.name.toUpperCase(), M + 50, 72, { charSpace: 1.1 });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUT);
  doc.text(B.address, M + 50, 88); doc.text(`${B.phone}   ·   ${B.email}`, M + 50, 101);
  doc.setFont('times', 'bold'); doc.setFontSize(27); doc.setTextColor(...INK); spacedRight(quote ? 'QUOTE' : 'INVOICE', W - M, 80, 3);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...GOLD); spacedRight(st.id, W - M, 98, 1.2);
  doc.setDrawColor(...GOLD_HI); doc.setLineWidth(1.2); doc.line(M, 128, W - M, 128);

  // meta: bill to · issued · due
  let y = 156;
  const k = (t, x) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...MUT); doc.text(t.toUpperCase(), x, y, { charSpace: 1.4 }); };
  const v = (t, x, dy = 17, size = 12, color = INK) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(size); doc.setTextColor(...color); doc.text(String(t), x, y + dy); };
  k(quote ? 'Prepared for' : 'Bill to', M); v(st.client.trim() || 'Client', M);
  if (client) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...MUT); doc.text(client.phone, M, y + 32); }
  k('Issued', M + CW * .52); v(longDate(st.issued), M + CW * .52);
  k(quote ? 'Valid until' : 'Due', M + CW * .78); v(st.due === st.issued ? 'On receipt' : longDate(st.due), M + CW * .78);
  y += 62;

  // items table
  const cols = [CW * .52, CW * .1, CW * .19, CW * .19], xs = cols.map((_, i) => M + cols.slice(0, i).reduce((a, c) => a + c, 0));
  const right = i => xs[i] + cols[i] - 10;
  doc.setFillColor(...CREAM); doc.roundedRect(M, y, CW, 26, 4, 4, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...MUT);
  doc.text('ITEM', xs[0] + 10, y + 16.5, { charSpace: 1.2 });
  ['QTY', 'PRICE', 'AMOUNT'].forEach((t, i) => spacedRight(t, right(i + 1), y + 16.5, 1.2));
  y += 26;
  doc.setFontSize(10.5);
  items.forEach(it => {
    const lines = doc.splitTextToSize(it.desc || 'Item', cols[0] - 20), h = Math.max(1, lines.length) * 14 + 16;
    if (y + h > H - 190) { doc.addPage(); y = 60; }
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...INK);
    lines.forEach((l, j) => doc.text(l, xs[0] + 10, y + 19 + j * 14));
    doc.setTextColor(...MUT); doc.text(String(it.qty), right(1), y + 19, { align: 'right' }); doc.text(jmd(it.price), right(2), y + 19, { align: 'right' });
    doc.setFont('helvetica', 'bold'); doc.setTextColor(...INK); doc.text(jmd(lineTotal(it)), right(3), y + 19, { align: 'right' });
    y += h; doc.setDrawColor(...LINE); doc.setLineWidth(.6); doc.line(M, y, W - M, y);
  });

  // totals
  y += 22;
  const tx = M + CW * .52;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...MUT); doc.text('Subtotal', tx, y);
  doc.setFont('helvetica', 'bold'); doc.setTextColor(...INK); doc.text(jmd(sum), W - M - 10, y, { align: 'right' });
  y += 14; doc.setDrawColor(...GOLD_HI); doc.setLineWidth(1.2); doc.line(tx, y, W - M, y); y += 26;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...INK); doc.text(quote ? 'Quote total' : 'Total due', tx, y);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(jmd(sum), W - M - 10, y + 2, { align: 'right' });
  y += 34;
  if (st.status === 'paid') {                  // a stamp in the empty space beside the totals
    doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: .8 }));
    doc.setTextColor(19, 122, 75); doc.setFont('helvetica', 'bold'); doc.setFontSize(38);
    doc.text('PAID', M + 30, y - 22, { angle: 12, charSpace: 4 });
    doc.restoreGraphicsState();
  }

  if (st.note && st.note.trim()) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(st.note.trim(), CW - 36), h = lines.length * 15 + 26;
    doc.setFillColor(...CREAM); doc.roundedRect(M, y, CW, h, 8, 8, 'F');
    lines.forEach((l, i) => doc.text(l, M + 18, y + 20 + i * 15));
  }
  // footer on every page
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINE); doc.setLineWidth(.6); doc.line(M, H - 46, W - M, H - 46);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT);
    doc.text(`${B.name} · ${B.website.replace(/^https?:\/\//, '')}`, M, H - 30);
    doc.text(`Sample · demo data${n > 1 ? `   ${i} / ${n}` : ''}`, W - M, H - 30, { align: 'right' });
  }
  return doc.output('blob');
}
export const invoiceFilename = st => `${slug(DEMO.business.name)}-${st.id.toLowerCase()}.pdf`;

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const B = DEMO.business, today = jaToday();
  let st = invoiceState(ctx.params.get('id') || '');
  const from = st.isNew ? recentClient() : null;
  const listed = DEMO.invoices.find(i => i.id === st.id);
  let shown = total(st.items);                  // the number the bar currently shows (tweened)

  const statusPill = () => { const [t, c] = STATUS[st.status] || STATUS.draft; return `<span class="pill ${c}" data-status>${t}</span>`; };
  const ago = iso => { const n = daysBetween(iso, today); return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
  const late = st.status === 'overdue' ? daysBetween(st.due, today) : 0;
  const nudge = st.isNew
    ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>I started this from <strong>${esc(from.name)}</strong>${curly("'s")} visit ${ago(from.last)} (sample). Change anything you like.</p></div>`
    : late > 0
      ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>This one is <strong class="tnum">${late} day${late === 1 ? '' : 's'}</strong> past due. Want me to draft a friendly reminder?</p><a class="btn btn--neural btn--sm iv-nudge__go" href="#conroy"><span class="neural-text">Ask Conroy</span></a></div>`
      : '';

  root.innerHTML = `
  <header class="iv-hero">
    <div class="iv-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="iv-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Quotes &amp; invoices</p><span class="pill pill--caps">Sample</span></div>
    <h1 class="display iv-title"><span class="mask"><span>LOOK SHARP.</span></span><span class="mask"><span class="gold">GET PAID.</span></span></h1>
    <p class="iv-lede">Add what you did and I keep the total. Then download the PDF and send it from your phone.</p>
  </header>

  <div class="iv-layout">
    <section class="card card--raised iv-ed" aria-labelledby="iv-ed-h">
      <div class="iv-ed__top">
        <h2 class="iv-ed__h" id="iv-ed-h"><span data-type-word>${st.type === 'quote' ? 'Quote' : 'Invoice'}</span> <span class="tnum" data-id>${esc(st.id)}</span></h2>
        ${statusPill()}
      </div>
      ${nudge}
      ${st.isNew ? `<div class="seg iv-type" role="group" aria-label="Make a">
        <button type="button" data-type="invoice" aria-pressed="${st.type === 'invoice'}">${icon('receipt', { size: 18 })}Invoice</button>
        <button type="button" data-type="quote" aria-pressed="${st.type === 'quote'}">${icon('file', { size: 18 })}Quote</button></div>` : ''}
      <div class="iv-ed__grid">
        <div class="field">
          <label class="label" for="iv-client">Client</label>
          <div class="input-wrap">${icon('user')}<input class="input" id="iv-client" list="iv-clients" autocomplete="off" maxlength="80" value="${esc(st.client)}" placeholder="Who is it for?"></div>
          <datalist id="iv-clients">${DEMO.clients.map(c => `<option value="${esc(c.name)}"></option>`).join('')}</datalist>
        </div>
        <div class="field">
          <span class="label" id="iv-due-l" data-due-label>${st.type === 'quote' ? 'Valid for' : 'Due'}</span>
          <div class="chips iv-due" role="radiogroup" aria-labelledby="iv-due-l">
            ${DUE_DAYS.map(d => `<button type="button" class="chip" role="radio" data-due="${d}" aria-checked="${dueIn(st) === d}" tabindex="${dueIn(st) === d ? 0 : -1}">${d === 0 ? 'On receipt' : `${d} days`}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="iv-items">
        <div class="iv-items__head"><h3 class="iv-h">What you did</h3><span class="small muted tnum" data-count></span></div>
        <ol class="iv-lines" role="list"></ol>
        <div class="iv-add">
          <p class="label" id="iv-add-l">Add a service <span class="muted">· sample prices</span></p>
          <div class="chips chips--scroll iv-add__chips" role="group" aria-labelledby="iv-add-l">
            ${DEMO.services.map((s, i) => `<button type="button" class="chip" data-add="${i}">${icon('plus')}${esc(s.name.replace(/ \(.*\)$/, ''))}<span class="count tnum">${jmd(s.price)}</span></button>`).join('')}
            <button type="button" class="chip" data-add="blank">${icon('edit')}Something else</button>
          </div>
        </div>
      </div>

      <div class="field">
        <label class="label" for="iv-note">Note to your client</label>
        <textarea class="textarea iv-note" id="iv-note" rows="2" maxlength="400">${esc(st.note)}</textarea>
      </div>
      <div class="iv-ed__foot">
        <p class="iv-saved${st.edited ? ' is-on' : ''}" role="status">${icon('check', { stroke: 2.6 })}<span>${st.edited ? 'Saved on this phone' : 'Changes save on this phone'}</span></p>
        <button class="btn btn--quiet btn--sm" type="button" data-reset ${st.edited ? '' : 'hidden'}>${icon('refresh')}${st.isNew ? 'Start over' : 'Undo my changes'}</button>
      </div>
    </section>

    <div class="iv-side">
      <section class="iv-preview" aria-labelledby="iv-pv-h">
        <div class="iv-preview__head"><h2 class="eyebrow" id="iv-pv-h">The PDF</h2><span class="small muted">What <span data-who>${esc(st.client.split(' ')[0] || 'your client')}</span> gets</span></div>
        <div class="iv-stage"><figure class="pp" role="img"></figure></div>
      </section>
      <div class="iv-actions">
        <div class="iv-actions__total"><span class="iv-actions__k" data-total-k>${st.type === 'quote' ? 'Quote total' : 'Total due'}</span><span class="iv-actions__n tnum" data-total>${jmd(shown)}</span></div>
        <span class="iv-dl">${dlButton({ label: 'Download PDF', variant: 'gold' })}</span>
      </div>
      <div class="iv-send">
        <button class="btn btn--ghost btn--block iv-wa" type="button">${icon('message-share')}<span>Send on WhatsApp</span></button>
        <p class="trust">${icon('shield')}<span>Made on your phone · We never send it from our servers</span></p>
      </div>
    </div>

    <section class="iv-recent" aria-labelledby="iv-rec-h">
      <div class="section-head">
        <div class="section-head__text"><p class="eyebrow">Recent · sample</p><h2 id="iv-rec-h">Your invoices &amp; quotes</h2></div>
        ${st.isNew ? '' : `<a class="btn btn--quiet btn--sm" href="#invoice">${icon('plus')}New invoice</a>`}
      </div>
      <ul class="list iv-rec" role="list">
        ${DEMO.invoices.map(inv => {
          const [t, c] = STATUS[inv.status] || STATUS.draft, s = invoiceState(inv.id), on = inv.id === st.id;
          return `<li class="iv-rec__item${on ? ' is-on' : ''}">
            <a class="list-row" href="#invoice?id=${esc(inv.id)}"${on ? ' aria-current="page"' : ''}>
              <span class="icon-tile">${icon(inv.status === 'quote' ? 'file' : 'receipt')}</span>
              <span class="list-row__body"><span class="list-row__title">${esc(s.client)}</span>
                <span class="list-row__sub tnum">${esc(inv.id)} · ${jmd(total(s.items))} · ${esc(ago(inv.issued))}</span></span>
              <span class="list-row__trail"><span class="pill ${c}">${t}</span></span>
            </a>
            <span class="iv-rec__dl" data-rec="${esc(inv.id)}">${dlButton({ variant: 'icon', name: `${inv.status === 'quote' ? 'Quote' : 'Invoice'} ${inv.id}`, format: 'PDF' })}</span>
          </li>`;
        }).join('')}
      </ul>
    </section>
  </div>`;

  const $ = s => root.querySelector(s);
  const lines = $('.iv-lines'), paper = $('.pp'), stage = $('.iv-stage'), totalEl = $('[data-total]');
  const dlBtn = $('.iv-dl .dl'), saved = $('.iv-saved'), resetBtn = $('[data-reset]');
  fit($('.iv-title'));

  /* ---------------------------------------------------------------- render pieces */
  function lineHTML(it, i) {
    return `<li class="iv-line" data-i="${i}">
      <div class="iv-line__top">
        <span class="iv-line__n tnum" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
        <label class="sr-only" for="iv-d${i}">Item ${i + 1}</label>
        <input class="input iv-line__desc" id="iv-d${i}" data-k="desc" value="${esc(it.desc)}" maxlength="120" placeholder="What you did" autocomplete="off">
        <button type="button" class="btn btn--icon btn--quiet iv-line__rm" data-rm aria-label="Remove item ${i + 1}${it.desc ? `, ${esc(it.desc)}` : ''}">${icon('trash')}</button>
      </div>
      <div class="iv-line__row">
        <div class="iv-qty" role="group" aria-label="How many, item ${i + 1}">
          <button type="button" class="iv-qty__b" data-q="-1" aria-label="One less" ${it.qty <= 1 ? 'disabled' : ''}>${icon('minus')}</button>
          <output class="iv-qty__n tnum">${it.qty}</output>
          <button type="button" class="iv-qty__b" data-q="1" aria-label="One more" ${it.qty >= 99 ? 'disabled' : ''}>${icon('plus')}</button>
        </div>
        <span class="iv-line__x" aria-hidden="true">${icon('close', { size: 14 })}</span>
        <div class="iv-price">
          <span class="iv-price__cur" aria-hidden="true">J$</span>
          <label class="sr-only" for="iv-p${i}">Price for item ${i + 1}, in J$</label>
          <input class="input input--num" id="iv-p${i}" data-k="price" inputmode="decimal" autocomplete="off" value="${fmtN(it.price)}">
        </div>
        <span class="iv-line__sum tnum" data-sum>${jmd(lineTotal(it))}</span>
      </div>
    </li>`;
  }
  function renderLines(flash = -1) {
    lines.innerHTML = st.items.length ? st.items.map(lineHTML).join('')
      : `<li class="iv-empty"><p class="display">Nothing yet.</p><p class="small muted">Tap a service below to add it.</p></li>`;
    if (flash >= 0) lines.querySelector(`[data-i="${flash}"]`)?.classList.add('is-new');
  }
  function paperHTML(flash = -1) {
    const quote = st.type === 'quote', c = findClient(st.client), sum = total(st.items);
    const rows = st.items.length ? st.items.map((it, i) => `<tr${i === flash ? ' class="is-new"' : ''} style="--r:${Math.min(i, 5)}">
        <td class="pp__desc">${esc(it.desc) || '<span class="pp__ph">Item</span>'}</td><td class="pp__qty tnum">${it.qty}</td>
        <td class="pp__price tnum">${jmd(it.price)}</td><td class="pp__amt tnum">${jmd(lineTotal(it))}</td></tr>`).join('')
      : `<tr><td class="pp__desc" colspan="4"><span class="pp__ph">Add what you did</span></td></tr>`;
    return `
      <div class="pp__band"></div>
      <header class="pp__head">
        <div class="pp__brand"><span class="pp__mono">${esc(B.name.trim()[0])}</span>
          <div><p class="pp__biz">${esc(B.name)}</p><p class="pp__addr">${esc(B.area)}<br>${esc(B.phone)}</p></div></div>
        <div class="pp__doc"><p class="pp__type">${quote ? 'Quote' : 'Invoice'}</p><p class="pp__no tnum">${esc(st.id)}</p></div>
      </header>
      <div class="pp__meta">
        <div class="pp__to"><p class="pp__k">${quote ? 'Prepared for' : 'Bill to'}</p><p class="pp__v">${st.client.trim() ? esc(st.client) : '<span class="pp__ph">Client name</span>'}</p>${c ? `<p class="pp__s tnum">${esc(c.phone)}</p>` : ''}</div>
        <div><p class="pp__k">Issued</p><p class="pp__v tnum">${longDate(st.issued)}</p></div>
        <div><p class="pp__k">${quote ? 'Valid until' : 'Due'}</p><p class="pp__v tnum">${st.due === st.issued ? 'On receipt' : longDate(st.due)}</p></div>
      </div>
      <table class="pp__table">
        <thead><tr><th>Item</th><th class="pp__qty">Qty</th><th class="pp__price">Price</th><th class="pp__amt">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="pp__sum">
        ${st.status === 'paid' ? '<span class="pp__stamp">Paid</span>' : ''}
        <div class="pp__totals">
          <div class="pp__row"><span>Subtotal</span><span class="tnum">${jmd(sum)}</span></div>
          <div class="pp__row pp__grand"><span>${quote ? 'Quote total' : 'Total due'}</span><span class="tnum">${jmd(sum)}</span></div>
        </div>
      </div>
      ${st.note.trim() ? `<p class="pp__note">${esc(st.note)}</p>` : ''}
      <footer class="pp__foot"><span>${esc(B.website.replace(/^https?:\/\//, ''))}</span><span>Sample · demo data</span></footer>`;
  }
  function renderPaper(flash = -1) {
    paper.innerHTML = paperHTML(flash);
    const word = st.type === 'quote' ? 'Quote' : 'Invoice';
    paper.setAttribute('aria-label', `Preview of ${word.toLowerCase()} ${st.id} for ${st.client.trim() || 'your client'}: ${st.items.length} item${st.items.length === 1 ? '' : 's'}, total ${jmd(total(st.items))}.`);
  }
  function renderCount() {
    const n = st.items.length;
    root.querySelector('[data-count]').textContent = `${n} item${n === 1 ? '' : 's'}`;
    dlBtn.disabled = n === 0; root.querySelector('.iv-wa').disabled = n === 0;
  }

  /* ---------------------------------------------------------------- the total: tweened, never janky */
  let tweenRaf = 0;
  function setTotal(to, instant) {
    cancelAnimationFrame(tweenRaf);
    if (instant || reduceMotion() || Math.abs(to - shown) < 1) { shown = to; totalEl.textContent = jmd(to); return; }
    const from = shown, t0 = performance.now(), dur = 520;
    totalEl.classList.remove('is-bump'); void totalEl.offsetWidth; totalEl.classList.add('is-bump');
    const step = now => { const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3); shown = from + (to - from) * e; totalEl.textContent = jmd(Math.round(shown)); if (t < 1) tweenRaf = requestAnimationFrame(step); else { shown = to; totalEl.textContent = jmd(to); } };
    tweenRaf = requestAnimationFrame(step);
  }
  ctx.onCleanup(() => cancelAnimationFrame(tweenRaf));

  /* ---------------------------------------------------------------- persist (debounced) */
  let saveT = 0;
  function changed({ paperFlash = -1, lines: relines = false, lineFlash = -1 } = {}) {
    if (relines) renderLines(lineFlash);
    renderPaper(paperFlash); renderCount(); setTotal(total(st.items));
    root.querySelector('[data-who]').textContent = st.client.trim().split(' ')[0] || 'your client';
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      st.edited = true;
      const ok = store.set(storeKey(st), { type: st.type, client: st.client, note: st.note, items: st.items, dueIn: dueIn(st) });
      saved.classList.remove('is-on'); void saved.offsetWidth; saved.classList.add('is-on');
      saved.querySelector('span').textContent = ok ? 'Saved on this phone' : 'Could not save on this phone';
      resetBtn.hidden = false;
    }, 350);
  }
  ctx.onCleanup(() => clearTimeout(saveT));

  /* ---------------------------------------------------------------- events */
  const sig = { signal: ctx.signal };
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'iv-client') { st.client = t.value; changed(); return; }
    if (t.id === 'iv-note') { st.note = t.value; changed(); return; }
    const li = t.closest('.iv-line'); if (!li) return;
    const i = +li.dataset.i, it = st.items[i]; if (!it) return;
    if (t.dataset.k === 'desc') it.desc = t.value;
    if (t.dataset.k === 'price') it.price = num(t.value);
    li.querySelector('[data-sum]').textContent = jmd(lineTotal(it));
    changed();
  }, sig);
  root.addEventListener('focusin', e => {          // amount fields: show the plain number, selected, so typing replaces it
    const t = e.target; if (t.dataset?.k !== 'price') return;
    const it = st.items[+t.closest('.iv-line').dataset.i], raw = it && it.price ? String(it.price) : '';
    if (t.value !== raw) t.value = raw;
    try { t.select(); } catch (err) {}
  }, sig);
  root.addEventListener('focusout', e => { if (e.target.dataset?.k === 'price') { const it = st.items[+e.target.closest('.iv-line').dataset.i]; if (it) e.target.value = fmtN(it.price); } }, sig);

  root.addEventListener('click', e => {
    const q = e.target.closest('[data-q]');
    if (q) {
      const li = q.closest('.iv-line'), i = +li.dataset.i, it = st.items[i];
      it.qty = Math.max(1, Math.min(99, it.qty + Number(q.dataset.q)));
      li.querySelector('.iv-qty__n').textContent = it.qty;
      li.querySelectorAll('[data-q]').forEach(b => { b.disabled = (b.dataset.q === '-1' && it.qty <= 1) || (b.dataset.q === '1' && it.qty >= 99); });
      if (q.disabled) (li.querySelector(`[data-q="${-Number(q.dataset.q)}"]`) || q).focus();
      li.querySelector('[data-sum]').textContent = jmd(lineTotal(it));
      changed({ paperFlash: i }); return;
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const i = +rm.closest('.iv-line').dataset.i, [gone] = st.items.splice(i, 1);
      changed({ lines: true });
      const next = lines.querySelector(`[data-i="${Math.min(i, st.items.length - 1)}"] .iv-line__desc`);
      (next || root.querySelector('[data-add="0"]')).focus();
      announce(`Removed ${gone.desc || 'the item'}. Total ${jmd(total(st.items))}.`);
      toast(`Removed ${gone.desc || 'that item'}`, { action: { label: 'Undo', onClick: () => { st.items.splice(i, 0, gone); changed({ lines: true, lineFlash: i, paperFlash: i }); } } });
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) {
      const blank = add.dataset.add === 'blank', s = DEMO.services[+add.dataset.add];
      st.items.push(blank ? { desc: '', qty: 1, price: 0 } : { desc: s.name, qty: 1, price: s.price });
      const i = st.items.length - 1;
      changed({ lines: true, lineFlash: i, paperFlash: i });
      if (blank) lines.querySelector(`[data-i="${i}"] .iv-line__desc`).focus();
      else announce(`Added ${s.name}, ${jmd(s.price)}. Total ${jmd(total(st.items))}.`);
      return;
    }
    const due = e.target.closest('[data-due]');
    if (due) { pickDue(due); return; }
    const type = e.target.closest('[data-type]');
    if (type && type.getAttribute('aria-pressed') !== 'true') {
      st.type = type.dataset.type; st.id = nextId(st.type);
      root.querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-pressed', b === type));
      root.querySelector('[data-type-word]').textContent = st.type === 'quote' ? 'Quote' : 'Invoice';
      root.querySelector('[data-id]').textContent = st.id;
      root.querySelector('[data-due-label]').textContent = st.type === 'quote' ? 'Valid for' : 'Due';
      root.querySelector('[data-total-k]').textContent = st.type === 'quote' ? 'Quote total' : 'Total due';
      changed(); return;
    }
    if (e.target.closest('[data-reset]')) {
      store.remove(storeKey(st));
      const fresh = invoiceState(st.isNew ? '' : st.id);
      Object.assign(st, fresh, { edited: false });
      ctx.navigate(st.isNew ? '#invoice?new=' + Date.now().toString(36) : `#invoice?id=${st.id}&r=${Date.now().toString(36)}`);
      toast(st.isNew ? 'Started a fresh draft' : 'Back to the saved sample', { tone: 'success' });
      return;
    }
    if (e.target.closest('.iv-wa')) openWhatsApp();
  }, sig);

  const dueChips = [...root.querySelectorAll('[data-due]')];
  function pickDue(chip) {
    st.due = addDays(st.issued, Number(chip.dataset.due));
    dueChips.forEach(c => { const on = c === chip; c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; });
    changed();
  }
  dueChips.forEach((c, i) => c.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const n = dueChips[(i + d + dueChips.length) % dueChips.length]; n.focus(); pickDue(n);
  }, sig));

  /* ---------------------------------------------------------------- downloads (item 140) */
  const fileFor = async s => ({ filename: invoiceFilename(s), mime: 'application/pdf', data: await invoicePDF(s) });
  ctx.onCleanup(bindDownload(dlBtn, () => fileFor(st), { name: `${st.type === 'quote' ? 'Quote' : 'Invoice'} ${st.id}` }));
  root.querySelectorAll('[data-rec]').forEach(slot => {
    const id = slot.dataset.rec;
    ctx.onCleanup(bindDownload(slot.querySelector('.dl'), () => fileFor(id === st.id ? st : invoiceState(id)), { name: `${id.startsWith('QUO') ? 'Quote' : 'Invoice'} ${id}` }));
  });

  /* ---------------------------------------------------------------- Send on WhatsApp: explain the share sheet */
  function openWhatsApp() {
    const word = st.type === 'quote' ? 'quote' : 'invoice', who = st.client.trim() || 'your client', first = who.split(' ')[0];
    const pdf = invoicePDF({ ...st, items: st.items.map(x => ({ ...x })) });   // start making it now, so the share is instant
    pdf.catch(() => {});
    const msg = `Hi ${first}, here${curly("'s")} ${word} ${st.id} from ${B.name}. ${st.type === 'quote' ? 'Quote total' : 'Total'} ${jmd(total(st.items))}${st.type === 'quote' || st.due === st.issued ? '' : `, due ${fmtDate(st.due)}`}. Thank you!`;
    const body = `
      <ol class="ivs__steps" role="list">
        <li><span class="ivs__n">1</span><div><strong>Tap Share the PDF.</strong><span>Your phone makes the PDF right here.</span></div></li>
        <li><span class="ivs__n">2</span><div><strong>Pick WhatsApp</strong><span>in your phone${curly("'s")} share sheet.</span></div></li>
        <li><span class="ivs__n">3</span><div><strong>Choose ${esc(who)} and send.</strong><span>It goes from your phone, like a photo.</span></div></li>
      </ol>
      <div class="ivs__msg">
        <p class="label" id="ivs-msg-l">A message to send with it</p>
        <p class="ivs__bubble" aria-labelledby="ivs-msg-l">${esc(msg)}</p>
        <button type="button" class="btn btn--solid btn--sm" data-copy>${icon('copy')}<span>Copy message</span></button>
      </div>
      <p class="small muted">We never send it from our servers. On a computer, the PDF downloads instead, so you can attach it in WhatsApp on the web or in an email.</p>`;
    const s = openSheet({ title: 'Send on WhatsApp', eyebrow: 'From your phone', body, size: 'md', className: 'ivs',
      foot: dlButton({ label: 'Share the PDF', variant: 'gold', size: 'lg', block: true }) });
    const unbind = bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: invoiceFilename(st), mime: 'application/pdf', data: await pdf, prefer: 'share', title: `${st.type === 'quote' ? 'Quote' : 'Invoice'} ${st.id}` }),
      { name: `${st.type === 'quote' ? 'Quote' : 'Invoice'} ${st.id}` });
    s.body.querySelector('[data-copy]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(msg); toast('Message copied', { tone: 'success' }); }
      catch (e) { toast('Press and hold the message to copy it', { icon: 'info' }); }
    });
    s.closed.then(unbind);
  }

  /* ---------------------------------------------------------------- first paint + the one orchestrated moment */
  renderLines(); renderPaper(); renderCount();
  const animate = !ctx.reduceMotion;
  if (animate) { stage.classList.add('is-pre'); shown = 0; totalEl.textContent = jmd(0); }
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelector('.iv-hero').classList.add('is-in');
    if (!animate) return;
    stage.classList.remove('is-pre'); stage.classList.add('is-print');
    const t = setTimeout(() => setTotal(total(st.items)), 650);
    ctx.onCleanup(() => clearTimeout(t));
  }));
  if (ctx.params.get('id') && !listed) toast('That one is not in the demo, so here is a new invoice.', { icon: 'info' });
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
