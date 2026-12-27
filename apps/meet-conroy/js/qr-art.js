// Meet Conroy · the QR designer engine (CHANGES 3). Owned by the tools builder. Used by #qr (the studio), #card (the QR
// on the front of the card), #tools and, lazily, any screen that shows a QR (Storefront payment links).
//
//   const art = await import('../qr-art.js');                       // lazy; fall back to downloads.qrSVG if it fails
//   art.DEFAULT_STYLE                                                // the classic starting style (frozen)
//   art.loadSavedStyle(businessId?)                                  // the person's saved design for a business (default:
//                                                                    //   the active one), else its starting style (brand tint)
//   art.saveStyle(style, businessId?)                                // → true if it was kept on this device
//   await art.renderQR({ text, style, size = 1024, format = 'svg' }) // 'svg' → string · 'canvas' → HTMLCanvasElement
//                                                                    // 'png' → Blob · 'pdf' → Blob (a printable A4 sign)
//   await art.scanCheck(src, { expect, background, sizes, robust })  // → { ok, text, robust } straight-on decode at its own
//                                                                    //   size (≤ 1024) AND at 640 px (jsQR via js/qr-loader.js)
//   art.payload(kind, fields)                                        // what a code holds: link, whatsapp, text, phone, email,
//                                                                    //   wifi, contact, payment → { value, opens, error }
//   art.surprise(style?, biz?)  art.presets(biz?)  art.normalizeStyle(s)  art.glyph(group, id, frame?)  art.cta(kind)
//   art.EYE_COMPAT · art.ballFits(frame, ball) · art.fitBall(frame, ball)   which eye centres scan in which eye frame
//   art.scanFixes(style)                                             "Make it scan": nearest designs to try, nearest first
//   await art.assertScans(src, { expect, background, sizes })        the exact file about to be saved must scan (throws
//                                                                    code 'unscannable' with a plain .userMessage)
//
// A style: { look: 'dark'|'light', dots, eyeFrame, eyeBall, dotColor, eyeColor, ballColor,
//   gradient: { type: 'none'|'linear'|'radial', color, angle }, bg, transparent, corner 0..1, margin (quiet zone, modules),
//   logo: { kind: 'none'|'monogram'|'emblem'|'image', src (data URL, read on the phone), text, size 0.12..0.24, plate },
//   frame: { kind: 'none'|'label'|'top'|'bubble'|'outline', text, color }, ecc: 'auto'|'L'|'M'|'Q'|'H' }.
// Error correction is H whenever there is a logo. The picture is always square (`size` × `size` px); a frame sits inside it.
// Everything is drawn from one scene (vector paths in module units), so the SVG, the PNG and the PDF are the same design.
import { loadQR, loadJsPDF, canvasToBlob } from './downloads.js';
import { scanQR, loadJsQR } from './qr-loader.js';
import { normHex, contrast, ensureContrast, mix, textOn, luminance, hexToOklch, oklchToHex } from './color.js';
import * as business from './business.js';
import { palette, docStyle } from './house-style.js';
import { t } from './i18n.js';
import { creditText, pdfCredit } from './credit.js';
import { hasStorefront } from './plans.js';

/* ------------------------------------------------------------------ the choices */
export const DOT_SHAPES = [
  { id: 'square', label: 'Square' }, { id: 'rounded', label: 'Soft' }, { id: 'dots', label: 'Dots' }, { id: 'diamond', label: 'Diamond' },
  { id: 'classy', label: 'Leaf' }, { id: 'bars', label: 'Bars' }, { id: 'stars', label: 'Stars' },
];
export const EYE_FRAMES = [
  { id: 'square', label: 'Square' }, { id: 'rounded', label: 'Soft' }, { id: 'circle', label: 'Circle' }, { id: 'leaf', label: 'Leaf' }, { id: 'bevel', label: 'Bevel' },
];
export const EYE_BALLS = [
  { id: 'square', label: 'Square' }, { id: 'rounded', label: 'Soft' }, { id: 'circle', label: 'Circle' }, { id: 'diamond', label: 'Sparkle' },
  { id: 'leaf', label: 'Leaf' }, { id: 'star', label: 'Star' },
];
export const FRAMES = [
  { id: 'none', label: 'No frame' }, { id: 'label', label: 'Label below' }, { id: 'top', label: 'Label above' }, { id: 'bubble', label: 'Bubble' }, { id: 'outline', label: 'Outline' },
];
export const LOGOS = [
  { id: 'none', label: 'No logo' }, { id: 'monogram', label: 'Monogram' }, { id: 'emblem', label: 'Conroy emblem' }, { id: 'image', label: 'Your picture' },
];
export const PLATES = [{ id: 'circle', label: 'Circle' }, { id: 'rounded', label: 'Rounded' }, { id: 'none', label: 'None' }];
export const SIZES = [512, 1024, 2048, 4096];

/**
 * Which eye centres scan inside each eye frame (the first is the frame's own match). A camera checks an eye along the
 * row, the column and both diagonals through its middle (dark : light : dark : light : dark = 1 : 1 : 3 : 1 : 1), so a
 * centre has to echo its frame's shape: a circle inside a square frame, or a square inside a circle, reads wrong on the
 * diagonals. Measured with jsQR over every dot shape × frame × centre × content type (tools/qa.js "QR stress"); the
 * studio greys out the other centres for a frame, and normalizeStyle() moves any other pair to the frame's own match.
 */
export const EYE_COMPAT = Object.freeze({
  square: Object.freeze(['square', 'rounded', 'diamond']),
  rounded: Object.freeze(['rounded', 'square', 'diamond', 'leaf']),
  circle: Object.freeze(['circle', 'rounded', 'star']),
  leaf: Object.freeze(['leaf', 'rounded']),
  bevel: Object.freeze(['rounded', 'circle', 'square']),
});
/** Does this eye centre scan inside this eye frame? */
export const ballFits = (frame, ball) => !!EYE_COMPAT[frame]?.includes(ball);
/** The centre to use with a frame: the one asked for if it fits, else the frame's own match. */
export const fitBall = (frame, ball) => (ballFits(frame, ball) ? ball : (EYE_COMPAT[frame] || EYE_COMPAT.rounded)[0]);
const ids = list => new Set(list.map(x => x.id));
const SET = { dots: ids(DOT_SHAPES), eyeFrame: ids(EYE_FRAMES), eyeBall: ids(EYE_BALLS), frame: ids(FRAMES), logo: ids(LOGOS), plate: ids(PLATES) };
const INK = '#16151C', GOLD_INK = '#8A5F2E', LOGO_BLACK = '#0C0D13';

const freeze = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') Object.freeze(v); }); return Object.freeze(o); };
/** The classic starting style: soft dots in ink on white, gold eye centres. */
export const DEFAULT_STYLE = freeze({
  v: 1, look: 'dark',
  dots: 'rounded', eyeFrame: 'rounded', eyeBall: 'rounded',
  dotColor: INK, eyeColor: INK, ballColor: GOLD_INK,
  gradient: { type: 'none', color: '#5E3F17', angle: 45 },
  bg: '#FFFFFF', transparent: false, corner: 0.5, margin: 3,
  logo: { kind: 'none', src: '', text: '', size: 0.2, plate: 'circle' },
  frame: { kind: 'none', text: '', color: INK },
  ecc: 'auto',
});

