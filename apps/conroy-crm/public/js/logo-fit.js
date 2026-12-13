// The logo, in the browser (PHASE-1-BRIEF.md §7.8; UI.md §2.2). The owner's file is checked first:
//   - its first bytes: PNG 89 50 4E 47, JPEG FF D8 FF, or SVG text with <svg; anything else is refused
//   - its size: 2 MB at most (the spec's limit, on the file the owner chose, so a 2 MB JPG is never refused after
//     it becomes a PNG)
// then drawn into a canvas, kept in proportion and centred in a square up to 1024 × 1024 with transparent edges, and
// sent as one PNG. An SVG is drawn through <img> from a blob: URL, where it cannot run scripts or load outside files;
// the SVG itself is never uploaded. The server checks and re-draws the PNG again whatever this file does.
// sniff() and sizeWords() have no browser needs, so the unit tests use them too.
export const MAX_BYTES = 2 * 1024 * 1024;
export const FIT = 1024;
export const TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/svg+xml']);

// bytes: the file's first bytes (a Uint8Array; 4 KB is plenty). → 'image/png' | 'image/jpeg' | 'image/svg+xml' | null
export function sniff(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  // SVG: text (no NUL bytes, valid UTF-8) that starts with markup and has an <svg element near the top.
  if (b.includes(0)) return null;
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, 4096)); } catch {
    // The 4 KB cut may split a character: try once more without the last 3 bytes.
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, Math.max(0, Math.min(b.length, 4096) - 3))); } catch { return null; }
  }
  text = text.replace(/^﻿/, '').trimStart();
  if (!text.startsWith('<')) return null;
  return /<svg[\s>/]/i.test(text) ? 'image/svg+xml' : null;
}

// "2.1" for a file of 2.05 MB: rounded up, so a file over the limit never reads as "2.0 MB".
export function sizeWords(bytes) {
  const mb = Math.ceil((bytes / (1024 * 1024)) * 10) / 10;
  return mb.toFixed(1);
}

// → { ok: true, type } | { ok: false, problem: 'too_big' | 'wrong_type', mb? }
export async function checkFile(file) {
  if (!file || typeof file.size !== 'number') return { ok: false, problem: 'wrong_type' };
  if (file.size > MAX_BYTES) return { ok: false, problem: 'too_big', mb: sizeWords(file.size) };
  if (file.size === 0) return { ok: false, problem: 'wrong_type' };
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const type = sniff(head);
  return type ? { ok: true, type } : { ok: false, problem: 'wrong_type' };
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('damaged'));
    img.src = url;
  });
}

// The square canvas with the picture fitted and centred. type: from checkFile.
export async function fitLogo(file, type) {
  // A Blob with the type we found (the file's own type may be empty or wrong), so the browser decodes it as that.
  const blob = new Blob([await file.arrayBuffer()], { type });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    let w = img.naturalWidth, h = img.naturalHeight;
    if (type === 'image/svg+xml') {
      // A drawing has no pixel size of its own: scale it to fill the square.
      if (!w || !h) { w = FIT; h = FIT; }
      const k = FIT / Math.max(w, h);
      w *= k; h *= k;
    }
    if (!w || !h) throw new Error('damaged');
    const side = Math.min(FIT, Math.round(Math.max(w, h)));
    const k = side / Math.max(w, h);
    const dw = Math.max(1, Math.round(w * k)), dh = Math.max(1, Math.round(h * k));
    const canvas = document.createElement('canvas');
    canvas.width = side; canvas.height = side;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, side, side);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, Math.floor((side - dw) / 2), Math.floor((side - dh) / 2), dw, dh);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function canvasToPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('damaged'))), 'image/png');
  });
}

// The initials logo: a rounded square in the chosen colour, letters in white or near-black (whichever reads better).
export function drawInitials(letters, colour, textColour, side = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = side; canvas.height = side;
  const g = canvas.getContext('2d');
  const r = side * 0.2;
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(r, 0); g.lineTo(side - r, 0); g.quadraticCurveTo(side, 0, side, r);
  g.lineTo(side, side - r); g.quadraticCurveTo(side, side, side - r, side);
  g.lineTo(r, side); g.quadraticCurveTo(0, side, 0, side - r);
  g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0);
  g.closePath();
  g.fill();
  const text = [...letters].slice(0, 3).join('');
  const size = side * (text.length > 2 ? 0.34 : 0.42);
  g.fillStyle = textColour;
  g.font = `700 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, side / 2, side / 2 + size * 0.04);
  return canvas;
}
