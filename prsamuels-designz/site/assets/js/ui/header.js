/* Search on phones, browse panel and cart count. */
import { getGrades, getSubjects } from '../core/catalog.js';
import { cartCount, onCart } from '../core/cart.js';
import { esc, plural } from '../core/format.js';
import { icon } from './icon.js';
import { landed } from './fly.js';

/* Phones: the search field opens over the bar. */
function searchToggle() {
  const bar = document.querySelector('.bar'), open = bar.querySelector('.search-open'), input = bar.querySelector('.search input');
  const set = (on) => { bar.classList.toggle('searching', on); open.setAttribute('aria-expanded', String(on)); };
  open.addEventListener('click', () => { set(true); input.focus(); });
  bar.addEventListener('focusout', (e) => { if (!bar.querySelector('.search').contains(e.relatedTarget)) set(false); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !input.value) { set(false); open.focus(); } });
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
  onCart(() => landed().then(paint)); // the count changes when the chart lands
}

export function initHeader() { searchToggle(); browsePanel(); cartBadge(); }
