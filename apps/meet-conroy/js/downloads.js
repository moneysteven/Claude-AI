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
// Downloading never touches plan usage.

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
/** → the jsPDF constructor */
export const loadJsPDF = () => loadScript(VENDOR.jspdf, () => window.jspdf && window.jspdf.jsPDF);
/** → the JSZip constructor */
export const loadJSZip = () => loadScript(VENDOR.jszip, () => window.JSZip);
/** → the qrcode-generator factory: qrcode(typeNumber, ecc) */
export const loadQR = () => loadScript(VENDOR.qr, () => window.qrcode);

/* ------------------------------------------------------------------ text formats */
/** CSV (RFC 4180, CRLF, UTF-8 BOM so Excel reads J$ and accents). rows: arrays, or objects + headers. */
export function csv(rows, headers) {
  const cell = v => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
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

/* ------------------------------------------------------------------ PDF */
let emblemData = null;
/** The emblem as a small JPEG data URL for PDF headers (~6 KB instead of a 100 KB PNG). */
async function emblemDataURL() {
  if (emblemData != null) return emblemData;
  try {
    const img = new Image(); img.src = new URL('../assets/brand/emblem-256.webp', import.meta.url).href; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const g = c.getContext('2d'); g.fillStyle = '#0C0D13'; g.fillRect(0, 0, 160, 160); g.drawImage(img, 0, 0, 160, 160);
    emblemData = c.toDataURL('image/jpeg', .9);
  } catch (e) { emblemData = ''; }
  return emblemData;
}
const INK = [12, 13, 19], GOLD = [184, 134, 64], GOLD_HI = [226, 184, 94], TEXT = [22, 21, 28], MUTED = [92, 88, 106], LINE = [226, 221, 210];

/**
 * A branded PDF (A4 by default) from simple blocks. Returns a Blob.
 * spec = {
 *   title, eyebrow?, subtitle?, meta?: ['Sample data', 'Week of 30 Nov'],
 *   blocks: [
 *     { h: 'Heading' } | { p: 'Paragraph' } | { list: ['a','b'] } | { ol: ['first','second'] } |
 *     { kv: [['Subtotal','J$9,000'], ...], strong?: true } |
 *     { table: { head: ['Item','Qty','Price'], rows: [[...]], align: ['left','right','right'], widths?: [3,1,1] } } |
 *     { note: 'Boxed note' } | { rank: 1, title: 'Bottleneck', body: 'Evidence…', items?: [] } | { space: 12 } | { image: dataURL, w, h }
 *   ],
 *   footer?: 'Made on your phone with Meet Conroy', sample?: true (adds "Sample data" to the footer), format?: 'a4'|'letter'
 * }
 */
export async function makePDF(spec) {
  const jsPDF = await loadJsPDF();
  const doc = new jsPDF({ unit: 'pt', format: spec.format || 'a4', compress: true });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 48, CW = W - M * 2;
  const logo = await emblemDataURL();
  let y = 0;
  // jsPDF's align:'right' ignores charSpace, so letter-spaced right-aligned text would run past the margin
  const spacedRight = (t, x, yy, cs) => doc.text(t, x - doc.getTextWidth(t) - cs * (t.length - 1), yy, { charSpace: cs });

  const header = (first) => {
    doc.setFillColor(...INK); doc.rect(0, 0, W, first ? 118 : 46, 'F');
    doc.setDrawColor(...GOLD_HI); doc.setLineWidth(1.2); doc.line(0, first ? 118 : 46, W, first ? 118 : 46);
    if (logo) doc.addImage(logo, 'JPEG', M - 6, first ? 22 : 9, first ? 40 : 28, first ? 40 : 28);
    doc.setFont('times', 'bold'); doc.setFontSize(first ? 13 : 10); doc.setTextColor(...GOLD_HI);
    doc.text('MEET CONROY', M + (first ? 42 : 28), first ? 47 : 28, { charSpace: 2 });
    if (first) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(171, 167, 184);
      doc.text('YOUR BUSINESS BEST FRIEND', M + 42, 61, { charSpace: 1.6 });
      if (spec.sample !== false) { doc.setTextColor(...GOLD_HI); spacedRight('SAMPLE · DEMO DATA', W - M, 47, 1.4); }
    }
    y = first ? 118 + 40 : 46 + 34;
  };
  const footer = () => {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setDrawColor(...LINE); doc.setLineWidth(.6); doc.line(M, H - 40, W - M, H - 40);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUTED);
      const f = (spec.footer || 'Made on your phone with Meet Conroy · meetconroy.si') + (spec.sample !== false ? ' · Sample data' : '');
      doc.text(f, M, H - 24); doc.text(`${i} / ${n}`, W - M, H - 24, { align: 'right' });
    }
  };
  const room = (h) => { if (y + h > H - 60) { doc.addPage(); header(false); } };
  const para = (text, { size = 10.5, color = TEXT, style = 'normal', font = 'helvetica', gap = 8, indent = 0, lh = 1.45 } = {}) => {
    doc.setFont(font, style); doc.setFontSize(size); doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text), CW - indent);
    lines.forEach(line => { room(size * lh); doc.text(line, M + indent, y + size); y += size * lh; });
    y += gap;
  };

  header(true);
  if (spec.eyebrow) { doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...GOLD); doc.text(String(spec.eyebrow).toUpperCase(), M, y, { charSpace: 2 }); y += 14; }
  doc.setFont('times', 'bold'); doc.setFontSize(26); doc.setTextColor(...TEXT);
  doc.splitTextToSize(String(spec.title || 'Meet Conroy').toUpperCase(), CW).forEach(l => { doc.text(l, M, y + 22, { charSpace: .6 }); y += 30; });
  y += 4;
  if (spec.subtitle) para(spec.subtitle, { size: 12, color: MUTED, gap: 4 });
  if (spec.meta && spec.meta.length) para(spec.meta.join('   ·   '), { size: 9, color: MUTED, gap: 6 });
  doc.setDrawColor(...GOLD_HI); doc.setLineWidth(1.5); doc.line(M, y, M + 56, y); y += 22;

  for (const b of spec.blocks || []) {
    if (b.space) { y += b.space; continue; }
    if (b.h) { room(40); y += 6; para(b.h, { size: 13.5, style: 'bold', gap: 6 }); continue; }
    if (b.p) { para(b.p); continue; }
    if (b.list || b.ol) {
      (b.list || b.ol).forEach((it, i) => {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...GOLD);
        room(16); doc.text(b.ol ? `${i + 1}.` : '•', M + 2, y + 10.5);
        para(it, { indent: 18, gap: 3 });
      });
      y += 6; continue;
    }
    if (b.kv) {
      b.kv.forEach(([k, v], i) => {
        const last = b.strong && i === b.kv.length - 1;
        room(22);
        if (last) { doc.setDrawColor(...LINE); doc.line(M + CW * .45, y, W - M, y); y += 8; }
        doc.setFont('helvetica', last ? 'bold' : 'normal'); doc.setFontSize(last ? 13 : 10.5); doc.setTextColor(...(last ? TEXT : MUTED));
        doc.text(String(k), M + CW * .45, y + 11);
        doc.setTextColor(...TEXT); doc.setFont('helvetica', 'bold'); doc.text(String(v), W - M, y + 11, { align: 'right' });
        y += last ? 24 : 19;
      });
      y += 8; continue;
    }
    if (b.table) {
      const { head = [], rows = [], align = [], widths } = b.table;
      const ws = widths || head.map((_, i) => (i === 0 ? 3 : 1)), sum = ws.reduce((a, c) => a + c, 0);
      const cols = ws.map(w => (w / sum) * CW), xs = cols.map((_, i) => M + cols.slice(0, i).reduce((a, c) => a + c, 0));
      const cellX = (i) => (align[i] === 'right' ? xs[i] + cols[i] - 8 : xs[i] + 8);
      room(30);
      doc.setFillColor(244, 241, 234); doc.rect(M, y, CW, 24, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...MUTED);
      head.forEach((h, i) => { const t = String(h).toUpperCase(); if (align[i] === 'right') spacedRight(t, cellX(i), y + 15.5, 1); else doc.text(t, cellX(i), y + 15.5, { charSpace: 1 }); });
      y += 24;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...TEXT);
      rows.forEach(r => {
        const cellLines = r.map((c, i) => doc.splitTextToSize(String(c ?? ''), cols[i] - 16));
        const h = Math.max(...cellLines.map(l => l.length)) * 14 + 12;
        room(h);
        cellLines.forEach((ls, i) => ls.forEach((l, j) => doc.text(l, cellX(i), y + 17 + j * 14, { align: align[i] === 'right' ? 'right' : 'left' })));
        y += h; doc.setDrawColor(...LINE); doc.setLineWidth(.6); doc.line(M, y, W - M, y);
      });
      y += 14; continue;
    }
    if (b.rank != null) {
      const bodyLines = doc.splitTextToSize(String(b.body || ''), CW - 60);
      const items = (b.items || []).flatMap(t => doc.splitTextToSize('•  ' + t, CW - 72));
      const h = 26 + bodyLines.length * 15 + items.length * 14 + 18;
      room(h);
      doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(M, y, CW, h, 8, 8, 'S');
      doc.setFillColor(...INK); doc.circle(M + 26, y + 26, 13, 'F');
      doc.setFont('times', 'bold'); doc.setFontSize(13); doc.setTextColor(...GOLD_HI); doc.text(String(b.rank), M + 26, y + 30.5, { align: 'center' });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...TEXT); doc.text(String(b.title || ''), M + 50, y + 24);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...MUTED);
      let yy = y + 40; bodyLines.forEach(l => { doc.text(l, M + 50, yy); yy += 15; });
      doc.setTextColor(...TEXT); items.forEach(l => { doc.text(l, M + 56, yy); yy += 14; });
      y += h + 12; continue;
    }
    if (b.note) {
      const lines = doc.splitTextToSize(String(b.note), CW - 32), h = lines.length * 15 + 24;
      room(h); doc.setFillColor(251, 246, 234); doc.setDrawColor(...GOLD_HI); doc.roundedRect(M, y, CW, h, 8, 8, 'FD');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...TEXT);
      lines.forEach((l, i) => doc.text(l, M + 16, y + 20 + i * 15)); y += h + 14; continue;
    }
    if (b.image) { const w = Math.min(b.w || CW, CW), h = b.h ? (b.h * w) / (b.w || w) : w; room(h + 10); doc.addImage(b.image, b.fmt || 'PNG', M, y, w, h); y += h + 14; continue; }
  }
  footer();
  return doc.output('blob');
}

/** Read a Blob as a data URL (for images inside PDFs). */
export const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
