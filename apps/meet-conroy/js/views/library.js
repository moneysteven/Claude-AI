// #library · EVERYTHING YOU'VE MADE. Owned by the conroy builder (round 2). Contract: docs/VIEW-CONTRACT.md. CSS: css/views/library.css
//   1. Hero (eyebrow + caps headline), two shelves (Smart Notes, Purchases) and "Selling? Open your Storefront"
//   2. Live search (aria-live count, empty state) + filter chips (All · Images · Videos · Documents · Notes · Chats)
//   3. A masonry grid for the ACTIVE business: what the person made on this device (made.js) and their chats with
//      Conroy (brain.js), newest first, each with its own real Download. The sample salon also shows its 12 sample
//      files (tagged Sample) under "Sample files"; no other business ever sees them.
//   4. The full-screen viewer: prev/next, swipe, ←/→/Esc, "3 / 12", focus trap, zooms out of the card, Download.
//      Made files open full size from the device (object URLs, revoked on close).
//   5. Select mode → "Download 3 as ZIP" (a real ZIP built on the device)
//   6. A new business with nothing yet: a warm starter, four first things to make drawn in THEIR brand colour with
//      THEIR name (Create, Invoice, Card, QR; Conroy + Smart Notes when exploring), plus a peek at the sample salon.
// The one orchestrated moment: the headline rises, then the first cards (or the four starter cards) cascade in with a
// gold glint. Fast: nothing above the fold is held back, except during the launch.
import { makePDF, makeZip, csv, save, slug, canvasToBlob, fmtBytes } from '../downloads.js';
import { setDlState, announce, haptic, trapFocus, setShell } from '../ui.js';
import { noteMarkdown, noteText, notePDF, waveBars } from './notes.js';
import { listMade, getMadeBlob } from '../made.js';
import * as brain from '../brain.js';
import { t } from '../i18n.js';
import { creditText } from '../credit.js';
import { hasStorefront } from '../plans.js';
import { invoiceFilename } from './invoice.js';

export const meta = { title: 'Library' };

const FILTERS = [
  { id: 'all', label: 'All', icon: 'grid' },
  { id: 'image', label: 'Images', icon: 'image', one: 'image', many: 'images' },
  { id: 'video', label: 'Videos', icon: 'video', one: 'video', many: 'videos' },
  { id: 'document', label: 'Documents', icon: 'pdf', one: 'document', many: 'documents' },
  { id: 'note', label: 'Notes', icon: 'note', one: 'note', many: 'notes' },
  { id: 'chat', label: 'Chats', icon: 'chat', one: 'chat', many: 'chats' },
];
const TYPE_NAME = { image: 'Image', video: 'Video', document: 'Document', note: 'Note', chat: 'Chat' };
const FOLDER = { image: 'images', video: 'videos', document: 'documents', note: 'notes', chat: 'chats' };
// media shape per sample item in the grid (the masonry rhythm) and in the viewer
const AR = { 'promo-silk-press': [4, 5], 'promo-silk-press-square': [1, 1], 'promo-clip': [4, 5], 'card-png': [7, 4], 'inv-0042': [4, 5],
  'inv-0041': [4, 5], 'report-monday': [3, 4], 'report-health': [1, 1], 'clients-csv': [1, 1], 'note-supplier': [4, 5], 'note-sunday': [1, 1], 'chat-sunday': [4, 5] };
// what the person made (made.js kinds)
const KIND_NAME = { image: 'Image', video: 'Video', '3d': '3D model', clip: 'Clip', doc: 'Document', note: 'Smart Note', caption: 'Caption', card: 'Business card', qr: 'QR code' };
const KIND_ICON = { image: 'image', video: 'video', '3d': 'cube', clip: 'clip', doc: 'pdf', note: 'note', caption: 'chat', card: 'card', qr: 'qr' };
const KIND_LINK = {
  image: { href: '#create', label: 'Make another in Create' }, video: { href: '#create', label: 'Make another in Create' },
  clip: { href: '#create', label: 'Make another in Create' }, '3d': { href: '#create', label: 'Make another in Create' },
  card: { href: '#card', label: 'Open Business Card' }, qr: { href: '#qr', label: 'Open QR codes' },
  note: { href: '#notes', label: 'Open Smart Notes' }, caption: { href: '#autopost', label: 'Open Auto Post' },
};

