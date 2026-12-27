// #invoice · Quotes & Invoices (a Tools screen). Owned by the documents builder (round 2). Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/invoice.css (.v-invoice, and .ivs for its sheet).
//   #invoice              the sample salon: a draft Conroy started from the latest client visit (sample)
//                         any other business: a blank invoice from its profile (its name, contact and colour)
//   #invoice?id=INV-0042  a sample invoice or quote, or one of this business's own invoices; edits save on this phone
// Editable line items with live totals, a paper preview that "prints" in (the one orchestrated moment) and is drawn from
// the SAME document model and colours as the PDF (docModel + docTheme), an accent colour on the colour circle (the band
// recolours live under the finger), a real Download PDF (jsPDF, made on the phone, house document style) and
// "Send on WhatsApp". Exports invoiceState(), invoicePDF() and invoiceFilename() for Tools and Library.
//   #invoice?type=receipt a new Receipt (docs/CHANGES-2026-12-16.md D3.4): R-0001 upward per business (the real app's
//                         R- counter), "Received from", "Paid on", "Paid by" (Card through Whop, Cash, Bank transfer,
//                         Other), up to 40 lines, the PDF and a 1080 × 1350 PNG (receiptPNG), shared by WhatsApp, email or
//                         the device's share sheet (always from the person's own app). &buyer= prefills who paid.
//   …&from=money          the Back link returns to Money (js/app.js meta.backFrom)
// Invoices can carry "Let them pay online through Whop" (D3.5): a sample Whop pay link in the PDF's "How to pay".
// Receipts live in the same list ('mc-invoices-<id>'); the sample salon keeps its own there too (its two sample receipts
// are in js/money.js). js/money.js reads and writes receipts only through receiptDocs(), saveDoc() and nextDocId().
import { DEMO, jaToday, addDays, daysBetween, fmtDate, money, lineTotal, currencySign } from '../data.js';
import { makePDF, docTheme, slug, canvasToBlob, canShareFiles } from '../downloads.js';
import { store, esc, icon, dlButton, bindDownload, runDownload, openSheet, toast, announce, reduceMotion, keepAsWritten } from '../ui.js';
import * as business from '../business.js';
import { docStyle, GOLD } from '../house-style.js';
import { colorWheel } from '../color-wheel.js';
import { addMade } from '../made.js';
import { t } from '../i18n.js';
import { creditText, fitCredit, CREDIT_SITE } from '../credit.js';
import { WHOP, WHOP_FEE_TEXT } from '../data.js';
import { WHOP_LINE, whopReady, openGetPaid, sampleReceiptDocs } from '../money.js';

export const meta = { title: 'Quotes & Invoices' };

const SAMPLE_NOTE = 'Thank you for choosing us! Pay by cash or bank transfer.';
const DUE_DAYS = [0, 7, 14, 30];
const STATUS = { draft: ['Draft', ''], made: ['Downloaded', 'pill--gold'], sent: ['Sent', 'pill--warn'], paid: ['Paid', 'pill--success'], overdue: ['Overdue', 'pill--danger'], quote: ['Quote', 'pill--gold'], receipt: ['Receipt', 'pill--success'] };
const wordOf = type => (type === 'quote' ? 'Quote' : type === 'receipt' ? 'Receipt' : 'Invoice');
const PAID_BY = { whop: 'Card through Whop', cash: 'Cash', bank: 'Bank transfer', other: 'Other' };
const PAID_KEYS = Object.keys(PAID_BY);
const PAY_LINK = id => `https://${WHOP.sampleLinkHost}/pay/${id}`;          // a sample Whop pay link (reserved domain)
const curly = s => String(s).replace(/'/g, '’');
const total = items => items.reduce((s, it) => s + lineTotal(it), 0);
const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? Math.min(n, 99999999) : 0; };
const fmtN = n => new Intl.NumberFormat('en-JM', { maximumFractionDigits: 2 }).format(n || 0);
const longDate = iso => fmtDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });
const isSample = biz => business.isSample(biz);
const cur = biz => (biz.sample ? 'JMD' : biz.currency || 'JMD');                     // round 3: the business's country's currency
const curSign = biz => currencySign(cur(biz));
const fmtFor = biz => n => money(n, cur(biz));
/** A receipt keeps its own currency (US$ for card payments through Whop, or the business's); invoices and quotes use the business's. */
export const docCurrency = (st, biz = business.active()) => (st && st.type === 'receipt' && /^[A-Z]{3}$/.test(String(st.currency || '')) ? st.currency : cur(biz));
const fmtDoc = (st, biz) => n => money(n, docCurrency(st, biz));

/* ------------------------------------------------------------------ where things are kept (this phone) */
const K = {
  draft: b => (isSample(b) ? 'invoice-draft' : `invoice-draft-${b.id}`),
  list: b => `invoices-${b.id}`,                           // this business's own invoices (not the sample's)
  accent: b => `invoice-accent-${b.id}`,
  items: b => `invoice-items-${b.id}`,                     // things it has invoiced before (desc + last price)
  rdraft: b => `receipt-draft-${b.id}`,                    // a receipt being made (any business, the sample salon too)
};
const cleanItems = arr => (Array.isArray(arr) ? arr : []).filter(x => x && typeof x === 'object').slice(0, 40)
  .map(x => ({ desc: String(x.desc ?? '').slice(0, 120), qty: Math.max(1, Math.min(99, parseInt(x.qty, 10) || 1)), price: num(x.price) }));
const isoOK = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
function cleanOwn(s) {
  if (!s || typeof s !== 'object' || !/^(INV|QUO|R)-\d{4}$/.test(String(s.id))) return null;
  const receipt = String(s.id).startsWith('R-');
  const day = receipt && isoOK(s.paidOn) ? s.paidOn : s.issued;
  const issued = isoOK(day) ? day : jaToday();
  const base = { id: s.id, type: receipt ? 'receipt' : s.type === 'quote' ? 'quote' : 'invoice', client: String(s.client ?? '').slice(0, 80), issued,
    due: isoOK(s.due) ? s.due : addDays(issued, 7), status: s.status === 'paid' ? 'paid' : s.status === 'made' ? 'made' : 'draft',
    items: cleanItems(s.items), note: String(s.note ?? ''), made: s.made || null };
  if (base.type === 'invoice') base.payOnline = !!s.payOnline;
  if (!receipt) return base;
  // "Card through Whop" only with the Whop sales it was made from; with sales it is always "Card through Whop" (F5)
  const saleIds = (Array.isArray(s.saleIds) ? s.saleIds : []).map(String).filter(Boolean).slice(0, 40);
  const paidBy = saleIds.length ? 'whop' : PAID_KEYS.includes(s.paidBy) && s.paidBy !== 'whop' ? s.paidBy : s.paidBy === 'whop' ? 'other' : 'cash';
  return { ...base, due: issued, status: 'paid', currency: saleIds.length ? 'USD' : /^[A-Z]{3}$/.test(String(s.currency || '')) ? s.currency : null,
    paidBy, paidOn: issued, email: String(s.email ?? '').replace(/[\r\n]/g, '').trim().slice(0, 120),
    phone: String(s.phone ?? '').replace(/[\r\n]/g, '').trim().slice(0, 40), saleIds,
    by: s.by === 'conroy' ? 'conroy' : 'you' };
}
/** Everything kept in 'mc-invoices-<id>': invoices, quotes and receipts (the sample salon: its receipts made on this phone). */
function storedDocs(biz) {
  const v = store.get(K.list(biz), []);
  return (Array.isArray(v) ? v : []).map(cleanOwn).filter(Boolean).slice(0, 200);
}
/** This business's own invoices, quotes and receipts, newest first (the sample salon's are its sample set instead). */
export function ownInvoices(biz = business.active()) {
  if (isSample(biz)) return [];
  return storedDocs(biz);
}
/** This business's receipts: its own, and for the sample salon its two sample receipts too. */
export function receiptDocs(biz = business.active()) {
  const own = storedDocs(biz).filter(d => d.type === 'receipt');
  return isSample(biz) ? [...own, ...sampleReceiptDocs().filter(r => !own.some(o => o.id === r.id))] : own;
}
/** What a receipt made from Whop sales keeps for good: what was paid, by whom, when and how (F5). Only the note, the
 *  buyer's email and phone (to send it) can change; to change the rest, make a new receipt. */
