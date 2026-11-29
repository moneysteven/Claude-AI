// Preloader (3.1): the seal draws, then the yard is sawn open.
//   0.00-1.40  the four rules draw (DrawSVG 0% 0% -> 0% 100%, stagger 0.12); the island 0.20 after
//   0.90-1.70  rope and lettering revealed along the rope by a drawn mask (never faded)
//   counter    1965 -> 2026 as real load progress, at least 1.4 s, holds until loaded (max 6 s)
//   1.70-2.05  seal 1 -> 0.94; a 1 px kerf crosses the viewport (scaleX, 0.35 s, expo.inOut)
//   2.05-2.25  kerf to 2 px, 24 sawdust specks burst and fade over 0.7 s
//   2.20-3.30  the halves part (CustomEase "saw", 1.1 s) along a fibrous edge; the hero opens
// Repeat visits this session: 0.9 s, kerf and split only. Reduced motion: static seal 400 ms, fade.
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { MODE, root, $, $$, rng } from './util.js';
import { lockScroll, releaseScroll } from './scroll.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** The cut: 160 points of seeded noise (6 px) plus 6-8 splinters up to 18 px. */
function fibrous(W, H) {
  const rand = rng(1965);
  const knots = Array.from({ length: 42 }, () => rand() * 2 - 1);
  const pts = [];
  const N = 160;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 40;
    const k = Math.floor(t);
    const f = t - k;
    const s = f * f * (3 - 2 * f);
    const smooth = knots[k] * (1 - s) + knots[k + 1] * s;
    const fibre = rand() * 2 - 1;
    pts.push([(i / N) * W, H / 2 + (smooth * 0.75 + fibre * 0.25) * 6]);
  }
  const count = 6 + Math.floor(rand() * 3);
  for (let j = 0; j < count; j++) {
    const i = 4 + Math.floor(rand() * (N - 8));
    const dir = rand() < 0.5 ? -1 : 1;
    const len = 8 + rand() * 10;
    pts[i][1] += dir * len;
    pts[i + 1][1] += dir * len * 0.35;
  }
  return pts;
}
function cutHalves(top, bot) {
  if (!CSS.supports('clip-path', 'path("M0 0")')) return;
  const W = innerWidth;
  const H = innerHeight;
  const pts = fibrous(W, H);
  const line = (dy) => pts.map(([x, y]) => `${x.toFixed(1)},${(y + dy).toFixed(1)}`);
  // The two halves share the same edge (overlapping by 1 px, so there is no seam before the cut).
  const topEdge = line(0.5).reverse();
  const botEdge = line(-0.5);
  top.style.clipPath = `path("M0,0 L${W},0 L${topEdge.join(' L')} Z")`;
  bot.style.clipPath = `path("M0,${H} L${W},${H} L${botEdge.reverse().join(' L')} Z")`;
}

function dust(container, kerfY) {
  const rand = rng(2026);
  for (let i = 0; i < 24; i++) {
    const s = document.createElement('i');
    const size = 2 + Math.round(rand());
    s.style.cssText = `left:${(rand() * 100).toFixed(2)}%;width:${size}px;height:${size}px;top:${kerfY}px`;
    container.append(s);
    const dy = (10 + rand() * 50) * (rand() < 0.5 ? -1 : 1);
    gsap.fromTo(s, { y: 0, x: 0, rotate: 0, opacity: 0.8 },
      { y: dy, x: (rand() * 2 - 1) * 20, rotate: (rand() * 2 - 1) * 180, opacity: 0, duration: 0.7, ease: 'power2.out', onComplete: () => s.remove() });
  }
}

/**
 * @param {{ tasks: Promise[], onSplit?: (dur:number) => void, onDone?: () => void }} o
 */
