// fps watchdog (5): if the median frame time over 2 s exceeds 24 ms, drop to MODE.lite (static
// rings, DOM images with CSS grain, no cursor). Not when a mode is forced with ?mode=.
import gsap from 'gsap';
import { MODE } from './util.js';

export function initWatchdog(toLite) {
  if (!(MODE.full || MODE.touch) || MODE.forced) return;
  const samples = [];
  const tick = (time, delta) => {
    if (document.hidden) return;
    samples.push([time, delta]);
    while (samples.length && time - samples[0][0] > 2) samples.shift();
  };
  gsap.ticker.add(tick);
  let bad = 0;
  const id = setInterval(() => {
    if (document.hidden) return;
    const sorted = samples.map((s) => s[1]).sort((a, b) => a - b);
    const median = sorted.length >= 3 ? sorted[sorted.length >> 1] : Infinity;
    bad = median > 24 ? bad + 1 : 0;
    if (bad >= 2) {
      clearInterval(id);
      gsap.ticker.remove(tick);
      toLite(median);
    }
  }, 2000);
}