export const isWhopSaleReceipt = d => !!(d && d.type === 'receipt' && Array.isArray(d.saleIds) && d.saleIds.length);
const SALE_LOCKED = ['client', 'items', 'currency', 'paidBy', 'paidOn', 'issued', 'due', 'saleIds'];
const keepLocked = (next, was) => (isWhopSaleReceipt(was) ? { ...next, ...Object.fromEntries(SALE_LOCKED.map(k => [k, was[k]])) } : next);
function saveOwn(biz, st) {
  const was = storedDocs(biz).find(x => x.id === st.id) || null;
  const list = storedDocs(biz).filter(x => x.id !== st.id);
  const rec = cleanOwn(keepLocked({ ...st, status: st.status === 'draft' ? 'made' : st.status, made: st.made || new Date().toISOString() }, was));
  if (!rec) return null;
  list.unshift(rec);
  return store.set(K.list(biz), list.slice(0, 200)) ? rec : null;
}
/** Keep a document (an invoice, quote or receipt) in this business's list. → the record as kept, or null */
export const saveDoc = (biz, doc) => saveOwn(biz, doc);
/** The accent colour of this business's documents (the colour circle), or its brand colour. */
export const accentFor = biz => store.get(K.accent(biz), null) || biz.colors?.brand || GOLD;

/* ------------------------------------------------------------------ state */
function nextId(type, biz, { withDraft = true } = {}) {
  const pre = type === 'quote' ? 'QUO' : type === 'receipt' ? 'R' : 'INV';
  const draftId = k => (withDraft ? (store.get(k, null) || {}).id || '' : '');
  const ids = type === 'receipt' ? [...receiptDocs(biz).map(i => i.id), draftId(K.rdraft(biz))]
    : isSample(biz) ? DEMO.invoices.map(i => i.id) : [...ownInvoices(biz).map(i => i.id), draftId(K.draft(biz))];
  const max = ids.filter(i => String(i).startsWith(pre + '-')).reduce((m, i) => Math.max(m, parseInt(String(i).slice(pre.length + 1), 10) || 0), 0);
  return `${pre}-${String(max + 1).padStart(4, '0')}`;
}
/** The next free number: 'INV-0004', 'QUO-0002', 'R-0003' (a receipt draft on this phone keeps its number). */
export const nextDocId = (type, biz = business.active(), o) => nextId(type, biz, o);
const asReceipt = (d, biz) => ({ ...d, type: 'receipt', due: d.issued, status: 'paid', currency: cur(biz), paidBy: 'cash', paidOn: d.issued, email: '', phone: '', saleIds: [] });
function recentClient() { return [...DEMO.clients].sort((a, b) => (a.last < b.last ? 1 : -1))[0]; }
function sampleDraft(type = 'invoice') {
  const c = recentClient(), today = jaToday(), sb = business.get('sample') || { sample: true, id: 'sample' };
  const svc = DEMO.services.find(s => s.name === c.service) || DEMO.services.find(s => s.name.startsWith(c.service)) || DEMO.services[0];
  const d = { id: nextId(type, sb), type, client: c.name, issued: today, due: addDays(today, 7), status: 'draft',
    items: [{ desc: svc.name, qty: 1, price: svc.price }], note: t(SAMPLE_NOTE), isNew: true, payOnline: type === 'invoice' };
  return type === 'receipt' ? { ...asReceipt(d, sb), note: t('Thank you for choosing us!') } : d;
}
function blankDraft(biz, type = 'invoice') {
  const today = jaToday();
  const d = { id: nextId(type, biz), type, client: '', issued: today, due: addDays(today, 7), status: 'draft', items: [],
    note: t('Thank you for choosing {name}.', { name: biz.name }), isNew: true, own: true, payOnline: false };
  return type === 'receipt' ? asReceipt(d, biz) : d;
}
/** A receipt being made: the one on this phone (its number kept, unless that number got used meanwhile), or a new one. */
function receiptDraft(biz, buyer = '') {
  const d = cleanOwn(store.get(K.rdraft(biz), null)), who = String(buyer || '').trim().slice(0, 80);
  if (d && d.type === 'receipt' && !(who && d.client && d.client.toLowerCase() !== who.toLowerCase())) {
    const st = { ...d, isNew: true, own: !isSample(biz), edited: true };
    if (receiptDocs(biz).some(x => x.id === st.id)) st.id = nextId('receipt', biz, { withDraft: false });
    if (who && !st.client) st.client = who;
    return st;
  }
  const fresh = isSample(biz) ? sampleDraft('receipt') : blankDraft(biz, 'receipt');
  if (d && d.type === 'receipt') fresh.id = nextId('receipt', biz, { withDraft: false });
  if (who) { fresh.client = who; if (isSample(biz)) fresh.items = []; }
  return fresh;
}
const sampleKey = st => (st.isNew ? 'invoice-draft' : `invoice-${st.id}`);
function restoreSample(base) {
  const s0 = store.get(sampleKey(base), null);
  if (!s0 || typeof s0 !== 'object' || !Array.isArray(s0.items)) return base;
  const s = isWhopSaleReceipt(base) ? { ...s0, client: base.client, items: base.items, paidBy: base.paidBy, currency: base.currency, paidOn: base.paidOn } : s0;   // F5
  const type = base.isNew && (s.type === 'quote' || s.type === 'invoice') ? s.type : base.type;
  const dueIn = DUE_DAYS.includes(s.dueIn) ? s.dueIn : null;
  return { ...base, type, id: base.isNew ? nextId(type, { sample: true, id: 'sample' }) : base.id, client: String(s.client ?? base.client).slice(0, 80),
    note: String(s.note ?? base.note), items: cleanItems(s.items), due: dueIn == null ? base.due : addDays(base.issued, dueIn),
    payOnline: s.payOnline == null ? base.payOnline : !!s.payOnline, edited: true,
    ...(base.type === 'receipt' ? { paidBy: PAID_KEYS.includes(s.paidBy) ? s.paidBy : base.paidBy, email: String(s.email ?? base.email ?? '').replace(/[\r\n]/g, '').slice(0, 120),
      phone: String(s.phone ?? base.phone ?? '').replace(/[\r\n]/g, '').slice(0, 40), currency: /^[A-Z]{3}$/.test(String(s.currency || '')) ? s.currency : base.currency,
      paidOn: isoOK(s.paidOn) ? s.paidOn : base.paidOn, issued: isoOK(s.paidOn) ? s.paidOn : base.issued, due: isoOK(s.paidOn) ? s.paidOn : base.due } : {}) };
}
/**
 * The invoice/quote for an id, or a fresh draft, for a business (default: the active one).
 * The sample salon: its sample invoices + edits saved on this phone. Any other business: its own invoices, or a blank draft.
 */
