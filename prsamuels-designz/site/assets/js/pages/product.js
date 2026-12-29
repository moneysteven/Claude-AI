/* Product page. The picture is already in the HTML (see tools/pages/product.html)
   so that a tapped chart can grow straight into it. */
import { finishOf, getProduct, getProducts, placeOf, priceOf, sizeOf, typeName } from '../core/catalog.js';
import { esc, money } from '../core/format.js';
import { getSettings, known } from '../core/settings.js';
import { addButton, card, sampleTag, stepper } from '../ui/card.js';
import { icon } from '../ui/icon.js';

export default function product() {
  const root = document.querySelector('[data-product]'), p = getProduct(new URLSearchParams(location.search).get('id'));
  const title = root.querySelector('h1');
  if (!p) {
    title.textContent = 'Chart not found';
    root.classList.add('missing');
    root.querySelector('.product-info').insertAdjacentHTML('beforeend', '<p>This chart is not in the shop.</p><div class="btn-row"><a class="btn" href="shop.html">Shop charts</a><a class="btn outline" href="custom.html">Request a custom chart</a></div>');
    return;
  }
  document.title = `${p.title} | PRSamuels Designz`;
  title.textContent = p.title;
  const img = root.querySelector('img');
  if (!img.src.endsWith(p.previews.wall)) img.src = p.previews.wall;
  img.alt = `Preview of ${p.title}, hung on a classroom wall`;
  const extra = known(getSettings().pricing.personalization);
  root.querySelector('.product-info').insertAdjacentHTML('beforeend', `
    <p>${sampleTag(p)} ${esc(placeOf(p))}</p>
    <p class="price"><data value="${priceOf(p)}">${money(priceOf(p))}</data></p>
    <p>${esc(p.description)}</p>
    <ul class="facts">
      <li>${icon('check')}${esc(sizeOf(p))}, ${esc(finishOf(p).toLowerCase())}</li>
      <li>${icon('check')}Delivery within 2-5 business days after payment is received</li>
      <li>${icon('check')}Delivered via Knutsford, Zip Mail and In-Person pick up</li>
    </ul>
    ${p.personalizable ? `<div class="field"><label for="note">Personalization request (optional)</label><input id="note" name="personalization" maxlength="200" autocomplete="off" aria-describedby="note-price"><small id="note-price">${extra ? `${money(extra)} extra` : 'Price confirmed by PRSamuels Designz'}</small></div>` : ''}
    <div class="quick-buy">${stepper()}${addButton(p)}</div>`);
  const near = getProducts().filter((x) => x.id !== p.id && (p.grade ? x.grade === p.grade : x.type === p.type)).sort((a, b) => (b.subject === p.subject) - (a.subject === p.subject)).slice(0, 4);
  if (near.length) root.insertAdjacentHTML('afterend', `<section class="section wrap"><h2>${p.grade ? 'Charts that go well together' : `More ${esc(typeName(p).toLowerCase())}s`}</h2><ul class="near">${near.map((x) => `<li data-reveal>${card(x)}</li>`).join('')}</ul></section>`);
}
