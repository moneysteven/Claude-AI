/* The owner dashboard: sign in, then one screen at a time. */
import { esc } from '../../assets/js/core/format.js';
import { initGlass } from '../../assets/js/ui/glass.js';
import { busy, check, field, values } from '../../assets/js/ui/form.js';
import { calm, curve } from '../../assets/js/ui/motion.js';
import { setupSheet } from '../../assets/js/ui/sheet.js';
import { connected, live, loadAll, S, signIn, signOut, start } from './data.js';
import { ask, go, icon, latest, to, toast } from './ui.js';
import home, { connect } from './screens/home.js';
import charts, { chart } from './screens/charts.js';
import grades from './screens/grades.js';
import bundles, { bundle } from './screens/bundles.js';
import orders, { order } from './screens/orders.js';
import requests, { request } from './screens/requests.js';
import website from './screens/website.js';
import settings from './screens/settings.js';

if (location.pathname.endsWith('/index.html')) history.replaceState(null, '', location.pathname.replace(/index\.html$/, '') + location.hash);
const $ = (s) => document.querySelector(s);
const NAV = [['home', 'Home', 'home'], ['orders', 'Orders', 'orders'], ['requests', 'Requests', 'message'], ['charts', 'Charts', 'shop'], ['grades', 'Grades', 'layers'], ['bundles', 'Bundles', 'wall'], ['website', 'Website', 'globe'], ['settings', 'Settings', 'gear']];
const waiting = (id) => (id === 'orders' || id === 'requests' ? S[id].filter((r) => r.status === 'received').length : 0);

const ROUTES = { home: () => home(), connect: () => connect(), charts: (id) => (id ? chart(id) : charts()), grades: () => grades(), bundles: (id) => (id ? bundle(id) : bundles()), orders: (id, x) => (id && id !== 'show' ? order(id) : orders(x)), requests: (id, x) => (id && id !== 'show' ? request(id) : requests(x)), website: (tab) => website(tab), settings: () => settings() };
let screen = null, at = null, holding = false;
const route = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/').map(decodeURIComponent);

