// Meet Conroy · the cinematic launch (first open per session). Built from the real logo files:
// the masked emblem image + a canvas of neural light on top + the real wordmark images. Not a redraw.
//   0.00s darkness → a white-gold spark at the centre
//   0.35s the brain's neural lines light up from it (blue left, violet right) while the real brain is unmasked
//   1.25s the gold C resolves around it, a metallic glint sweeps across
//   2.00s light trails orbit once
//   2.55s MEETCONROY rises through a line mask, SUPER INTELLIGENCE opens between its gold rules
//   3.75s the launch wipes up and the app forms in underneath (hero settles from 1.08, tab bar rises, cards stagger)
// ≈ 4.6 s total, never later than 7 s. Once per session (sessionStorage), never with reduced motion or data saver
// (the <head> script decides). "Skip" is the first Tab stop (44 px); Esc skips too.
import { GEO, COLORS, brainGraph, drawSpark, drawComet, drawGlint } from './orb.js';

const T = { lines: 350, linesEnd: 1300, cStart: 1250, cEnd: 2050, glint: 1650, orbit: 2000, orbitEnd: 3000, words: 2550, out: 3750, outDur: 850 };
const PAD = 0.25;                                   // the launch canvas extends 25% beyond the emblem
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const easeIO = t => { t = Math.max(0, Math.min(1, t)); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

let donePromise = null;
/** Runs the launch if the <head> script switched it on. Resolves when the app is in view (immediately if no launch). */
export function runLaunch() {
  if (donePromise) return donePromise;
  const root = document.documentElement, el = document.getElementById('launch');
  if (!el || !root.classList.contains('launch-on')) { el?.remove(); root.classList.remove('launch-on'); return (donePromise = Promise.resolve(false)); }

  let resolveDone; donePromise = new Promise(r => { resolveDone = r; });
  const shell = ['app', 'tabbar', 'fab-mic'].map(id => document.getElementById(id)).concat([document.querySelector('.skip-link')]).filter(Boolean);
  shell.forEach(n => { n.inert = true; });

  const img = el.querySelector('.launch__img'), emblem = el.querySelector('.launch__emblem'), canvas = el.querySelector('.launch__canvas');
  const skip = el.querySelector('[data-launch-skip]'), c = canvas.getContext('2d');
  const G = brainGraph();
  let W = 0, S = 0, dpr = 1, raf = 0, t0 = 0, stage = 0, words = false;
  const fit = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = emblem.clientWidth || 300; W = Math.round(w * (1 + PAD * 2) * dpr); S = W / (1 + PAD * 2);
    canvas.width = canvas.height = W;
  };
  fit(); addEventListener('resize', fit);
  const X = u => (u + PAD) * S, Y = X;

  function draw(now) {
    raf = requestAnimationFrame(draw);
    const t = now - t0, k = dpr;
    c.clearRect(0, 0, W, W);
    c.globalCompositeOperation = 'lighter';

    // 1) the spark appears
    const sparkIn = ease(t / 380);
    const linesP = (t - T.lines) / (T.linesEnd - T.lines);
    const cP = (t - T.cStart) / (T.cEnd - T.cStart);

    // 2) neural lines grow outward from the spark (they fade as the real image takes over)
    if (t > T.lines) {
      const fade = 1 - ease((t - 1500) / 700);
      if (fade > 0) {
        const reach = ease(linesP) * (G.maxD + .02);
        c.lineCap = 'round';
        G.edges.forEach(e => {
          if (e.d > reach) return;
          const f = Math.min(1, (reach - e.d) / Math.max(.001, e.len));
          const bx = e.a.x + (e.b.x - e.a.x) * f, by = e.a.y + (e.b.y - e.a.y) * f;
          c.strokeStyle = rgba(e.c, .75 * fade); c.lineWidth = Math.max(1, 1.5 * k);
          c.beginPath(); c.moveTo(X(e.a.x), Y(e.a.y)); c.lineTo(X(bx), Y(by)); c.stroke();
        });
        G.nodes.forEach(n => {
          if (n.d > reach) return;
          const pop = Math.min(1, (reach - n.d) / .05);
          const g = c.createRadialGradient(X(n.x), Y(n.y), 0, X(n.x), Y(n.y), S * .022);
          g.addColorStop(0, rgba([255, 255, 255], .95 * pop * fade)); g.addColorStop(.35, rgba(n.c, .8 * pop * fade)); g.addColorStop(1, rgba(n.c, 0));
          c.fillStyle = g; c.beginPath(); c.arc(X(n.x), Y(n.y), S * .022, 0, Math.PI * 2); c.fill();
        });
      }
      // the real emblem is unmasked from the spark outward: brain first, then the C
      const lr = t < T.cStart ? .5 * ease(linesP) : .5 + .62 * easeIO(cP);
      emblem.style.setProperty('--lr', lr.toFixed(4));
      img.style.setProperty('--lo', Math.min(1, ease((t - T.lines) / 400)).toFixed(3));
      img.style.setProperty('--lb', (.62 + .38 * ease((t - T.lines) / 1500)).toFixed(3));
      if (cP >= 1 && !img.classList.contains('is-full')) img.classList.add('is-full');
    }

    // brain glow
    const glowA = .22 * sparkIn * (1 - .5 * ease((t - 2200) / 900));
    const gx = X(GEO.brain.cx), gy = Y(GEO.brain.cy + .02), gr = S * (.2 + .2 * ease(linesP));
    const gg = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    gg.addColorStop(0, rgba(COLORS.electric, glowA)); gg.addColorStop(.6, rgba(COLORS.violet, glowA * .5)); gg.addColorStop(1, rgba(COLORS.violet, 0));
    c.fillStyle = gg; c.beginPath(); c.arc(gx, gy, gr, 0, Math.PI * 2); c.fill();

    // 3) the glint across the C
    if (t > T.glint && t < T.glint + 1000) drawGlint(c, X, Y, S, (t - T.glint) / 900);

    // 4) one orbit of the light trail
    if (t > T.orbit && t < T.orbitEnd + 200) {
      const p = easeIO((t - T.orbit) / (T.orbitEnd - T.orbit)), th = -Math.PI * .85 + p * Math.PI * 2;
      const a = Math.min(1, (t - T.orbit) / 200) * (1 - Math.max(0, (t - T.orbitEnd) / 200));
      drawComet(c, X, Y, S, th, { tail: 34, step: .045, size: 1.6, alpha: a });
    }

    // the spark: big entrance, then a calm pulse
    const amp = t < 1200 ? .9 * (1 - ease(t / 1200)) + .2 : .18 + .1 * Math.sin(t / 260);
    drawSpark(c, X(GEO.spark[0]), Y(GEO.spark[1]), S * .022 * (0.4 + .6 * sparkIn), amp, sparkIn);
    c.globalCompositeOperation = 'source-over';

    if (!words && t > T.words) { words = true; el.classList.add('is-words'); }
    if (t > T.out) reveal();
  }

  function reveal() {
    if (stage === 2) return; stage = 2;
    try { sessionStorage.setItem('mc-launch-seen', '1'); } catch (e) {}
    const hadFocus = el.contains(document.activeElement);
    el.classList.add('is-out');
    shell.forEach(n => { n.inert = false; });
    root.classList.add('launch-in');
    root.classList.remove('launch-on');
    removeEventListener('keydown', onKey, true);
    if (hadFocus) { const h = document.querySelector('#view h1'); (h || document.getElementById('view'))?.focus({ preventScroll: true }); }
    setTimeout(() => {
      cancelAnimationFrame(raf); removeEventListener('resize', fit); el.remove();
      document.dispatchEvent(new CustomEvent('mc:launch-done'));
      resolveDone(true);
    }, T.outDur + 50);
    setTimeout(() => root.classList.remove('launch-in'), 2400);
  }
  const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); reveal(); } };
  addEventListener('keydown', onKey, true);
  skip.addEventListener('click', reveal);

  // start once the emblem can paint (never wait more than 600 ms), and hard-stop so the app is in by 7 s
  const ready = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
  Promise.race([ready, new Promise(r => setTimeout(r, 600))]).then(() => {
    if (stage === 2) return;
    stage = 1; t0 = performance.now();
    el.classList.add('is-running');
    raf = requestAnimationFrame(draw);
  });
  setTimeout(reveal, Math.max(0, 6000 - performance.now()));
  return donePromise;
}
