// #my-data · Download all my data (item 140, section 9.2; CHANGES §2). Owned by the Account builder.
// Contract: docs/VIEW-CONTRACT.md. CSS: css/views/my-data.css (.v-my-data).
//
// What's included → "Prepare my download" → building (the gold C-ring fills while each kind of data is really packed
// into a JSZip archive and its tile ticks) → ready (a gold glint, the real size and file count) → "Download ZIP".
// The ZIP holds every business of THE ACCOUNT IN USE (profile + Conroy's plan + what was made for it, from js/made.js,
// Conroy's Brain, its CRM & Accounting), that account and its settings, and, while the sample salon is in its list, its
// demo week (notes, chats, invoices, …). Never another account's businesses, CRM or email: on a device with several
// accounts each one opens with its own lock (a CRM account's password, js/password.js), so each one downloads only its
// own data (docs/CHANGES-2026-12-13.md "Several accounts on one device"). Never a PIN, password, hash or code.
// No artificial waits (CHANGES 0.2): the ring moves exactly as fast as the real packing.
// The one orchestrated moment is that build. Honesty line: downloading keeps a copy; it doesn't delete the account.
// In the real app the ZIP is built on the server and sent through a short-lived link; this demo builds it on the
// device and says so.
//
// Exports used by Account (js/views/account.js): person(), profileRecord(), businessZip().
import { loadJSZip, fetchBlob, csv, fmtBytes, slug } from '../downloads.js';
import { dlButton, bindDownload, fitDisplay } from '../ui.js';
import { listMade, getMadeBlob } from '../made.js';
import * as business from '../business.js';
import { getGround, groundHex } from '../ground.js';
import { getLang, langInfo, t } from '../i18n.js';
import { isEnabled as unlockOn } from '../unlock.js';
import * as brain from '../brain.js';
import { DEMO as DEMO_DATA, jaToday } from '../data.js';
import * as crm from '../crm.js';
import * as accounts from '../accounts.js';
import * as money from '../money.js';
import { createThinking } from '../thinking.js';
import { HEARD, heardRecord, heardEnglish } from '../heard.js';

export const meta = { title: 'Download all my data' };

const C_LEN = 84;                                   // the C-ring: 84% of a circle, the gap on the right like the logo's C
const KIND_DIR = { image: 'images', video: 'videos', '3d': '3d-models', clip: 'clips', doc: 'documents', note: 'notes', caption: 'captions', card: 'business-cards', qr: 'qr-codes' };
const MEDIA_KINDS = new Set(['image', 'video', 'clip']);
const json = o => JSON.stringify(o, null, 2) + '\n';

/* t() for markup with names kept as written: each named value lands in <span translate="no">,
   so a page translator leaves business and person names alone. Returns escaped HTML. */
export function tKeep(str, named, esc) {
  const keys = Object.keys(named), marks = {};
  keys.forEach((k, i) => { marks[k] = `\u0001${i}\u0002`; });
  return esc(t(str, marks)).replace(/\u0001(\d+)\u0002/g, (_, i) => `<span translate="no">${esc(named[keys[+i]])}</span>`);
}

/* ================================================================ shared with Account */
/**
 * Who the account belongs to. While the person has their own business, it's them (never the sample's Tasha);
 * otherwise the sample account. → { name, email, since, sample }
 */
export function person(DEMO = DEMO_DATA, all = accounts.businessesOf(), active = business.active()) {
  const own = all.filter(p => !p.sample);
  if (!own.length) return { name: DEMO.account.name, email: DEMO.account.email, since: DEMO.account.since, sample: true };
  const owner = (!active.sample && active.owner) || own.find(p => p.owner)?.owner || '';
  const since = own.map(p => p.createdAt).filter(Boolean).sort()[0];
  return { name: owner, email: '', since: since ? String(since).slice(0, 10) : '', sample: false };
}
/** A business profile as it goes into a ZIP (plain words, no internal flags). */
export function profileRecord(p) {
  const ai = p.ai || {};
  return {
    name: p.name, owner: p.owner || null, stage: p.stage, stageLabel: business.stageLabel(p.stage),
    does: p.does || '', industry: p.industry || '', area: p.area || null, about: p.about || '', currency: p.currency || 'JMD',
    brandColour: p.colors?.brand || null, contact: p.contact || {},
    conroy: { summary: ai.summary || '', focus: ai.focus || [], firstSteps: ai.firstSteps || [], matches: ai.matches || [] },
    createdAt: p.createdAt || null, id: p.id, ...(p.sample ? { sample: true, note: 'The built-in sample business. Its details are made up.' } : {}),
    // "How did you hear about us?" (Welcome, first run; docs/CHANGES-2026-12-26.md): the person's own answer, never hidden from them
    ...(p.heard && typeof p.heard === 'object' ? { heardAboutUs: heardRecordOut(p.heard) } : {}),
  };
}
/** The answer to "How did you hear about us?" as it goes into a ZIP: the option in plain words (English, like the rest of
 *  the file), what they typed under Other, when; or that they skipped it. */
function heardRecordOut(h) {
  const r = heardRecord(h);
  if (!r || r.skipped) return { skipped: true, at: r?.at || null };
  const o = HEARD.find(x => x.id === r.source);
  return { answer: heardEnglish(o), code: o.id, ...(o.id === 'other' ? { other: r.other } : {}), at: r.at };
}
/** Size a caps display title so its longest line fills its box. ui.fitDisplay now measures caps headlines in
 *  CAPITALS (as the CSS shows them), so this is the shared helper under its old name (Account imports it). */
