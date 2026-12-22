// #card · Business Card, front only (CHANGES 4). Owned by the tools builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/card.css (.v-card).
// It is digital, so it is ONE picture: the front, with the QR code on it (drawn by js/qr-art.js, matching the card or using
// the person's saved QR design). Three modern layouts (Editorial split, Bold block, Luxe minimal), the card colour and the
// accent through the colour circle (the accent is kept readable on the card), and what the card says, per business.
// The preview IS the picture (one canvas renderer for the screen, the PNG and the PDF). Downloads: the picture (PNG,
// 2100 × 1200 px = 3.5 × 2 in at 600 dpi), a print PDF and a vCard. The sample salon also shows its live opening hours.
// The one orchestrated moment: the card rises onto its plinth, tilts in, and a gold glint sweeps across it.
// Exports cardDetails(biz), cardDesign(biz), renderCard(opts), cardPNG(opts), cardVCF(details) for the Tools grid.
import { DEMO, openNow, jaParts, timeIn, dayName, DAY_NAMES, DAY_ORDER } from '../data.js';
import { vcard, canvasToBlob, slug, loadJsPDF, qrSVG } from '../downloads.js';
import { store, esc, icon, dlButton, bindDownload, openDownloadSheet, toast, haptic, fitDisplay, isDesktop } from '../ui.js';
import { colorWheel } from '../color-wheel.js';
import { ensureContrast, mix, textOn, luminance, normHex } from '../color.js';
import * as business from '../business.js';
import { palette } from '../house-style.js';
import { addMade, thumbFrom } from '../made.js';
import { t } from '../i18n.js';
import { withThinking, WORDS as TB } from '../thinking.js';

export const meta = { title: 'Business Card' };

export const LAYOUTS = [
  { id: 'editorial', label: 'Editorial split' },
  { id: 'bold', label: 'Bold block' },
  { id: 'luxe', label: 'Luxe minimal' },
];
const OPENS = [{ id: 'whatsapp', label: 'WhatsApp' }, { id: 'website', label: 'Website' }, { id: 'contact', label: 'Contact card' }];
const FIELDS = [
  { k: 'biz', label: 'Business name', max: 40, ac: 'organization' },
  { k: 'tagline', label: 'What you do', max: 70, opt: true },
  { k: 'name', label: 'Your name', max: 40, ac: 'name' },
  { k: 'title', label: 'Your title', max: 32, ac: 'organization-title', opt: true, ph: 'Owner' },
  { k: 'phone', label: 'Phone', max: 20, ac: 'tel', type: 'tel', mode: 'tel' },
  { k: 'whatsapp', label: 'WhatsApp', max: 20, ac: 'tel', type: 'tel', mode: 'tel', opt: true, hint: 'Leave it empty if it is the same as your phone.' },
  { k: 'email', label: 'Email', max: 60, ac: 'email', type: 'email', mode: 'email' },
  { k: 'website', label: 'Website', max: 80, ac: 'url', type: 'url', mode: 'url' },
  { k: 'area', label: 'Area', max: 48, ac: 'address-level2' },
];
const B = DEMO.business;
const host = v => String(v || '').trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
const activeOr = biz => { if (biz) return biz; try { return business.active(); } catch (e) { return null; } };
const idOf = biz => biz?.id || 'sample';
const isSample = biz => !biz || business.isSample(biz);

/* ------------------------------------------------------------------ what the card says + how it looks (per business, on this device) */
function startDetails(biz) {
  if (isSample(biz)) return { biz: B.name, tagline: B.tagline, name: B.owner, title: 'Owner', phone: B.phone, whatsapp: '', email: B.email, website: host(B.website), area: B.area };
  const c = biz.contact || {};
  return { biz: biz.name || '', tagline: biz.does || '', name: biz.owner || '', title: '', phone: c.phone || '', whatsapp: c.whatsapp && c.whatsapp !== c.phone ? c.whatsapp : '',
    email: c.email || '', website: host(c.website), area: biz.area || '' };
}
/** What the card for a business says (what the person typed on this phone, or a start from their profile). */
export function cardDetails(biz) {
  const b = activeOr(biz), out = startDetails(b), s = store.get(`card-details-${idOf(b)}`, null);
  if (s && typeof s === 'object') FIELDS.forEach(f => { if (typeof s[f.k] === 'string') out[f.k] = s[f.k].slice(0, f.max); });
  return out;
}
function startDesign(biz) {
  const c = isSample(biz) ? { whatsapp: B.phone, website: B.website } : (biz.contact || {});
  const opens = c.whatsapp || c.phone ? 'whatsapp' : c.website ? 'website' : 'contact';
  if (isSample(biz)) return { layout: 'editorial', color: '#15161F', accent: '#E2B85E', qr: 'match', opens };
  const p = palette(biz), color = p.deep;
  return { layout: 'editorial', color, accent: ensureContrast('#E2B85E', color, 3), qr: 'match', opens };
}
/** How the card for a business looks: { layout, color, accent, qr: 'match'|'mine', opens: 'whatsapp'|'website'|'contact' } */
export function cardDesign(biz) {
  const b = activeOr(biz), d = startDesign(b), s = store.get(`card-design-${idOf(b)}`, null);
  if (s && typeof s === 'object') {
    if (LAYOUTS.some(l => l.id === s.layout)) d.layout = s.layout;
    if (normHex(s.color)) d.color = normHex(s.color);
    if (normHex(s.accent)) d.accent = normHex(s.accent);
    if (s.qr === 'mine' || s.qr === 'match') d.qr = s.qr;
    if (OPENS.some(o => o.id === s.opens)) d.opens = s.opens;
  }
  return d;
}
const digits = n => { let d = String(n || '').replace(/\D/g, ''); if (d.length === 7) d = '1876' + d; else if (d.length === 10 && /^(876|658)/.test(d)) d = '1' + d; return d; };
/** The vCard for the card's details. */
export function cardVCF(d = cardDetails(), biz) {
  const b = activeOr(biz), wa = digits(d.whatsapp);
  return vcard({ name: d.name || d.biz, org: d.biz, title: d.title, tel: d.phone, whatsapp: wa.length >= 8 ? wa : '', email: d.email, url: d.website ? `https://${host(d.website)}` : '',
    address: d.area, note: isSample(b) ? 'Sample contact from the Meet Conroy demo.' : '' });
}

