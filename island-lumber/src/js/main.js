// Entry point. Each module is a no-op when its markup is not on the page.
import { initSeal } from './seal.js';
import { initStatus } from './status.js';
import { initHeader } from './header.js';
import { initMenu } from './menu.js';
import { initLenis } from './lenis.js';
import { initReveal } from './reveal.js';
import { initScrollScenes } from './scroll-scenes.js';
import { initDisclosures } from './disclosure.js';
import { initVideos } from './video.js';
import { initMagnetic } from './magnetic.js';
import { initRail } from './rail.js';
import { initGallery } from './gallery.js';
import { initMap } from './map.js';
import { inView } from 'motion';

const run = (name, fn) => {
  try { fn(); } catch (error) { console.error(`[ilco] ${name} failed`, error); }
};

// First the things a visitor sees in the first second.
run('seal', initSeal);
run('status', initStatus);
run('header', initHeader);
run('menu', initMenu);
run('lenis', initLenis);
run('reveal', initReveal);
run('scenes', initScrollScenes);
run('disclosures', initDisclosures);
run('videos', initVideos);
run('magnetic', initMagnetic);
run('rail', initRail);
run('gallery', initGallery);
run('map', initMap);

// The quote form script loads when the form comes near the viewport.
const form = document.querySelector('[data-quote-form]');
if (form) {
  const stop = inView(form, () => {
    stop();
    import('./form.js').then((m) => m.initForm(form));
  }, { margin: '0px 0px 600px 0px' });
}

// Italic Newsreader is only used by the pull quote and the reviews. It loads when those come
// near the screen (never during the first paint), then swaps in.
const quotes = document.querySelectorAll('.pullquote, .review');
if (quotes.length && document.fonts?.load) {
  const stopQuotes = inView(quotes, () => {
    stopQuotes();
    document.fonts.load('italic 400 1em Newsreader').then(() => {
      document.documentElement.classList.add('has-italic');
    }).catch(() => {});
  }, { margin: '0px 0px 900px 0px' });
}