export function invoiceState(id = '', biz = business.active(), { type = '', buyer = '' } = {}) {
  const want = String(id).toUpperCase();
  if (/^R-\d{4}$/.test(want)) {
    const r = receiptDocs(biz).find(x => x.id === want);
    if (r) return r.sample ? restoreSample({ ...r, isNew: false }) : { ...r, isNew: false, own: true };
  }
  if (type === 'receipt' && !id) return receiptDraft(biz, buyer);
  if (isSample(biz)) {
    const inv = DEMO.invoices.find(i => i.id === want);
    if (!inv) return restoreSample(sampleDraft());
    return restoreSample({ id: inv.id, type: inv.status === 'quote' ? 'quote' : 'invoice', client: inv.client, issued: inv.issued, due: inv.due,
      status: inv.status, items: inv.items.map(x => ({ desc: x.desc, qty: x.qty, price: x.price })), note: t(SAMPLE_NOTE), isNew: false, payOnline: inv.status !== 'quote' });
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
  if (st.type === 'receipt') return 'receipt';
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
  const sample = isSample(biz), fmt = fmtDoc(st, biz), quote = st.type === 'quote', receipt = st.type === 'receipt';
  const items = st.items.filter(i => i.desc || i.price), sum = total(items), status = statusOf(st);
  const word = wordOf(st.type), client = st.client.trim(), c = findClient(client);
  const cb = contactBits(biz);
  const from = [biz.area, cb.phone, cb.email].filter(Boolean);
  const dueText = st.due === st.issued ? 'On receipt' : longDate(st.due);
  // in the app's language here: the PDF translates labels, never values (release check: "Cash" stayed English in Arabic)
  const paidBy = t(PAID_BY[st.paidBy] || PAID_BY.cash);
  const online = !receipt && !quote && !!st.payOnline;
  const payment = receipt
    ? { title: 'Payment', lines: [['Paid by', paidBy], ['Reference', st.id]], text: '' }
    : sample
      ? { title: 'How to pay', lines: [...(online ? [['Pay online', `${PAY_LINK(st.id)} (Sample)`]] : []), ['Pay by', 'Cash or bank transfer'], ...(cb.pay ? [] : [['Bank details', '[Owner to fill in: bank, branch and account number]']]), ['Reference', st.id]], text: cb.pay || '' }
      : { title: 'How to pay', lines: [...(online ? [['Pay online', `${PAY_LINK(st.id)} (Sample)`]] : []), ...(cb.pay ? [] : cb.phone ? [['Ask', cb.phone]] : []), ['Reference', st.id]], text: cb.pay || '', missing: !cb.pay && !online };
  const whop = (receipt && st.paidBy === 'whop' && isWhopSaleReceipt(st)) || online;     // "Payments by Whop" only with its sales (F5)
  // the ONE small credit, already in the app's language (js/credit.js; the owner, 27 December 2026): after the business's
  // own website when it has one; makePDF links the name, the picture and the preview write it
  const credit = creditText(), own = [whop ? 'Payments by Whop' : '', cb.web || ''].filter(Boolean);
  return {
    sample, word, quote, receipt, status, client, items, sum, whop, own, credit,
    title: client ? t('{word} for {name}', { word: t(word), name: client }) : word,      // the PDF title, translated whole (as the PNG's)
    badge: status === 'paid' || receipt ? { label: 'Paid', tone: 'success' } : status === 'overdue' ? { label: 'Overdue', tone: 'danger' } : null,
    from,
    parties: receipt
      ? [{ k: 'Received from', v: client || 'Client name', s: st.phone || (c ? c.phone : ''), ph: !client }, { k: 'Paid on', v: longDate(st.paidOn || st.issued) }, { k: 'Paid by', v: paidBy }]
      : [{ k: quote ? 'Prepared for' : 'Bill to', v: client || 'Client name', s: c ? c.phone : '', ph: !client },
        { k: 'Issued', v: longDate(st.issued) }, { k: quote ? 'Valid until' : 'Due', v: dueText }],
    rows: items.map(it => [it.desc || 'Item', String(it.qty), fmt(it.price), fmt(lineTotal(it))]),
    subtotal: fmt(sum),
    total: { label: quote ? 'Quote total' : receipt || status === 'paid' ? 'Total paid' : 'Total due', value: fmt(sum),
      sub: quote ? t('Valid until {date}', { date: longDate(st.due) }) : receipt || status === 'paid' ? 'Paid. Thank you!' : st.due === st.issued ? 'Due on receipt' : t('Due {date}', { date: longDate(st.due) }) },
    payment,
    note: st.note.trim(),
    footer: [...own, credit].join(' · '),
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
      m.whop ? { note: WHOP_LINE, title: 'Payments by Whop' } : null,
    ],
    footer: m.footer,
  });
}
export const invoiceFilename = (st, biz = business.active()) => `${slug(biz.name)}-${st.id.toLowerCase()}.pdf`;

/* ------------------------------------------------------------------ receipts: text, share links and a PNG picture */
/**
 * The receipt as plain text (WhatsApp, email, the share sheet). Names stay as typed; nothing here is HTML. Its last line
 * is the ONE small credit, "Created by MeetConroy.si" in the app's language (js/credit.js): a receipt reaches the customer
 * with it however it is sent. credit: false only where the receipt's own PDF or picture goes along with these words (the
 * share sheet with the file), so the customer still sees the credit once.
 */
