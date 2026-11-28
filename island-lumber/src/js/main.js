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
for (const form of document.querySelectorAll('[data-quote-form]')) {
  const stop = inView(form, () => {
    stop();
    import('./form.js').then((m) => m.initForm(form));
  }, { margin: '0px 0px 600px 0px' });
}

// Italic Newsreader is only used by the pull quote and the reviews. It stays out of the first
// paint and loads once the page has finished loading (or sooner, if those quotes come near the
// screen). The swap rewraps the quotes, so it must land long before anyone scrolls to them:
// a late swap shifts the page under the reader and makes a jump to Careers or Visit stop short.
const quotes = document.querySelectorAll('.pullquote, .review');
if (quotes.length && document.fonts?.load) {
  let started = false;
  let stopQuotes = () => {};
  const loadItalic = () => {
    if (started) return;
    started = true;
    stopQuotes();
    document.fonts.load('italic 400 1em Newsreader').then(() => {
      document.documentElement.classList.add('has-italic');
    }).catch(() => {});
  };
  stopQuotes = inView(quotes, loadItalic, { margin: '0px 0px 900px 0px' });
  const afterLoad = () => (window.requestIdleCallback ? requestIdleCallback(loadItalic, { timeout: 1500 }) : setTimeout(loadItalic, 300));
  if (document.readyState === 'complete') afterLoad();
  else addEventListener('load', afterLoad, { once: true });
}
