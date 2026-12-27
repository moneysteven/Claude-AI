// Meet Conroy · downloads that really work (item 140).
//
//   const r = await save({ filename: 'invoice-INV-0042.pdf', mime: 'application/pdf', data: blobOrString });
//   r = { ok, method: 'artifact'|'share'|'download'|'preview', where, cancelled?, code?, blob, text?, url? }
//
// Where it saves:
//   - Inside a claude.ai Artifact: claude.use('downloads') → downloads.save({filename, data}) (viewer confirms).
//     If that capability is missing (null) or the extension is not allowed there (e.g. .vcf), the result is
//     { method: 'preview' } and the UI shows the file's text or image with Copy instead.
//   - Real app: a Blob + <a download>. On iPhone, the share sheet (navigator.share({files})) when available,
//     so people can pick Save to Files or Photos. Android and computers get a normal download.
// Generators (all lazy, nothing loads until first use): makePDF, makeZip, csv, vcard, qrSVG, qrPNG.
// makePDF draws every document in the house document style from docStyle(business) (CHANGES §6); docTheme() gives
// the same colours to HTML previews so a preview matches its PDF. Downloading never touches plan usage.
import { parseHex, normHex, contrast, textOn, mix } from './color.js';

const VENDOR = {
  jspdf: new URL('../vendor/jspdf.umd.min.js', import.meta.url).href,
  jszip: new URL('../vendor/jszip.min.js', import.meta.url).href,
  qr: new URL('../vendor/qrcode.js', import.meta.url).href,
};
// extensions the claude.ai downloads capability accepts (runtime contract 0.2.47)
const ARTIFACT_EXT = new Set('gif png jpg jpeg webp mp4 webm txt json md docx pptx epub csv ttf html svg pdf xlsx zip'.split(' '));
const TEXT_MIME = /^(text\/|application\/(json|xml|javascript)|image\/svg)/;

export const MIME = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml',
  mp4: 'video/mp4', txt: 'text/plain;charset=utf-8', md: 'text/markdown;charset=utf-8', csv: 'text/csv;charset=utf-8',
  vcf: 'text/vcard;charset=utf-8', zip: 'application/zip', json: 'application/json', epub: 'application/epub+zip',
};

/* ------------------------------------------------------------------ environment */
export const inArtifact = () => { try { return !!(window.claude && typeof window.claude.use === 'function'); } catch (e) { return false; } };
export const framed = () => { try { return window.self !== window.top; } catch (e) { return true; } };
export function platform() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}
let capPromise = null;
/** The claude.ai downloads namespace, or null. Memoised; call early to warm it. */
export function capability() {
  if (!capPromise) capPromise = inArtifact() ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
  return capPromise;
}
export function canShareFiles() {
  try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] })); } catch (e) { return false; }
}

