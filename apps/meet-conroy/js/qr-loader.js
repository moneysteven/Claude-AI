// Meet Conroy · the QR scan check (CHANGES 3): jsQR (vendor/jsqr.min.js, Apache-2.0) loads lazily, once.
//
//   import { loadJsQR, scanQR } from '../qr-loader.js';
//   const jsQR = await loadJsQR();                        // → the jsQR(data, width, height, opts) function
//   const text = await scanQR(canvas);                    // → the decoded text, or null ("Hard to scan")
//   const text = await scanQR(imageData);                 // ImageData works too; so do <img> and ImageBitmap
// scanQR draws the source onto a white-backed canvas (transparent backgrounds scan like paper) at up to `size` px.
const SRC = new URL('../vendor/jsqr.min.js', import.meta.url).href;
let pending = null;

/** → the jsQR function (window.jsQR). Loads vendor/jsqr.min.js the first time. */
export function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!pending) pending = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC; s.async = true;
    s.onload = () => (window.jsQR ? resolve(window.jsQR) : reject(new Error('jsQR loaded but missing')));
    s.onerror = () => { pending = null; reject(new Error('Could not load jsQR')); };
    document.head.appendChild(s);
  });
  return pending;
}

/**
 * Decode a QR code from a canvas, image, ImageBitmap or ImageData. → string | null
 * opts: { size: 600 } the longest side it is checked at (big exports are scaled down: faster, same answer),
 *       { background: '#FFFFFF' } what transparent pixels become.
 */
export async function scanQR(src, { size = 600, background = '#FFFFFF' } = {}) {
  const jsQR = await loadJsQR();
  let data;
  if (typeof ImageData !== 'undefined' && src instanceof ImageData && Math.max(src.width, src.height) <= size) data = src;
  else {
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight; if (!w0 || !h0) return null;
    const k = Math.min(1, size / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = background; x.fillRect(0, 0, w, h);
    if (typeof ImageData !== 'undefined' && src instanceof ImageData) { const t = document.createElement('canvas'); t.width = src.width; t.height = src.height; t.getContext('2d').putImageData(src, 0, 0); x.drawImage(t, 0, 0, w, h); }
    else x.drawImage(src, 0, 0, w, h);
    data = x.getImageData(0, 0, w, h);
  }
  const r = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
  return r && typeof r.data === 'string' ? r.data : null;
}
