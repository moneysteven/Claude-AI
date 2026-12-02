// #card · Business Card (a Tools screen). Owned by the tools builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/card.css (.v-card).
// A premium card that turns over (front: name in gold foil; back: a WhatsApp QR + the hours), three finishes, pointer
// tilt on computers, a live Open now / Closed badge from the sample hours in America/Jamaica, editable details, and
// real downloads: the card as PNG (front, back or both, 1050 × 600 px = 3.5 × 2 in at 300 dpi) and a vCard contact.
// The one orchestrated moment: the card turns over onto its front and a gold glint sweeps the foil.
// Everything here is SAMPLE data for the demo salon. Exports cardDetails(), cardPNG(), cardVCF() for the Tools grid.
import { DEMO, openNow, jaParts, fmtTime, DAY_NAMES, DAY_ORDER } from '../data.js';
import { vcard, loadQR, qrSVG, canvasToBlob, slug } from '../downloads.js';
import { store, esc, icon, dlButton, bindDownload, openDownloadSheet } from '../ui.js';

export const meta = { title: 'Business Card' };

/* ------------------------------------------------------------------ finishes (sample artwork colours) */
const GOLD = ['#FFF1C9', '#F3D58C', '#E2B85E', '#B98443', '#F3D58C'];
export const FINISHES = {
  midnight: { label: 'Midnight', bg: ['#1E2130', '#0C0D13'], text: '#F5F3EE', muted: '#B3AFC0', gold: GOLD, accent: '#E2B85E', line: 'rgba(226,184,94,.42)', glow: 'rgba(226,184,94,.17)', ink: '#0C0D13' },
  pearl: { label: 'Pearl', bg: ['#FFFDF8', '#EEE4D0'], text: '#16151C', muted: '#5C586A', gold: ['#C9A04E', '#9C6B34', '#7A5226', '#5E3F17', '#9C6B34'], accent: '#7A5226', line: 'rgba(122,82,38,.45)', glow: 'rgba(226,184,94,.28)', ink: '#16151C' },
  emerald: { label: 'Emerald', bg: ['#17493B', '#08201A'], text: '#F5F3EE', muted: '#BFD2C9', gold: GOLD, accent: '#E2B85E', line: 'rgba(226,184,94,.45)', glow: 'rgba(226,184,94,.15)', ink: '#08201A' },
};
const FIELDS = [
  { k: 'biz', label: 'Business name', max: 40, ac: 'organization' },
  { k: 'name', label: 'Your name', max: 40, ac: 'name' },
  { k: 'title', label: 'Your title', max: 32, ac: 'organization-title' },
  { k: 'phone', label: 'Phone', max: 20, ac: 'tel', type: 'tel' },
  { k: 'whatsapp', label: 'WhatsApp number (for the QR)', max: 20, ac: 'tel', type: 'tel' },
  { k: 'email', label: 'Email', max: 60, ac: 'email', type: 'email' },
  { k: 'area', label: 'Area', max: 48, ac: 'address-level2' },
];