export const fitCaps = fitDisplay;
/** What was made for one business (records), oldest first so the folders read in order. */
const madeFor = id => listMade(id).reverse();
/** Put made files into a JSZip folder. → { added, missing: [records whose file is no longer on this device] } */
async function packMade(folder, records, { onFile, withMedia = true } = {}) {
  const used = new Set(), missing = []; let added = 0;
  const list = records.filter(r => withMedia || !MEDIA_KINDS.has(r.kind));
  const skipped = records.filter(r => !list.includes(r));
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    onFile?.(i, list.length);
    const b = await getMadeBlob(r.id);
    if (!b || !b.size) { missing.push(r); continue; }
    const base = `${KIND_DIR[r.kind] || 'files'}/${slug(r.title)}`;
    let name = `${base}.${r.ext}`, k = 2;
    while (used.has(name)) name = `${base}-${k++}.${r.ext}`;
    used.add(name);
    const packed = /^(image|video|audio)\/|zip|pdf/.test(r.mime || '');
    folder.file(name, b, { binary: true, date: new Date(r.createdAt || Date.now()), compression: packed ? 'STORE' : 'DEFLATE' });
    added++;
  }
  return { added, missing, skipped };
}
const madeIndex = (records, missing = [], skipped = []) => records.map(r => ({
  title: r.title, kind: r.kind, format: String(r.ext || '').toUpperCase(), bytes: r.bytes, made: r.createdAt,
  ...(missing.includes(r) ? { note: 'This file is no longer on this device.' } : {}),
  ...(skipped.includes(r) ? { note: 'Left out of this ZIP: images and videos were switched off.' } : {}),
}));
/**
 * One business as a ZIP (Account › Remove business › "Download its files first"): its profile and what was made for it.
 * progress(p 0..1, label) is called while it packs. → Blob (application/zip)
 */
export async function businessZip(p, progress) {
  const JSZip = await loadJSZip();
  const zip = new JSZip(), top = zip.folder(slug(p.name));
  const recs = madeFor(p.id);
  const { added, missing } = await packMade(top.folder('made'), recs, {
    onFile: (i, n) => progress?.(0.08 + 0.7 * (i / Math.max(1, n)), `Packing ${i + 1} of ${n}…`),
  });
  top.file('profile.json', json({ ...profileRecord(p), made: madeIndex(recs, missing) }));
  let mem = 0;
  try { mem = brain.count(p.id); if (mem) top.file('conroys-brain.md', brain.exportMarkdown(p.id, p.name)); } catch (e) { mem = 0; }
  top.file('README.txt', [
    `MEET CONROY · ${p.name.toUpperCase()}`, '',
    `Saved ${jaToday()} (Jamaica time), before this business was removed from Meet Conroy.`, '',
    'profile.json   The business profile and what Conroy understood about it.',
    `made/          ${added ? `${added} ${added === 1 ? 'thing' : 'things'} you made for it on this device.` : 'Nothing was made for it on this device yet.'}`,
    ...(mem ? [`conroys-brain.md   What Conroy remembers about it (${mem} ${mem === 1 ? 'thing' : 'things'}).`] : []),
    ...(missing.length ? ['', `${missing.length} older ${missing.length === 1 ? 'item is' : 'items are'} listed in profile.json but no longer on this device.`] : []),
    ...(p.sample ? ['', 'This is the built-in SAMPLE business. Its details are made up.',
      "Its demo week (notes, invoices, clients and more) comes with Download all my data, in Account."] : []),
    '',
  ].join('\r\n'));
  return zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 6 } },
    m => progress?.(0.8 + 0.2 * (m.percent / 100), 'Zipping it up…'));
}