const clamp = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
const hex = (v, d) => normHex(v) || d;
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
/** A complete, valid style from anything (missing or broken fields take the default). */
export function normalizeStyle(s = {}) {
  const D = DEFAULT_STYLE, x = isObj(s) ? s : {};
  const g = isObj(x.gradient) ? x.gradient : {}, l = isObj(x.logo) ? x.logo : {}, f = isObj(x.frame) ? x.frame : {};
  return {
    v: 1, look: x.look === 'light' ? 'light' : 'dark',
    dots: SET.dots.has(x.dots) ? x.dots : D.dots, eyeFrame: SET.eyeFrame.has(x.eyeFrame) ? x.eyeFrame : D.eyeFrame,
    eyeBall: fitBall(SET.eyeFrame.has(x.eyeFrame) ? x.eyeFrame : D.eyeFrame, SET.eyeBall.has(x.eyeBall) ? x.eyeBall : D.eyeBall),
    dotColor: hex(x.dotColor, D.dotColor), eyeColor: hex(x.eyeColor, hex(x.dotColor, D.eyeColor)), ballColor: hex(x.ballColor, hex(x.eyeColor, D.ballColor)),
    gradient: { type: ['linear', 'radial'].includes(g.type) ? g.type : 'none', color: hex(g.color, D.gradient.color), angle: clamp(g.angle, 0, 360, 45) },
    bg: hex(x.bg, D.bg), transparent: !!x.transparent, corner: clamp(x.corner, 0, 1, D.corner), margin: Math.round(clamp(x.margin, 0, 8, D.margin)),
    logo: { kind: SET.logo.has(l.kind) ? l.kind : 'none', src: typeof l.src === 'string' && l.src.startsWith('data:image/') ? l.src : '',
      text: String(l.text || '').replace(/\s+/g, '').slice(0, 3).toUpperCase(), size: clamp(l.size, 0.12, 0.24, D.logo.size), plate: SET.plate.has(l.plate) ? l.plate : D.logo.plate },
    frame: { kind: SET.frame.has(f.kind) ? f.kind : 'none', text: String(f.text || '').slice(0, 40), color: hex(f.color, hex(x.eyeColor, D.frame.color)) },
    ecc: ['L', 'M', 'Q', 'H'].includes(x.ecc) ? x.ecc : 'auto',
  };
}
const eccFor = st => (st.ecc !== 'auto' ? st.ecc : st.logo.kind !== 'none' ? 'H' : ['dots', 'stars', 'diamond', 'bars'].includes(st.dots) ? 'Q' : 'M');

/* ------------------------------------------------------------------ saved designs (per business, on this device) */
const keyFor = id => `mc-qr-style-${id || 'sample'}`;
const bizId = id => { try { return id || business.activeId(); } catch (e) { return 'sample'; } };
/** A starting style tinted with a business's brand colour (the sample salon keeps the classic ink and gold). */
export function brandStyle(biz) {
  let b = biz; try { b = b || business.active(); } catch (e) { b = null; }
  if (!b || b.sample || b.blank) return normalizeStyle(DEFAULT_STYLE);
  const p = palette(b), bg = p.light;
  const deep = ensureContrast(p.deep, bg, 8), brand = ensureContrast(p.brand, bg, 4.5);
  return normalizeStyle({ ...DEFAULT_STYLE, dotColor: deep, eyeColor: brand, ballColor: deep, bg, frame: { kind: 'none', text: '', color: brand } });
}
/** The design the person saved for a business (default: the active one), or its starting style. */
export function loadSavedStyle(businessId) {
  const id = bizId(businessId);
  try { const v = JSON.parse(localStorage.getItem(keyFor(id)) || 'null'); if (isObj(v)) return normalizeStyle(v); } catch (e) {}
  let b = null; try { b = business.get(id); } catch (e) {}
  return brandStyle(b || undefined);
}
/** Keep a design for a business. A picture that does not fit on the device is dropped (the rest is kept). → boolean */
export function saveStyle(style, businessId) {
  const id = bizId(businessId), st = normalizeStyle(style);
  try { localStorage.setItem(keyFor(id), JSON.stringify(st)); return true; }
  catch (e) {
    try { localStorage.setItem(keyFor(id), JSON.stringify({ ...st, logo: { ...st.logo, src: '', kind: st.logo.kind === 'image' ? 'monogram' : st.logo.kind } })); } catch (_) {}
    return false;
  }
}

