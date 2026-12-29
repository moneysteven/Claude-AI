/* Turns a photo into the three pictures the website uses, all small and all
   watermarked. The original never leaves this device. */
import { readPhoto, toBlob } from '../../assets/js/ui/photo.js';
import { icon } from '../../assets/js/ui/icon.js';

const MARK = 'PRSamuels Designz - Preview';
export { readPhoto };

function cut(src, c, longEdge) {
  const w = src.width * c.w, h = src.height * c.h, k = Math.min(1, longEdge / Math.max(w, h));
  const out = document.createElement('canvas'); out.width = Math.max(1, Math.round(w * k)); out.height = Math.max(1, Math.round(h * k));
  const x = out.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.drawImage(src, src.width * c.x, src.height * c.y, w, h, 0, 0, out.width, out.height);
  return out;
}
function watermark(canvas) {
  const x = canvas.getContext('2d'), { width: w, height: h } = canvas, size = Math.max(11, Math.max(w, h) * .026), long = Math.hypot(w, h);
  x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 7); x.font = `600 ${size}px "Hanken Grotesk", sans-serif`; x.textBaseline = 'middle';
  const step = x.measureText(MARK).width + size * 2.6;
  for (let row = 0, y = -long / 2; y < long / 2; y += size * 5.2, row++) for (let at = -long / 2 - (row % 2 ? step / 2 : 0); at < long / 2; at += step) {
    x.lineWidth = size * .14; x.strokeStyle = 'rgba(255,255,255,.34)'; x.strokeText(MARK, at, y);
    x.fillStyle = 'rgba(47,42,37,.3)'; x.fillText(MARK, at, y);
  }
  x.restore(); return canvas;
}
/* The chart hanging on a calm wall, as on every product card. */
function onWall(front) {
  const c = document.createElement('canvas'); c.width = 600; c.height = 660;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 600, 660);
  g.addColorStop(0, '#E9E4DA'); g.addColorStop(.5, '#E3DCD0'); g.addColorStop(1, '#D8D0C2'); x.fillStyle = g; x.fillRect(0, 0, 600, 660);
  const k = Math.min(500 / front.width, 536 / front.height), w = front.width * k, h = front.height * k, l = (600 - w) / 2, t = (660 - h) / 2, r = Math.min(w, h) * .03;
  const shape = () => { x.beginPath(); x.roundRect(l, t, w, h, r); };
  x.save(); x.shadowColor = 'rgba(70,56,40,.34)'; x.shadowBlur = 38; x.shadowOffsetY = 22; x.shadowOffsetX = 9; x.fillStyle = '#fff'; shape(); x.fill(); x.restore();
  x.save(); shape(); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(front, l, t, w, h);
  const shine = x.createLinearGradient(l, t, l + w, t + h); shine.addColorStop(0, 'rgba(255,255,255,.16)'); shine.addColorStop(.4, 'rgba(255,255,255,0)'); x.fillStyle = shine; x.fillRect(l, t, w, h); x.restore();
  return c;
}
const pack = async (c) => { const b = await toBlob(c, 'image/webp', .76); return b.type === 'image/webp' ? b : toBlob(c, 'image/jpeg', .78); }; // Safari has no WebP writer

export async function makePreviews(src, crop) {
  await document.fonts.load('600 20px "Hanken Grotesk"');
  const front = watermark(cut(src, crop, 800)), small = watermark(cut(src, crop, 400));
  const [f, s, w] = await Promise.all([front, small, onWall(front)].map(pack));
  return { blobs: { front: f, small: s, wall: w }, wide: front.width > front.height };
}
export function turned(src) {
  const c = document.createElement('canvas'); c.width = src.height; c.height = src.width;
  const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0); return c;
}

