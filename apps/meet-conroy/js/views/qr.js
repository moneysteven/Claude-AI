// #qr · QR Codes (a Tools screen). Owned by the tools builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/qr.css (.v-qr).
// Type a link, a WhatsApp number (+ an optional first message) or any text, and a live QR code (qrcode-generator,
// lazy) appears in a gold viewfinder. Three inks. Real downloads: PNG (1024 px), SVG, and a printable PDF sign.
// The one orchestrated moment: the viewfinder opens, a gold scan beam sweeps down and the code resolves under it.
// Everything here is SAMPLE data for the demo salon. Exports qrValue() for the Tools grid.
import { DEMO } from '../data.js';
import { qrSVG, qrPNG, loadQR, loadJsPDF, slug } from '../downloads.js';
import { store, esc, icon, wireTabs, openDownloadSheet, toast } from '../ui.js';

export const meta = { title: 'QR Codes' };

const KINDS = [
  { id: 'whatsapp', label: 'WhatsApp', icon: 'message-share', caption: 'Scan to book on WhatsApp' },
  { id: 'link', label: 'Link', icon: 'link', caption: 'Scan to visit our website' },
  { id: 'text', label: 'Text', icon: 'note', caption: 'Scan me' },
];
export const INKS = {
  ink: { label: 'Ink', dark: '#0C0D13', light: '#FFFFFF' },
  gold: { label: 'Gold', dark: '#5E3F17', light: '#FFF8E8' },
  emerald: { label: 'Emerald', dark: '#0B3A2C', light: '#FFFFFF' },
};
const B = DEMO.business;
const DEFAULTS = { kind: 'whatsapp', link: B.website, wa: B.phone, msg: `Hi ${B.owner}, I${'’'}d like to book a silk press.`, text: `Silk Press Sunday · 10am to 4pm · ${B.name}`, caption: '', ink: 'ink' };
const MAX_TEXT = 600;

/** The QR the person last made on this phone (or the sample WhatsApp one). */
export function loadState() {
  const s = store.get('qr-state', null), st = { ...DEFAULTS };
  if (s && typeof s === 'object') {
    if (KINDS.some(k => k.id === s.kind)) st.kind = s.kind;
    if (INKS[s.ink]) st.ink = s.ink;
    ['link', 'wa', 'msg', 'text', 'caption'].forEach(k => { if (typeof s[k] === 'string') st[k] = s[k].slice(0, MAX_TEXT); });
  }
  return st;
}
function waDigits(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.length === 7) d = '1876' + d; else if (d.length === 10 && /^(876|658)/.test(d)) d = '1' + d;
  return d;
}
const prettyPhone = d => (d.length === 11 && d[0] === '1' ? `+1 ${d.slice(1, 4)}-${d.slice(4, 7)}-${d.slice(7)}` : `+${d}`);
/** What the code holds + a human line saying what it opens. → { value, opens, error } */
export function qrValue(st) {
  if (st.kind === 'link') {
    let v = String(st.link || '').trim();
    if (!v) return { error: 'Type a link first, like your website.' };
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v;
    return { value: v, opens: `Opens ${v.replace(/^https?:\/\//, '')}` };
  }
  if (st.kind === 'whatsapp') {
    const d = waDigits(st.wa);
    if (d.length < 8 || d.length > 15) return { error: 'Type a WhatsApp number, like 876-555-0142.' };
    const msg = String(st.msg || '').trim();
    return { value: `https://wa.me/${d}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`, opens: `Opens a WhatsApp chat with ${prettyPhone(d)}${msg ? ', message ready' : ''}` };
  }
  const v = String(st.text || '').trim();
  if (!v) return { error: 'Type some text for the code.' };
  return { value: v, opens: 'Shows this text on their phone' };
}
const captionOf = st => (st.caption.trim() || KINDS.find(k => k.id === st.kind).caption);

