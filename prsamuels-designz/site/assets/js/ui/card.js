/* Product card, preview image, quick view and the add-to-cart button.
   One click listener on the page handles every card. */
import { canOrder, finishOf, getItem, getProduct, pic, placeOf, priceOf, sizeOf, STATUS } from '../core/catalog.js';
import { addToCart, MAX_QTY } from '../core/cart.js';
import { timing } from '../core/settings.js';
import { esc, money, plural } from '../core/format.js';
import { flyToCart } from './fly.js';
import { icon } from './icon.js';
import { setupSheet } from './sheet.js';

const DIM = { front: [518, 800], small: [259, 400] };
export const productUrl = (p) => `product.html?id=${encodeURIComponent(p.id)}`;
export const sampleTag = (p) => (p.sample ? '<span class="sample">Sample</span>' : '');

/* 'wall' is the chart lying on its linen mat; the mat is drawn by the page, so
   it follows the theme. The clear layer above the image takes long-presses and drags. */
export function preview(p, kind = 'wall', { eager = false } = {}) {
  const file = kind === 'wall' ? 'front' : kind;
  let [w, h] = DIM[file];
  if (p.wide) [w, h] = [h, w];
  return `<span class="preview ${kind}${p.wide ? ' wide' : ''}"><img src="${esc(pic(p.previews[file]))}" alt="Preview of ${esc(p.title)}" width="${w}" height="${h}" draggable="false" decoding="async"${eager ? '' : ' loading="lazy"'}></span>`;
}

export const statusTag = (p) => (p.status === 'soldout' || p.status === 'made' ? `<span class="sample ${p.status}">${icon(p.status === 'soldout' ? 'ban' : 'clock')}${STATUS[p.status]}</span>` : '');

/* Why something can't be ordered, in words. */
export const whyNot = (p) => (p.status === 'soldout' ? 'Sold out' : p.sample ? 'Sample, not for sale' : 'Not available');
export const addButton = (p, label = 'Add to cart') => (!canOrder(p) ? `<button class="btn add${p.sample ? ' not-sale' : ''}" type="button" disabled>${whyNot(p)}</button>` :
  `<button class="btn add" type="button" data-add="${esc(p.id)}"><span>${icon('plus')}${label}<span class="sr-only">: ${esc(p.title)}</span></span><span class="done" aria-hidden="true">${icon('check')}Added</span></button>`);

export const card = (p, opts) => `
  <article class="card" data-id="${esc(p.id)}">
    <div class="card-media">${preview(p, 'wall', opts)}
      <button class="quick" type="button" data-quick="${esc(p.id)}">${icon('eye')}<span>Quick view<span class="sr-only">: ${esc(p.title)}</span></span></button>
    </div>
    <h3><a href="${productUrl(p)}">${esc(p.title)}</a></h3>
    <p class="card-place">${sampleTag(p)}${statusTag(p)} ${esc(placeOf(p))}</p>
    <div class="card-buy"><data value="${priceOf(p)}">${money(priceOf(p))}</data>${addButton(p)}</div>
  </article>`;

const say = (text) => {
  let live = document.querySelector('#announce');
  if (!live) {
    live = Object.assign(document.createElement('p'), { id: 'announce', className: 'sr-only' });
    live.setAttribute('role', 'status');
  }
  (document.querySelector('dialog[open]:modal') || document.body).append(live);
  live.textContent = '';
  setTimeout(() => { live.textContent = text; }, 60);
};

/* Shows "Added" with a ticking check mark for a moment. */
export function confirmAdded(button, text) {
  button.classList.add('added');
  clearTimeout(button.timer);
  button.timer = setTimeout(() => button.classList.remove('added'), 1600);
  say(text);
}

export const stepper = (qty = 1) => `
  <div class="stepper" role="group" aria-label="Quantity">
    <button type="button" data-step="-1" aria-label="One fewer">${icon('minus')}</button>
    <input type="number" inputmode="numeric" min="1" max="${MAX_QTY}" value="${qty}" aria-label="Quantity">
    <button type="button" data-step="1" aria-label="One more">${icon('plus')}</button>
  </div>`;

function quickView(p) {
  let dialog = document.querySelector('#quick');
  if (!dialog) {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="panel sheet modal" id="quick" aria-labelledby="quick-title">
      <div class="panel-head"><h2 id="quick-title"></h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div><div class="quick-body"></div></dialog>`);
    dialog = setupSheet(document.querySelector('#quick'));
  }
  dialog.querySelector('h2').textContent = p.title;
  dialog.querySelector('.quick-body').innerHTML = `
    <div class="quick-media">${preview(p, 'front', { eager: true })}</div>
    <div class="quick-info">
      <p>${sampleTag(p)}${statusTag(p)} ${esc(placeOf(p))}</p>
      <p class="price"><data value="${priceOf(p)}">${money(priceOf(p))}</data></p>
      <p>${esc(p.description)}</p>
      <ul class="facts">
        <li>${icon('check')}${esc(sizeOf(p))}, ${esc(finishOf(p).toLowerCase())}</li>
        ${p.personalizable ? `<li>${icon('check')}Personalization available</li>` : ''}
        ${timing().map((t) => `<li>${icon('check')}${esc(t)}</li>`).join('')}
      </ul>
      <div class="quick-buy">${canOrder(p) ? stepper() : ''}${addButton(p)}</div>
      <a class="more" href="${productUrl(p)}">See full details</a>
    </div>`;
  dialog.showModal();
  dialog.scrollTop = 0;
}

/* A tapped chart grows into its product page: name the picture for the page
   transition and leave the next page enough to paint it at once. */
function growInto() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('.card a[href^="product.html"]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const el = link.closest('.card'), img = el.querySelector('.preview img');
    try { sessionStorage.setItem('prs:open', JSON.stringify({ id: el.dataset.id, src: img.getAttribute('src'), title: link.textContent })); } catch { /* the page still loads normally */ }
    document.querySelectorAll('.growing').forEach((x) => x.classList.remove('growing'));
    el.querySelector('.preview').classList.add('growing');
  });
  addEventListener('pageshow', (e) => { if (e.persisted) setTimeout(() => document.querySelectorAll('.growing').forEach((x) => x.classList.remove('growing')), 900); });
}

export function initCards() {
  growInto();
  document.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    const quick = e.target.closest('[data-quick]');
    const step = e.target.closest('[data-step]');
    if (add) {
      const p = getItem(add.dataset.add);
      if (!canOrder(p)) return;
      const scope = add.closest('.card, .quick-body, .bundle, [data-product]');
      const field = scope?.querySelector('.stepper input');
      const qty = field ? Number(field.value) || 1 : 1;
      flyToCart(scope?.querySelector('.preview img'));
      addToCart(p.id, qty, scope?.querySelector('[name="personalization"]')?.value || '');
      confirmAdded(add, `${plural(qty, 'copy', 'copies')} of ${p.title} added to your cart.`);
    } else if (quick) {
      const p = getProduct(quick.dataset.quick);
      if (p) quickView(p);
    } else if (step) {
      const input = step.parentElement.querySelector('input');
      input.value = Math.min(MAX_QTY, Math.max(1, (Number(input.value) || 1) + Number(step.dataset.step)));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  document.addEventListener('dragstart', (e) => { if (e.target.closest?.('.preview')) e.preventDefault(); });
}
