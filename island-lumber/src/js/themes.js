// Section transitions (3.7): every section declares data-theme; one ScrollTrigger per boundary
// moves --bg/--fg (and the two secondary colours) on <html> from 40vh before the boundary to 20vh
// after it. Visit is the dusk: warm paper going to night by the footer. Never a hard cut.
// The colours are mixed here and only ever written (a GSAP tween of a CSS variable reads the
// computed style first, which forces a full style recalculation in the middle of a scroll).
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { root, $, $$ } from './util.js';

export const THEMES = {
  cream: { bg: '#F6F2EA', fg: '#1E2B45', fg2: '#5B6475', label: '#8A5530' },
  paper: { bg: '#EFE9DE', fg: '#1E2B45', fg2: '#5B6475', label: '#8A5530' },
  ink: { bg: '#1E2B45', fg: '#F6F2EA', fg2: '#B9BFCB', label: '#B9BFCB' },
  forest: { bg: '#2F4537', fg: '#F6F2EA', fg2: '#BCC6BC', label: '#BCC6BC' },
  dusk: { bg: '#EFE2CF', fg: '#1E2B45', fg2: '#5B6475', label: '#8A5530' },
  night: { bg: '#141B2B', fg: '#F6F2EA', fg2: '#B9BFCB', label: '#B9BFCB' },
};
const KEYS = ['bg', 'fg', 'fg2', 'label'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const RGB = Object.fromEntries(Object.entries(THEMES).map(([name, t]) => [name, Object.fromEntries(KEYS.map((k) => [k, rgb(t[k])]))]));
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(', ')})`;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const current = { dark: false, live: false };

export function initThemes() {
  const sections = $$('main [data-theme], footer[data-theme]')
    .filter((el) => el.getClientRects().length && !el.parentElement.closest('main [data-theme]'));
  if (!sections.length || !RGB[sections[0].dataset.theme]) return;
  const base = RGB[sections[0].dataset.theme];
  const bounds = [];
  const written = {};
  const apply = () => {
    // The latest boundary that has begun decides the colours (they follow one another down the page).
    let b = null;
    for (const x of bounds) if (x.p > 0) b = x;
    for (const k of KEYS) {
      // The ground moves across the whole boundary; the text flips quickly when the ground is half
      // way (0.45 to 0.55), so it never sits grey on grey.
      const t = b ? (k === 'bg' ? b.p : clamp01((b.p - 0.45) / 0.1)) : 0;
      const value = b ? mix(b.from[k], b.to[k], t) : mix(base[k], base[k], 0);
      if (written[k] !== value) {
        root.style.setProperty(`--${k}`, value);
        written[k] = value;
      }
    }
    const fg = b ? (b.p >= 0.5 ? b.to.fg : b.from.fg) : base.fg;
    current.dark = fg[0] > 128;
  };
  for (let i = 1; i < sections.length; i++) {
    const fromName = sections[i - 1].dataset.theme;
    const toName = sections[i].dataset.theme;
    if (!RGB[fromName] || !RGB[toName] || fromName === toName) continue;
    const dusk = fromName === 'dusk' && toName === 'night';
    const last = sections[i].matches('footer');
    const bound = { from: RGB[fromName], to: RGB[toName], p: 0 };
    bounds.push(bound);
    const set = (self) => {
      if (bound.p === self.progress) return;
      bound.p = self.progress;
      apply();
    };
    ScrollTrigger.create({
      trigger: sections[i],
      // The dusk darkens across the whole of Visit; the footer's colour completes by the page end.
      start: dusk ? 'top 92%' : last ? 'top bottom' : 'top 40%',
      end: dusk ? 'top 12%' : last ? 'max' : 'top -20%',
      onUpdate: set,
      onRefresh: set,
    });
  }
  apply();
  current.live = true;
  root.classList.add('themes-live');
  // The last line has its own ground (a gradient to night): the fixed labels at the foot of the
  // screen turn cream as soon as the dark reaches them, ahead of the page's own colour change.
  const last = $('.last');
  if (last) ScrollTrigger.create({ trigger: last, start: 'top 83%', end: 'max', toggleClass: { targets: root, className: 'ui-night' } });
}

/** Is the page on a dark ground right now? (for the cursor colours) */
export function onDark() {
  if (current.live) return current.dark;
  const fg = getComputedStyle(root).getPropertyValue('--fg').trim();
  const m = /rgba?\((\d+)/.exec(fg);
  if (m) return Number(m[1]) > 128;
  return fg.toLowerCase() === '#f6f2ea';
}