/* ------------------------------------------------------------------ the QR on the card */
let artP = null;
const loadArt = () => (artP ||= import('../qr-art.js').catch(() => { artP = null; return null; }));
/** → { value, label, error } for what the card's QR opens */
function qrFor(art, d, opens) {
  const num = d.whatsapp || d.phone;
  if (opens === 'whatsapp') {
    if (!art) { const x = digits(num); return x.length >= 8 ? { value: `https://wa.me/${x}`, label: 'Scan to chat' } : { error: 'whatsapp' }; }
    const o = art.payload('whatsapp', { wa: num }); return o.error ? { error: 'whatsapp' } : { value: o.value, label: art.cta('whatsapp') };
  }
  if (opens === 'website') {
    if (!d.website) return { error: 'website' };
    return { value: `https://${host(d.website)}`, label: art ? art.cta('link') : 'Scan to visit' };
  }
  if (!art) return { error: 'contact' };
  const o = art.payload('contact', { name: d.name, org: d.biz, title: d.title, phone: num, email: d.email, website: d.website });
  return o.error ? { error: 'contact' } : { value: o.value, label: art.cta('contact') };
}
/** The QR design on the card: the card's own colours (keeping the person's shapes and logo), or their saved QR design. */
function qrStyleFor(art, design, biz) {
  const saved = art.loadSavedStyle(idOf(biz));
  const s = { ...saved, frame: { ...saved.frame, kind: 'none' }, transparent: false, margin: Math.max(2, Math.min(saved.margin, 3)) };
  if (design.qr === 'mine') return art.normalizeStyle(s);
  const card = design.color, acc = design.accent, darkCard = luminance(card) < 0.2;
  const plate = luminance(card) > 0.78 ? card : mix(card, '#FFFFFF', 0.94);
  const ink = ensureContrast(darkCard ? card : mix(card, '#000000', 0.6), plate, 8);
  return art.keepScannable({ ...s, look: 'dark', bg: plate, dotColor: ink, eyeColor: ensureContrast(acc, plate, 4.5), ballColor: ensureContrast(darkCard ? ink : acc, plate, 4.5), gradient: { ...s.gradient, type: 'none' } }, 4.5);
}
const qrCache = new Map();
async function qrCanvas(art, value, style, px) {
  const key = `${value}|${JSON.stringify(style)}|${px}`;
  if (qrCache.has(key)) return qrCache.get(key);
  let p;
  if (art) p = art.renderQR({ text: value, style, size: px, format: 'canvas' });
  else p = (async () => {   // fallback: a plain code from downloads.qrSVG
    const svg = await qrSVG(value, { ecc: 'M', margin: 2, dark: '#16151C', light: '#FFFFFF', size: px });
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(img, 0, 0, px, px); return c;
  })();
  qrCache.set(key, p); if (qrCache.size > 16) qrCache.delete(qrCache.keys().next().value);
  p.catch(() => qrCache.delete(key));
  return p;
}

/* ------------------------------------------------------------------ drawing (the card is 1050 × 600 units = 3.5 × 2 in) */
const W = 1050, H = 600;
const DISPLAY = '"Cinzel", "Times New Roman", Georgia, serif', SANS = '"Manrope", "Helvetica Neue", Arial, sans-serif';
let fontsP = null;
// A5: a hidden wait (the card's fonts): the small floating brain, only if it takes over 300 ms
const fontsReady = () => (fontsP ||= withThinking(Promise.race([
  Promise.all(['800 60px Cinzel', '700 60px Cinzel', '800 40px Manrope', '700 30px Manrope', '600 24px Manrope', '500 20px Manrope'].map(f => document.fonts?.load(f))).catch(() => {}),
  new Promise(r => setTimeout(r, 1500)),
]), { label: TB.ready() }));
function tones(design) {
  const bg = normHex(design.color) || '#15161F', acc = normHex(design.accent) || '#E2B85E';
  const text = textOn(bg);
  return { bg, acc, text, muted: ensureContrast(mix(text, bg, 0.3), bg, 4.6), accBig: ensureContrast(acc, bg, 3), accSmall: ensureContrast(acc, bg, 4.6), dark: luminance(bg) < 0.2 };
}
function spaced(g, text, x, y, sp, align = 'left') {
  const chars = [...String(text)], w = chars.reduce((s, c) => s + g.measureText(c).width, 0) + sp * Math.max(0, chars.length - 1);
  let cx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  const a = g.textAlign; g.textAlign = 'left';
  chars.forEach(c => { g.fillText(c, cx, y); cx += g.measureText(c).width + sp; });
  g.textAlign = a; return w;
}
const spacedW = (g, text, sp) => [...String(text)].reduce((s, c) => s + g.measureText(c).width, 0) + sp * Math.max(0, [...String(text)].length - 1);
function wrap(g, text, maxW, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) {
    const tryL = cur ? `${cur} ${w}` : w;
    if (g.measureText(tryL).width <= maxW || !cur) cur = tryL; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = ellipsize(g, lines[maxLines - 1] + ' …', maxW); }
  return lines.map(l => (g.measureText(l).width > maxW ? ellipsize(g, l, maxW) : l));
}
function ellipsize(g, s, maxW) { let x = String(s); if (g.measureText(x).width <= maxW) return x; while (x.length > 1 && g.measureText(x + '…').width > maxW) x = x.slice(0, -1); return x.replace(/[\s·,]+$/, '') + '…'; }
/** The biggest size (max → min) at which `text` fits in `maxLines` lines of `maxW`. → { size, lines } */
function fitLines(g, text, font, max, min, maxW, maxLines, sp = 0) {
  for (let s = max; s >= min; s -= 2) {
    g.font = font.replace('{s}', s);
    const lines = sp ? [String(text)] : wrap(g, text, maxW, 99);
    if (lines.length <= maxLines && lines.every(l => (sp ? spacedW(g, l, sp * s) : g.measureText(l).width) <= maxW)) return { size: s, lines };
  }
  g.font = font.replace('{s}', min);
  return { size: min, lines: wrap(g, text, maxW, maxLines) };
}
function plate(g, qr, x, y, s, shadow) {
  if (!qr) return;
  g.save();
  if (shadow) { g.shadowColor = 'rgba(0,0,0,.32)'; g.shadowBlur = 22; g.shadowOffsetY = 8; }
  g.drawImage(qr, x, y, s, s);
  g.restore();
}
function contactLines(d) {
  const a = [d.phone, d.email].filter(x => String(x || '').trim()), b = [host(d.website)].filter(Boolean);
  const wa = String(d.whatsapp || '').trim(); if (wa && wa !== d.phone) a.splice(1, 0, `WhatsApp ${wa}`);
  return { a, b };
}
function monoOf(d) { return business.monogram(d.biz || d.name || 'Meet Conroy'); }

