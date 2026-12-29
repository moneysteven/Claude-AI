/* Runs on every shop page, then loads the module named in <body data-page>. */
import { loadCatalog } from './core/catalog.js';
import { getSettings, known } from './core/settings.js';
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
};

/* Contact details in the HTML follow site.config.js when it changes. */
function fillContact() {
  const { contact, brand } = getSettings();
  const digits = contact.phone.replace(/\D/g, '');
  const tel = digits.length === 10 ? `+1${digits}` : `+${digits}`;
  const links = { tel: `tel:${tel}`, sms: `sms:${tel}`, mail: `mailto:${contact.email}`, tiktok: `https://www.tiktok.com/@${contact.tiktok}` };
  document.querySelectorAll('[data-link]').forEach((a) => { a.href = links[a.dataset.link]; });
  const text = { phone: contact.phone, email: contact.email, tiktok: contact.tiktok, story: known(brand.story), hours: known(contact.hours) };
  document.querySelectorAll('[data-text]').forEach((el) => {
    const v = text[el.dataset.text];
    if (v) { el.textContent = v; el.closest('[data-optional]')?.removeAttribute('hidden'); }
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
fillContact();
await loadCatalog();
initHeader();
initSearch();
initCards();
await PAGES[document.body.dataset.page]?.().then((m) => m.default());
reveal();
