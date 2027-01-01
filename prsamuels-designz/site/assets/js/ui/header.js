/* Search on phones, browse panel and cart count. */
import { getGrades, getSubjects } from '../core/catalog.js';
import { cartCount, onCart } from '../core/cart.js';
import { esc, plural } from '../core/format.js';
import { icon } from './icon.js';
import { initCartPanel } from './cart.js';
import { setupSheet } from './sheet.js';
import { landed } from './fly.js';
import { calm } from './motion.js';

/* While search is open the page sits back a little. Pieces are scaled one by one,
   around the middle of the screen, so a bar fixed inside one of them stays put. */
function setBack() {
  let set = [], timer;
  const fixed = (el) => getComputedStyle(el).position === 'fixed';
  const parts = (el) => (fixed(el) ? [] : el.querySelector('.buy-bar, .wall-note, #toast') ? [...el.children].flatMap(parts) : [el]);
  return (on) => {
    const html = document.documentElement;
    clearTimeout(timer);
    if (on && !set.length && !calm()) {
      set = [...document.querySelectorAll('#main, .site-footer')].flatMap(parts);
      set.map((el) => [el, el.getBoundingClientRect()]).forEach(([el, r]) => { el.style.transformOrigin = `${innerWidth / 2 - r.left}px ${innerHeight / 2 - r.top}px`; el.classList.add('drift'); });
      void html.offsetWidth;
    }
    html.classList.toggle('set-back', on);
    if (!on) timer = setTimeout(() => { set.forEach((el) => { el.classList.remove('drift'); el.style.transformOrigin = ''; }); set = []; }, 640);
  };
}

/* The round search button opens into the full field, over a scrim, on every screen. */
function searchToggle() {
  const bar = document.querySelector('.bar'), open = bar.querySelector('.search-open'), form = bar.querySelector('.search'), input = form.querySelector('input'), scrim = document.querySelector('[data-scrim]'), list = form.querySelector('.suggest');
  const back = setBack(), isOpen = () => bar.classList.contains('searching');
  const room = () => bar.style.setProperty('--seen', `${Math.round(visualViewport?.height || innerHeight)}px`); // what the keyboard leaves free
  const set = (on) => {
    if (on === isOpen()) return;
    if (on) room();
    bar.classList.toggle('searching', on); open.setAttribute('aria-expanded', String(on)); back(on);
    if (!on) form.dispatchEvent(new Event('shut'));
  };
  const shut = () => { set(false); open.focus({ preventScroll: true }); };
  open.addEventListener('click', () => { set(true); input.focus({ preventScroll: true }); });
  // Moving on with Tab closes it. Putting the phone keyboard away does not.
  bar.addEventListener('focusout', (e) => { if (isOpen() && e.relatedTarget && !form.contains(e.relatedTarget)) set(false); });
  document.addEventListener('focusin', (e) => { if (isOpen() && !form.contains(e.target)) set(false); });
  form.querySelector('.search-shut').addEventListener('click', shut);
  scrim.addEventListener('mousedown', (e) => e.preventDefault());
  scrim.addEventListener('click', shut);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing && isOpen()) { e.preventDefault(); shut(); } });
  // The page behind stays where it is; only the results scroll.
  const still = (e) => { if (isOpen() && !(list.contains(e.target) && list.scrollHeight > list.clientHeight)) e.preventDefault(); };
  for (const el of [scrim, form]) { el.addEventListener('wheel', still, { passive: false }); el.addEventListener('touchmove', still, { passive: false }); }
  visualViewport?.addEventListener('resize', () => { if (isOpen()) room(); });
  addEventListener('pageshow', (e) => { if (e.persisted) set(false); });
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