function drawEditorial(g, d, T, qr, label) {
  g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(80, 40, 0, 80, 40, 640); glow.addColorStop(0, T.dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.35)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const px = 664, panel = mix(T.bg, T.acc, T.dark ? 0.14 : 0.2);
  g.fillStyle = panel; g.fillRect(px, 0, W - px, H);
  g.fillStyle = T.accBig; g.fillRect(px, 0, 3, H);
  const L = 62, maxW = px - L - 40;
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  if (d.area) { g.font = `800 19px ${SANS}`; g.fillStyle = T.accSmall; spaced(g, ellipsize(g, d.area.toUpperCase(), maxW - 80), L, 88, 4); }
  const nm = fitLines(g, (d.biz || d.name || '').toUpperCase(), `800 {s}px ${DISPLAY}`, 76, 40, maxW, 2);
  g.font = `800 ${nm.size}px ${DISPLAY}`; g.fillStyle = T.text;
  let y = 104 + nm.size; nm.lines.forEach((l, i) => g.fillText(l, L - 2, y + i * nm.size * 1.04));
  y += (nm.lines.length - 1) * nm.size * 1.04;
  g.fillStyle = T.accBig; g.fillRect(L, y + 24, 64, 3);
  if (d.tagline) { g.font = `500 24px ${SANS}`; g.fillStyle = T.muted; wrap(g, d.tagline, maxW, nm.lines.length > 1 ? 1 : 2).forEach((l, i) => g.fillText(l, L, y + 68 + i * 33)); }
  const c = contactLines(d);
  let by = H - 46;
  g.font = `600 23px ${SANS}`; g.fillStyle = T.muted;
  if (c.b.length) { g.fillText(ellipsize(g, c.b.join('   ·   '), maxW), L, by); by -= 34; }
  if (c.a.length) { g.fillText(ellipsize(g, c.a.join('   ·   '), maxW), L, by); by -= 46; }
  if (d.title) { g.font = `600 23px ${SANS}`; g.fillStyle = T.muted; g.fillText(ellipsize(g, d.title, maxW), L, by); by -= 34; }
  if (d.name) { g.font = `800 35px ${SANS}`; g.fillStyle = T.text; g.fillText(ellipsize(g, d.name, maxW), L, by); }
  // the panel: the QR (or the monogram)
  const cx = px + (W - px) / 2, panelSmall = ensureContrast(T.acc, panel, 4.6);
  if (qr) {
    const s = 276, x = cx - s / 2, top = 112;
    plate(g, qr, x, top, s, T.dark);
    g.font = `800 17px ${SANS}`; g.fillStyle = panelSmall;
    spaced(g, ellipsize(g, String(label || '').toUpperCase(), W - px - 50), cx, top + s + 52, 3, 'center');
  } else {
    g.strokeStyle = ensureContrast(T.acc, panel, 3); g.lineWidth = 3; g.beginPath(); g.arc(cx, 300, 92, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.2; g.globalAlpha = 0.6; g.beginPath(); g.arc(cx, 300, 80, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    g.font = `800 64px ${DISPLAY}`; g.fillStyle = ensureContrast(T.acc, panel, 3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(monoOf(d), cx, 304);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }
}
function drawBold(g, d, T, qr, label) {
  g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  const bandY = 350, on = textOn(T.acc), onMuted = ensureContrast(mix(on, T.acc, 0.28), T.acc, 4.6);
  g.fillStyle = T.acc; g.fillRect(0, bandY, W, H - bandY);
  const L = 62, qs = 240, qx = W - 62 - qs, qy = bandY - qs / 2 - 10, topW = (qr ? qx - 36 : W - L) - L;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = T.accBig; g.fillRect(L, 66, 18, 18);
  if (d.area) { g.font = `800 19px ${SANS}`; g.fillStyle = T.muted; spaced(g, ellipsize(g, d.area.toUpperCase(), topW - 60), L + 32, 83, 3.5); }
  const nm = fitLines(g, (d.biz || d.name || '').toUpperCase(), `800 {s}px ${SANS}`, 96, 40, topW, 2);
  g.font = `800 ${nm.size}px ${SANS}`; g.fillStyle = T.text;
  const lh = nm.size * 0.98, base = (d.tagline ? 262 : 300) - (nm.lines.length - 1) * lh;
  nm.lines.forEach((l, i) => g.fillText(l, L - 3, base + i * lh));
  if (d.tagline) { g.font = `600 24px ${SANS}`; g.fillStyle = T.muted; g.fillText(ellipsize(g, d.tagline, topW), L, 308); }
  // the band
  const bw = (qr ? qx - 36 : W - L) - L;
  if (d.name) { g.font = `800 35px ${SANS}`; g.fillStyle = on; g.fillText(ellipsize(g, d.name, bw), L, bandY + 62); }
  if (d.title) { g.font = `600 23px ${SANS}`; g.fillStyle = onMuted; g.fillText(ellipsize(g, d.title, bw), L, bandY + 96); }
  const c = contactLines(d);
  g.font = `700 23px ${SANS}`; g.fillStyle = on;
  if (c.a.length) g.fillText(ellipsize(g, c.a.join('   ·   '), bw), L, H - (c.b.length ? 80 : 46));
  g.font = `600 23px ${SANS}`; g.fillStyle = onMuted;
  if (c.b.length) g.fillText(ellipsize(g, c.b.join('   ·   '), bw), L, H - 46);
  if (qr) {
    plate(g, qr, qx, qy, qs, true);
    g.font = `800 16px ${SANS}`; g.fillStyle = on;
    spaced(g, ellipsize(g, String(label || '').toUpperCase(), qs + 50), qx + qs / 2, qy + qs + 36, 2.6, 'center');
  }
}
function drawLuxe(g, d, T, qr, label) {
  const bg2 = mix(T.bg, T.dark ? '#000000' : '#FFFFFF', 0.12);
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, T.bg); gr.addColorStop(1, bg2); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = T.accBig; g.globalAlpha = 0.7; g.lineWidth = 1.6; g.strokeRect(26, 26, W - 52, H - 52); g.globalAlpha = 1;
  g.textBaseline = 'alphabetic';
  // monogram
  g.lineWidth = 2; g.strokeStyle = T.accBig; g.beginPath(); g.arc(102, 102, 34, 0, Math.PI * 2); g.stroke();
  g.font = `700 27px ${DISPLAY}`; g.fillStyle = T.accBig; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(monoOf(d), 102, 104);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if (d.area) { g.font = `700 17px ${SANS}`; g.fillStyle = T.muted; spaced(g, ellipsize(g, d.area.toUpperCase(), 520), W - 68, 110, 3.6, 'right'); }
  const L = 68, maxW = qr ? 700 : W - 2 * L;
  const name = (d.biz || d.name || '').toUpperCase();
  let s = 54; g.font = `700 ${s}px ${DISPLAY}`;
  while (s > 26 && spacedW(g, name, s * 0.15) > maxW) { s -= 2; g.font = `700 ${s}px ${DISPLAY}`; }
  g.fillStyle = T.text;
  spaced(g, spacedW(g, name, s * 0.15) > maxW ? ellipsize(g, name, maxW - name.length * s * 0.15) : name, L, 270, s * 0.15);
  g.fillStyle = T.accBig; g.fillRect(L, 300, 76, 1.8);
  if (d.tagline) { g.font = `500 24px ${SANS}`; g.fillStyle = T.muted; g.fillText(ellipsize(g, d.tagline, maxW), L, 344); }
  const c = contactLines(d);
  const who = [d.name, d.title].filter(Boolean).join('  ·  ').toUpperCase();
  const cw = qr ? W - 70 - 166 - L - 30 : W - 2 * L;
  if (who) { g.font = `800 19px ${SANS}`; g.fillStyle = T.text; spaced(g, ellipsize(g, who, cw - 40), L, 448, 2.6); }
  g.font = `500 22px ${SANS}`; g.fillStyle = T.muted;
  if (c.a.length) g.fillText(ellipsize(g, c.a.join('   ·   '), cw), L, 492);
  if (c.b.length) g.fillText(ellipsize(g, c.b.join('   ·   '), cw), L, 526);
  if (qr) {
    const qs = 166, qx = W - 68 - qs, qy = 338;
    plate(g, qr, qx, qy, qs, T.dark);
    g.font = `800 13px ${SANS}`; g.fillStyle = T.accSmall;
    spaced(g, ellipsize(g, String(label || '').toUpperCase(), qs + 40), qx + qs / 2, qy + qs + 30, 2.2, 'center');
  }
}
const DRAW = { editorial: drawEditorial, bold: drawBold, luxe: drawLuxe };
const QR_UNITS = { editorial: 276, bold: 240, luxe: 166 };
function drawCard(g, d, design, qr, label) {
  const T = tones(design);
  g.save(); (DRAW[design.layout] || drawEditorial)(g, d, T, qr, label); g.restore();
}

/**
 * renderCard({ details, design, biz, width = 2100 }) → HTMLCanvasElement (the front of the card, width × width·4/7 px).
 * Also → canvas.qrInfo = { value, label, error }.
 */
export async function renderCard({ details, design, biz, width = 2100 } = {}) {
  const b = activeOr(biz), d = details || cardDetails(b), ds = design || cardDesign(b);
  const [art] = await Promise.all([loadArt(), fontsReady()]);
  const info = qrFor(art, d, ds.opens), k = width / W;
  let qr = null;
  if (info.value) { try { qr = await qrCanvas(art, info.value, art ? qrStyleFor(art, ds, b) : null, Math.round((QR_UNITS[ds.layout] || 262) * k * 1.25)); } catch (e) { qr = null; } }
  const c = document.createElement('canvas'); c.width = Math.round(width); c.height = Math.round(width * H / W);
  const g = c.getContext('2d'); g.scale(k, k);
  drawCard(g, d, ds, qr, info.label);
  c.qrInfo = info;
  return c;
}
/** PNG Blob of the card front (2100 × 1200 px = 3.5 × 2 in at 600 dpi). */
export async function cardPNG(opts = {}) { return canvasToBlob(await renderCard({ width: 2100, ...opts }), 'image/png'); }
async function cardPDF(opts) {
  const [jsPDF, c] = await Promise.all([loadJsPDF(), renderCard({ width: 2100, ...opts })]);
  const doc = new jsPDF({ unit: 'in', format: [3.5, 2], orientation: 'landscape', compress: true });
  doc.setProperties({ title: `${opts.details?.biz || 'Business card'}`, subject: isSample(opts.biz) ? 'Sample · demo data' : 'Business card', creator: 'Meet Conroy' });
  doc.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, 3.5, 2, undefined, 'FAST');
  return doc.output('blob');
}

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const biz = ctx.biz || business.active(), sample = isSample(biz);
  const d = cardDetails(biz);
  let design = cardDesign(biz);
  const artReady = loadArt();
  const todayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][jaParts().wd];
  const hoursTxt = k => ((DEMO.hours[k] || []).length ? DEMO.hours[k].map(([a, b]) => `${timeIn(a)} – ${timeIn(b)}`).join(', ') : 'Closed');
  const layoutGlyph = id => ({
    editorial: '<svg viewBox="0 0 56 32" width="56" height="32" aria-hidden="true" focusable="false"><rect x="1" y="1" width="54" height="30" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="36" y="1" width="19" height="30" rx="0" fill="currentColor" opacity=".28"/><rect x="40.5" y="9" width="10" height="10" rx="1.5" fill="currentColor"/><rect x="6" y="8" width="22" height="4" rx="1" fill="currentColor"/><rect x="6" y="15" width="14" height="2" rx="1" fill="currentColor" opacity=".6"/><rect x="6" y="23" width="18" height="2" rx="1" fill="currentColor" opacity=".6"/></svg>',
    bold: '<svg viewBox="0 0 56 32" width="56" height="32" aria-hidden="true" focusable="false"><rect x="1" y="1" width="54" height="30" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M1 19h54v9a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3Z" fill="currentColor" opacity=".45"/><rect x="6" y="6" width="28" height="5.5" rx="1" fill="currentColor"/><rect x="6" y="13" width="20" height="3" rx="1" fill="currentColor" opacity=".7"/><rect x="40" y="12" width="11" height="11" rx="1.5" fill="currentColor"/><rect x="6" y="23" width="16" height="2" rx="1" fill="currentColor" opacity=".9"/></svg>',
    luxe: '<svg viewBox="0 0 56 32" width="56" height="32" aria-hidden="true" focusable="false"><rect x="1" y="1" width="54" height="30" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="4" y="4" width="48" height="24" rx="1.5" fill="none" stroke="currentColor" stroke-width=".8" opacity=".6"/><circle cx="10.5" cy="10" r="2.6" fill="none" stroke="currentColor" stroke-width="1"/><rect x="8" y="15" width="24" height="2.4" rx="1" fill="currentColor"/><rect x="8" y="19.5" width="7" height="1" fill="currentColor" opacity=".7"/><rect x="43" y="19" width="6" height="6" rx="1" fill="currentColor"/></svg>',
  }[id]);
  const fieldHTML = f => `<div class="field"><label class="label" for="bd-${f.k}">${f.label}${f.opt ? ' <span class="muted">(optional)</span>' : ''}</label>
    <input class="input" id="bd-${f.k}" data-k="${f.k}" type="${f.type || 'text'}"${f.mode ? ` inputmode="${f.mode}"` : ''} autocomplete="${f.ac || 'off'}" maxlength="${f.max}" value="${esc(d[f.k])}"${f.ph ? ` placeholder="${esc(f.ph)}"` : ''}${f.type === 'email' || f.type === 'url' ? ' spellcheck="false" autocapitalize="off"' : ''}>${f.hint ? `<span class="hint">${f.hint}</span>` : ''}</div>`;

  root.innerHTML = `
  <header class="bc-hero">
    <div class="bc-hero__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>
    <div class="bc-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Business card</p>${sample ? '<span class="pill pill--caps">Sample</span>' : `<span class="pill pill--gold bc-for" translate="no">${esc(biz.name)}</span>`}</div>
    <h1 class="display bc-title"><span class="mask"><span>ONE CARD.</span></span><span class="mask"><span class="gold">ONE SCAN.</span></span></h1>
    <p class="bc-lede">One picture with your QR code on the front. Send it on WhatsApp, post it or print it. One scan and you are in their phone.</p>
  </header>

  <div class="bc-layout">
    <div class="bc-main">
      <div class="bc-stage is-pre">
        ${sample ? '<p class="bc-status" role="status"><span class="pill" data-live><span class="pill__dot"></span><span data-live-t></span></span></p>' : ''}
        <div class="bc-tilt">
          <div class="bc">
            <canvas class="bc__canvas" role="img" aria-label="Business card"></canvas>
            <span class="bc__shine" aria-hidden="true"></span><span class="bc__gloss" aria-hidden="true"></span>
          </div>
        </div>
        <div class="bc-floor" aria-hidden="true"></div>
      </div>
      <div class="bc-actions">
        <button class="btn btn--gold btn--lg bc-png" type="button">${icon('image')}<span>Download picture</span><span class="dl__tag">PNG · PDF</span></button>
        <span class="bc-vcf">${dlButton({ label: 'Download vCard', variant: 'ghost', size: 'lg' })}</span>
      </div>
      <p class="trust">${icon('shield')}<span>Made on your phone · Works offline · Prints at 3.5 × 2 in</span></p>
    </div>

    <div class="bc-aside">
      <section class="card card--raised bs" aria-labelledby="bs-h">
        <h2 class="bc-h" id="bs-h">Make it yours</h2>
        <div class="field"><span class="label" id="bs-lay-l">Layout</span>
          <div class="bs-layouts" role="radiogroup" aria-labelledby="bs-lay-l">
            ${LAYOUTS.map(l => `<button type="button" class="bs-layout" role="radio" data-layout="${l.id}" aria-checked="${l.id === design.layout}" tabindex="${l.id === design.layout ? 0 : -1}"><span class="bs-layout__g">${layoutGlyph(l.id)}</span><span class="bs-layout__l">${l.label}</span></button>`).join('')}
          </div></div>
        <div class="bs-wheels" data-wheels></div>
        <div class="field"><span class="label" id="bs-qr-l">The QR code opens</span>
          <div class="chips bs-opens" role="radiogroup" aria-labelledby="bs-qr-l">
            ${OPENS.map(o => `<button type="button" class="chip" role="radio" data-opens="${o.id}" aria-checked="${o.id === design.opens}" tabindex="${o.id === design.opens ? 0 : -1}">${o.label}</button>`).join('')}
          </div>
          <p class="bs-qrnote" data-qrnote role="status"></p></div>
        <div class="field"><span class="label" id="bs-look-l">QR look</span>
          <div class="seg" role="radiogroup" aria-labelledby="bs-look-l">
            <button type="button" role="radio" data-qr="match" aria-checked="${design.qr === 'match'}" tabindex="${design.qr === 'match' ? 0 : -1}">Match the card</button>
            <button type="button" role="radio" data-qr="mine" aria-checked="${design.qr === 'mine'}" tabindex="${design.qr === 'mine' ? 0 : -1}">My QR design</button>
          </div>
          <a class="bs-studio" href="#qr">${icon('qr')}<span>Change the QR design in the QR studio</span>${icon('arrow-right')}</a></div>
      </section>

      <section class="card bd" aria-labelledby="bd-h">
        <div class="bd__head"><h2 class="bc-h" id="bd-h">What your card says</h2>${sample ? `<button class="btn btn--quiet btn--sm" type="button" data-reset>${icon('refresh')}<span>Use the sample again</span></button>` : ''}</div>
        <p class="hint">Empty lines are left off the card.</p>
        <div class="bd__grid">${FIELDS.map(fieldHTML).join('')}</div>
        <p class="bd__saved small muted" role="status"></p>
      </section>

      ${sample ? `<section class="card bh" aria-labelledby="bh-h">
        <div class="bh__head"><h2 class="eyebrow eyebrow--gold" id="bh-h">Opening hours</h2><span class="pill pill--caps">Sample</span></div>
        <p class="bh__clock">${icon('clock', { size: 18 })}<span>Kingston time <strong class="tnum" data-clock></strong></span></p>
        <ul class="bh__list" role="list">
          ${DAY_ORDER.map(k => `<li${k === todayKey ? ' class="is-today" aria-current="date"' : ''}><span class="bh__day">${DAY_NAMES[k]}${k === todayKey ? '<span class="pill pill--gold bh__today">Today</span>' : ''}</span><span class="bh__time tnum${(DEMO.hours[k] || []).length ? '' : ' is-off'}">${hoursTxt(k)}</span></li>`).join('')}
        </ul>
        <p class="small muted">The badge above the card follows these hours by itself, in Jamaica time.</p>
      </section>` : ''}
    </div>
  </div>
  <button class="bc-mini" type="button" hidden aria-label="Back to your card"><canvas class="bc-mini__cv" aria-hidden="true"></canvas></button>`;

  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const on = (el, ev, fn) => el && el.addEventListener(ev, fn, { signal: ctx.signal });
  const stage = $('.bc-stage'), tilt = $('.bc-tilt'), cardEl = $('.bc'), cv = $('.bc__canvas'), qrNote = $('[data-qrnote]');
  fitDisplay($('.bc-title'));

  /* ---------------------------------------------------------------- live Open now (sample hours, America/Jamaica) */
  if (sample) {
    const live = $('[data-live]'), liveT = $('[data-live-t]'), clock = $('[data-clock]');
    const tick = () => {
      const s = openNow(DEMO.hours), p = jaParts();
      live.className = `pill ${s.open ? 'pill--success pill--live' : 'pill--quiet bc-closed'}`;
      const label = s.open ? t('Open now · closes {time}', { time: timeIn(s.at) })
        : !s.at ? t('Closed')
          : s.next === 'tomorrow' ? t('Closed · opens tomorrow {time}', { time: timeIn(s.at) })
            : s.next ? t('Closed · opens {day} {time}', { day: dayName(s.next), time: timeIn(s.at) })
              : t('Closed · opens {time}', { time: timeIn(s.at) });
      if (liveT.textContent !== label) liveT.textContent = label;
      clock.textContent = timeIn(p.time);
    };
    tick(); const tm = setInterval(tick, 20000); ctx.onCleanup(() => clearInterval(tm));
  }

  /* ---------------------------------------------------------------- the live picture (the same renderer as the download) */
  let art = null, qr = null, qrInfo = { error: 'loading' }, qrKey = '', raf = 0, qrT = 0, qrSeq = 0;
  function size() {
    const w = Math.max(280, Math.round(cardEl.clientWidth || 600)), dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * dpr); if (cv.width !== pw) { cv.width = pw; cv.height = Math.round(pw * H / W); return true; }
    return false;
  }
  function paint() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      g.scale(cv.width / W, cv.width / W);
      drawCard(g, d, design, qrInfo.value ? qr : null, qrInfo.label);
      cv.setAttribute('aria-label', describe());
      if (miniOn) copyMini();
    });
  }
  function describe() {
    const parts = [d.biz, d.tagline, [d.name, d.title].filter(Boolean).join(', '), d.phone, d.email, host(d.website), d.area].filter(x => String(x || '').trim());
    const q = qrInfo.value ? ` ${t('QR code')}: ${qrInfo.label}.` : '';
    return `${t('Business card')}, ${t(LAYOUTS.find(l => l.id === design.layout).label)}. ${parts.join('. ')}.${q}`;
  }
  async function refreshQR({ now = false } = {}) {
    clearTimeout(qrT);
    const go = async () => {
      const my = ++qrSeq;
      art = art || await artReady;
      const info = qrFor(art, d, design.opens);
      const style = art ? qrStyleFor(art, design, biz) : null;
      const key = `${info.value || info.error}|${JSON.stringify(style)}|${design.layout}`;
      noteQR(info);
      if (!info.value) { qrInfo = info; qr = null; qrKey = key; paint(); return; }
      if (key === qrKey && qr) { qrInfo = info; paint(); return; }
      const px = Math.round((QR_UNITS[design.layout] || 262) * cv.width / W * 1.25);
      let c = null; try { c = await qrCanvas(art, info.value, style, Math.max(160, px)); } catch (e) { c = null; }
      if (my !== qrSeq) return;
      qr = c; qrInfo = info; qrKey = key; paint();
      if (art && c) scanSoon(c, info.value, style);
    };
    if (now) return go();
    qrT = setTimeout(go, 70);
  }
  let scanT = 0, scanSeq = 0;
  function scanSoon(c, value, style) {
    clearTimeout(scanT); const my = ++scanSeq;
    scanT = setTimeout(async () => {
      const r = await art.scanCheck(c, { expect: value, background: style?.bg || '#FFFFFF' });
      if (my !== scanSeq) return;
      qrNote.dataset.state = r.ok ? 'ok' : 'bad';
      qrNote.innerHTML = r.ok ? `${icon('check', { size: 16, stroke: 2.6 })}<span>${esc(t('The QR code scans well.'))}</span>`
        : `${icon('alert', { size: 16 })}<span>${esc(t('The QR code is hard to scan. Try Match the card, or more contrast in the QR studio.'))}</span>`;
    }, 260);
  }
  ctx.onCleanup(() => { clearTimeout(qrT); clearTimeout(scanT); cancelAnimationFrame(raf); qrSeq++; scanSeq++; });
  function noteQR(info) {
    if (info.value) { if (qrNote.dataset.state === 'need') { qrNote.dataset.state = ''; qrNote.textContent = ''; } return; }
    if (info.error === 'loading') return;
    const msg = { whatsapp: ['Add a WhatsApp or phone number to put a WhatsApp QR on the card.', 'bd-phone'], website: ['Add your website to put it on the card as a QR code.', 'bd-website'],
      contact: ['Add a phone number, an email or a website so the contact QR has something to save.', 'bd-phone'] }[info.error];
    if (!msg) return;
    qrNote.dataset.state = 'need';
    qrNote.innerHTML = `${icon('info', { size: 16 })}<span>${esc(t(msg[0]))}</span> <button type="button" class="link bs-add" data-focus="${msg[1]}">${esc(t('Add it'))}</button>`;
  }
  on(qrNote, 'click', e => { const b = e.target.closest('[data-focus]'); if (!b) return; const f = $(`#${b.dataset.focus}`); f?.scrollIntoView({ behavior: ctx.reduceMotion ? 'auto' : 'smooth', block: 'center' }); f?.focus({ preventScroll: true }); });

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => { if (size()) { paint(); refreshQR(); } });
    ro.observe(cardEl); ctx.onCleanup(() => ro.disconnect());
  }

  /* ---------------------------------------------------------------- design */
  let saveDT = 0;
  const saveDesign = () => { clearTimeout(saveDT); saveDT = setTimeout(() => store.set(`card-design-${idOf(biz)}`, design), 300); };
  ctx.onCleanup(() => { clearTimeout(saveDT); });
  function radios(group, attr, pick) {
    const list = [...group.querySelectorAll('[role="radio"]')];
    const sel = r => { list.forEach(x => { const y = x === r; x.setAttribute('aria-checked', y); x.tabIndex = y ? 0 : -1; }); pick(r.getAttribute(attr)); };
    list.forEach((r, i) => {
      on(r, 'click', () => sel(r));
      on(r, 'keydown', e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const n = list[(i + k + list.length) % list.length]; n.focus(); sel(n); });
    });
  }
  radios($('.bs-layouts'), 'data-layout', v => { design = { ...design, layout: v }; saveDesign(); deal(); haptic(8); refreshQR({ now: true }); paint(); });
  radios($('.bs-opens'), 'data-opens', v => { design = { ...design, opens: v }; saveDesign(); haptic(6); refreshQR({ now: true }); });
  radios($('[aria-labelledby="bs-look-l"]'), 'data-qr', v => { design = { ...design, qr: v }; saveDesign(); haptic(6); refreshQR({ now: true }); });

  const wheels = [];
  const wHost = $('[data-wheels]');
  const cardWheel = colorWheel({
    label: t('Card colour'), value: design.color, mode: 'any',
    onInput: hex => { design = { ...design, color: hex, accent: ensureContrast(design.accent, hex, 3) }; accWheel?.setValue(design.accent); paint(); refreshQR(); },
    onChange: hex => { design = { ...design, color: hex, accent: ensureContrast(design.accent, hex, 3) }; accWheel?.setValue(design.accent); saveDesign(); paint(); refreshQR(); glint(); },
  });
  const accWheel = colorWheel({
    label: t('Accent'), value: design.accent, mode: 'any', constrain: hex => ensureContrast(hex, design.color, 3),
    onInput: hex => { design = { ...design, accent: hex }; paint(); refreshQR(); },
    onChange: hex => { design = { ...design, accent: hex }; saveDesign(); paint(); refreshQR(); glint(); },
  });
  wHost.append(cardWheel, accWheel); wheels.push(cardWheel, accWheel);
  ctx.onCleanup(() => wheels.forEach(w => w.destroy()));

  /* ---------------------------------------------------------------- details */
  const savedEl = $('.bd__saved');
  let saveT = 0;
  on($('.bd__grid'), 'input', e => {
    const k = e.target.dataset?.k; if (!k) return;
    d[k] = e.target.value; paint();
    if (['phone', 'whatsapp', 'website', 'name', 'biz', 'title', 'email'].includes(k)) refreshQR();
    clearTimeout(saveT);
    saveT = setTimeout(() => { savedEl.textContent = store.set(`card-details-${idOf(biz)}`, d) ? t('Saved on this phone') : t('Could not save on this phone'); }, 400);
  });
  ctx.onCleanup(() => clearTimeout(saveT));
  on($('[data-reset]'), 'click', () => {
    store.remove(`card-details-${idOf(biz)}`); Object.assign(d, cardDetails(biz));
    FIELDS.forEach(f => { const el = $(`#bd-${f.k}`); if (el) el.value = d[f.k]; });
    paint(); refreshQR(); savedEl.textContent = t('Back to the sample details'); glint();
  });

  /* ---------------------------------------------------------------- the moment: tilt, glint, deal */
  function glint() { if (ctx.reduceMotion) return; stage.classList.remove('is-glint'); void stage.offsetWidth; stage.classList.add('is-glint'); }
  function deal() { if (ctx.reduceMotion) return; stage.classList.remove('is-deal'); void stage.offsetWidth; stage.classList.add('is-deal'); }
  let traf = 0;
  if (!ctx.reduceMotion && matchMedia('(pointer: fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const loop = () => { cx += (tx - cx) * .12; cy += (ty - cy) * .12; tilt.style.setProperty('--rx', `${(-cy * 9).toFixed(2)}deg`); tilt.style.setProperty('--ry', `${(cx * 12).toFixed(2)}deg`);
      tilt.style.setProperty('--gx', `${(50 + cx * 60).toFixed(1)}%`); tilt.style.setProperty('--gy', `${(40 + cy * 60).toFixed(1)}%`);
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > .002) traf = requestAnimationFrame(loop); else traf = 0; };
    const kick = () => { if (!traf) traf = requestAnimationFrame(loop); };
    on(stage, 'pointermove', e => { const r = cardEl.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)) / 2; ty = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)) / 2; stage.classList.add('is-tilting'); kick(); });
    on(stage, 'pointerleave', () => { tx = 0; ty = 0; stage.classList.remove('is-tilting'); kick(); });
    ctx.onCleanup(() => cancelAnimationFrame(traf));
  }

  /* ---------------------------------------------------------------- downloads (real files) */
  const base = () => slug(d.biz || d.name || 'business');
  const kept = new Set();
  on($('.bc-png'), 'click', async () => {
    const snap = { details: { ...d }, design: { ...design }, biz };
    let thumb = { icon: 'card' };
    try { thumb = { src: await thumbFrom(await renderCard({ ...snap, width: 480 }), { size: 240 }), alt: t('The front of the card'), fit: 'contain' }; } catch (e) {}
    const made = {};
    const r = await openDownloadSheet({
      title: `${snap.details.biz || t('Business card')} · ${t('business card')}`, subtitle: `${t(LAYOUTS.find(l => l.id === snap.design.layout).label)} · 2100 × 1200 px${sample ? ` · ${t('Sample')}` : ''}`, thumb,
      formats: [
        { id: 'png', label: 'PNG picture', ext: 'png', mime: 'image/png', filename: `${base()}-card.png`, make: async () => (made.png = await cardPNG(snap)) },
        { id: 'pdf', label: 'PDF to print', ext: 'pdf', mime: 'application/pdf', filename: `${base()}-card.pdf`, make: async () => (made.pdf = await cardPDF(snap)) },
      ], defaultFormat: 'png',
      note: t('The picture is for WhatsApp, posts and your phone. The PDF prints at business card size, 3.5 × 2 in.'),
    });
    if (r?.saved && made[r.format]) {
      const sig = `${JSON.stringify(snap.details)}|${JSON.stringify(snap.design)}|${r.format}`;
      if (!kept.has(sig)) { kept.add(sig); addMade({ businessId: idOf(biz), kind: 'card', title: `${snap.details.biz || t('Business card')} · ${t('business card')}`, ext: r.format, mime: r.format === 'pdf' ? 'application/pdf' : 'image/png', thumb: thumb.src || null }, made[r.format]).catch(() => {}); }
    }
  });
  ctx.onCleanup(bindDownload($('.bc-vcf .dl'), async () => ({ filename: `${base()}.vcf`, mime: 'text/vcard;charset=utf-8', data: cardVCF(d, biz) }), { name: t('Contact card') }));

  /* ---------------------------------------------------------------- phone: the card follows you down to its colour circles */
  // While "Make it yours" is on screen and the card itself has scrolled away, a small live copy of the card sits under
  // the top bar, so pressing and moving on a colour circle shows the card changing (gap card-wheel-no-preview).
  let miniOn = false, miniTm = 0;
  const mini = $('.bc-mini'), miniCv = $('.bc-mini__cv');
  mini.style.aspectRatio = `${W} / ${H}`;
  function copyMini() {
    const w = Math.round((mini.clientWidth || 188) * Math.min(2, window.devicePixelRatio || 1)); if (!w) return;
    if (miniCv.width !== w) { miniCv.width = w; miniCv.height = Math.round(w * H / W); }
    const g = miniCv.getContext('2d'); g.clearRect(0, 0, miniCv.width, miniCv.height); g.drawImage(cv, 0, 0, miniCv.width, miniCv.height);
  }
  const showMini = v => {
    if (v === miniOn) return; miniOn = v; clearTimeout(miniTm);
    if (v) { mini.hidden = false; copyMini(); requestAnimationFrame(() => mini.classList.add('is-on')); }
    else { mini.classList.remove('is-on'); miniTm = setTimeout(() => { if (!miniOn) mini.hidden = true; }, ctx.reduceMotion ? 0 : 220); }
  };
  ctx.onCleanup(() => clearTimeout(miniTm));
  if ('IntersectionObserver' in window) {
    let stageAway = false, toolsIn = false;
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.target === stage) stageAway = !e.isIntersecting && e.boundingClientRect.top < 0; else toolsIn = e.isIntersecting; });
      showMini(!isDesktop() && stageAway && toolsIn);
    }, { threshold: 0, rootMargin: '-60px 0px 0px 0px' });
    io.observe(stage); io.observe($('.bs'));
    ctx.onCleanup(() => io.disconnect());
  }
  on(mini, 'click', () => stage.scrollIntoView({ behavior: ctx.reduceMotion ? 'auto' : 'smooth', block: 'center' }));

  /* ---------------------------------------------------------------- first paint + the one orchestrated moment */
  size(); paint();
  fontsReady().then(() => { if (root.isConnected) paint(); });
  refreshQR({ now: true });
  if (ctx.reduceMotion) stage.classList.remove('is-pre');
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelector('.bc-hero').classList.add('is-in');
    if (ctx.reduceMotion) return;
    stage.classList.remove('is-pre'); stage.classList.add('is-enter');
    const t1 = setTimeout(glint, 1000), t2 = setTimeout(() => stage.classList.remove('is-enter'), 1500);
    ctx.onCleanup(() => { clearTimeout(t1); clearTimeout(t2); });
  }));
}
