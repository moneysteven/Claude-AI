/* Product page. The picture is already in the HTML (see tools/pages/product.html)
   so that a tapped chart can grow straight into it. */
import { canOrder, finishOf, getProduct, getProducts, pic, placeOf, priceOf, sizeOf, typeName } from '../core/catalog.js';
import { esc, money } from '../core/format.js';
import { amount, getSettings } from '../core/settings.js';
import { addButton, card, sampleTag, statusTag, stepper } from '../ui/card.js';
import { icon } from '../ui/icon.js';

export default function product() {
  const root = document.querySelector('[data-product]'), p = getProduct(new URLSearchParams(location.search).get('id'));
  const title = root.querySelector('h1');
  if (!p) {
    title.textContent = 'Chart not found';
    root.classList.add('missing');
    root.querySelector('.product-info').insertAdjacentHTML('beforeend', '<p>This chart is not in the shop.</p><div class="btn-row"><a class="btn" href="shop.html">Shop charts</a><a class="btn clear" href="custom.html">Request a custom chart</a></div>');
    return;
  }
  document.title = `${p.title} | PRSamuels Designz`;
  title.textContent = p.title;
  const img = root.querySelector('img');
  const wall = pic(p.previews.wall);
  if (!img.src.endsWith(wall)) img.src = wall;
  img.alt = `Preview of ${p.title}, hung on a classroom wall`;
  const extra = amount(getSettings().pricing.personalization);
  root.querySelector('.product-info').insertAdjacentHTML('beforeend', `
    <p>${sampleTag(p)}${statusTag(p)} ${esc(placeOf(p))}</p>
    <p class="price"><data value="${priceOf(p)}">${money(priceOf(p))}</data></p>
    <p>${esc(p.description)}</p>
    <ul class="facts">
      <li>${icon('check')}${esc(sizeOf(p))}, ${esc(finishOf(p).toLowerCase())}</li>
      <li>${icon('check')}Delivery within ${esc(getSettings().delivery.window)}</li>
      <li>${icon('check')}Delivered via ${esc(new Intl.ListFormat('en').format(getSettings().delivery.methods.filter((m) => !m.hidden).map((m) => m.name)))}</li>
    </ul>
    ${p.personalizable ? `<div class="field"><label for="note">Personalization request (optional)</label><input id="note" name="personalization" maxlength="200" autocomplete="off" aria-describedby="note-price"><small id="note-price">${extra !== null ? (extra ? `${money(extra)} extra for each chart` : 'No extra charge') : 'Price confirmed by PRSamuels Designz'}</small></div>` : ''}
    <div class="quick-buy">${stepper()}${addButton(p)}</div>
    ${canOrder(p) ? `<a class="btn clear" href="wall.html?add=${encodeURIComponent(p.id)}">See on my wall</a>` : ''}`);
  // More photos of the same chart, when the owner has added them.
  if (p.photos?.length > 1) {
    root.querySelector('.product-media').insertAdjacentHTML('beforeend', `<div class="thumbs">${p.photos.map((f, i) => `<button type="button" data-photo="${i}" aria-label="Photo ${i + 1} of ${p.photos.length}"${i ? '' : ' aria-current="true"'}><img src="${esc(pic(f.small))}" alt="" draggable="false"></button>`).join('')}</div>`);
    root.querySelector('.thumbs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-photo]');
      if (!b) return;
      img.src = pic(p.photos[b.dataset.photo].wall);
      root.querySelectorAll('.thumbs button').forEach((x) => (x === b ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')));
    });
  }
  const near = getProducts().filter((x) => x.id !== p.id && (p.grades.length ? x.grades.some((g) => p.grades.includes(g)) : x.type === p.type)).sort((a, b) => (b.subject === p.subject) - (a.subject === p.subject)).slice(0, 4);
  if (near.length) root.insertAdjacentHTML('afterend', `<section class="section wrap"><h2>${p.grades.length ? 'Charts that go well together' : `More ${esc(typeName(p).toLowerCase())}s`}</h2><ul class="near">${near.map((x) => `<li data-reveal>${card(x)}</li>`).join('')}</ul></section>`);
}
