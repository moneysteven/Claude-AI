/* Product page. The picture is already in the HTML (see tools/pages/product.html)
   so that a tapped chart can grow straight into it. */
import { arrive } from '../ui/arrive.js';
import { canOrder, finishOf, getProduct, getProducts, inStock, pic, placeOf, priceOf, sizeOf, typeName } from '../core/catalog.js';
import { esc, money } from '../core/format.js';
import { amount, getSettings, timing } from '../core/settings.js';
import { addButton, card, sampleTag, statusTag, stepper } from '../ui/card.js';
import { icon } from '../ui/icon.js';
import { setupSheet } from '../ui/sheet.js';

/* For search engines: the real chart, its price and its own address. Samples and
   charts that are not in the shop ask to be left out. */
const AVAILABLE = { available: 'InStock', made: 'MadeToOrder', soldout: 'SoldOut' };
function describe(p) {
  const add = (tag, props) => document.head.append(Object.assign(document.createElement(tag), props));
  if (!p || p.sample) { add('meta', { name: 'robots', content: 'noindex' }); return; }
  const url = `${location.origin}${location.pathname}?id=${encodeURIComponent(p.id)}`, image = new URL(pic(p.previews.front), document.baseURI).href;
  add('link', { rel: 'canonical', href: url });
  if (p.description) document.querySelector('meta[name="description"]').content = p.description;
  add('script', { type: 'application/ld+json', textContent: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.description || undefined, sku: p.id,
    image: /^https?:/.test(image) ? image : undefined, brand: { '@type': 'Brand', name: 'PRSamuels Designz' },
    offers: { '@type': 'Offer', url, price: priceOf(p), priceCurrency: 'JMD', availability: `https://schema.org/${AVAILABLE[p.status] || 'InStock'}` },
  }) });
}

export default function product() {
  const root = document.querySelector('[data-product]'), p = getProduct(new URLSearchParams(location.search).get('id'));
  const title = root.querySelector('h1');
  root.querySelector('.sk').remove();
  describe(p);
  if (!p) {
    title.textContent = 'Chart not found';
    root.classList.add('missing');
    root.querySelector('.product-info').insertAdjacentHTML('beforeend', '<p>This chart is not in the shop.</p><div class="btn-row"><a class="btn" href="shop.html">Shop charts</a><a class="btn clear" href="custom.html">Request a custom chart</a></div>');
    return;
  }
  document.title = `${p.title} | PRSamuels Designz`;
  title.textContent = p.title;
  const img = root.querySelector('img');
  const face = pic(p.previews.front);
  if (!img.src.endsWith(face)) img.src = face;
  img.alt = `Preview of ${p.title}`;
  const extra = amount(getSettings().pricing.personalization);
  root.querySelector('.product-info').insertAdjacentHTML('beforeend', `
    <p>${sampleTag(p)}${statusTag(p)} ${esc(placeOf(p))}</p>
    <p class="price"><data value="${priceOf(p)}">${money(priceOf(p))}</data></p>
    <p>${esc(p.description)}</p>
    <ul class="facts">
      <li>${icon('check')}${esc(sizeOf(p))}, ${esc(finishOf(p).toLowerCase())}</li>
      ${timing().map((t) => `<li>${icon('check')}${esc(t)}</li>`).join('')}
      <li>${icon('check')}Delivered via ${esc(new Intl.ListFormat('en').format(getSettings().delivery.methods.filter((m) => !m.hidden).map((m) => m.name)))}</li>
    </ul>
    ${p.personalizable && canOrder(p) ? `<div class="field float"><label for="note">Personalization request <small>(optional)</small></label><input id="note" name="personalization" placeholder=" " maxlength="200" autocomplete="off" aria-describedby="note-price"><small id="note-price">${extra !== null ? (extra ? `${money(extra)} extra for each chart` : 'No extra charge') : 'Price confirmed by PRSamuels Designz'}</small></div>` : ''}
    <div class="quick-buy buy-bar"><data class="buy-price" value="${priceOf(p)}">${money(priceOf(p))}</data>${canOrder(p) ? stepper() : ''}${addButton(p)}</div>
    ${inStock(p) ? `<a class="btn clear" href="wall.html?add=${encodeURIComponent(p.id)}">See on my wall</a>` : ''}`);
  arrive([...root.querySelector('.product-info').children].slice(1));
  // The larger front preview, on request.
  let front = p.previews.front;
  const closer = root.querySelector('[data-closer]');
  closer.hidden = !front; closer.classList.remove('hold');
  closer.addEventListener('click', () => {
    let d = document.querySelector('#closer');
    if (!d) {
      document.body.insertAdjacentHTML('beforeend', `<dialog class="panel sheet modal" id="closer" aria-labelledby="closer-t"><div class="panel-head"><h2 id="closer-t">${esc(p.title)}</h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div><div class="closer-body"><span class="preview front${p.wide ? ' wide' : ''}"><img alt="Front of ${esc(p.title)}" draggable="false"></span></div></dialog>`);
      d = setupSheet(document.querySelector('#closer'));
    }
    d.querySelector('.closer-body img').src = pic(front); d.showModal();
  });
  // More photos of the same chart, when the shop has added them.
  if (p.photos?.length > 1) {
    root.querySelector('.gallery-stage').insertAdjacentHTML('beforeend', `<div class="thumbs">${p.photos.map((f, i) => `<button type="button" data-photo="${i}" aria-label="Photo ${i + 1} of ${p.photos.length}"${i ? '' : ' aria-current="true"'}><img src="${esc(pic(f.small))}" alt="" draggable="false"></button>`).join('')}</div>`);
    root.querySelector('.thumbs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-photo]');
      if (!b) return;
      front = p.photos[b.dataset.photo].front; img.src = pic(front);
      root.querySelectorAll('.thumbs button').forEach((x) => (x === b ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current')));
    });
  }
  const near = getProducts().filter((x) => x.id !== p.id && (p.grades.length ? x.grades.some((g) => p.grades.includes(g)) : x.type === p.type)).sort((a, b) => (b.subject === p.subject) - (a.subject === p.subject)).slice(0, 4);
  if (near.length) root.insertAdjacentHTML('afterend', `<section class="section wrap"><h2>${p.grades.length ? 'Charts that go well together' : `More ${esc(typeName(p).toLowerCase())}s`}</h2><ul class="near">${near.map((x) => `<li data-reveal>${card(x)}</li>`).join('')}</ul></section>`);
}
