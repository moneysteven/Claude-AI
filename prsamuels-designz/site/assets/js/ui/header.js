/* Grade bar state, browse panel and cart count. */
import { getGrades, getSubjects, getTypes } from '../core/catalog.js';
import { cartCount, onCart } from '../core/cart.js';
import { esc, plural } from '../core/format.js';

const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="assets/icons/sprite.svg#${id}"/></svg>`;

function gradeBar() {
  const list = document.querySelector('[data-grades]');
  const onShop = document.body.dataset.page === 'shop';
  const q = new URLSearchParams(location.search);
  const entries = [
    ...getGrades().map((g) => ({ name: g.name, key: 'grade', id: g.id })),
    ...getTypes().filter((t) => t.id !== 'chart').map((t) => ({ name: t.name, key: 'type', id: t.id })),
  ];
  list.innerHTML = entries.map((e) => `<li><a class="strip" href="shop.html?${e.key}=${esc(e.id)}"${
    onShop && q.get(e.key) === e.id ? ' aria-current="page"' : ''}>${esc(e.name)}</a></li>`).join('');
  const current = list.querySelector('[aria-current]');
  if (current) {
    const row = list.closest('.gradebar-row');
    row.scrollLeft = current.getBoundingClientRect().left + row.scrollLeft - (row.clientWidth - current.offsetWidth) / 2;
  }
}

function browsePanel() {
  const panel = document.querySelector('#browse');
  const open = document.querySelector('[data-open-browse]');
  const current = new URLSearchParams(location.search).get('grade');
  panel.querySelector('[data-browse-grades]').innerHTML = getGrades().map((g) => `
    <details name="grade"${g.id === current ? ' open' : ''}>
      <summary>${esc(g.name)}${icon('down')}</summary>
      <ul>
        <li><a href="shop.html?grade=${esc(g.id)}"><strong>All ${esc(g.name)}</strong></a></li>
        ${getSubjects(g.id).map((s) => `<li><a href="shop.html?grade=${esc(g.id)}&amp;subject=${esc(s.slug)}">${esc(s.name)}</a></li>`).join('')}
      </ul>
    </details>`).join('');
  open.hidden = false;
  open.addEventListener('click', () => panel.showModal());
  panel.querySelector('[data-close]').addEventListener('click', () => panel.close());
  panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
}

function cartBadge() {
  let last = cartCount();
  const paint = () => {
    const n = cartCount();
    document.querySelectorAll('[data-cart-link]').forEach((a) => {
      const badge = a.querySelector('.count');
      badge.hidden = n === 0;
      badge.textContent = n > 99 ? '99+' : n;
      a.setAttribute('aria-label', `Cart, ${plural(n, 'item')}`);
      if (n !== last && n) {
        badge.classList.remove('bump');
        void badge.offsetWidth; // restart the animation
        badge.classList.add('bump');
      }
    });
    last = n;
  };
  paint();
  onCart(paint);
}

export function initHeader() { gradeBar(); browsePanel(); cartBadge(); }