/* ------------------------------------------------------------------ data */
export function cardDetails() {
  const B = DEMO.business;
  const base = { biz: B.name, name: B.owner, title: 'Owner', phone: B.phone, whatsapp: B.whatsapp, email: B.email, area: B.area, website: B.website };
  const s = store.get('card-details', null), out = { ...base };
  if (s && typeof s === 'object') FIELDS.forEach(f => { if (typeof s[f.k] === 'string') out[f.k] = s[f.k].slice(0, f.max); });
  FIELDS.forEach(f => { if (!String(out[f.k]).trim()) out[f.k] = base[f.k]; });
  return out;
}
export const cardFinish = () => { const f = store.get('card-finish', 'midnight'); return FINISHES[f] ? f : 'midnight'; };
function waDigits(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.length === 7) d = '1876' + d; else if (d.length === 10 && d.startsWith('876')) d = '1' + d;
  return d.length >= 8 ? d : DEMO.business.whatsapp;
}
export const waLink = d => `https://wa.me/${waDigits(d.whatsapp)}`;
const splitBiz = biz => { const s = String(biz).trim(), i = s.indexOf(' '); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; };
const areaCaps = a => String(a).replace(/,\s*/g, ' · ');
/** Mon–Sun grouped: [{ days:'Tue–Wed', time:'9am–6pm', open:true }, …] */
export function hoursGroups(hours = DEMO.hours) {
  const short = k => DAY_NAMES[k].slice(0, 3);
  const txt = k => ((hours[k] || []).length ? hours[k].map(([a, b]) => `${fmtTime(a)}–${fmtTime(b)}`).join(', ') : 'Closed');
  const g = [];
  DAY_ORDER.forEach(k => { const t = txt(k), last = g[g.length - 1]; if (last && last.time === t && t !== 'Closed') last.to = k; else g.push({ from: k, to: k, time: t }); });
  return g.map(x => ({ days: x.from === x.to ? short(x.from) : `${short(x.from)}–${short(x.to)}`, time: x.time, open: x.time !== 'Closed' }));
}
export function cardVCF(d = cardDetails()) {
  return vcard({ name: d.name, org: d.biz, title: d.title, tel: d.phone, whatsapp: waDigits(d.whatsapp), email: d.email, url: d.website,
    address: d.area, note: `Sample contact from the Meet Conroy demo. Hours: ${hoursGroups().map(h => `${h.days} ${h.time}`).join('; ')}` });
}