function draw(quiet) {
  const main = $('#main'), [name, ...rest] = route(), y = scrollY;
  screen = (ROUTES[name] || ROUTES.home)(...rest);
  const box = Object.assign(document.createElement('div'), { className: 'screen', innerHTML: screen.html });
  main.replaceChildren(box); screen.mount?.(box, () => draw(true));
  document.querySelectorAll('[data-nav]').forEach((a) => { if (a.dataset.nav === (ROUTES[name] ? name : 'home')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  badges(); glide();
  if (quiet) { scrollTo(0, y); return; }
  scrollTo(0, 0);
  const h1 = box.querySelector('h1'); document.title = `${h1.textContent} | Dashboard`; h1.focus({ preventScroll: true });
  if (!calm()) box.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: curve.out });
}
/* Ask before unsaved work is lost. */
async function change() {
  if (holding) { holding = false; return; }
  if (at !== null && at !== location.hash && screen?.dirty?.()) {
    const want = location.hash; holding = true; location.hash = at;
    if (await ask('Leave without saving?', 'Your changes on this screen will be lost.', 'Leave')) { screen = null; holding = false; at = null; location.hash = want; }
    return;
  }
  const same = at === location.hash; at = location.hash; draw(same);
}
function badges() {
  document.querySelectorAll('[data-badge]').forEach((b) => { const n = waiting(b.dataset.badge); b.hidden = !n; b.textContent = n; });
  const n = waiting('orders') + waiting('requests'); document.title = document.title.replace(/^\(\d+\) /, ''); if (n) document.title = `(${n}) ${document.title}`;
}
/* The glass highlight glides to the chosen item. */
function glide() {
  document.querySelectorAll('.side nav, .owner-tabs').forEach((nav) => {
    const on = nav.querySelector('[aria-current]'), mark = nav.querySelector('.glow');
    mark.style.opacity = on ? 1 : 0;
    if (on) mark.style.cssText = `opacity:1;width:${on.offsetWidth}px;height:${on.offsetHeight}px;transform:translate(${on.offsetLeft}px,${on.offsetTop}px)`;
  });
}

function shell() {
  const link = ([id, label, ic]) => `<a href="${to(id)}" data-nav="${id}">${icon(ic)}<span>${label}</span><b data-badge="${id}" hidden></b></a>`;
  const crown = $('.wordmark').outerHTML, extra = `<a href="index.html" target="_blank" rel="noopener">${icon('eye')}<span>View website</span></a><button type="button" data-out>${icon('out')}<span>${connected ? 'Sign out' : 'Close dashboard'}</span></button>`;
  const demo = connected ? '' : `<a class="demo" href="${to('connect')}"><strong>Demo mode</strong><span>Saved in this browser only</span></a>`;
  document.body.innerHTML = `<div class="silk" aria-hidden="true"></div><a class="skip" href="owner/#main">Skip to content</a>
    <aside class="side glass">${crown}<nav aria-label="Dashboard"><i class="glow" aria-hidden="true"></i>${NAV.map(link).join('')}</nav>${demo}<div class="side-foot">${extra}</div></aside>
    <header class="phone-top">${crown}<a class="round glass" href="index.html" target="_blank" rel="noopener" aria-label="View website">${icon('eye')}</a></header>
    <main id="main">${''}</main><div id="toast" role="status" aria-live="polite"></div>
    <nav class="owner-tabs glass" aria-label="Dashboard"><i class="glow" aria-hidden="true"></i>${[NAV[0], NAV[1], NAV[3], NAV[2]].map(link).join('')}<button type="button" data-more-open aria-haspopup="dialog">${icon('menu')}<span>More</span></button></nav>
    <dialog class="panel sheet modal" id="more" aria-labelledby="more-t"><div class="panel-head"><h2 id="more-t">More</h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div><div class="more-list"><button type="button" data-undo-last hidden>${icon('rotate')}<span>Undo last change</span></button>${NAV.slice(4).map(link).join('')}${extra}${demo}</div></dialog>`;
  if (!connected) $('.phone-top').insertAdjacentHTML('beforeend', `<a class="demo" href="${to('connect')}"><strong>Demo mode</strong></a>`);
  const more = setupSheet($('#more'));
  document.addEventListener('click', (e) => {
    if (e.target.closest('.skip')) { e.preventDefault(); $('h1').focus(); }
    if (e.target.closest('[data-more-open]')) { $('[data-undo-last]').hidden = !latest.undo; more.showModal(); }
    if (e.target.closest('[data-undo-last]')) { const undo = latest.undo; more.close(); latest.undo = null; undo?.().then(() => toast('Undone'), (err) => toast(err.message)); }
    if (e.target.closest('#more a')) more.close();
    if (e.target.closest('[data-out]')) signOut();
    document.querySelectorAll('.more-menu[open]').forEach((d) => { if (!d.contains(e.target) || e.target.closest('.more-menu button')) d.open = false; });
  });
  const mark = () => document.body.classList.toggle('scrolled', scrollY > 6);
  addEventListener('scroll', mark, { passive: true });
  addEventListener('hashchange', change); addEventListener('resize', glide);
  addEventListener('beforeunload', (e) => { if (screen?.dirty?.()) e.preventDefault(); });
  change();
  document.fonts.ready.then(glide);
  live(({ orders: o, requests: r }) => {
    badges();
    const n = [...o, ...r];
    if (n.length) toast(n.length > 1 ? `${n.length} new arrivals` : o.length ? `New order from ${o[0].customer.name}` : `New request from ${r[0].customer.name}`, { link: n.length > 1 ? 'home' : `${o.length ? 'orders' : 'requests'}/${n[0].reference}` });
    // Refresh what is on screen, unless something is being typed there.
    const typing = document.activeElement?.matches('input, textarea, select') && $('#main').contains(document.activeElement);
    if ((screen?.live || route()[0] === 'home') && !typing && !screen.dirty?.() && !$('dialog[open]') && n.length) draw(true);
  });
}
async function open() {
  try { await loadAll(); } catch (err) { console.warn(err); $('.door').innerHTML = `<h1>The shop could not be loaded</h1><p>Check your connection, then try again.</p><button class="btn" type="button" onclick="location.reload()">Try again</button>`; return; }
  shell();
}

initGlass();
if (await start().catch(() => false)) await open();
else {
  $('.door').innerHTML = connected
    ? `<h1>Welcome back</h1><form class="stack" novalidate>${field('email', 'Email', { type: 'email', attrs: 'autocomplete="username"' })}${field('password', 'Password', { type: 'password', attrs: 'autocomplete="current-password"' })}<p class="error" data-problem role="alert"></p><button class="btn" type="submit">Sign in</button></form>`
    : `<h1>Your dashboard</h1><p class="notice"><strong>Demo mode.</strong> Changes are saved in this browser only, and there is no password yet. Connect Supabase to go live.</p><form><p class="error" data-problem role="alert"></p><button class="btn" type="submit">Open dashboard</button></form>`;
  const form = $('.door form');
  form.addEventListener('submit', (e) => { e.preventDefault(); if (connected && !check(form)) return; const v = values(form); busy(form.querySelector('button'), form.querySelector("[data-problem]"), async () => { await signIn(v.email, form.elements.password?.value); await open(); }).catch(() => {}); });
}
export { esc, go };