/* ------------------------------------------------------------------ what the code holds */
export const CONTENT = [
  { id: 'link', label: 'Link', cta: 'Scan to visit' },
  { id: 'whatsapp', label: 'WhatsApp', cta: 'Scan to chat' },
  { id: 'text', label: 'Text', cta: 'Scan me' },
  { id: 'phone', label: 'Phone', cta: 'Scan to call' },
  { id: 'email', label: 'Email', cta: 'Scan to email' },
  { id: 'wifi', label: 'Wi-Fi', cta: 'Scan for Wi-Fi' },
  { id: 'contact', label: 'Contact', cta: 'Scan to save my number' },
  { id: 'payment', label: 'Payment', cta: 'Scan to pay' },
];
/** The call to action that suits a content type. */
export const cta = kind => {
  const m = { link: t('Scan to visit'), whatsapp: t('Scan to chat'), text: t('Scan me'), phone: t('Scan to call'), email: t('Scan to email'),
    wifi: t('Scan for Wi-Fi'), contact: t('Scan to save my number'), payment: t('Scan to pay') };
  return m[kind] || m.text;
};
/** Phone digits for wa.me / tel: (a Jamaican 7- or 10-digit number gets its 1 876). */
export function phoneDigits(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.length === 7) d = '1876' + d; else if (d.length === 10 && /^(876|658)/.test(d)) d = '1' + d;
  return d;
}
export const prettyPhone = d => (d.length === 11 && d[0] === '1' ? `+1 ${d.slice(1, 4)}-${d.slice(4, 7)}-${d.slice(7)}` : `+${d}`);
const vEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const wEsc = s => String(s || '').replace(/([\\;,:"])/g, '\\$1');
const trim = s => String(s ?? '').trim();
const url = v => { let s = trim(v); if (s && !/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s; return s; };
const host = v => v.replace(/^https?:\/\//i, '').replace(/\/$/, '');
/** A compact vCard 3.0 (keeps the code small enough to scan easily). */
export function contactCard({ name, org, title, phone, email, website } = {}) {
  const L = ['BEGIN:VCARD', 'VERSION:3.0'];
  const nm = trim(name) || trim(org);
  L.push(`N:${vEsc(nm)};;;;`, `FN:${vEsc(nm)}`);
  if (trim(org) && trim(org) !== nm) L.push(`ORG:${vEsc(org)}`);
  if (trim(title)) L.push(`TITLE:${vEsc(title)}`);
  const d = phoneDigits(phone); if (d.length >= 7) L.push(`TEL;TYPE=CELL:+${d}`);
  if (trim(email)) L.push(`EMAIL:${trim(email)}`);
  if (trim(website)) L.push(`URL:${url(website)}`);
  L.push('END:VCARD');
  return L.join('\n');
}
/**
 * What a code holds for each content type, and a plain line saying what it opens. → { value, opens, error }
 * fields: link {link} · whatsapp {wa, msg} · text {text} · phone {phone} · email {email, subject, body} ·
 *         wifi {ssid, pass, sec: 'WPA'|'WEP'|'nopass'} · contact {name, org, title, phone, email, website} · payment {pay}
 */
export function payload(kind, f = {}) {
  switch (kind) {
    case 'link': {
      const v = url(f.link); if (!v) return { error: t('Type a link first, like your website.') };
      return { value: v, opens: t('Opens {site}', { site: host(v) }) };
    }
    case 'whatsapp': {
      const d = phoneDigits(f.wa); if (d.length < 8 || d.length > 15) return { error: t('Type a WhatsApp number, like 876-555-0142.') };
      const msg = trim(f.msg);
      return { value: `https://wa.me/${d}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`, opens: msg ? t('Opens a WhatsApp chat with {phone}, message ready', { phone: prettyPhone(d) }) : t('Opens a WhatsApp chat with {phone}', { phone: prettyPhone(d) }) };
    }
    case 'phone': {
      const d = phoneDigits(f.phone); if (d.length < 7 || d.length > 15) return { error: t('Type a phone number, like 876-555-0142.') };
      return { value: `tel:+${d}`, opens: t('Calls {phone}', { phone: prettyPhone(d) }) };
    }
    case 'email': {
      const e = trim(f.email); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: t('Type an email address, like you@example.com.') };
      const q = [trim(f.subject) && `subject=${encodeURIComponent(trim(f.subject))}`, trim(f.body) && `body=${encodeURIComponent(trim(f.body))}`].filter(Boolean).join('&');
      return { value: `mailto:${e}${q ? '?' + q : ''}`, opens: t('Starts an email to {email}', { email: e }) };
    }
    case 'wifi': {
      const ssid = trim(f.ssid); if (!ssid) return { error: t('Type your Wi-Fi network name first.') };
      const sec = ['WPA', 'WEP', 'nopass'].includes(f.sec) ? f.sec : 'WPA', pass = String(f.pass || '');
      if (sec !== 'nopass' && !pass) return { error: t('Type the Wi-Fi password, or choose No password.') };
      return { value: `WIFI:T:${sec};S:${wEsc(ssid)};${sec !== 'nopass' ? `P:${wEsc(pass)};` : ''};`, opens: t('Joins the Wi-Fi network {name}', { name: ssid }) };
    }
    case 'contact': {
      if (!trim(f.name) && !trim(f.org)) return { error: t('Type a name for the contact card.') };
      if (!trim(f.phone) && !trim(f.email) && !trim(f.website)) return { error: t('Add a phone number, an email or a website.') };
      return { value: contactCard(f), opens: t('Saves {name} to their contacts', { name: trim(f.name) || trim(f.org) }) };
    }
    case 'payment': {
      // a CRM-only business has no Storefront (the owner, 23 December 2026)
      const v = url(f.pay); if (!v) return { error: hasStorefront(business.active()) ? t('Paste a payment link first. You can make one in your Storefront.') : t('Paste a payment link first.') };
      return { value: v, opens: t('Opens the payment page at {site}', { site: host(v).split('/')[0] }) };
    }
    default: {
      const v = trim(f.text); if (!v) return { error: t('Type some text for the code.') };
      return { value: v, opens: t('Shows this text on their phone') };
    }
  }
}

/* ------------------------------------------------------------------ the QR matrix (qrcode-generator, UTF-8 bytes) */
const mcache = new Map();
async function matrix(text, ecc) {
  const key = `${ecc}|${text}`;
  if (mcache.has(key)) return mcache.get(key);
  const qrcode = await loadQR();
  const bytes = new TextEncoder().encode(String(text));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  const q = qrcode(0, ecc);
  try { q.addData(bin, 'Byte'); q.make(); }
  catch (e) { const err = new Error('That is too much for one code. Make it a little shorter.'); err.code = 'too_long'; throw err; }
  const n = q.getModuleCount(), dark = new Uint8Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dark[r * n + c] = q.isDark(r, c) ? 1 : 0;
  const m = { n, dark, ecc };
  mcache.set(key, m); if (mcache.size > 24) mcache.delete(mcache.keys().next().value);
  return m;
}

/* ------------------------------------------------------------------ alignment patterns (kept solid so every style still scans) */
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
  [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94], [6, 26, 50, 74, 98],
  [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170]];
/** centres of the alignment patterns for an n × n code (none for version 1, and none where a finder sits) */
function alignCentres(n) {
  const v = (n - 17) / 4, pos = ALIGN[v - 1] || [], out = [];
  for (const r of pos) for (const c of pos) { if ((r < 9 && c < 9) || (r < 9 && c > n - 10) || (r > n - 10 && c < 9)) continue; out.push([r, c]); }
  return out;
}

/* ------------------------------------------------------------------ path geometry (module units) */
const F = v => +v.toFixed(3);
const rectP = (x, y, w, h) => `M${F(x)} ${F(y)}h${F(w)}v${F(h)}h${F(-w)}z`;
function rrP(x, y, w, h, [tl, tr, br, bl]) {
  const a = (r, ex, ey) => (r > 0 ? `A${F(r)} ${F(r)} 0 0 1 ${F(ex)} ${F(ey)}` : '');
  return `M${F(x + tl)} ${F(y)}H${F(x + w - tr)}${a(tr, x + w, y + tr)}V${F(y + h - br)}${a(br, x + w - br, y + h)}H${F(x + bl)}${a(bl, x, y + h - bl)}V${F(y + tl)}${a(tl, x + tl, y)}Z`;
}
/** the same rounded rect drawn the other way round (a hole under nonzero fill) */
function rrPrev(x, y, w, h, [tl, tr, br, bl]) {
  const a = (r, ex, ey) => (r > 0 ? `A${F(r)} ${F(r)} 0 0 0 ${F(ex)} ${F(ey)}` : '');
  return `M${F(x + tl)} ${F(y)}${a(tl, x, y + tl)}V${F(y + h - bl)}${a(bl, x + bl, y + h)}H${F(x + w - br)}${a(br, x + w, y + h - br)}V${F(y + tr)}${a(tr, x + w - tr, y)}Z`;
}
const circP = (cx, cy, r) => `M${F(cx - r)} ${F(cy)}a${F(r)} ${F(r)} 0 1 0 ${F(2 * r)} 0a${F(r)} ${F(r)} 0 1 0 ${F(-2 * r)} 0z`;
const circPrev = (cx, cy, r) => `M${F(cx - r)} ${F(cy)}a${F(r)} ${F(r)} 0 1 1 ${F(2 * r)} 0a${F(r)} ${F(r)} 0 1 1 ${F(-2 * r)} 0z`;
const diamondP = (cx, cy, r) => `M${F(cx)} ${F(cy - r)}L${F(cx + r)} ${F(cy)}L${F(cx)} ${F(cy + r)}L${F(cx - r)} ${F(cy)}Z`;
function starP(cx, cy, R, a) {   // a four-point sparkle; a = how full its waist is
  return `M${F(cx)} ${F(cy - R)}Q${F(cx + a)} ${F(cy - a)} ${F(cx + R)} ${F(cy)}Q${F(cx + a)} ${F(cy + a)} ${F(cx)} ${F(cy + R)}Q${F(cx - a)} ${F(cy + a)} ${F(cx - R)} ${F(cy)}Q${F(cx - a)} ${F(cy - a)} ${F(cx)} ${F(cy - R)}Z`;
}
const octP = (x, y, s, c) => `M${F(x + c)} ${F(y)}H${F(x + s - c)}L${F(x + s)} ${F(y + c)}V${F(y + s - c)}L${F(x + s - c)} ${F(y + s)}H${F(x + c)}L${F(x)} ${F(y + s - c)}V${F(y + c)}Z`;
const octPrev = (x, y, s, c) => `M${F(x + c)} ${F(y)}L${F(x)} ${F(y + c)}V${F(y + s - c)}L${F(x + c)} ${F(y + s)}H${F(x + s - c)}L${F(x + s)} ${F(y + s - c)}V${F(y + c)}L${F(x + s - c)} ${F(y)}Z`;

/** The dots layer (finder eyes and the logo area left out). `at(r, c)` → dark? */
function dotsPath(shape, n, at, skip) {
  const on = (r, c) => r >= 0 && c >= 0 && r < n && c < n && at(r, c) && !skip(r, c);
  let d = '';
  if (shape === 'square') {
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (on(r, c)) { let e = c; while (e + 1 < n && on(r, e + 1)) e++; d += rectP(c, r, e - c + 1, 1); c = e + 1; } else c++; } }
    return d;
  }
  if (shape === 'bars') {
    for (let c = 0; c < n; c++) { let r = 0; while (r < n) { if (on(r, c)) { let e = r; while (e + 1 < n && on(e + 1, c)) e++; const len = e - r + 1; d += rrP(c + 0.08, r + 0.04, 0.84, len - 0.08, [0.42, 0.42, 0.42, 0.42]); r = e + 1; } else r++; } }
    return d;
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!on(r, c)) continue;
    const t = on(r - 1, c), b = on(r + 1, c), l = on(r, c - 1), rt = on(r, c + 1);
    switch (shape) {
      case 'rounded': d += rrP(c, r, 1, 1, [!t && !l ? 0.5 : 0, !t && !rt ? 0.5 : 0, !b && !rt ? 0.5 : 0, !b && !l ? 0.5 : 0]); break;
      case 'classy': d += rrP(c, r, 1, 1, [!t && !l ? 0.5 : 0, 0, !b && !rt ? 0.5 : 0, 0]); break;
      case 'dots': d += circP(c + 0.5, r + 0.5, 0.5); break;
      case 'diamond': d += diamondP(c + 0.5, r + 0.5, 0.62); break;
      case 'stars': d += starP(c + 0.5, r + 0.5, 0.7, 0.4); break;
      default: d += rectP(c, r, 1, 1);
    }
  }
  return d;
}
/** corner radii for a leaf, mirrored per eye (0 = top-left, 1 = top-right, 2 = bottom-left) */
const leaf = (i, R, r) => (i === 0 ? [R, r, R, r] : [r, R, r, R]);
function eyeFramePath(shape, x, y, i) {
  switch (shape) {
    case 'rounded': return rrP(x, y, 7, 7, [2.2, 2.2, 2.2, 2.2]) + rrPrev(x + 1, y + 1, 5, 5, [1.3, 1.3, 1.3, 1.3]);
    case 'circle': return circP(x + 3.5, y + 3.5, 3.5) + circPrev(x + 3.5, y + 3.5, 2.5);
    case 'leaf': return rrP(x, y, 7, 7, leaf(i, 3.1, 0.4)) + rrPrev(x + 1, y + 1, 5, 5, leaf(i, 2.1, 0.2));
    case 'bevel': return octP(x, y, 7, 1.9) + octPrev(x + 1, y + 1, 5, 1.2);
    default: return rectP(x, y, 7, 7) + `M${x + 1} ${y + 1}v5h5v-5z`;
  }
}
/*
 * The eye centre, drawn to echo its frame (see EYE_COMPAT). Along the row and the column it is exactly 3 modules wide
 * (it never reaches into the light ring); along the diagonals it follows the frame's own inner corner, scaled to 3/5.
 * Between those lines the shape has its character (soft corners, a sparkle, a leaf, a star).
 */
