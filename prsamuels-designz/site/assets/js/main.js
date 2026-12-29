/* Runs on every shop page, then loads the module named in <body data-page>. */
import { loadCatalog } from './core/catalog.js';
import { getSettings, known } from './core/settings.js';
import { onChange } from './core/storage.js';
import { esc } from './core/format.js';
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
};

/* Every word and detail the owner can edit is filled in here, so a change in the
   dashboard shows on the next visit without rebuilding anything. */
function fillSite() {
  const { contact, brand, content, delivery } = getSettings();
  const digits = contact.phone.replace(/\D/g, ''), tel = digits.length === 10 ? `+1${digits}` : `+${digits}`;
  const links = { tel: `tel:${tel}`, sms: `sms:${tel}`, mail: `mailto:${contact.email}`, tiktok: `https://www.tiktok.com/@${contact.tiktok}`, whatsapp: contact.whatsapp === true ? `https://wa.me/${tel.slice(1)}` : '' };
  document.querySelectorAll('[data-link]').forEach((a) => { const to = links[a.dataset.link]; if (to) { a.href = to; a.closest('[data-optional]')?.removeAttribute('hidden'); } });
  const text = { phone: contact.phone, email: contact.email, tiktok: contact.tiktok, story: known(brand.story), hours: known(contact.hours), window: delivery.window, pickup: known(delivery.pickupLocation), 'about-title': content.about.title, 'about-text': content.about.text };
  document.querySelectorAll('[data-text]').forEach((el) => {
    const v = text[el.dataset.text];
    if (v) { if (el.textContent !== v) el.textContent = v; if (!el.closest('[data-link]')) el.closest('[data-optional]')?.removeAttribute('hidden'); }
  });
  document.querySelectorAll('[data-methods]').forEach((ul) => { ul.innerHTML = delivery.methods.filter((m) => !m.hidden).map((m) => `<li>${esc(m.name)}</li>`).join('') + (ul.dataset.methods || ''); });
  const faq = document.querySelector('[data-faq]');
  if (faq) faq.innerHTML = content.faq.filter((f) => f.q && f.a).map((f, i) => `<details${i ? '' : ' open'}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
}

/* An open page catches up when the owner has changed something meanwhile. */
function stayCurrent() {
  let stale = false;
  const mark = () => { stale = true; };
  onChange('catalog', mark); onChange('settings', mark);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stale && !['checkout', 'custom', 'schools'].includes(document.body.dataset.page) && !document.querySelector('dialog[open]')) location.reload(); });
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
