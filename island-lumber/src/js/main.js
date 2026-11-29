// Entry. Boot order (5): critical CSS and fonts -> preloader -> (idle) the WebGL chunk -> sequence
// frames in batches. One loop: gsap.ticker drives Lenis, WebGL, the cursor and the sequences.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MODE, root, $, idle } from './util.js';
import { initScroll, scrollToEl } from './scroll.js';
import { initThemes } from './themes.js';
import { initDaylight } from './daylight.js';
import { initHeader } from './header.js';
import { initMenu } from './menu.js';
import { initStatus } from './status.js';
import { initCursor } from './cursor.js';
import { initSound } from './sound.js';
import { runPreloader } from './preloader.js';
import { prepareHero, playHeroIntro, openHero, attachRings } from './hero.js';
import { preloadWalk, initWalk, initTrees } from './walk.js';
import { initYears } from './years.js';
import { initYard } from './yard.js';
import { initDelivery } from './delivery.js';
import { initMerch } from './merch.js';
import { initReviews } from './reviews.js';
import { initVisit } from './visit.js';
import { initReveals } from './reveal.js';
import { initWatchdog } from './watchdog.js';
import { probeGL } from './gl/probe.js';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, DrawSVGPlugin);

const run = (name, fn) => {
  try { return fn(); } catch (error) { console.error(`[ilco] ${name} failed`, error); return null; }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. Things that work everywhere, right away.
run('scroll', initScroll);
run('status', initStatus);
run('header', initHeader);
run('menu', initMenu);
run('daylight', initDaylight);
run('cursor', initCursor);
run('sound', initSound);

// 2. WebGL: the capability check now (cheap), so a device without a usable GPU shows the static
//    rings from the first frame; the GL layer itself on idle (never blocks the first paint).
let glModule = null;
const glProbe = MODE.full || MODE.touch ? probeGL(MODE.forced) : null;
if ((MODE.full || MODE.touch) && !glProbe) toLite();
const glReady = new Promise((resolve) => {
  if (!(MODE.full || MODE.touch)) { resolve(null); return; }
  idle(() => import('./gl/index.js').then((m) => { glModule = m; resolve(m.startGL(glProbe)); }).catch((error) => { console.warn('[gl]', error); resolve(null); }), 300);
});

// 3. Sections, once fonts are in (SplitText measures lines), created in page order so every pin
//    knows the ones above it.
const fonts = Promise.race([document.fonts.ready, wait(3500)]);
fonts.then(() => root.classList.add('fonts-ready'));
const heroReady = prepareHero();
// Yield between sections so the set-up is many short tasks, not one long one.
const yieldToMain = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
const sectionsReady = fonts.then(async () => {
  for (const [name, init] of [['walk', initWalk], ['years', initYears], ['yard', initYard], ['delivery', initDelivery],
    ['trees', initTrees], ['merch', initMerch], ['reviews', initReviews], ['visit', initVisit], ['reveals', initReveals], ['themes', initThemes]]) {
    run(name, init);
    await yieldToMain();
  }
  ScrollTrigger.refresh();
});
glReady.then((api) => {
  if (api) run('rings', () => attachRings(api));
  else if (MODE.full || MODE.touch) toLite(); // no WebGL after all: MODE.lite (static rings, CSS grain)
});

// 4. Preloader (home), then the hero; or straight in.
function afterIntro() {
  // Italic Newsreader (pull quote, reviews) loads after the first paint and well before the quotes.
  idle(() => document.fonts.load('italic 340 1em Newsreader').then(() => root.classList.add('has-italic')).catch(() => {}), 1200);
  setTimeout(() => initWatchdog(toLite), 1500);
  if (location.hash.length > 1) {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) sectionsReady.then(() => requestAnimationFrame(() => scrollToEl(target, { immediate: true })));
  }
}
if ($('[data-preloader]')) {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash.length <= 1) window.scrollTo(0, 0);
  runPreloader({
    tasks: [fonts, heroReady, preloadWalk(), glReady, sectionsReady],
    onSplit: (duration) => openHero(duration),
    onDone: () => { playHeroIntro(); afterIntro(); },
  });
} else {
  afterIntro();
}

// 5. On demand: the lightbox and the Pro Desk form.
document.addEventListener('click', (e) => {
  const img = e.target.closest?.('main .frame img, main .frame');
  if (!img || e.target.closest('a, button, .card, [data-rail]')) return;
  const target = img.tagName === 'IMG' ? img : img.querySelector('img');
  if (!target) return;
  import('./lightbox.js').then((m) => m.open(target));
});
const form = $('[data-quote-form]');
if (form) import('./form.js').then((m) => m.initForm(form));

/** The fps watchdog decided this device needs MODE.lite. */
function toLite() {
  if (MODE.lite || MODE.reduced) return;
  Object.assign(MODE, { name: 'lite', full: false, touch: false, lite: true });
  root.dataset.mode = 'lite';
  root.classList.remove('has-cursor');
  glModule?.stopGL();
}
