/* The home page below the hero: grades, featured charts, bundles. A section with
   nothing to show stays hidden. */
import { bundlePrice, getBundles, getFeatured, getGrades, getItem, getProduct, getProducts, getTypes, pic } from '../core/catalog.js';
import { esc, money } from '../core/format.js';
import { arrive } from '../ui/arrive.js';
import { addButton, card, sampleTag } from '../ui/card.js';
import { calm } from '../ui/motion.js';

const $ = (s) => document.querySelector(s);

export function sections() { grades(); featured(); bundles(); }

function grades() {
  const all = getProducts(), cover = (test) => all.find((p) => test(p) && !p.wide) || all.find(test);
  const tiles = [
    ...getGrades().map((g) => ({ name: g.name, big: /\d+/.exec(g.name)?.[0] || g.name[0], href: `shop.html?grade=${g.id}`, p: cover((p) => p.grades.includes(g.id)) })),
    ...getTypes().filter((t) => t.id !== 'chart' && all.some((p) => p.type === t.id)).map((t) => ({ name: t.name, big: t.name[0], href: `shop.html?type=${t.id}`, p: cover((p) => p.type === t.id) })),
  ];
  const row = $('.grade-row'), mid = (tiles.length - 1) / 2;
  row.innerHTML = tiles.map((t, i) => { const o = (i - mid) / (mid || 1); return `<li data-o="${o.toFixed(3)}" data-reveal><a class="glass" href="${esc(t.href)}"><b aria-hidden="true">${esc(t.big)}</b><span>${esc(t.name)}</span>${t.p ? `<img class="${t.p.wide ? 'wide' : ''}" src="${esc(pic(t.p.previews.small))}" alt="" loading="lazy" draggable="false" width="259" height="400">` : ''}</a></li>`; }).join('');
  row.querySelectorAll('[data-o]').forEach((li) => { const o = Number(li.dataset.o); li.style.setProperty('--o', o); li.style.setProperty('--q', (o * o).toFixed(3)); });
  rise(row.children, 'a');
}

/* A real scroller, so it works with a finger, a wheel or the keyboard. The tilt
   follows each card's distance from the middle. */
function featured() {
  const list = getFeatured(), box = $('.featured');
  box.hidden = !list.length;
  if (!list.length) return;
  const rail = box.querySelector('.rail');
  rail.innerHTML = list.map((p) => `<li><div>${card(p)}</div></li>`).join('');
  const items = [...rail.children];
  rise(items, '.card');
  const go = (way) => rail.scrollBy({ left: way * items[0].offsetWidth, behavior: calm() ? 'auto' : 'smooth' });
  box.querySelector('[data-prev]').addEventListener('click', () => go(-1));
  box.querySelector('[data-next]').addEventListener('click', () => go(1));
  let due = 0;
  const tilt = () => {
    due = 0;
    const mid = rail.scrollLeft + rail.clientWidth / 2, w = items[0].offsetWidth;
    for (const li of items) {
      const d = Math.max(-2.4, Math.min(2.4, (li.offsetLeft + w / 2 - mid) / w)), a = Math.abs(d);
      li.firstElementChild.style.transform = calm() ? '' : `translate3d(${(-d * a * 5).toFixed(2)}%, 0, ${(-a * 90).toFixed(1)}px) rotateY(${(-d * 17).toFixed(2)}deg)`;
      li.style.zIndex = String(10 - Math.round(a * 3));
    }
    box.querySelector('[data-prev]').disabled = rail.scrollLeft < 4;
    box.querySelector('[data-next]').disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 4;
  };
  const ask = () => { due ||= requestAnimationFrame(tilt); };
  rail.addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  rail.scrollLeft = items[Math.floor((items.length - 1) / 2)].offsetLeft - (rail.clientWidth - items[0].offsetWidth) / 2;
  tilt();
}

function bundles() {
  const list = getBundles(), box = $('.bundles');
  box.hidden = !list.length;
  if (!list.length) return;
  box.querySelector('ul').innerHTML = list.map((b) => {
    const inside = b.products.map(getProduct), show = inside.slice(0, 5), m = (show.length - 1) / 2;
    return `<li class="bundle glass" data-reveal><div class="fan" aria-hidden="true">${show.map((p, i) => `<span class="preview small" data-f="${i - m}"><img src="${esc(pic(p.previews.small))}" alt="" loading="lazy" draggable="false" width="259" height="400"></span>`).join('')}</div>
      <h3>${esc(b.name)}</h3><p class="card-place">${sampleTag(b)} ${esc(inside.map((p) => p.title).join(', '))}</p>
      <div class="card-buy"><data value="${bundlePrice(b)}">${money(bundlePrice(b))}</data>${addButton(getItem(`bundle:${b.id}`))}</div></li>`;
  }).join('');
  box.querySelectorAll('[data-f]').forEach((el) => el.style.setProperty('--f', el.dataset.f));
  rise(box.querySelectorAll('.bundle'), '.fan');
}

/* Already on screen when the charts come in: they take their placeholders' place.
   Anything lower down keeps its entrance on scroll. */
function rise(list, inner) {
  const now = [...list].filter((li) => li.getBoundingClientRect().top < innerHeight);
  now.forEach((li) => li.removeAttribute('data-reveal'));
  arrive(now.map((li) => li.querySelector(inner)));
}
