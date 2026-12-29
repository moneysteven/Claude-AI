/* The living part of the glass: a soft light under the pointer, and an edge that
   bends what is behind it. Only Chromium can bend a backdrop, so other browsers
   keep the plain frosted glass from css/glass.css. */
import { calm } from './motion.js';

const LIT = '.glass, .smoke';
const bends = !!navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium') && matchMedia('(min-width: 768px)').matches;
let defs, made = 0;

/* A picture that tells each edge pixel how far to look inwards. */
function lens(w, h, r, edge) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), d = x.createImageData(w, h);
  for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
    const px = i + .5 - w / 2, py = j + .5 - h / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r;
    const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)), depth = r - out - Math.min(Math.max(qx, qy), 0);
    let nx = 0, ny = 0;
    if (qx > 0 && qy > 0) { nx = qx / (out || 1) * Math.sign(px); ny = qy / (out || 1) * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
    const k = depth < 0 || depth > edge ? 0 : (1 - depth / edge) ** 2.2;
    d.data[o] = 128 - nx * k * 127; d.data[o + 1] = 128 - ny * k * 127; d.data[o + 2] = 128; d.data[o + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return c.toDataURL();
}

function bend(el) {
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
  if (!w || !h || el.bent === `${w}x${h}`) return;
  el.bent = `${w}x${h}`;
  const id = el.lensId ??= `lens-${++made}`, r = Math.min(parseFloat(getComputedStyle(el).borderRadius) || 0, w / 2, h / 2);
  defs ??= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'sr-only', ariaHidden: 'true' }));
  defs.querySelector(`#${id}`)?.closest('svg').remove();
  defs.insertAdjacentHTML('beforeend', `<svg width="0" height="0"><filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage href="${lens(w, h, r, Math.min(20, h / 2.4))}" x="0" y="0" width="${w}" height="${h}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
  el.style.setProperty('--lens', `url(#${id})`);
  el.style.setProperty('--glass-blur', 'blur(5px) saturate(1.7)');
}

export function initGlass() {
  if (matchMedia('(hover: hover)').matches && !calm()) {
    addEventListener('pointermove', (e) => {
      const el = e.target.closest?.(LIT);
      if (!el) return;
      const b = el.getBoundingClientRect();
      el.style.setProperty('--gx', `${e.clientX - b.left}px`); el.style.setProperty('--gy', `${e.clientY - b.top}px`);
    }, { passive: true });
  }
  if (!bends) return;
  const sizes = new ResizeObserver((all) => all.forEach((e) => bend(e.target)));
  document.querySelectorAll('[data-lens]').forEach((el) => sizes.observe(el));
}