/* ------------------------------------------------------------------ helpers */
export const extOf = name => (String(name).split('.').pop() || '').toLowerCase();
export function slug(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'meet-conroy';
}
export function toBlob(data, mime = 'application/octet-stream') {
  if (data instanceof Blob) return data;
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) return new Blob([data], { type: mime });
  return new Blob([String(data ?? '')], { type: mime });
}
export function fmtBytes(n) {
  if (n == null || isNaN(n)) return '';
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1048576).toFixed(n < 10 * 1048576 ? 1 : 0)} MB`;
}
export async function fetchBlob(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  return r.blob();
}
/** Size of a local file without downloading it twice (HEAD, then GET as a fallback). */
export async function fetchSize(url) {
  try { const r = await fetch(url, { method: 'HEAD' }); const n = Number(r.headers.get('content-length')); if (r.ok && n) return n; } catch (e) {}
  try { return (await fetchBlob(url)).size; } catch (e) { return null; }
}
export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('Canvas export failed'))), type, quality));
}
function whereText(method) {
  const p = platform();
  if (method === 'artifact') return 'Saved. It is in the place you picked.';
  if (method === 'share') return 'Sent to the app you picked. If you chose Save to Files or Save Image, the copy is on your phone.';
  if (p === 'ios') return 'Usually in Files, in your Downloads folder.';
  if (p === 'android') return 'Usually in your Downloads. Images can show in your Gallery.';
  return "Find it in your browser's downloads.";
}

/* ------------------------------------------------------------------ save */
/**
 * Save a file to this device.
 * @param {{filename:string, mime?:string, data:Blob|string|ArrayBuffer|ArrayBufferView, title?:string, prefer?:'auto'|'share'|'download'}} o
 */
export async function save({ filename, mime, data, title, prefer = 'auto' }) {
  const ext = extOf(filename);
  const type = mime || MIME[ext] || 'application/octet-stream';
  const blob = toBlob(data, type);
  if (!blob.size) return { ok: false, method: 'none', code: 'empty', blob, where: 'That file came out empty. Try again.' };

  if (inArtifact()) {
    const ns = await capability();
    if (ns && ARTIFACT_EXT.has(ext)) {
      try {
        const r = await ns.save({ filename, data: blob });
        return { ok: true, method: 'artifact', status: r && r.status, blob, where: whereText('artifact') };
      } catch (e) {
        const code = (e && e.code) || 'unavailable';
        if (code === 'declined') return { ok: false, cancelled: true, method: 'artifact', code, blob, where: 'No problem. Nothing was saved.' };
        if (code === 'rate_limited') return { ok: false, method: 'artifact', code, blob, where: 'One moment, a save is already open. Try again in a second.' };
        return preview(blob, filename, code);
      }
    }
    if (framed()) return preview(blob, filename, ns ? 'rejected_extension' : 'unavailable');
  }

  const p = platform();
  const wantShare = prefer === 'share' || (prefer === 'auto' && p === 'ios');
  if (wantShare && prefer !== 'download' && navigator.share) {
    try {
      const file = new File([blob], filename, { type: blob.type || type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: title || filename });
        return { ok: true, method: 'share', blob, where: whereText('share') };
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return { ok: false, cancelled: true, method: 'share', blob, where: 'No problem. Nothing was saved.' };
      // NotAllowedError (activation expired) etc. → fall through to a normal download
    }
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return { ok: true, method: 'download', blob, where: whereText('download') };
  } catch (e) {
    return preview(blob, filename, 'download_failed');
  }
}

async function preview(blob, filename, code) {
  const out = { ok: false, method: 'preview', code, blob, filename, where: "This preview can't save files directly. Copy it below instead." };
  if (TEXT_MIME.test(blob.type) || /\.(txt|md|csv|vcf|svg|json)$/i.test(filename)) out.text = await blob.text();
  else out.url = URL.createObjectURL(blob);
  return out;
}

/* ------------------------------------------------------------------ lazy vendor loaders (one <script> each, once) */
const pending = {};
function loadScript(src, get) {
  const have = get(); if (have) return Promise.resolve(have);
  if (!pending[src]) pending[src] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => (get() ? res(get()) : rej(new Error('Loaded but missing global: ' + src)));
    s.onerror = () => { delete pending[src]; rej(new Error('Could not load ' + src)); };
    document.head.appendChild(s);
  });
  return pending[src];
}
/** → the jsPDF constructor (every document it makes prints text in any script: see "PDF text in any script" below) */
export const loadJsPDF = () => loadScript(VENDOR.jspdf, () => window.jspdf && window.jspdf.jsPDF).then(anyScript);
/** → the JSZip constructor */
export const loadJSZip = () => loadScript(VENDOR.jszip, () => window.JSZip);
/** → the qrcode-generator factory: qrcode(typeNumber, ecc) */
export const loadQR = () => loadScript(VENDOR.qr, () => window.qrcode);

/* ------------------------------------------------------------------ text formats */
/** CSV (RFC 4180, CRLF, UTF-8 BOM so Excel reads J$ and accents). rows: arrays, or objects + headers.
 *  A text cell a spreadsheet would run as a formula (it starts with = @ + - or a tab: "CSV injection", e.g. a customer
 *  named =HYPERLINK(…)) gets a leading ' so it opens as plain text. Numbers and phone numbers (+1 876 555 0100, -250) stay as they are. */
const formulaSafe = s => (/^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-][\d\s().,]*$/.test(s)) ? `'${s}` : s);
export function csv(rows, headers) {
  const cell = v => { const s = v == null ? '' : typeof v === 'number' ? String(v) : formulaSafe(String(v)); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  let lines = [];
  if (rows.length && !Array.isArray(rows[0])) {
    const keys = headers || Object.keys(rows[0]);
    lines.push(keys.map(cell).join(','));
    rows.forEach(r => lines.push(keys.map(k => cell(r[k])).join(',')));
  } else {
    if (headers) lines.push(headers.map(cell).join(','));
    rows.forEach(r => lines.push(r.map(cell).join(',')));
  }
  return '\ufeff' + lines.join('\r\n') + '\r\n';
}
/** vCard 3.0 text for the Business Card. */
export function vcard({ name, org, title, tel, whatsapp, email, url, address, note } = {}) {
  const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${e(name || org)}`, `N:${e(name || '')};;;;`];
  if (org) L.push(`ORG:${e(org)}`);
  if (title) L.push(`TITLE:${e(title)}`);
  if (tel) L.push(`TEL;TYPE=WORK,VOICE:${tel}`);
  if (whatsapp) L.push(`TEL;TYPE=CELL:+${String(whatsapp).replace(/\D/g, '')}`);
  if (email) L.push(`EMAIL;TYPE=WORK:${email}`);
  if (url) L.push(`URL:${url}`);
  if (address) L.push(`ADR;TYPE=WORK:;;${e(address)};;;;Jamaica`);
  if (note) L.push(`NOTE:${e(note)}`);
  L.push('END:VCARD');
  return L.join('\r\n') + '\r\n';
}

/* ------------------------------------------------------------------ QR */
/** SVG markup for a QR code. opts: { ecc:'L'|'M'|'Q'|'H', margin:4, dark:'#0C0D13', light:'#FFFFFF', size:512 } */
export async function qrSVG(text, { ecc = 'M', margin = 4, dark = '#0C0D13', light = '#FFFFFF', size = 512 } = {}) {
  const qrcode = await loadQR();
  const q = qrcode(0, ecc); q.addData(String(text)); q.make();
  const n = q.getModuleCount(), total = n + margin * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}
/** PNG Blob of a QR code at `size` px. */
export async function qrPNG(text, { size = 1024, ...opts } = {}) {
  const svg = await qrSVG(text, { ...opts, size });
  const img = new Image(); img.decoding = 'async';
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, size, size);
  return canvasToBlob(c, 'image/png');
}

/* ------------------------------------------------------------------ ZIP */
/** files: [{ name, data?: Blob|string|ArrayBuffer, url?: string }] → Blob (application/zip) */
export async function makeZip(files, { onProgress } = {}) {
  const JSZip = await loadJSZip();
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f.url ? await fetchBlob(f.url) : f.data);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 6 } },
    meta => onProgress && onProgress(meta.percent / 100));
}

/* ------------------------------------------------------------------ PDF: the premium document style (CHANGES §6) */
// Every PDF the app makes (invoices, quotes, reports, health checks, chat transcripts, notes, targets) comes out of
// makePDF() in one house style taken from docStyle(business) (js/house-style.js, "Documents" in content/house-style.md):
// a brand-colour header band with the business name, a strong type scale, airy tables with hairlines (no zebra), a
// highlighted total card, a payment box, page numbers and a quiet footer. Multi-page safe: tables repeat their header,
// long rows and paragraphs flow on to the next page, cards never split.
// Text in any script: Latin stays real vector text in the PDF standard fonts (Helvetica, Times); anything else is drawn
// by the browser (see "PDF text in any script" below). The document follows the app's language: its labels go through
// the dictionary, and in a right-to-left language (Arabic) the whole page is laid out right to left.

const WIN_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
const winAnsi = s => { for (const ch of String(s)) { const c = ch.codePointAt(0); if (!(c === 10 || c === 13 || c === 9 || (c >= 32 && c < 127) || (c >= 160 && c < 256) || WIN_EXTRA.has(ch))) return false; } return true; };
/**
 * Text the PDF standard fonts can print on their own: accents kept (é, ñ), other marks dropped (ş → s), anything else
 * → '?'. makePDF and loadJsPDF documents no longer need it (they print every script); kept for code that wants a
 * plain WinAnsi string.
 */
export function pdfSafe(s) {
  const str = String(s ?? '');
  if (winAnsi(str)) return str;
  let out = '';
  for (const ch of str) {
    if (winAnsi(ch)) { out += ch; continue; }
    if (/[ -​  　]/.test(ch)) { out += ' '; continue; }
    if (ch === '−' || ch === '‐' || ch === '‑') { out += '-'; continue; }
    if (ch === '→') { out += '->'; continue; }
    if (ch === '✓' || ch === '✔') { out += '•'; continue; }
    const base = ch.normalize('NFKD').replace(/[̀-ͯ᪰-᫿᷀-᷿]/g, '');
    out += base && winAnsi(base) ? base : (ch.normalize('NFC') === ch && /\p{L}|\p{N}/u.test(ch) ? '?' : '');
  }
  return out;
}

/* ------------------------------------------------------------------ PDF text in any script */
// jsPDF's standard fonts print WinAnsi only. Every document from loadJsPDF() (makePDF, and the views that draw with jsPDF
// themselves) gets text(), getTextWidth(), splitTextToSize() and setProperties() patched when it is created:
//   - a line the standard fonts can print goes to jsPDF untouched: real vector text, exactly as before;
//   - a run that needs other glyphs (Arabic, Devanagari, Chinese, Japanese, Korean, Cyrillic, Vietnamese, ş ğ ő…) is
//     drawn by the browser itself on a canvas (its own fonts, shaping and bidi; Arabic right to left) at 4 px per pt and
//     placed as a transparent picture on the same baseline, at the same size, weight and colour. Widths and line breaks
//     are measured with the same canvas font, so align, letter spacing and wrapping keep working.
// Words the standard fonts can print stay vector inside a mostly-Latin line ("Invoice for 王小红"); a line that is mostly
// another script, or holds any right-to-left letter, is drawn whole (one font, correct bidi order). Its base direction
// comes from its first letter, or from the text option { mcDir: 'ltr' | 'rtl' | 'auto' } (makePDF sets the document's
// own direction for labels and asks for 'auto' on paragraphs a person may have typed in another script).
// File metadata (title, author…) outside Latin-1 is written as UTF-16, so the viewer's title bar reads right too.
const PX = 4;                                                       // canvas px per pt (≈ 288 dpi)
const RTL_CH = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const NO_TRACK = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u0900-\u0DFF\u0E00-\u0EFF\u0F00-\u0FFF\u1000-\u109F\u1780-\u17FF\u1800-\u18AF]/;   // joined / clustered scripts: never letter-spaced
const KANA = /[\u3040-\u30FF\u31F0-\u31FF\uFF66-\uFF9F]/, HANGUL = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7FF]/, HAN = /[\u2E80-\u2FDF\u3000-\u303F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF00-\uFF60]/;
const ARABIC = /[\u0600-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/, HEBREW = /[\u0590-\u05FF\uFB1D-\uFB4F]/, INDIC = /[\u0900-\u0DFF]/;
const NO_SPACE = /[\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF\u3000-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF00-\uFF60]/;   // written without spaces: a line may break between words
const LATIN_FACES = { helvetica: 'Helvetica, Arial, "Liberation Sans", "Noto Sans", "Segoe UI", Roboto', times: '"Times New Roman", Times, "Liberation Serif", "Noto Serif", Georgia', courier: '"Courier New", Courier, "Liberation Mono", monospace' };
const SCRIPT_FACES = {
  arabic: ['"Geeza Pro", "Noto Sans Arabic", "Noto Naskh Arabic", Tahoma, "Segoe UI", "DejaVu Sans"', '"Noto Naskh Arabic", "Times New Roman", "Geeza Pro", "Noto Sans Arabic", "DejaVu Sans"'],
  hebrew: ['"Arial Hebrew", "Noto Sans Hebrew", Arial, "DejaVu Sans"', '"Noto Serif Hebrew", "Times New Roman", "Arial Hebrew", "DejaVu Sans"'],
  indic: ['"Kohinoor Devanagari", "Noto Sans Devanagari", "Nirmala UI", Mangal, "Noto Sans", FreeSans', '"Noto Serif Devanagari", "Devanagari MT", "Kohinoor Devanagari", "Nirmala UI", FreeSerif'],
  ja: ['"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", Meiryo, "Noto Sans JP", "Noto Sans CJK JP", "Source Han Sans JP", IPAGothic', '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Noto Serif CJK JP"'],
  ko: ['"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Noto Sans CJK KR", "Source Han Sans KR", NanumGothic', '"AppleMyungjo", Batang, "Noto Serif KR", "Noto Serif CJK KR"'],
  zh: ['"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "WenQuanYi Zen Hei"', '"Songti SC", STSong, SimSun, "Noto Serif SC", "Noto Serif CJK SC"'],
};
/** The glyphs the standard fonts lack but have a plain stand-in for (as before: → becomes ->). */
const prep = s => (winAnsi(s) ? s : s.replace(/[\u2000-\u200A\u202F\u205F]/g, ' ').replace(/\u200B/g, '').replace(/[\u2212\u2010\u2011]/g, '-').replace(/\u2192/g, '->').replace(/[\u2713\u2714]/g, '•'));
/** 'rtl' | 'ltr' from the first strong letter, or `fallback` when there is none. */
export function textDir(s, fallback = 'ltr') {
  for (const ch of String(s ?? '')) { if (RTL_CH.test(ch) || ch === '\u200F') return 'rtl'; if (ch === '\u200E' || /\p{L}/u.test(ch)) return 'ltr'; }
  return fallback;
}
/** False for text that must never be letter-spaced or drawn letter by letter (Arabic joins; Devanagari, Thai… cluster). */
export const canTrack = s => !NO_TRACK.test(String(s ?? ''));
const appLang = () => { try { return document.documentElement.lang || 'en'; } catch (e) { return 'en'; } };
function cjkOf(s) {
  if (KANA.test(s)) return 'ja';
  if (HANGUL.test(s)) return 'ko';
  if (!HAN.test(s)) return null;
  const l = appLang().toLowerCase();
  return l.startsWith('ja') ? 'ja' : l.startsWith('ko') ? 'ko' : 'zh';
}
let measureCtx = null, drawCanvas = null;
const ctx2d = () => {
  if (!measureCtx) { const c = document.createElement('canvas'); c.width = c.height = 8; measureCtx = c.getContext('2d'); }
  return measureCtx;
};
/** The canvas state for a run in the doc's current font: { font, px, color, family, lang, track } */
function runStyle(doc, s) {
  const f = doc.getFont() || {}, name = String(f.fontName || 'helvetica').toLowerCase(), st = String(f.fontStyle || 'normal').toLowerCase();
  const family = name in LATIN_FACES ? name : 'helvetica', serif = family === 'times' ? 1 : 0;
  const faces = [LATIN_FACES[family]];
  if (ARABIC.test(s)) faces.push(SCRIPT_FACES.arabic[serif]);
  if (HEBREW.test(s)) faces.push(SCRIPT_FACES.hebrew[serif]);
  if (INDIC.test(s)) faces.push(SCRIPT_FACES.indic[serif]);
  const cjk = cjkOf(s);
  if (cjk) { if (serif) faces.push(SCRIPT_FACES[cjk][1]); faces.push(SCRIPT_FACES[cjk][0]); }
  faces.push(serif ? 'serif' : family === 'courier' ? 'monospace' : 'sans-serif');
  const px = doc.getFontSize() * PX;
  const weight = /bold/.test(st) ? '700' : '400', italic = /italic|oblique/.test(st) ? 'italic ' : '';
  let color = '#000000'; try { const c = doc.getTextColor(); if (/^#[0-9a-f]{6}$/i.test(c)) color = c; } catch (e) {}
  const tag = cjk === 'ja' ? 'ja' : cjk === 'ko' ? 'ko' : cjk === 'zh' ? 'zh-Hans' : ARABIC.test(s) ? 'ar' : appLang();
  return { font: `${italic}${weight} ${px}px ${faces.join(', ')}`, px, color, lang: tag, track: !NO_TRACK.test(s) };
}
function applyCtx(g, st, dir, cs) {
  g.font = st.font; g.direction = dir; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if ('lang' in g) { try { g.lang = st.lang; } catch (e) {} }
  if ('letterSpacing' in g) g.letterSpacing = st.track && cs ? `${cs * PX}px` : '0px';
}
/** Advance width (pt) of a run drawn by the canvas, letter spacing included (as the PDF's Tc: after every letter). */
function rasterWidth(doc, s, dir, cs) {
  const g = ctx2d(), st = runStyle(doc, s); applyCtx(g, st, dir, cs);
  let w = g.measureText(s).width / PX;
  if (cs && st.track && !('letterSpacing' in g)) w += cs * [...s].length;
  return w;
}
/**
 * Split one line into runs: [{ s, raster, dir }]. Vector runs are plain WinAnsi; raster runs need the browser.
 * A line with a right-to-left letter, or mostly words in another script, is one raster run.
 */
function runsOf(s, docDir = 'ltr', base = 'auto') {
  if (winAnsi(s)) return [{ s, raster: false }];
  if (RTL_CH.test(s)) return [{ s, raster: true, dir: base === 'rtl' || base === 'ltr' ? base : textDir(s, docDir) }];
  const parts = s.split(/(\s+)/).filter(p => p !== '');
  const cls = parts.map(p => (/^\s+$/.test(p) ? 'sp' : winAnsi(p) ? 'v' : 'r'));
  const words = cls.filter(c => c !== 'sp'), nr = words.filter(c => c === 'r').length;
  if (nr * 2 >= words.length) return [{ s, raster: true, dir: 'ltr' }];
  const near = (i, step) => { let j = i + step; while (j >= 0 && j < parts.length && cls[j] === 'sp') j += step; return cls[j]; };
  for (let pass = 0; pass < 2; pass++) parts.forEach((p, i) => {   // digits and signs between two raster words join them
    if (cls[i] === 'v' && !/[A-Za-z\u00C0-\u00FF]/.test(p) && near(i, -1) === 'r' && near(i, 1) === 'r') cls[i] = 'r';
  });
  parts.forEach((p, i) => { if (cls[i] === 'sp') cls[i] = near(i, -1) === 'r' && near(i, 1) === 'r' ? 'r' : 'v'; });
  const runs = [];
  parts.forEach((p, i) => { const raster = cls[i] === 'r', last = runs[runs.length - 1]; if (last && last.raster === raster) last.s += p; else runs.push({ s: p, raster, dir: 'ltr' }); });
  return runs;
}
// After Arabic letters, Unicode reads digits as Arabic numbers, and a hyphen or space between two of them then flips the
// groups ("876-555-0199" would print as "0199-555-876"). Digit groups joined by separators are kept left to right.
const NUM_RUN = /(?:\+\s?)?\d+(?:[-\s.\/():]+\d+)+/g;
const isolateNumbers = s => (RTL_CH.test(s) ? s.replace(NUM_RUN, m => `\u200E${m}\u200E`) : s);
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }

/** Patch one jsPDF document (called on every new document). */
function patchDoc(doc) {
  if (doc.__mcAny) return;
  doc.__mcAny = true;
  const text0 = doc.text, width0 = doc.getTextWidth, split0 = doc.splitTextToSize, image0 = doc.addImage, props0 = doc.setProperties;
  const k = () => doc.internal.scaleFactor;                              // pt per user unit
  const images = new Set();                                             // pictures already in this file (same words, font and colour: drawn once)
  // a line's runs with their advances (user units; letter spacing after every letter, as the PDF's Tc does)
  function measured(s, cs, base) {
    const runs = runsOf(s, doc.__mcDir || 'ltr', base || doc.__mcBase || 'auto');
    let tracked = false;
    const widths = runs.map(r => {
      if (!r.raster) { tracked = !!cs; return width0.call(doc, r.s) + cs * r.s.length; }
      const st = runStyle(doc, r.s); tracked = !!(cs && st.track);
      return rasterWidth(doc, r.s, r.dir, cs) / k();
    });
    const total = widths.reduce((a, b) => a + b, 0) - (tracked ? cs : 0);   // the spacing after the last letter is not part of its width
    return { runs, widths, total: Math.max(0, total) };
  }
  const lineWidth = (s, cs = 0) => measured(prep(String(s ?? '')), +cs || 0).total;
  function drawRaster(s, x, y, dir, cs) {
    if (!s.trim()) return;
    s = isolateNumbers(s);
    const st = runStyle(doc, s), g0 = ctx2d();
    applyCtx(g0, st, dir, cs);
    const m = g0.measureText(s);
    const asc = Math.ceil(Math.max(m.fontBoundingBoxAscent || 0, m.actualBoundingBoxAscent || 0, st.px * .92));
    const desc = Math.ceil(Math.max(m.fontBoundingBoxDescent || 0, m.actualBoundingBoxDescent || 0, st.px * .28));
    const left = Math.ceil(Math.max(0, m.actualBoundingBoxLeft || 0));
    const right = Math.ceil(Math.max(m.width, m.actualBoundingBoxRight || 0));
    const pad = 2, cw = Math.min(16384, left + right + pad * 2), ch = asc + desc + pad * 2;
    const u = 1 / (PX * k());                                           // canvas px → user units
    const key = `mc${hashStr([st.font, st.color, st.lang, dir, cs, s].join('|'))}`;
    let data = null;
    if (!images.has(key)) {
      if (!drawCanvas) drawCanvas = document.createElement('canvas');
      const c = drawCanvas; c.width = cw; c.height = ch;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.clearRect(0, 0, cw, ch); applyCtx(g, st, dir, cs); g.fillStyle = st.color;
      g.fillText(s, pad + left, pad + asc);
      data = g.getImageData(0, 0, cw, ch);
      const d = data.data, [r, gg, b] = rgb(st.color);
      if (!/\p{Extended_Pictographic}/u.test(s)) for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; }   // one colour, only the alpha varies: no dark fringes, packs small (a typed emoji keeps its colours)
      images.add(key);
    }
    image0.call(doc, data || { data: new Uint8ClampedArray(4), width: 1, height: 1 }, 'RGBA', x - (pad + left) * u, y - (pad + asc) * u, cw * u, ch * u, key, 'FAST');
  }
  function drawLine(s, x, y, o) {
    const cs = +o.charSpace || 0, { runs, widths, total } = measured(s, cs, o.mcDir);
    let xx = o.align === 'right' ? x - total : o.align === 'center' ? x - total / 2 : x;
    const vo = {}; if (o.charSpace != null) vo.charSpace = o.charSpace; if (o.renderingMode) vo.renderingMode = o.renderingMode;
    runs.forEach((r, i) => {
      if (r.raster) drawRaster(r.s, xx, y, r.dir, cs);
      else text0.call(doc, r.s, xx, y, vo);
      xx += widths[i];
    });
  }

  doc.text = function (text, x, y, options, transform) {
    if (typeof text === 'number' && typeof x === 'number' && (typeof y === 'string' || Array.isArray(y))) return text0.apply(this, arguments);   // legacy (x, y, text)
    const list = Array.isArray(text) ? text.map(v => String(v ?? '')) : [String(text ?? '')];
    if (list.every(winAnsi)) return text0.apply(this, arguments);
    const fixed = list.map(prep);
    if (fixed.every(winAnsi)) return text0.call(this, Array.isArray(text) ? fixed : fixed[0], x, y, options, transform);
    const o = options && typeof options === 'object' ? options : {};
    let lines = fixed.flatMap(s => s.split(/\r\n|\r|\n/));
    if (o.maxWidth) lines = doc.splitTextToSize(lines.join('\n'), o.maxWidth);
    const step = doc.getFontSize() * (o.lineHeightFactor || doc.getLineHeightFactor()) / k();
    const plain = { ...o }; delete plain.maxWidth;
    lines.forEach((s, i) => (winAnsi(s) ? text0.call(this, s, x, y + i * step, plain) : drawLine(s, x, y + i * step, o)));
    return this;
  };
  doc.getTextWidth = function (text) {
    const s = String(text ?? '');
    return winAnsi(s) ? width0.call(this, s) : lineWidth(s, 0);
  };
  /** Width of one line as text() draws it with letter spacing `cs` (the spacing after the last letter left out). */
  doc.mcWidth = (s, cs = 0) => { s = String(s ?? ''); return winAnsi(s) ? width0.call(doc, s) + cs * Math.max(0, s.length - 1) : lineWidth(s, cs); };
  doc.splitTextToSize = function (text, maxlen, options) {
    if (Array.isArray(text)) return text.flatMap(t => this.splitTextToSize(t, maxlen, options));
    const s = String(text ?? '');
    if (winAnsi(s)) return split0.call(this, s, maxlen, options);
    const fixed = prep(s);
    if (winAnsi(fixed)) return split0.call(this, fixed, maxlen, options);
    const size0 = doc.getFontSize(), o = options || {};
    if (o.fontSize) doc.setFontSize(o.fontSize);
    try { return fixed.split(/\r\n|\r|\n/).flatMap(p => (winAnsi(p) ? split0.call(this, p, maxlen, options) : keepDir(p, wrap(p, maxlen)))); }
    finally { if (o.fontSize) doc.setFontSize(size0); }
  };
  // a wrapped line keeps its paragraph's direction: an Arabic paragraph's line that starts with "J$500" still reads
  // right to left (an invisible RLM / LRM mark in front says so to the canvas, and to textDir())
  function keepDir(p, lines) {
    if (lines.length < 2 || !RTL_CH.test(p)) return lines;
    const dir = textDir(p, doc.__mcDir || 'ltr');
    return lines.map(l => (l && textDir(l, dir) !== dir ? (dir === 'rtl' ? '\u200F' : '\u200E') + l : l));
  }
  // Greedy line breaking: at spaces, and between words of scripts written without spaces (Chinese, Japanese, Thai…;
  // Intl.Segmenter finds the words). Closing marks stay with the word before, opening marks with the word after.
  function wrap(p, max) {
    if (!p.trim()) return [''];
    const fits = s => lineWidth(s.trimEnd()) <= max + .01;
    let seg = null; try { seg = new Intl.Segmenter(appLang(), { granularity: 'word' }); } catch (e) {}
    const pieces = seg ? [...seg.segment(p)].map(x => ({ s: x.segment, word: !!x.isWordLike }))
      : p.split(/(\s+)/).filter(Boolean).flatMap(w => (NO_SPACE.test(w) ? [...w] : [w])).map(s => ({ s, word: /[\p{L}\p{N}]/u.test(s) }));
    const units = [];
    let glue = false;
    for (const x of pieces) {
      const space = /^\s+$/.test(x.s), opener = /^[\p{Ps}\p{Pi}]+$/u.test(x.s), last = units.length - 1;
      const cjkEdge = last >= 0 && (NO_SPACE.test(units[last].slice(-1)) || NO_SPACE.test(x.s[0]));
      if (last >= 0 && (glue || space || (!x.word && !opener) || (!cjkEdge && !/\s$/.test(units[last])))) units[last] += x.s;
      else units.push(x.s);
      glue = opener;
    }
    const out = []; let line = '';
    for (const u of units) {
      if (!line) line = u.replace(/^\s+/, '');
      else if (fits(line + u)) line += u;
      else { out.push(line.trimEnd()); line = u.replace(/^\s+/, ''); }
      while (line && !fits(line)) {                       // one word wider than the line: break it between letters
        const gs = graphemes(line); let n = gs.length - 1;
        while (n > 1 && !fits(gs.slice(0, n).join(''))) n--;
        out.push(gs.slice(0, n).join('').trimEnd()); line = gs.slice(n).join('').replace(/^\s+/, '');
        if (n <= 1) break;
      }
    }
    if (line || !out.length) out.push(line.trimEnd());
    return out;
  }
  const graphemes = s => { try { return [...new Intl.Segmenter(appLang(), { granularity: 'grapheme' }).segment(s)].map(x => x.segment); } catch (e) { return [...s]; } };
  // file metadata: UTF-16 (with its byte-order mark) when a value has anything outside Latin-1
  const meta = v => (typeof v === 'string' && /[^\x00-\xFF]/.test(v) ? '\xFE\xFF' + Array.from(v, ch => { let o = ''; for (let i = 0; i < ch.length; i++) { const c = ch.charCodeAt(i); o += String.fromCharCode(c >> 8, c & 255); } return o; }).join('') : v);
  doc.setProperties = doc.setDocumentProperties = function (p) {
    const q = {}; for (const key of Object.keys(p || {})) q[key] = meta(p[key]);
    return props0.call(this, q);
  };
}
function anyScript(jsPDF) {
  if (jsPDF && !jsPDF.__mcAny) {
    jsPDF.__mcAny = true;
    jsPDF.API.events.push(['initialized', function () { try { patchDoc(this); } catch (e) { console.warn('[downloads] PDF text in any script is off for this document', e); } }]);
    // jsPDF 2.5.1 keeps an RGBA picture's alpha but never writes it (the picture comes out as a solid box) and stores it
    // uncompressed. Text pictures need both: the colour plane and a soft mask, each Flate-compressed (rows with the PNG
    // "Up" predictor, which packs letter shapes well).
    const flate = s => jsPDF.API.processDataByFilters(s, ['FlateEncode']).data;
    jsPDF.API.processRGBA = function (img, index, alias) {
      const d = img.data, w = img.width, h = img.height, toStr = this.__addimage__.arrayBufferToBinaryString;
      const col = new Uint8Array((w * 3 + 1) * h), mask = new Uint8Array((w + 1) * h);
      let opaque = true;
      for (let yy = 0; yy < h; yy++) {
        const rc = yy * (w * 3 + 1), rm = yy * (w + 1);
        col[rc] = 2; mask[rm] = 2;                                         // filter byte: Up
        for (let xx = 0; xx < w; xx++) {
          const i = (yy * w + xx) * 4, up = i - w * 4, a = d[i + 3];
          if (a !== 255) opaque = false;
          for (let c = 0; c < 3; c++) col[rc + 1 + xx * 3 + c] = (d[i + c] - (yy ? d[up + c] : 0)) & 255;
          mask[rm + 1 + xx] = (a - (yy ? d[up + 3] : 0)) & 255;
        }
      }
      return { data: flate(toStr(col)), sMask: opaque ? undefined : flate(toStr(mask)), filter: 'FlateDecode', predictor: 15,
        decodeParameters: `/Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${w}`,
        colorSpace: 'DeviceRGB', bitsPerComponent: 8, width: w, height: h, index, alias };
    };
  }
  return jsPDF;
}

let I18N = null;                                                       // js/i18n.js, once makePDF has loaded it
const fillNamed = (s, named) => (named ? String(s).replace(/\{([a-zA-Z_]\w*)\}/g, (m, k) => (named[k] != null ? String(named[k]) : m)) : String(s));
/** The app's dictionary, for the words a document adds itself (literal t('…') calls are collected for the dictionaries). */
const t = (s, named) => { try { return I18N ? I18N.t(s, named) : fillNamed(s, named); } catch (e) { return fillNamed(s, named); } };
const upper = s => { try { return String(s).toLocaleUpperCase(appLang()); } catch (e) { return String(s).toUpperCase(); } };
/**
 * Lay a page out right to left (Arabic): every shape, picture and line of text drawn at x lands at W − x, so the band,
 * tables, cards and bars mirror. Text keeps its own reading order; only where it sits changes.
 */
function mirror(doc, W) {
  const text1 = doc.text, rect1 = doc.rect, rr1 = doc.roundedRect, line1 = doc.line, circle1 = doc.circle, img1 = doc.addImage, link1 = doc.link;
  const k = doc.internal.scaleFactor;
  doc.text = function (text, x, y, o) {
    o = o && typeof o === 'object' ? o : {};
    const list = (Array.isArray(text) ? text : [text]).flatMap(v => String(v ?? '').split(/\r\n|\r|\n/));
    const cs = +o.charSpace || 0, step = doc.getFontSize() * (o.lineHeightFactor || doc.getLineHeightFactor()) / k;
    list.forEach((s, i) => {
      const w = doc.mcWidth(s, cs), left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
      text1.call(doc, s, W - left - w, y + i * step, { ...o, align: 'left' });
    });
    return doc;
  };
  doc.rect = function (x, y, w, h, st) { return rect1.call(doc, W - x - w, y, w, h, st); };
  doc.roundedRect = function (x, y, w, h, rx, ry, st) { return rr1.call(doc, W - x - w, y, w, h, rx, ry, st); };
  doc.line = function (x1, y1, x2, y2, st) { return line1.call(doc, W - x1, y1, W - x2, y2, st); };
  doc.circle = function (x, y, r, st) { return circle1.call(doc, W - x, y, r, st); };
  doc.addImage = function (img, fmt, x, y, w, h, ...rest) { return img1.call(doc, img, fmt, W - x - w, y, w, h, ...rest); };
  doc.link = function (x, y, w, h, o) { return link1.call(doc, W - x - w, y, w, h, o); };   // a link follows its words (the footer's credit)
}

const rgb = hex => parseHex(hex) || [0, 0, 0];
const near = (a, b, min) => contrast(a, b) < min;
const rgbDist = (a, b) => { const x = parseHex(a), y = parseHex(b); return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) : 999; };
/**
 * The final colours a document uses, from docStyle(business). The invoice preview (HTML) reads the same object, so
 * the screen and the PDF match exactly.
 *   docTheme(docStyle(biz)) → { band, onBand, onBandSoft, rule, soft, light, accent, ink, muted, line, lineStrong, paper, gold, goldText, goldSoft }
 */
export function docTheme(style) {
  const c = style.colors;
  let band = near(c.brand, '#FFFFFF', 1.3) ? c.brandDeep : c.brand;       // a near-white brand would vanish on paper
  // AA for the words on the band: deepen a mid-tone brand a little until white words read at 4.5:1
  for (let i = 0; i < 12 && Math.max(contrast(band, '#16151C'), contrast(band, '#F5F3EE')) < 4.5; i++) band = mix(band, '#000000', .07);
  const onBand = textOn(band);
  const dark = onBand === '#16151C';
  const metal = rgbDist(band, '#E2B85E') < 48;                               // a gold brand gets the app's own metal
  // the band's light: never lowers the contrast of its words (dark words: lighter on the left; light words: deeper on the right)
  const sheen = metal ? ['#F3D58C', band, '#C9974F'] : dark ? [mix(band, '#FFFFFF', .16), band, band] : [band, band, mix(band, '#000000', .16)];
  let onBandSoft = onBand;                                                   // the quieter words on the band, still AA everywhere on it
  for (const t of [.34, .28, .22, .16, .1, .05]) { const cand = mix(onBand, band, t); if (sheen.every(s => contrast(cand, s) >= 4.5)) { onBandSoft = cand; break; } }
  return {
    band, onBand, onBandSoft, sheen,
    rule: near(band, c.gold, 1.7) ? '#8A5F2E' : c.gold,                      // the gold hairline under the band
    soft: c.brandSoft, light: c.brandLight, accent: c.accentText,
    ink: c.ink, muted: c.muted, line: c.line, lineStrong: '#CFC9BE', paper: c.paper,
    gold: c.gold, goldText: c.goldText, goldSoft: '#FBF3E0',
  };
}

/**
 * A branded PDF (A4 by default) from simple blocks. Returns a Blob.
 * spec = {
 *   title, eyebrow?, subtitle?, meta?: ['Sample data', 'Week of 30 Nov'],
 *   business?: profile (default: the active business) · accent?: '#hex' (instead of the brand colour)
 *   kind?: 'Invoice' (band label, default eyebrow) · docNo?: 'INV-0042' · date?: '2 Dec 2026' (band, right)
 *   from?: ['Shop 4, Half Way Tree', '876-555-0142'] (band, under the business name; default from the profile)
 *   status?: { label: 'Paid', tone: 'success'|'warn'|'danger'|'neutral'|'brand' } (a badge beside the title)
 *   blocks: [
 *     { h: 'Heading' } | { p: 'Paragraph', muted?, size? } | { list: ['a','b'] } | { ol: ['first','second'] } |
 *     { kv: [['Subtotal','J$9,000'], ...], strong?: true }      (strong: the last row becomes the highlighted total card) |
 *     { table: { head: ['Item','Qty','Price'], rows: [[...]], align: ['left','right','right'], widths?: [3,1,1], bold?: [index] } } |
 *     { note: 'Boxed note', title? } | { rank: 1, title: 'Bottleneck', body: 'Evidence…', items?: [], tag? } | { space: 12 } |
 *     { image: dataURL, w, h, fmt? } |
 *     { parties: [{ k: 'Bill to', v: 'Simone W.', s: '876-555-0103' }, { k: 'Issued', v: '2 Dec 2026' }] } |
 *     { summary: { rows: [['Subtotal','J$9,000']], total: { label: 'Total due', value: 'J$9,000', sub: 'Due 9 Dec' },
 *                  payment?: { title: 'How to pay', lines: [['Pay by','Cash or bank transfer']], text? } } } |
 *     { stats: [{ k: 'Overall', v: '72', s: 'out of 100', hi?: true }] } |
 *     { bars: [{ label: 'Money', value: .78, right: '78', word: 'Good' }] } |
 *     { score: { value: 72, of: 100, label: 'Your score', verdict: 'Good, with room to grow', note, facts: [['Strongest','Customers 81']] } }
 *   ],
 *   footer?: 'Payments by Whop · tashasbeauty.com · Created by MeetConroy.si', credit?: false,
 *   sample?: boolean (default: the business is the sample), format?: 'a4'|'letter'
 * }
 * The footer of every page carries the ONE small credit, "Created by MeetConroy.si" in the app's language, the name a link
 * to https://meetconroy.si (js/credit.js; the owner, 27 December 2026). No footer: the credit alone. A footer that holds the
 * name (the credit inside a longer line, already in the app's language, as the CRM's reports write it: "Created by
 * MeetConroy.si from the records in your CRM. …")
 * keeps its words; a footer without it gets " · " and the credit after it. credit: false leaves it off (only for something
 * a seller sells or publishes under their business name; plan v2 item 140).
 */
export async function makePDF(spec = {}) {
  const [jsPDF, hs, bizMod, i18n, credit] = await Promise.all([
    loadJsPDF(), import('./house-style.js'), import('./business.js'), import('./i18n.js').catch(() => null), import('./credit.js')]);
  if (i18n) I18N = i18n;
  const doc = new jsPDF({ unit: 'pt', format: spec.format || 'a4', compress: true });
  const biz = spec.business || bizMod.active();
  const accent = normHex(spec.accent);
  const style = hs.docStyle(accent ? { ...biz, colors: { ...(biz.colors || {}), brand: accent } } : biz);
  const T = docTheme(style), PT = style.type.pt;
  const sample = spec.sample != null ? !!spec.sample : !!biz.sample;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const M = Math.round(style.space.mm.margin * 2.8346), CW = W - M * 2;
  const BAND = 108, TOP2 = 64, LIMIT = H - 66, USABLE = LIMIT - TOP2;
  const bizName = String(biz.blank ? 'Meet Conroy' : (biz.name || 'Meet Conroy'));
  // The document follows the app's language. Its own words and the labels a view hands it (headings, table heads, keys,
  // chips, badges, notes) go through the dictionary by exact match, like the screen; names, amounts, dates, table rows,
  // list items and values are printed as given. A right-to-left language lays the whole page out from the right.
  const DIR = spec.dir === 'rtl' || spec.dir === 'ltr' ? spec.dir : (i18n && i18n.isRTL && i18n.isRTL() ? 'rtl' : 'ltr');
  doc.__mcDir = doc.__mcBase = DIR;
  if (DIR === 'rtl') mirror(doc, W);
  const tr = s => (s == null || s === '' ? '' : t(String(s)));
  const trParts = s => String(s ?? '').split(' · ').map(p => (p === bizName ? p : tr(p))).join(' · ');   // "Tasha's Beauty Salon · sample chat"
  const txt = s => String(s ?? '');
  // a line of body text: 'doc' = the document's direction; 'dir' = its own reading direction (from its first letter);
  // 'auto' = its own direction and it sits on its own start side ("Thanks" left, "شكراً" right, in either document)
  // (side: the direction of the whole paragraph or table cell the line belongs to, so its lines line up together)
  const put = (l, x, yy, w, mode = 'doc', side) => {
    if (mode === 'doc' || !w) return doc.text(l, x, yy);
    if (mode === 'auto' && (side || textDir(l, DIR)) !== DIR) return doc.text(l, x + w, yy, { align: 'right', mcDir: 'auto' });
    return doc.text(l, x, yy, { mcDir: 'auto' });
  };
  let y = 0;

  /* ---- drawing helpers */
  const fill = hex => doc.setFillColor(...rgb(hex));
  const stroke = hex => doc.setDrawColor(...rgb(hex));
  const color = hex => doc.setTextColor(...rgb(hex));
  const font = (size, weight = 'normal', family = 'helvetica') => { doc.setFont(family, weight); doc.setFontSize(size); };
  const alpha = (a, fn) => { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: a, 'stroke-opacity': a })); fn(); doc.restoreGraphicsState(); };
  // the band's light: a smooth left-to-right sheen of the brand colour (a PDF axial shading; flat if that fails)
  const SHEEN = T.sheen;
  let sheenKey = null;
  function sheen(x, yy, w, h) {
    try {
      doc.advancedAPI(d => {
        if (!sheenKey) {
          sheenKey = 'mcBand';
          const stops = SHEEN.map((c, i) => ({ offset: [0, .55, 1][i], color: rgb(c) }));
          if (DIR === 'rtl') stops.reverse().forEach(st => { st.offset = 1 - st.offset; });   // the light starts on the reading side
          d.addShadingPattern(sheenKey, new d.ShadingPattern('axial', [0, 0, W, 0], stops));
        }
        d.rect(x, yy, w, h, null);
        d.fill({ key: sheenKey, matrix: d.unitMatrix });
      });
    } catch (e) { fill(T.band); doc.rect(x, yy, w, h, 'F'); }
  }
  // jsPDF's align ignores charSpace, so letter-spaced text is placed by hand (widths as drawn, any script)
  const spacedW = (t, cs) => doc.mcWidth(t, cs);
  const caps = (t, x, yy, { cs = 1.4, align = 'left' } = {}) => {
    const s = upper(tr(t));
    const xx = align === 'right' ? x - spacedW(s, cs) : align === 'center' ? x - spacedW(s, cs) / 2 : x;
    doc.text(s, xx, yy, { charSpace: cs });
    return spacedW(s, cs);
  };
  const lines = (t, w) => doc.splitTextToSize(txt(t), w);
  const hair = (x1, yy, x2, hex = T.line, lw = .6) => { stroke(hex); doc.setLineWidth(lw); doc.line(x1, yy, x2, yy); };
  const fitSize = (t, max, min, w, weight = 'bold', family = 'helvetica', cs = 0) => {
    let s = max; font(s, weight, family);
    while (s > min && spacedW(t, cs * s / max) > w) { s -= .5; font(s, weight, family); }
    return s;
  };

  /* ---- page furniture */
  const kind = tr(spec.kind || spec.eyebrow || '');
  const from = (spec.from || defaultFrom(biz)).filter(Boolean).map(txt);
  function band() {
    sheen(0, 0, W, BAND);
    // the Conroy circle, echoed in the band: concentric hairline rings bleeding off the top right (clipped to the band)
    doc.saveGraphicsState(); doc.rect(0, 0, W, BAND, null); doc.clip(); doc.discardPath();
    alpha(.12, () => { stroke(T.onBand); doc.setLineWidth(.7); [46, 82, 118, 154, 190].forEach(r => doc.circle(W - 70, 10, r, 'S')); });
    alpha(.2, () => { fill(T.onBand); doc.circle(W - 70, 10, 3, 'F'); });
    doc.restoreGraphicsState();
    fill(T.rule); doc.rect(0, BAND, W, 2, 'F');
    // monogram + business name + where / how to reach them
    const mono = upper(bizMod.monogram(biz.blank ? 'Meet Conroy' : biz.name));
    stroke(T.onBand); doc.setLineWidth(1.1); doc.circle(M + 17, 50, 17, 'S');
    alpha(.45, () => { doc.setLineWidth(.5); doc.circle(M + 17, 50, 13.6, 'S'); });
    font(mono.length > 1 ? 10.5 : 13, 'bold', 'times'); color(T.onBand);
    doc.text(mono, M + 17 - spacedW(mono, .6) / 2, 54, { charSpace: .6 });
    font(7.5, 'bold'); const kw = kind ? spacedW(upper(kind), 1.8) : 0;
    font(15, 'bold'); const dw = spec.docNo ? doc.getTextWidth(txt(spec.docNo)) : spec.date ? doc.getTextWidth(txt(spec.date)) * .75 : 0;
    const nx = M + 46, rightW = kind ? Math.min(200, Math.max(kw, dw)) : 0, nameW = W - M - nx - rightW - 24;
    const nameCaps = upper(bizName);
    const ns = fitSize(nameCaps, 17, 11, nameW, 'bold', 'times', 1.3);
    color(T.onBand); doc.text(nameCaps, nx, from.length ? 48 : 55, { charSpace: 1.3 * ns / 17 });
    if (from.length) {                         // pack the contact bits into at most two lines, never splitting one
      font(8.5); color(T.onBandSoft);
      const sep = '   ·   ', rows = [];
      from.forEach(f => { const last = rows[rows.length - 1]; if (last != null && doc.getTextWidth(last + sep + f) <= nameW) rows[rows.length - 1] = last + sep + f; else rows.push(f); });
      const clip = s => { if (doc.getTextWidth(s) <= nameW) return s; let a = Array.from(s); while (a.length > 1 && doc.getTextWidth(a.join('') + '…') > nameW) a.pop(); return a.join('').trimEnd() + '…'; };
      rows.slice(0, 2).forEach((s, i) => doc.text(clip(s), nx, 64 + i * 11.5));
    }
    if (kind) {
      font(7.5, 'bold'); color(T.onBandSoft);
      const right = spec.docNo || spec.date;
      caps(kind, W - M, right ? 44 : 53, { cs: 1.8, align: 'right' });
      if (right) { font(spec.docNo ? 15 : 11, 'bold'); color(T.onBand); doc.text(txt(right), W - M, spec.docNo ? 64 : 61, { align: 'right' }); }
    }
    y = BAND + 40;
  }
  function runningHead() {
    sheen(0, 0, W, 5);
    font(8.5, 'bold', 'times'); color(T.ink);
    const n = upper(bizName); doc.text(n, M, 30, { charSpace: 1 });
    font(8); color(T.muted);
    const head = [kind, spec.docNo].filter(Boolean).join(' ') || trParts(spec.title || '');
    if (head) doc.text(doc.splitTextToSize(head, CW * .5)[0], W - M, 30, { align: 'right' });
    hair(M, 40, W - M);
    y = TOP2;
  }
  let onNewPage = null;                                 // a table re-draws its header row here
  const newPage = () => { doc.addPage(); runningHead(); if (onNewPage) onNewPage(); };
  const room = h => { if (y + h > LIMIT) { newPage(); return true; } return false; };
  // the footer: "Sample data", the line (the credit, "Created by MeetConroy.si", with the name as a link: js/credit.js), the page.
  // The credit is laid out first: a line too long for the room (a long website with Whop and "Sample data", the CRM's
  // sentence in a longer language) takes a second line rather than losing the name or the end of the sentence
  // (credit.creditLines: never splits or cuts the credit; only the business's own part is cut short, past two lines).
  function footers() {
    const n = doc.getNumberOfPages();
    const own = spec.footer ? trParts(spec.footer) : '', cr = spec.credit === false ? '' : credit.creditText();
    const left = !cr || own.includes(credit.CREDIT_SITE) ? own : own ? `${own} · ${cr}` : cr;
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      hair(M, H - 46, W - M);
      font(7.5); color(T.muted);
      const pg = t('Page {i} of {n}', { i, n });
      const pw = doc.getTextWidth(pg);
      let x = M;
      if (sample) { font(7, 'bold'); x += spacedW(upper(tr(t('Sample data'))), 1.2) + 10; font(7.5); }   // as caps() measures it
      const rows = credit.creditLines(doc, left, W - M - pw - 24 - x, { bold: true, max: 2 });
      const y0 = rows.length > 1 ? H - 34 : H - 30;                 // two lines: one step up, both under the hairline
      if (sample) { font(7, 'bold'); color(T.goldText); caps(t('Sample data'), M, y0, { cs: 1.2 }); font(7.5); }
      color(T.muted);
      rows.forEach((l, r) => { font(7.5); color(T.muted); credit.pdfCredit(doc, l, x, y0 + r * 10, { bold: true }); });
      font(7.5); color(T.muted);
      doc.text(pg, W - M, y0, { align: 'right' });
    }
  }

  /* ---- text flow */
  const BODY = PT.body, LH = Math.round(BODY * style.type.lineHeight * 10) / 10;
  function para(text, { size = BODY, lh = size * style.type.lineHeight, colorHex = T.ink, weight = 'normal', indent = 0, gap = 8, width = CW - indent, x = M + indent, mode = 'auto' } = {}) {
    font(size, weight); color(colorHex);
    const side = textDir(text, DIR);
    lines(text, width).forEach(l => { if (y + lh > LIMIT) { newPage(); font(size, weight); color(colorHex); } put(l, x, y + size * .82, width, mode, side); y += lh; });
    y += gap;
  }
  function chipRow(items, x0, maxW) {          // little pill labels; "Sample data" is gold
    let x = x0, yy = y;
    items.forEach(it => {
      const isSample = /^sample/i.test(txt(it)), s = upper(tr(it));
      font(7.5, 'bold');
      const tw = spacedW(s, 1), w = tw + 18;
      if (x + w > x0 + maxW && x > x0) { x = x0; yy += 24; }
      if (isSample) { fill(T.goldSoft); stroke('#E9D3A2'); } else { fill(T.paper); stroke(T.lineStrong); }
      doc.setLineWidth(.6); doc.roundedRect(x, yy, w, 17, 8.5, 8.5, 'FD');
      color(isSample ? T.goldText : T.muted); doc.text(s, x + 9, yy + 11.4, { charSpace: 1 });
      x += w + 6;
    });
    y = yy + 17;
  }
  const TONES = { success: ['#E6F4EC', '#137A4B'], warn: ['#FBF0DC', '#8A5A12'], danger: ['#FBE7E4', '#A8321F'], neutral: ['#F1EFEA', '#5C586A'] };

  /* ---- title block */
  band();
  const title = trParts(spec.title || '') || kind || t('Document');
  doc.setProperties({ title: `${title} · ${bizName}`, subject: sample ? t('Sample · demo data') : trParts(spec.subtitle || ''),
    author: bizName, creator: 'Meet Conroy' });
  if (spec.eyebrow && spec.kind && spec.kind !== spec.eyebrow) { font(PT.micro, 'bold'); color(T.accent); caps(spec.eyebrow, M, y + 6, { cs: 1.8 }); y += 18; }
  const badge = spec.status && spec.status.label ? spec.status : null;
  let badgeW = 0;
  if (badge) { font(8, 'bold'); badgeW = spacedW(upper(tr(badge.label)), 1.2) + 26; }
  font(PT.display, 'bold'); color(T.ink);
  const tl = lines(trParts(spec.title || '') || kind || 'Meet Conroy', CW - (badgeW ? badgeW + 14 : 0));
  tl.forEach((l, i) => { room(32); doc.text(l, M, y + PT.display * .8, { charSpace: -.35 }); if (i === 0 && badge) drawBadge(badge, W - M - badgeW, y + 4, badgeW); y += PT.display * 1.16; });
  y += 4;
  if (spec.subtitle) para(trParts(spec.subtitle), { size: 11.5, colorHex: T.muted, gap: 2, mode: 'doc' });
  if (spec.meta && spec.meta.length) { y += 8; chipRow(spec.meta.filter(Boolean), M, CW); }
  y += 26;
  function drawBadge(b, x, yy, w) {
    const [bg, fg] = b.tone === 'brand' ? [T.soft, T.accent] : (TONES[b.tone] || TONES.neutral);
    fill(bg); doc.roundedRect(x, yy, w, 22, 11, 11, 'F');
    fill(fg); doc.circle(x + 11, yy + 11, 2.6, 'F');
    font(8, 'bold'); color(fg); doc.text(upper(tr(b.label)), x + 18, yy + 14.6, { charSpace: 1.2 });
  }

  /* ---- blocks */
  for (const b of spec.blocks || []) {
    if (!b) continue;
    if (b.space) { y += b.space; continue; }
    if (b.h) {                                         // a section label with a hairline running to the margin
      if (y + 70 > LIMIT) newPage(); else y += 8;
      font(PT.micro + .5, 'bold'); color(T.accent);
      const w = caps(b.h, M, y + 8, { cs: 1.6 });
      hair(M + w + 12, y + 5, W - M, T.line, .6);
      y += 24; continue;
    }
    if (b.p != null) { para(tr(b.p), { colorHex: b.muted ? T.muted : T.ink, size: b.size || BODY }); continue; }
    if (b.list || b.ol) {
      (b.list || b.ol).forEach((it, i) => {
        room(LH + 2);
        if (b.ol) { font(BODY, 'bold'); color(T.accent); doc.text(DIR === 'rtl' ? `.${i + 1}` : `${i + 1}.`, M, y + BODY * .82); }
        else { fill(T.accent); doc.rect(M + 1, y + BODY * .82 - 4.4, 3.6, 3.6, 'F'); }
        para(it, { indent: 18, gap: 4, mode: 'dir' });
      });
      y += 6; continue;
    }
    if (b.kv && b.strong) { totals(b.kv.slice(0, -1), { label: b.kv[b.kv.length - 1][0], value: b.kv[b.kv.length - 1][1] }, M + CW * .48, CW * .52); y += 18; continue; }
    if (b.kv) {
      b.kv.forEach(([k, v], i) => {
        font(BODY); const vl = lines(v, CW * .55); const h = Math.max(1, vl.length) * LH + 16;
        room(h);
        if (i === 0) hair(M, y, W - M);
        font(BODY); color(T.muted); doc.text(lines(tr(k), CW * .4)[0] || '', M, y + 8 + BODY * .82);
        font(BODY, 'bold'); color(T.ink); vl.forEach((l, j) => doc.text(l, W - M, y + 8 + BODY * .82 + j * LH, { align: 'right' }));
        y += h; hair(M, y, W - M);
      });
      y += 18; continue;
    }
    if (b.table) { table(b.table); y += 18; continue; }
    if (b.parties) { parties(b.parties); y += 26; continue; }
    if (b.summary) { summary(b.summary); y += 22; continue; }
    if (b.stats) { stats(b.stats); y += 20; continue; }
    if (b.bars) { bars(b.bars); y += 14; continue; }
    if (b.score) { scoreCard(b.score); y += 22; continue; }
    if (b.rank != null) { rankCard(b); y += 12; continue; }
    if (b.note) { noteBox(b); y += 16; continue; }
    if (b.image) {
      const w = Math.min(b.w || CW, CW), h = b.h ? (b.h * w) / (b.w || w) : w;
      room(h + 10); doc.addImage(b.image, b.fmt || 'PNG', M, y, w, h); y += h + 16; continue;
    }
  }
  footers();
  return doc.output('blob');

  /* ================================================================ block painters */
  function table({ head = [], rows = [], align = [], widths, bold }) {
    const n = Math.max(head.length, ...rows.map(r => r.length), 1);
    const ws = widths || Array.from({ length: n }, (_, i) => (i === 0 ? 3 : 1)), sum = ws.reduce((a, c) => a + c, 0);
    const cw = ws.map(w => (w / sum) * CW), xs = cw.map((_, i) => M + cw.slice(0, i).reduce((a, c) => a + c, 0));
    const G = 14, padL = i => (i === 0 ? 0 : G / 2), padR = i => (i === n - 1 ? 0 : G / 2);
    const tw = i => cw[i] - padL(i) - padR(i);
    const right = i => align[i] === 'right';
    const isBold = i => (bold ? bold.includes(i) : (right(i) && i === n - 1 && n > 2));
    const drawHead = () => {
      if (!head.length) return;
      font(PT.micro, 'bold'); color(T.muted);
      head.forEach((h, i) => caps(h, right(i) ? xs[i] + cw[i] - padR(i) : xs[i] + padL(i), y + 10, { cs: 1.1, align: right(i) ? 'right' : 'left' }));
      y += 18; hair(M, y, W - M, T.lineStrong, .8);
    };
    room(60);
    drawHead();
    onNewPage = () => { drawHead(); };
    const PY = 9;
    rows.forEach(r => {
      const cells = Array.from({ length: n }, (_, i) => { font(BODY, isBold(i) ? 'bold' : 'normal'); return lines(r[i] ?? '', tw(i)); });
      const sides = cells.map((_, i) => textDir(r[i] ?? '', DIR));
      const max = Math.max(1, ...cells.map(c => c.length)), h = max * LH + PY * 2;
      if (y + h > LIMIT && h <= USABLE - 30) newPage();
      let yy = y + PY;
      for (let j = 0; j < max; j++) {
        if (yy + LH > LIMIT) { y = yy; newPage(); yy = y + 4; }
        cells.forEach((c, i) => {
          if (!c[j]) return;
          font(BODY, isBold(i) ? 'bold' : 'normal');
          color(i === 0 || isBold(i) ? T.ink : (right(i) ? T.muted : T.ink));
          if (right(i)) doc.text(c[j], xs[i] + cw[i] - padR(i), yy + BODY * .82, { align: 'right' });
          else put(c[j], xs[i] + padL(i), yy + BODY * .82, tw(i), 'auto', sides[i]);
        });
        yy += LH;
      }
      y = yy + PY; hair(M, y, W - M);
    });
    onNewPage = null;
  }

  function parties(list) {
    const n = list.length, first = n > 2 ? .4 : .5, rest = n > 1 ? (1 - first) / (n - 1) : 0;
    const cw = list.map((_, i) => CW * (i === 0 ? first : rest));
    const hs = list.map((p, i) => { font(11, 'bold'); const vl = lines(p.v || '—', cw[i] - 14); return 20 + vl.length * 14 + (p.s ? 13 : 0); });
    const h = Math.max(...hs);
    room(h + 12);
    hair(M, y, W - M, T.lineStrong, .8);
    let x = M; y += 16;
    list.forEach((p, i) => {
      font(PT.micro, 'bold'); color(T.muted); caps(p.k, x, y + 6, { cs: 1.3 });
      font(11, 'bold'); color(p.ph ? T.muted : T.ink);
      const vl = lines(p.v || '—', cw[i] - 14); vl.forEach((l, j) => doc.text(l, x, y + 24 + j * 14));
      if (p.s) { font(PT.small); color(T.muted); doc.text(lines(p.s, cw[i] - 14)[0], x, y + 24 + vl.length * 14 + 1); }
      x += cw[i];
    });
    y += h;
  }

  // Subtotal rows (hairlines) above the highlighted total card, in a column at x of width w
  function totals(rows, total, x, w, { measure = false } = {}) {
    const RH = 26, CARD = total.sub ? 66 : 58;
    const h = rows.length * RH + (rows.length ? 10 : 0) + CARD;
    if (measure) return h;
    room(h);
    let yy = y;
    rows.forEach(([k, v]) => {
      font(BODY); color(T.muted); doc.text(tr(k), x, yy + 16);
      font(BODY, 'bold'); color(T.ink); doc.text(txt(v), x + w, yy + 16, { align: 'right' });
      yy += RH; hair(x, yy, x + w);
    });
    if (rows.length) yy += 10;
    fill(T.soft); doc.roundedRect(x, yy, w, CARD, 7, 7, 'F');
    fill(T.band); doc.roundedRect(x, yy, 4, CARD, 2, 2, 'F'); doc.rect(x + 2, yy, 2, CARD, 'F');
    const ly = total.sub ? yy + CARD / 2 - 3 : yy + CARD / 2 + 3;
    font(PT.micro, 'bold'); color(T.accent); caps(total.label || t('Total'), x + 18, ly, { cs: 1.5 });
    if (total.sub) { font(PT.small); color(T.muted); doc.text(lines(trParts(total.sub), w * .42)[0], x + 18, ly + 15); }
    const vs = fitSize(txt(total.value), 24, 14, w * .6, 'bold');
    color(T.ink); doc.text(txt(total.value), x + w - 16, yy + CARD / 2 + vs * .36, { align: 'right', charSpace: -.3 });
    y = Math.max(y, yy + CARD);
    return h;
  }

  function payBox(p, x, w, { measure = false } = {}) {
    const pad = 16, kw = w * .34;
    let h = pad + 14;
    const rowsL = (p.lines || []).map(([k, v]) => { font(PT.small + .5, 'bold'); const vl = lines(v, w - pad * 2 - kw); return { k, vl, h: Math.max(1, vl.length) * 12.5 + 6 }; });
    rowsL.forEach(r => (h += r.h));
    font(PT.small + .5); const tl = p.text ? lines(p.text, w - pad * 2) : [];
    if (tl.length) h += 4 + tl.length * 12.5;
    h += pad - 4;
    if (measure) return h;
    stroke(T.lineStrong); doc.setLineWidth(.7); fill(T.paper); doc.roundedRect(x, y, w, h, 7, 7, 'FD');
    let yy = y + pad + 6;
    font(PT.micro, 'bold'); color(T.muted); caps(p.title || t('How to pay'), x + pad, yy, { cs: 1.4 });
    yy += 14;
    rowsL.forEach(r => {
      font(PT.small); color(T.muted); doc.text(tr(r.k), x + pad, yy + 4);
      font(PT.small + .5, 'bold'); color(T.ink); r.vl.forEach((l, j) => doc.text(l, x + pad + kw, yy + 4 + j * 12.5));
      yy += r.h;
    });
    if (tl.length) { yy += 2; font(PT.small + .5); color(T.ink); const side = textDir(p.text, DIR); tl.forEach((l, j) => put(l, x + pad, yy + 4 + j * 12.5, w - pad * 2, 'auto', side)); }
    return h;
  }

  function summary(s) {
    const gap = 24, lw = s.payment ? CW * .46 : 0, rw = s.payment ? CW - lw - gap : CW * .52, rx = W - M - rw;
    const hL = s.payment ? payBox(s.payment, M, lw, { measure: true }) : 0;
    const hR = totals(s.rows || [], s.total || {}, rx, rw, { measure: true });
    room(Math.max(hL, hR) + 4);
    const y0 = y;
    if (s.payment) { payBox(s.payment, M, lw); }
    y = y0; totals(s.rows || [], s.total || {}, rx, rw);
    y = y0 + Math.max(hL, hR);
  }

  function stats(list) {
    const n = list.length, gap = 10, w = (CW - gap * (n - 1)) / n, h = 74;
    room(h);
    list.forEach((s, i) => {
      const x = M + i * (w + gap);
      if (s.hi) { fill(T.soft); doc.roundedRect(x, y, w, h, 7, 7, 'F'); fill(T.band); doc.rect(x, y + 10, 3, h - 20, 'F'); }
      else { stroke(T.line); doc.setLineWidth(.7); doc.roundedRect(x, y, w, h, 7, 7, 'S'); }
      font(PT.micro, 'bold'); color(s.hi ? T.accent : T.muted); caps(lines(tr(s.k), w - 28)[0] || '', x + 14, y + 20, { cs: 1.2 });
      const vs = fitSize(txt(s.v), 20, 11, w - 28, 'bold'); color(T.ink); doc.text(txt(s.v), x + 14, y + 44, { charSpace: -.2 });
      if (s.s) { font(PT.small); color(T.muted); doc.text(lines(tr(s.s), w - 28)[0], x + 14, y + 60); }
      void vs;
    });
    y += h;
  }

  function bars(list) {
    list.forEach(r => {
      room(40);
      font(BODY + .5, 'bold'); color(T.ink); doc.text(tr(r.label), M, y + 12);
      font(BODY + 1, 'bold'); color(T.ink);
      const rv = txt(r.right ?? ''); doc.text(rv, W - M, y + 12, { align: 'right' });
      if (r.word) { const rw = doc.getTextWidth(rv); font(PT.small); color(T.muted); doc.text(tr(r.word), W - M - rw - 8, y + 12, { align: 'right' }); }
      const by = y + 21, v = Math.max(0, Math.min(1, +r.value || 0));
      fill(T.line); doc.roundedRect(M, by, CW, 5, 2.5, 2.5, 'F');
      if (v > 0) { fill(r.low ? T.goldText : T.band); doc.roundedRect(M, by, Math.max(5, CW * v), 5, 2.5, 2.5, 'F'); }
      y += 40;
    });
  }

  function scoreCard(s) {
    const facts = s.facts || [];
    font(PT.small + .5); const nl = s.note ? lines(tr(s.note), CW - 170) : [];
    const h = Math.max(150, 58 + (s.verdict ? 22 : 0) + nl.length * 13 + facts.length * 24 + 18);
    room(h);
    fill(T.soft); doc.roundedRect(M, y, CW, h, 9, 9, 'F');
    // the ring
    const cx = M + 82, cy = y + h / 2, r = 50, v = Math.max(0, Math.min(1, (s.value || 0) / (s.of || 100)));
    stroke('#FFFFFF'); doc.setLineWidth(8); doc.circle(cx, cy, r, 'S');
    stroke(T.band); doc.setLineCap('round'); doc.setLineWidth(8);
    const steps = Math.max(2, Math.round(160 * v)), a0 = -Math.PI / 2;
    for (let i = 0; i < steps; i++) {
      const a = a0 + (i / steps) * v * Math.PI * 2, b2 = a0 + ((i + 1) / steps) * v * Math.PI * 2;
      doc.line(cx + r * Math.cos(a), cy + r * Math.sin(a), cx + r * Math.cos(b2), cy + r * Math.sin(b2));
    }
    doc.setLineCap('butt');
    font(30, 'bold'); color(T.ink); doc.text(String(s.value ?? ''), cx, cy + 6, { align: 'center', charSpace: -.6 });
    font(PT.small); color(T.muted); doc.text(t(`out of ${s.of || 100}`), cx, cy + 21, { align: 'center' });
    // the words
    const x = M + 168, w = W - M - 22 - x;
    let yy = y + 30;
    font(PT.micro, 'bold'); color(T.accent); caps(s.label || t('Your score'), x, yy, { cs: 1.6 }); yy += 22;
    if (s.verdict) { const vd = tr(s.verdict), vs = fitSize(vd, 16, 11, w, 'bold'); color(T.ink); doc.text(vd, x, yy); yy += vs + 6; }
    if (nl.length) { font(PT.small + .5); color(T.muted); nl.forEach(l => { doc.text(l, x, yy); yy += 13; }); }
    yy += 6;
    facts.forEach(([k, v2]) => {
      hair(x, yy, x + w, '#FFFFFF', .9);
      font(PT.small + .5); color(T.muted); doc.text(tr(k), x, yy + 16);
      font(BODY, 'bold'); color(T.ink); doc.text(txt(v2), x + w, yy + 16, { align: 'right' });
      yy += 24;
    });
    y += h;
  }

  function rankCard(b) {
    const x = M, w = CW, tx = x + 56, iw = w - 56 - 20;
    font(BODY); const bl = lines(tr(b.body || ''), iw);
    const il = (b.items || []).map(it => { font(PT.small + .5); return lines(tr(it), iw - 14); });
    const ih = il.reduce((a, l) => a + l.length * 12.5 + 3, 0);
    font(11.5, 'bold'); const tl2 = lines(tr(b.title || ''), iw - (b.tag ? 80 : 0));
    const h = 20 + tl2.length * 15 + 4 + bl.length * LH + (il.length ? 8 + ih : 0) + 16;
    if (h > USABLE) {                                  // too tall for one page: flow it instead of a card
      para(`${b.rank}. ${tr(b.title || '')}`, { weight: 'bold', size: 11.5, mode: 'dir' }); para(tr(b.body || ''), { colorHex: T.muted });
      (b.items || []).forEach(it => para(`•  ${tr(it)}`, { indent: 14, size: PT.small + .5, mode: 'dir' }));
      return;
    }
    room(h);
    stroke(T.line); doc.setLineWidth(.8); fill(T.paper); doc.roundedRect(x, y, w, h, 9, 9, 'FD');
    fill(T.band); doc.circle(x + 28, y + 28, 13, 'F');
    font(11.5, 'bold'); color(T.onBand); doc.text(String(b.rank), x + 28, y + 32.2, { align: 'center' });
    let yy = y + 20;
    if (b.tag) { font(7, 'bold'); const tg = upper(tr(b.tag)), tw2 = spacedW(tg, 1) + 16; const [bg, fg] = TONES[b.tagTone] || [T.soft, T.accent]; fill(bg); doc.roundedRect(x + w - 18 - tw2, y + 15, tw2, 16, 8, 8, 'F'); color(fg); doc.text(tg, x + w - 18 - tw2 + 8, y + 25.6, { charSpace: 1 }); }
    font(11.5, 'bold'); color(T.ink); tl2.forEach(l => { put(l, tx, yy + 10, iw, 'dir'); yy += 15; });
    yy += 4;
    font(BODY); color(T.muted); const side = textDir(tr(b.body || ''), DIR); bl.forEach(l => { put(l, tx, yy + 8, iw, 'auto', side); yy += LH; });
    if (il.length) {
      yy += 8;
      il.forEach(ls => { fill(T.accent); doc.circle(tx + 2, yy + 4.6, 1.6, 'F'); font(PT.small + .5); color(T.ink); ls.forEach(l => { put(l, tx + 12, yy + 8, iw - 14, 'dir'); yy += 12.5; }); yy += 3; });
    }
    y += h;
  }

  function noteBox(b) {
    const pad = 16;
    const note = tr(b.note);
    font(BODY); const nl = lines(note, CW - pad * 2 - 6);
    const h = pad * 2 + (b.title ? 16 : 0) + nl.length * LH - 3;
    if (h > USABLE) { para(note); return; }
    room(h);
    fill(T.light); doc.roundedRect(M, y, CW, h, 7, 7, 'F');
    fill(T.gold); doc.rect(M, y + 8, 3, h - 16, 'F');
    let yy = y + pad;
    if (b.title) { font(PT.micro, 'bold'); color(T.goldText); caps(b.title, M + pad + 6, yy + 7, { cs: 1.5 }); yy += 16; }
    font(BODY); color(T.ink); const side = textDir(note, DIR); nl.forEach(l => { put(l, M + pad + 6, yy + BODY * .82, CW - pad * 2 - 6, 'auto', side); yy += LH; });
    y += h;
  }
}
/** The line under the business name in a document's band: where it is and how to reach it. */
function defaultFrom(biz) {
  if (!biz || biz.blank) return [t('Your business best friend')];
  const c = biz.contact || {};
  const out = [biz.area || '', c.phone || (c.whatsapp ? '+' + String(c.whatsapp).replace(/\D/g, '') : ''), c.email || ''].filter(Boolean);
  return out.length ? out : [biz.does || ''];               // separate bits: the band packs whole ones per line
}

/** Read a Blob as a data URL (for images inside PDFs). */
export const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