/* ------------------------------------------------------------------ the PNG (canvas, 1050 × 600 per side) */
const CW = 1050, CH = 600;
async function fontsReady() {
  try { await Promise.all(['800 120px Cinzel', '700 40px Cinzel', '800 40px Manrope', '700 30px Manrope', '600 28px Manrope'].map(f => document.fonts.load(f))); } catch (e) {}
}
async function qrModules(text) {
  const qrcode = await loadQR(); const q = qrcode(0, 'M'); q.addData(text); q.make();
  return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) };
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function spaced(g, text, x, y, sp, align = 'left') {
  const chars = [...text], w = chars.reduce((s, c) => s + g.measureText(c).width, 0) + sp * (chars.length - 1);
  let cx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  const a = g.textAlign; g.textAlign = 'left';
  chars.forEach(c => { g.fillText(c, cx, y); cx += g.measureText(c).width + sp; });
  g.textAlign = a; return w;
}
function goldFill(g, x0, x1, F) { const gr = g.createLinearGradient(x0, 0, x1, 0); F.gold.forEach((c, i) => gr.addColorStop(i / (F.gold.length - 1), c)); return gr; }
function fitFont(g, text, font, size, maxW) { let s = size; do { g.font = font.replace('{s}', s); s -= 2; } while (g.measureText(text).width > maxW && s > 20); return s + 2; }
function drawBase(g, F, ox, oy) {
  g.save(); g.translate(ox, oy);
  rr(g, 0, 0, CW, CH, 34); g.clip();
  const bg = g.createLinearGradient(0, 0, CW, CH); bg.addColorStop(0, F.bg[0]); bg.addColorStop(1, F.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
  const gl = g.createRadialGradient(CW * .86, CH * .08, 0, CW * .86, CH * .08, CW * .62); gl.addColorStop(0, F.glow); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, CW, CH);
  g.strokeStyle = F.line; g.globalAlpha = .45; g.lineWidth = 1.5;
  [360, 420, 480].forEach(r => { g.beginPath(); g.arc(CW * 1.02, CH * 1.18, r, Math.PI, Math.PI * 1.5); g.stroke(); });
  g.globalAlpha = 1; g.lineWidth = 2; rr(g, 26, 26, CW - 52, CH - 52, 22); g.stroke();
}
async function drawFront(g, d, F, ox = 0, oy = 0) {
  drawBase(g, F, ox, oy);
  const [b1, b2] = splitBiz(d.biz);
  // monogram ring
  g.lineWidth = 4; g.strokeStyle = goldFill(g, 56, 144, F); g.beginPath(); g.arc(100, 106, 44, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.4; g.globalAlpha = .7; g.beginPath(); g.arc(100, 106, 36, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  g.font = '800 50px Cinzel, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = goldFill(g, 76, 124, F);
  g.fillText((b1[0] || 'T').toUpperCase(), 100, 124);
  // area, top right
  g.font = '800 24px Manrope, system-ui, sans-serif'; g.fillStyle = F.muted; spaced(g, areaCaps(d.area).toUpperCase(), CW - 72, 116, 5, 'right');
  // business name in foil
  const s1 = fitFont(g, b1.toUpperCase(), '800 {s}px Cinzel, "Times New Roman", serif', 122, CW - 150);
  g.textAlign = 'left'; g.font = `800 ${s1}px Cinzel, "Times New Roman", serif`;
  const w1 = g.measureText(b1.toUpperCase()).width;
  g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = goldFill(g, 72, 72 + w1, F); g.fillText(b1.toUpperCase(), 72, 316);
  g.shadowColor = 'transparent';
  if (b2) { g.font = '800 30px Manrope, system-ui, sans-serif'; g.fillStyle = F.text; spaced(g, b2.toUpperCase(), 76, 370, 11); }
  // person + contact
  g.font = '800 40px Manrope, system-ui, sans-serif'; g.fillStyle = F.text; g.fillText(d.name, 72, 486);
  g.font = '600 28px Manrope, system-ui, sans-serif'; g.fillStyle = F.muted; g.fillText(d.title, 72, 526);
  g.textAlign = 'right';
  g.font = '700 32px Manrope, system-ui, sans-serif'; g.fillStyle = F.text; g.fillText(d.phone, CW - 72, 486);
  g.font = '600 26px Manrope, system-ui, sans-serif'; g.fillStyle = F.muted; g.fillText(d.email, CW - 72, 526);
  g.restore();
}
async function drawBack(g, d, F, ox = 0, oy = 0) {
  const q = await qrModules(waLink(d));
  drawBase(g, F, ox, oy);
  // QR on a white plate
  const X = 70, Y = 80, S = 440, pad = 22, cell = (S - pad * 2) / q.n;
  g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
  g.fillStyle = '#FFFFFF'; rr(g, X, Y, S, S, 26); g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = F.ink;
  for (let r = 0; r < q.n; r++) for (let c = 0; c < q.n; c++) if (q.dark(r, c)) g.fillRect(Math.floor(X + pad + c * cell), Math.floor(Y + pad + r * cell), Math.ceil(cell), Math.ceil(cell));
  // right column
  const x0 = 560, x1 = CW - 72;
  g.textAlign = 'left'; g.font = '800 20px Manrope, system-ui, sans-serif'; g.fillStyle = F.accent; spaced(g, 'SCAN TO BOOK ON WHATSAPP', x0, 124, 2);
  g.font = '800 42px Manrope, system-ui, sans-serif'; g.fillStyle = F.text; g.fillText(d.phone, x0, 180);
  g.strokeStyle = F.line; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, 214); g.lineTo(x1, 214); g.stroke();
  g.font = '800 22px Manrope, system-ui, sans-serif'; g.fillStyle = F.muted; spaced(g, 'HOURS', x0, 258, 6);
  hoursGroups().forEach((h, i) => {
    const y = 302 + i * 42;
    g.textAlign = 'left'; g.font = '700 28px Manrope, system-ui, sans-serif'; g.fillStyle = F.text; g.fillText(h.days, x0, y);
    g.textAlign = 'right'; g.font = '600 28px Manrope, system-ui, sans-serif'; g.fillStyle = h.open ? F.text : F.muted; g.fillText(h.time, x1, y);
  });
  g.textAlign = 'left'; g.font = '600 24px Manrope, system-ui, sans-serif'; g.fillStyle = F.muted; g.fillText(d.website.replace(/^https?:\/\//, ''), x0, 536);
  g.restore();
}
/** PNG Blob of the card. side: 'front' | 'back' | 'both' */
export async function cardPNG({ side = 'front', finish = cardFinish(), details = cardDetails() } = {}) {
  await fontsReady();
  const F = FINISHES[finish] || FINISHES.midnight, both = side === 'both', gap = 60;
  const c = document.createElement('canvas'); c.width = CW; c.height = both ? CH * 2 + gap : CH;
  const g = c.getContext('2d');
  if (side === 'front' || both) await drawFront(g, details, F, 0, 0);
  if (side === 'back') await drawBack(g, details, F, 0, 0);
  if (both) await drawBack(g, details, F, 0, CH + gap);
  return canvasToBlob(c, 'image/png');
}

/** A square thumbnail (the whole card, centred on its stage) for the Download sheet. → data URL */
async function squareThumb(blob) {
  const img = new Image(), url = URL.createObjectURL(blob);
  try {
    img.src = url; await img.decode();
    const S = 240, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), w = S * .9, h = w * CH / CW;
    const bg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * .7); bg.addColorStop(0, '#2A2418'); bg.addColorStop(1, '#0C0D13');
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
    g.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  let d = cardDetails(), finish = cardFinish(), flipped = false;
  const [b1, b2] = splitBiz(d.biz);
  const todayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][jaParts().wd];
  const hoursTxt = k => ((DEMO.hours[k] || []).length ? DEMO.hours[k].map(([a, b]) => `${fmtTime(a)} – ${fmtTime(b)}`).join(', ') : 'Closed');

  root.innerHTML = `
  <header class="bc-hero">
    <div class="bc-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="bc-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Business card</p><span class="pill pill--caps">Sample</span></div>
    <h1 class="display bc-title"><span class="mask"><span>SHARE IT.</span></span><span class="mask"><span class="gold">GET BOOKED.</span></span></h1>
    <p class="bc-lede">A card people save in one tap. It knows your hours, so it can tell them when you${'’'}re open.</p>
  </header>

  <div class="bc-layout">
    <div class="bc-main">
      <div class="bc-stage is-pre" data-finish="${finish}">
        <p class="bc-status" role="status"><span class="pill" data-live><span class="pill__dot"></span><span data-live-t></span></span></p>
        <div class="bc-tilt">
          <div class="bc" role="group" aria-label="Business card preview">
            <div class="bc__inner">
              <div class="bc__face bc__front" aria-label="Front of the card">
                <span class="bc__rings" aria-hidden="true"></span><span class="bc__frame" aria-hidden="true"></span>
                <div class="bc__row">
                  <span class="bc__mono" aria-hidden="true" data-f="mono">${esc((b1[0] || 'T').toUpperCase())}</span>
                  <span class="bc__area" data-f="area">${esc(areaCaps(d.area))}</span>
                </div>
                <div class="bc__names"><p class="bc__b1" data-f="b1">${esc(b1)}</p><p class="bc__b2" data-f="b2">${esc(b2)}</p></div>
                <div class="bc__row bc__row--end">
                  <div><p class="bc__person" data-f="name">${esc(d.name)}</p><p class="bc__role" data-f="title">${esc(d.title)}</p></div>
                  <div class="bc__contact"><p class="bc__phone tnum" data-f="phone">${esc(d.phone)}</p><p class="bc__email" data-f="email">${esc(d.email)}</p></div>
                </div>
                <span class="bc__shine" aria-hidden="true"></span><span class="bc__gloss" aria-hidden="true"></span>
              </div>
              <div class="bc__face bc__back" aria-label="Back of the card" aria-hidden="true">
                <span class="bc__rings" aria-hidden="true"></span><span class="bc__frame" aria-hidden="true"></span>
                <div class="bc__qr" role="img" aria-label="QR code that opens a WhatsApp chat"></div>
                <div class="bc__side">
                  <p class="bc__k">Scan to book on WhatsApp</p>
                  <p class="bc__wa tnum" data-f="phone">${esc(d.phone)}</p>
                  <ul class="bc__hours" role="list">${hoursGroups().map(h => `<li${h.open ? '' : ' class="is-off"'}><span>${h.days}</span><span class="tnum">${h.time}</span></li>`).join('')}</ul>
                </div>
                <span class="bc__gloss" aria-hidden="true"></span>
              </div>
            </div>
          </div>
        </div>
        <div class="bc-floor" aria-hidden="true"></div>
      </div>

      <div class="bc-controls">
        <button class="btn btn--solid btn--sm bc-flip" type="button" aria-pressed="false">${icon('refresh')}<span>Show the back</span></button>
        <div class="chips bc-finish" role="radiogroup" aria-label="Finish">
          ${Object.entries(FINISHES).map(([k, f]) => `<button type="button" class="chip" role="radio" data-finish="${k}" aria-checked="${k === finish}" tabindex="${k === finish ? 0 : -1}"><span class="bc-swatch bc-swatch--${k}" aria-hidden="true"></span><span class="bc-finish__t">${f.label}</span></button>`).join('')}
        </div>
      </div>

      <div class="bc-actions">
        <button class="btn btn--gold btn--lg bc-png" type="button">${icon('image')}<span>Download PNG</span></button>
        <span class="bc-vcf">${dlButton({ label: 'Download vCard', variant: 'ghost', size: 'lg' })}</span>
      </div>
      <p class="trust">${icon('shield')}<span>Made on your phone · Works offline · Print size 3.5 × 2 in</span></p>
    </div>

    <aside class="bc-aside">
      <section class="card bh" aria-labelledby="bh-h">
        <div class="bh__head"><h2 class="eyebrow eyebrow--gold" id="bh-h">Opening hours</h2><span class="pill pill--caps">Sample</span></div>
        <p class="bh__clock">${icon('clock', { size: 18 })}<span>Kingston time <strong class="tnum" data-clock></strong></span></p>
        <ul class="bh__list" role="list">
          ${DAY_ORDER.map(k => `<li${k === todayKey ? ' class="is-today" aria-current="date"' : ''}><span class="bh__day">${DAY_NAMES[k]}${k === todayKey ? '<span class="pill pill--gold bh__today">Today</span>' : ''}</span><span class="bh__time tnum${(DEMO.hours[k] || []).length ? '' : ' is-off'}">${hoursTxt(k)}</span></li>`).join('')}
        </ul>
        <p class="small muted">The badge on your card follows these hours by itself, in Jamaica time.</p>
      </section>

      <section class="card bd" aria-labelledby="bd-h">
        <button class="bd__toggle" type="button" aria-expanded="false" aria-controls="bd-body">
          <span class="icon-tile">${icon('edit')}</span><span class="bd__tt"><span class="bd__h" id="bd-h">Card details</span><span class="small muted">Change what your card says</span></span>${icon('chevron-down', { cls: 'bd__chev' })}
        </button>
        <div class="bd__body" id="bd-body" hidden>
          ${FIELDS.map(f => `<div class="field"><label class="label" for="bd-${f.k}">${f.label}</label><input class="input" id="bd-${f.k}" data-k="${f.k}" type="${f.type || 'text'}" autocomplete="${f.ac}" maxlength="${f.max}" value="${esc(d[f.k])}"></div>`).join('')}
          <div class="bd__foot"><p class="bd__saved small muted" role="status"></p><button class="btn btn--quiet btn--sm" type="button" data-reset>${icon('refresh')}Use the sample again</button></div>
        </div>
      </section>
    </aside>
  </div>`;

  const $ = s => root.querySelector(s);
  const stage = $('.bc-stage'), card = $('.bc'), tilt = $('.bc-tilt'), flipBtn = $('.bc-flip');
  const front = $('.bc__front'), back = $('.bc__back'), qrBox = $('.bc__qr');
  fit($('.bc-title'));

  /* ---------------------------------------------------------------- live Open now / Closed (America/Jamaica) */
  const live = $('[data-live]'), liveT = $('[data-live-t]'), clock = $('[data-clock]');
  function tick() {
    const s = openNow(DEMO.hours), p = jaParts();
    live.className = `pill ${s.open ? 'pill--success pill--live' : 'pill--quiet bc-closed'}`;
    if (liveT.textContent !== s.label) liveT.textContent = s.label;
    clock.textContent = fmtTime(p.time);
  }
  tick();
  const tm = setInterval(tick, 20000); ctx.onCleanup(() => clearInterval(tm));

  /* ---------------------------------------------------------------- QR on the back */
  let qrT = 0, lastQR = '';
  async function renderQR() {
    const link = waLink(d), F = FINISHES[finish];
    const key = link + F.ink; if (key === lastQR) return; lastQR = key;
    try { qrBox.innerHTML = await qrSVG(link, { margin: 1, dark: F.ink, light: '#FFFFFF', size: 240 }); qrBox.setAttribute('aria-label', `QR code that opens a WhatsApp chat with ${d.phone}`); }
    catch (e) { console.error(e); }
  }
  renderQR();

  /* ---------------------------------------------------------------- flip + finish + tilt */
  function setFlip(on) {
    flipped = on;
    stage.classList.toggle('is-flipped', on);
    flipBtn.setAttribute('aria-pressed', on);
    flipBtn.querySelector('span').textContent = on ? 'Show the front' : 'Show the back';
    front.setAttribute('aria-hidden', on); back.setAttribute('aria-hidden', !on);
  }
  flipBtn.addEventListener('click', () => setFlip(!flipped), { signal: ctx.signal });
  card.addEventListener('click', () => setFlip(!flipped), { signal: ctx.signal });

  const finishChips = [...root.querySelectorAll('[data-finish].chip')];
  function pickFinish(chip) {
    finish = chip.dataset.finish; stage.dataset.finish = finish; store.set('card-finish', finish);
    finishChips.forEach(c => { const on = c === chip; c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; });
    renderQR(); glint();
  }
  finishChips.forEach((c, i) => {
    c.addEventListener('click', () => pickFinish(c), { signal: ctx.signal });
    c.addEventListener('keydown', e => {
      const dd = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!dd) return;
      e.preventDefault(); const n = finishChips[(i + dd + finishChips.length) % finishChips.length]; n.focus(); pickFinish(n);
    }, { signal: ctx.signal });
  });
  function glint() { if (ctx.reduceMotion) return; stage.classList.remove('is-glint'); void stage.offsetWidth; stage.classList.add('is-glint'); }

  // pointer tilt on computers (fine pointers); phones get a slow idle drift from CSS
  let raf = 0;
  if (!ctx.reduceMotion && matchMedia('(pointer: fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const loop = () => { cx += (tx - cx) * .12; cy += (ty - cy) * .12; tilt.style.setProperty('--rx', `${(-cy * 9).toFixed(2)}deg`); tilt.style.setProperty('--ry', `${(cx * 12).toFixed(2)}deg`);
      tilt.style.setProperty('--gx', `${(50 + cx * 60).toFixed(1)}%`); tilt.style.setProperty('--gy', `${(40 + cy * 60).toFixed(1)}%`);
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > .002) raf = requestAnimationFrame(loop); else raf = 0; };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    stage.addEventListener('pointermove', e => { const r = card.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)) / 2; ty = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)) / 2; stage.classList.add('is-tilting'); kick(); }, { signal: ctx.signal });
    stage.addEventListener('pointerleave', () => { tx = 0; ty = 0; stage.classList.remove('is-tilting'); kick(); }, { signal: ctx.signal });
    ctx.onCleanup(() => cancelAnimationFrame(raf));
  }

  /* ---------------------------------------------------------------- details editor */
  const toggle = $('.bd__toggle'), body = $('#bd-body'), savedEl = $('.bd__saved');
  const setOpen = on => { toggle.setAttribute('aria-expanded', on); body.hidden = !on; };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'), { signal: ctx.signal });
  function paint() {
    const [p1, p2] = splitBiz(d.biz);
    const set = (k, v) => root.querySelectorAll(`[data-f="${k}"]`).forEach(el => { el.textContent = v; });
    set('mono', (p1[0] || 'T').toUpperCase()); set('b1', p1); set('b2', p2); set('area', areaCaps(d.area));
    set('name', d.name); set('title', d.title); set('phone', d.phone); set('email', d.email);
  }
  let saveT = 0;
  body.addEventListener('input', e => {
    const k = e.target.dataset.k; if (!k) return;
    d[k] = e.target.value.trim() ? e.target.value : cardDetails()[k];
    paint(); clearTimeout(qrT);
    if (k === 'whatsapp') qrT = setTimeout(renderQR, 220);
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      const keep = {}; FIELDS.forEach(f => { keep[f.k] = d[f.k]; });
      savedEl.textContent = store.set('card-details', keep) ? 'Saved on this phone' : 'Could not save on this phone';
    }, 400);
  }, { signal: ctx.signal });
  ctx.onCleanup(() => { clearTimeout(saveT); clearTimeout(qrT); });
  $('[data-reset]').addEventListener('click', () => {
    store.remove('card-details'); d = cardDetails();
    FIELDS.forEach(f => { const el = root.querySelector(`#bd-${f.k}`); if (el) el.value = d[f.k]; });
    paint(); renderQR(); savedEl.textContent = 'Back to the sample details'; glint();
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- downloads (item 140) */
  const base = () => slug(d.biz);
  $('.bc-png').addEventListener('click', async () => {
    const snap = { ...d }, fin = finish;
    let thumb = { icon: 'card' };
    const frontBlob = cardPNG({ side: 'front', finish: fin, details: snap });
    try { thumb = { src: await squareThumb(await frontBlob), alt: 'The front of the card' }; } catch (e) {}
    const sheet = openDownloadSheet({
      title: `${snap.biz} business card`, subtitle: `${FINISHES[fin].label} · 1050 × 600 px · Sample`, thumb,
      formats: [
        { id: 'front', label: 'Front', ext: 'png', mime: 'image/png', make: () => frontBlob, filename: `${base()}-card-front.png` },
        { id: 'back', label: 'Back', ext: 'png', mime: 'image/png', make: () => cardPNG({ side: 'back', finish: fin, details: snap }), filename: `${base()}-card-back.png` },
        { id: 'both', label: 'Both sides', ext: 'png', mime: 'image/png', make: () => cardPNG({ side: 'both', finish: fin, details: snap }), filename: `${base()}-card.png` },
      ], defaultFormat: flipped ? 'back' : 'front' });
  }, { signal: ctx.signal });
  ctx.onCleanup(bindDownload($('.bc-vcf .dl'), async () => ({ filename: `${base()}.vcf`, mime: 'text/vcard;charset=utf-8', data: cardVCF(d) }), { name: `${d.name}${'’'}s contact card` }));

  /* ---------------------------------------------------------------- the one orchestrated moment */
  if (ctx.reduceMotion) stage.classList.remove('is-pre');
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelector('.bc-hero').classList.add('is-in');
    if (ctx.reduceMotion) return;
    stage.classList.remove('is-pre'); stage.classList.add('is-enter');
    const t1 = setTimeout(glint, 1150), t2 = setTimeout(() => stage.classList.remove('is-enter'), 1500);
    ctx.onCleanup(() => { clearTimeout(t1); clearTimeout(t2); });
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
