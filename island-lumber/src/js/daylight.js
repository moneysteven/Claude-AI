// The yard's day (2.5): scroll progress 0 -> 1 is 7:30 AM -> 4:30 PM on the clock, and a soft-light
// tint moves from dawn to dusk. Also the slow things tied to the whole page (3.15): the header seal
// turns 360 degrees over the page like a dial, the footer seal turns, and two faint light leaks
// drift on a 60 s Lissajous path in the hero and at dusk.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MODE, $, clamp, viewport } from './util.js';
import { scrollState } from './scroll.js';

// [progress, r, g, b, alpha]
const STOPS = [
  [0, 0xCF, 0xE0, 0xF0, 0.1],
  [0.3, 0xFF, 0xF6, 0xE6, 0.04],
  [0.5, 0xFF, 0xF6, 0xE6, 0],
  [0.8, 0xF2, 0xB9, 0x79, 0.08],
  [0.95, 0xE5, 0x8F, 0x5B, 0.1],
  [1, 0x14, 0x1B, 0x2B, 0],
];
export function tintAt(p) {
  let i = 1;
  while (i < STOPS.length - 1 && p > STOPS[i][0]) i++;
  const a = STOPS[i - 1];
  const b = STOPS[i];
  const t = clamp((p - a[0]) / (b[0] - a[0] || 1), 0, 1);
  const mix = (k) => a[k] + (b[k] - a[k]) * t;
  return [mix(1), mix(2), mix(3), mix(4)];
}
export const light = { timeOfDay: 0 };

/** 7:30 AM + p x 9 hours, in one-minute steps. */
export function clockAt(p) {
  const minutes = 450 + Math.round(clamp(p, 0, 1) * 540);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function initDaylight() {
  const tint = $('[data-tint]');
  const clock = $('[data-clock-time]');
  const dial = $('[data-seal-dial]');
  const footSeal = $('[data-seal-turn]');
  const leaks = $('[data-leaks]');
  const hero = $('[data-hero]');
  const visit = $('#visit');
  const [warm, cream] = leaks ? [...leaks.children] : [];
  let lastClock = '';
  const t0 = performance.now();
  // Where the dusk is, without measuring layout every frame.
  let duskP = 0;
  if (visit) ScrollTrigger.create({ trigger: visit, start: 'top bottom', end: 'bottom top', refreshPriority: -1, onUpdate: (self) => { duskP = self.progress; } });

  gsap.ticker.add(() => {
    const p = scrollState.progress;
    light.timeOfDay = p;
    if (!MODE.reduced) {
      const [r, g, b, a] = tintAt(p);
      if (tint) tint.style.backgroundColor = `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${a.toFixed(3)})`;
      const text = clockAt(p);
      if (clock && text !== lastClock) { clock.textContent = text; lastClock = text; }
      if (dial) dial.style.transform = `rotate(${(p * 360).toFixed(2)}deg)`;
      if (footSeal) footSeal.style.transform = `rotate(${(scrollState.y * 0.06).toFixed(2)}deg)`;
    }
    if (leaks && !MODE.reduced) {
      // Visible over the hero and the dusk only, and only barely.
      const vh = viewport.h;
      const heroK = hero ? clamp(1 - scrollState.y / (vh * 0.9), 0, 1) : 0;
      const duskK = visit ? Math.sin(Math.PI * duskP) ** 2 : 0;
      leaks.style.opacity = Math.max(heroK, duskK).toFixed(3);
      if (Math.max(heroK, duskK) > 0.01) {
        const t = ((performance.now() - t0) / 60000) * Math.PI * 2; // 60 s period
        warm.style.transform = `translate3d(${(Math.sin(t) * 6).toFixed(2)}vmax, ${(Math.sin(2 * t + 1) * 4).toFixed(2)}vmax, 0)`;
        cream.style.transform = `translate3d(${(Math.sin(t + 2) * -5).toFixed(2)}vmax, ${(Math.sin(3 * t) * 4).toFixed(2)}vmax, 0)`;
      }
    }
  });
}
