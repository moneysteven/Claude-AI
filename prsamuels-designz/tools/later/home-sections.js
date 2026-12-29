import { bundlePrice, getBundles, getGrades, getProduct, getProducts, getSubjects, getTypes, placeOf, priceOf } from '../core/catalog.js';
import { addToCart } from '../core/cart.js';
import { esc, money, plural } from '../core/format.js';
import { confirmAdded, preview, productUrl, sampleTag } from '../ui/card.js';
import { flyToCart } from '../ui/fly.js';
import { icon } from '../ui/icon.js';
import { calm, reveal } from '../ui/motion.js';

const $ = (s) => document.querySelector(s);
const spread = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i + .5) * list.length / n)]));

/* Hero: up to four subjects, four charts each, under header strips. */
function heroWall(products) {
  const bySubject = new Map();
  for (const s of getSubjects()) {
    const charts = products.filter((p) => p.subject === s.id);
    if (charts.length) bySubject.set(s.name, [...(bySubject.get(s.name) || []), ...charts]);
  }
  const groups = [...bySubject].filter(([, c]) => c.length >= 4).sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  const wall = $('.hero-wall');
  if (!groups.length) { wall.hidden = true; return; }
  let n = 0;
  wall.querySelector('.hero-groups').innerHTML = groups.map(([name, charts], g) => `
    <div class="hero-group" style="--g:${g}"><p class="header-strip c${g}">${esc(name)}</p>
      <div class="hero-charts">${spread(charts, 4).map((p) => `<a href="${productUrl(p)}" style="--n:${n++}">${preview(p, 'small', { eager: g < 3 })}</a>`).join('')}</div>
    </div>`).join('');
  wall.querySelector('.sample').hidden = !groups.some(([, c]) => c.some((p) => p.sample));

  if (!matchMedia('(hover: hover) and (min-width: 1024px)').matches || calm()) return;
  const hero = $('.hero');
  let frame;
  hero.addEventListener('pointermove', (e) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = hero.getBoundingClientRect();
      wall.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5).toFixed(3));
      wall.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5).toFixed(3));
    });
  });
  hero.addEventListener('pointerleave', () => { wall.style.setProperty('--px', 0); wall.style.setProperty('--py', 0); });
}

function gradeTiles(products) {
  const tiles = [
    ...getGrades().map((g) => ({ name: g.name, note: g.note, href: `shop.html?grade=${g.id}`, items: products.filter((p) => p.grade === g.id) })),
    ...getTypes().filter((t) => t.id !== 'chart').map((t) => ({ name: t.name, href: `shop.html?type=${t.id}`, items: products.filter((p) => p.type === t.id), wide: t.id === 'label' })),
  ];
  $('.tiles').innerHTML = tiles.map((t) => `
    <li data-reveal><a class="tile${t.wide ? ' labels' : ''}" href="${esc(t.href)}">
      <span class="tile-name">${esc(t.name)}${t.note ? `<small>${esc(t.note)}</small>` : ''}</span>
      <span class="tile-art" aria-hidden="true">${spread(t.items, 3).map((p) => preview(p, 'small')).join('')}</span>
    </a></li>`).join('');
}

/* One grade at a time, its charts grouped under subject strips. */
function subjectWall(products) {
  const grades = getGrades().filter((g) => products.some((p) => p.grade === g.id));
  const pick = $('.grade-pick'), wall = $('.subject-wall');
  if (!grades.length) { $('.by-subject').hidden = true; return; }
  const show = (id, animate) => {
    pick.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.value === id)));
    const grade = grades.find((g) => g.id === id);
    wall.innerHTML = getSubjects(id).map((s) => [s, products.filter((p) => p.subject === s.id)]).filter(([, c]) => c.length).map(([s, charts], i) => `
      <section class="wall-group" aria-label="${esc(s.name)}">
        <h3><a class="header-strip c${i % 4}" href="shop.html?grade=${esc(id)}&amp;subject=${esc(s.slug)}">${esc(s.name)}</a></h3>
        <ul>${charts.slice(0, 4).map((p) => `<li class="pinned">${preview(p, 'small')}<a href="${productUrl(p)}">${esc(p.title)}</a><span>${money(priceOf(p))} ${sampleTag(p)}</span></li>`).join('')}</ul>
      </section>`).join('');
    wall.scrollLeft = 0;
    $('.see-grade').href = `shop.html?grade=${id}`;
    $('.see-grade span').textContent = `See all ${grade.name}`;
    if (animate && !calm()) wall.querySelectorAll('.pinned').forEach((li, i) => li.animate(
      [{ opacity: 0, transform: 'translateY(22px) scale(.97)' }, { opacity: 1, transform: 'none' }],
      { duration: 480, delay: i * 45, easing: 'cubic-bezier(.34,1.4,.64,1)', fill: 'backwards' }));
  };
  pick.innerHTML = grades.map((g) => `<button class="strip" type="button" value="${esc(g.id)}">${esc(g.name)}</button>`).join('');
  pick.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.value, true); });
  show((grades[3] || grades[0]).id);
}

function bundles() {
  const list = getBundles();
  $('.bundles').hidden = !list.length;
  $('.bundle-list').innerHTML = list.map((b) => {
    const items = b.products.map(getProduct);
    return `<li class="bundle" data-reveal>
      <div class="fan" style="--n:${items.length}">${items.map((p, i) => `<span style="--i:${i}">${preview(p, 'small')}</span>`).join('')}</div>
      <div class="bundle-info"><h3>${esc(b.name)} ${sampleTag(b)}</h3>
        <p>${items.map((p) => `<a href="${productUrl(p)}">${esc(p.title)}</a>`).join(', ')}</p>
        <div class="bundle-buy"><p><strong>${money(bundlePrice(b))}</strong> for ${plural(items.length, 'chart')}</p>
        <button class="btn outline add" type="button" data-bundle="${esc(b.id)}"><span>${icon('plus')}Add all<span class="sr-only"> of ${esc(b.name)} to cart</span></span><span class="done" aria-hidden="true">${icon('check')}Added</span></button></div>
      </div></li>`;
  }).join('');
  $('.bundle-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bundle]');
    if (!btn) return;
    const b = list.find((x) => x.id === btn.dataset.bundle);
    flyToCart(btn.closest('.bundle').querySelector('.fan span:last-child img'));
    b.products.forEach((id) => addToCart(id));
    confirmAdded(btn, `${plural(b.products.length, 'chart')} from ${b.name} added to your cart.`);
  });
}

export default function home() {
  const products = getProducts();
  heroWall(products);
  gradeTiles(products);
  subjectWall(products);
  bundles();
  $('.teaser-wall').innerHTML = spread(products.filter((p) => p.grade && !p.wide), 7).map((p) => preview(p, 'small')).join('') + '<span class="slot"></span>';
  reveal();
}