/** A printable A4 sign with the code (vector squares), the caption and the business name. */
async function qrSignPDF(value, st) {
  const [jsPDF, qrcode] = await Promise.all([loadJsPDF(), loadQR()]);
  const q = qrcode(0, 'M'); q.addData(value); q.make();
  const n = q.getModuleCount(), I = INKS[st.ink], hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const GOLD = [226, 184, 94], DEEP = [138, 95, 46], INK = [22, 21, 28], MUT = [92, 88, 106];
  doc.setProperties({ title: `${captionOf(st)} · ${B.name}`, subject: 'Sample · demo data' });
  const spacedCenter = (t, y, cs) => doc.text(t, (W - doc.getTextWidth(t) - cs * (t.length - 1)) / 2, y, { charSpace: cs });   // align ignores charSpace
  doc.setFillColor(...GOLD); doc.rect(0, 0, W, 8, 'F'); doc.setFillColor(...DEEP); doc.rect(0, 8, W, 1.5, 'F');
  doc.setFont('times', 'bold'); doc.setFontSize(20); doc.setTextColor(...INK); spacedCenter(B.name.toUpperCase(), 92, 2);
  doc.setDrawColor(...GOLD); doc.setLineWidth(1.2); doc.line(W / 2 - 40, 110, W / 2 + 40, 110);
  doc.setFont('times', 'bold'); doc.setFontSize(32); doc.setTextColor(...INK);
  doc.splitTextToSize(captionOf(st).toUpperCase(), W - 140).slice(0, 2).forEach((l, i) => spacedCenter(l, 166 + i * 38, 1));
  const S = 360, x0 = (W - S) / 2, y0 = 250, pad = 22, cell = (S - pad * 2) / n;
  doc.setFillColor(...hex(I.light)); doc.setDrawColor(...GOLD); doc.setLineWidth(2); doc.roundedRect(x0, y0, S, S, 18, 18, 'FD');
  doc.setFillColor(...hex(I.dark));
  for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (q.isDark(r, c)) { let e = c; while (e + 1 < n && q.isDark(r, e + 1)) e++; doc.rect(x0 + pad + c * cell, y0 + pad + r * cell, (e - c + 1) * cell + .2, cell + .2, 'F'); c = e + 1; } else c++; } }
  const o = qrValue(st);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(...MUT);
  doc.text('Point your phone camera at the code.', W / 2, y0 + S + 40, { align: 'center' });
  if (o.opens) doc.text(doc.splitTextToSize(o.opens, W - 140).slice(0, 2), W / 2, y0 + S + 60, { align: 'center' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...INK); doc.text(`${B.phone}   ·   ${B.website.replace(/^https?:\/\//, '')}`, W / 2, H - 92, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT); doc.text('Sample · demo data', W / 2, H - 40, { align: 'center' });
  return doc.output('blob');
}

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const st = loadState();
  const kindIdx = Math.max(0, KINDS.findIndex(k => k.id === st.kind));

  root.innerHTML = `
  <header class="qr-hero">
    <div class="qr-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="qr-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">QR codes</p><span class="pill pill--caps">Sample</span></div>
    <h1 class="display qr-title"><span class="mask"><span>ONE SCAN.</span></span><span class="mask"><span class="gold">STRAIGHT TO YOU.</span></span></h1>
    <p class="qr-lede">Turn your WhatsApp, a link or any text into a code people scan with their phone camera.</p>
  </header>

  <div class="qr-layout">
    <div class="qr-stagecol">
      <figure class="qp is-pre" data-ink="${st.ink}">
        <div class="qp__frame">
          <span class="qp__corner qp__corner--tl" aria-hidden="true"></span><span class="qp__corner qp__corner--tr" aria-hidden="true"></span>
          <span class="qp__corner qp__corner--bl" aria-hidden="true"></span><span class="qp__corner qp__corner--br" aria-hidden="true"></span>
          <div class="qp__plate"><div class="qp__code" role="img" aria-label="QR code"></div><div class="qp__err" hidden>${icon('alert')}<p></p></div></div>
          <span class="qp__beam" aria-hidden="true"></span>
        </div>
        <figcaption class="qp__cap"><span class="qp__label" data-cap></span><span class="qp__opens" data-opens role="status"></span></figcaption>
      </figure>
    </div>

    <div class="qr-controls">
      <section class="card card--raised qr-make" aria-labelledby="qr-make-h">
        <h2 class="qr-h" id="qr-make-h">What should it open?</h2>
        <div class="tabs qr-tabs" role="tablist" aria-label="What the code opens">
          ${KINDS.map((k, i) => `<button class="tab" role="tab" id="qr-t-${k.id}" aria-controls="qr-p-${k.id}" aria-selected="${i === kindIdx}" tabindex="${i === kindIdx ? 0 : -1}">${icon(k.icon)}${k.label}</button>`).join('')}
        </div>
        <div class="tab-panel qr-panel" role="tabpanel" id="qr-p-whatsapp" aria-labelledby="qr-t-whatsapp" tabindex="0" ${kindIdx === 0 ? '' : 'hidden'}>
          <div class="field"><label class="label" for="qr-wa">WhatsApp number</label>
            <div class="input-wrap">${icon('phone')}<input class="input" id="qr-wa" data-k="wa" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(st.wa)}"></div>
            <span class="hint">A Jamaican number works with or without the 1 876.</span></div>
          <div class="field"><label class="label" for="qr-msg">First message <span class="muted">(optional)</span></label>
            <textarea class="textarea" id="qr-msg" data-k="msg" rows="2" maxlength="300">${esc(st.msg)}</textarea>
            <span class="hint">It is typed in for them. They still tap send.</span></div>
        </div>
        <div class="tab-panel qr-panel" role="tabpanel" id="qr-p-link" aria-labelledby="qr-t-link" tabindex="0" ${kindIdx === 1 ? '' : 'hidden'}>
          <div class="field"><label class="label" for="qr-link">Link</label>
            <div class="input-wrap">${icon('globe')}<input class="input" id="qr-link" data-k="link" type="url" inputmode="url" autocomplete="url" maxlength="${MAX_TEXT}" value="${esc(st.link)}" placeholder="yourwebsite.com"></div>
            <span class="hint">Your website, a booking page or a price list.</span></div>
        </div>
        <div class="tab-panel qr-panel" role="tabpanel" id="qr-p-text" aria-labelledby="qr-t-text" tabindex="0" ${kindIdx === 2 ? '' : 'hidden'}>
          <div class="field"><label class="label" for="qr-text">Text</label>
            <textarea class="textarea" id="qr-text" data-k="text" rows="3" maxlength="${MAX_TEXT}">${esc(st.text)}</textarea>
            <span class="hint"><span class="tnum" data-left></span> characters left</span></div>
        </div>
      </section>

      <section class="card qr-look" aria-labelledby="qr-look-h">
        <h2 class="qr-h" id="qr-look-h">How it looks</h2>
        <div class="field"><span class="label" id="qr-ink-l">Colour</span>
          <div class="chips" role="radiogroup" aria-labelledby="qr-ink-l">
            ${Object.entries(INKS).map(([k, v]) => `<button type="button" class="chip" role="radio" data-ink="${k}" aria-checked="${k === st.ink}" tabindex="${k === st.ink ? 0 : -1}"><span class="qr-swatch" style="--d:${v.dark};--l:${v.light}" aria-hidden="true"></span>${v.label}</button>`).join('')}
          </div></div>
        <div class="field"><label class="label" for="qr-cap">Words under the code</label>
          <input class="input" id="qr-cap" data-k="caption" maxlength="48" value="${esc(st.caption)}" placeholder="${esc(KINDS[kindIdx].caption)}">
          <span class="hint">Shown here and on the printable sign.</span></div>
      </section>

      <div class="qr-actions">
        <button class="btn btn--gold btn--lg btn--block qr-dl" type="button">${icon('download')}<span>Download</span><span class="dl__tag">PNG · SVG · PDF</span></button>
        <button class="btn btn--ghost btn--lg qr-copy" type="button">${icon('copy')}<span>Copy what it opens</span></button>
      </div>
      <p class="trust">${icon('shield')}<span>Made on your phone · Works offline · Test it with your camera</span></p>
    </div>
  </div>`;

  const $ = s => root.querySelector(s);
  const qp = $('.qp'), code = $('.qp__code'), err = $('.qp__err'), capEl = $('[data-cap]'), opensEl = $('[data-opens]');
  const dlBtn = $('.qr-dl'), copyBtn = $('.qr-copy'), capInput = $('#qr-cap');
  fit($('.qr-title'));

  /* ---------------------------------------------------------------- live render */
  let current = null, seq = 0, renderT = 0, saveT = 0, first = true;
  async function render() {
    const my = ++seq, o = qrValue(st), I = INKS[st.ink];
    capEl.textContent = captionOf(st);
    capInput.placeholder = KINDS.find(k => k.id === st.kind).caption;
    const left = $('[data-left]'); if (left) left.textContent = MAX_TEXT - st.text.length;
    if (o.error) return showErr(o.error);
    let svg;
    try { svg = await qrSVG(o.value, { ecc: 'M', margin: 0, dark: I.dark, light: I.light, size: 512 }); }
    catch (e) { return showErr('That is too much for one code. Make it a little shorter.'); }
    if (my !== seq) return;
    current = { ...o, svg };
    err.hidden = true; qp.classList.remove('is-error');
    code.innerHTML = svg;
    code.setAttribute('aria-label', `QR code. ${o.opens}.`);
    opensEl.textContent = o.opens;
    dlBtn.disabled = false; copyBtn.disabled = false;
    if (!first && !ctx.reduceMotion) { qp.classList.remove('is-swap'); void qp.offsetWidth; qp.classList.add('is-swap'); }
    first = false;
  }
  function showErr(msg) {
    current = null; qp.classList.add('is-error'); err.hidden = false; err.querySelector('p').textContent = msg;
    opensEl.textContent = msg; code.setAttribute('aria-label', 'No QR code yet'); dlBtn.disabled = true; copyBtn.disabled = true;
  }
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => store.set('qr-state', st), 400); };
  const soon = () => { clearTimeout(renderT); renderT = setTimeout(render, 140); persist(); };
  ctx.onCleanup(() => { clearTimeout(renderT); clearTimeout(saveT); seq++; });

  root.addEventListener('input', e => { const k = e.target.dataset?.k; if (!k) return; st[k] = e.target.value; soon(); }, { signal: ctx.signal });
  wireTabs($('.qr-tabs'), { onChange(tab) { st.kind = tab.id.replace('qr-t-', ''); render(); persist(); } });

  const inkChips = [...root.querySelectorAll('.chip[data-ink]')];
  function pickInk(chip) {
    st.ink = chip.dataset.ink; qp.dataset.ink = st.ink;
    inkChips.forEach(c => { const on = c === chip; c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; });
    render(); persist();
  }
  inkChips.forEach((c, i) => {
    c.addEventListener('click', () => pickInk(c), { signal: ctx.signal });
    c.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const n = inkChips[(i + d + inkChips.length) % inkChips.length]; n.focus(); pickInk(n);
    }, { signal: ctx.signal });
  });

  /* ---------------------------------------------------------------- downloads (item 140) */
  dlBtn.addEventListener('click', () => {
    if (!current) return;
    const snap = { ...st }, val = current.value, I = INKS[snap.ink], name = `${slug(B.name)}-qr-${snap.kind}`;
    const kindLabel = KINDS.find(k => k.id === snap.kind).label;
    openDownloadSheet({
      title: `QR code · ${kindLabel}`, subtitle: current.opens,
      thumb: { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(current.svg), alt: 'The QR code' },
      formats: [
        { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', filename: `${name}.png`, make: () => qrPNG(val, { size: 1024, ecc: 'M', margin: 4, dark: I.dark, light: I.light }) },
        { id: 'svg', label: 'SVG', ext: 'svg', mime: 'image/svg+xml', filename: `${name}.svg`, make: () => qrSVG(val, { ecc: 'M', margin: 4, dark: I.dark, light: I.light, size: 1024 }) },
        { id: 'pdf', label: 'PDF sign', ext: 'pdf', mime: 'application/pdf', filename: `${name}-sign.pdf`, make: () => qrSignPDF(val, snap) },
      ], defaultFormat: 'png',
      note: 'PNG for WhatsApp and posts. SVG stays sharp at any size. The PDF is a sign you can print.',
    });
  }, { signal: ctx.signal });
  copyBtn.addEventListener('click', async () => {
    if (!current) return;
    try { await navigator.clipboard.writeText(current.value); toast('Copied', { tone: 'success' }); }
    catch (e) { toast(current.value, { icon: 'info', duration: 6000 }); }
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- first render + the one orchestrated moment */
  await render();
  if (ctx.reduceMotion) qp.classList.remove('is-pre');
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelector('.qr-hero').classList.add('is-in');
    if (ctx.reduceMotion) return;
    qp.classList.remove('is-pre'); qp.classList.add('is-in');
    const t = setTimeout(() => qp.classList.remove('is-in'), 1800); ctx.onCleanup(() => clearTimeout(t));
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
