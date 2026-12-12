// #invoice · Quotes & Invoices (a Tools screen). Owned by the documents builder (round 2). Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/invoice.css (.v-invoice, and .ivs for its sheet).
//   #invoice              the sample salon: a draft Conroy started from the latest client visit (sample)
//                         any other business: a blank invoice from its profile (its name, contact and colour)
//   #invoice?id=INV-0042  a sample invoice or quote, or one of this business's own invoices; edits save on this phone
// Editable line items with live totals, a paper preview that "prints" in (the one orchestrated moment) and is drawn from
// the SAME document model and colours as the PDF (docModel + docTheme), an accent colour on the colour circle (the band
// recolours live under the finger), a real Download PDF (jsPDF, made on the phone, house document style) and
// "Send on WhatsApp". Exports invoiceState(), invoicePDF() and invoiceFilename() for Tools and Library.
import { DEMO, jaToday, addDays, daysBetween, fmtDate, money, lineTotal, currencySign } from '../data.js';
import { makePDF, docTheme, slug } from '../downloads.js';
import { store, esc, icon, dlButton, bindDownload, openSheet, toast, announce, reduceMotion, keepAsWritten } from '../ui.js';
import * as business from '../business.js';
import { docStyle, GOLD } from '../house-style.js';
import { colorWheel } from '../color-wheel.js';
import { addMade } from '../made.js';
import { t } from '../i18n.js';

export const meta = { title: 'Quotes & Invoices' };

const SAMPLE_NOTE = 'Thank you for choosing us! Pay by cash or bank transfer.';
const DUE_DAYS = [0, 7, 14, 30];
const STATUS = { draft: ['Draft', ''], made: ['Downloaded', 'pill--gold'], sent: ['Sent', 'pill--warn'], paid: ['Paid', 'pill--success'], overdue: ['Overdue', 'pill--danger'], quote: ['Quote', 'pill--gold'] };
const curly = s => String(s).replace(/'/g, '’');
const total = items => items.reduce((s, it) => s + lineTotal(it), 0);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? Math.min(n, 99999999) : 0; };
const fmtN = n => new Intl.NumberFormat('en-JM', { maximumFractionDigits: 2 }).format(n || 0);
const longDate = iso => fmtDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });
const isSample = biz => business.isSample(biz);
const cur = biz => (biz.sample ? 'JMD' : biz.currency || 'JMD');                     // round 3: the business's country's currency
const curSign = biz => currencySign(cur(biz));
const fmtFor = biz => n => money(n, cur(biz));

/* ------------------------------------------------------------------ where things are kept (this phone) */
const K = {
  draft: b => (isSample(b) ? 'invoice-draft' : `invoice-draft-${b.id}`),
  list: b => `invoices-${b.id}`,                           // this business's own invoices (not the sample's)
  accent: b => `invoice-accent-${b.id}`,
  items: b => `invoice-items-${b.id}`,                     // things it has invoiced before (desc + last price)
};
const cleanItems = arr => (Array.isArray(arr) ? arr : []).filter(x => x && typeof x === 'object').slice(0, 40)
  .map(x => ({ desc: String(x.desc ?? '').slice(0, 120), qty: Math.max(1, Math.min(99, parseInt(x.qty, 10) || 1)), price: num(x.price) }));
const isoOK = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
function cleanOwn(s) {
  if (!s || typeof s !== 'object' || !/^(INV|QUO)-\d{4}$/.test(String(s.id))) return null;
  const issued = isoOK(s.issued) ? s.issued : jaToday();
  return { id: s.id, type: s.type === 'quote' ? 'quote' : 'invoice', client: String(s.client ?? '').slice(0, 80), issued,
    due: isoOK(s.due) ? s.due : addDays(issued, 7), status: s.status === 'paid' ? 'paid' : s.status === 'made' ? 'made' : 'draft',
    items: cleanItems(s.items), note: String(s.note ?? '').slice(0, 400), made: s.made || null };
}
/** This business's own invoices and quotes, newest first. */
export function ownInvoices(biz = business.active()) {
  if (isSample(biz)) return [];
  const v = store.get(K.list(biz), []);
  return (Array.isArray(v) ? v : []).map(cleanOwn).filter(Boolean).slice(0, 60);
}
function saveOwn(biz, st) {
  const list = ownInvoices(biz).filter(x => x.id !== st.id);
  const rec = cleanOwn({ ...st, status: st.status === 'draft' ? 'made' : st.status, made: st.made || new Date().toISOString() });
  list.unshift(rec);
  return store.set(K.list(biz), list.slice(0, 60)) ? rec : null;
}
/** The accent colour of this business's documents (the colour circle), or its brand colour. */
export const accentFor = biz => store.get(K.accent(biz), null) || biz.colors?.brand || GOLD;

/* ------------------------------------------------------------------ state */
function nextId(type, biz) {
  const pre = type === 'quote' ? 'QUO' : 'INV';
  const ids = isSample(biz) ? DEMO.invoices.map(i => i.id) : [...ownInvoices(biz).map(i => i.id), (store.get(K.draft(biz), null) || {}).id || ''];
  const max = ids.filter(i => String(i).startsWith(pre)).reduce((m, i) => Math.max(m, parseInt(String(i).slice(4), 10) || 0), 0);
  return `${pre}-${String(max + 1).padStart(4, '0')}`;
}
function recentClient() { return [...DEMO.clients].sort((a, b) => (a.last < b.last ? 1 : -1))[0]; }
function sampleDraft() {
  const c = recentClient(), today = jaToday();
  const svc = DEMO.services.find(s => s.name === c.service) || DEMO.services.find(s => s.name.startsWith(c.service)) || DEMO.services[0];
  return { id: nextId('invoice', business.get('sample') || { sample: true, id: 'sample' }), type: 'invoice', client: c.name, issued: today, due: addDays(today, 7), status: 'draft',
    items: [{ desc: svc.name, qty: 1, price: svc.price }], note: t(SAMPLE_NOTE), isNew: true };
}
function blankDraft(biz) {
  const today = jaToday();
  return { id: nextId('invoice', biz), type: 'invoice', client: '', issued: today, due: addDays(today, 7), status: 'draft', items: [],
    note: t('Thank you for choosing {name}.', { name: biz.name }), isNew: true, own: true };
}
const sampleKey = st => (st.isNew ? 'invoice-draft' : `invoice-${st.id}`);
function restoreSample(base) {
  const s = store.get(sampleKey(base), null);
  if (!s || typeof s !== 'object' || !Array.isArray(s.items)) return base;
  const type = base.isNew && (s.type === 'quote' || s.type === 'invoice') ? s.type : base.type;
  const dueIn = DUE_DAYS.includes(s.dueIn) ? s.dueIn : null;
  return { ...base, type, id: base.isNew ? nextId(type, { sample: true, id: 'sample' }) : base.id, client: String(s.client ?? base.client).slice(0, 80),
    note: String(s.note ?? base.note).slice(0, 400), items: cleanItems(s.items), due: dueIn == null ? base.due : addDays(base.issued, dueIn), edited: true };
}
/**
 * The invoice/quote for an id, or a fresh draft, for a business (default: the active one).
 * The sample salon: its sample invoices + edits saved on this phone. Any other business: its own invoices, or a blank draft.
 */