export function receiptText(st, biz = business.active(), { credit = true } = {}) {
  const m = docModel(st, biz), fmt = fmtDoc(st, biz);
  const out = [t('Receipt {id} from {business}', { id: st.id, business: biz.name }), `${t('Received from')}: ${m.client || '-'}`,
    ...m.items.map(it => `${it.qty} × ${it.desc || t('Item')}: ${fmt(lineTotal(it))}`),
    `${t('Total paid')}: ${fmt(m.sum)}`, `${t('Paid by')}: ${t(PAID_BY[st.paidBy] || PAID_BY.cash)} · ${longDate(st.paidOn || st.issued)}`];
  if (st.paidBy === 'whop') out.push(t(WHOP_LINE));
  if (m.sample) out.push(t('Sample data'));
  if (credit) out.push(m.credit);
  return out.join('\n');
}
const SAFE_EMAIL = /^[^\s@<>()",;:?&=\\]+@[^\s@<>()",;:?&=\\]+\.[^\s@<>()",;:?&=\\]{2,}$/;
/** wa.me and mailto: links for a receipt: every part encoded, CR and LF never in the address or the subject. */
export function receiptLinks(st, biz = business.active()) {
  const text = receiptText(st, biz), digits = String(st.phone || '').replace(/\D/g, '');
  const subject = t('Receipt {id} from {business}', { id: st.id, business: biz.name }).replace(/[\r\n]+/g, ' ');
  const email = String(st.email || '').replace(/[\r\n]/g, '').trim();
  return {
    whatsapp: `https://wa.me/${digits.length >= 7 ? digits : ''}?text=${encodeURIComponent(text)}`,
    email: `mailto:${SAFE_EMAIL.test(email) ? encodeURIComponent(email).replace(/%40/g, '@') : ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
    text, subject,
  };
}
/** A 1080 × 1350 PNG of a receipt (or any document), drawn from the same model and colours as the PDF. → Blob */
export async function receiptPNG(st, biz = business.active(), { accent } = {}) {
  const m = docModel(st, biz), T = themeFor(biz, accent), fmt = fmtDoc(st, biz);
  const W = 1080, H = 1350, P = 72, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const SANS = 'Helvetica, Arial, "Noto Sans", sans-serif', SERIF = '"Times New Roman", Times, serif';
  const font = (w, px, fam = SANS) => { g.font = `${w} ${px}px ${fam}`; };
  const clip = (s, max) => { let x = String(s ?? ''); if (g.measureText(x).width <= max) return x; while (x.length > 1 && g.measureText(x + '…').width > max) x = x.slice(0, -1); return x + '…'; };
  const wrap = (s, max) => { const out = []; let cur = ''; String(s ?? '').split(/\s+/).forEach(w => { const n = cur ? `${cur} ${w}` : w; if (cur && g.measureText(n).width > max) { out.push(cur); cur = w; } else cur = n; }); if (cur) out.push(cur); return out; };
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, W, 0); T.sheen.forEach((s, i) => gr.addColorStop([0, .55, 1][i], s));
  g.fillStyle = gr; g.fillRect(0, 0, W, 230); g.fillStyle = T.rule; g.fillRect(0, 230, W, 5);
  g.fillStyle = T.onBand; font('bold', 46, SERIF); g.fillText(clip(String(biz.name || '').toUpperCase(), 600), P, 112);
  if (m.from.length) { g.fillStyle = T.onBandSoft; font('normal', 25); g.fillText(clip(m.from.join('  ·  '), 600), P, 160); }
  g.textAlign = 'right'; g.fillStyle = T.onBand; font('bold', 26); g.fillText(t(m.word).toUpperCase(), W - P, 104);
  font('bold', 40); g.fillText(st.id, W - P, 154); g.textAlign = 'left';
  let y = 318;
  g.fillStyle = '#16151C'; font('bold', 48); g.fillText(clip(m.client ? t('{word} for {name}', { word: t(m.word), name: m.client }) : t(m.word), 700), P, y);
  if (m.badge) { font('bold', 26); const bw = g.measureText(t(m.badge.label)).width + 40; g.fillStyle = '#E3F3EA'; g.fillRect(W - P - bw, y - 36, bw, 48); g.fillStyle = '#1C6B45'; g.textAlign = 'center'; g.fillText(t(m.badge.label), W - P - bw / 2, y - 3); g.textAlign = 'left'; }
  if (m.sample) { y += 46; g.fillStyle = '#8A6A1F'; font('bold', 22); g.fillText(t('Sample data').toUpperCase(), P, y); }
  y += 70;
  const colW = (W - P * 2) / 3;
  m.parties.forEach((p, i) => {
    const x = P + i * colW;
    g.fillStyle = '#6B6872'; font('bold', 20); g.fillText(clip(t(p.k).toUpperCase(), colW - 24), x, y);
    g.fillStyle = '#16151C'; font('normal', 30); g.fillText(clip(p.ph ? t('Client') : (i === 2 && m.receipt ? t(p.v) : p.v), colW - 24), x, y + 42);
  });
  y += 100; g.fillStyle = '#E4E1DA'; g.fillRect(P, y, W - P * 2, 2); y += 46;
  const rows = m.items, room = Math.max(1, Math.floor((H - 470 - y) / 58)), shown = rows.length > room ? rows.slice(0, room - 1) : rows;
  shown.forEach(it => {
    g.fillStyle = '#16151C'; font('normal', 30); g.fillText(clip(`${it.qty} × ${it.desc || t('Item')}`, W - P * 2 - 260), P, y);
    g.textAlign = 'right'; font('bold', 30); g.fillText(fmt(lineTotal(it)), W - P, y); g.textAlign = 'left';
    y += 58;
  });
  if (shown.length < rows.length) { g.fillStyle = '#6B6872'; font('normal', 26); g.fillText(t('{n} more lines are in the PDF.', { n: rows.length - shown.length }), P, y); y += 58; }
  y += 10;
  g.fillStyle = T.soft; g.fillRect(P, y, W - P * 2, 130); g.fillStyle = T.band; g.fillRect(P, y, 8, 130);
  g.fillStyle = '#16151C'; font('bold', 26); g.fillText(t(m.total.label).toUpperCase(), P + 40, y + 56);
  g.fillStyle = '#6B6872'; font('normal', 24); g.fillText(clip(t(m.total.sub), 420), P + 40, y + 96);
  g.textAlign = 'right'; g.fillStyle = '#16151C'; font('bold', 56); g.fillText(m.total.value, W - P - 32, y + 86); g.textAlign = 'left';
  y += 190;
  g.fillStyle = '#6B6872'; font('normal', 26);
  m.payment.lines.forEach(([k, v]) => { g.fillText(clip(`${t(k)}: ${k === 'Paid by' ? t(v) : v}`, W - P * 2), P, y); y += 40; });
  if (m.whop) { y += 10; font('normal', 22); wrap(t(WHOP_LINE), W - P * 2).slice(0, 3).forEach(l => { g.fillText(l, P, y); y += 32; }); }
  g.fillStyle = '#E4E1DA'; g.fillRect(P, H - 96, W - P * 2, 2);
  // the footer (#6B6872 on white: 5.46:1, as the picture's other quiet words): the credit whole at its end, only the
  // business's own part cut short with "…" (a long website with Whop), its words in the app's language
  g.fillStyle = '#6B6872'; font('normal', 22); g.fillText(receiptFooter(m, s => g.measureText(s).width, W - P * 2), P, H - 56);
  return canvasToBlob(c, 'image/png');
}
/**
 * The receipt picture's footer line, as receiptPNG draws it: "Payments by Whop" (in the app's language) and the
 * business's website, then the credit, which is never cut (js/credit.js fitCredit). measure: the canvas's own widths.
 */
export function receiptFooter(m, measure, max) {
  const own = m.own.map(p => (p === 'Payments by Whop' ? t('Payments by Whop') : p)).join(' · ');
  return fitCredit(own, m.credit, measure, max);
}

/** A small picture of the document for Library ("Made on this device"). */
function thumbOf(st, biz, accent) {
  try {
    const T = themeFor(biz, accent), c = document.createElement('canvas'); c.width = 240; c.height = 320;
    const g = c.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 240, 320);
    const gr = g.createLinearGradient(0, 0, 240, 0); T.sheen.forEach((s, i) => gr.addColorStop([0, .55, 1][i], s));
    g.fillStyle = gr; g.fillRect(0, 0, 240, 52); g.fillStyle = T.rule; g.fillRect(0, 52, 240, 2);
    g.fillStyle = T.onBand; g.font = 'bold 13px "Times New Roman", serif'; g.fillText(String(biz.name).toUpperCase().slice(0, 22), 18, 32);
    g.fillStyle = '#16151C'; g.font = 'bold 18px Helvetica, Arial, sans-serif'; g.fillText(wordOf(st.type), 18, 88);
    g.fillStyle = '#E4E1DA'; for (let i = 0; i < 4; i++) g.fillRect(18, 120 + i * 26, 204, 1);
    g.fillStyle = '#CFC9BE'; for (let i = 0; i < 3; i++) g.fillRect(18, 104 + i * 26, 90 + (i * 37) % 60, 6);
    g.fillStyle = T.soft; g.fillRect(110, 220, 112, 46); g.fillStyle = T.band; g.fillRect(110, 220, 3, 46);
    g.fillStyle = '#16151C'; g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.textAlign = 'right'; g.fillText(fmtDoc(st, biz)(total(st.items)), 214, 250);
    return c.toDataURL('image/jpeg', .82);
  } catch (e) { return undefined; }
}

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const biz = ctx.biz || business.active(), sample = isSample(biz), today = jaToday(), fmt = n => fmtDoc(st, biz)(n);
  const qType = ctx.params.get('type'), fromMoney = ctx.params.get('from') === 'money', fromQ = fromMoney ? '&from=money' : '';
  let st = invoiceState(ctx.params.get('id') || '', biz, { type: qType === 'receipt' ? 'receipt' : '', buyer: ctx.params.get('buyer') || '' });
  if (st.isNew && st.type !== 'receipt' && (qType === 'quote' || qType === 'invoice') && st.type !== qType) { st.type = qType; st.id = nextId(qType, biz); }
  if (st.isNew && st.type === 'invoice' && ctx.params.get('pay') === 'whop' && whopReady(biz.id)) st.payOnline = true;   // Money's "Invoice with a Whop pay link"
  const R = st.type === 'receipt';
  // a receipt made from Whop sales: what was paid, by whom, when and how stay as they were (fix batch 1, F5)
  const locked = R && isWhopSaleReceipt(st);
  const ro = locked ? ' readonly aria-readonly="true"' : '';
  let accent = accentFor(biz);
  const from = sample && st.isNew ? recentClient() : null;
  const listedSample = sample && (DEMO.invoices.find(i => i.id === st.id) || receiptDocs(biz).find(i => i.id === st.id));
  const own = ownInvoices(biz);
  const askedFor = ctx.params.get('id');
  const signOf = () => (docCurrency(st, biz) === 'USD' && cur(biz) !== 'USD' ? 'US$' : currencySign(docCurrency(st, biz)));
  let shown = total(st.items);                  // the number the bar currently shows (tweened)
  const sampleThere = !sample && !!business.get('sample');

  const ago = iso => { const n = daysBetween(iso, today); return n === 0 ? 'today' : n === 1 ? 'yesterday' : n > 1 ? `${n} days ago` : fmtDate(iso); };
  const pillHTML = () => { const [w, c] = STATUS[statusOf(st)] || STATUS.draft; return `<span class="pill ${c}" data-status>${w}</span>`; };
  const late = statusOf(st) === 'overdue' ? daysBetween(st.due, today) : 0;
  const nudge = R
    ? (st.isNew && !st.edited ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>${sample ? t('A receipt shows what they paid (sample). Add each thing they bought, then download it or send it from your phone.') : t('A receipt shows what they paid. Add each thing they bought, then download it or send it from your phone.')}</p></div>` : '')
    : sample
    ? (st.isNew
      ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>${keepAsWritten(t('I started this from {name}’s visit {when} (sample). Change anything you like.', { name: from.name, when: t(ago(from.last)) }), [from.name])}</p></div>`
      : late > 0
        ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>This one is <strong class="tnum">${late} day${late === 1 ? '' : 's'}</strong> past due. Ask Conroy, and he’ll write a friendly reminder for it.</p><a class="btn btn--neural btn--sm iv-nudge__go" href="#conroy"><span class="neural-text">Ask Conroy</span></a></div>`
        : '')
    : (st.isNew && !st.edited
      ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>Here${curly("'s")} a clean invoice with your business on it. Who is it for, and what did you do?</p></div>`
      : late > 0 ? `<div class="iv-nudge"><conroy-mark size="38" static></conroy-mark><p>This one is <strong class="tnum">${late} day${late === 1 ? '' : 's'}</strong> past due. Ask Conroy, and he’ll write a friendly reminder for it.</p><a class="btn btn--neural btn--sm iv-nudge__go" href="#conroy"><span class="neural-text">Ask Conroy</span></a></div>` : '');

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
        <h2 class="iv-ed__h" id="iv-ed-h"><span data-type-word>${wordOf(st.type)}</span> <span class="tnum" data-id translate="no">${esc(st.id)}</span></h2>
        ${pillHTML()}
      </div>
      ${nudge}
      ${st.isNew ? `<div class="seg iv-type" role="group" aria-label="Make a">
        <button type="button" data-type="invoice" aria-pressed="${st.type === 'invoice'}">${icon('receipt', { size: 18 })}Invoice</button>
        <button type="button" data-type="quote" aria-pressed="${st.type === 'quote'}">${icon('file', { size: 18 })}Quote</button>
        <button type="button" data-type="receipt" aria-pressed="${st.type === 'receipt'}">${icon('check-circle', { size: 18 })}Receipt</button></div>` : ''}
      <div class="iv-ed__grid">
        <div class="field">
          <label class="label" for="iv-client">${R ? 'Received from' : 'Client'}</label>
          <div class="input-wrap">${icon('user')}<input class="input" id="iv-client" list="iv-clients" autocomplete="off" maxlength="80" value="${esc(st.client)}" placeholder="${R ? 'Who paid you?' : 'Who is it for?'}" translate="no"${ro}></div>
          <datalist id="iv-clients">${clientNames.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>
        </div>
        ${R ? `<div class="field">
          <label class="label" for="iv-paidon">Paid on</label>
          <input class="input iv-paidon" id="iv-paidon" type="date" max="${today}" value="${esc(st.paidOn || st.issued)}"${ro}>
        </div>` : `<div class="field">
          <span class="label" id="iv-due-l" data-due-label>${st.type === 'quote' ? 'Valid for' : 'Due'}</span>
          <div class="chips iv-due" role="radiogroup" aria-labelledby="iv-due-l">
            ${DUE_DAYS.map(d => `<button type="button" class="chip" role="radio" data-due="${d}" aria-checked="${dueIn(st) === d}" tabindex="${dueIn(st) === d ? 0 : -1}">${d === 0 ? 'On receipt' : `${d} days`}</button>`).join('')}
          </div>
        </div>`}
      </div>
      ${R ? `<div class="iv-rcpt">
        <div class="field">
          <span class="label" id="iv-paidby-l">Paid by</span>
          <div class="chips iv-paidby" role="radiogroup" aria-labelledby="iv-paidby-l">
            ${PAID_KEYS.map(k => `<button type="button" class="chip" role="radio" data-paidby="${k}" aria-checked="${st.paidBy === k}" tabindex="${st.paidBy === k ? 0 : -1}"${(locked ? k !== 'whop' : k === 'whop') ? ' disabled' : ''}>${k === 'whop' ? icon('card', { size: 16 }) : ''}${PAID_BY[k]}</button>`).join('')}
          </div>
          ${locked ? '' : `<p class="hint">${esc(t('Card through Whop is set on a receipt made from a Whop sale in Money.'))}</p>`}
        </div>
        ${cur(biz) !== 'USD' ? `<div class="field">
          <span class="label" id="iv-cur-l">Currency</span>
          <div class="seg iv-cur" role="radiogroup" aria-labelledby="iv-cur-l">
            <button type="button" role="radio" data-cur="${cur(biz)}" aria-checked="${docCurrency(st, biz) !== 'USD'}"${st.paidBy === 'whop' ? ' disabled' : ''}><bdi>${esc(curSign(biz))}</bdi> ${cur(biz)}</button>
            <button type="button" role="radio" data-cur="USD" aria-checked="${docCurrency(st, biz) === 'USD'}"${locked ? ' disabled' : ''}><bdi>US$</bdi> USD</button>
          </div>
          <p class="hint" data-cur-hint ${st.paidBy === 'whop' ? '' : 'hidden'}>Card payments through Whop are in US dollars.</p>
        </div>` : ''}
        <div class="iv-me__grid">
          <div class="field"><label class="label" for="iv-r-email">Their email <span class="muted">(optional)</span></label><input class="input" id="iv-r-email" type="email" inputmode="email" autocomplete="off" maxlength="120" value="${esc(st.email || '')}" translate="no"></div>
          <div class="field"><label class="label" for="iv-r-phone">Their phone or WhatsApp <span class="muted">(optional)</span></label><input class="input" id="iv-r-phone" inputmode="tel" autocomplete="off" maxlength="40" value="${esc(st.phone || '')}" translate="no"></div>
        </div>
        <p class="hint">Used only to send it from your phone.</p>
      </div>` : ''}

      <div class="iv-items">
        <div class="iv-items__head"><h3 class="iv-h">${R ? 'What they paid for' : 'What you did'}</h3><span class="small muted tnum" data-count></span></div>
        ${locked ? `<p class="iv-locked">${icon('lock', { size: 16 })}<span>${esc(t('This receipt is for a Whop sale, so what was paid stays as it was.'))}</span>
          <a class="btn btn--quiet btn--sm" href="#invoice?new=${Date.now().toString(36)}&type=receipt${fromQ}" data-new-receipt>${icon('plus')}<span>${esc(t('Make a new receipt'))}</span></a></p>` : ''}
        <ol class="iv-lines" role="list"></ol>
        <div class="iv-add"${locked ? ' hidden' : ''}>
          <p class="label" id="iv-add-l">${sample ? 'Add a service <span class="muted">· sample prices</span>' : 'Add an item <span class="muted">· from what you told me</span>'}</p>
          <div class="chips chips--scroll iv-add__chips" role="group" aria-labelledby="iv-add-l">
            ${chipsHTML()}
            <button type="button" class="chip" data-add="blank">${icon('edit')}Something else</button>
          </div>
        </div>
      </div>

      ${R ? '' : `<div class="iv-whop" data-whop-row ${st.type === 'invoice' ? '' : 'hidden'}>
        <div class="toggle-row">
          <div><span class="label iv-whop__l" id="iv-whop-l">Let them pay online through Whop</span>${sample ? ' <span class="pill pill--caps">Sample</span>' : ''}
            <p class="hint" id="iv-whop-s" data-whop-note ${st.payOnline ? '' : 'hidden'}><span>Paid through Whop. Meet Conroy's fee is 3% of what is paid.</span> <span>${esc(t("Whop's processing fee: {fee}.", { fee: WHOP_FEE_TEXT }))}</span> <span>${esc(t('Whop sets this fee and can change it.'))}</span></p></div>
          <button type="button" class="switch" role="switch" aria-checked="${!!st.payOnline}" aria-labelledby="iv-whop-l" aria-describedby="iv-whop-s" data-payonline><span class="switch__track"></span></button>
        </div>
      </div>`}
      <div class="field">
        <label class="label" for="iv-note">Note to your client</label>
        <textarea class="textarea iv-note" id="iv-note" rows="2" translate="no">${esc(st.note)}</textarea>
      </div>

      <details class="iv-me">
        <summary class="iv-me__sum"><span class="icon-tile">${icon('user')}</span><span class="iv-me__t"><strong>Your details on the ${st.type === 'quote' ? 'quote' : R ? 'receipt' : 'invoice'}</strong><span class="small muted">Phone, email and how clients pay you</span></span>${icon('chevron-down', { cls: 'iv-me__chev' })}</summary>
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
        <button class="btn btn--quiet btn--sm" type="button" data-reset ${st.edited && (st.isNew || (sample && !st.own)) ? '' : 'hidden'}>${icon('refresh')}${st.isNew ? 'Start over' : 'Undo my changes'}</button>
        ${!sample ? `<button class="btn btn--quiet btn--sm" type="button" data-paid ${!st.isNew && st.type === 'invoice' ? '' : 'hidden'}>${icon(st.status === 'paid' ? 'refresh' : 'check-circle')}<span>${st.status === 'paid' ? 'Mark as not paid' : 'Mark as paid'}</span></button>` : ''}
      </div>
    </section>

    <div class="iv-side">
      <section class="iv-preview" aria-labelledby="iv-pv-h">
        <div class="iv-preview__head">
          <div class="iv-preview__t"><h2 class="eyebrow" id="iv-pv-h">The PDF</h2><span class="small muted">What <bdi data-who translate="no">${esc(st.client.split(' ')[0] || 'your client')}</bdi> gets</span></div>
          <span class="iv-accent" data-accent></span>
        </div>
        <div class="iv-stage"><figure class="pp" role="img"></figure></div>
      </section>
      <div class="iv-actions">
        <div class="iv-actions__total"><span class="iv-actions__k" data-total-k>${st.type === 'quote' ? 'Quote total' : R || st.status === 'paid' ? 'Total paid' : 'Total due'}</span><span class="iv-actions__n tnum" data-total>${fmt(shown)}</span></div>
        <span class="iv-dl">${dlButton({ label: 'Download PDF', variant: 'gold' })}</span>
      </div>
      <div class="iv-send">
        ${R ? `<span class="iv-png">${dlButton({ label: 'Download image', format: 'PNG', variant: 'ghost', block: true, name: `Receipt ${st.id} image` })}</span>
        <div class="iv-rshare" role="group" aria-label="Send the receipt">
          <button class="btn btn--ghost btn--sm iv-wa" type="button">${icon('message-share')}<span>WhatsApp</span></button>
          <button class="btn btn--ghost btn--sm" type="button" data-r-mail>${icon('mail')}<span>Email</span></button>
          ${canShareFiles() ? `<button class="btn btn--ghost btn--sm" type="button" data-r-share>${icon('share')}<span>Share</span></button>` : ''}
        </div>` : `<button class="btn btn--ghost btn--block iv-wa" type="button">${icon('message-share')}<span>Send on WhatsApp</span></button>`}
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
        <input class="input iv-line__desc" id="iv-d${i}" data-k="desc" value="${esc(it.desc)}" maxlength="120" placeholder="What you did" autocomplete="off" translate="no"${ro}>
        ${locked ? '' : `<button type="button" class="btn btn--icon btn--quiet iv-line__rm" data-rm aria-label="${esc(`Remove item ${i + 1}${it.desc ? `, ${it.desc}` : ''}`)}">${icon('trash')}</button>`}
      </div>
      <div class="iv-line__row">
        <div class="iv-qty" role="group" aria-label="How many, item ${i + 1}">
          <button type="button" class="iv-qty__b" data-q="-1" aria-label="One less" ${it.qty <= 1 || locked ? 'disabled' : ''}>${icon('minus')}</button>
          <output class="iv-qty__n tnum">${it.qty}</output>
          <button type="button" class="iv-qty__b" data-q="1" aria-label="One more" ${it.qty >= 99 || locked ? 'disabled' : ''}>${icon('plus')}</button>
        </div>
        <span class="iv-line__x" aria-hidden="true">${icon('close', { size: 14 })}</span>
        <div class="iv-price">
          <span class="iv-price__cur" aria-hidden="true">${esc(signOf())}</span>
          <label class="sr-only" for="iv-p${i}">Price for item ${i + 1}, in ${esc(signOf())}</label>
          <input class="input input--num" id="iv-p${i}" data-k="price" inputmode="decimal" autocomplete="off" value="${it.price ? fmtN(it.price) : ''}" placeholder="0"${ro}>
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
        <td class="pp__desc" translate="no">${esc(it.desc) ? `<bdi>${esc(it.desc)}</bdi>` : '<span class="pp__ph">Item</span>'}</td><td class="pp__qty tnum">${it.qty}</td>
        <td class="pp__price tnum">${fmt(it.price)}</td><td class="pp__amt tnum">${fmt(lineTotal(it))}</td></tr>`).join('')
      : `<tr><td class="pp__desc" colspan="4"><span class="pp__ph">Add what you did</span></td></tr>`;
    const pay = m.payment;
    return `
      <div class="pp__band">
        <svg class="pp__rings" viewBox="0 0 280 120" preserveAspectRatio="xMaxYMin slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width=".7">${[46, 82, 118, 154, 190].map(r => `<circle cx="210" cy="10" r="${r}"/>`).join('')}</g><circle cx="210" cy="10" r="3" fill="currentColor"/></svg>
        <div class="pp__brand"><span class="pp__mono" translate="no">${esc(mono)}</span>
          <div class="pp__who"><p class="pp__biz" translate="no"><bdi>${esc(biz.name)}</bdi></p>${m.from.length ? `<p class="pp__from" translate="no">${m.from.map(f => `<span><bdi>${esc(f)}</bdi></span>`).join('<span class="pp__dot">·</span>')}</p>` : ''}</div></div>
        <div class="pp__doc"><p class="pp__kind">${m.word}</p><p class="pp__no tnum" translate="no">${esc(st.id)}</p></div>
      </div>
      <div class="pp__body">
        <div class="pp__titlerow"><p class="pp__title">${m.client ? `${m.word} for <bdi translate="no">${esc(m.client)}</bdi>` : m.word}</p>${m.badge ? `<span class="pp__badge pp__badge--${m.badge.tone}">${m.badge.label}</span>` : ''}</div>
        ${sample ? '<p class="pp__chips"><span class="pp__chip pp__chip--sample">Sample data</span></p>' : ''}
        <div class="pp__parties">${m.parties.map(p => `<div><p class="pp__k">${p.k}</p><p class="pp__v${p.ph ? ' pp__ph' : ''}"${p.k === 'Bill to' || p.k === 'Prepared for' || p.k === 'Received from' ? ' translate="no"' : ''}><bdi>${esc(p.v)}</bdi></p>${p.s ? `<p class="pp__s tnum">${esc(p.s)}</p>` : ''}</div>`).join('')}</div>
        <table class="pp__table">
          <thead><tr><th>Item</th><th class="pp__qty">Qty</th><th class="pp__price">Price</th><th class="pp__amt">Amount</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="pp__summary">
          <div class="pp__pay">
            <p class="pp__k">${esc(pay.title)}</p>
            ${pay.lines.map(([k, v]) => `<div class="pp__payrow"><span>${esc(k)}</span><strong${k === 'Reference' || k === 'Ask' || k === 'Pay online' ? ' translate="no"' : ''}>${esc(v)}</strong></div>`).join('')}
            ${pay.text ? `<p class="pp__paytext" translate="no">${esc(pay.text)}</p>` : pay.missing ? '<p class="pp__paytext pp__ph">Add how clients pay you, under Your details.</p>' : ''}
          </div>
          <div class="pp__totals">
            <div class="pp__row"><span>Subtotal</span><span class="tnum">${m.subtotal}</span></div>
            <div class="pp__card"><div class="pp__cardk"><p class="pp__cardl">${m.total.label}</p><p class="pp__cards">${esc(m.total.sub)}</p></div><p class="pp__grand tnum">${m.total.value}</p></div>
          </div>
        </div>
        ${m.note ? `<p class="pp__note" translate="no" dir="auto">${esc(m.note)}</p>` : ''}
        ${m.whop ? `<p class="pp__note pp__note--whop">${esc(WHOP_LINE)}</p>` : ''}
        <footer class="pp__foot">${sample ? '<span class="pp__footsample">Sample data</span>' : ''}<span class="pp__footl"><span class="pp__footw">${[...m.own, m.credit].map(x => `<span${x.includes(CREDIT_SITE) ? ' class="pp__credit" translate="no"' : x === 'Payments by Whop' ? '' : ' class="pp__web" translate="no"'}>${esc(x)}</span>`).join('')}</span></span><span class="pp__pg tnum">Page 1 of ${pages()}</span></footer>
      </div>`;
  }
  function renderPaper(flash = -1) {
    paper.innerHTML = paperHTML(flash);
    const word = st.type === 'quote' ? t('quote') : R ? t('receipt') : t('invoice');
    paper.setAttribute('aria-label', t('Preview of {word} {id} for {who}: {n} items, total {sum}.', { word, id: st.id, who: st.client.trim() || t('your client'), n: st.items.length, sum: fmt(total(st.items)) }));
  }
  function renderCount() {
    const n = st.items.length;
    $('[data-count]').textContent = `${n} item${n === 1 ? '' : 's'}`;
    dlBtn.disabled = n === 0; $('.iv-wa').disabled = n === 0;
    root.querySelectorAll('.iv-png .dl, [data-r-mail], [data-r-share]').forEach(b => { b.disabled = n === 0; });
  }
  function renderRecent() {
    const sec = $('.iv-recent');
    const money1 = s => fmtDoc(s, biz)(total(s.items));
    if (sample) {
      const rs = receiptDocs(biz).map(r => (r.id === st.id ? st : r)).sort((a, b) => (a.id < b.id ? 1 : -1));
      sec.innerHTML = `<div class="section-head">
          <div class="section-head__text"><p class="eyebrow">Recent · sample</p><h2 id="iv-rec-h">Your invoices, quotes &amp; receipts</h2></div>
          ${st.isNew ? '' : `<a class="btn btn--quiet btn--sm" href="#invoice${fromQ ? `?${fromQ.slice(1)}` : ''}">${icon('plus')}New invoice</a>`}
        </div>
        <ul class="list iv-rec" role="list">${rs.map(r => {
          const s = r.sample ? invoiceState(r.id, biz) : r, [w, c] = STATUS.receipt;
          return recRow(r.id, s.client, [r.id, money1(s), ago(s.paidOn || s.issued)], w, c, r.id === st.id, 'receipt');
        }).join('')}${DEMO.invoices.map(inv => {
          const s = inv.id === st.id ? st : invoiceState(inv.id, biz), [w, c] = STATUS[statusOf(s)] || STATUS.draft, on = inv.id === st.id;
          return recRow(inv.id, s.client, [inv.id, money1(s), ago(inv.issued)], w, c, on, inv.status === 'quote' ? 'quote' : 'invoice');
        }).join('')}</ul>`;
    } else {
      const list = ownInvoices(biz);
      const showNew = !st.isNew || list.some(x => x.id === st.id);
      sec.innerHTML = `<div class="section-head">
          <div class="section-head__text"><p class="eyebrow">On this phone</p><h2 id="iv-rec-h">Your invoices, quotes &amp; receipts</h2></div>
          ${showNew ? `<a class="btn btn--quiet btn--sm" href="#invoice?new=${Date.now().toString(36)}${fromQ}">${icon('plus')}New invoice</a>` : ''}
        </div>
        ${list.length ? `<ul class="list iv-rec" role="list">${list.map(s => {
          const [w, c] = STATUS[statusOf(s)] || STATUS.draft;
          return recRow(s.id, s.client || 'No client yet', [s.id, money1(s), ago(s.issued)], w, c, s.id === st.id, s.type);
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
      ctx.onCleanup(bindDownload(slot.querySelector('.dl'), () => fileFor(id === st.id ? st : invoiceState(id, biz)), { name: `${wordOf(id.startsWith('QUO') ? 'quote' : id.startsWith('R-') ? 'receipt' : 'invoice')} ${id}` }));
    });
  }
  function recRow(id, client, sub, w, c, on, type) {
    const quote = type === 'quote';
    return `<li class="iv-rec__item${on ? ' is-on' : ''}">
      <a class="list-row" href="#invoice?id=${esc(id)}${fromQ}"${on ? ' aria-current="page"' : ''}>
        <span class="icon-tile">${icon(quote ? 'file' : type === 'receipt' ? 'check-circle' : 'receipt')}</span>
        <span class="list-row__body"><span class="list-row__title" translate="no"><bdi>${esc(client)}</bdi></span>
          <span class="list-row__sub tnum">${sub.map(x => `<span>${esc(x)}</span>`).join(' · ')}</span></span>
        <span class="list-row__trail"><span class="pill ${c}">${w}</span></span>
      </a>
      <span class="iv-rec__dl" data-rec="${esc(id)}">${dlButton({ variant: 'icon', name: `${wordOf(type)} ${id}`, format: 'PDF' })}</span>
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
    const rFields = { paidBy: st.paidBy, email: st.email, phone: st.phone, currency: st.currency, paidOn: st.paidOn };
    if (R && st.isNew) ok = store.set(K.rdraft(biz), { id: st.id, type: 'receipt', client: st.client, issued: st.paidOn, note: st.note, items: st.items, saleIds: st.saleIds || [], ...rFields });
    else if (R && !st.sample) ok = !!saveOwn(biz, st);
    else if (sample) ok = store.set(sampleKey(st), { type: st.type, client: st.client, note: st.note, items: st.items, dueIn: dueIn(st), payOnline: !!st.payOnline, ...(R ? rFields : {}) });
    else if (st.isNew && !ownInvoices(biz).some(x => x.id === st.id)) ok = store.set(K.draft(biz), { id: st.id, type: st.type, client: st.client, issued: st.issued, due: st.due, note: st.note, items: st.items, payOnline: !!st.payOnline });
    else ok = !!saveOwn(biz, st);
    saved.classList.remove('is-on'); void saved.offsetWidth; saved.classList.add('is-on');
    saved.querySelector('span').textContent = ok ? 'Saved on this phone' : 'Could not save on this phone';
    if (st.isNew || (sample && !st.own)) resetBtn.hidden = false;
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
    if (locked && (el.id === 'iv-client' || el.id === 'iv-paidon' || el.dataset?.k)) return;     // F5: never changes
    if (el.id === 'iv-client') { st.client = el.value; changed(); return; }
    if (el.id === 'iv-note') { st.note = el.value; changed(); return; }
    if (el.id === 'iv-r-email') { st.email = el.value.replace(/[\r\n]/g, '').trim(); changed(); return; }
    if (el.id === 'iv-r-phone') { st.phone = el.value.replace(/[\r\n]/g, '').trim(); changed(); return; }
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
  root.addEventListener('change', e => {
    if (e.target.id !== 'iv-paidon' || locked) return;
    const v = e.target.value;
    if (!isoOK(v) || v > today) { e.target.value = st.paidOn; toast('Pick the day they paid (today or before).', { icon: 'info' }); return; }
    st.paidOn = st.issued = st.due = v; changed();
  }, sig);
  root.addEventListener('focusin', e => {          // amount fields: the plain number, selected, so typing replaces it
    const el = e.target; if (el.dataset?.k !== 'price') return;
    const it = st.items[+el.closest('.iv-line').dataset.i], raw = it && it.price ? String(it.price) : '';
    if (el.value !== raw) el.value = raw;
    try { el.select(); } catch (err) {}
  }, sig);
  root.addEventListener('focusout', e => { if (e.target.dataset?.k === 'price') { const it = st.items[+e.target.closest('.iv-line').dataset.i]; if (it) e.target.value = it.price ? fmtN(it.price) : ''; } }, sig);

  root.addEventListener('click', e => {
    if (locked && e.target.closest('[data-q], [data-rm], [data-add], [data-cur]')) return;      // F5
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
    const pb = e.target.closest('[data-paidby]');
    if (pb) { pickPaidBy(pb); return; }
    const cu = e.target.closest('[data-cur]');
    if (cu && !cu.disabled) { setCurrency(cu.dataset.cur); return; }
    if (e.target.closest('[data-payonline]')) { togglePayOnline(); return; }
    if (e.target.closest('[data-r-mail]')) { keepReceipt(); location.href = receiptLinks(st, biz).email; return; }
    if (e.target.closest('[data-r-share]')) { shareDevice(); return; }
    const type = e.target.closest('[data-type]');
    if (type && type.getAttribute('aria-pressed') !== 'true' && (R || type.dataset.type === 'receipt')) {
      clearTimeout(saveT); if (saveT) persist(); saveT = 0;
      ctx.navigate(type.dataset.type === 'receipt' ? `#invoice?type=receipt${fromQ}` : `#invoice?new=${Date.now().toString(36)}&type=${type.dataset.type}${fromQ}`);
      return;
    }
    if (type && type.getAttribute('aria-pressed') !== 'true') {
      st.type = type.dataset.type; st.id = nextId(st.type, biz);
      const wr = $('[data-whop-row]'); if (wr) wr.hidden = st.type !== 'invoice';
      root.querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-pressed', b === type));
      $('[data-type-word]').textContent = wordOf(st.type);
      $('[data-id]').textContent = st.id;
      $('[data-due-label]').textContent = st.type === 'quote' ? 'Valid for' : 'Due';
      $('[data-total-k]').textContent = st.type === 'quote' ? 'Quote total' : 'Total due';
      $('[data-status]').outerHTML = pillHTML();
      changed(); return;
    }
    if (e.target.closest('[data-reset]')) {
      clearTimeout(saveT); saveT = 0;
      if (R && st.isNew) store.remove(K.rdraft(biz)); else if (sample) store.remove(sampleKey(st)); else store.remove(K.draft(biz));
      ctx.navigate(st.isNew ? `#invoice?new=${Date.now().toString(36)}${R ? '&type=receipt' : ''}${fromQ}` : `#invoice?id=${st.id}&r=${Date.now().toString(36)}${fromQ}`);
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
    if (e.target.closest('.iv-wa')) { if (R) { keepReceipt(); window.open(receiptLinks(st, biz).whatsapp, '_blank', 'noopener'); } else openWhatsApp(); }
  }, sig);

  /* ---------------------------------------------------------------- receipts: paid by, currency, keep, share */
  const payChips = [...root.querySelectorAll('[data-paidby]')];
  function pickPaidBy(chip) {
    if (chip.disabled || (locked && chip.dataset.paidby !== 'whop') || (!locked && chip.dataset.paidby === 'whop')) return;
    st.paidBy = chip.dataset.paidby;
    payChips.forEach(c => { const on = c === chip; c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; });
    if (st.paidBy === 'whop') st.currency = 'USD';
    const local = root.querySelector(`[data-cur="${cur(biz)}"]`);
    if (local) local.disabled = st.paidBy === 'whop';
    const h = $('[data-cur-hint]'); if (h) h.hidden = st.paidBy !== 'whop';
    syncCurrency();
    changed({ lines: true });
  }
  payChips.forEach((c, i) => c.addEventListener('keydown', e => {
    const rtl = document.documentElement.dir === 'rtl';
    let d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    if (rtl && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) d = -d;
    e.preventDefault();
    for (let k = 1; k <= payChips.length; k++) { const n = payChips[(i + d * k + payChips.length * 4) % payChips.length]; if (!n.disabled) { n.focus(); pickPaidBy(n); break; } }
  }, sig));
  function syncCurrency() {
    root.querySelectorAll('[data-cur]').forEach(b => { const on = b.dataset.cur === docCurrency(st, biz); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  }
  function setCurrency(code) {
    if (st.paidBy === 'whop' && code !== 'USD') return;
    st.currency = code === 'USD' ? 'USD' : cur(biz);
    syncCurrency(); changed({ lines: true });
  }
  async function togglePayOnline() {
    const sw = $('[data-payonline]'); if (!sw) return;
    if (!st.payOnline && !sample && !whopReady(biz.id)) {
      const okNow = await openGetPaid({ bizId: biz.id });
      if (!okNow || !root.isConnected) return;
    }
    st.payOnline = !st.payOnline;
    sw.setAttribute('aria-checked', st.payOnline);
    const note = $('[data-whop-note]'); if (note) note.hidden = !st.payOnline;
    announce(st.payOnline ? t('Pay online through Whop is on.') : t('Pay online through Whop is off.'));
    changed();
  }
  /** A new receipt sent by text (WhatsApp or email) is kept on this phone too. */
  function keepReceipt() {
    if (!R || st.sample || !st.items.length) return;
    clearTimeout(saveT); saveT = 0;
    if (st.isNew && receiptDocs(biz).some(x => x.id === st.id)) { st.id = nextId('receipt', biz, { withDraft: false }); $('[data-id]').textContent = st.id; }
    const rec = saveOwn(biz, st);
    if (rec && st.isNew) afterKept();
  }
  function afterKept() {
    st.isNew = false; store.remove(R ? K.rdraft(biz) : K.draft(biz));
    $('.iv-type')?.setAttribute('hidden', ''); resetBtn.hidden = true;
    const pb = $('[data-paid]'); if (pb && st.type === 'invoice') pb.hidden = false;
    $('[data-status]').outerHTML = pillHTML(); renderRecent();
  }
  async function shareDevice() {
    const f = await fileFor(st), file = new File([f.data], f.filename, { type: f.mime });
    keepReceipt();
    try { if (canShareFiles() && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: `${t('Receipt')} ${st.id}`, text: receiptText(st, biz, { credit: false }) }); } catch (e) {}   // the file carries the credit
  }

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
  const keep = async (s, r, kind = 'pdf') => {
    if (!r || !r.blob) return;
    const receipt = s.type === 'receipt';
    if (sample && !(receipt && !s.sample)) return;             // the sample salon's sample documents stay samples
    // this business's own document: keep it (Your invoices), remember its items, and add the file to Library
    if (s === st) { clearTimeout(saveT); saveT = 0; }
    if (receipt && s.isNew && receiptDocs(biz).some(x => x.id === s.id)) { s.id = nextId('receipt', biz, { withDraft: false }); if (s === st) $('[data-id]').textContent = s.id; }
    const rec = saveOwn(biz, s); if (rec && s === st) { st.status = rec.status; st.made = rec.made; }
    if (!sample) {
      const mem = store.get(K.items(biz), []), list = (Array.isArray(mem) ? mem : []).filter(x => x && x.desc);
      s.items.filter(i => i.desc).forEach(i => { const k = i.desc.toLowerCase(); const at = list.findIndex(x => x.desc.toLowerCase() === k); if (at >= 0) list.splice(at, 1); list.unshift({ desc: i.desc, price: i.price }); });
      store.set(K.items(biz), list.slice(0, 12));
      try {
        await addMade({ businessId: biz.id, kind: kind === 'png' ? 'image' : 'doc', title: `${wordOf(s.type)} ${s.id}${s.client.trim() ? ` · ${s.client.trim()}` : ''}`, ext: kind, mime: kind === 'png' ? 'image/png' : 'application/pdf', thumb: thumbOf(s, biz, accent) }, r.blob);
      } catch (e) {}
    }
    if (s === st) {
      // downloaded = kept: from now on this is a saved document (edits update it; Mark as paid is here)
      if (st.isNew && (receipt ? receiptDocs(biz) : ownInvoices(biz)).some(x => x.id === st.id)) afterKept();
      else { $('[data-status]').outerHTML = pillHTML(); renderRecent(); }
    }
  };
  ctx.onCleanup(bindDownload(dlBtn, () => fileFor(st), { name: `${wordOf(st.type)} ${st.id}`, onSaved: r => keep(st, r) }));
  const pngBtn = $('.iv-png .dl');
  if (pngBtn) ctx.onCleanup(bindDownload(pngBtn, async () => ({ filename: invoiceFilename(st, biz).replace(/\.pdf$/, '.png'), mime: 'image/png', data: await receiptPNG(st, biz, { accent }) }),
    { name: `${t('Receipt')} ${st.id}`, onSaved: r => keep(st, r, 'png') }));

  /* ---------------------------------------------------------------- Send on WhatsApp: explain the share sheet */
  function openWhatsApp() {
    const word = st.type === 'quote' ? 'quote' : 'invoice', who = st.client.trim() || 'your client', first = who.split(' ')[0];   // receipts: receiptLinks()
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
