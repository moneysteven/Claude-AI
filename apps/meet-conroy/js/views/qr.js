// #qr · the QR studio (CHANGES 3). Owned by the tools builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/qr.css (.v-qr).
// "Make any QR you can imagine": eight things a code can open (WhatsApp, link, contact card, Wi-Fi, phone, email, text,
// payment link), then shapes, colours (every one through the colour circle, kept scannable), a logo, a frame with words.
// After each change the code is decoded with jsQR straight on (at full size and at 640 px): "Scans well", or "Hard to
// scan…" with a one-tap "Make it scan" (the nearest design that does scan), and Download waits until it scans. Every
// file is decoded again just before it is saved (the PNG, the SVG and the picture on the PDF sign). Eye centres that do
// not scan inside the chosen eye frame are greyed out (art.EYE_COMPAT). "Surprise me" shows a fresh Studio-style look
// at once, checks it after it is on screen, and swaps in the next one only if it would not scan. Real downloads: PNG
// 512–4096 px, SVG, and a printable PDF sign. The design is kept per business (js/qr-art.js), so the Business Card and Tools use it too.
// The one orchestrated moment: the gold viewfinder opens, a scan beam sweeps down and the code resolves under it.
// Exports loadState(biz) and qrValue(st) for the Tools grid.
import { DEMO } from '../data.js';
import { slug } from '../downloads.js';
import { store, esc, icon, openDownloadSheet, toast, wireTabs, haptic, fitDisplay, isDesktop } from '../ui.js';
import { colorWheel } from '../color-wheel.js';
import { ensureContrast, mix } from '../color.js';
import * as art from '../qr-art.js';
import * as business from '../business.js';
import { addMade, thumbFrom } from '../made.js';
import { t } from '../i18n.js';
import { hasStorefront } from '../plans.js';
import { openStudioStyleSheet } from '../house-style.js';
import { brainArtHTML, joinBeat } from '../thinking.js';

export const meta = { title: 'QR Codes' };

const WIFI = icon('wifi');                       // shared stroke icon (js/icons.js)
const TYPES = [
  { id: 'whatsapp', label: 'WhatsApp', ic: 'message-share' },
  { id: 'link', label: 'Link', ic: 'link' },
  { id: 'contact', label: 'Contact', ic: 'user' },
  { id: 'wifi', label: 'Wi-Fi', svg: WIFI },
  { id: 'phone', label: 'Phone', ic: 'phone' },
  { id: 'email', label: 'Email', ic: 'mail' },
  { id: 'text', label: 'Text', ic: 'note' },
  { id: 'payment', label: 'Payment', ic: 'money' },
];
const KEYS = ['link', 'wa', 'msg', 'text', 'phone', 'email', 'subject', 'body', 'ssid', 'pass', 'sec', 'c_name', 'c_org', 'c_title', 'c_phone', 'c_email', 'c_web', 'pay'];
const MAX = 600;
const B = DEMO.business;

/* ------------------------------------------------------------------ what the code holds (per business, on this device) */
function startFor(biz) {
  if (!biz || business.isSample(biz)) {
    return { kind: 'whatsapp', link: B.website, wa: B.phone, msg: `Hi ${B.owner}, I’d like to book a silk press.`, text: `Silk Press Sunday · 10am to 4pm · ${B.name}`,
      phone: B.phone, email: B.email, subject: 'Booking', body: '', ssid: '', pass: '', sec: 'WPA',
      c_name: B.owner, c_org: B.name, c_title: 'Owner', c_phone: B.phone, c_email: B.email, c_web: B.website, pay: '', size: 1024 };
  }
  const c = biz.contact || {}, num = c.whatsapp || c.phone || '';
  return { kind: num ? 'whatsapp' : c.website ? 'link' : 'text', link: c.website || '', wa: num, msg: '', text: [biz.name, biz.does, biz.area].filter(Boolean).join(' · ').slice(0, MAX),
    phone: c.phone || c.whatsapp || '', email: c.email || '', subject: '', body: '', ssid: '', pass: '', sec: 'WPA',
    c_name: biz.owner || '', c_org: biz.name || '', c_title: '', c_phone: c.phone || c.whatsapp || '', c_email: c.email || '', c_web: c.website || '', pay: '', size: 1024 };
}
/** What the code for a business holds (what the person last typed on this phone, or a start from their profile). */
export function loadState(biz) {
  let b = biz; try { b = b || business.active(); } catch (e) { b = null; }
  const st = startFor(b), s = store.get(`qr-content-${b?.id || 'sample'}`, null);
  if (s && typeof s === 'object') {
    if (TYPES.some(k => k.id === s.kind)) st.kind = s.kind;
    KEYS.forEach(k => { if (typeof s[k] === 'string') st[k] = s[k].slice(0, MAX); });
    if (art.SIZES.includes(s.size)) st.size = s.size;
  }
  if (!['WPA', 'WEP', 'nopass'].includes(st.sec)) st.sec = 'WPA';
  return st;
}
/** → { value, opens, error } for a content state. */
export function qrValue(st) {
  return art.payload(st.kind, {
    link: st.link, wa: st.wa, msg: st.msg, text: st.text, phone: st.kind === 'contact' ? st.c_phone : st.phone, email: st.kind === 'contact' ? st.c_email : st.email,
    subject: st.subject, body: st.body, ssid: st.ssid, pass: st.pass, sec: st.sec, name: st.c_name, org: st.c_org, title: st.c_title, website: st.c_web, pay: st.pay,
  });
}