function polyP(cx, cy, pts) { return pts.map(([px, py], k) => `${k ? 'L' : 'M'}${F(cx + px)} ${F(cy + py)}`).join('') + 'Z'; }
/** a four-point sparkle whose points sit on the diagonals (D from the middle), its sides curving in to A on the axes */
function sparkleP(cx, cy, D, A) {
  const p = D / Math.SQRT2, P = [[p, -p], [p, p], [-p, p], [-p, -p]], M = [[A, 0], [0, A], [-A, 0], [0, -A]];
  let d = `M${F(cx - p)} ${F(cy - p)}`;
  for (let k = 0; k < 4; k++) {
    const s = P[(k + 3) % 4], e = P[k], m = M[(k + 3) % 4];
    d += `Q${F(cx + 2 * m[0] - (s[0] + e[0]) / 2)} ${F(cy + 2 * m[1] - (s[1] + e[1]) / 2)} ${F(cx + e[0])} ${F(cy + e[1])}`;
  }
  return d + 'Z';
}
/** an eight-lobed star for the circle frame: round tips (radius R) on the row, column and diagonals, a waist between */
function starRoundP(cx, cy, R = 1.5, waist = 0.62) {
  const pts = [], N = 128, tip = 7 * Math.PI / 180, step = Math.PI / 4;
  for (let k = 0; k < N; k++) {
    const th = k / N * 2 * Math.PI, d = Math.abs(th - Math.round(th / step) * step);
    const r = d <= tip ? R : R + (R * waist - R) * Math.min(1, (d - tip) / (step / 2 - tip)) ** 1.2;
    pts.push([r * Math.cos(th), r * Math.sin(th)]);
  }
  return polyP(cx, cy, pts);
}
const leafBall = (x, y, i, R, r) => rrP(x + 2, y + 2, 3, 3, leaf(i, R, r));
function eyeBallPath(shape, x, y, i, frame = 'rounded') {
  const cx = x + 3.5, cy = y + 3.5, b = fitBall(frame, shape);
  const rr = r => rrP(x + 2, y + 2, 3, 3, [r, r, r, r]);
  switch (frame) {
    case 'square': return b === 'rounded' ? rr(0.45) : b === 'diamond' ? sparkleP(cx, cy, 1.9, 1.35) : rectP(x + 2, y + 2, 3, 3);
    case 'circle': return b === 'rounded' ? rr(0.9) : b === 'star' ? starRoundP(cx, cy) : circP(cx, cy, 1.5);
    case 'leaf': return b === 'rounded' ? rr(0.78) : leafBall(x, y, i, 1.26, 0.12);
    case 'bevel': return b === 'circle' ? circP(cx, cy, 1.5) : b === 'square' ? octP(x + 2, y + 2, 3, 0.72) : rr(0.78);
    default: return b === 'square' ? rr(0.4) : b === 'diamond' ? sparkleP(cx, cy, 1.9, 1.35) : b === 'leaf' ? leafBall(x, y, i, 1.2, 0.45) : rr(0.78);
  }
}

/** An alignment pattern (5 × 5) drawn solid, softened to match the eyes. */
function alignPath(eye, x, y) {
  if (eye === 'square' || eye === 'bevel') return rectP(x, y, 5, 5) + rrPrev(x + 1, y + 1, 3, 3, [0, 0, 0, 0]) + rectP(x + 2, y + 2, 1, 1);
  return rrP(x, y, 5, 5, [1.4, 1.4, 1.4, 1.4]) + rrPrev(x + 1, y + 1, 3, 3, [0.7, 0.7, 0.7, 0.7]) + rrP(x + 2, y + 2, 1, 1, [0.25, 0.25, 0.25, 0.25]);
}

/** A small option glyph (SVG, currentColor) for a shape picker: group 'dots' | 'eyeFrame' | 'eyeBall' | 'frame' */
export function glyph(group, id, frame = 'rounded') {
  if (group === 'dots') {
    const P = [[1, 1, 0, 1, 1], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 0, 1, 1], [0, 1, 1, 1, 0]];
    return `<svg viewBox="-0.5 -0.5 6 6" width="28" height="28" aria-hidden="true" focusable="false"><path fill="currentColor" d="${dotsPath(id, 5, (r, c) => P[r][c], () => false)}"/></svg>`;
  }
  if (group === 'eyeFrame' || group === 'eyeBall') {
    const fr = group === 'eyeFrame' ? id : 'square', bl = group === 'eyeBall' ? id : 'square';
    const dim = group === 'eyeFrame' ? '' : ' opacity=".38"', dimB = group === 'eyeBall' ? '' : ' opacity=".38"';
    // a frame is shown around its own centre; a centre is shown inside the frame it will be drawn in (it echoes that frame)
    const fr2 = group === 'eyeFrame' ? id : frame, bl2 = group === 'eyeFrame' ? EYE_COMPAT[id][0] : fitBall(fr2, bl);
    return `<svg viewBox="-0.6 -0.6 8.2 8.2" width="28" height="28" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd"${dim} d="${eyeFramePath(fr2, 0, 0, 0)}"/><path fill="currentColor"${dimB} d="${eyeBallPath(bl2, 0, 0, 0, fr2)}"/></svg>`;
  }
  if (group === 'frame') {
    const q = '<rect x="9" y="6" width="14" height="14" rx="2" fill="currentColor" opacity=".38"/>';
    const body = {
      none: '<rect x="6" y="6" width="20" height="20" rx="3" fill="currentColor" opacity=".38"/>',
      label: `<rect x="5" y="2" width="22" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5" y="22" width="22" height="8" rx="3" fill="currentColor"/>${q}`,
      top: `<rect x="5" y="2" width="22" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5" y="2" width="22" height="8" rx="3" fill="currentColor"/><rect x="9" y="12" width="14" height="14" rx="2" fill="currentColor" opacity=".38"/>`,
      bubble: `${q}<path d="M7 24h18a3 3 0 0 1 0 6H7a3 3 0 0 1 0-6Z" fill="currentColor"/><path d="M14 24l2-2.5 2 2.5Z" fill="currentColor"/>`,
      outline: `<rect x="6.5" y="3.5" width="19" height="19" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/>${q.replace('y="6"', 'y="6"')}<rect x="10" y="26" width="12" height="2.4" rx="1.2" fill="currentColor"/>`,
    }[id] || '';
    return `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">${body}</svg>`;
  }
  return '';
}

/* ------------------------------------------------------------------ images (the emblem, the person's picture) */
const imgCache = new Map();
function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise(res => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
  imgCache.set(src, p); if (imgCache.size > 12) imgCache.delete(imgCache.keys().next().value);
  return p;
}
let emblemP = null;
/** The Conroy emblem as a data URL (so a downloaded SVG carries it inside). */
function emblemURL() {
  if (!emblemP) emblemP = (async () => {
    try {
      const r = await fetch(new URL('../assets/brand/emblem-512.webp', import.meta.url).href);
      const b = await r.blob();
      return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
    } catch (e) { emblemP = null; return ''; }
  })();
  return emblemP;
}
/** Read a picture from the phone (never uploaded) → a square-safe PNG data URL, at most `max` px on its longest side. */
export async function readPicture(file, { max = 360 } = {}) {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('That file is not a picture.');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/png');
}