/* ================================================================ the screen */
export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const today = data.jaToday(), A = DEMO.account;
  const dir = `meet-conroy-data-${today}`;
  const zipName = `${dir}.zip`;
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

  /* ---------------------------------------------------------------- what goes in the ZIP */
  const all = accounts.businessesOf(accounts.current().id);   // the account in use only (each account has its own lock)
  const S = all.find(p => p.sample) || null;                 // the sample salon: its demo week rides along while it's in the list
  const own = all.filter(p => !p.sample);
  const me = person(DEMO, all, ctx.biz);
  const ids = new Set(all.map(p => p.id));
  const made = listMade().filter(r => ids.has(r.businessId));
  const madeMediaN = made.filter(r => MEDIA_KINDS.has(r.kind)).length;
  const madeBytes = made.reduce((n, r) => n + (r.bytes || 0), 0);
  const madeMediaBytes = made.filter(r => MEDIA_KINDS.has(r.kind)).reduce((n, r) => n + (r.bytes || 0), 0);
  // one folder per business (names can repeat, folders can't)
  const folderOf = new Map(), taken = new Set();
  all.forEach(p => { let f = slug(p.name), k = 2; while (taken.has(f)) f = `${slug(p.name)}-${k++}`; taken.add(f); folderOf.set(p.id, `businesses/${f}`); });

  const media = S ? DEMO.library.filter(i => (i.type === 'image' || i.type === 'video') && i.src) : [];
  const images = media.filter(i => i.type === 'image'), videos = media.filter(i => i.type === 'video');
  const inv = DEMO.invoices.filter(i => i.status !== 'quote'), quotes = DEMO.invoices.length - inv.length;
  const sched = DEMO.posts.filter(p => p.status === 'scheduled').length, drafts = DEMO.posts.length - sched;
  const files = buildTextFiles();
  const textBytes = files.reduce((n, f) => n + new Blob([f.data]).size, 0);
  const sampleMediaBytes = media.reduce((n, m) => n + (m.bytes || 0), 0);
  const mediaBytes = sampleMediaBytes + madeMediaBytes;
  const hasMedia = media.length + madeMediaN > 0;
  const madeCount = m => (m ? made.length : made.length - madeMediaN);

  const KINDS = [
    { id: 'account', icon: 'user', name: 'Account and settings', count: 'Name, plan, language and look' },
    { id: 'businesses', icon: 'store', name: all.length === 1 ? 'Your business' : 'Your businesses',
      count: all.length ? `${plural(all.length, 'business', 'businesses')} · profiles and Conroy's plans` : 'No business yet' },
    { id: 'made', icon: 'layers', name: 'Made on this device', count: '' },
  ];
  const SAMPLE_KINDS = S ? [
    { id: 'notes', icon: 'note', name: 'Smart Notes', count: plural(DEMO.notes.length, 'note') },
    { id: 'chats', icon: 'chat', name: 'Chats with Conroy', count: plural(1, 'chat') },
    { id: 'invoices', icon: 'receipt', name: 'Invoices and quotes', count: `${plural(inv.length, 'invoice')} · ${plural(quotes, 'quote')}` },
    { id: 'clients', icon: 'users', name: 'Client list', count: plural(DEMO.clients.length, 'client') },
    { id: 'posts', icon: 'autopost', name: 'Auto Post', count: `${sched} scheduled · ${plural(drafts, 'draft')}` },
    { id: 'purchases', icon: 'bag', name: 'Purchases list', count: plural(DEMO.purchases.length, 'purchase') },
    { id: 'reports', icon: 'chart', name: 'Reports', count: 'Monday report · health check' },
    { id: 'images', icon: 'image', name: 'Images', count: `${plural(images.length, 'image')} · original quality`, media: true },
    { id: 'videos', icon: 'video', name: 'Videos', count: `${plural(videos.length, 'clip')} · original quality`, media: true },
  ] : [];
  const STEPS = [...KINDS, ...SAMPLE_KINDS];
  const tile = (k, i) => `
        <li class="md-tile" data-kind="${k.id}" data-state="wait" style="--i:${Math.min(i, 5)}">
          <span class="icon-tile">${icon(k.icon)}</span>
          <span class="md-tile__body"><span class="md-tile__name">${esc(k.name)}</span><span class="md-tile__count tnum">${esc(k.count)}</span></span>
          <span class="md-tile__mark" aria-hidden="true">${icon('check', { stroke: 2.6 })}</span>
        </li>`;
  const footIdle = S ? 'Made on this device, with the sample salon\'s demo week. Included, and it doesn\'t use your plan.'
    : 'Made on this device. Included, and it doesn\'t use your plan.';
  const starterName = !ctx.biz.sample && !ctx.biz.blank ? ctx.biz.name : '';

  root.innerHTML = `
  <div class="md" data-state="idle">
    <div class="md__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>

    <header class="md-hero">
      <div class="md-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond"><span>All my data</span></p>${S ? '<span class="pill pill--caps">Sample</span>' : ''}</div>
      <h1 class="display md-hero__title"><span class="mask"><span>Your stuff</span></span><span class="mask"><span class="gold">is yours.</span></span></h1>
      <p class="lede md-hero__lede">${own.length ? 'One ZIP with every business you set up, everything you made, and the details we keep about you.'
        : 'One ZIP with everything you made in Meet Conroy, and the details we keep about you.'}</p>
    </header>

    <section class="card card--gold circuit md-pack" aria-labelledby="md-pack-h">
      <div class="md-ring" aria-hidden="true">
        <svg viewBox="0 0 100 100">
          <circle class="md-ring__track" cx="50" cy="50" r="42" pathLength="100" transform="rotate(28.8 50 50)"/>
          <circle class="md-ring__val" cx="50" cy="50" r="42" pathLength="100" transform="rotate(28.8 50 50)"/>
        </svg>
        <span class="md-ring__glow"></span>
        <span class="md-ring__mid">
          <span class="md-ring__zip">${icon('zip', { stroke: 1.6 })}</span>
          <span class="md-ring__pct num tnum"><span data-pct>0</span><small>%</small></span>
          <span class="md-ring__done">${icon('check', { stroke: 2.4 })}</span>
        </span>
      </div>
      <div class="md-pack__text">
        <h2 class="md-pack__h" id="md-pack-h">Your download</h2>
        <p class="md-pack__file" data-file translate="no">${esc(zipName)}</p>
        <p class="md-pack__meta tnum" data-meta></p>
      </div>
      <div class="md-pack__progress" role="progressbar" aria-labelledby="md-pack-h" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden>
        <p class="md-pack__now" data-now>Starting…</p>
      </div>
      ${hasMedia ? `<div class="toggle-row md-pack__opt">
        <span id="md-media-l" class="md-pack__optl"><span>Include images and videos</span><span class="md-pack__optsub tnum">${esc(fmtBytes(mediaBytes))} · original files</span></span>
        <button class="switch" type="button" role="switch" aria-checked="true" aria-labelledby="md-media-l" data-media><span class="switch__track"></span></button>
      </div>` : ''}
      <div class="md-pack__act" data-act>
        <button class="btn btn--gold btn--lg btn--block" type="button" data-prepare>${icon('zip')}<span>Prepare my download</span></button>
      </div>
      <p class="md-pack__foot" data-foot>${footIdle}</p>
      <p class="sr-only" role="status" aria-live="polite" data-live></p>
    </section>

    <section class="md-incl" aria-labelledby="md-incl-h">
      <div class="md-sec-head"><p class="eyebrow">What's included</p><h2 id="md-incl-h">In your ZIP</h2></div>
      <ul class="md-tiles" role="list">${KINDS.map(tile).join('')}</ul>
      ${!made.length && starterName ? `<div class="md-start">
        <p class="md-start__t">${tKeep('Nothing made yet for {name}.', { name: starterName }, esc)}</p>
        <p class="md-sub">Everything you make joins this ZIP, in its own business folder.</p>
        <div class="chips md-start__go">
          <a class="chip" href="#create">${icon('sparkle')}<span>Make a promo</span></a>
          <a class="chip" href="#invoice">${icon('receipt')}<span>Make an invoice</span></a>
          <a class="chip" href="#qr">${icon('qr')}<span>Make a QR code</span></a>
        </div>
      </div>` : ''}
      ${S ? `<div class="md-sec-head md-sec-head--sub"><p class="eyebrow">The sample salon</p>
          <p class="md-sub">${tKeep('{name} comes with a demo week. It goes in its own folder, marked sample.', { name: S.name }, esc)}</p></div>
        <ul class="md-tiles" role="list">${SAMPLE_KINDS.map((k, i) => tile(k, i + 3)).join('')}</ul>` : ''}
    </section>

    <section class="md-honest" aria-labelledby="md-honest-h">
      <span class="icon-tile icon-tile--lg">${icon('shield')}</span>
      <div class="md-honest__text">
        <h2 class="md-honest__h" id="md-honest-h">Downloading keeps a copy for you. It doesn't delete your account.</h2>
        <p class="md-sub">Everything stays in your account as it is. Want to close your account instead? That's in <a class="link" href="#account">Account</a>.</p>
      </div>
    </section>

    <section class="md-how" aria-labelledby="md-how-h">
      <div class="md-sec-head"><p class="eyebrow">In the real app</p><h2 id="md-how-h">How your export works</h2></div>
      <ol class="md-how__list" role="list">
        <li><span class="md-how__n" aria-hidden="true">1</span><span>We build your ZIP on our server.</span></li>
        <li><span class="md-how__n" aria-hidden="true">2</span><span>You get a secure link that works for a short time. <span class="md-owner">[Owner to fill in: export link lifetime]</span></span></li>
        <li><span class="md-how__n" aria-hidden="true">3</span><span>If it's big, we'll email you or let you know when it's ready.</span></li>
      </ol>
      <p class="md-sub md-how__law">${icon('info')}<span>This is your right to get and move your data under Jamaica's Data Protection Act 2020. In this demo, the ZIP is made right here on your device.</span></p>
    </section>
  </div>`;

  const md = root.querySelector('.md'), pct = root.querySelector('[data-pct]'), val = root.querySelector('.md-ring__val');
  const metaEl = root.querySelector('[data-meta]'), nowEl = root.querySelector('[data-now]'), prog = root.querySelector('.md-pack__progress');
  const act = root.querySelector('[data-act]'), foot = root.querySelector('[data-foot]');
  const live = root.querySelector('[data-live]'), sw = root.querySelector('[data-media]'), heading = root.querySelector('#md-pack-h');
  const tiles = Object.fromEntries([...root.querySelectorAll('.md-tile')].map(el => [el.dataset.kind, el]));
  let withMedia = hasMedia, alive = true, run = 0, unbind = null;
  ctx.onCleanup(() => { alive = false; unbind?.(); });

  fitCaps(root.querySelector('.md-hero__title'));
  const countFiles = m => files.length + 1 + (m ? media.length : 0) + madeCount(m);   // + all-data.json
  const kindsIn = m => STEPS.filter(k => (m || !k.media) && !(k.id === 'made' && !madeCount(m))).length;
  const showEstimate = () => {
    metaEl.textContent = `About ${fmtBytes(textBytes + madeBytes - (withMedia ? 0 : madeMediaBytes) + (withMedia ? sampleMediaBytes : 0))} · ${countFiles(withMedia)} files · ${kindsIn(withMedia)} kinds of data`;
    SAMPLE_KINDS.filter(k => k.media).forEach(k => { tiles[k.id].dataset.state = withMedia ? 'wait' : 'skip'; tiles[k.id].querySelector('.md-tile__count').textContent = withMedia ? k.count : 'Left out · still in Library'; });
    const mt = tiles.made, n = madeCount(withMedia);
    mt.dataset.state = n ? 'wait' : 'skip';
    mt.querySelector('.md-tile__count').textContent = !made.length ? 'Nothing yet · what you make lands here'
      : !withMedia && madeMediaN ? `${plural(n, 'file')} · images and videos left out`
      : `${plural(n, 'file')} · ${fmtBytes(madeBytes - (withMedia ? 0 : madeMediaBytes))}`;
  };
  showEstimate();

  let tb = null;                                  // A37: the medium brain in the middle of the ring while it packs
  const setRing = p => {
    val.style.strokeDasharray = `${(C_LEN * p).toFixed(2)} 100`;
    pct.textContent = Math.round(p * 100);
    prog.setAttribute('aria-valuenow', Math.round(p * 100));
    if (tb) tb.progress = p;                     // real progress (a new file packed) resets its 20 s slow clock
  };
  const brainOff = () => { tb?.done(); tb = null; };
  ctx.onCleanup?.(brainOff);
  setRing(0);

  /* ---------------------------------------------------------------- the switch */
  sw?.addEventListener('click', () => {
    if (md.dataset.state === 'building') return;
    withMedia = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', withMedia);
    if (md.dataset.state !== 'idle') toIdle(); else showEstimate();
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- states */
  function toIdle() {
    run++; unbind?.(); unbind = null;
    md.dataset.state = 'idle'; md.classList.remove('is-ready');
    heading.textContent = 'Your download';
    prog.hidden = true; setRing(0);
    Object.values(tiles).forEach(el => { el.dataset.state = 'wait'; });
    showEstimate();
    act.innerHTML = `<button class="btn btn--gold btn--lg btn--block" type="button" data-prepare>${icon('zip')}<span>Prepare my download</span></button>`;
    foot.textContent = footIdle;
    act.querySelector('[data-prepare]').addEventListener('click', build, { signal: ctx.signal });
  }
  root.querySelector('[data-prepare]').addEventListener('click', build, { signal: ctx.signal });

  async function build() {
    const my = ++run;
    md.dataset.state = 'building'; md.classList.remove('is-ready');
    heading.textContent = 'Packing it up…';
    brainOff();
    // slow only after 20 s with no new file packed (each packed file is real progress); no Try again: the ZIP is packed on
    // this device, so there is nothing to ask for again (docs/VIEW-CONTRACT.md section 17)
    tb = createThinking({ size: 'medium', px: 56, label: t('Getting it ready…'), labelHidden: true, announce: 'off', slowAfter: 20, delay: 0, className: 'md-ring__tb' });
    tb.addEventListener('slow', () => { if (my === run && alive) nowEl.textContent = t('This is taking longer than usual.'); });
    root.querySelector('.md-ring__mid').prepend(tb);
    prog.hidden = false; setRing(0);
    act.innerHTML = ''; foot.textContent = 'You can keep using the app while it packs.';
    sw?.setAttribute('aria-disabled', 'true');
    live.textContent = 'Preparing your download.';
    const steps = STEPS.filter(k => withMedia || !k.media);
    const madeOut = new Map();                                  // business id → { records, missing } for all-data.json
    try {
      const JSZip = await loadJSZip();
      const zip = new JSZip();
      const top = zip.folder(dir);
      for (let i = 0; i < steps.length; i++) {
        const k = steps[i];
        if (!alive || my !== run) return;
        const el = tiles[k.id];
        if (el.dataset.state !== 'skip') el.dataset.state = 'run';
        nowEl.textContent = `${k.name} · ${i + 1} of ${steps.length}`;
        if (k.media) {
          for (const m of (k.id === 'images' ? images : videos)) {
            const blob = await fetchBlob(m.src);
            top.file(`${folderOf.get(S.id)}/${k.id}/${slug(m.title)}.${m.src.split('.').pop()}`, blob, { binary: true, compression: 'STORE', date: new Date(`${m.made}T12:00:00-05:00`) });
          }
        } else if (k.id === 'made') {
          const n = madeCount(withMedia); let done = 0;
          for (const p of all) {
            const recs = madeFor(p.id);
            const r = await packMade(top.folder(`${folderOf.get(p.id)}/made`), recs, {
              withMedia,
              onFile: (j, total) => { if (alive && my === run && total) { nowEl.textContent = `Made on this device · file ${Math.min(n, done + j + 1)} of ${n}`; setRing(((i + (done + j) / Math.max(1, n)) / steps.length) * 0.78); } },
            });
            done += recs.filter(x => withMedia || !MEDIA_KINDS.has(x.kind)).length;
            madeOut.set(p.id, { records: recs, missing: r.missing, skipped: r.skipped });
          }
        } else {
          files.filter(f => f.kind === k.id).forEach(f => top.file(f.name, f.data, { date: new Date() }));
          if (k.id === 'account') files.filter(f => f.kind === 'root').forEach(f => top.file(f.name, f.data));
        }
        if (!alive || my !== run) return;
        if (el.dataset.state !== 'skip') el.dataset.state = 'done';
        setRing(((i + 1) / steps.length) * 0.78);
      }
      // all-data.json last, so it can list what was really packed
      top.file('all-data.json', allDataJSON(madeOut));
      nowEl.textContent = 'Zipping it all up…';
      const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        m => { if (alive && my === run) setRing(0.78 + 0.22 * (m.percent / 100)); });
      if (!alive || my !== run) return;
      brainOff();
      ready(blob, Object.values(zip.files).filter(f => !f.dir).length);
    } catch (e) {
      console.error(e);
      if (!alive || my !== run) return;
      brainOff();
      md.dataset.state = 'error'; heading.textContent = "Couldn't finish";
      prog.hidden = true;
      foot.textContent = 'Something stopped the download from being made. Check your connection and try again.';
      act.innerHTML = `<button class="btn btn--solid btn--lg btn--block" type="button">${icon('refresh')}<span>Try again</span></button>`;
      act.querySelector('button').addEventListener('click', build, { signal: ctx.signal });
      live.textContent = "Couldn't finish preparing your download.";
    } finally { sw?.removeAttribute('aria-disabled'); }
  }

  function ready(blob, n) {
    md.dataset.state = 'ready'; setRing(1);
    heading.textContent = 'Ready.';
    prog.hidden = true;
    metaEl.textContent = `${fmtBytes(blob.size)} · ${plural(n, 'file')} · made just now`;
    void md.offsetWidth; md.classList.add('is-ready');
    act.innerHTML = `${dlButton({ label: 'Download ZIP', variant: 'gold', size: 'lg', block: true })}
      <button class="btn btn--quiet btn--sm md-pack__again" type="button">${icon('refresh')}<span>Prepare it again</span></button>`;
    unbind = bindDownload(act.querySelector('.dl'), async () => ({ filename: zipName, mime: 'application/zip', data: blob }), { name: 'your data ZIP' });
    act.querySelector('.md-pack__again').addEventListener('click', () => { toIdle(); root.querySelector('[data-prepare]')?.focus(); }, { signal: ctx.signal });
    foot.innerHTML = `In the real app this comes as a secure link that works for a short time. <span class="md-owner">[Owner to fill in: export link lifetime]</span>`;
    live.textContent = `Your download is ready. ${fmtBytes(blob.size)}, ${n} files.`;
    ui.haptic([10, 40, 16]);
    requestAnimationFrame(() => act.querySelector('.dl')?.focus({ preventScroll: true }));
  }

  /* ---------------------------------------------------------------- entrance (starts on the first frame; never waits) */
  ctx.launch.then(() => { if (root.isConnected) requestAnimationFrame(() => md.classList.add('is-in')); });

  /* ================================================================ the files (text): JSON, CSV, TXT, Markdown */
  function settings() {
    const g = getGround();
    return { language: `${langInfo(getLang()).english} (${getLang()})`, theme: ctx.getTheme() === 'day' ? 'Day' : 'Night',
      background: g.c > 0 ? { hue: g.h, richness: g.c, colour: groundHex(g) } : 'Logo black (the original)', unlockWithDevice: unlockOn() };
  }
  function accountRecord() {
    // this account only: the other accounts on the device are theirs, behind their own locks
    let acct = null;
    try { const a = accounts.current(); acct = { name: a.name || null, email: a.email || null, kind: a.kind || 'business' }; } catch (e) {}
    return { name: me.name || null, ...(me.sample ? { email: A.email, sample: true } : {}), plan: A.plan, usage: A.usage, since: me.since || null, settings: settings(),
      ...(acct && acct.email ? { signIn: acct } : {}) };
  }
  function allDataJSON(madeOut) {
    return json({
      exported: today, timeZone: data.TZ, app: 'Meet Conroy (prototype)',
      account: accountRecord(),
      businesses: all.map(p => ({ ...profileRecord(p), folder: folderOf.get(p.id), made: madeIndex(madeOut.get(p.id)?.records || madeFor(p.id), madeOut.get(p.id)?.missing, madeOut.get(p.id)?.skipped) })),
      ...(S ? { sampleDemoWeek: {
        note: `Demo data for ${S.name}. Made up.`, hours: DEMO.hours, services: DEMO.services, clients: DEMO.clients, invoices: DEMO.invoices,
        notes: DEMO.notes, chats: [{ title: 'Chat: Sunday post', messages: DEMO.chat }], posts: DEMO.posts,
        purchases: DEMO.purchases.map(({ cover, make, ...p }) => p),
        reports: { mondayBottlenecks: DEMO.bottlenecks, healthCheck: DEMO.health },
        library: DEMO.library.map(({ id, type, title, made: d, format }) => ({ id, type, title, made: d, format })),
      } } : {}),
    });
  }
  function buildTextFiles() {
    const out = [], add = (kind, name, d) => out.push({ kind, name, data: d });
    const long = iso => (iso ? data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '');
    const SB = S ? folderOf.get(S.id) : '';
    const who = m => (m.from === 'conroy' ? 'Conroy' : DEMO.account.name);
    const H = DEMO.health, BN = DEMO.bottlenecks, B = DEMO.business;
    const pad = (s, n) => (s.length >= n ? `${s} ` : s.padEnd(n));

    add('root', 'README.txt', [
      'MEET CONROY · YOUR DATA', '',
      `Prepared ${long(today)} (Jamaica time)${me.name ? ` for ${me.name}` : ''}.`, '',
      'WHAT IS INSIDE',
      `${pad('README.txt', 28)}This file.`,
      `${pad('all-data.json', 28)}Everything below in one file, for moving to another app.`,
      `${pad('account.json', 28)}Your account and settings: language, Night or Day, background colour.`,
      `${pad('businesses/', 28)}One folder per business:`,
      ...all.map(p => `  ${pad(folderOf.get(p.id).replace('businesses/', '') + '/', 26)}${p.name}${p.sample ? ' (SAMPLE)' : ''}`),
      `  ${pad('<business>/profile.json', 26)}The business profile and Conroy's plan for it.`,
      `  ${pad('<business>/made/', 26)}What you made for it on this device: images, documents, cards, QR codes and more.`,
      `  ${pad('<business>/conroys-brain.md', 26)}What Conroy remembers about it (Conroy's Brain).`,
      `  ${pad('<business>/auto-post/', 26)}Your own Auto Post posts and drafts, if any.`,
      `  ${pad('<business>/notes/', 26)}Your Smart Notes in full, if any.`,
      `  ${pad('<business>/crm/', 26)}CRM & Accounting, if you use it: your team, customers, deals, tasks, money in and expenses.`,
      `  ${pad('<business>/money/', 26)}Money: your payment links, receipts and Whop set-up.`,
      `  ${pad('', 26)}Your Whop balance, payouts and card are kept by Whop. Download them from Whop.`,
      ...(S ? ['',
        'THE SAMPLE SALON',
        `${S.name} is the built-in sample business. Its folder also holds its demo week:`,
        'notes, chats, invoices and quotes, clients, Auto Post, purchases, reports, and its images and videos if you kept them in.',
        'All of it is made up.'] : []),
      ...(!all.length ? ['', 'There is no business in this account yet.'] : []),
      '',
      'A COPY, NOT A DELETE',
      "Downloading keeps a copy for you. It doesn't delete your account.",
      'To delete your account, open Account, then Delete my account.', '',
      'In the real app this ZIP is built on our server and sent through a secure link that works for a short time.',
      '[Owner to fill in: export link lifetime]', '',
    ].join('\r\n'));
    add('account', 'account.json', json(accountRecord()));
    all.forEach(p => {
      const F = folderOf.get(p.id);
      add('businesses', `${F}/profile.json`, json(profileRecord(p)));
      // what Conroy remembers about it (Conroy's Brain), as Markdown
      try { if (brain.count(p.id)) add('businesses', `${F}/conroys-brain.md`, brain.exportMarkdown(p.id, p.name)); } catch (e) {}
      // its own Auto Post posts and drafts (the sample salon's demo week is added below)
      const posts = (ui.store.get(p.sample ? 'autopost-mine' : `autopost-mine-${p.id}`, []) || []).filter(x => x && typeof x.caption === 'string');
      if (posts.length) {
        add('businesses', `${F}/auto-post/my-posts.csv`, csv(posts.map(x => ({ Date: x.date || '', Time: x.time || '', Platform: x.platform || '', Status: x.status || 'draft', Caption: x.caption }))));
        add('businesses', `${F}/auto-post/my-captions.txt`, posts.map(x => `${x.status === 'draft' || !x.date ? 'DRAFT' : `${data.fmtDate(x.date)} ${data.fmtTime(x.time)}`} · ${x.platform || ''}\r\n${x.caption}`).join('\r\n\r\n') + '\r\n');
      }
      // its Smart Notes in full (each one is also in made/notes as Markdown)
      const notes = (ui.store.get(`notes-mine-${p.id}`, []) || []).filter(n => n && typeof n.text === 'string');
      if (notes.length) add('businesses', `${F}/notes/my-notes.json`, json(notes.map(n => ({ title: n.title || '', made: n.made || null, edited: n.edited || null,
        text: n.text, summary: Array.isArray(n.summary) ? n.summary : [], todo: Array.isArray(n.todo) ? n.todo : [], summarisedBy: n.by === 'ai' ? 'Conroy (Smart model)' : 'Conroy (on this device)' }))));
      // its CRM & Accounting (js/crm.js): the team, customers, deals, tasks and the books, in full and as spreadsheets
      let org = null;
      try { org = crm.get(p.id); } catch (e) {}
      if (org) {
        add('businesses', `${F}/crm/crm.json`, json(org));
        const people = crm.people(org);
        add('businesses', `${F}/crm/team.csv`, csv(people.map(x => ({ Name: x.name || 'Waiting for a name', Email: x.email || '', Role: x.role, Department: x.departmentName || '', Areas: (x.areas || []).join(' ') }))));
        if ((org.customers || []).length) add('businesses', `${F}/crm/customers.csv`, csv(org.customers.map(c => ({ Name: c.name, Phone: c.phone || '', Email: c.email || '', Notes: c.notes || '', Added: String(c.createdAt || '').slice(0, 10) }))));
        if ((org.deals || []).length) add('businesses', `${F}/crm/deals.csv`, csv(org.deals.map(d => ({ Deal: d.title || d.name || '', Customer: d.customer || '', Stage: d.stage, [`Value (${org.currency || 'JMD'})`]: d.value }))));
        const cur = org.currency || 'JMD';
        if ((org.expenses || []).length) add('businesses', `${F}/crm/expenses.csv`, csv(org.expenses.map(e => ({ Date: e.date || '', What: e.desc || '', Category: e.category || '', Kind: e.kind === 'bill' ? 'Bill' : 'Expense', Paid: e.paid ? 'yes' : 'no', Due: e.due || '', [`Amount (${cur})`]: e.amount }))));
        if ((org.income || []).length) add('businesses', `${F}/crm/money-in.csv`, csv(org.income.map(e => ({ Date: e.date || '', What: e.desc || '', [`Amount (${cur})`]: e.amount }))));
        if ((org.tasks || []).length) add('businesses', `${F}/crm/tasks.csv`, csv(org.tasks.map(x => ({ Task: x.title, Who: crm.person(org, x.ownerId)?.name || '', Due: x.due || '', Done: x.done ? 'yes' : 'no' }))));
      }
      // Money (js/money.js, 16 Dec 2026): payment links, receipts and the Whop set-up. No card data and no balances:
      // those are kept by Whop (README).
      try {
        const links = money.listLinks({ bizId: p.id }).filter(l => !l.fromStore), rcpts = money.listReceipts({ bizId: p.id }), setUp = money.whopSetUp(p.id);
        if (links.length) {
          add('businesses', `${F}/money/payment-links.csv`, csv(links.map(l => ({ Title: l.title, 'Price (US$)': (l.priceCents / 100).toFixed(2), 'How often': money.billingWords(l),
            'Can be sold': l.limit == null ? 'No limit' : l.limit, Ends: l.endsOn || '', Status: l.status, Sold: l.sold, Link: l.url, Made: String(l.made).slice(0, 10), Sample: l.sample ? 'yes' : 'no' }))));
          add('businesses', `${F}/money/payment-links.json`, json(links));
        }
        if (rcpts.length) {
          add('businesses', `${F}/money/receipts.csv`, csv(rcpts.flatMap(r => r.items.map(i => ({ Receipt: r.id, 'Paid on': r.paidOn, 'Received from': r.buyer, 'Paid by': money.PAID_BY_WORDS[r.paidBy] || r.paidBy,
            Currency: r.currency, Item: i.desc, Qty: i.qty, Price: (i.unitCents / 100).toFixed(2), 'Line total': (i.qty * i.unitCents / 100).toFixed(2), 'Whop sales': r.saleIds.join(' '), Sample: r.sample ? 'yes' : 'no' })))));
          add('businesses', `${F}/money/receipts.json`, json(rcpts));
        }
        if (setUp || p.sample) add('businesses', `${F}/money/whop-set-up.json`, json({ stage: money.whopStage(p.id), ...(setUp || {}),
          note: 'Whop, Inc. keeps your ID check, bank details, balance, payouts and card. Download them from Whop.' }));
      } catch (e) {}
    });
    if (!S) return out;

    // the sample salon's demo week (only while it is in the list)
    add('businesses', `${SB}/details/business.json`, json({ ...B, hours: DEMO.hours, sample: true }));
    add('businesses', `${SB}/details/prices.csv`, csv(DEMO.services.map(s => ({ Service: s.name, 'Price (JMD)': s.price, Minutes: s.mins, Note: s.note }))));
    add('businesses', `${SB}/details/opening-hours.txt`, data.DAY_ORDER.map(d => `${data.DAY_NAMES[d].padEnd(10)} ${(DEMO.hours[d] || []).map(([a, b]) => `${data.fmtTime(a)} to ${data.fmtTime(b)}`).join(', ') || 'Closed'}`).join('\r\n') + '\r\n(sample hours)\r\n');

    DEMO.notes.forEach(n => {
      const base = `${SB}/notes/${slug(n.title)}`;
      add('notes', `${base}.md`, `# ${n.title}\n\n*${long(n.made)} · sample note · ${n.backup}*\n\n## Summary\n\n${n.summary.map(x => `- ${x}`).join('\n')}\n\n## Transcript\n\n${n.transcript}\n`);
      add('notes', `${base}.txt`, `${n.title}\r\n${long(n.made)} · sample note\r\n\r\nSUMMARY\r\n${n.summary.map(x => `- ${x}`).join('\r\n')}\r\n\r\nTRANSCRIPT\r\n${n.transcript}\r\n`);
    });

    add('chats', `${SB}/chats/sunday-post.txt`, `Chat with Conroy: Sunday post\r\n${B.name} · sample chat\r\n\r\n` +
      DEMO.chat.map(m => `${who(m)}: ${m.text}${m.draft ? `\r\n  [Draft caption] ${m.draft.caption}` : ''}`).join('\r\n\r\n') + '\r\n');
    add('chats', `${SB}/chats/sunday-post.json`, json({ title: 'Chat: Sunday post', sample: true, messages: DEMO.chat }));

    add('invoices', `${SB}/invoices/invoices.csv`, csv(DEMO.invoices.flatMap(i => i.items.map(l => ({
      Number: i.id, Type: i.status === 'quote' ? 'Quote' : 'Invoice', Client: i.client, Status: i.status, Issued: i.issued, Due: i.due,
      Item: l.desc, Qty: l.qty, 'Price (JMD)': l.price, 'Amount (JMD)': data.lineTotal(l), 'Total (JMD)': data.invoiceTotal(i),
    })))));
    add('invoices', `${SB}/invoices/invoices.json`, json(DEMO.invoices.map(i => ({ ...i, total: data.invoiceTotal(i), currency: 'JMD', sample: true }))));

    add('clients', `${SB}/clients/clients.csv`, csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, 'Last service': c.service, Visits: c.visits, Note: c.note }))));

    add('posts', `${SB}/auto-post/posts.csv`, csv(DEMO.posts.map(p => ({ Date: p.date || '', Time: p.time || '', Platform: p.platform, Status: p.status, Media: data.findLibrary(p.media)?.title || p.media, Caption: p.caption }))));
    add('posts', `${SB}/auto-post/captions.txt`, DEMO.posts.map(p => `${p.status === 'draft' ? 'DRAFT' : `${data.fmtDate(p.date)} ${data.fmtTime(p.time)}`} · ${p.platform}\r\n${p.caption}`).join('\r\n\r\n') + '\r\n');

    add('purchases', `${SB}/purchases/purchases.csv`, csv(DEMO.purchases.map(p => ({ Title: p.title, Seller: p.seller, Kind: p.kind, Format: p.format, 'Price (USD)': p.priceUSD, Bought: p.bought,
      Status: p.status === 'confirmed' ? 'Payment confirmed' : 'Waiting for payment', 'Where to get the file': p.status === 'confirmed' ? 'Purchases' : 'Unlocks when payment is confirmed' }))));

    add('reports', `${SB}/reports/monday-bottleneck-report.txt`, [`MONDAY BOTTLENECK REPORT · week of ${long(BN.week)}`, `${B.name} · sample data`, '',
      ...BN.items.flatMap(b => [`${b.rank}. ${b.title}`, `   ${b.impact}`, ...b.evidence.map(e => `   - ${e}`), `   My fix: ${b.fix}`, ''])].join('\r\n'));
    add('reports', `${SB}/reports/business-health-check.txt`, [`BUSINESS HEALTH CHECK · ${long(H.ran)}`, `${B.name} · sample data`, '', `Overall score: ${H.score} / 100`,
      ...H.sections.map(s => `  ${s.name}: ${s.score}`), '', 'WHAT I FOUND', ...H.findings.map(f => `- ${f.tone === 'good' ? 'Working well' : 'Fix this'}: ${f.title}. ${f.detail}`), ''].join('\r\n'));
    add('reports', `${SB}/library/everything-in-the-library.csv`, csv(DEMO.library.map(i => ({ Title: i.title, Type: i.type, Format: i.format, Made: i.made }))));
    return out;
  }
}