/* The crop window. Resolves to { src, crop }, or null when cancelled. */
export function cropper(src, crop = { x: 0, y: 0, w: 1, h: 1 }) {
  return new Promise((done) => {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="ask crop" aria-labelledby="crop-t"><h2 id="crop-t">Crop the photo</h2><p>Drag the corners to the edges of the chart.</p>
      <div class="stage"><div class="frame"><div class="cut">${['nw', 'ne', 'sw', 'se'].map((k) => `<button type="button" data-k="${k}" aria-label="${{ nw: 'Top left', ne: 'Top right', sw: 'Bottom left', se: 'Bottom right' }[k]} corner. Use the arrow keys."></button>`).join('')}</div></div></div>
      <div class="tools"><button class="strip" type="button" data-t="turn">${icon('rotate')}Turn</button><button class="strip" type="button" data-t="fit">11"x17"</button><button class="strip" type="button" data-t="all">Whole photo</button></div>
      <div class="btn-row"><button class="btn clear" type="button" data-t="no">Cancel</button><button class="btn" type="button" data-t="yes">Use this photo</button></div></dialog>`);
    const d = document.body.lastElementChild, frame = d.querySelector('.frame'), box = d.querySelector('.cut');
    let c = { ...crop }, picture = src, result = null;
    const paint = () => { box.style.cssText = `left:${c.x * 100}%;top:${c.y * 100}%;width:${c.w * 100}%;height:${c.h * 100}%`; };
    const place = () => {
      frame.querySelector('canvas')?.remove();
      const show = cut(picture, { x: 0, y: 0, w: 1, h: 1 }, 1100), most = Math.min(d.querySelector('.stage').clientWidth / show.width, Math.max(180, innerHeight * .46) / show.height);
      frame.style.width = `${show.width * most}px`; frame.style.height = `${show.height * most}px`; frame.prepend(show); paint();
    };
    const nudge = (k, dx, dy) => {
      const min = .08, r = c.x + c.w, b = c.y + c.h, lim = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      if (k === 'move') { c.x = lim(c.x + dx, 0, 1 - c.w); c.y = lim(c.y + dy, 0, 1 - c.h); } else {
        if (k.includes('w')) { c.x = lim(c.x + dx, 0, r - min); c.w = r - c.x; } else c.w = lim(c.w + dx, min, 1 - c.x);
        if (k.includes('n')) { c.y = lim(c.y + dy, 0, b - min); c.h = b - c.y; } else c.h = lim(c.h + dy, min, 1 - c.y);
      }
      paint();
    };
    let at = null;
    box.addEventListener('pointerdown', (e) => { e.preventDefault(); at = { x: e.clientX, y: e.clientY, k: e.target.dataset.k || 'move' }; box.setPointerCapture(e.pointerId); });
    box.addEventListener('pointermove', (e) => { if (!at) return; nudge(at.k, (e.clientX - at.x) / frame.clientWidth, (e.clientY - at.y) / frame.clientHeight); at.x = e.clientX; at.y = e.clientY; });
    ['pointerup', 'pointercancel'].forEach((n) => box.addEventListener(n, () => { at = null; }));
    box.addEventListener('keydown', (e) => { const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (s && e.target.dataset.k) { e.preventDefault(); nudge(e.target.dataset.k, s[0] * .01, s[1] * .01); } });
    d.addEventListener('click', (e) => {
      const t = e.target.closest('[data-t]')?.dataset.t;
      if (t === 'turn') { picture = turned(picture); c = { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w }; place(); }
      if (t === 'all') { c = { x: 0, y: 0, w: 1, h: 1 }; paint(); }
      if (t === 'fit') { const a = picture.width / picture.height, want = a > 1 ? 17 / 11 : 11 / 17, w = Math.min(1, want / a), h = Math.min(1, a / want); c = { x: (1 - w) / 2, y: (1 - h) / 2, w, h }; paint(); }
      if (t === 'yes') result = { src: picture, crop: c };
      if (t === 'yes' || t === 'no') d.close();
    });
    d.addEventListener('close', () => { d.remove(); done(result); });
    d.showModal(); place();
  });
}