export function invoiceState(id = '', biz = business.active()) {
  if (isSample(biz)) {
    const inv = DEMO.invoices.find(i => i.id === String(id).toUpperCase());
    if (!inv) return restoreSample(sampleDraft());
    return restoreSample({ id: inv.id, type: inv.status === 'quote' ? 'quote' : 'invoice', client: inv.client, issued: inv.issued, due: inv.due,
      status: inv.status, items: inv.items.map(x => ({ desc: x.desc, qty: x.qty, price: x.price })), note: t(SAMPLE_NOTE), isNew: false });
  }
  const list = ownInvoices(biz);
  if (id) { const s = list.find(x => x.id === String(id).toUpperCase()); if (s) return { ...s, isNew: false, own: true }; }
  const d = cleanOwn(store.get(K.draft(biz), null));
  if (d && !list.some(x => x.id === d.id)) return { ...d, status: 'draft', isNew: true, own: true, edited: true };
  return blankDraft(biz);
}
const dueIn = st => Math.max(0, daysBetween(st.issued, st.due));
const findClient = name => DEMO.clients.find(c => c.name.toLowerCase() === String(name).trim().toLowerCase());
/** draft | made | sent | paid | overdue | quote, as the person and the client should see it today */
function statusOf(st) {
  if (st.type === 'quote') return 'quote';
  if (st.status === 'paid') return 'paid';
  if (st.status !== 'draft' && st.due < jaToday()) return 'overdue';
  return st.status || 'draft';
}

