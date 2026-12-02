// #library · EVERYTHING YOU'VE MADE. Owned by the Library builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/library.css
//   1. Hero (eyebrow + caps headline) and two shelves: Smart Notes and Purchases (the Library tab is how phones reach them)
//   2. Live search (aria-live count, empty state) + filter chips (All · Images · Videos · Documents · Notes · Chats)
//   3. A masonry grid of real sample files, each with a type badge and its own Download (the shared Download sheet)
//   4. The full-screen viewer: prev/next, swipe, ←/→/Esc, "3 / 12", focus trap, zooms out of the card, Download
//   5. Select mode → "Download 3 as ZIP" (a real ZIP built on the device with jszip)
// The one orchestrated moment: the headline rises line by line, then the first five cards cascade in with a gold glint.
// Everything here is SAMPLE data for the demo salon. Files are real: local media, or made on the device (PDF, CSV, TXT…).
import { makePDF, makeZip, csv, save, slug, canvasToBlob, fmtBytes } from '../downloads.js';
import { setDlState, announce, haptic, trapFocus, setShell } from '../ui.js';
import { noteMarkdown, noteText, notePDF, waveBars } from './notes.js';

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
// media shape per item in the grid (the masonry rhythm) and in the viewer
const AR = { 'promo-silk-press': [4, 5], 'promo-silk-press-square': [1, 1], 'promo-clip': [4, 5], 'card-png': [5, 4], 'inv-0042': [4, 5],
  'inv-0041': [4, 5], 'report-monday': [3, 4], 'report-health': [1, 1], 'clients-csv': [1, 1], 'note-supplier': [4, 5], 'note-sunday': [1, 1], 'chat-sunday': [4, 5] };

