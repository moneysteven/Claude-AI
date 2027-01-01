import { inStock, pic, placeOf, priceOf } from '../../../assets/js/core/catalog.js';
import { money } from '../../../assets/js/core/format.js';
import { busy, check, clearAsYouType, field, values } from '../../../assets/js/ui/form.js';
import { commit, list } from '../data.js';
import { ask, attempt, empty, esc, go, grip, head, icon, reorder, slug, sortable, tag, to, toast, toggle, uid } from '../ui.js';

const find = (id) => list('products').find((p) => p.id === id);
const sum = (ids) => ids.reduce((n, id) => n + (find(id) ? priceOf(find(id)) : 0), 0);
const held = (b) => b.published && !b.products.every((id) => inStock(find(id)));

export default function bundles() {
  const all = list('bundles');
  return {
    html: `${head('Bundles', { sub: all.length ? 'Sets of charts sold together.' : '', action: `<a class="btn" href="${to('bundles/new')}">${icon('plus')}New bundle</a>` })}${all.length ? `<ul class="rows sort card-glass" data-list>${all.map((b) => `<li data-id="${b.id}">${grip(b.name)}<a class="who" href="${to(`bundles/${b.id}`)}"><span class="pile">${b.products.slice(0, 3).map(find).filter(Boolean).map((p) => `<img src="${esc(pic(p.previews.small))}" alt="">`).join('')}</span><span><strong>${esc(b.name)}</strong><small>${b.sample ? 'Sample. ' : ''}${b.products.length} charts${held(b) ? '. Off the website while a chart in it is sold out or hidden' : ''}</small></span></a><span class="cost">${money(b.price ?? sum(b.products))}</span>${tag(b.published ? 'published' : 'hidden', b.published ? 'Published' : 'Draft')}</li>`).join('')}</ul>` : empty('No bundles yet', 'Group charts for one classroom wall and sell them together.', `<a class="btn" href="${to('bundles/new')}">Make a bundle</a>`)}`,
    mount(root) { const box = root.querySelector('[data-list]'); if (box) sortable(box, (ids) => attempt(async () => { await commit('bundles', reorder(list('bundles'), ids)); toast('New order saved'); })); },
  };
}

export function bundle(id) {
  const old = list('bundles').find((b) => b.id === id), b = old || { id: '', name: '', products: [], price: null, published: false, sample: false };
  if (!old && id !== 'new') return { html: head('Bundle not found', { back: ['bundles', 'Bundles'] }) };
  let picked = b.products.filter(find), changed = false;
  return {
    html: `${head(old ? 'Edit bundle' : 'New bundle', { back: ['bundles', 'Bundles'] })}<form class="editor one" novalidate><div class="stack">
      <section class="card-glass stack">${field('name', 'Bundle name', { value: b.name, attrs: 'maxlength="140" autocomplete="off"' })}<h2>Charts <span class="soft" data-count></span></h2><label class="find">${icon('search')}<input type="search" placeholder="Search charts to add" aria-label="Search charts to add"></label><ul class="picker"></ul></section>
      <section class="card-glass stack">${field('price', 'Bundle price (JMD)', { type: 'number', value: b.price ?? '', required: false, hint: 'x', attrs: 'min="0" max="10000000" inputmode="numeric"' })}${toggle('published', 'Publish on the website', old ? b.published : true)}</section>
      ${old ? `<p class="foot-act"><button class="btn clear" type="button" data-remove>${icon('trash')}Delete bundle</button></p>` : ''}</div>
      <div class="savebar"><p class="error" data-problem role="alert"></p><button class="btn" type="submit">Save bundle</button></div></form>`,
    dirty: () => changed,
    mount(root) {
      const form = root.querySelector('form'), box = root.querySelector('.picker'), find_ = root.querySelector('.find input');
      clearAsYouType(form);
      const paint = () => {
        const q = find_.value.toLowerCase(), all = list('products').filter((p) => `${p.title} ${placeOf(p)}`.toLowerCase().includes(q)).sort((x, y) => picked.includes(y.id) - picked.includes(x.id));
        box.innerHTML = all.map((p) => `<li><label><input type="checkbox" value="${esc(p.id)}"${picked.includes(p.id) ? ' checked' : ''}><img src="${esc(pic(p.previews.small))}" alt="" loading="lazy"><span><strong>${esc(p.title)}</strong><small>${esc(placeOf(p))}${inStock(p) ? '' : `. ${p.status === 'hidden' ? 'Hidden' : 'Out of stock'}`}</small></span><i class="tick">${icon('check')}</i></label></li>`).join('');
      };
      const note = () => { root.querySelector('[data-count]').textContent = `${picked.length} chosen`; root.querySelector('#h-price').textContent = `Bought one by one, these cost ${money(sum(picked))}. Leave empty to charge that.`; };
      paint(); note();
      find_.addEventListener('input', paint);
      form.addEventListener('input', (e) => { if (e.target !== find_) changed = true; });
      box.addEventListener('change', (e) => { picked = e.target.checked ? [...picked, e.target.value] : picked.filter((x) => x !== e.target.value); note(); });
      root.querySelector('[data-remove]')?.addEventListener('click', async () => { if (!await ask(`Delete ${b.name}?`, 'The charts inside it stay in your shop.')) return; await attempt(async () => { const was = await commit('bundles', list('bundles').filter((x) => x.id !== b.id)); changed = false; go('bundles'); toast(`${b.name} deleted`, { undo: async () => { await commit('bundles', was); dispatchEvent(new Event('hashchange')); } }); }); });
      form.addEventListener('submit', (e) => {
        e.preventDefault(); if (!check(form)) return;
        busy(form.querySelector('[type=submit]'), form.querySelector('[data-problem]'), async () => {
          if (picked.length < 2) throw new Error('Choose at least two charts.');
          const v = values(form), n = { ...b, id: b.id || `${slug(v.name)}-${uid()}`, name: v.name, products: picked, price: v.price === '' ? null : Number(v.price), published: form.elements.published.checked, sample: b.sample && picked.some((x) => find(x).sample) };
          await commit('bundles', old ? list('bundles').map((x) => (x.id === n.id ? n : x)) : [...list('bundles'), n]);
          changed = false; go('bundles'); toast(n.published ? `${n.name} is on the website` : 'Saved as a draft');
        }).catch(() => {});
      });
    },
  };
}