/* ------------------------------------------------------------------ text measuring (frame labels) */
let mctx = null;
function measure(text, family, weight, px, trackEm) {
  try {
    mctx = mctx || document.createElement('canvas').getContext('2d');
    mctx.font = `${weight} 100px ${family}`;
    return mctx.measureText(text).width / 100 * px + trackEm * px * Math.max(0, [...text].length - 1);
  } catch (e) { return [...text].length * px * 0.62; }
}
const SANS = '"Manrope", "Helvetica Neue", Arial, sans-serif', SERIF = '"Cinzel", "Times New Roman", Georgia, serif';

/* ------------------------------------------------------------------ the scene: one design, drawn as SVG or on a canvas */
/**
 * → { S, ops } where ops are drawn in order. Op kinds:
 *   { t:'shape', d, fill, rule?, stroke?, sw?, tr? }   (tr: { x, y, k } module space → px)
 *   { t:'image', src, img, x, y, w, h, clip?: { d }, tr }
 *   { t:'text', text, x, y, px, family, weight, fill, track (em) }   (px space, centred)
 * fill: a hex, or { type:'linear', x1, y1, x2, y2, stops } / { type:'radial', cx, cy, r, stops } in the op's own space.
 */
async function scene({ text, style, size = 1024, label }) {
  const st = normalizeStyle(style), S = Math.round(clamp(size, 32, 4096, 1024));
  const M = await matrix(text, eccFor(st));
  const n = M.n, m = st.margin, total = n + 2 * m;
  const ops = [];
  const light = st.look === 'light';
  const paperBehind = st.transparent ? (light ? LOGO_BLACK : '#FFFFFF') : st.bg;
  const fr = st.frame, cap = String(label || fr.text || 'Scan me').toUpperCase();
  const fc = fr.color, onFrame = textOn(fc);

  /* frame layout (px) → the code panel { x, y, s } */
  let px = 0, py = 0, ps = S;
  const R = s => st.corner * 0.12 * s;                     // corner radius for a box of side s
  if (fr.kind === 'label' || fr.kind === 'top') {
    const t = 0.036 * S, bh = 0.165 * S; ps = S - t - bh;
    const w = ps + 2 * t, x0 = (S - w) / 2, rf = Math.max(R(S), 0.02 * S);
    ops.push({ t: 'shape', d: rrP(x0, 0, w, S, [rf, rf, rf, rf]), fill: fc });
    px = x0 + t; py = fr.kind === 'label' ? t : bh;
    const ly = fr.kind === 'label' ? t + ps + bh / 2 : bh / 2;
    ops.push(labelOp(cap, S / 2, ly, w - 0.12 * S, 0.074 * S, onFrame));
    const rp = Math.max(0, rf - t * 0.6);
    if (!st.transparent) ops.push({ t: 'shape', d: rrP(px, py, ps, ps, [rp, rp, rp, rp]), fill: st.bg });
    else ops.push({ t: 'shape', d: rrP(px, py, ps, ps, [rp, rp, rp, rp]), fill: paperBehind });   // a framed code needs a ground inside the frame
  } else if (fr.kind === 'bubble') {
    ps = 0.79 * S; px = (S - ps) / 2; py = 0.005 * S;
    const r = R(ps);
    if (!st.transparent) ops.push({ t: 'shape', d: rrP(px, py, ps, ps, [r, r, r, r]), fill: st.bg });
    const by = py + ps + 0.05 * S, bh = 0.135 * S, bw = ps, bx = px;
    ops.push({ t: 'shape', d: rrP(bx, by, bw, bh, [bh / 2, bh / 2, bh / 2, bh / 2]) + `M${F(S / 2 - 0.04 * S)} ${F(by + 1)}L${F(S / 2)} ${F(by - 0.034 * S)}L${F(S / 2 + 0.04 * S)} ${F(by + 1)}Z`, fill: fc });
    ops.push(labelOp(cap, S / 2, by + bh / 2, bw - 0.1 * S, 0.068 * S, onFrame));
  } else if (fr.kind === 'outline') {
    const r = Math.max(R(S), 0.02 * S);
    if (!st.transparent) ops.push({ t: 'shape', d: rrP(0, 0, S, S, [r, r, r, r]), fill: st.bg });
    const pad = 0.045 * S; ps = S - 0.2 * S - pad * 2 + 0.04 * S; px = (S - ps) / 2; py = pad;
    const ob = 0.018 * S, sw = Math.max(1, 0.01 * S), ro = Math.max(0, R(ps) + ob);
    ops.push({ t: 'shape', d: rrP(px - ob, py - ob, ps + 2 * ob, ps + 2 * ob, [ro, ro, ro, ro]), fill: 'none', stroke: fc, sw });
    const lc = ensureContrast(fc, paperBehind, 4.5);
    ops.push(labelOp(cap, S / 2, py + ps + ob + (S - (py + ps + ob)) / 2, ps, 0.07 * S, lc));
  } else {
    const r = R(S);
    if (!st.transparent) ops.push({ t: 'shape', d: rrP(0, 0, S, S, [r, r, r, r]), fill: st.bg });
  }

  /* the code inside the panel */
  const k = ps / total, tr = { x: px + m * k, y: py + m * k, k };
  const eyes = [[0, 0], [n - 7, 0], [0, n - 7]];
  const inEye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const L = st.logo, hasLogo = L.kind !== 'none' && (L.kind !== 'image' || L.src);
  const lm = n * L.size, cc = n / 2, pp = L.plate === 'none' ? lm + 0.5 : lm + 1.1;
  const inLogo = !hasLogo ? () => false : L.plate === 'circle'
    ? (r, c) => Math.hypot(c + 0.5 - cc, r + 0.5 - cc) <= pp / 2 + 0.3
    : (r, c) => Math.abs(c + 0.5 - cc) <= pp / 2 + 0.15 && Math.abs(r + 0.5 - cc) <= pp / 2 + 0.15;
  const at = (r, c) => M.dark[r * n + c] === 1;
  let dotFill = st.dotColor;
  if (st.gradient.type === 'linear') {
    const a = st.gradient.angle * Math.PI / 180, h = n / 2, dx = Math.cos(a) * h, dy = Math.sin(a) * h;
    dotFill = { type: 'linear', x1: h - dx, y1: h - dy, x2: h + dx, y2: h + dy, stops: [[0, st.dotColor], [1, st.gradient.color]] };
  } else if (st.gradient.type === 'radial') dotFill = { type: 'radial', cx: n / 2, cy: n / 2, r: n * 0.72, stops: [[0, st.dotColor], [1, st.gradient.color]] };
  const al = alignCentres(n), inAlign = (r, c) => al.some(([ar, ac]) => Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2);
  const alignD = al.filter(([r, c]) => !inLogo(r, c)).map(([r, c]) => alignPath(st.eyeFrame, c - 2, r - 2)).join('');
  ops.push({ t: 'shape', d: dotsPath(st.dots, n, at, (r, c) => inEye(r, c) || inLogo(r, c) || inAlign(r, c)) + alignD, fill: dotFill, tr });
  ops.push({ t: 'shape', d: eyes.map(([x, y], i) => eyeFramePath(st.eyeFrame, x, y, i)).join(''), fill: st.eyeColor, rule: 'evenodd', tr });
  ops.push({ t: 'shape', d: eyes.map(([x, y], i) => eyeBallPath(st.eyeBall, x, y, i, st.eyeFrame)).join(''), fill: st.ballColor, tr });

  /* the centre logo */
  if (hasLogo) {
    const plateFill = paperBehind;
    const half = pp / 2, lr = L.plate === 'rounded' ? pp * 0.24 : 0;
    if (L.plate === 'circle') ops.push({ t: 'shape', d: circP(cc, cc, half), fill: plateFill, tr });
    else if (L.plate === 'rounded') ops.push({ t: 'shape', d: rrP(cc - half, cc - half, pp, pp, [lr, lr, lr, lr]), fill: plateFill, tr });
    const box = lm, x0 = cc - box / 2;
    if (L.kind === 'monogram') {
      const mono = L.text || business.monogram((() => { try { return business.active().name; } catch (e) { return 'Meet Conroy'; } })());
      const ring = box / 2 - 0.15;
      ops.push({ t: 'shape', d: circP(cc, cc, ring) + circPrev(cc, cc, ring - Math.max(0.22, box * 0.045)), fill: st.eyeColor, tr });
      const fs = box * (mono.length > 2 ? 0.3 : mono.length > 1 ? 0.38 : 0.5) * k;
      ops.push({ t: 'text', text: mono, x: tr.x + cc * k, y: tr.y + cc * k, px: fs, family: SERIF, weight: 800, fill: st.dotColor, track: 0.02 });
    } else {
      const src = L.kind === 'emblem' ? await emblemURL() : L.src;
      const img = await loadImage(src);
      if (img) {
        const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, sc = Math.min(box / iw, box / ih);
        let w = iw * sc, h = ih * sc;
        let clip = null;
        if (L.kind === 'emblem' || L.plate === 'circle') {                   // fill the circle (cover), clip round
          const cs = Math.max(box / iw, box / ih); w = iw * cs; h = ih * cs;
          clip = { d: circP(cc, cc, box / 2) };
        } else if (L.plate === 'rounded') { const rr = box * 0.2; clip = { d: rrP(cc - w / 2, cc - h / 2, w, h, [rr, rr, rr, rr]) }; }
        ops.push({ t: 'image', src, img, x: cc - w / 2, y: cc - h / 2, w, h, clip, tr });
      }
      void x0;
    }
  }
  return { S, ops, n, ecc: M.ecc, st };

  function labelOp(textUp, cx, cy, maxW, want, fill) {
    const track = 0.12;
    let s = want; const wd = measure(textUp, SANS, 800, s, track);
    if (wd > maxW) s = Math.max(want * 0.45, s * maxW / wd);
    return { t: 'text', text: textUp, x: cx, y: cy, px: s, family: SANS, weight: 800, fill, track };
  }
}