const curly = s => String(s).replace(/'/g, '’');
const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").normalize('NFKD').replace(/[̀-ͯ]/g, '');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const firstName = s => String(s || '').trim().split(/\s+/)[0] || '';
const safeHex = h => (/^#[0-9a-f]{6}$/i.test(String(h || '')) ? String(h) : null);
/** dark or light ink for text drawn on a colour (decorative art only) */
function inkOn(hex) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) > .32 ? '#0C0D13' : '#F7F4EC';
}
const hashStr = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const biz = ctx.biz || {};
  const sample = !!biz.sample, blank = !!biz.blank;
  const bizName = blank ? '' : String(biz.name || '');
  const owner = firstName(biz.owner);
  const today = data.jaToday();
  const B = DEMO.business;                                   // the sample salon: only for its own sample files
  const brand = safeHex(biz.colors?.brand) || '#E2B85E';
  const fmtLong = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dayOf = iso => { try { const d = new Date(iso); return isNaN(d) ? today : data.jaParts(d).iso; } catch (e) { return today; } };
  const mono = (() => { try { return ctx.business.monogram(bizName || 'Meet Conroy'); } catch (e) { return 'MC'; } })();

  /* ================================================================ the sample salon's items (DEMO.library) */
  function enrichSample(it) {
    const [aw, ah] = AR[it.id] || (it.w && it.h ? [it.w, it.h] : [4, 5]);
    const x = { ...it, origin: 'sample', sample: true, at: it.made, ar: aw / ah, arCSS: `${aw}/${ah}`, extra: '', where: '' };
    const k = it.make || '';
    if (k.startsWith('invoice:')) {
      const inv = data.findInvoice(k.split(':')[1]);
      x.inv = inv; x.where = 'In the invoice';
      x.extra = `invoice ${inv.client} ${inv.status} ${inv.items.map(l => l.desc).join(' ')}`;
      x.link = { href: `#invoice?id=${encodeURIComponent(inv.id)}`, label: 'Open invoice' };
    } else if (k === 'report:bottlenecks') {
      x.where = 'In the report'; x.extra = `report bottleneck monday ${DEMO.bottlenecks.items.map(b => `${b.title} ${b.fix}`).join(' ')}`;
      x.link = { href: '#home', label: 'See it on Home' };
    } else if (k === 'report:health') {
      x.where = 'In the report'; x.extra = `report score ${DEMO.health.findings.map(f => `${f.title} ${f.detail}`).join(' ')}`;
      x.link = { href: '#health', label: 'Open health check' };
    } else if (k === 'clients:csv') {
      x.where = 'In the list'; x.extra = `clients csv spreadsheet ${DEMO.clients.map(c => `${c.name} ${c.service}`).join(' ')}`;
    } else if (k.startsWith('note:')) {
      x.note = DEMO.notes.find(n => n.id === k.split(':')[1]) || DEMO.notes[0];
      x.where = 'In the transcript'; x.extra = `smart note voice ${x.note.transcript} ${x.note.summary.join(' ')}`;
      x.link = { href: `#notes?id=${encodeURIComponent(x.note.id)}`, label: 'Open in Smart Notes' };
    } else if (k.startsWith('chat:')) {
      x.where = 'In the chat'; x.extra = `conversation conroy ${DEMO.chat.map(m => m.text).join(' ')}`;
      x.link = { href: '#conroy', label: 'Open the chat' };
    } else if (k === 'card:png') {
      x.where = 'On the card'; x.extra = `business card ${B.name} ${B.phone} ${B.area} ${B.website}`;
      x.link = { href: '#card', label: 'Open Business Card' };
    } else if (it.type === 'video') {
      x.extra = 'video clip promo mp4';
    } else if (it.type === 'image') {
      x.extra = 'image picture promo poster';
    }
    x.hay = norm(`${it.title} ${TYPE_NAME[it.type]} ${FILTERS.find(f => f.id === it.type)?.label} ${it.format} sample ${x.extra}`);
    x.titleN = norm(it.title);
    x.formats = formatsFor(x);
    return x;
  }

  /* ================================================================ what the person made (made.js) */
  function typeOfMade(r) {
    const m = String(r.mime || '');
    if (m.startsWith('image/')) return 'image';
    if (m.startsWith('video/')) return 'video';
    if (r.kind === 'note') return 'note';
    return 'document';
  }
  async function madeBlob(id) {
    const b = await getMadeBlob(id);
    if (!b) throw new Error("That file isn't on this device any more.");
    return b;
  }
  function enrichMade(r) {
    const type = typeOfMade(r);
    const [aw, ah] = r.kind === 'card' ? [7, 4] : r.kind === 'qr' ? [1, 1] : [4, 5];
    const ext = String(r.ext || 'bin').toLowerCase();
    const title = String(r.title || 'Untitled');
    const x = {
      id: r.id, origin: 'made', sample: false, rec: r, type, kind: r.kind, title, made: dayOf(r.createdAt), at: String(r.createdAt || ''),
      format: ext.toUpperCase(), bytes: r.bytes, thumbURL: r.thumb || null, ar: aw / ah, arCSS: `${aw}/${ah}`, where: '',
      link: KIND_LINK[r.kind] || null,
      textish: /^text\/|json|csv|markdown/.test(String(r.mime || '')) || ['txt', 'md', 'csv', 'json'].includes(ext),
    };
    x.hay = norm(`${title} ${TYPE_NAME[type]} ${FILTERS.find(f => f.id === type)?.label} ${KIND_NAME[r.kind] || ''} ${ext} ${bizName}`);
    x.titleN = norm(title);
    x.formats = [{ id: ext, label: ext.toUpperCase(), ext, mime: r.mime || undefined, filename: `${slug(title) || 'file'}.${ext}`, sizeHint: r.bytes, make: () => madeBlob(r.id) }];
    return x;
  }

  /* ================================================================ their chats with Conroy (brain.js log) */
  const whoIn = m => (m.role === 'conroy' ? 'Conroy' : owner || 'You');
  function chatItems() {
    let convs = [];
    try { convs = brain.conversations(biz.id); } catch (e) { convs = []; }
    return convs.filter(c => !String(c.thread).startsWith('t-sample') && c.count >= 2).map(c => {
      const msgs = brain.messages(biz.id, c.thread);
      const title = c.title ? clip(c.title, 70) : 'Chat with Conroy';
      const made = dayOf(c.lastAt);
      const x = { id: `chat-${c.thread}`, origin: 'chat', sample: false, type: 'chat', title, made, at: String(c.lastAt || ''), format: 'TXT', msgs, conv: c,
        ar: 4 / 5, arCSS: '4/5', where: 'In the chat', link: { href: '#conroy?past=1', label: 'Open in Past conversations' } };
      x.hay = norm(`${title} chat conversation conroy ${msgs.map(m => m.text).join(' ').slice(0, 1600)}`);
      x.titleN = norm(title);
      const txt = () => `Chat with Conroy\n${bizName || 'Meet Conroy'} · ${fmtLong(made)}\n\n`
        + msgs.map(m => `${whoIn(m)}: ${m.text}`).join('\n\n') + `\n\n${creditText('en')}\n`;
      const base = slug(`chat-${title}`).slice(0, 60) || 'chat-with-conroy';
      x.formats = [
        { id: 'txt', label: 'TXT', ext: 'txt', make: txt, sizeHint: new Blob([txt()]).size, filename: `${base}.txt` },
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', filename: `${base}.pdf`, make: () => makePDF({
          business: biz, eyebrow: 'Conversation', title: clip(title, 80), subtitle: `${bizName || 'Meet Conroy'} · with Conroy`,
          meta: [fmtLong(made), plural(msgs.length, 'message', 'messages')],
          blocks: msgs.length ? [{ table: { head: ['Who', 'Message'], rows: msgs.map(m => [whoIn(m), m.text]), align: ['left', 'left'], widths: [1.1, 4] } }] : [{ p: 'This conversation is empty.' }],
        }) },
      ];
      return x;
    });
  }

  /* ================================================================ real files for the sample items */
  // an invoice keeps the name the Quotes & Invoices screen gives it ("tashas-beauty-salon-inv-0041.pdf")
  const fileBase = it => (it.inv ? invoiceFilename(it.inv, biz).replace(/\.pdf$/i, '') : slug(it.title));
  function formatsFor(it) {
    const name = ext => `${fileBase(it)}.${ext}`;
    if (it.type === 'image' && it.src) return [
      { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', url: it.src, sizeHint: it.bytes, filename: name('png') },
      { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', url: it.thumb.jpg, filename: name('jpg') },
    ];
    if (it.type === 'video') return [{ id: 'mp4', label: 'MP4', ext: 'mp4', mime: 'video/mp4', url: it.src, sizeHint: it.bytes, filename: name('mp4') }];
    if (it.make === 'card:png') return [{ id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', make: cardPNG, filename: name('png') }];
    if (it.inv) return [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: () => invoicePDF(it.inv), filename: name('pdf') }];
    if (it.make === 'report:bottlenecks') return [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: reportPDF, filename: mondayReportFile }];
    if (it.make === 'report:health') return [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: healthPDF, filename: `business-health-check-${DEMO.health.ran}.pdf` }];
    if (it.make === 'clients:csv') { const s = clientsCSV(); return [{ id: 'csv', label: 'CSV', ext: 'csv', make: () => s, sizeHint: new Blob([s]).size, filename: 'client-list.csv' }]; }
    if (it.note) {
      const md = noteMarkdown(it.note), txt = noteText(it.note);
      const f = [
        { id: 'md', label: 'Markdown', ext: 'md', make: () => md, sizeHint: new Blob([md]).size, filename: name('md') },
        { id: 'txt', label: 'TXT', ext: 'txt', make: () => txt, sizeHint: new Blob([txt]).size, filename: name('txt') },
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: () => notePDF(it.note), filename: name('pdf') },
      ];
      return it.format === 'TXT' ? [f[1], f[0], f[2]] : f;
    }
    if (it.make && it.make.startsWith('chat:')) {
      const s = chatText();
      return [
        { id: 'txt', label: 'TXT', ext: 'txt', make: () => s, sizeHint: new Blob([s]).size, filename: name('txt') },
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: chatPDF, filename: name('pdf') },
      ];
    }
    return [{ id: 'txt', label: 'TXT', ext: 'txt', make: () => `${it.title}\nSample file from the Meet Conroy demo.\n`, filename: name('txt') }];
  }

  // invoices and the health check come from their own screens' generators, so every copy matches the screen
  const invoicePDF = async inv => { const m = await import('./invoice.js'); return m.invoicePDF(m.invoiceState(inv.id, biz), { business: biz }); };
  // the Monday report comes from Home's own builder, so the copy here is the same document as the one on Home
  const reportPDF = async () => (await import('./home.js')).mondayReportPDF(biz);
  const mondayReportFile = `monday-report-${DEMO.bottlenecks.week}.pdf`;
  const healthPDF = async () => {
    const m = await import('./health.js');
    return m.healthPDF(sample ? { ...DEMO.health, answers: null, sample: true } : m.lastReport(biz), biz);
  };
  const clientsCSV = () => csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, 'Last service': c.service, Visits: c.visits, Note: c.note })));
  const who = m => (m.from === 'conroy' ? 'Conroy' : B.owner);
  const chatText = () => `Chat with Conroy: Sunday post\n${B.name} · sample chat · ${fmtLong(data.findLibrary('chat-sunday')?.made || today)}\n\n`
    + DEMO.chat.map(m => `${who(m)}: ${m.text}${m.draft ? `\n  [Draft caption] ${m.draft.caption}` : ''}`).join('\n\n') + `\n\n${creditText('en')}\n`;
  const chatPDF = () => makePDF({
    business: biz, eyebrow: 'Chat transcript', title: 'Chat: Sunday post', subtitle: `${B.name} · with Conroy`, meta: ['Sample data'],
    blocks: DEMO.chat.flatMap(m => [{ h: who(m) }, { p: m.text }, ...(m.draft ? [{ note: `Draft caption: ${m.draft.caption}` }] : [])]),
  });

  /** The business card (front only, QR on it) from the Business Card screen's own renderer: the PNG and the thumbnail. */
  const cardPNG = async () => (await import('./card.js')).cardPNG({ biz });
  let cardURL = null, cardP = null;
  function cardArt() {
    if (!cardP) cardP = import('./card.js').then(m => m.renderCard({ biz, width: 840 })).then(c => (cardURL = c.toDataURL('image/png'))).catch(() => null);
    return cardP;
  }
  const cardImg = url => `<img src="${url}" alt="" width="840" height="480" decoding="async">`;
  function hydrateCards() {
    cardArt().then(url => {
      if (!url || ctx.signal.aborted) return;
      document.querySelectorAll('.lib-art--bcard[data-card-art]').forEach(el => { el.removeAttribute('data-card-art'); el.classList.add('lib-art--bcard-img'); el.innerHTML = cardImg(url); });
    });
  }

  function openSheetFor(it) {
    const r = data.relDay(it.made, today), tr = t(r);
    const rel = /^(Today|Yesterday|Tomorrow|\d+ days ago)$/.test(r) ? tr.charAt(0).toLocaleLowerCase() + tr.slice(1) : tr;
    const subtitle = it.sample ? t('Sample · made {when}', { when: rel }) : it.origin === 'chat' ? t('Chat with Conroy · {when}', { when: rel }) : t('Made on this device · {when}', { when: rel });
    const thumb = it.origin === 'made' ? (it.thumbURL ? { src: it.thumbURL, alt: '' } : { icon: KIND_ICON[it.kind] || 'file' })
      : it.origin === 'chat' ? { icon: 'chat' }
      : it.type === 'image' && it.thumb ? { src: it.thumb.w480, alt: '' } : it.type === 'video' ? { src: it.poster, alt: '' }
      : { icon: it.note ? 'note' : it.make === 'clients:csv' ? 'users' : it.make === 'card:png' ? 'card' : it.type === 'chat' ? 'chat' : 'pdf' };
    return ui.openDownloadSheet({ title: it.title, subtitle, thumb, formats: it.formats, defaultFormat: it.formats[0].id });
  }

  /* ================================================================ the list: theirs first (newest), then the sample's */
  let items = [], byId = new Map(), mineCount = 0;
  function buildItems() {
    let made = [];
    try { made = listMade(biz.id); } catch (e) { made = []; }
    const mine = [...made.map(enrichMade), ...chatItems()].sort((a, b) => b.at.localeCompare(a.at));
    const smp = sample ? DEMO.library.map((it, i) => ({ ...it, i })).sort((a, b) => (a.made < b.made ? 1 : a.made > b.made ? -1 : a.i - b.i)).map(enrichSample) : [];
    items = [...mine, ...smp];
    mineCount = mine.length;
    byId = new Map(items.map(it => [it.id, it]));
  }
  buildItems();
  const starter = () => !sample && !items.length;            // a business of their own with nothing made yet

  /* ================================================================ markup */
  const notesN = sample ? DEMO.notes.length : listMade(biz.id).filter(r => r.kind === 'note').length;
  const purchasesReady = sample ? DEMO.purchases.filter(p => p.status === 'confirmed').length : 0;
  const purchasesWaiting = sample ? DEMO.purchases.length - purchasesReady : 0;
  const cover = sample ? DEMO.purchases.find(p => p.cover)?.cover : null;
  const sampleThere = !sample && (() => { try { return !!ctx.business.get('sample'); } catch (e) { return false; } })();

  root.style.setProperty('--brand', brand);
  root.style.setProperty('--brand-ink', inkOn(brand));

  root.innerHTML = `
  <header class="lib-hero" aria-labelledby="lib-h">
    <div class="lib-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="lib-hero__copy">
      <div class="lib-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Your library</p>${sample ? '<span class="pill pill--caps">Sample</span>' : ''}</div>
      <h1 class="display lib-hero__title" id="lib-h"></h1>
      <p class="lib-hero__lede"></p>
    </div>
    <nav class="lib-shelves" aria-label="More in your Library">
      <a class="card card--interactive lib-shelf" href="#notes">
        <span class="lib-shelf__art lib-shelf__art--wave" aria-hidden="true">${waveBars('lib-shelf', 22, 1.2)}</span>
        <span class="lib-shelf__text"><span class="lib-shelf__t">Smart Notes</span><span class="lib-shelf__s">${notesN ? `${plural(notesN, 'note', 'notes')}<span class="lib-long"> · transcripts and summaries</span>` : 'Say it, keep it'}</span></span>
        ${icon('arrow-right', { cls: 'lib-shelf__go' })}
      </a>
      <a class="card card--interactive lib-shelf" href="#purchases">
        <span class="lib-shelf__art lib-shelf__art--cover" aria-hidden="true">${cover ? `<img src="${esc(cover.w480)}" alt="" width="480" height="640" loading="lazy" decoding="async">` : icon('bag')}</span>
        <span class="lib-shelf__text"><span class="lib-shelf__t">Purchases</span><span class="lib-shelf__s">${sample ? `${purchasesReady} ready${purchasesWaiting ? ` · ${purchasesWaiting} waiting<span class="lib-long"> for payment</span>` : ''}` : 'What you buy lands here'}</span></span>
        ${icon('arrow-right', { cls: 'lib-shelf__go' })}
      </a>
      ${hasStorefront(ctx.biz) ? `<a class="lib-sell" href="#store">${icon('store', { size: 18 })}<span>Selling? Open your Storefront</span>${icon('arrow-right', { size: 16, cls: 'lib-sell__go' })}</a>` : ''}
    </nav>
  </header>

  <section class="lib-start" aria-labelledby="lib-start-h" hidden></section>

  <section class="lib-browse" aria-labelledby="lib-browse-h">
    <h2 class="sr-only" id="lib-browse-h">Browse your files</h2>
    <div class="lib-tools">
      <div class="field lib-search">
        <label class="label sr-only" for="lib-q">Search your Library</label>
        <div class="input-wrap">
          ${icon('search')}
          <input class="input input--pill lib-search__input" id="lib-q" type="search" placeholder="Search your files" autocomplete="off" enterkeyhint="search" aria-describedby="lib-count">
          <button class="btn btn--icon btn--quiet lib-search__clear" type="button" aria-label="Clear search" hidden>${icon('close')}</button>
        </div>
      </div>
      <button class="btn btn--ghost lib-select" type="button" aria-pressed="false">${icon('select')}<span>Select</span></button>
    </div>
    <div class="lib-filterbar">
      <div class="chips chips--scroll lib-chips" role="radiogroup" aria-label="Show">
        ${FILTERS.map((f, i) => `<button class="chip" type="button" role="radio" data-f="${f.id}" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${icon(f.icon)}${f.label} <span class="count tnum" data-count="${f.id}"></span></button>`).join('')}
      </div>
      <p class="lib-count" id="lib-count" aria-live="polite" aria-atomic="true"></p>
    </div>

    <ul class="lib-grid" role="list"></ul>

    <div class="lib-empty" hidden>
      <span class="lib-empty__art" aria-hidden="true">${icon('search', { size: 34, stroke: 1.6 })}</span>
      <h2 class="display lib-empty__title">NOTHING <span class="gold">FOUND.</span></h2>
      <p class="lib-empty__text"></p>
      <div class="lib-empty__actions">
        <button class="btn btn--ghost" type="button" data-clear>${icon('refresh')}<span>Show everything</span></button>
        <a class="btn btn--neural" href="#conroy"><span class="neural-text">Ask Conroy to make it</span></a>
      </div>
    </div>

    <div class="lib-zip" aria-label="Selected files" role="region" hidden>
      <div class="lib-zip__inner">
        <div class="lib-zip__info">
          <p class="lib-zip__count" role="status"><strong class="tnum" data-n>0</strong> <span data-word>selected</span></p>
          <button class="btn btn--quiet btn--sm lib-zip__all" type="button">Select all</button>
        </div>
        ${ui.dlButton({ label: 'Pick files to download', variant: 'gold', size: 'lg', attrs: 'data-zip' })}
      </div>
    </div>
  </section>`;

  /* ---------------------------------------------------------------- hero copy (theirs, the sample's, or the starter's) */
  function paintHero() {
    const title = root.querySelector('#lib-h'), lede = root.querySelector('.lib-hero__lede');
    title.innerHTML = starter()
      ? `<span class="mask"><span>READY WHEN</span></span><span class="mask"><span>YOU <span class="gold">ARE.</span></span></span>`
      : `<span class="mask"><span>EVERYTHING</span></span><span class="mask"><span>${curly("YOU'VE")} <span class="gold">MADE.</span></span></span>`;
    lede.innerHTML = sample
      ? `Every promo, invoice, note and chat, all in one place. Open it, share it, keep it. <strong>Downloading doesn't use your plan.</strong>`
      : starter()
        ? esc(blank ? 'Everything you make lands here: promos, invoices, cards and your chats with Conroy. Start with one below.'
          : t('Everything you make for {name} lands here: promos, invoices, cards and your chats with Conroy. Start with one below.', { name: bizName }))
        : `${esc(blank ? 'Everything you make lands here. Open it, share it, keep it.' : t('Everything you make for {name} lands here. Open it, share it, keep it.', { name: bizName }))} <strong>Downloading doesn't use your plan.</strong>`;
  }

  /* ---------------------------------------------------------------- the starter: four first things, in their colour, with their name */
  const SLOT = {
    setup: { href: '#welcome?add=1', t: 'Set up your business', s: 'Tell Conroy about it, then everything here is made for it', icon: 'plus' },
    promo: { href: '#create', t: 'A promo picture', s: 'Something to post this week', icon: 'sparkle' },
    invoice: { href: '#invoice', t: 'Your first invoice', s: 'A clean PDF to send on WhatsApp', icon: 'receipt' },
    card: { href: '#card', t: 'Your business card', s: 'One picture with a QR code on it', icon: 'card' },
    qr: { href: '#qr', t: 'A QR code', s: 'Opens your WhatsApp in one scan', icon: 'qr' },
    note: { href: '#notes', t: 'A Smart Note', s: 'Say your ideas out loud, keep them written', icon: 'mic' },
    plan: { href: '#conroy', t: 'A plan with Conroy', s: 'Talk it through; the chat lands here', icon: 'chat' },
  };
  const slotOrder = blank ? ['setup', 'promo', 'card', 'qr'] : biz.stage === 'exploring' ? ['plan', 'note', 'promo', 'card'] : ['promo', 'invoice', 'card', 'qr'];
  const nm = esc(curly(bizName || 'Your business'));

  /** A small QR-like pattern (decorative), seeded by the business name, with their monogram in the middle. */
  function qrArt() {
    const N = 21, seed = hashStr(bizName || 'meet conroy');
    let r = seed || 1; const rnd = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return ((r >>> 0) % 1000) / 1000; };
    const finder = (x, y) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    let d = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (finder(x, y)) continue;
      if (x > 6 && x < 14 && y > 6 && y < 14) continue;      // the middle stays clear for the monogram
      if (rnd() > .52) d += `M${x} ${y}h1v1h-1z`;
    }
    const eye = (x, y) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
    return `<svg class="lib-mk-qr__svg" viewBox="-1 -1 ${N + 2} ${N + 2}" aria-hidden="true"><path fill-rule="evenodd" d="${eye(0, 0)}${eye(N - 7, 0)}${eye(0, N - 7)}${d}"/></svg>`;
  }
  function mockHTML(k) {
    switch (k) {
      case 'promo': return `<div class="lib-mk lib-mk-promo"><span class="lib-mk-promo__k">This week</span><span class="lib-mk-promo__n" translate="no">${nm}</span><span class="lib-mk-promo__cta">Message us to order</span></div>`;
      case 'invoice': return `<div class="lib-mk lib-mk-inv"><div class="lib-mk-inv__paper"><span class="lib-mk-inv__band" translate="no">${nm}</span><span class="lib-mk-inv__k">Invoice</span><span class="lib-mk-inv__id tnum" translate="no">INV-0001</span><span class="lib-mk-inv__l"></span><span class="lib-mk-inv__l lib-mk-inv__l--s"></span><span class="lib-mk-inv__tot"></span></div></div>`;
      case 'card': return `<div class="lib-mk lib-mk-card"><div class="lib-mk-card__c"><span class="lib-mk-card__m" translate="no">${esc(mono)}</span><span class="lib-mk-card__n" translate="no">${nm}</span><span class="lib-mk-card__r"></span>${owner ? `<span class="lib-mk-card__o" translate="no">${esc(owner)}</span>` : ''}</div></div>`;
      case 'qr': return `<div class="lib-mk lib-mk-qr"><div class="lib-mk-qr__t">${qrArt()}<span class="lib-mk-qr__m" translate="no">${esc(mono)}</span></div></div>`;
      case 'note': return `<div class="lib-mk lib-mk-note"><span class="lib-mk-note__w">${waveBars(`starter-${biz.id}`, 26, 1)}</span><span class="lib-mk-note__l"></span><span class="lib-mk-note__l lib-mk-note__l--s"></span></div>`;
      case 'plan': return `<div class="lib-mk lib-mk-plan"><span class="lib-mk-plan__b lib-mk-plan__b--o"></span><span class="lib-mk-plan__b lib-mk-plan__b--c"></span><span class="lib-mk-plan__b lib-mk-plan__b--o lib-mk-plan__b--s"></span></div>`;
      default: return `<div class="lib-mk lib-mk-setup">${icon('plus', { size: 30 })}</div>`;
    }
  }
  function paintStarter() {
    const host = root.querySelector('.lib-start');
    const full = starter();
    if (sample) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    host.classList.toggle('lib-start--compact', !full);
    // the full starter sits under the hero; "Make something next" sits under their files
    if (full) root.querySelector('.lib-hero').after(host); else root.querySelector('.lib-browse').after(host);
    host.innerHTML = `
      <div class="lib-start__head">
        <p class="eyebrow eyebrow--gold">${full ? 'Start here' : 'Make something next'}</p>
        ${full ? `<h2 class="lib-start__title" id="lib-start-h">${esc(blank ? 'Four first things to make' : t('Four first things for {name}', { name: curly(bizName) }))}</h2>
        <p class="lib-start__sub">Make one and it lands right here, ready to open, share and download.</p>`
        : `<h2 class="sr-only" id="lib-start-h">Make something next</h2>`}
      </div>
      <ul class="lib-slots" role="list">
        ${slotOrder.map((k, i) => `<li class="lib-slot" style="--i:${i}"><a class="lib-slot__a" href="${SLOT[k].href}">
          <span class="lib-slot__art" aria-hidden="true">${mockHTML(k)}</span>
          <span class="lib-slot__text"><span class="lib-slot__t">${SLOT[k].t}</span><span class="lib-slot__s">${SLOT[k].s}</span></span>
          <span class="lib-slot__go" aria-hidden="true">${icon(SLOT[k].icon, { size: 18 })}</span>
        </a></li>`).join('')}
      </ul>
      ${full && sampleThere ? `<div class="lib-start__peek"><p>Curious what a busy library looks like?</p><button class="btn btn--quiet btn--sm" type="button" data-peek>${icon('eye', { size: 18 })}<span>See a busy week in the sample salon</span></button></div>` : ''}`;
    host.querySelector('[data-peek]')?.addEventListener('click', () => {
      const back = biz.id;
      ctx.business.setActive('sample');
      ui.toast("You're looking at the sample salon.", { icon: 'eye', duration: 6000, action: { label: t('Back to {name}', { name: bizName || 'my business' }), onClick: () => ctx.business.setActive(back) } });
    }, { signal: ctx.signal });
  }

  /* ---------------------------------------------------------------- one card */
  function cardHTML(it, idx) {
    const meta = `${esc(data.relDay(it.made, today))}${it.bytes ? ` · <span class="tnum">${fmtBytes(it.bytes)}</span>` : ''}`;
    const badgeIcon = it.origin === 'made' ? KIND_ICON[it.kind] || 'file' : it.origin === 'chat' ? 'chat'
      : { image: it.make === 'card:png' ? 'card' : 'image', video: 'video', document: it.make === 'clients:csv' ? 'users' : 'pdf', note: 'note', chat: 'chat' }[it.type];
    const mine = !it.sample;
    return `
      <li class="lib-item${mine ? ' lib-item--mine' : ''}" data-id="${esc(it.id)}" data-type="${esc(it.type)}" style="--i:${Math.min(idx, 5)}">
        <article class="media-card lib-card">
          <button class="lib-card__open" type="button" aria-label="Open ${esc(it.title)}, ${TYPE_NAME[it.type].toLowerCase()}">
            <span class="media-card__media lib-card__media" style="--ar:${it.arCSS}">
              ${mediaHTML(it, false)}
              ${it.sample ? '<span class="sample-tag"><span class="pill pill--caps">Sample</span></span>' : ''}
              <span class="lib-fmt">${icon(badgeIcon)}${esc(it.format)}</span>
              <span class="lib-glint" aria-hidden="true"></span>
            </span>
          </button>
          <span class="lib-check" aria-hidden="true">${icon('check', { stroke: 3 })}</span>
          <div class="media-card__body lib-card__body">
            <div class="media-card__text">
              <p class="media-card__title lib-card__title" data-title${mine ? ' translate="no"' : ''}>${esc(it.title)}</p>
              <p class="media-card__meta lib-card__meta" data-meta>${meta}</p>
            </div>
            <button class="btn btn--icon lib-card__dl" type="button" data-dl aria-label="Download ${esc(it.title)}, ${esc(it.formats[0].label)}">${icon('download')}</button>
          </div>
        </article>
      </li>`;
  }
  const sepHTML = (g, label) => `<li class="lib-sep" data-sep="${g}"><h3 class="lib-sep__t">${icon(g === 'mine' ? 'check-circle' : 'layers', { size: 16 })}<span>${label}</span><span class="lib-sep__n tnum" data-sep-n></span></h3></li>`;
  function gridHTML() {
    const heads = sample && mineCount > 0;
    let out = heads ? sepHTML('mine', 'Made on this device') : '';
    items.forEach((it, i) => {
      if (heads && it.sample && !items[i - 1]?.sample) out += sepHTML('sample', 'Sample files');
      out += cardHTML(it, i);
    });
    return out;
  }

  /** Media for the grid (small) or the viewer (big). Real pictures, the clip and made files; the rest is typographic art. */
  function mediaHTML(it, big) {
    if (it.origin === 'made') return madeMedia(it, big);
    if (it.origin === 'chat') return chatArt(it.msgs.map(m => ({ c: m.role === 'conroy', text: m.text })), true);
    if (it.type === 'image' && it.thumb) {
      return big
        ? `<img class="lib-media__img" src="${esc(it.thumb.w960)}" srcset="${esc(it.thumb.w960)} 960w, ${esc(it.src)} ${it.w}w" sizes="(min-width: 1024px) 70vw, 92vw" width="${it.w}" height="${it.h}" alt="${esc(it.title)}, sample promo image" decoding="async">`
        : `<img src="${esc(it.thumb.w480)}" srcset="${esc(it.thumb.w480)} 480w, ${esc(it.thumb.w960)} 960w" sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw" width="480" height="${Math.round(480 * it.h / it.w)}" alt="" loading="lazy" decoding="async">`;
    }
    if (it.type === 'video') {
      return big
        ? `<video class="lib-media__video" src="${esc(it.src)}" poster="${esc(it.poster)}" controls playsinline preload="metadata" muted aria-label="${esc(it.title)}, sample video, ${it.secs} seconds"></video>`
        : `<img src="${esc(it.poster)}" alt="" width="1080" height="1350" loading="lazy" decoding="async"><span class="lib-play" aria-hidden="true">${icon('play')}</span><span class="lib-dur tnum" aria-hidden="true">0:${String(it.secs || 0).padStart(2, '0')}</span>`;
    }
    return artHTML(it);
  }
  function madeMedia(it, big) {
    const th = it.thumbURL ? esc(it.thumbURL) : '';
    if (it.type === 'image') {
      if (big) return `<img class="lib-media__img lib-media__img--fit" data-hydrate ${th ? `src="${th}"` : ''} alt="${esc(it.title)}" decoding="async">`;
      if (th) return `<img src="${th}" alt="" loading="lazy" decoding="async">`;
    }
    if (it.type === 'video') {
      if (big) return `<video class="lib-media__video" data-hydrate controls playsinline preload="metadata" ${th ? `poster="${th}"` : ''} aria-label="${esc(it.title)}, video"></video>`;
      if (th) return `<img src="${th}" alt="" loading="lazy" decoding="async"><span class="lib-play" aria-hidden="true">${icon('play')}</span>`;
    }
    if (big && it.textish) return `<div class="lib-text"><p class="lib-text__k">${esc(KIND_NAME[it.kind] || 'Document')}</p><div class="lib-text__body" data-hydrate-text translate="no">Opening…</div></div>`;
    return madeArt(it);
  }
  /** Made files without a picture: a typographic tile in their brand colour, with the title and their name. */
  function madeArt(it) {
    return `<div class="lib-art lib-art--made" aria-hidden="true"><div class="lib-made">
      <span class="lib-made__i">${icon(KIND_ICON[it.kind] || 'file', { size: 22 })}</span>
      <p class="lib-made__k">${esc(KIND_NAME[it.kind] || 'File')}</p>
      <p class="lib-made__t" translate="no">${esc(it.title)}</p>
      ${bizName ? `<p class="lib-made__b" translate="no">${nm}</p>` : ''}
    </div></div>`;
  }
  function chatArt(list, mine) {
    return `<div class="lib-art lib-art--chat" aria-hidden="true"><div class="lib-chat"${mine ? ' translate="no"' : ''}>
      ${list.slice(0, 3).map(m => `<p class="lib-chat__b lib-chat__b--${m.c ? 'c' : 't'}">${esc(clip(m.text, 160))}</p>`).join('')}
    </div></div>`;
  }

  /* ---------------------------------------------------------------- typographic art for the sample files (fixed colours, like a thumbnail) */
  function artHTML(it) {
    const k = it.make || '';
    if (it.inv) {
      const inv = it.inv, paid = inv.status === 'paid';
      const stamp = paid ? '<span class="lib-paper__stamp lib-paper__stamp--paid">Paid</span>'
        : inv.status === 'overdue' ? '<span class="lib-paper__stamp lib-paper__stamp--due">Overdue</span>'
        : `<span class="lib-paper__stamp lib-paper__stamp--sent">${esc(t('Due {date}', { date: data.fmtDate(inv.due, { day: 'numeric', month: 'short' }) }))}</span>`;
      return `<div class="lib-art lib-art--invoice" aria-hidden="true"><div class="lib-paper">
        <div class="lib-paper__band"><span>${esc(curly(B.name))}</span></div>
        <p class="lib-paper__kick">Invoice</p><p class="lib-paper__id">${esc(inv.id)}</p>
        <div class="lib-paper__meta"><p class="lib-paper__to">For ${esc(inv.client)}</p>${stamp}</div>
        ${inv.items.map(l => `<div class="lib-paper__line"><span>${esc(l.desc.replace(/ \(.*\)/, ''))}</span><span class="tnum">${data.jmd(data.lineTotal(l))}</span></div>`).join('')}
        <div class="lib-paper__total"><span>Total</span><span class="tnum">${data.jmd(data.invoiceTotal(inv))}</span></div>
      </div></div>`;
    }
    if (k === 'report:bottlenecks') {
      return `<div class="lib-art lib-art--report" aria-hidden="true"><div class="lib-rep">
        <p class="lib-rep__eb">Monday report</p>
        <p class="lib-rep__t">Three things slowing you <span>down.</span></p>
        <ol class="lib-rep__list">${DEMO.bottlenecks.items.map(b => `<li><span class="lib-rep__n"><svg viewBox="0 0 48 48"><path d="M40.2 35.8A20 20 0 1 1 39.3 11.1"/></svg>${b.rank}</span><span class="lib-rep__it">${esc(b.title)}</span></li>`).join('')}</ol>
      </div></div>`;
    }
    if (k === 'report:health') {
      const H = DEMO.health, r = 40, C = 2 * Math.PI * r;
      return `<div class="lib-art lib-art--health" aria-hidden="true"><div class="lib-hl">
        <div class="lib-hl__ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" class="lib-hl__track"/><circle cx="50" cy="50" r="${r}" class="lib-hl__val" stroke-dasharray="${(C * H.score / 100).toFixed(1)} ${C.toFixed(1)}"/></svg><span class="lib-hl__n tnum">${H.score}</span></div>
        <p class="lib-hl__eb">Health check</p>
        <ul class="lib-hl__bars">${H.sections.map(s => `<li><span>${esc(s.name)}</span><span class="lib-hl__bar"><span style="width:${s.score}%"></span></span></li>`).join('')}</ul>
      </div></div>`;
    }
    if (k === 'clients:csv') {
      return `<div class="lib-art lib-art--csv" aria-hidden="true"><div class="lib-sheet">
        <div class="lib-sheet__row lib-sheet__row--h"><span>Name</span><span>Service</span><span>Visits</span></div>
        ${DEMO.clients.slice(0, 6).map(c => `<div class="lib-sheet__row"><span>${esc(c.name)}</span><span>${esc(c.service.replace(/ \(.*\)/, ''))}</span><span class="tnum">${c.visits}</span></div>`).join('')}
      </div></div>`;
    }
    if (it.note) {
      return `<div class="lib-art lib-art--note" aria-hidden="true"><div class="lib-note">
        <p class="lib-note__t">${esc(it.note.title)}</p>
        <span class="lib-note__wave">${waveBars(it.note.id, 34, 1)}</span>
        <ul class="lib-note__list">${it.note.summary.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      </div></div>`;
    }
    if (k.startsWith('chat:')) return chatArt(DEMO.chat.map(m => ({ c: m.from === 'conroy', text: m.text })), false);
    if (k === 'card:png') {
      if (cardURL) return `<div class="lib-art lib-art--bcard lib-art--bcard-img" aria-hidden="true">${cardImg(cardURL)}</div>`;
      setTimeout(hydrateCards, 0);                       // the real card (with its QR code) replaces this drawing once rendered
      const [l1, l2] = curly(B.name).split(/ (?=Beauty)/);
      return `<div class="lib-art lib-art--bcard" data-card-art aria-hidden="true"><div class="lib-bcard">
        <p class="lib-bcard__name">${esc(l1)}<br>${esc(l2 || '')}</p>
        <p class="lib-bcard__tag">${esc(B.tagline)}</p>
        <span class="lib-bcard__rule"></span>
        <p class="lib-bcard__who">${esc(B.owner)} · Owner</p>
        <p class="lib-bcard__line tnum">${esc(B.phone)}</p>
        <p class="lib-bcard__line">${esc(B.area)}</p>
      </div></div>`;
    }
    return `<div class="lib-art" aria-hidden="true">${icon('file', { size: 48 })}</div>`;
  }

  /* ================================================================ refs + state */
  const $ = s => root.querySelector(s);
  const browse = $('.lib-browse'), grid = $('.lib-grid'), input = $('#lib-q'), clearBtn = $('.lib-search__clear'), countEl = $('#lib-count');
  const chips = [...root.querySelectorAll('.lib-chips [role="radio"]')];
  const emptyEl = $('.lib-empty'), selectBtn = $('.lib-select'), zipBar = $('.lib-zip'), zipBtn = $('[data-zip]');
  let lis = new Map();
  const state = { f: 'all', q: '', selecting: false, sel: new Set() };
  let visible = [];

  /* ---------------------------------------------------------------- masonry: each card spans as many 2px rows as it is tall */
  let layoutRaf = 0;
  function layout() {
    layoutRaf = 0;
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 16;
    [...grid.children].forEach(li => {
      if (li.hidden) return;
      const h = li.firstElementChild.getBoundingClientRect().height;
      li.style.gridRowEnd = `span ${Math.max(1, Math.ceil((h + gap) / 2))}`;
    });
  }
  const queueLayout = () => { if (!layoutRaf) layoutRaf = requestAnimationFrame(layout); };
  const ro = 'ResizeObserver' in window ? new ResizeObserver(queueLayout) : null;
  ctx.onCleanup(() => { ro?.disconnect(); cancelAnimationFrame(layoutRaf); });

  /** (Re)build the grid from `items` (first paint, and when something new is made while this screen is open). */
  function paintGrid() {
    ro?.disconnect();
    grid.innerHTML = gridHTML();
    lis = new Map([...grid.querySelectorAll('.lib-item')].map(li => [li.dataset.id, li]));
    [...grid.children].forEach(li => ro?.observe(li.firstElementChild));
    state.sel.forEach(id => { if (!byId.has(id)) state.sel.delete(id); });
    // made pictures: learn their real shape from the thumbnail so the masonry and the viewer fit them
    items.filter(it => it.origin === 'made' && it.thumbURL && (it.type === 'image' || it.type === 'video')).forEach(it => {
      const im = new Image();
      im.onload = () => {
        if (!im.naturalWidth || !im.naturalHeight) return;
        const ar = Math.min(2, Math.max(.5, im.naturalWidth / im.naturalHeight));
        it.ar = ar; it.arCSS = String(ar);
        const m = lis.get(it.id)?.querySelector('.lib-card__media');
        if (m) { m.style.setProperty('--ar', it.arCSS); queueLayout(); }
      };
      im.src = it.thumbURL;
    });
    browse.hidden = starter();
    if (state.selecting && starter()) setSelecting(false);
  }

  /* ---------------------------------------------------------------- filter + search (live count, empty state, FLIP) */
  const words = () => norm(state.q).split(/\s+/).filter(Boolean);
  const matches = (it, w) => w.every(x => it.hay.includes(x));
  function highlight(text, w) {
    if (!w.length) return esc(text);
    const low = norm(text), marks = [];
    w.forEach(x => { let i = low.indexOf(x); while (i > -1) { marks.push([i, i + x.length]); i = low.indexOf(x, i + x.length); } });
    if (!marks.length) return esc(text);
    marks.sort((a, b) => a[0] - b[0]);
    let out = '', at = 0;
    marks.forEach(([a, b]) => { if (a < at) a = at; if (b <= a) return; out += esc(text.slice(at, a)) + `<mark class="lib-hit">${esc(text.slice(a, b))}</mark>`; at = b; });
    return out + esc(text.slice(at));
  }

  function render({ animate = false } = {}) {
    const w = words();
    const inQ = items.filter(it => matches(it, w));
    visible = inQ.filter(it => state.f === 'all' || it.type === state.f);
    const vis = new Set(visible.map(it => it.id));
    const before = animate && !ctx.reduceMotion ? new Map([...lis].filter(([, li]) => !li.hidden).map(([id, li]) => [id, li.getBoundingClientRect()])) : null;
    items.forEach(it => {
      const li = lis.get(it.id), on = vis.has(it.id);
      if (!li) return;
      li.hidden = !on;
      if (!on) return;
      li.querySelector('[data-title]').innerHTML = highlight(it.title, w);
      const inTitle = w.length && w.every(x => it.titleN.includes(x));
      li.querySelector('[data-meta]').innerHTML = w.length && !inTitle && it.where
        ? `<span class="lib-card__where">${icon('search', { size: 14 })}${esc(it.where)}</span>`
        : `${esc(data.relDay(it.made, today))}${it.bytes ? ` · <span class="tnum">${fmtBytes(it.bytes)}</span>` : ''}`;
    });
    // group headings (the sample salon with things of its own): hide a group with nothing showing
    grid.querySelectorAll('[data-sep]').forEach(sep => {
      const n = visible.filter(it => (sep.dataset.sep === 'mine') === !it.sample).length;
      sep.hidden = !n; sep.querySelector('[data-sep-n]').textContent = n;
    });
    // chip counts follow the search
    FILTERS.forEach(f => { const n = f.id === 'all' ? inQ.length : inQ.filter(it => it.type === f.id).length; root.querySelector(`[data-count="${f.id}"]`).textContent = n; });

    // the live count (aria-live) + empty state
    const F = FILTERS.find(f => f.id === state.f);
    const noun = state.f === 'all' ? ['file', 'files'] : [F.one, F.many];
    const n = visible.length;
    countEl.textContent = state.q.trim()
      ? (n ? `${plural(n, ...noun)} for “${state.q.trim()}”` : `No ${noun[1]} for “${state.q.trim()}”`)
      : (n ? `${plural(n, ...noun)} · newest first` : `No ${noun[1]} yet`);
    emptyEl.hidden = n > 0;
    if (!n) {
      emptyEl.querySelector('.lib-empty__text').textContent = state.q.trim()
        ? `Nothing in ${state.f === 'all' ? 'your Library' : F.label.toLowerCase()} matches “${state.q.trim()}”. Try another word, or ask Conroy to make it.`
        : `No ${F.label.toLowerCase()} yet. Ask Conroy to make one and it shows up here.`;
    }
    grid.hidden = !n;
    layout();

    if (before) {
      let k = 0;
      visible.forEach(it => {
        const li = lis.get(it.id), a = before.get(it.id), b = li.getBoundingClientRect();
        if (a) {
          const dx = a.left - b.left, dy = a.top - b.top;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) li.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
        } else {
          li.animate([{ opacity: 0, transform: 'translateY(14px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: Math.min(k++, 5) * 35, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
        }
      });
    }
    syncSelection();
  }

  // chips: a radio group (arrows move + select)
  const pick = (chip, focus) => {
    if (state.f === chip.dataset.f) return;
    state.f = chip.dataset.f;
    chips.forEach(c => { const on = c === chip; c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; });
    if (focus) chip.focus();
    chip.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
    render({ animate: true });
  };
  chips.forEach((c, i) => {
    c.addEventListener('click', () => pick(c), { signal: ctx.signal });
    c.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const to = d ? (i + d + chips.length) % chips.length : e.key === 'Home' ? 0 : e.key === 'End' ? chips.length - 1 : null;
      if (to == null) return; e.preventDefault(); pick(chips[to], true);
    }, { signal: ctx.signal });
  });

  let qTimer = 0;
  input.addEventListener('input', () => {
    clearBtn.hidden = !input.value;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = input.value; render({ animate: true }); }, 90);
  }, { signal: ctx.signal });
  input.addEventListener('keydown', e => { if (e.key === 'Escape' && input.value) { e.preventDefault(); clearSearch(true); } }, { signal: ctx.signal });
  const clearSearch = (focus) => { input.value = ''; clearBtn.hidden = true; state.q = ''; render({ animate: true }); if (focus) input.focus(); };
  clearBtn.addEventListener('click', () => clearSearch(true), { signal: ctx.signal });
  emptyEl.querySelector('[data-clear]').addEventListener('click', () => {
    input.value = ''; clearBtn.hidden = true; state.q = '';
    pick(chips[0]); render({ animate: true }); input.focus();
  }, { signal: ctx.signal });
  // "/" jumps to search on computers
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || viewer.open || browse.hidden) return;
    const tg = e.target; if (tg.closest && tg.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (document.querySelector('.sheet-layer')) return;
    e.preventDefault(); input.focus();
  }, { signal: ctx.signal });
  ctx.onCleanup(() => clearTimeout(qTimer));

  /* ---------------------------------------------------------------- per-item Download (the shared Download sheet) */
  grid.addEventListener('click', e => {
    const dl = e.target.closest('[data-dl]');
    if (dl) { const it = byId.get(dl.closest('.lib-item').dataset.id); if (it) openSheetFor(it); return; }
    const open = e.target.closest('.lib-card__open');
    if (!open) return;
    const id = open.closest('.lib-item').dataset.id;
    if (state.selecting) toggleSel(id); else viewer.show(id, open);
  }, { signal: ctx.signal });

  /* ================================================================ SELECT MODE → Download N as ZIP */
  function setSelecting(on) {
    state.selecting = on;
    if (!on) state.sel.clear();
    root.classList.toggle('is-selecting', on);
    selectBtn.setAttribute('aria-pressed', on);
    selectBtn.querySelector('span').textContent = on ? 'Done' : 'Select';
    zipBar.hidden = !on;
    setShell({ fab: !on, toastLift: on ? zipBar.offsetHeight + 14 : 0 });
    lis.forEach((li, id) => {
      const it = byId.get(id), open = li.querySelector('.lib-card__open'), dl = li.querySelector('[data-dl]');
      if (on) { open.setAttribute('role', 'checkbox'); open.setAttribute('aria-label', `Select ${it.title}`); }
      else { open.removeAttribute('role'); open.removeAttribute('aria-checked'); open.setAttribute('aria-label', `Open ${it.title}, ${TYPE_NAME[it.type].toLowerCase()}`); }
      dl.hidden = on;
    });
    syncSelection();
    announce(on ? 'Select mode. Tap files to pick them, then download them as one ZIP.' : 'Select mode off');
    if (on && !ctx.reduceMotion) zipBar.animate([{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }
  function toggleSel(id) {
    if (state.sel.has(id)) state.sel.delete(id); else { state.sel.add(id); haptic(8); }
    syncSelection();
  }
  function syncSelection() {
    const visIds = new Set(visible.map(it => it.id));
    lis.forEach((li, id) => {
      const on = state.selecting && state.sel.has(id);
      li.classList.toggle('is-selected', on);
      if (state.selecting) li.querySelector('.lib-card__open').setAttribute('aria-checked', on);
    });
    const n = state.sel.size;
    zipBar.querySelector('[data-n]').textContent = n;
    zipBar.querySelector('[data-word]').textContent = n === 1 ? 'file selected' : 'files selected';
    const allOn = visible.length > 0 && visible.every(it => state.sel.has(it.id));
    const allBtn = zipBar.querySelector('.lib-zip__all');
    allBtn.textContent = allOn ? 'Clear' : visIds.size === items.length ? 'Select all' : `Select all ${visible.length}`;
    if (zipBtn.dataset.state !== 'preparing') {
      zipBtn.disabled = n === 0;
      setDlState(zipBtn, 'idle', { label: n ? `Download ${n} as ZIP` : 'Pick files to download' });
    }
  }
  selectBtn.addEventListener('click', () => setSelecting(!state.selecting), { signal: ctx.signal });
  zipBar.querySelector('.lib-zip__all').addEventListener('click', () => {
    const allOn = visible.length > 0 && visible.every(it => state.sel.has(it.id));
    visible.forEach(it => (allOn ? state.sel.delete(it.id) : state.sel.add(it.id)));
    syncSelection();
  }, { signal: ctx.signal });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.selecting && !viewer.open && !document.querySelector('.sheet-layer') && e.target !== input) setSelecting(false); }, { signal: ctx.signal });

  async function zipEntries(it, missing) {
    const f = it.formats[0], dir = FOLDER[it.type] || 'files';
    if (f.url) return [{ name: `${dir}/${f.filename}`, url: f.url }];
    if (it.origin === 'made') {
      const b = await getMadeBlob(it.id).catch(() => null);
      if (!b || !b.size) { missing.push(it.title); return []; }
      return [{ name: `${dir}/${f.filename}`, data: b }];
    }
    return [{ name: `${dir}/${f.filename}`, data: await f.make() }];
  }
  let zipSettle = 0;
  zipBtn.addEventListener('click', async () => {
    if (zipBtn.dataset.state === 'preparing' || !state.sel.size) return;
    clearTimeout(zipSettle);
    const chosen = items.filter(it => state.sel.has(it.id)), n = chosen.length;
    setDlState(zipBtn, 'preparing', { label: `Packing 1 of ${n}…`, progress: .02 });
    announce(`Packing ${n} files into one ZIP`);
    try {
      const entries = [], missing = [];
      const names = new Set();
      for (let i = 0; i < n; i++) {
        setDlState(zipBtn, 'preparing', { label: `Packing ${i + 1} of ${n}…`, progress: (i / n) * .6 });
        for (const e of await zipEntries(chosen[i], missing)) {           // two files can share a name: keep both
          let nmE = e.name, k = 2; while (names.has(nmE)) nmE = e.name.replace(/(\.[^./]+)?$/, m => `-${k++}${m}`);
          names.add(nmE); entries.push({ ...e, name: nmE });
        }
      }
      const whose = sample ? `${B.name} (sample demo data)` : bizName || 'Meet Conroy';
      entries.push({ name: 'README.txt', data: `Meet Conroy · your files\n${whose}\nMade ${fmtLong(today)}\n\n${chosen.filter(it => !missing.includes(it.title)).map(it => `- ${it.title} (${it.formats[0].label})`).join('\n')}\n${missing.length ? `\nNot on this device any more, so not included:\n${missing.map(m => `- ${m}`).join('\n')}\n` : ''}\nDownloading keeps a copy for you. It doesn't use your plan.\n` });
      const blob = await makeZip(entries, { onProgress: p => zipBtn.style.setProperty('--p', .6 + p * .4) });
      const r = await save({ filename: `meet-conroy-${n}-file${n === 1 ? '' : 's'}-${today}.zip`, mime: 'application/zip', data: blob, title: `${n} files from Meet Conroy` });
      if (r.ok) {
        const done = r.method === 'share' ? 'Shared' : 'Saved';
        setDlState(zipBtn, 'saved', { label: done }); haptic([10, 40, 16]);
        announce(`${done} ${n} files as one ZIP. ${r.where}`);
        ui.toast(`${done} ${n} file${n === 1 ? '' : 's'} as a ZIP (${fmtBytes(blob.size)})`, { tone: 'success', icon: 'check', quiet: true });
        zipSettle = setTimeout(() => { if (zipBtn.isConnected && zipBtn.dataset.state === 'saved') setDlState(zipBtn, 'settled', { label: 'Saved · Download again' }); }, 4000);
      } else if (r.method === 'preview') {
        setDlState(zipBtn, 'idle', { label: `Download ${n} as ZIP` });
        ui.openSheet({ title: 'Your ZIP is ready', eyebrow: 'Download', body: `<p class="small muted">${esc(r.where)}</p>${r.url ? `<a class="btn btn--solid" href="${r.url}" download="meet-conroy-files.zip">${icon('zip')}<span>Open the ZIP</span></a>` : ''}` });
      } else {
        setDlState(zipBtn, 'idle', { label: `Download ${n} as ZIP` });
        if (!r.cancelled) ui.toast(r.where || "Couldn't save that. Try again.", { tone: 'warn', icon: 'alert' });
      }
    } catch (e) {
      console.error(e);
      setDlState(zipBtn, 'idle', { label: `Download ${n} as ZIP` });
      ui.toast("Couldn't pack that ZIP. Check your connection and try again.", { tone: 'warn', icon: 'alert' });
    }
  }, { signal: ctx.signal });
  ctx.onCleanup(() => clearTimeout(zipSettle));

  /* ================================================================ THE VIEWER (full screen) */
  const viewer = makeViewer();
  ctx.onCleanup(() => viewer.destroy());

  function makeViewer() {
    const SHELL = ['app', 'tabbar', 'fab-mic'];
    let el = null, list = [], idx = 0, opener = null, release = null, inerted = [], prevOverflow = '', busy = false;
    let urls = [], hydrateToken = 0;
    const api = { open: false, show, close, destroy };
    const revoke = () => { urls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }); urls = []; };

    function build() {
      el = document.createElement('div');
      el.className = 'lib-viewer';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'lv-title');
      el.style.setProperty('--brand', brand); el.style.setProperty('--brand-ink', inkOn(brand));
      el.innerHTML = `
        <div class="lib-viewer__bg" aria-hidden="true"><span class="lib-viewer__glow"></span></div>
        <header class="lib-viewer__top">
          <button class="btn btn--icon lib-viewer__close" type="button" aria-label="Close the viewer">${icon('close')}</button>
          <p class="lib-viewer__count"><span class="sr-only">File </span><span class="tnum" data-cur>1</span><span aria-hidden="true"> / </span><span class="sr-only"> of </span><span class="tnum" data-total>1</span></p>
          <span class="pill pill--caps lib-viewer__sample">Sample</span>
        </header>
        <div class="lib-viewer__stage">
          <button class="btn btn--icon lib-viewer__nav lib-viewer__nav--prev" type="button" aria-label="Previous file" data-nav="-1">${icon('chevron-left')}</button>
          <div class="lib-viewer__frame"><div class="lib-viewer__media"></div></div>
          <button class="btn btn--icon lib-viewer__nav lib-viewer__nav--next" type="button" aria-label="Next file" data-nav="1">${icon('chevron-right')}</button>
        </div>
        <footer class="lib-viewer__foot">
          <div class="lib-viewer__info">
            <h2 class="lib-viewer__title" id="lv-title"></h2>
            <p class="lib-viewer__meta"></p>
            <a class="btn btn--quiet btn--sm lib-viewer__link" href="#home"></a>
          </div>
          <div class="lib-viewer__actions">
            <button class="btn btn--icon lib-viewer__pn" type="button" aria-label="Previous file" data-nav="-1">${icon('chevron-left')}</button>
            ${ui.dlButton({ label: 'Download', variant: 'gold', size: 'lg', attrs: 'data-vdl' })}
            <button class="btn btn--icon lib-viewer__pn" type="button" aria-label="Next file" data-nav="1">${icon('chevron-right')}</button>
          </div>
        </footer>
        <p class="sr-only" aria-live="polite" data-live></p>`;
      const host = document.getElementById('sheet-root');
      document.body.insertBefore(el, host || null);
      el.addEventListener('click', e => {
        const nav = e.target.closest('[data-nav]'); if (nav) { go(Number(nav.dataset.nav)); return; }
        if (e.target.closest('.lib-viewer__close')) { close(); return; }
        if (e.target.closest('[data-vdl]')) { const it = list[idx]; if (it) openSheetFor(it); return; }
        if (e.target.closest('.lib-viewer__link')) { close({ instant: true }); return; }
        // a tap on the empty backdrop around the media closes (computers)
        if (e.target.classList.contains('lib-viewer__stage') && ui.isDesktop()) close();
      });
      wireSwipe();
    }

    function onKey(e) {
      if (!api.open || document.querySelector('.sheet-layer')) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.target.tagName === 'VIDEO') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    }
    let resizeRaf = 0;
    const onResize = () => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(() => size(el.querySelector('.lib-viewer__media'), list[idx])); };

    /** Fit the media box (same shape as the card) inside the stage. */
    function size(box, it) {
      if (!box || !it) return;
      const fr = el.querySelector('.lib-viewer__frame').getBoundingClientRect();
      const w = Math.min(fr.width, fr.height * it.ar), h = w / it.ar;
      box.style.width = `${Math.floor(w)}px`; box.style.height = `${Math.floor(h)}px`;
    }
    /** Made files open full size from this device (the grid only holds a small thumbnail). */
    async function hydrate(box, it) {
      const token = ++hydrateToken;
      const b = await getMadeBlob(it.id).catch(() => null);
      if (token !== hydrateToken || !api.open || !box.isConnected) return;
      if (!b) { box.insertAdjacentHTML('beforeend', `<p class="lib-gone">${icon('alert', { size: 18 })}<span>This file isn't on this device any more.</span></p>`); return; }
      const media = box.querySelector('[data-hydrate]'), txt = box.querySelector('[data-hydrate-text]');
      if (media) { const u = URL.createObjectURL(b); urls.push(u); media.src = u; }
      if (txt) { try { const s = await b.text(); if (token === hydrateToken) txt.textContent = s.length > 8000 ? s.slice(0, 8000) + '…' : s || ' '; } catch (e) { txt.textContent = ''; } }
    }
    function fill(it) {
      const box = el.querySelector('.lib-viewer__media');
      box.querySelector('video')?.pause();
      revoke();
      box.dataset.type = it.type;
      box.dataset.origin = it.origin;
      box.innerHTML = mediaHTML(it, true);
      size(box, it);
      if (it.origin === 'made') hydrate(box, it);
      el.querySelector('[data-cur]').textContent = idx + 1;
      el.querySelector('[data-total]').textContent = list.length;
      const title = el.querySelector('#lv-title');
      title.textContent = it.title;
      if (it.sample) title.removeAttribute('translate'); else title.setAttribute('translate', 'no');
      el.querySelector('.lib-viewer__sample').hidden = !it.sample;
      const bits = [it.origin === 'made' ? KIND_NAME[it.kind] || TYPE_NAME[it.type] : TYPE_NAME[it.type], it.formats.map(f => f.label).join(' · '), data.relDay(it.made, today)];
      if (it.bytes) bits.splice(2, 0, fmtBytes(it.bytes));
      el.querySelector('.lib-viewer__meta').innerHTML = bits.map(b => `<span>${esc(b)}</span>`).join('');
      const link = el.querySelector('.lib-viewer__link');
      link.hidden = !it.link;
      if (it.link) { link.href = it.link.href; link.innerHTML = `<span>${esc(it.link.label)}</span>${icon('arrow-right', { cls: 'arrow' })}`; }
      const vdl = el.querySelector('[data-vdl]');
      setDlState(vdl, 'idle', { label: `Download ${it.formats[0].label}` });
      vdl.querySelector('.dl__tag')?.remove();
      vdl.setAttribute('aria-label', `Download ${it.title}`);
      const multi = list.length > 1;
      el.querySelectorAll('[data-nav]').forEach(b => { b.hidden = !multi; });
      el.querySelector('[data-live]').textContent = `${it.title}, ${idx + 1} of ${list.length}`;
    }

    function show(id, from) {
      if (api.open) return;
      list = visible.length ? visible.slice() : items.slice();
      idx = Math.max(0, list.findIndex(it => it.id === id));
      if (!list[idx]) return;
      if (!el) build();
      opener = from || document.activeElement;
      api.open = true;
      el.classList.remove('is-closing');
      el.classList.add('is-open');
      fill(list[idx]);
      inerted = SHELL.map(i => document.getElementById(i)).filter(n => n && !n.inert);
      inerted.forEach(n => { n.inert = true; });
      prevOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      release = trapFocus(el, { initial: el.querySelector('.lib-viewer__close') });
      document.addEventListener('keydown', onKey);
      addEventListener('resize', onResize);
      zoom(from, 'in');
    }

    /** The open/close motion: the media grows out of (or back into) its card. */
    function zoom(from, dir) {
      const box = el.querySelector('.lib-viewer__media');
      const card = from && from.closest ? from.closest('.lib-item')?.querySelector('.lib-card__media') : null;
      if (ctx.reduceMotion) return Promise.resolve();
      const ui1 = [el.querySelector('.lib-viewer__bg'), el.querySelector('.lib-viewer__top'), el.querySelector('.lib-viewer__foot'), ...el.querySelectorAll('.lib-viewer__nav')];
      const fadeKF = dir === 'in' ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }];
      ui1.forEach((n, i) => n.animate(fadeKF, { duration: dir === 'in' ? 300 : 220, delay: dir === 'in' && i > 0 ? 60 : 0, easing: 'ease', fill: 'both' }));
      const r = card && card.getBoundingClientRect(), b = box.getBoundingClientRect();
      const onScreen = r && r.bottom > 0 && r.top < innerHeight && r.width > 0;
      let a;
      if (onScreen) {
        const s = r.width / b.width, dx = r.left + r.width / 2 - (b.left + b.width / 2), dy = r.top + r.height / 2 - (b.top + b.height / 2);
        const from_ = { transform: `translate(${dx}px,${dy}px) scale(${s})`, borderRadius: `${22 / s}px` }, to = { transform: 'none', borderRadius: '18px' };
        a = box.animate(dir === 'in' ? [from_, to] : [to, from_], { duration: dir === 'in' ? 380 : 300, easing: dir === 'in' ? 'cubic-bezier(.2,.8,.2,1)' : 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
      } else {
        a = box.animate(dir === 'in' ? [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 260, easing: 'ease', fill: 'both' });
      }
      return a.finished.catch(() => {}).then(() => { if (dir === 'in') { a.cancel(); ui1.forEach(n => n.getAnimations().forEach(x => x.cancel())); } });
    }

    async function close({ instant = false } = {}) {
      if (!api.open) return;
      api.open = false;
      hydrateToken++;
      document.removeEventListener('keydown', onKey);
      removeEventListener('resize', onResize);
      release?.(); release = null;
      el.querySelector('video')?.pause();
      // zoom back into the card of the file we are on (it may differ from the one we opened)
      const cur = list[idx], li = cur && lis.get(cur.id);
      const target = li && !li.hidden ? li.querySelector('.lib-card__open') : null;
      el.classList.add('is-closing');
      if (!instant) await zoom(target || opener, 'out');
      el.classList.remove('is-open', 'is-closing');
      el.getAnimations({ subtree: true }).forEach(a => a.cancel());
      revoke();
      inerted.forEach(n => { n.inert = false; }); inerted = [];
      document.documentElement.style.overflow = prevOverflow;
      const back = target || opener;
      if (!instant && back && back.isConnected) back.focus({ preventScroll: true });
    }

    /** Next/previous (wraps around), with a direction-aware slide. */
    function go(d, fromSwipe = false) {
      if (!api.open || busy || list.length < 2) return;
      const box = el.querySelector('.lib-viewer__media');
      idx = (idx + d + list.length) % list.length;
      if (ctx.reduceMotion) { fill(list[idx]); return; }
      busy = true;
      const out = box.animate([{ transform: fromSwipe ? box.style.transform || 'none' : 'none', opacity: 1 }, { transform: `translateX(${-d * 60}px) scale(.97)`, opacity: 0 }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
      out.finished.catch(() => {}).then(() => {
        box.style.transform = '';
        fill(list[idx]);
        out.cancel();
        box.animate([{ transform: `translateX(${d * 70}px) scale(.97)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
        busy = false;
      });
    }

    function wireSwipe() {
      const stage = el.querySelector('.lib-viewer__stage');
      let x0 = null, y0 = 0, dx = 0, id = null, horizontal = null;
      stage.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' || e.target.closest('button')) return;
        const v = e.target.closest('video');
        if (v) { const r = v.getBoundingClientRect(); if (e.clientY > r.bottom - 64) return; }   // leave the video's own controls alone
        if (e.target.closest('.lib-text')) return;                                             // let long text scroll
        x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId; horizontal = null;
      });
      stage.addEventListener('pointermove', e => {
        if (x0 == null || e.pointerId !== id) return;
        dx = e.clientX - x0; const dy = e.clientY - y0;
        if (horizontal == null && Math.abs(dx) + Math.abs(dy) > 8) horizontal = Math.abs(dx) > Math.abs(dy);
        if (!horizontal) return;
        el.querySelector('.lib-viewer__media').style.transform = `translateX(${dx}px) rotate(${dx / 60}deg)`;
      });
      const end = e => {
        if (x0 == null || (e && e.pointerId !== id)) return;
        const box = el.querySelector('.lib-viewer__media');
        x0 = null;
        if (horizontal && Math.abs(dx) > 56) go(dx < 0 ? 1 : -1, true);
        else if (horizontal) { const tr = box.style.transform; box.style.transform = ''; if (!ctx.reduceMotion) box.animate([{ transform: tr }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' }); }
      };
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', end);
    }

    function destroy() {
      if (api.open) {
        api.open = false;
        document.removeEventListener('keydown', onKey); removeEventListener('resize', onResize); release?.();
        inerted.forEach(n => { n.inert = false; });
        document.documentElement.style.overflow = prevOverflow;
      }
      hydrateToken++;
      revoke();
      el?.remove(); el = null;
    }
    return api;
  }

  /* ================================================================ first paint + the one orchestrated moment */
  paintHero();
  paintStarter();
  paintGrid();
  render();

  // something made elsewhere while this screen is open (another tab, a sheet) shows up at once
  let madeRaf = 0;
  document.addEventListener('mc:made', e => {
    if (e.detail?.businessId && e.detail.businessId !== biz.id) return;
    cancelAnimationFrame(madeRaf);
    madeRaf = requestAnimationFrame(() => {
      if (!root.isConnected || viewer.open) return;
      const wasStarter = starter();
      buildItems(); paintGrid(); render();
      if (wasStarter !== starter()) { paintHero(); paintStarter(); root.querySelector('.lib-hero').classList.add('is-in'); }
    });
  }, { signal: ctx.signal });
  ctx.onCleanup(() => cancelAnimationFrame(madeRaf));

  const hero = $('.lib-hero');
  const launching = document.documentElement.classList.contains('launch-on');
  const enter = () => {
    if (!root.isConnected) return;
    hero.classList.add('is-in');
    root.classList.add('is-in');
    if (ctx.reduceMotion) return;
    const firstCards = starter() ? [...root.querySelectorAll('.lib-slot')] : visible.slice(0, 6).map(it => lis.get(it.id));
    firstCards.forEach((li, i) => {
      li.animate([{ opacity: 0, transform: 'translateY(16px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 40 + i * 35, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
      li.classList.add('is-glint');
    });
  };
  if (ctx.reduceMotion || !launching) enter();
  else ctx.launch.then(() => requestAnimationFrame(enter));
  document.fonts?.ready.then(() => { if (root.isConnected) layout(); });

  // deep link: #library?item=promo-clip opens that file in the viewer (any item: sample, made or chat). Always after
  // ctx.launch: the launch has played and the person is past the lock (js/lock.js), never behind it
  const deep = ctx.params.get('item');
  if (deep && byId.has(deep) && !starter()) {
    const open = () => { if (root.isConnected && lis.get(deep)) viewer.show(deep, lis.get(deep).querySelector('.lib-card__open')); };
    ctx.launch.then(() => { if (launching) setTimeout(open, 120); else requestAnimationFrame(() => requestAnimationFrame(open)); });
  }
}