const behindOf = s => (s.transparent ? (s.look === 'light' ? '#0C0D13' : '#FFFFFF') : s.bg);
const host = v => String(v || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const biz = ctx.biz || business.active();
  const sample = business.isSample(biz);
  const st = loadState(biz);
  let style = art.loadSavedStyle(biz.id);
  const mono = business.monogram(biz.name || 'Meet Conroy');
  const sizeIdx = () => art.SIZES.indexOf(st.size);

  const field = (k, label, o = {}) => {
    const id = `qr-${k}`, ph = o.ph ? ` placeholder="${esc(o.ph)}"` : '', spell = o.plain ? ' spellcheck="false" autocapitalize="off" autocorrect="off"' : '';
    const ctl = o.area
      ? `<textarea class="textarea qr-ta" id="${id}" data-k="${k}" rows="${o.rows || 2}" maxlength="${o.max || 300}"${ph}${spell}>${esc(st[k])}</textarea>`
      : `<input class="input" id="${id}" data-k="${k}" type="${o.type || 'text'}"${o.mode ? ` inputmode="${o.mode}"` : ''} autocomplete="${o.ac || 'off'}" maxlength="${o.max || 120}" value="${esc(st[k])}"${ph}${spell}>`;
    // o.full: a line that shows only once the box holds as much as a QR code can (never a running count while they type)
    return `<div class="field"><label class="label" for="${id}">${label}${o.opt ? ' <span class="muted">(optional)</span>' : ''}</label>${o.ic ? `<div class="input-wrap">${icon(o.ic)}${ctl}</div>` : ctl}${o.hint ? `<span class="hint">${o.hint}</span>` : ''}${o.full ? '<span class="hint" data-full aria-live="polite" hidden></span>' : ''}</div>`;
  };
  const SEC = [{ id: 'WPA', label: 'WPA / WPA2' }, { id: 'WEP', label: 'WEP' }, { id: 'nopass', label: 'No password' }];
  const PANELS = {
    whatsapp: field('wa', 'WhatsApp number', { type: 'tel', mode: 'tel', ac: 'tel', max: 20, ic: 'phone', ph: '876-555-0142', hint: 'A Jamaican number works with or without the 1 876.' })
      + field('msg', 'First message', { area: 1, opt: 1, max: 300, ph: 'Hi, I’d like to order.', hint: 'It is typed in for them. They still tap send.' }),
    link: field('link', 'Link', { type: 'url', mode: 'url', ac: 'url', max: MAX, ic: 'globe', ph: 'yourwebsite.com', plain: 1, hint: 'Your website, a booking page, a menu or a price list.' }),
    contact: `<div class="qr-grid2">${field('c_name', 'Name', { ac: 'name', max: 60 })}${field('c_org', 'Business', { ac: 'organization', max: 80 })}
      ${field('c_title', 'Job title', { opt: 1, max: 60, ph: 'Owner' })}${field('c_phone', 'Phone', { type: 'tel', mode: 'tel', ac: 'tel', max: 20 })}
      ${field('c_email', 'Email', { type: 'email', mode: 'email', ac: 'email', max: 80, plain: 1 })}${field('c_web', 'Website', { type: 'url', mode: 'url', max: 120, plain: 1 })}</div>
      <p class="hint">They scan it and save you to their contacts in one tap.</p>`,
    wifi: field('ssid', 'Wi-Fi name', { max: 32, plain: 1, ic: 'wifi', hint: 'Exactly as your phone shows it, capitals and spaces too.' })
      + `<div class="field" data-pass>${field('pass', 'Password', { max: 63, plain: 1 }).replace(/^<div class="field">|<\/div>$/g, '')}</div>
      <div class="field"><span class="label" id="qr-sec-l">Security</span>
        <div class="seg qr-sec" role="radiogroup" aria-labelledby="qr-sec-l">${SEC.map(s => `<button type="button" role="radio" data-sec="${s.id}" aria-checked="${st.sec === s.id}" tabindex="${st.sec === s.id ? 0 : -1}">${s.label}</button>`).join('')}</div>
        <span class="hint">Guests scan it and join. Nobody has to spell your password, and it stays on this phone.</span></div>`,
    phone: field('phone', 'Phone number', { type: 'tel', mode: 'tel', ac: 'tel', max: 20, ic: 'phone', ph: '876-555-0142', hint: 'Scanning it offers to call this number.' }),
    email: field('email', 'Email address', { type: 'email', mode: 'email', ac: 'email', max: 80, ic: 'mail', plain: 1, ph: 'you@example.com' })
      + field('subject', 'Subject', { opt: 1, max: 120 }) + field('body', 'Message', { area: 1, opt: 1, max: 400 }),
    text: field('text', 'Text', { area: 1, rows: 3, max: MAX, full: 1 }),
    // a CRM-only business has no Storefront (the owner, 23 December 2026): its payment link comes from the bank or card provider
    payment: hasStorefront(biz) ? field('pay', 'Payment link', { type: 'url', mode: 'url', max: MAX, ic: 'link', plain: 1, ph: 'Paste your payment link', hint: 'From your bank, your card provider or your Storefront.' })
      + `<a class="qr-store" href="#store">${icon('store')}<span>Make a payment link in your Storefront</span>${icon('arrow-right')}</a>`
      : field('pay', 'Payment link', { type: 'url', mode: 'url', max: MAX, ic: 'link', plain: 1, ph: 'Paste your payment link', hint: 'From your bank or your card provider.' }),
  };

  const tiles = (g, list, cur, glyph, off = () => false) => list.map(o => `<button type="button" class="qr-tile" role="radio" data-g="${g}" data-v="${o.id}" aria-checked="${o.id === cur}" tabindex="${o.id === cur ? 0 : -1}"${off(o.id) ? ' aria-disabled="true"' : ''}><span class="qr-tile__g">${glyph(o.id)}</span><span class="qr-tile__l">${o.label}</span></button>`).join('');
  const logoGlyph = id => ({
    none: '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false"><circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 22.5 22.5 9.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    monogram: `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false" translate="no"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="16" y="16.5" text-anchor="middle" dominant-baseline="central" font-family="Cinzel, Georgia, serif" font-weight="800" font-size="${mono.length > 1 ? 10.5 : 13}" fill="currentColor">${esc(mono)}</text></svg>`,
    emblem: '<img class="qr-tile__img" src="assets/brand/emblem-256.webp" alt="" width="28" height="28">',
    image: `<span class="qr-tile__pic" data-pic>${icon('image')}</span>`,
  }[id]);
  const range = (id, label, min, max, step, val, extra = '') => `<div class="qr-range" ${extra}><div class="qr-range__top"><label class="label" for="qr-${id}">${label}</label><output class="qr-range__v tnum" for="qr-${id}" data-out="${id}"></output></div>
    <input class="cw-range" type="range" id="qr-${id}" data-r="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
  const seg = (name, label, list, cur) => `<div class="seg qr-seg" role="radiogroup" aria-label="${label}" data-seg="${name}">${list.map(o => `<button type="button" role="radio" data-v="${o.id}" aria-checked="${o.id === cur}" tabindex="${o.id === cur ? 0 : -1}">${o.label}</button>`).join('')}</div>`;

  root.innerHTML = `
  <header class="qr-hero">
    <div class="qr-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="qr-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">QR studio</p>${sample ? '<span class="pill pill--caps">Sample</span>' : `<span class="pill pill--gold qr-for" translate="no">${esc(biz.name)}</span>`}</div>
    <h1 class="display qr-title"><span class="mask"><span>ANY QR CODE</span></span><span class="mask"><span class="gold">YOU CAN IMAGINE.</span></span></h1>
    <p class="qr-lede">WhatsApp, a link, your Wi-Fi, a contact card and more. Shape it, colour it, put your logo in it. It still scans.</p>
  </header>

  <div class="qr-layout">
    <div class="qr-stagecol">
      <figure class="qp is-pre">
        <div class="qp__frame">
          <span class="qp__corner qp__corner--tl" aria-hidden="true"></span><span class="qp__corner qp__corner--tr" aria-hidden="true"></span>
          <span class="qp__corner qp__corner--bl" aria-hidden="true"></span><span class="qp__corner qp__corner--br" aria-hidden="true"></span>
          <div class="qp__plate"><div class="qp__code" role="img" aria-label="QR code" translate="no"></div><div class="qp__err" hidden>${icon('alert')}<p></p></div></div>
          <span class="qp__beam" aria-hidden="true"></span>
        </div>
        <figcaption class="qp__cap">
          <span class="qr-scan" data-state="checking"><span class="qr-scan__ic" aria-hidden="true"><span class="qr-scan__tb tb tb--small tb--in-btn" data-phase="on"><span class="tb__art">${brainArtHTML({ size: 'small', px: 22 })}</span></span><span class="qr-scan__glyph"></span></span><span class="qr-scan__t" role="status">Checking it scans</span></span>
          <span class="qp__opens" data-opens translate="no"></span>
          <button class="btn btn--sm btn--gold qr-fix" type="button" hidden>${icon('wand')}<span>Make it scan</span></button>
        </figcaption>
      </figure>
    </div>

    <div class="qr-controls">
      <section class="card card--raised qr-make" aria-labelledby="qr-make-h">
        <h2 class="qr-h" id="qr-make-h">What should it open?</h2>
        <div class="qr-types" role="radiogroup" aria-labelledby="qr-make-h">
          ${TYPES.map(k => `<button type="button" class="qr-type" role="radio" data-kind="${k.id}" aria-checked="${k.id === st.kind}" tabindex="${k.id === st.kind ? 0 : -1}"><span class="qr-type__ic">${k.svg || icon(k.ic)}</span><span class="qr-type__l">${k.label}</span></button>`).join('')}
        </div>
        ${TYPES.map(k => `<div class="qr-panel" data-panel="${k.id}" ${k.id === st.kind ? '' : 'hidden'}>${PANELS[k.id]}</div>`).join('')}
      </section>

      <section class="card qr-design" aria-labelledby="qr-design-h">
        <div class="qr-design__head">
          <h2 class="qr-h" id="qr-design-h">Make it yours</h2>
          <button class="btn btn--ghost btn--sm qr-surprise" type="button">${icon('sparkle')}<span>Surprise me</span></button>
        </div>
        <div class="qr-looks" role="group" aria-label="Starting looks">
          ${art.presets(biz).map(p => `<button type="button" class="qr-look" data-preset="${p.id}"><span class="qr-look__img"><img alt="" width="64" height="64" data-thumb="${p.id}"></span><span class="qr-look__l">${p.label}</span></button>`).join('')}
        </div>
        <button class="qr-studio" type="button" data-studio aria-haspopup="dialog"><span class="qr-studio__dot" aria-hidden="true"></span><span>Studio style on</span><span aria-hidden="true">·</span><span class="qr-studio__link">What's this?</span></button>

        <div class="tabs qr-dtabs" role="tablist" aria-label="Design">
          ${[['shapes', 'Shapes', 'grid'], ['colours', 'Colours', 'palette'], ['logo', 'Logo', 'image'], ['frame', 'Frame', 'layers']].map(([id, l, ic], i) =>
            `<button class="tab" role="tab" id="qr-dt-${id}" aria-controls="qr-dp-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${icon(ic)}<span>${l}</span></button>`).join('')}
        </div>

        <div class="tab-panel qr-dp" role="tabpanel" id="qr-dp-shapes" aria-labelledby="qr-dt-shapes" tabindex="0">
          <div class="qr-opt"><span class="label" id="qr-dots-l">Dots</span><div class="qr-tiles" role="radiogroup" aria-labelledby="qr-dots-l">${tiles('dots', art.DOT_SHAPES, style.dots, id => art.glyph('dots', id))}</div></div>
          <div class="qr-opt"><span class="label" id="qr-ef-l">Eye frames</span><div class="qr-tiles" role="radiogroup" aria-labelledby="qr-ef-l">${tiles('eyeFrame', art.EYE_FRAMES, style.eyeFrame, id => art.glyph('eyeFrame', id))}</div></div>
          <div class="qr-opt"><span class="label" id="qr-eb-l">Eye centres</span><div class="qr-tiles" role="radiogroup" aria-labelledby="qr-eb-l" aria-describedby="qr-eb-s" data-balls>${tiles('eyeBall', art.EYE_BALLS, style.eyeBall, id => art.glyph('eyeBall', id, style.eyeFrame), id => !art.ballFits(style.eyeFrame, id))}</div>
            <p class="hint qr-hint" id="qr-eb-s" data-ball-hint>Each eye frame has the centres that scan inside it. The others are greyed out.</p></div>
          ${range('corner', 'Rounded corners', 0, 100, 1, Math.round(style.corner * 100))}
          ${range('margin', 'Clear border', 0, 8, 1, style.margin)}
          <p class="hint qr-hint">Scanners need a clear border around the code. 3 or more is safest.</p>
        </div>

        <div class="tab-panel qr-dp" role="tabpanel" id="qr-dp-colours" aria-labelledby="qr-dt-colours" tabindex="0" hidden>
          ${seg('look', 'Colours', [{ id: 'dark', label: 'Dark on light' }, { id: 'light', label: 'Light on dark' }], style.look)}
          <p class="hint qr-hint" data-look-hint></p>
          <div class="qr-wheels" data-wheels></div>
          <div class="toggle-row qr-toggle"><div><span class="label" id="qr-tr-l">See-through background</span><p class="hint" id="qr-tr-s" data-tr-hint></p></div>
            <button class="switch" type="button" role="switch" aria-checked="${style.transparent}" aria-labelledby="qr-tr-l" aria-describedby="qr-tr-s" data-transparent><span class="switch__track"></span></button></div>
          <div class="field"><span class="label" id="qr-gr-l">Gradient</span>${seg('grad', 'Gradient', [{ id: 'none', label: 'Off' }, { id: 'linear', label: 'Linear' }, { id: 'radial', label: 'Radial' }], style.gradient.type)}</div>
          <div class="qr-grad" data-grad><div class="qr-wheels" data-wheels-grad></div>${range('angle', 'Angle', 0, 360, 5, style.gradient.angle, 'data-angle')}</div>
        </div>

        <div class="tab-panel qr-dp" role="tabpanel" id="qr-dp-logo" aria-labelledby="qr-dt-logo" tabindex="0" hidden>
          <div class="qr-opt"><span class="label" id="qr-lg-l">In the middle</span><div class="qr-tiles qr-tiles--logo" role="radiogroup" aria-labelledby="qr-lg-l">${tiles('logo', art.LOGOS, style.logo.kind, logoGlyph)}</div></div>
          <input type="file" accept="image/*" data-file hidden aria-label="Choose a picture">
          <div class="field" data-when="monogram"><label class="label" for="qr-mono">Letters</label>
            <span class="qr-mono-keep" translate="no"><input class="input qr-mono" id="qr-mono" data-logo-text maxlength="3" autocomplete="off" spellcheck="false" value="${esc(style.logo.text)}" placeholder="${esc(mono)}"></span>
            <span class="hint">Up to 3 letters. Empty uses your business initials.</span></div>
          <div class="qr-pick" data-when="image"><button class="btn btn--ghost btn--sm" type="button" data-choose>${icon('image')}<span>Choose a picture</span></button><span class="hint">Your picture stays on this phone.</span></div>
          <div data-when="any">
            ${range('logo', 'Logo size', 12, 24, 1, Math.round(style.logo.size * 100))}
            <div class="field"><span class="label" id="qr-pl-l">Behind the logo</span>${seg('plate', 'Behind the logo', art.PLATES, style.logo.plate)}</div>
          </div>
          <p class="hint qr-hint">With a logo the code uses its strongest error correction, so it still scans.</p>
        </div>

        <div class="tab-panel qr-dp" role="tabpanel" id="qr-dp-frame" aria-labelledby="qr-dt-frame" tabindex="0" hidden>
          <div class="qr-opt"><span class="label" id="qr-fr-l">Frame</span><div class="qr-tiles" role="radiogroup" aria-labelledby="qr-fr-l">${tiles('frame', art.FRAMES, style.frame.kind, id => art.glyph('frame', id))}</div></div>
          <div data-when-frame>
            <div class="field"><label class="label" for="qr-words">Words on the frame</label>
              <input class="input" id="qr-words" data-frame-text maxlength="32" autocomplete="off" value="${esc(style.frame.text)}" translate="no">
              <span class="hint">Leave it empty for a call to action that matches what the code opens.</span></div>
            <div class="qr-wheels" data-wheels-frame></div>
          </div>
        </div>
      </section>

      <section class="card qr-get" aria-labelledby="qr-get-h">
        <h2 class="qr-h" id="qr-get-h">Get your code</h2>
        <div class="field"><span class="label" id="qr-size-l">Picture size</span>
          ${seg('size', 'Picture size', art.SIZES.map(n => ({ id: String(n), label: `${n} px` })), String(st.size)).replace('aria-label="Picture size"', 'aria-labelledby="qr-size-l"')}
          <span class="hint" data-size-hint></span></div>
        <div class="qr-actions">
          <button class="btn btn--gold btn--lg btn--block qr-dl" type="button" aria-describedby="qr-dl-s">${icon('download')}<span>Download</span><span class="dl__tag">PNG · SVG · PDF</span></button>
          <button class="btn btn--ghost btn--lg qr-copy" type="button">${icon('copy')}<span>Copy what it opens</span></button>
        </div>
        <p class="hint qr-dl-s" id="qr-dl-s" data-dl-hint hidden>Make it scan first, then download. Every file is checked before it is saved.</p>
        <p class="trust">${icon('shield')}<span>Made on your phone · Works offline · Test it with your camera</span></p>
      </section>
    </div>
  </div>
  <button class="qr-mini" type="button" hidden aria-label="Back to your QR code"><img alt="" width="64" height="64"><span class="qr-mini__dot" aria-hidden="true"></span></button>`;

  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const on = (el, ev, fn, o) => el && el.addEventListener(ev, fn, { signal: ctx.signal, ...o });
  const qp = $('.qp'), code = $('.qp__code'), err = $('.qp__err'), opensEl = $('[data-opens]');
  const scanEl = $('.qr-scan'), scanTxt = $('.qr-scan__t'), fixBtn = $('.qr-fix');
  const dlBtn = $('.qr-dl'), copyBtn = $('.qr-copy'), mini = $('.qr-mini'), miniImg = mini.querySelector('img');
  fitDisplay($('.qr-title'));

  /* ---------------------------------------------------------------- radio groups (tiles, segments, types): arrows move + select */
  function radios(group, pick, blocked) {
    const list = [...group.querySelectorAll('[role="radio"]')];
    const off = r => r.getAttribute('aria-disabled') === 'true';
    list.forEach((r, i) => {
      on(r, 'click', () => (off(r) ? blocked?.(r) : pick(r)));
      on(r, 'keydown', e => {
        const d0 = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d0) return;
        e.preventDefault();
        const d = document.dir === 'rtl' && /Left|Right/.test(e.key) ? -d0 : d0;
        let j = i, n = null;
        for (let k = 0; k < list.length; k++) { j = (j + d + list.length) % list.length; if (!off(list[j])) { n = list[j]; break; } }
        if (n) { n.focus(); pick(n); }
      });
    });
  }
  const check = (group, val, attr = 'data-v') => group?.querySelectorAll('[role="radio"]').forEach(r => { const y = r.getAttribute(attr) === String(val); r.setAttribute('aria-checked', y); r.tabIndex = y ? 0 : -1; });

  /* ---------------------------------------------------------------- live render */
  let current = null, seq = 0, renderT = 0, saveT = 0, styleT = 0, first = true;
  const label = () => style.frame.text.trim() || art.cta(st.kind);
  const svgURL = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

  // a QR code holds only so much: say so at the limit, not before. Painted on every keystroke as well as on each render,
  // so the line follows the box at once and never waits behind the debounced render or a slow scan of a dense code
  function paintFull() {
    const full = $('[data-full]'), atMax = String(st.text || '').length >= MAX;
    if (full && full.hidden === atMax) { full.hidden = !atMax; full.textContent = atMax ? t("That's as much as a QR code can hold.") : ''; }
  }
  async function render({ scan = true, swap = true } = {}) {
    const my = ++seq, o = qrValue(st);
    paintFull();
    $('[data-frame-text]').placeholder = art.cta(st.kind);
    if (o.error) return showErr(o.error);
    const snapStyle = art.normalizeStyle(style), lab = label();
    let svg;
    try { svg = await art.renderQR({ text: o.value, style: snapStyle, size: 1024, format: 'svg', label: lab }); }
    catch (e) { if (my === seq) showErr(e.code === 'too_long' ? t('That is too much for one code. Make it a little shorter.') : t('That code could not be drawn. Try a different look.')); return; }
    if (my !== seq) return;
    current = { ...o, svg, style: snapStyle, label: lab };
    err.hidden = true; qp.classList.remove('is-error');
    code.innerHTML = svg;
    code.setAttribute('aria-label', `${t('QR code')}. ${o.opens}.`);
    opensEl.textContent = o.opens;
    $('.qp__plate').classList.toggle('is-see', snapStyle.transparent);
    $('.qp__plate').classList.toggle('is-dark', snapStyle.transparent && snapStyle.look === 'light');
    dlBtn.disabled = false; copyBtn.disabled = false;
    miniUpdate();
    if (swap && !first && !ctx.reduceMotion) { qp.classList.remove('is-swap'); void qp.offsetWidth; qp.classList.add('is-swap'); }
    first = false;
    if (scan) scheduleScan();
  }
  function showErr(msg) {
    current = null; qp.classList.add('is-error'); err.hidden = false; err.querySelector('p').textContent = msg;
    opensEl.textContent = msg; code.setAttribute('aria-label', t('No QR code yet')); dlBtn.disabled = true; copyBtn.disabled = true;
    setScan('none'); miniUpdate();
  }
  const soon = (o) => { clearTimeout(renderT); renderT = setTimeout(() => render(o), 120); };
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => store.set(`qr-content-${biz.id}`, st), 400); };
  let warnedSave = false;
  const persistStyle = () => {
    clearTimeout(styleT);
    styleT = setTimeout(() => {
      if (!art.saveStyle(style, biz.id) && !warnedSave && style.logo.kind === 'image') { warnedSave = true; toast(t('Your picture is too big to keep on this phone. The rest of the design is saved.'), { icon: 'info' }); }
    }, 450);
  };
  ctx.onCleanup(() => { clearTimeout(renderT); clearTimeout(saveT); clearTimeout(scanT); seq++; scanSeq++; if (styleT) { clearTimeout(styleT); art.saveStyle(style, biz.id); } wheels.forEach(w => w.destroy()); });

  /* ---------------------------------------------------------------- the scan check */
  let scanT = 0, scanSeq = 0, scanState = 'checking';
  const SCAN_TEXT = { checking: () => t('Checking it scans'), ok: () => t('Scans well'), bad: () => t('Hard to scan: try more contrast or a smaller logo'), none: () => t('Type something to make a code') };
  function setScan(state) {
    scanEl.classList.remove('is-busy');
    if (state === scanState) return;
    scanState = state; scanEl.dataset.state = state; scanTxt.textContent = SCAN_TEXT[state]();
    scanEl.querySelector('.qr-scan__glyph').innerHTML = state === 'ok' ? icon('check', { size: 16, stroke: 2.6 }) : state === 'bad' ? icon('alert', { size: 16 }) : '';
    if (state === 'checking') joinBeat(scanEl.querySelector('.qr-scan__tb'), { restart: true });   // A47: the small brain, after 300 ms
    fixBtn.hidden = state !== 'bad';
    mini.dataset.state = state;
    const bad = state === 'bad';
    if (bad) dlBtn.setAttribute('aria-disabled', 'true'); else dlBtn.removeAttribute('aria-disabled');
    $('[data-dl-hint]').hidden = !bad;
  }
  function scheduleScan() { clearTimeout(scanT); if (!scanEl.classList.contains('is-busy')) joinBeat(scanEl.querySelector('.qr-scan__tb'), { restart: true }); scanEl.classList.add('is-busy'); scanT = setTimeout(runScan, 240); }
  /** strict: the code as it is saved (1024 px), read straight on at full size and at 640 px, must give back the exact text */
  async function scans(text, s, lab) {
    const c = await art.renderQR({ text, style: s, size: 1024, format: 'canvas', label: lab });
    return (await art.scanCheck(c, { expect: text, background: behindOf(s) })).ok;
  }
  const labelOf = s => s.frame.text.trim() || art.cta(st.kind);
  const afterPaint = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  async function runScan() {
    const my = ++scanSeq, snap = current; if (!snap) return false;
    let ok = false; try { ok = await scans(snap.value, snap.style, snap.label); } catch (e) { ok = false; }
    if (my !== scanSeq || snap !== current) return null;
    setScan(ok ? 'ok' : 'bad');
    return ok;
  }

  /* ---------------------------------------------------------------- applying a design (from a control, a look, Surprise, the fix) */
  function setStyle(next, { now = false, scan = true, swap = true, sync = false } = {}) {
    const lookBefore = style.look;
    style = art.normalizeStyle(next);
    persistStyle();
    if (sync) syncControls({ wheels: true, rebuild: lookBefore !== style.look });
    else syncVisibility();
    syncBalls();
    if (now) { clearTimeout(renderT); return render({ scan, swap }); }
    soon({ scan, swap }); return Promise.resolve();
  }
  /* eye centres: only the ones that scan inside the chosen eye frame can be picked; their pictures follow the frame */
  let ballsFrame = style.eyeFrame;
  function syncBalls() {
    const g = $('[data-balls]'); if (!g) return;
    const redraw = ballsFrame !== style.eyeFrame; ballsFrame = style.eyeFrame;
    g.querySelectorAll('[data-v]').forEach(b => {
      const id = b.dataset.v;
      if (art.ballFits(style.eyeFrame, id)) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
      if (redraw) b.querySelector('.qr-tile__g').innerHTML = art.glyph('eyeBall', id, style.eyeFrame);
    });
  }
  const patch = (p, o) => setStyle({ ...style, ...p }, o);

  /* ---------------------------------------------------------------- content */
  radios($('.qr-types'), r => {
    st.kind = r.dataset.kind; check($('.qr-types'), st.kind, 'data-kind');
    $$('.qr-panel').forEach(p => { p.hidden = p.dataset.panel !== st.kind; });
    haptic(6); persist(); render(); presetThumbs();
  });
  on(root, 'input', e => {
    const k = e.target.dataset?.k; if (!k) return;
    st[k] = e.target.value; if (k === 'text') paintFull(); persist(); soon(); presetThumbsSoon();
  });
  radios($('.qr-sec'), r => { st.sec = r.dataset.sec; check($('.qr-sec'), st.sec, 'data-sec'); $('[data-pass]').hidden = st.sec === 'nopass'; persist(); render(); });
  $('[data-pass]').hidden = st.sec === 'nopass';

  /* ---------------------------------------------------------------- design tabs + controls */
  wireTabs($('.qr-dtabs'));
  const ballName = id => t(art.EYE_BALLS.find(o => o.id === id)?.label || id);
  $$('.qr-tiles').forEach(g => radios(g, r => {
    const k = r.dataset.g, v = r.dataset.v;
    if (k === 'logo') return pickLogo(v);
    if (k === 'frame') return setStyle({ ...style, frame: { ...style.frame, kind: v } }, { now: true }), check(g, v);
    check(g, v); haptic(5);
    const ballBefore = style.eyeBall;
    patch({ [k]: v }, { now: true });
    if (k === 'eyeFrame' && style.eyeBall !== ballBefore) {
      check($('[data-balls]'), style.eyeBall);
      toast(t('Eye centres changed to {shape}, so it still scans.', { shape: ballName(style.eyeBall) }), { icon: 'info' });
    }
  }, () => {
    toast(t('That centre does not scan inside this eye frame. Pick another eye frame to use it.'), { icon: 'info' });
  }));
  const OUT = {
    corner: v => `${v}%`, margin: v => String(v), logo: v => `${v}%`, angle: v => `${v}°`,
  };
  $$('[data-r]').forEach(inp => {
    const k = inp.dataset.r, out = $(`[data-out="${k}"]`);
    const show = () => { out.textContent = OUT[k](inp.value); };
    show();
    const apply = (final) => {
      const v = Number(inp.value); show();
      const o = { scan: final, swap: false, now: true };
      if (k === 'corner') patch({ corner: v / 100 }, o);
      else if (k === 'margin') patch({ margin: v }, o);
      else if (k === 'logo') patch({ logo: { ...style.logo, size: v / 100 } }, o);
      else if (k === 'angle') patch({ gradient: { ...style.gradient, angle: v } }, o);
    };
    on(inp, 'input', () => apply(false));
    on(inp, 'change', () => apply(true));
  });
  const segOf = n => $(`[data-seg="${n}"]`);
  radios(segOf('look'), r => { if (r.dataset.v === style.look) return; setStyle(flipLook(style, r.dataset.v), { now: true, sync: true }); haptic(6); });
  radios(segOf('grad'), r => {
    const type = r.dataset.v; check(segOf('grad'), type);
    let color = style.gradient.color;
    if (type !== 'none' && style.gradient.type === 'none') color = ensureContrast(mix(style.dotColor, style.look === 'light' ? '#E2B85E' : '#8A5F2E', 0.6), behindOf(style), 4.5);
    setStyle({ ...style, gradient: { ...style.gradient, type, color } }, { now: true });
    wheelBy.gradient?.setValue(style.gradient.color);
  });
  radios(segOf('plate'), r => { check(segOf('plate'), r.dataset.v); patch({ logo: { ...style.logo, plate: r.dataset.v } }, { now: true }); });
  radios(segOf('size'), r => { st.size = Number(r.dataset.v); check(segOf('size'), r.dataset.v); sizeHint(); persist(); });
  on($('[data-transparent]'), 'click', e => {
    const v = e.currentTarget.getAttribute('aria-checked') !== 'true';
    e.currentTarget.setAttribute('aria-checked', v); haptic(6);
    setStyle(art.keepScannable({ ...style, transparent: v }, 4.5), { now: true, sync: true });
  });
  on($('[data-logo-text]'), 'input', e => patch({ logo: { ...style.logo, text: e.target.value } }));
  on($('[data-frame-text]'), 'input', e => patch({ frame: { ...style.frame, text: e.target.value } }));

  /* logo: the person's own picture is read on the phone (never uploaded) */
  const fileIn = $('[data-file]');
  const choose = () => { fileIn.value = ''; fileIn.click(); };
  function pickLogo(v) {
    if (v === 'image' && !style.logo.src) return choose();
    check($('.qr-tiles--logo'), v); haptic(5);
    setStyle({ ...style, logo: { ...style.logo, kind: v } }, { now: true });
  }
  on($('[data-choose]'), 'click', choose);
  on(fileIn, 'change', async () => {
    const f = fileIn.files?.[0]; if (!f) return;
    try {
      const src = await art.readPicture(f);
      check($('.qr-tiles--logo'), 'image');
      setStyle({ ...style, logo: { ...style.logo, kind: 'image', src } }, { now: true });
      picTile(); toast(t('Your picture is in the middle of the code.'), { tone: 'success' });
    } catch (e) { toast(t('That file is not a picture. Try a photo or a PNG.'), { icon: 'alert' }); }
  });
  function picTile() {
    const el = $('[data-pic]'); if (!el) return;
    el.innerHTML = style.logo.src ? `<img src="${style.logo.src}" alt="" width="28" height="28">` : icon('image');
  }

  /* ---------------------------------------------------------------- colour circles (every colour; kept scannable) */
  let wheels = [], wheelBy = {};
  const fgRule = hex => ensureContrast(hex, behindOf(style), 4.5);
  function wheel(hostEl, key, lab, mode, get, put, constrain) {
    const cw = colorWheel({
      label: lab, value: get(), mode, constrain,
      onInput: hex => setStyle(put(hex), { now: true, scan: false, swap: false }),
      onChange: hex => setStyle(put(hex), { now: true }),
    });
    hostEl.append(cw); wheels.push(cw); wheelBy[key] = cw;
    return cw;
  }
  function buildWheels() {
    wheels.forEach(w => { w.destroy(); w.remove(); }); wheels = []; wheelBy = {};
    const light = style.look === 'light', fg = light ? 'any' : 'ink';
    const hostEl = $('[data-wheels]'), gHost = $('[data-wheels-grad]'), fHost = $('[data-wheels-frame]');
    wheel(hostEl, 'dotColor', t('Dots'), fg, () => style.dotColor, hex => ({ ...style, dotColor: hex }), fgRule);
    wheel(hostEl, 'eyeColor', t('Eye frames'), fg, () => style.eyeColor, hex => ({ ...style, eyeColor: hex }), fgRule);
    wheel(hostEl, 'ballColor', t('Eye centres'), fg, () => style.ballColor, hex => ({ ...style, ballColor: hex }), fgRule);
    wheel(hostEl, 'bg', t('Background'), light ? 'ink' : 'paper', () => style.bg, hex => ({ ...style, bg: hex }), hex => ensureContrast(hex, art.fgExtreme(style), 4.5));
    wheel(gHost, 'gradient', t('Second colour'), fg, () => style.gradient.color, hex => ({ ...style, gradient: { ...style.gradient, color: hex } }), fgRule);
    wheel(fHost, 'frame', t('Frame colour'), 'any', () => style.frame.color, hex => ({ ...style, frame: { ...style.frame, color: hex } }));
  }
  /** Switch between dark-on-light and light-on-dark, keeping the person's colours where they still read. */
  function flipLook(s, look) {
    const x = { ...art.normalizeStyle(s), look };
    if (look === 'light') {
      const bg = ensureContrast(s.dotColor, '#FFFFFF', 15);
      Object.assign(x, { bg, dotColor: s.bg, eyeColor: ensureContrast(s.eyeColor === s.dotColor ? '#E2B85E' : s.eyeColor, bg, 6), ballColor: ensureContrast(s.ballColor, bg, 6) });
    } else {
      const bg = ensureContrast(s.dotColor, '#000000', 18);
      Object.assign(x, { bg, dotColor: ensureContrast(s.bg, bg, 9), eyeColor: ensureContrast(s.eyeColor, bg, 6), ballColor: ensureContrast(s.ballColor, bg, 4.5) });
    }
    return art.keepScannable(x, 4.5);
  }

  /* ---------------------------------------------------------------- keeping the controls true to the design */
  function syncVisibility() {
    const s = style;
    $('[data-grad]').hidden = s.gradient.type === 'none';
    $('[data-angle]').hidden = s.gradient.type !== 'linear';
    if (wheelBy.bg) wheelBy.bg.hidden = s.transparent;
    $$('[data-when]').forEach(el => { const w = el.dataset.when; el.hidden = w === 'any' ? s.logo.kind === 'none' : s.logo.kind !== w; });
    $('[data-when-frame]').hidden = s.frame.kind === 'none';
    $('[data-look-hint]').textContent = s.look === 'light' ? t('Most new phones read light-on-dark codes. For print, dark on light is the safest.') : t('The classic: dark dots on a light background. Every phone reads it.');
    $('[data-tr-hint]').textContent = s.look === 'light' ? t('Put it on a dark, plain background.') : t('Put it on a light, plain background.');
  }
  function syncControls({ wheels: w = false, rebuild = false } = {}) {
    const s = style;
    $$('.qr-tiles').forEach(g => {
      const k = g.querySelector('[data-g]')?.dataset.g;
      check(g, k === 'logo' ? s.logo.kind : k === 'frame' ? s.frame.kind : s[k]);
    });
    const setR = (k, v) => { const i = $(`[data-r="${k}"]`); i.value = v; $(`[data-out="${k}"]`).textContent = OUT[k](i.value); };
    setR('corner', Math.round(s.corner * 100)); setR('margin', s.margin); setR('logo', Math.round(s.logo.size * 100)); setR('angle', s.gradient.angle);
    check(segOf('look'), s.look); check(segOf('grad'), s.gradient.type); check(segOf('plate'), s.logo.plate);
    $('[data-transparent]').setAttribute('aria-checked', s.transparent);
    const lt = $('[data-logo-text]'); if (document.activeElement !== lt) lt.value = s.logo.text;
    const ft = $('[data-frame-text]'); if (document.activeElement !== ft) ft.value = s.frame.text;
    if (rebuild) buildWheels();
    else if (w) {
      wheelBy.dotColor?.setValue(s.dotColor); wheelBy.eyeColor?.setValue(s.eyeColor); wheelBy.ballColor?.setValue(s.ballColor);
      wheelBy.bg?.setValue(s.bg); wheelBy.gradient?.setValue(s.gradient.color); wheelBy.frame?.setValue(s.frame.color);
    }
    picTile(); syncVisibility();
  }

  /* ---------------------------------------------------------------- looks, Surprise me, Make it scan */
  const looks = art.presets(biz);
  let thumbT = 0;
  async function presetThumbs() {
    const o = qrValue(st), text = o.value || 'Meet Conroy';
    for (const p of looks) {
      const s = art.applyPreset(style, p.style);
      s.frame = { ...s.frame, kind: 'none' }; if (s.logo.kind === 'image') s.logo = { ...s.logo, kind: 'none' };
      try { const svg = await art.renderQR({ text, style: s, size: 160, format: 'svg' }); const img = $(`[data-thumb="${p.id}"]`); if (img) img.src = svgURL(svg); } catch (e) {}
    }
  }
  const presetThumbsSoon = () => { clearTimeout(thumbT); thumbT = setTimeout(presetThumbs, 600); };
  ctx.onCleanup(() => clearTimeout(thumbT));
  $$('[data-preset]').forEach(b => on(b, 'click', () => {
    const p = looks.find(x => x.id === b.dataset.preset); if (!p) return;
    haptic(8); setStyle(art.applyPreset(style, p.style), { now: true, sync: true });
    if (!ctx.reduceMotion) { b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop'); }
  }));
  const surpriseBtn = $('.qr-surprise');
  on(surpriseBtn, 'click', async () => {
    if (surpriseBtn.dataset.busy) return;
    surpriseBtn.dataset.busy = '1'; haptic(8);
    if (!ctx.reduceMotion) { qp.classList.remove('is-shuffle'); void qp.offsetWidth; qp.classList.add('is-shuffle'); }
    try {
      // show the new look straight away; check it once it is on screen; swap in another only if it would not scan
      const shown = art.surprise(style, biz);
      setScan('checking');
      await setStyle(shown, { now: true, sync: true, scan: false });
      if (!current) return;
      await afterPaint();
      const ok = await runScan();
      if (ok !== false || !root.isConnected) return;
      const o = qrValue(st), tries = [];
      for (let i = 0; i < 8; i++) tries.push(art.surprise(shown, biz));
      tries.push(...art.scanFixes(shown));
      for (const cand of tries) {
        const c = art.normalizeStyle(cand);
        let good = false; try { good = await scans(o.value, c, labelOf(c)); } catch (e) {}
        if (!root.isConnected) return;
        if (good) { await setStyle(c, { now: true, sync: true, scan: false, swap: false }); scanSeq++; setScan('ok'); return; }
      }
    } finally { delete surpriseBtn.dataset.busy; }
  });
  on($('[data-studio]'), 'click', () => openStudioStyleSheet());

  on(fixBtn, 'click', async () => {
    if (!current || fixBtn.dataset.busy) return;
    fixBtn.dataset.busy = '1';
    const text = current.value, lab = current.label;
    // the nearest designs that keep the most of theirs: contrast + room, then plainer dots, then rounded eyes, then classic
    const fixes = art.scanFixes(style);
    let done = null;
    for (const cand of fixes) { let ok = false; try { ok = await scans(text, art.normalizeStyle(cand), lab); } catch (e) {} if (ok) { done = cand; break; } }
    delete fixBtn.dataset.busy;
    if (!root.isConnected) return;
    await setStyle(done || fixes[fixes.length - 1], { now: true, sync: true, scan: !done });
    if (done) { scanSeq++; setScan('ok'); }
    toast(done ? t('Fixed. It scans well now.') : t('Still hard to scan. Try fewer words or a plainer look.'), { tone: done ? 'success' : 'default', icon: done ? undefined : 'info' });
  });

  /* ---------------------------------------------------------------- sizes + downloads (real files) */
  function sizeHint() {
    const n = st.size, use = { 512: t('Small and quick to send.'), 1024: t('Right for WhatsApp and posts.'), 2048: t('Good for flyers and menus.'), 4096: t('For signs and banners.') }[n];
    $('[data-size-hint]').textContent = `${use} ${t('Prints sharp up to {cm} cm ({inch} in) across.', { cm: (n / 300 * 2.54).toFixed(1), inch: (n / 300).toFixed(1) })}`;
  }
  sizeHint();
  const kept = new Set();
  const contactLine = () => {
    if (sample) return `${B.phone}   ·   ${host(B.website)}`;
    const c = biz.contact || {};
    return [c.phone || c.whatsapp, host(c.website), c.email].filter(Boolean).join('   ·   ');
  };
  on(dlBtn, 'click', () => {
    if (!current) return;
    if (scanState === 'bad') {
      toast(t('Make it scan first. Tap "Make it scan" and then download.'), { icon: 'alert' });
      fixBtn.focus({ preventScroll: true }); fixBtn.scrollIntoView({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    const snap = current, size = st.size, behind = behindOf(snap.style), kindLabel = t(TYPES.find(k => k.id === st.kind).label), name = `${slug(biz.name || 'meet-conroy')}-qr-${st.kind}`;
    const made = {};
    const pdfOpts = { name: biz.name, headline: snap.label, opens: snap.opens, contact: contactLine(), sample, business: biz };
    openDownloadSheet({
      title: `${t('QR code')} · ${kindLabel}`, subtitle: snap.opens,
      thumb: { src: svgURL(snap.svg), alt: t('Your QR code'), fit: 'contain' },
      formats: [
        // every file is decoded again before it is handed over (the PDF sign checks its own picture in art.renderQR)
        { id: 'png', label: `PNG · ${size} px`, ext: 'png', mime: 'image/png', filename: `${name}-${size}.png`, make: async () => {
          const blob = await art.renderQR({ text: snap.value, style: snap.style, size, format: 'png', label: snap.label });
          await art.assertScans(blob, { expect: snap.value, background: behind, sizes: [Math.min(size, 2048), 640] });
          return (made.png = blob);
        } },
        { id: 'svg', label: 'SVG', ext: 'svg', mime: 'image/svg+xml', filename: `${name}.svg`, make: async () => {
          const svg = await art.renderQR({ text: snap.value, style: snap.style, size: 1024, format: 'svg', label: snap.label });
          await art.assertScans(svg, { expect: snap.value, background: behind, sizes: [1024, 640] });
          return (made.svg = new Blob([svg], { type: 'image/svg+xml' }));
        } },
        { id: 'pdf', label: 'PDF sign', ext: 'pdf', mime: 'application/pdf', filename: `${name}-sign.pdf`, make: async () => (made.pdf = await art.renderQR({ text: snap.value, style: snap.style, format: 'pdf', label: snap.label, pdf: pdfOpts })) },
      ], defaultFormat: 'png',
      note: t('PNG for WhatsApp and posts. SVG stays sharp at any size. The PDF is a sign you can print.'),
    }).then(async r => {
      if (!r?.saved || !made[r.format]) return;
      const sig = `${snap.value}|${JSON.stringify(snap.style)}|${r.format}|${size}`;
      if (kept.has(sig)) return; kept.add(sig);
      const ext = r.format, mime = { png: 'image/png', svg: 'image/svg+xml', pdf: 'application/pdf' }[ext];
      let thumb = null; try { thumb = await thumbFrom(await art.renderQR({ text: snap.value, style: { ...snap.style, transparent: false }, size: 240, format: 'canvas', label: snap.label })); } catch (e) {}
      addMade({ businessId: biz.id, kind: 'qr', title: `${t('QR code')} · ${kindLabel}`, ext, mime, thumb }, made[ext]).catch(() => {});
    });
  });
  on(copyBtn, 'click', async () => {
    if (!current) return;
    try { await navigator.clipboard.writeText(current.value); toast(t('Copied'), { tone: 'success' }); }
    catch (e) { toast(current.value, { icon: 'info', duration: 6000 }); }
  });

  /* ---------------------------------------------------------------- phone: a small live preview follows you down the page */
  let miniOn = false, miniRaf = 0;
  function miniUpdate() {
    cancelAnimationFrame(miniRaf);
    miniRaf = requestAnimationFrame(() => { if (current) miniImg.src = svgURL(current.svg); mini.classList.toggle('is-empty', !current); });
  }
  const showMini = v => { if (v === miniOn) return; miniOn = v; mini.hidden = false; mini.classList.toggle('is-on', v); if (!v) { const tm = setTimeout(() => { if (!miniOn) mini.hidden = true; }, ctx.reduceMotion ? 0 : 220); ctx.onCleanup(() => clearTimeout(tm)); } };
  let stageAbove = false, actionsIn = false;
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => {
      es.forEach(e => {
        if (e.target === qp) stageAbove = !e.isIntersecting && e.boundingClientRect.top < 0;
        else actionsIn = e.isIntersecting;
      });
      showMini(!isDesktop() && stageAbove && !actionsIn);
    }, { threshold: 0, rootMargin: '-40px 0px 0px 0px' });
    io.observe(qp); io.observe($('.qr-actions'));
    ctx.onCleanup(() => io.disconnect());
  }
  on(mini, 'click', () => { qp.scrollIntoView({ behavior: ctx.reduceMotion ? 'auto' : 'smooth', block: 'center' }); });

  /* ---------------------------------------------------------------- first paint + the one orchestrated moment */
  buildWheels(); syncControls();
  await render();
  // the look thumbnails sit below the fold: draw them when the phone is idle, after the code is on screen
  const idle = window.requestIdleCallback ? (fn => requestIdleCallback(fn, { timeout: 900 })) : (fn => setTimeout(fn, 120));
  idle(() => { if (root.isConnected) presetThumbs(); });
  if (ctx.reduceMotion) qp.classList.remove('is-pre');
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelector('.qr-hero').classList.add('is-in');
    if (ctx.reduceMotion) return;
    qp.classList.remove('is-pre'); qp.classList.add('is-in');
    const tm = setTimeout(() => qp.classList.remove('is-in'), 1800); ctx.onCleanup(() => clearTimeout(tm));
  }));
}