const curly = s => String(s).replace(/'/g, '’');
const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").normalize('NFKD').replace(/[̀-ͯ]/g, '');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const today = data.jaToday();
  const B = DEMO.business;
  const fmtLong = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  /* ================================================================ the items (from DEMO.library, newest first) */

  function enrich(it) {
    const [aw, ah] = AR[it.id] || (it.w && it.h ? [it.w, it.h] : [4, 5]);
    const x = { ...it, ar: aw / ah, arCSS: `${aw}/${ah}`, extra: '', where: '' };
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
      x.extra = 'video clip promo mp4'; x.where = '';
    } else if (it.type === 'image') {
      x.extra = 'image picture promo poster'; x.where = '';
    }
    x.hay = norm(`${it.title} ${TYPE_NAME[it.type]} ${FILTERS.find(f => f.id === it.type)?.label} ${it.format} ${x.extra}`);
    x.titleN = norm(it.title);
    x.formats = formatsFor(x);
    return x;
  }

  /* ================================================================ real files (item 140) */
  const fileBase = it => (it.inv ? `invoice-${it.inv.id}` : slug(it.title));
  function formatsFor(it) {
    const name = ext => `${fileBase(it)}.${ext}`;
    if (it.type === 'image' && it.src) return [
      { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', url: it.src, sizeHint: it.bytes, filename: name('png') },
      { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', url: it.thumb.jpg, filename: name('jpg') },
    ];
    if (it.type === 'video') return [{ id: 'mp4', label: 'MP4', ext: 'mp4', mime: 'video/mp4', url: it.src, sizeHint: it.bytes, filename: name('mp4') }];
    if (it.make === 'card:png') return [{ id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', make: cardPNG, filename: name('png') }];
    if (it.inv) return [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: () => invoicePDF(it.inv), filename: name('pdf') }];
    if (it.make === 'report:bottlenecks') return [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: reportPDF, filename: `monday-report-${DEMO.bottlenecks.week}.pdf` }];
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
      const t = chatText();
      return [
        { id: 'txt', label: 'TXT', ext: 'txt', make: () => t, sizeHint: new Blob([t]).size, filename: name('txt') },
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: chatPDF, filename: name('pdf') },
      ];
    }
    return [{ id: 'txt', label: 'TXT', ext: 'txt', make: () => `${it.title}\nSample file from the Meet Conroy demo.\n`, filename: name('txt') }];
  }

  const invoicePDF = inv => makePDF({
    eyebrow: inv.status === 'quote' ? 'Quote' : 'Invoice', title: `${inv.status === 'quote' ? 'Quote' : 'Invoice'} ${inv.id}`,
    subtitle: `${B.name} · for ${inv.client}`,
    meta: [`Issued ${data.fmtDate(inv.issued, { day: 'numeric', month: 'short', year: 'numeric' })}`, `Due ${data.fmtDate(inv.due, { day: 'numeric', month: 'short', year: 'numeric' })}`, inv.status === 'paid' ? 'Paid' : 'Not paid yet'],
    blocks: [
      { table: { head: ['Item', 'Qty', 'Price', 'Amount'], rows: inv.items.map(l => [l.desc, String(l.qty), data.jmd(l.price), data.jmd(data.lineTotal(l))]), align: ['left', 'right', 'right', 'right'], widths: [3.2, .8, 1.4, 1.4] } },
      { kv: [['Subtotal', data.jmd(data.invoiceTotal(inv))], ['Total', data.jmd(data.invoiceTotal(inv))]], strong: true },
      { p: `${B.name} · ${B.area} · ${B.phone}` },
      ...(inv.status === 'paid' ? [{ note: 'Paid. Thank you!' }] : []),
    ],
  });
  const reportPDF = () => makePDF({
    eyebrow: 'Monday Bottleneck report', title: 'Three things slowing you down',
    subtitle: `${B.name} · week of ${fmtLong(DEMO.bottlenecks.week)}`, meta: ['Sample data', 'Made by Conroy'],
    blocks: [
      { p: 'The three biggest things holding the business back this week, with what I saw and one easy fix for each.' },
      ...DEMO.bottlenecks.items.map(b => ({ rank: b.rank, title: b.title, body: `${b.impact}. My fix: ${b.fix}`, items: b.evidence })),
    ],
  });
  const healthPDF = () => {
    const H = DEMO.health;
    return makePDF({
      eyebrow: 'Business health check', title: 'Your business health check', subtitle: `${B.name} · ${fmtLong(H.ran)}`, meta: ['Sample data', 'Made by Conroy'],
      blocks: [
        { kv: [...H.sections.map(s => [s.name, `${s.score} / 100`]), ['Overall score', `${H.score} / 100`]], strong: true },
        { h: 'What I found' },
        ...H.findings.map(f => ({ p: `${f.tone === 'good' ? 'Working well' : 'Fix this'}: ${f.title}. ${f.detail}` })),
      ],
    });
  };
  const clientsCSV = () => csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, 'Last service': c.service, Visits: c.visits, Note: c.note })));
  const who = m => (m.from === 'conroy' ? 'Conroy' : B.owner);
  const chatText = () => `Chat with Conroy: Sunday post\n${B.name} · sample chat · ${fmtLong(data.findLibrary('chat-sunday')?.made || today)}\n\n`
    + DEMO.chat.map(m => `${who(m)}: ${m.text}${m.draft ? `\n  [Draft caption] ${m.draft.caption}` : ''}`).join('\n\n') + '\n';
  const chatPDF = () => makePDF({
    eyebrow: 'Chat transcript', title: 'Chat: Sunday post', subtitle: `${B.name} · with Conroy`, meta: ['Sample data'],
    blocks: DEMO.chat.flatMap(m => [{ h: who(m) }, { p: m.text }, ...(m.draft ? [{ note: `Draft caption: ${m.draft.caption}` }] : [])]),
  });

  /** Tasha's business card as a 1050×600 PNG (3.5 × 2 in at 300 dpi), drawn on the device. Sample artwork. */
  async function cardPNG() {
    const W = 1050, H = 600, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    try { await Promise.all([document.fonts.load('800 64px Cinzel'), document.fonts.load('700 26px Manrope'), document.fonts.load('600 24px Manrope')]); } catch (e) {}
    g.fillStyle = '#0C0D13'; g.fillRect(0, 0, W, H);
    const glow = (x, y, r, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(12,13,19,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
    glow(900, 60, 520, 'rgba(226,184,94,.22)'); glow(80, 600, 420, 'rgba(185,140,255,.14)');
    g.strokeStyle = 'rgba(226,184,94,.16)'; g.lineWidth = 2; g.beginPath();
    [[640, 120, 760, 120, 800, 160, 1050, 160], [700, 520, 820, 520, 850, 490, 1050, 490]].forEach(p => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); });
    g.stroke();
    const metal = g.createLinearGradient(70, 90, 620, 260);
    metal.addColorStop(0, '#FFF1C9'); metal.addColorStop(.25, '#F3D58C'); metal.addColorStop(.55, '#E2B85E'); metal.addColorStop(.8, '#B98443'); metal.addColorStop(1, '#F3D58C');
    g.strokeStyle = metal; g.lineWidth = 2; g.strokeRect(28, 28, W - 56, H - 56);
    g.fillStyle = metal; g.font = '800 66px Cinzel, serif'; g.textBaseline = 'alphabetic';
    const [l1, l2] = B.name.toUpperCase().replace(/'/g, '’').split(/ (?=BEAUTY)/);
    g.fillText(l1, 78, 160); g.fillText(l2 || '', 78, 236);
    g.fillStyle = '#ABA7B8'; g.font = '600 25px Manrope, sans-serif'; g.fillText(B.tagline, 80, 288);
    g.fillStyle = metal; g.fillRect(80, 318, 64, 3);
    g.fillStyle = '#F5F3EE'; g.font = '700 27px Manrope, sans-serif';
    g.fillText(`${B.owner} · Owner`, 80, 378);
    g.font = '600 24px Manrope, sans-serif'; g.fillStyle = '#D9D5E3';
    [`Phone / WhatsApp  ${B.phone}`, B.area, B.website.replace(/^https?:\/\//, '')].forEach((t, i) => g.fillText(t, 80, 426 + i * 38));
    g.textAlign = 'right'; g.fillStyle = '#E2B85E'; g.font = '800 19px Manrope, sans-serif';
    g.fillText('SAMPLE · DEMO', W - 70, H - 64);
    g.fillStyle = '#ABA7B8'; g.font = '600 21px Manrope, sans-serif';
    const sun = (DEMO.hours.sun || [])[0];
    if (sun) g.fillText(`Open Sundays ${data.fmtTime(sun[0])} to ${data.fmtTime(sun[1])}`, W - 70, H - 100);
    return canvasToBlob(c, 'image/png');
  }

  function openSheetFor(it) {
    return ui.openDownloadSheet({
      title: it.title, subtitle: `Sample · made ${data.relDay(it.made, today).toLowerCase()}`,
      thumb: it.type === 'image' && it.thumb ? { src: it.thumb.w480, alt: '' } : it.type === 'video' ? { src: it.poster, alt: '' }
        : { icon: it.note ? 'note' : it.make === 'clients:csv' ? 'users' : it.make === 'card:png' ? 'card' : it.type === 'chat' ? 'chat' : 'pdf' },
      formats: it.formats, defaultFormat: it.formats[0].id,
    });
  }

  // built here, after the generators above (formatsFor uses them)
  const items = DEMO.library.map((it, i) => ({ ...it, i })).sort((a, b) => (a.made < b.made ? 1 : a.made > b.made ? -1 : a.i - b.i))
    .map(it => enrich(it));
  const byId = new Map(items.map(it => [it.id, it]));

  /* ================================================================ markup */
  const purchasesReady = DEMO.purchases.filter(p => p.status === 'confirmed').length;
  const purchasesWaiting = DEMO.purchases.length - purchasesReady;
  const cover = DEMO.purchases.find(p => p.cover)?.cover;

  root.innerHTML = `
  <header class="lib-hero" aria-labelledby="lib-h">
    <div class="lib-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="lib-hero__copy">
      <div class="lib-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Your library</p><span class="pill pill--caps">Sample</span></div>
      <h1 class="display lib-hero__title" id="lib-h">
        <span class="mask"><span>EVERYTHING</span></span>
        <span class="mask"><span>${curly("YOU'VE")} <span class="gold">MADE.</span></span></span>
      </h1>
      <p class="lib-hero__lede">Every promo, invoice, note and chat, all in one place. Open it, share it, keep it. <strong>Downloading is free.</strong></p>
    </div>
    <nav class="lib-shelves" aria-label="More in your Library">
      <a class="card card--interactive lib-shelf" href="#notes">
        <span class="lib-shelf__art lib-shelf__art--wave" aria-hidden="true">${waveBars('lib-shelf', 22, 1.2)}</span>
        <span class="lib-shelf__text"><span class="lib-shelf__t">Smart Notes</span><span class="lib-shelf__s">${plural(DEMO.notes.length, 'note', 'notes')}<span class="lib-long"> · transcripts and summaries</span></span></span>
        ${icon('arrow-right', { cls: 'lib-shelf__go' })}
      </a>
      <a class="card card--interactive lib-shelf" href="#purchases">
        <span class="lib-shelf__art lib-shelf__art--cover" aria-hidden="true">${cover ? `<img src="${esc(cover.w480)}" alt="" width="480" height="640" loading="lazy" decoding="async">` : icon('bag')}</span>
        <span class="lib-shelf__text"><span class="lib-shelf__t">Purchases</span><span class="lib-shelf__s">${purchasesReady} ready${purchasesWaiting ? ` · ${purchasesWaiting} waiting<span class="lib-long"> for payment</span>` : ''}</span></span>
        ${icon('arrow-right', { cls: 'lib-shelf__go' })}
      </a>
    </nav>
  </header>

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

    <ul class="lib-grid" role="list" data-stagger>
      ${items.map(cardHTML).join('')}
    </ul>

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

  function cardHTML(it, idx) {
    const meta = `${esc(data.relDay(it.made, today))}${it.bytes ? ` · <span class="tnum">${fmtBytes(it.bytes)}</span>` : ''}`;
    const badgeIcon = { image: it.make === 'card:png' ? 'card' : 'image', video: 'video', document: it.make === 'clients:csv' ? 'users' : 'pdf', note: 'note', chat: 'chat' }[it.type];
    return `
      <li class="lib-item" data-id="${esc(it.id)}" data-type="${esc(it.type)}" style="--i:${Math.min(idx, 5)}">
        <article class="media-card lib-card">
          <button class="lib-card__open" type="button" aria-label="Open ${esc(it.title)}, ${TYPE_NAME[it.type].toLowerCase()}">
            <span class="media-card__media lib-card__media" style="--ar:${it.arCSS}">
              ${mediaHTML(it, false)}
              <span class="sample-tag"><span class="pill pill--caps">Sample</span></span>
              <span class="lib-fmt">${icon(badgeIcon)}${esc(it.format)}</span>
              <span class="lib-glint" aria-hidden="true"></span>
            </span>
          </button>
          <span class="lib-check" aria-hidden="true">${icon('check', { stroke: 3 })}</span>
          <div class="media-card__body lib-card__body">
            <div class="media-card__text">
              <p class="media-card__title lib-card__title" data-title>${esc(it.title)}</p>
              <p class="media-card__meta lib-card__meta" data-meta>${meta}</p>
            </div>
            <button class="btn btn--icon lib-card__dl" type="button" data-dl aria-label="Download ${esc(it.title)}, ${esc(it.formats[0].label)}">${icon('download')}</button>
          </div>
        </article>
      </li>`;
  }

  /** Media for the grid (small) or the viewer (big). Pictures and the clip are the real files; the rest is typographic art. */
  function mediaHTML(it, big) {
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

  /* ---------------------------------------------------------------- typographic art (sample artwork: fixed colours, like a thumbnail) */
  function artHTML(it) {
    const k = it.make || '';
    if (it.inv) {
      const inv = it.inv, paid = inv.status === 'paid';
      const stamp = paid ? '<span class="lib-paper__stamp lib-paper__stamp--paid">Paid</span>'
        : inv.status === 'overdue' ? '<span class="lib-paper__stamp lib-paper__stamp--due">Overdue</span>'
        : `<span class="lib-paper__stamp lib-paper__stamp--sent">Due ${esc(data.fmtDate(inv.due, { day: 'numeric', month: 'short' }))}</span>`;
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
    if (k.startsWith('chat:')) {
      return `<div class="lib-art lib-art--chat" aria-hidden="true"><div class="lib-chat">
        ${DEMO.chat.slice(0, 3).map(m => `<p class="lib-chat__b lib-chat__b--${m.from === 'conroy' ? 'c' : 't'}">${esc(m.text)}</p>`).join('')}
      </div></div>`;
    }
    if (k === 'card:png') {
      const [l1, l2] = curly(B.name).split(/ (?=Beauty)/);
      return `<div class="lib-art lib-art--bcard" aria-hidden="true"><div class="lib-bcard">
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
  const grid = $('.lib-grid'), input = $('#lib-q'), clearBtn = $('.lib-search__clear'), countEl = $('#lib-count');
  const chips = [...root.querySelectorAll('.lib-chips [role="radio"]')];
  const emptyEl = $('.lib-empty'), selectBtn = $('.lib-select'), zipBar = $('.lib-zip'), zipBtn = $('[data-zip]');
  const lis = new Map([...grid.children].map(li => [li.dataset.id, li]));
  const state = { f: 'all', q: '', selecting: false, sel: new Set() };
  let visible = items.slice();

  /* ---------------------------------------------------------------- masonry: each card spans as many 2px rows as it is tall */
  let layoutRaf = 0;
  function layout() {
    layoutRaf = 0;
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 16;
    lis.forEach(li => {
      if (li.hidden) return;
      const h = li.firstElementChild.getBoundingClientRect().height;
      li.style.gridRowEnd = `span ${Math.max(1, Math.ceil((h + gap) / 2))}`;
    });
  }
  const queueLayout = () => { if (!layoutRaf) layoutRaf = requestAnimationFrame(layout); };
  const ro = 'ResizeObserver' in window ? new ResizeObserver(queueLayout) : null;
  lis.forEach(li => ro?.observe(li.firstElementChild));
  ctx.onCleanup(() => { ro?.disconnect(); cancelAnimationFrame(layoutRaf); });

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
      li.hidden = !on;
      if (!on) return;
      li.querySelector('[data-title]').innerHTML = highlight(it.title, w);
      const inTitle = w.length && w.every(x => it.titleN.includes(x));
      li.querySelector('[data-meta]').innerHTML = w.length && !inTitle && it.where
        ? `<span class="lib-card__where">${icon('search', { size: 14 })}${esc(it.where)}</span>`
        : `${esc(data.relDay(it.made, today))}${it.bytes ? ` · <span class="tnum">${fmtBytes(it.bytes)}</span>` : ''}`;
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
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) li.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 440, easing: 'cubic-bezier(.2,.7,.2,1)' });
        } else {
          li.animate([{ opacity: 0, transform: 'translateY(18px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: Math.min(k++, 5) * 40, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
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
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || viewer.open) return;
    const t = e.target; if (t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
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
    if (on && !ctx.reduceMotion) zipBar.animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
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

  async function zipEntries(it) {
    const f = it.formats[0], dir = FOLDER[it.type] || 'files';
    if (f.url) return [{ name: `${dir}/${f.filename}`, url: f.url }];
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
      const entries = [];
      for (let i = 0; i < n; i++) {
        setDlState(zipBtn, 'preparing', { label: `Packing ${i + 1} of ${n}…`, progress: (i / n) * .6 });
        entries.push(...await zipEntries(chosen[i]));
      }
      entries.push({ name: 'README.txt', data: `Meet Conroy · your files\n${B.name} (sample demo data)\nMade ${fmtLong(today)}\n\n${chosen.map(it => `- ${it.title} (${it.formats[0].label})`).join('\n')}\n\nDownloading keeps a copy for you. It doesn't use your plan.\n` });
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
    const api = { open: false, show, close, destroy };

    function build() {
      el = document.createElement('div');
      el.className = 'lib-viewer';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'lv-title');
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
    function fill(it) {
      const box = el.querySelector('.lib-viewer__media');
      box.querySelector('video')?.pause();
      box.dataset.type = it.type;
      box.innerHTML = mediaHTML(it, true);
      size(box, it);
      el.querySelector('[data-cur]').textContent = idx + 1;
      el.querySelector('[data-total]').textContent = list.length;
      el.querySelector('#lv-title').textContent = it.title;
      const bits = [TYPE_NAME[it.type], it.formats.map(f => f.label).join(' · '), data.relDay(it.made, today)];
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
      ui1.forEach((n, i) => n.animate(fadeKF, { duration: dir === 'in' ? 380 : 260, delay: dir === 'in' && i > 0 ? 120 : 0, easing: 'ease', fill: 'both' }));
      const r = card && card.getBoundingClientRect(), b = box.getBoundingClientRect();
      const onScreen = r && r.bottom > 0 && r.top < innerHeight && r.width > 0;
      let a;
      if (onScreen) {
        const s = r.width / b.width, dx = r.left + r.width / 2 - (b.left + b.width / 2), dy = r.top + r.height / 2 - (b.top + b.height / 2);
        const from_ = { transform: `translate(${dx}px,${dy}px) scale(${s})`, borderRadius: `${22 / s}px` }, to = { transform: 'none', borderRadius: '18px' };
        a = box.animate(dir === 'in' ? [from_, to] : [to, from_], { duration: dir === 'in' ? 560 : 380, easing: dir === 'in' ? 'cubic-bezier(.2,.8,.2,1)' : 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
      } else {
        a = box.animate(dir === 'in' ? [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 320, easing: 'ease', fill: 'both' });
      }
      return a.finished.catch(() => {}).then(() => { if (dir === 'in') { a.cancel(); ui1.forEach(n => n.getAnimations().forEach(x => x.cancel())); } });
    }

    async function close() {
      if (!api.open) return;
      api.open = false;
      document.removeEventListener('keydown', onKey);
      removeEventListener('resize', onResize);
      release?.(); release = null;
      el.querySelector('video')?.pause();
      // zoom back into the card of the file we are on (it may differ from the one we opened)
      const cur = list[idx], li = cur && lis.get(cur.id);
      const target = li && !li.hidden ? li.querySelector('.lib-card__open') : null;
      el.classList.add('is-closing');
      await zoom(target || opener, 'out');
      el.classList.remove('is-open', 'is-closing');
      el.getAnimations({ subtree: true }).forEach(a => a.cancel());
      inerted.forEach(n => { n.inert = false; }); inerted = [];
      document.documentElement.style.overflow = prevOverflow;
      const back = target || opener;
      if (back && back.isConnected) back.focus({ preventScroll: true });
    }

    /** Next/previous (wraps around), with a direction-aware slide. */
    function go(d, fromSwipe = false) {
      if (!api.open || busy || list.length < 2) return;
      const box = el.querySelector('.lib-viewer__media');
      idx = (idx + d + list.length) % list.length;
      if (ctx.reduceMotion) { fill(list[idx]); return; }
      busy = true;
      const out = box.animate([{ transform: fromSwipe ? box.style.transform || 'none' : 'none', opacity: 1 }, { transform: `translateX(${-d * 60}px) scale(.97)`, opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
      out.finished.catch(() => {}).then(() => {
        box.style.transform = '';
        fill(list[idx]);
        out.cancel();
        box.animate([{ transform: `translateX(${d * 70}px) scale(.97)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' });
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
        else if (horizontal) { const t = box.style.transform; box.style.transform = ''; if (!ctx.reduceMotion) box.animate([{ transform: t }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' }); }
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
      el?.remove(); el = null;
    }
    return api;
  }

  /* ================================================================ first paint + the one orchestrated moment */
  render();
  const hero = $('.lib-hero');
  const firstCards = visible.slice(0, 5).map(it => lis.get(it.id));
  const enter = () => {
    if (!root.isConnected) return;
    hero.classList.add('is-in');
    root.classList.add('is-in');
    if (ctx.reduceMotion) return;
    firstCards.forEach((li, i) => {
      li.animate([{ opacity: 0, transform: 'translateY(28px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 260 + i * 40, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
      li.classList.add('is-glint');
    });
  };
  if (!ctx.reduceMotion) firstCards.forEach(li => { li.style.opacity = '0'; });
  const start = () => { firstCards.forEach(li => { li.style.opacity = ''; }); enter(); };
  if (ctx.reduceMotion) start();
  else if (document.documentElement.classList.contains('launch-on')) ctx.launch.then(() => setTimeout(start, 200));
  else requestAnimationFrame(() => requestAnimationFrame(start));
  document.fonts?.ready.then(() => { if (root.isConnected) layout(); });

  // deep link: #library?item=promo-clip opens that file in the viewer
  const deep = ctx.params.get('item');
  if (deep && byId.has(deep)) {
    const go = () => { if (root.isConnected) viewer.show(deep, lis.get(deep).querySelector('.lib-card__open')); };
    if (document.documentElement.classList.contains('launch-on')) ctx.launch.then(() => setTimeout(go, 400)); else setTimeout(go, ctx.reduceMotion ? 0 : 380);
  }
}
