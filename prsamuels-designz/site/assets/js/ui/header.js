/* Search on phones, browse panel and cart count. */
import { getGrades, getSubjects } from '../core/catalog.js';
import { cartCount, onCart } from '../core/cart.js';
import { esc, plural } from '../core/format.js';
import { icon } from './icon.js';
import { initCartPanel } from './cart.js';
import { setupSheet } from './sheet.js';
import { landed } from './fly.js';

/* The round search button opens into the full field, on every screen. */
function searchToggle() {
  const bar = document.querySelector('.bar'), open = bar.querySelector('.search-open'), form = bar.querySelector('.search'), input = form.querySelector('input');
  const set = (on) => { bar.classList.toggle('searching', on); open.setAttribute('aria-expanded', String(on)); };
  const shut = () => { set(false); open.focus(); };
  open.addEventListener('click', () => { set(true); input.focus(); });
  bar.addEventListener('focusout', (e) => { if (bar.classList.contains('searching') && !form.contains(e.relatedTarget)) set(false); });
  form.querySelector('.search-shut').addEventListener('click', shut);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && form.querySelector('.suggest').hidden && !e.defaultPrevented) shut(); });
}

/* A glass highlight rests on this page and glides to whatever is pointed at. */
function menuGlow() {
  const menu = document.querySelector('.menu'), glow = menu.querySelector('.menu-glow'), here = menu.querySelector('[aria-current]');
  const go = (a) => {
    glow.classList.toggle('on', !!a);
    if (!a) return;
    if (!glow.style.width) { glow.style.transition = 'opacity 200ms'; requestAnimationFrame(() => requestAnimationFrame(() => { glow.style.transition = ''; })); }
    glow.style.width = `${a.offsetWidth}px`; glow.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  menu.addEventListener('pointerover', (e) => { const a = e.target.closest('a'); if (a) go(a); });
  menu.addEventListener('focusin', (e) => go(e.target.closest('a')));
  menu.addEventListener('pointerleave', () => go(here)); menu.addEventListener('focusout', () => go(here));
  new ResizeObserver(() => { glow.style.width = ''; go(here); }).observe(menu);
}

/* The capsules draw in a little once the page has moved. */
function shrink() {
  const head = document.querySelector('.site-header'), phone = matchMedia('(max-width: 767px)'), set = () => head.classList.toggle('small', scrollY > (phone.matches ? 6 : 60));
  addEventListener('scroll', set, { passive: true }); set();
}

/* Scrolling down tucks the header away, scrolling up brings it back. It is laid
   over the page, so nothing below it moves. */
function tuck() {
  const head = document.querySelector('.site-header'), bar = head.querySelector('.bar');
  let last = Math.max(0, scrollY), from = last, down = false;
  const needed = () => bar.classList.contains('searching') || !!head.querySelector(':focus-visible') || !!document.querySelector('dialog[open]');
  const set = (away) => head.classList.toggle('away', away);
  addEventListener('scroll', () => {
    const y = Math.min(Math.max(0, scrollY), Math.max(0, document.documentElement.scrollHeight - innerHeight)); // ignores the iPhone's bounce at either end
    if (y === last) return;
    if (y > last !== down) { down = y > last; from = last; }
    last = y;
    if (y < 90 || needed()) { set(false); from = y; return; }
    if (Math.abs(y - from) >= 10) set(down);
  }, { passive: true });
  head.addEventListener('focusin', () => set(false));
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
  setupSheet(panel);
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

/* The bar works at once; what needs the charts follows when they are here. */
export function initBar() { searchToggle(); menuGlow(); shrink(); tuck(); }
export function initHeader() { browsePanel(); cartBadge(); initCartPanel(); }