/* ------------------------------------------------------------------ emit: SVG */
let uid = 0;
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function toSVG({ S, ops }) {
  const id = `qa${(++uid).toString(36)}`;
  let defs = '', body = '', gi = 0, ci = 0;
  const paint = f => {
    if (!f || typeof f === 'string') return f || 'none';
    const gid = `${id}g${gi++}`, stops = f.stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
    defs += f.type === 'radial'
      ? `<radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${F(f.cx)}" cy="${F(f.cy)}" r="${F(f.r)}">${stops}</radialGradient>`
      : `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${F(f.x1)}" y1="${F(f.y1)}" x2="${F(f.x2)}" y2="${F(f.y2)}">${stops}</linearGradient>`;
    return `url(#${gid})`;
  };
  for (const o of ops) {
    const g = o.tr ? `<g transform="translate(${F(o.tr.x)} ${F(o.tr.y)}) scale(${+o.tr.k.toFixed(5)})">` : '', ge = o.tr ? '</g>' : '';
    if (o.t === 'shape') {
      if (!o.d) continue;
      body += `${g}<path d="${o.d}" fill="${paint(o.fill)}"${o.rule ? ` fill-rule="${o.rule}"` : ''}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${F(o.sw)}"` : ''}/>${ge}`;
    } else if (o.t === 'image') {
      let cp = '';
      if (o.clip) { const cid = `${id}c${ci++}`; defs += `<clipPath id="${cid}"><path d="${o.clip.d}"/></clipPath>`; cp = ` clip-path="url(#${cid})"`; }
      body += `${g}<image href="${xmlEsc(o.src)}" x="${F(o.x)}" y="${F(o.y)}" width="${F(o.w)}" height="${F(o.h)}" preserveAspectRatio="xMidYMid slice"${cp}/>${ge}`;
    } else if (o.t === 'text') {
      body += `<text x="${F(o.x)}" y="${F(o.y)}" fill="${o.fill}" font-family="${xmlEsc(o.family)}" font-weight="${o.weight}" font-size="${F(o.px)}" letter-spacing="${F(o.track * o.px)}" text-anchor="middle" dominant-baseline="central">${xmlEsc(o.text)}</text>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
}

/* ------------------------------------------------------------------ emit: canvas */
async function fontsFor(ops) {
  const want = new Set();
  ops.forEach(o => { if (o.t === 'text') want.add(`${o.weight} 40px ${o.family.split(',')[0]}`); });
  try { await Promise.all([...want].map(f => document.fonts.load(f))); } catch (e) {}
}
async function toCanvas({ S, ops }, canvas) {
  await fontsFor(ops);
  const c = canvas || document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const paint = f => {
    if (!f || typeof f === 'string') return f;
    const gr = f.type === 'radial' ? g.createRadialGradient(f.cx, f.cy, 0, f.cx, f.cy, f.r) : g.createLinearGradient(f.x1, f.y1, f.x2, f.y2);
    f.stops.forEach(([o, col]) => gr.addColorStop(o, col)); return gr;
  };
  for (const o of ops) {
    g.save();
    if (o.tr) { g.translate(o.tr.x, o.tr.y); g.scale(o.tr.k, o.tr.k); }
    if (o.t === 'shape' && o.d) {
      const p = new Path2D(o.d);
      if (o.fill && o.fill !== 'none') { g.fillStyle = paint(o.fill); g.fill(p, o.rule === 'evenodd' ? 'evenodd' : 'nonzero'); }
      if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.sw; g.stroke(p); }
    } else if (o.t === 'image' && o.img) {
      if (o.clip) g.clip(new Path2D(o.clip.d));
      g.imageSmoothingQuality = 'high';
      g.drawImage(o.img, o.x, o.y, o.w, o.h);
    } else if (o.t === 'text') {
      g.fillStyle = o.fill; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${o.weight} ${o.px}px ${o.family}`;
      if ('letterSpacing' in g) { g.letterSpacing = `${o.track * o.px}px`; g.fillText(o.text, o.x + o.track * o.px / 2, o.y); }
      else g.fillText(o.text, o.x, o.y);
    }
    g.restore();
  }
  return c;
}

/* ------------------------------------------------------------------ emit: PDF (a printable A4 sign) */
async function toPDF({ text, style, label, pdf = {} }) {
  const st = normalizeStyle(style);
  const flat = { ...st, transparent: false };
  const png = await toCanvas(await scene({ text, style: flat, size: 1600, label }));
  // the picture that goes on the sign must scan straight on (the PDF is never saved otherwise)
  if (pdf.verify !== false) await assertScans(png, { expect: text, background: '#FFFFFF', sizes: [1600, 640] });
  const [jsPDF] = await Promise.all([loadJsPDF()]);
  let biz = null; try { biz = pdf.business || business.active(); } catch (e) {}
  const ds = docStyle(biz || undefined), C = ds.colors;
  const rgb = h => [1, 3, 5].map(i => parseInt(normHex(h).slice(i, i + 2), 16));
  const doc = new jsPDF({ unit: 'pt', format: pdf.format || 'a4', compress: true });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const name = String(pdf.name || biz?.name || 'Meet Conroy');
  const head = String(pdf.headline || label || st.frame.text || 'Scan me');
  doc.setProperties({ title: `${head} · ${name}`, subject: pdf.sample ? 'Sample · demo data' : 'QR code sign', creator: 'Meet Conroy' });
  const spaced = (t, y, cs) => doc.text(t, (W - doc.getTextWidth(t) - cs * ([...t].length - 1)) / 2, y, { charSpace: cs });
  doc.setFillColor(...rgb(C.brand)); doc.rect(0, 0, W, 12, 'F');
  doc.setFillColor(...rgb(C.gold)); doc.rect(0, 12, W, 2, 'F');
  doc.setFont('times', 'bold'); doc.setFontSize(18); doc.setTextColor(...rgb(C.ink));
  spaced(doc.splitTextToSize(name.toUpperCase(), W - 140)[0], 82, 2);
  doc.setDrawColor(...rgb(C.gold)); doc.setLineWidth(1.2); doc.line(W / 2 - 36, 98, W / 2 + 36, 98);
  doc.setFontSize(30); doc.setTextColor(...rgb(C.accentText));
  doc.splitTextToSize(head.toUpperCase(), W - 120).slice(0, 2).forEach((l, i) => spaced(l, 150 + i * 36, 1.2));
  const S = 350, x0 = (W - S) / 2, y0 = 214;
  doc.addImage(png.toDataURL('image/png'), 'PNG', x0, y0, S, S, undefined, 'FAST');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(...rgb(C.muted));
  doc.text(t('Point your phone camera at the code.'), W / 2, y0 + S + 40, { align: 'center' });
  // what it opens: one entry per line (e.g. [title · price, the link]), so a separator never dangles at a line end
  const opens = (Array.isArray(pdf.opens) ? pdf.opens : [pdf.opens]).filter(Boolean).map(String);
  if (opens.length) doc.text(opens.flatMap(l => doc.splitTextToSize(l, W - 140)).slice(0, 3), W / 2, y0 + S + 60, { align: 'center' });
  if (pdf.contact) { doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(...rgb(C.ink)); doc.text(String(pdf.contact), W / 2, H - 92, { align: 'center' }); }
  doc.setDrawColor(...rgb(C.line)); doc.setLineWidth(0.6); doc.line(60, H - 64, W - 60, H - 64);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...rgb(C.muted));
  // the ONE small credit, "Created by MeetConroy.si" with the name as a link (js/credit.js; the owner, 27 December 2026),
  // in the app's language like the sign's other words (doc.text prints every script; an Arabic credit still reads right to
  // left); a sample sign says so first, on the line above. credit: false leaves it off: the Storefront's sign for a
  // product the seller sells (js/views/store.js), which is the seller's own poster (plan v2 item 140)
  const credited = pdf.credit !== false;
  if (pdf.sample) doc.text(t('Sample · demo data'), W / 2, credited ? H - 46 : H - 44, { align: 'center' });
  if (credited) pdfCredit(doc, creditText(), W / 2, pdf.sample ? H - 33 : H - 44, { align: 'center', bold: true });
  return doc.output('blob');
}

/* ------------------------------------------------------------------ the public renderer */
/**
 * renderQR({ text, style, size = 1024, format = 'svg', label, pdf })
 *   format 'svg' → SVG markup (string) · 'canvas' → HTMLCanvasElement · 'png' → Blob · 'pdf' → Blob (A4 sign)
 *   label: the frame's words when style.frame.text is empty (e.g. the content type's call to action)
 *   pdf:   { name, headline, opens (a line, or an array of lines), contact, sample, business, format: 'a4'|'letter',
 *            credit (default true: "Created by MeetConroy.si" at the foot; false for a seller's own product poster),
 *            verify (default true: the picture on the sign is decoded first; an unscannable one throws code 'unscannable') }
 * Throws an Error with code 'too_long' when the text does not fit in one code.
 */
export async function renderQR({ text, style = DEFAULT_STYLE, size = 1024, format = 'svg', label, pdf } = {}) {
  const value = String(text ?? '');
  if (!value) throw new Error('Nothing to put in the code yet.');
  if (format === 'pdf') return toPDF({ text: value, style, label, pdf });
  const sc = await scene({ text: value, style, size, label });
  if (format === 'svg') return toSVG(sc);
  const c = await toCanvas(sc);
  if (format === 'canvas') return c;
  return canvasToBlob(c, 'image/png');
}

/**
 * Does it scan? Decodes a rendered code with jsQR STRAIGHT ON, with nothing in its favour: at its own size (capped at
 * 1024 px: a big export is checked as a camera sees it, scaled down) AND at 640 px. Both must give back exactly `expect`.
 * A code that only reads turned or blurred is not "Scans well" (it is the same picture the person downloads).
 *   src: a canvas, ImageBitmap, <img>, a PNG Blob, or an SVG string / SVG Blob (rasterised here)
 *   { robust: true } also tries it a little turned and soft (an extra grade, never the pass condition)
 * → { ok, text, robust }   (robust is null unless asked)
 */
export async function scanCheck(src, { expect, background = '#FFFFFF', sizes, robust = false } = {}) {
  try {
    const s = await toBitmap(src);
    const w0 = s.width || s.naturalWidth, h0 = s.height || s.naturalHeight; if (!w0 || !h0) return { ok: false, text: null, robust: null };
    const list = [...new Set((sizes || [Math.min(Math.max(w0, h0), 1024), 640]).map(n => Math.round(n)))];
    let text = null;
    for (const size of list) {
      const r = await scanQR(s, { size, background });
      if (r == null || (expect != null && r !== expect)) return { ok: false, text: r ?? text, robust: false };
      text = r;
    }
    return { ok: true, text, robust: robust ? await robustRead(s, { expect: expect ?? text, background }) : null };
  } catch (e) { return { ok: false, text: null, robust: null }; }
}
async function toBitmap(src) {
  if (typeof src === 'string' && /^\s*<svg/.test(src)) src = new Blob([src], { type: 'image/svg+xml' });
  if (typeof Blob !== 'undefined' && src instanceof Blob) {
    if (/svg/.test(src.type)) {                                 // createImageBitmap cannot read SVG: go through an <img>
      const u = URL.createObjectURL(src);
      try { const im = new Image(); im.decoding = 'async'; im.src = u; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(u), 0); }
    }
    return createImageBitmap(src);
  }
  return src;
}
/** a little turned, a little soft, a little small: does it still read? (all three) */
async function robustRead(s, { expect, background }) {
  const jsQR = await loadJsQR();
  const w0 = s.width || s.naturalWidth, h0 = s.height || s.naturalHeight;
  for (const [size, blur, turn] of [[520, 0, 8], [600, 1.2, 0], [360, 0, 0]]) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = background; g.fillRect(0, 0, size, size);
    if (blur) g.filter = `blur(${blur}px)`;
    const k = Math.min(size / w0, size / h0) * (turn ? 0.84 : 1);
    g.translate(size / 2, size / 2); if (turn) g.rotate(turn * Math.PI / 180);
    g.drawImage(s, -w0 * k / 2, -h0 * k / 2, w0 * k, h0 * k);
    const r = jsQR(g.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: 'attemptBoth' });
    if (!r || r.data !== expect) return false;
  }
  return true;
}
/**
 * Check the exact file a person is about to download. → resolves, or throws an Error with .code 'unscannable' and a
 * plain .userMessage. png: the PNG Blob · svg: the SVG markup · canvas: the picture placed in a PDF sign.
 */
export async function assertScans(src, { expect, background = '#FFFFFF', sizes } = {}) {
  const r = await scanCheck(src, { expect, background, sizes });
  if (r.ok) return r;
  const e = new Error('unscannable'); e.code = 'unscannable';
  e.userMessage = t('This design does not scan well yet, so it was not saved. Close this and tap "Make it scan".');
  throw e;
}

/* ------------------------------------------------------------------ tasteful choices (Studio style) */
const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length) % a.length];
const turn = (h, d) => { const o = hexToOklch(h); return oklchToHex({ l: o.l, c: Math.max(o.c, 0.05), h: (o.h + d + 360) % 360 }); };
/** Every colour kept scannable against the background (dark on light: dots dark enough; light on dark: dots light enough). */
export function keepScannable(style, min = 4) {
  const s = normalizeStyle(style), behind = s.transparent ? (s.look === 'light' ? LOGO_BLACK : '#FFFFFF') : s.bg;
  s.dotColor = ensureContrast(s.dotColor, behind, min);
  s.eyeColor = ensureContrast(s.eyeColor, behind, min);
  s.ballColor = ensureContrast(s.ballColor, behind, min);
  if (s.gradient.type !== 'none') s.gradient.color = ensureContrast(s.gradient.color, behind, min);
  return s;
}
/** The most contrasting foreground against the background (for a background colour circle's constrain). */
export function fgExtreme(style) {
  const s = normalizeStyle(style), list = [s.dotColor, s.eyeColor, s.ballColor, ...(s.gradient.type !== 'none' ? [s.gradient.color] : [])];
  return list.sort((a, b) => luminance(a) - luminance(b))[s.look === 'light' ? 0 : list.length - 1];
}
/** A fresh, tasteful combination from the business palette + gold (the logo (at most a fifth wide), words and quiet zone are kept). */
export function surprise(prev = DEFAULT_STYLE, biz, rnd = Math.random) {
  let b = biz; try { b = b || business.active(); } catch (e) { b = null; }
  const p = palette(b || undefined), cur = normalizeStyle(prev);
  const light = rnd() < 0.24;
  const s = { ...cur, look: light ? 'light' : 'dark', ecc: 'auto' };
  s.dots = pick(['rounded', 'rounded', 'dots', 'classy', 'diamond', 'bars', 'square', 'stars'], rnd);
  // each eye frame with its own, sturdiest centre (the star and the sparkle stay a person's own choice: with a frame
  // label and a logo they need the studio's scan check, which Surprise cannot know about in advance)
  s.eyeFrame = pick(['rounded', 'circle', 'leaf', 'bevel', 'square'], rnd);
  s.eyeBall = s.eyeFrame === 'bevel' ? 'square' : EYE_COMPAT[s.eyeFrame][0];   // bevel: its octagon centre
  if (!light) {
    const bg = pick(['#FFFFFF', p.light, '#FBF7EE', mix(p.brand, '#FFFFFF', 0.94)], rnd);
    const deep = ensureContrast(p.deep, bg, 9), brand = ensureContrast(p.brand, bg, 4.5), gold = ensureContrast(GOLD_INK, bg, 4.5);
    const partner = ensureContrast(turn(p.deep, pick([-55, 40, 160], rnd)), bg, 6);
    s.bg = bg; s.transparent = false;
    s.dotColor = pick([deep, deep, brand, INK], rnd);
    s.eyeColor = pick([deep, brand, gold, s.dotColor], rnd);
    s.ballColor = pick([gold, brand, s.eyeColor], rnd);
    s.gradient = rnd() < 0.42 ? { type: pick(['linear', 'linear', 'radial'], rnd), color: pick([brand, partner, gold], rnd), angle: pick([30, 45, 60, 120, 135], rnd) } : { ...cur.gradient, type: 'none' };
    if (s.gradient.type !== 'none' && s.gradient.color === s.dotColor) s.gradient.color = partner;
  } else {
    const bg = pick([LOGO_BLACK, ensureContrast(p.deep, '#FFFFFF', 14), '#101420'], rnd);
    const goldHi = ensureContrast('#E2B85E', bg, 6), cream = '#F5F3EE', brandHi = ensureContrast(p.brand, bg, 5.5);
    s.bg = bg; s.transparent = false;
    s.dotColor = pick([goldHi, cream, brandHi, goldHi], rnd);
    s.eyeColor = pick([goldHi, cream, brandHi], rnd);
    s.ballColor = pick(['#F3D58C', cream, goldHi], rnd);
    s.gradient = rnd() < 0.45 ? { type: pick(['linear', 'radial'], rnd), color: pick(['#F3D58C', ensureContrast('#B98443', bg, 4.5), brandHi], rnd), angle: pick([35, 45, 135], rnd) } : { ...cur.gradient, type: 'none' };
  }
  s.corner = pick([0.2, 0.45, 0.7, 1], rnd);
  s.margin = Math.max(2, cur.margin);
  if (rnd() < 0.4) s.frame = { ...cur.frame, kind: pick(['label', 'bubble', 'outline', 'top'], rnd), color: pick([s.eyeColor, s.dotColor, light ? '#E2B85E' : ensureContrast(p.brand, '#FFFFFF', 3)], rnd) };
  else s.frame = { ...cur.frame, kind: cur.frame.kind === 'none' ? 'none' : pick(['label', 'bubble', 'outline'], rnd) };
  // a frame with words makes the code itself smaller: then only full dots (the airy ones stay a person's own choice)
  if (['label', 'bubble', 'top'].includes(s.frame.kind) && ['dots', 'diamond', 'stars'].includes(s.dots)) s.dots = pick(['rounded', 'classy', 'square'], rnd);
  // their logo stays: at most a fifth wide, on a solid plate (house style: a picture straight on the dots can pass for an eye)
  if (s.logo.kind !== 'none') s.logo = { ...s.logo, size: Math.min(s.logo.size, 0.2), plate: s.logo.plate === 'none' && s.logo.kind !== 'monogram' ? 'circle' : s.logo.plate };
  return keepScannable(s, 4.5);
}
/**
 * "Make it scan": the nearest designs that should scan, nearest first. The studio decodes each in turn and keeps the
 * first that reads straight on. Each step changes a little more: stronger colours, a wider quiet zone and a smaller
 * logo → no gradient and fuller dots → the frame's own eye centre and soft eyes → the classic look (logo kept small).
 */
export function scanFixes(style) {
  const s0 = normalizeStyle(style), out = [];
  const a = keepScannable(s0, 7); a.margin = Math.max(3, a.margin);
  if (a.logo.kind !== 'none') a.logo = { ...a.logo, size: Math.min(a.logo.size, 0.16) };
  out.push(a);
  const sparse = ['dots', 'stars', 'diamond', 'bars'].includes(a.dots);
  out.push(normalizeStyle({ ...a, gradient: { ...a.gradient, type: 'none' }, dots: sparse ? (a.dots === 'bars' ? 'rounded' : 'classy') : a.dots }));
  out.push(normalizeStyle({ ...out[1], dots: 'rounded', eyeFrame: 'rounded', eyeBall: 'rounded', corner: Math.min(a.corner, 0.6) }));
  out.push(normalizeStyle({ ...keepScannable({ ...s0, dots: 'square', eyeFrame: 'square', eyeBall: 'square', gradient: { ...s0.gradient, type: 'none' },
    dotColor: s0.look === 'light' ? '#F5F3EE' : INK, eyeColor: s0.look === 'light' ? '#F5F3EE' : INK, ballColor: s0.look === 'light' ? '#F5F3EE' : INK,
    bg: s0.look === 'light' ? LOGO_BLACK : '#FFFFFF' }, 7), margin: Math.max(4, s0.margin), logo: { ...s0.logo, size: Math.min(s0.logo.size, 0.14) } }));
  return out;
}
/** A few small starting looks (never a wall of swatches). → [{ id, label, style }] */
export function presets(biz) {
  let b = biz; try { b = b || business.active(); } catch (e) { b = null; }
  const p = palette(b || undefined);
  const deep = ensureContrast(p.deep, p.light, 9), brand = ensureContrast(p.brand, p.light, 4.5);
  const S = x => normalizeStyle({ ...DEFAULT_STYLE, ...x });
  return [
    { id: 'classic', label: 'Classic', style: S({ dots: 'square', eyeFrame: 'square', eyeBall: 'square', dotColor: INK, eyeColor: INK, ballColor: INK, bg: '#FFFFFF', corner: 0.15, margin: 4 }) },
    { id: 'soft', label: 'Soft', style: S({ dots: 'rounded', eyeFrame: 'rounded', eyeBall: 'circle', dotColor: deep, eyeColor: brand, ballColor: deep, bg: p.light, corner: 0.7 }) },
    { id: 'leaf', label: 'Gold leaf', style: S({ dots: 'classy', eyeFrame: 'leaf', eyeBall: 'leaf', dotColor: INK, eyeColor: '#5E3F17', ballColor: GOLD_INK, bg: '#FBF7EE', corner: 0.5 }) },
    { id: 'dots', label: 'Dots', style: S({ dots: 'dots', eyeFrame: 'circle', eyeBall: 'circle', dotColor: deep, eyeColor: deep, ballColor: brand, bg: '#FFFFFF', corner: 1, gradient: { type: 'radial', color: brand, angle: 45 } }) },
    { id: 'night', label: 'Night gold', style: S({ look: 'light', dots: 'rounded', eyeFrame: 'circle', eyeBall: 'circle', dotColor: '#E2B85E', eyeColor: '#E2B85E', ballColor: '#F3D58C', bg: LOGO_BLACK, corner: 0.7, gradient: { type: 'linear', color: '#F3D58C', angle: 45 } }) },
  ].map(x => ({ ...x, style: keepScannable(x.style, 4.5) }));
}
/** Apply a preset's look (shapes and colours) but keep the person's logo, words, frame type and quiet zone. */
export function applyPreset(current, preset) {
  const c = normalizeStyle(current), p = normalizeStyle(preset);
  return normalizeStyle({ ...p, logo: c.logo, margin: c.margin, frame: { ...c.frame, color: c.frame.kind === 'none' ? p.eyeColor : (p.look === 'light' ? '#E2B85E' : p.eyeColor) } });
}
/** Contrast between the darkest/lightest dot colour and the background (for a quiet hint). */
export function inkContrast(style) {
  const s = normalizeStyle(style), behind = s.transparent ? (s.look === 'light' ? LOGO_BLACK : '#FFFFFF') : s.bg;
  return Math.min(...[s.dotColor, s.eyeColor, s.ballColor, ...(s.gradient.type !== 'none' ? [s.gradient.color] : [])].map(x => contrast(x, behind)));
}
