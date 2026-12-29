/* Runs on every shop page, then loads the module named in <body data-page>. */
import { hasNews, loadCatalog } from './core/catalog.js';
import { connected } from './core/backend.js';
import { getSettings, known } from './core/settings.js';
import { onChange } from './core/storage.js';
import { dial, esc } from './core/format.js';
import { initGlass } from './ui/glass.js';
import { initHeader } from './ui/header.js';
import { initSearch } from './ui/searchbar.js';
import { initLoader, reveal } from './ui/motion.js';
import { initCards } from './ui/card.js';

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

/* Every word and detail the owner can edit is filled in here, so a change in the
   dashboard shows on the next visit without rebuilding anything. */
function fillSite() {
  const { contact, brand, content, delivery } = getSettings();
  const tel = dial(contact.phone);
  const links = { tel: `tel:${tel}`, sms: `sms:${tel}`, mail: `mailto:${contact.email}`, tiktok: `https://www.tiktok.com/@${contact.tiktok}`, whatsapp: contact.whatsapp === true ? `https://wa.me/${tel.replace('+', '')}` : '' };
  document.querySelectorAll('[data-link]').forEach((a) => { const to = links[a.dataset.link]; if (to) { a.href = to; a.closest('[data-optional]')?.removeAttribute('hidden'); } });
  const text = { phone: contact.phone, email: contact.email, tiktok: contact.tiktok, 'tiktok-label': `TikTok: ${contact.tiktok}`, 'size-line': content.hero.size, story: known(brand.story), hours: known(contact.hours), window: delivery.window, pickup: known(delivery.pickupLocation), 'about-title': content.about.title, 'about-text': content.about.text };
  document.querySelectorAll('[data-text]').forEach((el) => {
    const v = text[el.dataset.text];
    if (v) { if (el.textContent !== v) el.textContent = v; if (!el.closest('[data-link]')) el.closest('[data-optional]')?.removeAttribute('hidden'); }
  });
  document.querySelectorAll('[data-methods]').forEach((ul) => { ul.innerHTML = delivery.methods.filter((m) => !m.hidden).map((m) => `<li>${esc(m.name)}</li>`).join('') + (ul.dataset.methods || ''); });
  document.querySelectorAll('[data-makes]').forEach((ul) => { ul.innerHTML = content.about.list.map((t) => `<li>${esc(t)}</li>`).join(''); });
  // The details search engines read, kept in step with the dashboard.
  const facts = document.querySelector('script[type="application/ld+json"]');
  if (facts) facts.textContent = JSON.stringify({ ...JSON.parse(facts.textContent), telephone: tel, email: contact.email, sameAs: [links.tiktok] });
  const faq = document.querySelector('[data-faq]');
  if (faq) faq.innerHTML = content.faq.filter((f) => f.q && f.a).map((f, i) => `<details${i ? '' : ' open'}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
}

/* An open page catches up when the owner has changed something meanwhile. */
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

initLoader();
initGlass();
await loadCatalog().catch(() => document.querySelector('#main').insertAdjacentHTML('afterbegin', '<p class="notice" role="alert">The shop could not be loaded just now. Please try again in a moment.</p>'));
fillSite();
stayCurrent();
initHeader();
initSearch();
initCards();
await PAGES[document.body.dataset.page]?.().then((m) => m.default());
reveal();
