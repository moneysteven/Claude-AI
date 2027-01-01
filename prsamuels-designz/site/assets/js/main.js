/* Runs on every shop page, then loads the module named in <body data-page>. */
import { hasNews, loadCatalog } from './core/catalog.js';
import { connected } from './core/backend.js';
import { onChange } from './core/storage.js';
import { initGlass } from './ui/glass.js';
import { initBar, initHeader } from './ui/header.js';
import { initSearch } from './ui/searchbar.js';
import { initLoader, reveal } from './ui/motion.js';
import { initCards } from './ui/card.js';
import { fillSite } from './ui/fill.js';
import { initControls } from './ui/controls.js';
import { initFolds } from './ui/accordion.js';
import { initPapers } from './ui/papers.js';
import { initPictures } from './ui/arrive.js';
import { initPhones } from './ui/phone.js';
import { initGuard } from './ui/guard.js';
import { initTheme } from './ui/theme.js';

const PAGES = {
  index: () => import('./pages/home.js'),
  shop: () => import('./pages/shop.js'),
  product: () => import('./pages/product.js'),
  cart: () => import('./pages/cart.js'),
  checkout: () => import('./pages/checkout.js'),
  order: () => import('./pages/order.js'),
  custom: () => import('./pages/request.js'),
  schools: () => import('./pages/request.js'),
  wall: () => import('./pages/wall.js'),
  privacy: () => import('./pages/legal.js'),
  terms: () => import('./pages/legal.js'),
  'delivery-returns': () => import('./pages/legal.js'),
  copyright: () => import('./pages/legal.js'),
};

/* An open page catches up when the shop has changed something meanwhile. */
function stayCurrent() {
  let stale = false;
  const mark = () => { stale = true; };
  onChange('catalog', mark); onChange('settings', mark);
  // Live: ask again when someone comes back after five minutes or more.
  let left = Date.now();
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { left = Date.now(); return; }
    if (connected && Date.now() - left > 3e5) { left = Date.now(); stale ||= await hasNews().catch(() => false); }
    const busy = ['checkout', 'custom', 'schools', 'order'].includes(document.body.dataset.page) || document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea');
    if (stale && !document.hidden && !busy) location.reload();
  });
}

/* Works on 404.html too, where <base> would send #main to the home page. */
document.querySelector('.skip').addEventListener('click', (e) => {
  e.preventDefault();
  const main = document.querySelector('#main');
  main.focus({ preventScroll: true });
  main.scrollIntoView();
});

initGuard();
initTheme();
initLoader();
initGlass();
initFolds();
initControls();
initPhones();
initPapers();
initPictures();
initBar();
const searchReady = initSearch();
await loadCatalog().catch(() => document.querySelector('#main').insertAdjacentHTML('afterbegin', '<p class="notice" role="alert">The shop could not be loaded just now. Please try again in a moment.</p>'));
fillSite();
stayCurrent();
initHeader();
searchReady();
initCards();
await PAGES[document.body.dataset.page]?.().then((m) => m.default());
reveal();
