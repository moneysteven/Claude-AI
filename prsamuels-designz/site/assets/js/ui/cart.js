/* The cart list, shared by the slide-in panel and cart.html. */
import { finishOf, placeOf, sizeOf } from '../core/catalog.js';
import { getCart, onCart, removeLine, setQty } from '../core/cart.js';
import { esc, money } from '../core/format.js';
import { getSettings } from '../core/settings.js';
import { preview, productUrl, sampleTag, stepper } from './card.js';
import { flip } from './flip.js';
import { icon } from './icon.js';
import { setupSheet } from './sheet.js';

const row = (l) => `
  ${preview(l.product, 'small')}
  <div class="line-info">
    <a href="${productUrl(l.product)}">${esc(l.product.title)}</a>
    <p>${sampleTag(l.product)} ${esc(placeOf(l.product))}</p>
    <p>${esc(sizeOf(l.product))}, ${esc(finishOf(l.product).toLowerCase())}</p>
    ${l.personalization ? `<p>Personalization: ${esc(l.personalization)}</p>` : ''}
    <div class="line-buy">${stepper(l.qty)}<data value="${l.total}">${money(l.total)}</data></div>
  </div>
  <button class="icon-btn" type="button" data-remove aria-label="Remove ${esc(l.product.title)}">${icon('close')}</button>`;

/* Phones open a text message; computers, which rarely can, open an email. */
const texting = matchMedia('(pointer: coarse)').matches;
function orderLink(cart) {
  const digits = getSettings().contact.phone.replace(/\D/g, '');
  const text = ['Hello PRSamuels Designz, I would like to order:', ...cart.lines.map((l) => `${l.qty} x ${l.product.title}${l.personalization ? ` (${l.personalization})` : ''}`), `Subtotal: ${money(cart.subtotal)}`].join('\n');
  if (!texting) return `mailto:${getSettings().contact.email}?subject=${encodeURIComponent('Chart order')}&body=${encodeURIComponent(text)}`;
  return `sms:${digits.length === 10 ? `+1${digits}` : `+${digits}`}?&body=${encodeURIComponent(text)}`;
}

/* Keeps `root` in step with the cart. Lines glide when one is removed. */
export function cartList(root, { page = false } = {}) {
  root.innerHTML = `<ul class="lines"></ul><div class="cart-empty"><p>Your cart is empty.</p><a class="btn" href="shop.html">Shop charts</a></div>
    <div class="cart-foot"><p class="sum"><span>Subtotal</span><strong></strong></p>
      <p class="fee">The delivery fee varies depending on the chosen delivery method.</p>
      <div class="btn-row"><a class="btn" data-sms>${texting ? 'Order by text message' : 'Order by email'}</a>${page ? '<a class="btn outline" href="shop.html">Keep shopping</a>' : '<a class="btn outline" href="cart.html">View cart</a>'}</div></div>`;
  const list = root.querySelector('.lines'), items = new Map();
  const paint = () => {
    const cart = getCart();
    const nodes = cart.lines.map((l) => {
      let li = items.get(l.key);
      if (!li) { li = document.createElement('li'); li.dataset.key = l.key; li.innerHTML = row(l); items.set(l.key, li); }
      li.querySelector('.stepper input').value = l.qty;
      li.querySelector('data').textContent = money(l.total);
      return li;
    });
    for (const key of items.keys()) if (!cart.lines.some((l) => l.key === key)) items.delete(key);
    if (nodes.length !== list.children.length || nodes.some((n, i) => n !== list.children[i])) flip(list, nodes);
    root.classList.toggle('is-empty', !nodes.length);
    root.querySelector('.sum strong').textContent = money(cart.subtotal);
    root.querySelector('[data-sms]').href = orderLink(cart);
  };
  root.addEventListener('change', (e) => { const li = e.target.closest('[data-key]'); if (li) setQty(li.dataset.key, e.target.value); });
  root.addEventListener('click', (e) => {
    if (!e.target.closest('[data-remove]')) return;
    const li = e.target.closest('[data-key]'), next = li.nextElementSibling || li.previousElementSibling;
    removeLine(li.dataset.key);
    (next?.querySelector('[data-remove]') || root.querySelector('.cart-empty .btn')).focus();
  });
  paint();
  onCart(paint);
}

export function initCartPanel() {
  if (document.body.dataset.page === 'cart') return;
  let dialog;
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-cart-link]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!dialog) {
      document.body.insertAdjacentHTML('beforeend', `<dialog class="panel sheet cart-panel" id="cart-panel" data-side="right" aria-labelledby="cart-title">
        <div class="panel-head"><h2 id="cart-title">Your cart</h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div><div class="cart-body"></div></dialog>`);
      dialog = setupSheet(document.querySelector('#cart-panel'));
      cartList(dialog.querySelector('.cart-body'));
      dialog.getBoundingClientRect();
    }
    dialog.showModal();
  });
}