/* ------------------------------------------------------------------ the document model: ONE source for the preview and the PDF */
function contactBits(biz) {
  const c = biz.contact || {};
  return { phone: c.phone || (c.whatsapp ? '+' + String(c.whatsapp).replace(/\D/g, '') : ''), email: c.email || '', pay: c.pay || '',
    web: (c.website || '').replace(/^https?:\/\//, '').replace(/\/$/, '') };
}
/** Items from what the business does ("Beef and callaloo patties, coco bread and lunch boxes" → three chips). No prices. */
export function suggestedItems(biz) {
  const src = String(biz.does || biz.ai?.matches?.[0]?.name || '').trim();
  if (!src) return [];
  const parts = src.split(/[,;\/]|\.\s/).map(s => s.trim()).filter(Boolean), out = [];
  parts.forEach((p, i) => (parts.length > 1 && i === parts.length - 1 ? p.split(/\s+and\s+|\s*&\s*/i) : [p]).forEach(x => out.push(x)));
  const seen = new Set();
  return out.map(s => s.replace(/\s+(with|for|from|in|at|to)\s.*$/i, '').replace(/^(and|or)\s+/i, '').replace(/[.!]+$/, '').trim())
    .filter(s => s.length > 1 && s.length <= 48).map(s => s[0].toUpperCase() + s.slice(1))
    .filter(s => (seen.has(s.toLowerCase()) ? false : seen.add(s.toLowerCase()))).slice(0, 5);
}
/** The words and numbers of a document. */
export function docModel(st, biz = business.active()) {
  const sample = isSample(biz), fmt = fmtFor(biz), quote = st.type === 'quote';
  const items = st.items.filter(i => i.desc || i.price), sum = total(items), status = statusOf(st);
  const word = quote ? 'Quote' : 'Invoice', client = st.client.trim(), c = findClient(client);
  const cb = contactBits(biz);
  const from = [biz.area, cb.phone, cb.email].filter(Boolean);
  const dueText = st.due === st.issued ? 'On receipt' : longDate(st.due);
  const payment = sample
    ? { title: 'How to pay', lines: [['Pay by', 'Cash or bank transfer'], ...(cb.pay ? [] : [['Bank details', '[Owner to fill in: bank, branch and account number]']]), ['Reference', st.id]], text: cb.pay || '' }
    : { title: 'How to pay', lines: [...(cb.pay ? [] : cb.phone ? [['Ask', cb.phone]] : []), ['Reference', st.id]], text: cb.pay || '', missing: !cb.pay };
  return {
    sample, word, quote, status, client, items, sum,
    title: client ? `${word} for ${client}` : word,
    badge: status === 'paid' ? { label: 'Paid', tone: 'success' } : status === 'overdue' ? { label: 'Overdue', tone: 'danger' } : null,
    from,
    parties: [{ k: quote ? 'Prepared for' : 'Bill to', v: client || 'Client name', s: c ? c.phone : '', ph: !client },
      { k: 'Issued', v: longDate(st.issued) }, { k: quote ? 'Valid until' : 'Due', v: dueText }],
    rows: items.map(it => [it.desc || 'Item', String(it.qty), fmt(it.price), fmt(lineTotal(it))]),
    subtotal: fmt(sum),
    total: { label: quote ? 'Quote total' : status === 'paid' ? 'Total paid' : 'Total due', value: fmt(sum),
      sub: quote ? t('Valid until {date}', { date: longDate(st.due) }) : status === 'paid' ? 'Paid. Thank you!' : st.due === st.issued ? 'Due on receipt' : t('Due {date}', { date: longDate(st.due) }) },
    payment,
    note: st.note.trim(),
    footer: cb.web ? `${cb.web} · Made with Meet Conroy` : 'Made with Meet Conroy · meetconroy.si',
  };
}
const themeFor = (biz, accent) => docTheme(docStyle({ ...biz, colors: { ...(biz.colors || {}), brand: accent || accentFor(biz) } }));

/* ------------------------------------------------------------------ the PDF (house document style, made on the phone) */
/** A4 PDF Blob of an invoice or quote. opts: { business, accent } (default: the active business and its accent). */
export async function invoicePDF(st, { business: biz = business.active(), accent } = {}) {
  const m = docModel(st, biz);
  const payment = m.payment.missing ? { ...m.payment, text: '' } : m.payment;
  return makePDF({
    business: biz, accent: accent || accentFor(biz), sample: m.sample,
    kind: m.word, docNo: st.id, from: m.from, title: m.title, status: m.badge,
    meta: m.sample ? ['Sample data'] : [],
    blocks: [
      { parties: m.parties.map(p => (p.ph ? { ...p, v: 'Client' } : p)) },
      { table: { head: ['Item', 'Qty', 'Price', 'Amount'], rows: m.rows, align: ['left', 'right', 'right', 'right'], widths: [3.4, .7, 1.45, 1.5] } },
      { summary: { rows: [['Subtotal', m.subtotal]], total: m.total, payment } },
      m.note ? { note: m.note } : null,
    ],
    footer: m.footer,
  });
}
export const invoiceFilename = (st, biz = business.active()) => `${slug(biz.name)}-${st.id.toLowerCase()}.pdf`;

/** A small picture of the document for Library ("Made on this device"). */
function thumbOf(st, biz, accent) {
  try {
    const T = themeFor(biz, accent), c = document.createElement('canvas'); c.width = 240; c.height = 320;
    const g = c.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 240, 320);
    const gr = g.createLinearGradient(0, 0, 240, 0); T.sheen.forEach((s, i) => gr.addColorStop([0, .55, 1][i], s));
    g.fillStyle = gr; g.fillRect(0, 0, 240, 52); g.fillStyle = T.rule; g.fillRect(0, 52, 240, 2);
    g.fillStyle = T.onBand; g.font = 'bold 13px "Times New Roman", serif'; g.fillText(String(biz.name).toUpperCase().slice(0, 22), 18, 32);
    g.fillStyle = '#16151C'; g.font = 'bold 18px Helvetica, Arial, sans-serif'; g.fillText(st.type === 'quote' ? 'Quote' : 'Invoice', 18, 88);
    g.fillStyle = '#E4E1DA'; for (let i = 0; i < 4; i++) g.fillRect(18, 120 + i * 26, 204, 1);
    g.fillStyle = '#CFC9BE'; for (let i = 0; i < 3; i++) g.fillRect(18, 104 + i * 26, 90 + (i * 37) % 60, 6);
    g.fillStyle = T.soft; g.fillRect(110, 220, 112, 46); g.fillStyle = T.band; g.fillRect(110, 220, 3, 46);
    g.fillStyle = '#16151C'; g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.textAlign = 'right'; g.fillText(fmtFor(biz)(total(st.items)), 214, 250);
    return c.toDataURL('image/jpeg', .82);
  } catch (e) { return undefined; }
}

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const biz = ctx.biz || business.active(), sample = isSample(biz), today = jaToday(), fmt = fmtFor(biz);
  let st = invoiceState(ctx.params.get('id') || '', biz);
  let accent = accentFor(biz);
  const from = sample && st.isNew ? recentClient() : null;
  const listedSample = sample && DEMO.invoices.find(i => i.id === st.id);
  const own = ownInvoices(biz);
  const askedFor = ctx.params.get('id');
  let shown = total(st.items);                  // the number the bar currently shows (tweened)
  const sampleThere = !sample && !!business.get('sample');

  const ago = iso => { const n = daysBetween(iso, today); return n === 0 ? 'today' : n === 1 ? 'yesterday' : n > 1 ? `${n} days ago` : fmtDate(iso); };
  const pillHTML = () => { const [w, c] = STATUS[statusOf(st)] || STATUS.draft; return `<span class="pill ${c}" data-status>${w}</span>`; };
  const late = statusOf(st) === 'overdue' ? daysBetween(st.due, today) : 0;
  const nudge = sample
    ? (st.isNew
      ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>${keepAsWritten(t('I started this from {name}’s visit {when} (sample). Change anything you like.', { name: from.name, when: t(ago(from.last)) }), [from.name])}</p></div>`
      : late > 0
        ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>This one is <strong class="tnum">${late} day${late === 1 ? '' : 's'}</strong> past due. Want me to draft a friendly reminder?</p><a class="btn btn--neural btn--sm iv-nudge__go" href="#conroy"><span class="neural-text">Ask Conroy</span></a></div>`
        : '')
    : (st.isNew && !st.edited
      ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>Here${curly("'s")} a clean invoice with your business on it. Who is it for, and what did you do?</p></div>`
      : late > 0 ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>This one is <strong class="tnum">${late} day${late === 1 ? '' : 's'}</strong> past due. Want me to draft a friendly reminder?</p><a class="btn btn--neural btn--sm iv-nudge__go" href="#conroy"><span class="neural-text">Ask Conroy</span></a></div>` : '');

  const remembered = () => { const v = store.get(K.items(biz), []); return (Array.isArray(v) ? v : []).filter(x => x && x.desc).slice(0, 8); };
  const chipsHTML = () => {
    if (sample) return DEMO.services.map((s, i) => `<button type="button" class="chip" data-add="s${i}">${icon('plus')}${esc(s.name.replace(/ \(.*\)$/, ''))}<span class="count tnum">${fmt(s.price)}</span></button>`).join('');
    const mem = remembered(), seen = new Set(mem.map(m => m.desc.toLowerCase()));
    const sug = suggestedItems(biz).filter(s => !seen.has(s.toLowerCase()));
    return mem.map((m, i) => `<button type="button" class="chip" data-add="m${i}">${icon('plus')}<span translate="no">${esc(m.desc)}</span>${m.price ? `<span class="count tnum">${fmt(m.price)}</span>` : ''}</button>`).join('')
      + sug.map((s, i) => `<button type="button" class="chip" data-add="g${i}">${icon('plus')}<span translate="no">${esc(s)}</span></button>`).join('');
  };
  const firstIdea = sample ? '' : (remembered()[0]?.desc || suggestedItems(biz)[0] || '');
  const clientNames = sample ? DEMO.clients.map(c => c.name) : [...new Set(own.map(i => i.client).filter(Boolean))];
  const cb = contactBits(biz);

  root.innerHTML = `
  <header class="iv-hero">
    <div class="iv-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="iv-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Quotes &amp; invoices</p>${sample ? '<span class="pill pill--caps">Sample</span>' : ''}</div>
    <h1 class="display iv-title"><span class="mask"><span>LOOK SHARP.</span></span><span class="mask"><span class="gold">GET PAID.</span></span></h1>
    <p class="iv-lede">Add what you did and I keep the total. Then download the PDF and send it from your phone.</p>
  </header>

  <div class="iv-layout">
    <section class="card card--raised iv-ed" aria-labelledby="iv-ed-h">
      <div class="iv-ed__top">
        <h2 class="iv-ed__h" id="iv-ed-h"><span data-type-word>${st.type === 'quote' ? 'Quote' : 'Invoice'}</span> <span class="tnum" data-id translate="no">${esc(st.id)}</span></h2>
        ${pillHTML()}
      </div>
      ${nudge}
      ${st.isNew ? `<div class="seg iv-type" role="group" aria-label="Make a">
        <button type="button" data-type="invoice" aria-pressed="${st.type === 'invoice'}">${icon('receipt', { size: 18 })}Invoice</button>
        <button type="button" data-type="quote" aria-pressed="${st.type === 'quote'}">${icon('file', { size: 18 })}Quote</button></div>` : ''}
      <div class="iv-ed__grid">
        <div class="field">
          <label class="label" for="iv-client">Client</label>
          <div class="input-wrap">${icon('user')}<input class="input" id="iv-client" list="iv-clients" autocomplete="off" maxlength="80" value="${esc(st.client)}" placeholder="Who is it for?" translate="no"></div>
          <datalist id="iv-clients">${clientNames.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>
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
          <p class="label" id="iv-add-l">${sample ? 'Add a service <span class="muted">· sample prices</span>' : 'Add an item <span class="muted">· from what you told me</span>'}</p>
          <div class="chips chips--scroll iv-add__chips" role="group" aria-labelledby="iv-add-l">
            ${chipsHTML()}
            <button type="button" class="chip" data-add="blank">${icon('edit')}Something else</button>
          </div>
        </div>
      </div>

      <div class="field">
        <label class="label" for="iv-note">Note to your client</label>
        <textarea class="textarea iv-note" id="iv-note" rows="2" maxlength="400" translate="no">${esc(st.note)}</textarea>
      </div>

      <details class="iv-me">
        <summary class="iv-me__sum"><span class="icon-tile">${icon('user')}</span><span class="iv-me__t"><strong>Your details on the ${st.type === 'quote' ? 'quote' : 'invoice'}</strong><span class="small muted">Phone, email and how clients pay you</span></span>${icon('chevron-down', { cls: 'iv-me__chev' })}</summary>
        <div class="iv-me__body">
          <div class="iv-me__grid">
            <div class="field"><label class="label" for="iv-phone">Phone or WhatsApp</label><input class="input" id="iv-phone" inputmode="tel" autocomplete="tel" maxlength="40" value="${esc(cb.phone)}" translate="no"></div>
            <div class="field"><label class="label" for="iv-email">Email</label><input class="input" id="iv-email" type="email" inputmode="email" autocomplete="email" maxlength="80" value="${esc(cb.email)}" translate="no"></div>
          </div>
          <div class="field"><label class="label" for="iv-pay">How clients pay you</label>
            <textarea class="textarea" id="iv-pay" rows="2" maxlength="240" placeholder="For example: cash, or bank transfer (bank, branch and account number)" translate="no">${esc(cb.pay)}</textarea></div>
        </div>
      </details>

      <div class="iv-ed__foot">
        <p class="iv-saved${st.edited ? ' is-on' : ''}" role="status">${icon('check', { stroke: 2.6 })}<span>${st.edited ? 'Saved on this phone' : 'Changes save on this phone'}</span></p>
        <button class="btn btn--quiet btn--sm" type="button" data-reset ${st.edited && (sample || st.isNew) ? '' : 'hidden'}>${icon('refresh')}${st.isNew ? 'Start over' : 'Undo my changes'}</button>
        ${!sample ? `<button class="btn btn--quiet btn--sm" type="button" data-paid ${!st.isNew && st.type === 'invoice' ? '' : 'hidden'}>${icon(st.status === 'paid' ? 'refresh' : 'check-circle')}<span>${st.status === 'paid' ? 'Mark as not paid' : 'Mark as paid'}</span></button>` : ''}
      </div>
    </section>

    <div class="iv-side">
      <section class="iv-preview" aria-labelledby="iv-pv-h">
        <div class="iv-preview__head">
          <div class="iv-preview__t"><h2 class="eyebrow" id="iv-pv-h">The PDF</h2><span class="small muted">What <span data-who translate="no">${esc(st.client.split(' ')[0] || 'your client')}</span> gets</span></div>
          <span class="iv-accent" data-accent></span>
        </div>
        <div class="iv-stage"><figure class="pp" role="img"></figure></div>
      </section>
      <div class="iv-actions">
        <div class="iv-actions__total"><span class="iv-actions__k" data-total-k>${st.type === 'quote' ? 'Quote total' : 'Total due'}</span><span class="iv-actions__n tnum" data-total>${fmt(shown)}</span></div>
        <span class="iv-dl">${dlButton({ label: 'Download PDF', variant: 'gold' })}</span>
      </div>
      <div class="iv-send">
        <button class="btn btn--ghost btn--block iv-wa" type="button">${icon('message-share')}<span>Send on WhatsApp</span></button>
        <p class="trust">${icon('shield')}<span>Made on your phone · We never send it from our servers</span></p>
      </div>
    </div>

    <section class="iv-recent" aria-labelledby="iv-rec-h"></section>
  </div>`;

  const $ = s => root.querySelector(s);
  const lines = $('.iv-lines'), paper = $('.pp'), stage = $('.iv-stage'), totalEl = $('[data-total]');
  const dlBtn = $('.iv-dl .dl'), saved = $('.iv-saved'), resetBtn = $('[data-reset]');
  fit($('.iv-title'));

  /* ---------------------------------------------------------------- the accent colour (the colour circle) */
  const paint = hex => {
    const T = themeFor(biz, hex);
    const set = (k, v) => paper.style.setProperty(k, v);
    set('--pp-band', T.band); set('--pp-on', T.onBand); set('--pp-on-soft', T.onBandSoft); set('--pp-rule', T.rule);
    set('--pp-s0', T.sheen[0]); set('--pp-s1', T.sheen[1]); set('--pp-s2', T.sheen[2]);
    set('--pp-soft', T.soft); set('--pp-light', T.light); set('--pp-accent', T.accent);
  };
  const constrain = hex => themeFor(biz, hex).band;            // what you pick is what the band shows (AA for its words)
  const cw = colorWheel({ label: 'Accent colour', mode: 'any', value: constrain(accent), constrain, resetTo: constrain(biz.colors?.brand || GOLD),
    onInput: hex => paint(hex),
    onChange: hex => { accent = hex; paint(hex); store.set(K.accent(biz), hex); announce(t('Accent colour changed. The PDF uses it too.')); } });
  $('[data-accent]').append(cw);
  ctx.onCleanup(() => cw.destroy());
  paint(accent);

  /* ---------------------------------------------------------------- render pieces */
  function lineHTML(it, i) {
    return `<li class="iv-line" data-i="${i}">
      <div class="iv-line__top">
        <span class="iv-line__n tnum" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
        <label class="sr-only" for="iv-d${i}">Item ${i + 1}</label>
        <input class="input iv-line__desc" id="iv-d${i}" data-k="desc" value="${esc(it.desc)}" maxlength="120" placeholder="What you did" autocomplete="off" translate="no">
        <button type="button" class="btn btn--icon btn--quiet iv-line__rm" data-rm aria-label="${esc(`Remove item ${i + 1}${it.desc ? `, ${it.desc}` : ''}`)}">${icon('trash')}</button>
      </div>
      <div class="iv-line__row">
        <div class="iv-qty" role="group" aria-label="How many, item ${i + 1}">
          <button type="button" class="iv-qty__b" data-q="-1" aria-label="One less" ${it.qty <= 1 ? 'disabled' : ''}>${icon('minus')}</button>
          <output class="iv-qty__n tnum">${it.qty}</output>
          <button type="button" class="iv-qty__b" data-q="1" aria-label="One more" ${it.qty >= 99 ? 'disabled' : ''}>${icon('plus')}</button>
        </div>
        <span class="iv-line__x" aria-hidden="true">${icon('close', { size: 14 })}</span>
        <div class="iv-price">
          <span class="iv-price__cur" aria-hidden="true">${curSign(biz)}</span>
          <label class="sr-only" for="iv-p${i}">Price for item ${i + 1}, in ${curSign(biz)}</label>
          <input class="input input--num" id="iv-p${i}" data-k="price" inputmode="decimal" autocomplete="off" value="${it.price ? fmtN(it.price) : ''}" placeholder="0">
        </div>
        <span class="iv-line__sum tnum" data-sum>${fmt(lineTotal(it))}</span>
      </div>
    </li>`;
  }
  function renderLines(flash = -1) {
    lines.innerHTML = st.items.length ? st.items.map(lineHTML).join('')
      : `<li class="iv-empty"><span class="iv-empty__ic" aria-hidden="true">${icon('receipt')}</span><p class="iv-empty__t">Nothing on it yet.</p><p class="small muted">${sample ? 'Tap a service below to add it.' : firstIdea ? t('Start with {item} below, or write your own.', { item: `<span translate="no">${esc(firstIdea)}</span>` }) : 'Tap Something else below and write what you did.'}</p></li>`;
    if (flash >= 0) lines.querySelector(`[data-i="${flash}"]`)?.classList.add('is-new');
  }
  const pages = () => { const n = st.items.length; return n <= 9 ? 1 : 1 + Math.ceil((n - 9 + 4) / 22); };
  function paperHTML(flash = -1) {
    const m = docModel(st, biz);
    const mono = business.monogram(biz.name);
    const rows = st.items.length ? st.items.map((it, i) => `<tr${i === flash ? ' class="is-new"' : ''} style="--r:${Math.min(i, 5)}">
        <td class="pp__desc" translate="no">${esc(it.desc) || '<span class="pp__ph">Item</span>'}</td><td class="pp__qty tnum">${it.qty}</td>
        <td class="pp__price tnum">${fmt(it.price)}</td><td class="pp__amt tnum">${fmt(lineTotal(it))}</td></tr>`).join('')
      : `<tr><td class="pp__desc" colspan="4"><span class="pp__ph">Add what you did</span></td></tr>`;
    const pay = m.payment;
    return `
      <div class="pp__band">
        <svg class="pp__rings" viewBox="0 0 280 120" preserveAspectRatio="xMaxYMin slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width=".7">${[46, 82, 118, 154, 190].map(r => `<circle cx="210" cy="10" r="${r}"/>`).join('')}</g><circle cx="210" cy="10" r="3" fill="currentColor"/></svg>
        <div class="pp__brand"><span class="pp__mono" translate="no">${esc(mono)}</span>
          <div class="pp__who"><p class="pp__biz" translate="no">${esc(biz.name)}</p>${m.from.length ? `<p class="pp__from" translate="no">${m.from.map(f => `<span>${esc(f)}</span>`).join('<span class="pp__dot">·</span>')}</p>` : ''}</div></div>
        <div class="pp__doc"><p class="pp__kind">${m.word}</p><p class="pp__no tnum" translate="no">${esc(st.id)}</p></div>
      </div>
      <div class="pp__body">
        <div class="pp__titlerow"><p class="pp__title">${m.client ? `${m.word} for <span translate="no">${esc(m.client)}</span>` : m.word}</p>${m.badge ? `<span class="pp__badge pp__badge--${m.badge.tone}">${m.badge.label}</span>` : ''}</div>
        ${sample ? '<p class="pp__chips"><span class="pp__chip pp__chip--sample">Sample data</span></p>' : ''}
        <div class="pp__parties">${m.parties.map(p => `<div><p class="pp__k">${p.k}</p><p class="pp__v${p.ph ? ' pp__ph' : ''}"${p.k === 'Bill to' || p.k === 'Prepared for' ? ' translate="no"' : ''}>${esc(p.v)}</p>${p.s ? `<p class="pp__s tnum">${esc(p.s)}</p>` : ''}</div>`).join('')}</div>
        <table class="pp__table">
          <thead><tr><th>Item</th><th class="pp__qty">Qty</th><th class="pp__price">Price</th><th class="pp__amt">Amount</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="pp__summary">
          <div class="pp__pay">
            <p class="pp__k">How to pay</p>
            ${pay.lines.map(([k, v]) => `<div class="pp__payrow"><span>${esc(k)}</span><strong${k === 'Reference' || k === 'Ask' ? ' translate="no"' : ''}>${esc(v)}</strong></div>`).join('')}
            ${pay.text ? `<p class="pp__paytext" translate="no">${esc(pay.text)}</p>` : pay.missing ? '<p class="pp__paytext pp__ph">Add how clients pay you, under Your details.</p>' : ''}
          </div>
          <div class="pp__totals">
            <div class="pp__row"><span>Subtotal</span><span class="tnum">${m.subtotal}</span></div>
            <div class="pp__card"><div class="pp__cardk"><p class="pp__cardl">${m.total.label}</p><p class="pp__cards">${esc(m.total.sub)}</p></div><p class="pp__grand tnum">${m.total.value}</p></div>
          </div>
        </div>
        ${m.note ? `<p class="pp__note" translate="no">${esc(m.note)}</p>` : ''}
        <footer class="pp__foot">${sample ? '<span class="pp__footsample">Sample data</span>' : ''}<span class="pp__footl">${esc(m.footer)}</span><span class="pp__pg tnum">Page 1 of ${pages()}</span></footer>
      </div>`;
  }
  function renderPaper(flash = -1) {
    paper.innerHTML = paperHTML(flash);
    const word = st.type === 'quote' ? t('quote') : t('invoice');
    paper.setAttribute('aria-label', t('Preview of {word} {id} for {who}: {n} items, total {sum}.', { word, id: st.id, who: st.client.trim() || t('your client'), n: st.items.length, sum: fmt(total(st.items)) }));
  }
  function renderCount() {
    const n = st.items.length;
    $('[data-count]').textContent = `${n} item${n === 1 ? '' : 's'}`;
    dlBtn.disabled = n === 0; $('.iv-wa').disabled = n === 0;
  }
  function renderRecent() {
    const sec = $('.iv-recent');
    if (sample) {
      sec.innerHTML = `<div class="section-head">
          <div class="section-head__text"><p class="eyebrow">Recent · sample</p><h2 id="iv-rec-h">Your invoices &amp; quotes</h2></div>
          ${st.isNew ? '' : `<a class="btn btn--quiet btn--sm" href="#invoice">${icon('plus')}New invoice</a>`}
        </div>
        <ul class="list iv-rec" role="list">${DEMO.invoices.map(inv => {
          const s = inv.id === st.id ? st : invoiceState(inv.id, biz), [w, c] = STATUS[statusOf(s)] || STATUS.draft, on = inv.id === st.id;
          return recRow(inv.id, s.client, [inv.id, fmt(total(s.items)), ago(inv.issued)], w, c, on, inv.status === 'quote');
        }).join('')}</ul>`;
    } else {
      const list = ownInvoices(biz);
      const showNew = !st.isNew || list.some(x => x.id === st.id);
      sec.innerHTML = `<div class="section-head">
          <div class="section-head__text"><p class="eyebrow">On this phone</p><h2 id="iv-rec-h">Your invoices &amp; quotes</h2></div>
          ${showNew ? `<a class="btn btn--quiet btn--sm" href="#invoice?new=${Date.now().toString(36)}">${icon('plus')}New invoice</a>` : ''}
        </div>
        ${list.length ? `<ul class="list iv-rec" role="list">${list.map(s => {
          const [w, c] = STATUS[statusOf(s)] || STATUS.draft;
          return recRow(s.id, s.client || 'No client yet', [s.id, fmt(total(s.items)), ago(s.issued)], w, c, s.id === st.id, s.type === 'quote');
        }).join('')}</ul>`
        : `<div class="iv-first">
            <span class="iv-first__ic" aria-hidden="true">${icon('receipt')}</span>
            <div><p class="iv-first__t">Your first one will live here.</p>
            <p class="small muted">Download it and it is kept on this phone, ready to send again or mark as paid.</p></div>
          </div>`}
        ${sampleThere ? `<button type="button" class="iv-peek" data-peek>${icon('eye')}<span>See a busy week in the sample salon</span>${icon('arrow-right', { cls: 'arrow' })}</button>` : ''}`;
    }
    sec.querySelectorAll('[data-rec]').forEach(slot => {
      const id = slot.dataset.rec;
      ctx.onCleanup(bindDownload(slot.querySelector('.dl'), () => fileFor(id === st.id ? st : invoiceState(id, biz)), { name: `${id.startsWith('QUO') ? 'Quote' : 'Invoice'} ${id}` }));
    });
  }
  function recRow(id, client, sub, w, c, on, quote) {
    return `<li class="iv-rec__item${on ? ' is-on' : ''}">
      <a class="list-row" href="#invoice?id=${esc(id)}"${on ? ' aria-current="page"' : ''}>
        <span class="icon-tile">${icon(quote ? 'file' : 'receipt')}</span>
        <span class="list-row__body"><span class="list-row__title" translate="no">${esc(client)}</span>
          <span class="list-row__sub tnum">${sub.map(x => `<span>${esc(x)}</span>`).join(' · ')}</span></span>
        <span class="list-row__trail"><span class="pill ${c}">${w}</span></span>
      </a>
      <span class="iv-rec__dl" data-rec="${esc(id)}">${dlButton({ variant: 'icon', name: `${quote ? 'Quote' : 'Invoice'} ${id}`, format: 'PDF' })}</span>
    </li>`;
  }

  /* ---------------------------------------------------------------- the total: tweened, never janky */
  let tweenRaf = 0;
  function setTotal(to, instant) {
    cancelAnimationFrame(tweenRaf);
    if (instant || reduceMotion() || Math.abs(to - shown) < 1) { shown = to; totalEl.textContent = fmt(to); return; }
    const a = shown, t0 = performance.now(), dur = 520;
    totalEl.classList.remove('is-bump'); void totalEl.offsetWidth; totalEl.classList.add('is-bump');
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); shown = a + (to - a) * e; totalEl.textContent = fmt(Math.round(shown)); if (k < 1) tweenRaf = requestAnimationFrame(step); else { shown = to; totalEl.textContent = fmt(to); } };
    tweenRaf = requestAnimationFrame(step);
  }
  ctx.onCleanup(() => cancelAnimationFrame(tweenRaf));

  /* ---------------------------------------------------------------- persist (debounced; the screen updates at once) */
  let saveT = 0;
  function persist() {
    saveT = 0; st.edited = true;
    let ok;
    if (sample) ok = store.set(sampleKey(st), { type: st.type, client: st.client, note: st.note, items: st.items, dueIn: dueIn(st) });
    else if (st.isNew && !ownInvoices(biz).some(x => x.id === st.id)) ok = store.set(K.draft(biz), { id: st.id, type: st.type, client: st.client, issued: st.issued, due: st.due, note: st.note, items: st.items });
    else ok = !!saveOwn(biz, st);
    saved.classList.remove('is-on'); void saved.offsetWidth; saved.classList.add('is-on');
    saved.querySelector('span').textContent = ok ? 'Saved on this phone' : 'Could not save on this phone';
    if (sample || st.isNew) resetBtn.hidden = false;
  }
  function changed({ paperFlash = -1, lines: relines = false, lineFlash = -1 } = {}) {
    if (relines) renderLines(lineFlash);
    renderPaper(paperFlash); renderCount(); setTotal(total(st.items));
    $('[data-who]').textContent = st.client.trim().split(' ')[0] || 'your client';
    clearTimeout(saveT); saveT = setTimeout(persist, 350);
  }
  ctx.onCleanup(() => { if (saveT) { clearTimeout(saveT); persist(); } });     // never lose the last few keystrokes

  /* ---------------------------------------------------------------- your details (saved on the business profile) */
  let meT = 0;
  function saveMe() {
    clearTimeout(meT);
    meT = setTimeout(() => {
      const phone = $('#iv-phone').value.trim(), email = $('#iv-email').value.trim(), pay = $('#iv-pay').value.trim();
      const patch = { phone, email, pay };
      try { business.update(biz.id, { contact: patch }); Object.assign(biz.contact || (biz.contact = {}), patch); } catch (e) {}
      saved.classList.remove('is-on'); void saved.offsetWidth; saved.classList.add('is-on');
      saved.querySelector('span').textContent = 'Saved on this phone';
    }, 400);
  }
  ctx.onCleanup(() => clearTimeout(meT));

  /* ---------------------------------------------------------------- events */
  const sig = { signal: ctx.signal };
  root.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'iv-client') { st.client = el.value; changed(); return; }
    if (el.id === 'iv-note') { st.note = el.value; changed(); return; }
    if (el.id === 'iv-phone' || el.id === 'iv-email' || el.id === 'iv-pay') {
      const c = biz.contact || (biz.contact = {});
      if (el.id === 'iv-phone') c.phone = el.value.trim();
      if (el.id === 'iv-email') c.email = el.value.trim();
      if (el.id === 'iv-pay') c.pay = el.value.trim();
      renderPaper(); saveMe(); return;
    }
    const li = el.closest('.iv-line'); if (!li) return;
    const i = +li.dataset.i, it = st.items[i]; if (!it) return;
    if (el.dataset.k === 'desc') it.desc = el.value;
    if (el.dataset.k === 'price') it.price = num(el.value);
    li.querySelector('[data-sum]').textContent = fmt(lineTotal(it));
    changed();
  }, sig);
  root.addEventListener('focusin', e => {          // amount fields: the plain number, selected, so typing replaces it
    const el = e.target; if (el.dataset?.k !== 'price') return;
    const it = st.items[+el.closest('.iv-line').dataset.i], raw = it && it.price ? String(it.price) : '';
    if (el.value !== raw) el.value = raw;
    try { el.select(); } catch (err) {}
  }, sig);
  root.addEventListener('focusout', e => { if (e.target.dataset?.k === 'price') { const it = st.items[+e.target.closest('.iv-line').dataset.i]; if (it) e.target.value = it.price ? fmtN(it.price) : ''; } }, sig);

  root.addEventListener('click', e => {
    const q = e.target.closest('[data-q]');
    if (q) {
      const li = q.closest('.iv-line'), i = +li.dataset.i, it = st.items[i];
      it.qty = Math.max(1, Math.min(99, it.qty + Number(q.dataset.q)));
      li.querySelector('.iv-qty__n').textContent = it.qty;
      li.querySelectorAll('[data-q]').forEach(b => { b.disabled = (b.dataset.q === '-1' && it.qty <= 1) || (b.dataset.q === '1' && it.qty >= 99); });
      if (q.disabled) (li.querySelector(`[data-q="${-Number(q.dataset.q)}"]`) || q).focus();
      li.querySelector('[data-sum]').textContent = fmt(lineTotal(it));
      changed({ paperFlash: i }); return;
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const i = +rm.closest('.iv-line').dataset.i, [gone] = st.items.splice(i, 1);
      changed({ lines: true });
      const next = lines.querySelector(`[data-i="${Math.min(i, st.items.length - 1)}"] .iv-line__desc`);
      (next || root.querySelector('[data-add]')).focus();
      announce(t('Removed {what}. Total {sum}.', { what: gone.desc || 'the item', sum: fmt(total(st.items)) }));
      toast(t('Removed {what}', { what: gone.desc || 'that item' }), { action: { label: 'Undo', onClick: () => { st.items.splice(i, 0, gone); changed({ lines: true, lineFlash: i, paperFlash: i }); } } });
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) {
      const k = add.dataset.add, src = k[0], n = +k.slice(1);
      let item = { desc: '', qty: 1, price: 0 }, focus = 'desc';
      if (src === 's') { const s = DEMO.services[n]; item = { desc: s.name, qty: 1, price: s.price }; focus = ''; }
      if (src === 'm') { const m = remembered()[n]; if (m) { item = { desc: m.desc, qty: 1, price: num(m.price) }; focus = m.price ? '' : 'price'; } }
      if (src === 'g') { const g = suggestedItems(biz).filter(s => !remembered().some(m => m.desc.toLowerCase() === s.toLowerCase()))[n]; if (g) { item = { desc: g, qty: 1, price: 0 }; focus = 'price'; } }
      st.items.push(item);
      const i = st.items.length - 1;
      changed({ lines: true, lineFlash: i, paperFlash: i });
      if (focus) lines.querySelector(`[data-i="${i}"] [data-k="${focus}"]`)?.focus();
      announce(item.desc ? t('Added {what}. Total {sum}.', { what: item.desc, sum: fmt(total(st.items)) }) : t('Added a new line.'));
      return;
    }
    const due = e.target.closest('[data-due]');
    if (due) { pickDue(due); return; }
    const type = e.target.closest('[data-type]');
    if (type && type.getAttribute('aria-pressed') !== 'true') {
      st.type = type.dataset.type; st.id = nextId(st.type, biz);
      root.querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-pressed', b === type));
      $('[data-type-word]').textContent = st.type === 'quote' ? 'Quote' : 'Invoice';
      $('[data-id]').textContent = st.id;
      $('[data-due-label]').textContent = st.type === 'quote' ? 'Valid for' : 'Due';
      $('[data-total-k]').textContent = st.type === 'quote' ? 'Quote total' : 'Total due';
      $('[data-status]').outerHTML = pillHTML();
      changed(); return;
    }
    if (e.target.closest('[data-reset]')) {
      clearTimeout(saveT); saveT = 0;
      if (sample) store.remove(sampleKey(st)); else store.remove(K.draft(biz));
      ctx.navigate(st.isNew ? '#invoice?new=' + Date.now().toString(36) : `#invoice?id=${st.id}&r=${Date.now().toString(36)}`);
      toast(st.isNew ? 'Started a fresh draft' : 'Back to the saved sample', { tone: 'success' });
      return;
    }
    const paid = e.target.closest('[data-paid]');
    if (paid) {
      st.status = st.status === 'paid' ? 'made' : 'paid';
      saveOwn(biz, st);
      paid.innerHTML = `${icon(st.status === 'paid' ? 'refresh' : 'check-circle')}<span>${st.status === 'paid' ? 'Mark as not paid' : 'Mark as paid'}</span>`;
      $('[data-status]').outerHTML = pillHTML();
      $('[data-total-k]').textContent = st.status === 'paid' ? 'Total paid' : 'Total due';
      renderPaper(); renderRecent();
      toast(st.status === 'paid' ? t('{id} marked as paid', { id: st.id }) : t('{id} is waiting on payment again', { id: st.id }), { tone: 'success', icon: 'check' });
      return;
    }
    if (e.target.closest('[data-peek]')) { business.setActive('sample'); return; }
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

  /* ---------------------------------------------------------------- downloads (item 140): real files, kept for Library */
  const fileFor = async s => ({ filename: invoiceFilename(s, biz), mime: 'application/pdf', data: await invoicePDF(s, { business: biz, accent }) });
  const keep = async (s, r) => {
    if (sample || !r || !r.blob) return;
    // this business's own invoice: keep it (Your invoices), remember its items, and add the file to Library
    if (s === st) { clearTimeout(saveT); saveT = 0; }
    const rec = saveOwn(biz, s); if (rec && s === st) { st.status = rec.status; st.made = rec.made; }
    const mem = store.get(K.items(biz), []), list = (Array.isArray(mem) ? mem : []).filter(x => x && x.desc);
    s.items.filter(i => i.desc).forEach(i => { const k = i.desc.toLowerCase(); const at = list.findIndex(x => x.desc.toLowerCase() === k); if (at >= 0) list.splice(at, 1); list.unshift({ desc: i.desc, price: i.price }); });
    store.set(K.items(biz), list.slice(0, 12));
    try {
      await addMade({ businessId: biz.id, kind: 'doc', title: `${s.type === 'quote' ? 'Quote' : 'Invoice'} ${s.id}${s.client.trim() ? ` · ${s.client.trim()}` : ''}`, ext: 'pdf', mime: 'application/pdf', thumb: thumbOf(s, biz, accent) }, r.blob);
    } catch (e) {}
    if (s === st) {
      // downloaded = kept: from now on this is a saved invoice (edits update it; Mark as paid is here)
      if (st.isNew && ownInvoices(biz).some(x => x.id === st.id)) {
        st.isNew = false; store.remove(K.draft(biz));
        $('.iv-type')?.setAttribute('hidden', ''); resetBtn.hidden = true;
        const pb = $('[data-paid]'); if (pb && st.type === 'invoice') pb.hidden = false;
      }
      $('[data-status]').outerHTML = pillHTML(); renderRecent();
    }
  };
  ctx.onCleanup(bindDownload(dlBtn, () => fileFor(st), { name: `${st.type === 'quote' ? 'Quote' : 'Invoice'} ${st.id}`, onSaved: r => keep(st, r) }));

  /* ---------------------------------------------------------------- Send on WhatsApp: explain the share sheet */
  function openWhatsApp() {
    const word = st.type === 'quote' ? 'quote' : 'invoice', who = st.client.trim() || 'your client', first = who.split(' ')[0];
    const snap = { ...st, items: st.items.map(x => ({ ...x })) };
    const pdf = invoicePDF(snap, { business: biz, accent });   // start making it now, so the share is instant
    pdf.catch(() => {});
    const msg = `Hi ${first}, here${curly("'s")} ${word} ${st.id} from ${biz.name}. ${st.type === 'quote' ? 'Quote total' : 'Total'} ${fmt(total(st.items))}${st.type === 'quote' || st.due === st.issued ? '' : `, due ${fmtDate(st.due)}`}. Thank you!`;
    const body = `
      <ol class="ivs__steps" role="list">
        <li><span class="ivs__n">1</span><div><strong>Tap Share the PDF.</strong><span>Your phone makes the PDF right here.</span></div></li>
        <li><span class="ivs__n">2</span><div><strong>Pick WhatsApp</strong><span>in your phone${curly("'s")} share sheet.</span></div></li>
        <li><span class="ivs__n">3</span><div><strong>${st.client.trim() ? keepAsWritten(t('Choose {name} and send.', { name: who }), [who]) : 'Choose your client and send.'}</strong><span>It goes from your phone, like a photo.</span></div></li>
      </ol>
      <div class="ivs__msg">
        <p class="label" id="ivs-msg-l">A message to send with it</p>
        <p class="ivs__bubble" aria-labelledby="ivs-msg-l" translate="no">${esc(msg)}</p>
        <button type="button" class="btn btn--solid btn--sm" data-copy>${icon('copy')}<span>Copy message</span></button>
      </div>
      <p class="small muted">We never send it from our servers. On a computer, the PDF downloads instead, so you can attach it in WhatsApp on the web or in an email.</p>`;
    const s = openSheet({ title: 'Send on WhatsApp', eyebrow: 'From your phone', body, size: 'md', className: 'ivs',
      foot: dlButton({ label: 'Share the PDF', variant: 'gold', size: 'lg', block: true }) });
    const unbind = bindDownload(s.foot.querySelector('.dl'), async () => ({ filename: invoiceFilename(st, biz), mime: 'application/pdf', data: await pdf, prefer: 'share', title: `${st.type === 'quote' ? 'Quote' : 'Invoice'} ${st.id}` }),
      { name: `${st.type === 'quote' ? 'Quote' : 'Invoice'} ${st.id}`, onSaved: r => keep(st, r) });
    s.body.querySelector('[data-copy]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(msg); toast('Message copied', { tone: 'success' }); }
      catch (e) { toast('Press and hold the message to copy it', { icon: 'info' }); }
    });
    s.closed.then(unbind);
  }

  /* ---------------------------------------------------------------- first paint + the one orchestrated moment */
  renderLines(); renderPaper(); renderCount(); renderRecent();
  const animate = !ctx.reduceMotion;
  if (animate) { stage.classList.add('is-pre'); shown = 0; totalEl.textContent = fmt(0); }
  if (askedFor && !(sample ? listedSample : own.some(x => x.id === askedFor.toUpperCase()))) toast(sample ? 'That one is not in the demo, so here is a new invoice.' : 'That one is not on this phone, so here is a new invoice.', { icon: 'info' });
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelector('.iv-hero').classList.add('is-in');
    if (!animate) return;
    stage.classList.remove('is-pre'); stage.classList.add('is-print');
    const tm = setTimeout(() => setTotal(total(st.items)), 420);
    ctx.onCleanup(() => clearTimeout(tm));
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
    const em = Math.max(...lines.map(s => cv.measureText(s).width / 100 + track * s.length));
    if (em > 1) h.style.setProperty('--em', (em * 1.04).toFixed(3));
  };
  run(); document.fonts?.load('800 40px Cinzel').then(run).catch(() => {});
}