export async function runPreloader({ tasks = [], onSplit, onDone }) {
  const pl = $('[data-preloader]');
  const finish = () => {
    pl?.remove();
    releaseScroll();
    onDone?.();
  };
  if (!pl) { onDone?.(); return; }
  pl.classList.add('is-js');
  // The header stays hidden under the cover until the split (fonts swap in unseen, no shift).
  const split = (dur) => { pl.classList.add('is-split'); onSplit?.(dur); };
  const hold = Number(/[?&]qa-hold=(\d+)/.exec(location.search)?.[1] || 0);
  // QA (?qa-hold): freeze on the animation clock, with lag smoothing, so a long task in a GPU-less
  // lab cannot make the timeline jump past the moment being captured.
  const clock = hold ? () => gsap.ticker.time * 1000 : () => performance.now();
  if (hold) {
    gsap.ticker.lagSmoothing(100, 33);
    const h0 = clock();
    const freeze = () => {
      if (clock() - h0 < hold) return;
      gsap.globalTimeline.pause();
      gsap.ticker.remove(freeze);
      root.dataset.qaHeld = '1';
    };
    gsap.ticker.add(freeze);
  }
  const seen = root.classList.contains('seen');
  try { sessionStorage.setItem('ilco-seen', '1'); } catch { /* private mode */ }
  lockScroll();

  if (MODE.reduced) {
    await Promise.race([Promise.allSettled(tasks), wait(1500)]);
    await wait(400);
    split(0);
    await gsap.to(pl, { opacity: 0, duration: 0.3 });
    finish();
    return;
  }

  const counter = $('[data-pl-count]', pl);
  const svgs = $$('.pl__seal svg', pl);
  const sym = $('#pl-seal', pl);
  let loaded = 0;
  tasks.forEach((t) => Promise.resolve(t).finally(() => { loaded++; }));

  if (!seen) {
    // One <symbol>, two <use>s: animating the symbol draws both halves.
    const rules = $$('.seal-rule', sym).map((el) => [el]);
    const island = $$('.seal-island path, .seal-island-path', sym);
    const mask = $('[data-pl-mask]', pl);
    const stars = $$('.seal-star', sym);
    const draw = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    rules.forEach((pair, i) => draw.fromTo(pair, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: 1.4 - 3 * 0.12 }, i * 0.12));
    if (island.length) draw.fromTo(island, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: 1.1 }, 0.2);
    if (mask) draw.fromTo(mask, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: 0.8, ease: 'power1.inOut' }, 0.9);
    if (stars.length) draw.fromTo(stars, { opacity: 0, scale: 0, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }, 1.32);
    pl.classList.add('is-drawn');

    // Counter: real progress, at least 1.4 s, holds on 2026 until everything has loaded (max 6 s).
    const t0 = clock();
    await new Promise((resolve) => {
      let shown = 1965;
      const tick = () => {
        if (root.dataset.qaHeld) return; // ?qa-hold: the counter freezes with everything else
        const t = (clock() - t0) / 1000;
        const loadP = tasks.length ? loaded / tasks.length : 1;
        let years = Math.floor(61 * Math.min(Math.min(1, t / 1.4), loadP));
        if (t >= 6) years = 61;
        if (1965 + years !== shown) { shown = 1965 + years; counter.textContent = String(shown); }
        if (years >= 61 && t >= 1.7 && (loadP >= 1 || t >= 6)) { gsap.ticker.remove(tick); resolve(); }
      };
      gsap.ticker.add(tick);
    });
  } else {
    if (counter) counter.hidden = true;
    await Promise.race([Promise.allSettled(tasks.slice(0, 1)), wait(600)]);
  }

  // The cut.
  const top = $('.pl__top', pl);
  const bot = $('.pl__bot', pl);
  const kerf = $('[data-pl-kerf]', pl);
  cutHalves(top, bot);
  const saw = CustomEase.create('saw', 'M0,0 C0.55,0 0.15,1 1,1');
  const fast = seen;
  const k = fast ? 0.25 : 0.35;
  const splitAt = fast ? 0.2 : 0.5;
  const splitDur = fast ? 0.7 : 1.1;
  await new Promise((resolve) => {
    gsap.timeline({ onComplete: resolve })
      .to(svgs, { scale: 0.94, transformOrigin: '50% 50%', duration: k, ease: 'power3.out' }, 0)
      .fromTo(kerf, { scaleX: 0 }, { scaleX: 1, duration: k, ease: 'expo.inOut' }, 0)
      .to(kerf, { scaleY: 2, duration: 0.2, ease: 'power2.out' }, k)
      .add(() => dust($('[data-pl-dust]', pl), innerHeight / 2), k)
      .to(kerf, { opacity: 0, duration: 0.25 }, splitAt + 0.05)
      .add(() => split(splitDur), splitAt)
      .to(top, { yPercent: -100, duration: splitDur, ease: saw }, splitAt)
      .to(bot, { yPercent: 100, duration: splitDur, ease: saw }, splitAt);
  });
  finish();
}
