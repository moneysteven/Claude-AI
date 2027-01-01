/* The owner dashboard: sign in, then one screen at a time. */
import { esc } from '../../assets/js/core/format.js';
import { initGlass } from '../../assets/js/ui/glass.js';
import { busy, check, field, values } from '../../assets/js/ui/form.js';
import { initFolds } from '../../assets/js/ui/accordion.js';
import { initControls } from '../../assets/js/ui/controls.js';
import { calm, curve } from '../../assets/js/ui/motion.js';
import { setupSheet } from '../../assets/js/ui/sheet.js';
import { getSettings } from '../../assets/js/core/settings.js';
import { read } from '../../assets/js/core/storage.js';
import { initTheme, readySwitches } from '../../assets/js/ui/theme.js';
import { arrival, askReset, connected, demo, live, loadAll, S, setPassword, signIn, signOut, start, tidy } from './data.js';
import { initPhones } from '../../assets/js/ui/phone.js';
import { initHold } from './hold.js';
import { initSaving } from './saving.js';
import { waitingDoor, waitingScreen } from './waiting.js';
import { arrive, initPictures } from '../../assets/js/ui/arrive.js';
import { ask, go, icon, latest, to, toast } from './ui.js';
import home from './screens/home.js';
import charts, { chart } from './screens/charts.js';
import grades from './screens/grades.js';
import bundles, { bundle } from './screens/bundles.js';
import orders, { order } from './screens/orders.js';
import requests, { request } from './screens/requests.js';
import website from './screens/website.js';
import settings, { newPassword } from './screens/settings.js';

if (location.pathname.endsWith('/index.html')) history.replaceState(null, '', location.pathname.replace(/index\.html$/, '') + location.hash);
const $ = (s) => document.querySelector(s);
const NAV = [['home', 'Home', 'home'], ['orders', 'Orders', 'orders'], ['requests', 'Requests', 'message'], ['charts', 'Charts', 'shop'], ['grades', 'Grades', 'layers'], ['bundles', 'Bundles', 'wall'], ['website', 'Website', 'globe'], ['settings', 'Settings', 'gear']];
const waiting = (id) => (id === 'orders' || id === 'requests' ? S[id].filter((r) => r.status === 'received').length : 0);

const ROUTES = { home: () => home(), charts: (id) => (id ? chart(id) : charts()), grades: () => grades(), bundles: (id) => (id ? bundle(id) : bundles()), orders: (id, x) => (id && id !== 'show' ? order(id) : orders(x)), requests: (id, x) => (id && id !== 'show' ? request(id) : requests(x)), website: (tab) => website(tab), settings: () => settings() };
let screen = null, at = null, holding = false, first = true;
const route = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/').map(decodeURIComponent);

const here = (name) => document.querySelectorAll('[data-nav]').forEach((a) => { if (a.dataset.nav === (ROUTES[name] ? name : 'home')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
/* The frame stands at once; each screen shows its shape until the data is here. */
function hold() { const r = route(); $('#main').innerHTML = waitingScreen(r); here(r[0]); glide(); }

function draw(quiet) {
  const main = $('#main'), [name, ...rest] = route(), y = scrollY;
  screen = (ROUTES[name] || ROUTES.home)(...rest);
  const box = Object.assign(document.createElement('div'), { className: 'screen', innerHTML: screen.html });
  main.replaceChildren(box); screen.mount?.(box, () => draw(true));
  here(name); badges(); glide();
  if (quiet) { scrollTo(0, y); return; }
  scrollTo(0, 0);
  const h1 = box.querySelector('h1'); document.title = `${h1.textContent} | PRS Owner`; h1.focus({ preventScroll: true });
  if (first) { first = false; arrive(box.querySelectorAll('.top, .notice, .tiles > li, .screen > :not(.top, .tiles, .cols, .editor, .notice), .cols > *, .editor > *')); return; }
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
  const crown = $('.wordmark').outerHTML, extra = `<div class="theme-row"><span>Dark mode</span><button class="theme-switch glass" type="button" role="switch" data-theme-switch aria-label="Dark mode" aria-checked="false" hidden><i class="knob" aria-hidden="true"></i>${icon('sun')}${icon('moon')}<i class="theme-dot" aria-hidden="true"></i></button></div><a href="index.html" target="_blank" rel="noopener">${icon('eye')}<span>View website</span></a><button type="button" data-out>${icon('out')}<span>${connected ? 'Sign out' : 'Close dashboard'}</span></button>`;
  const label = connected ? '' : '<p class="demo"><strong>Demo mode</strong><span>Saved in this browser only</span></p>';
  document.body.innerHTML = `<div class="silk" aria-hidden="true"></div><a class="skip" href="owner/#main">Skip to content</a>
    <aside class="side glass">${crown}<nav aria-label="Dashboard"><i class="glow" aria-hidden="true"></i>${NAV.map(link).join('')}</nav>${label}<div class="side-foot">${extra}</div></aside>
    <header class="phone-top">${crown}<a class="round glass" href="index.html" target="_blank" rel="noopener" aria-label="View website">${icon('eye')}</a></header>
    <main id="main">${''}</main><div id="toast" role="status" aria-live="polite"></div>
    <nav class="owner-tabs glass" aria-label="Dashboard"><i class="glow" aria-hidden="true"></i>${[NAV[0], NAV[1], NAV[3], NAV[2]].map(link).join('')}<button type="button" data-more-open aria-haspopup="dialog">${icon('menu')}<span>More</span></button></nav>
    <dialog class="panel sheet modal" id="more" aria-labelledby="more-t"><div class="panel-head"><h2 id="more-t">More</h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div><div class="more-list"><button type="button" data-undo-last hidden>${icon('rotate')}<span>Undo last change</span></button>${NAV.slice(4).map(link).join('')}${extra}${label}</div></dialog>`;
  if (!connected) $('.phone-top').insertAdjacentHTML('beforeend', '<p class="demo"><strong>Demo mode</strong></p>');
  const more = setupSheet($('#more'));
  document.addEventListener('click', (e) => {
    if (e.target.closest('.skip')) { e.preventDefault(); $('h1').focus(); }
    if (e.target.closest('[data-more-open]')) { $('[data-undo-last]').hidden = !latest.undo; more.showModal(); }
    if (e.target.closest('[data-undo-last]')) { const undo = latest.undo; more.close(); latest.undo = null; undo?.().then(() => toast('Undone'), (err) => toast(err.message, { bad: true })); }
    if (e.target.closest('#more a')) more.close();
    if (e.target.closest('[data-out]')) signOut();
    document.querySelectorAll('.more-menu[open]').forEach((d) => { if (!d.contains(e.target) || e.target.closest('.more-menu button:not([data-hold])')) d.open = false; });
  });
  const mark = () => document.body.classList.toggle('scrolled', scrollY > 6);
  addEventListener('scroll', mark, { passive: true }); addEventListener('resize', glide);
  document.fonts.ready.then(glide);
}
/* Once the data is in: the real screen, then live updates. */
function begin() {
  addEventListener('hashchange', change);
  addEventListener('beforeunload', (e) => { if (screen?.dirty?.()) e.preventDefault(); });
  change();
  live(({ orders: o, requests: r }) => {
    badges();
    const n = [...o, ...r];
    if (n.length) notify(o, r);
    if (n.length) toast(n.length > 1 ? `${n.length} new arrivals` : o.length ? `New order from ${o[0].customer.name}` : `New request from ${r[0].customer.name}`, { link: n.length > 1 ? 'home' : `${o.length ? 'orders' : 'requests'}/${n[0].reference}` });
    // Refresh what is on screen, unless something is being typed there.
    const typing = document.activeElement?.matches('input, textarea, select, .pop-btn') && $('#main').contains(document.activeElement);
    if ((screen?.live || route()[0] === 'home') && !typing && !screen.dirty?.() && !$('dialog[open]') && n.length) draw(true);
  });
  tidy().then((n) => { if (n) toast(`Personal details removed from ${n} old ${n === 1 ? 'record' : 'records'}`); }, (err) => console.warn(err.message));
}
/* An optional pop-up from the browser, for when the dashboard is open in another tab. */
function notify(o, r) {
  if (!read('notify') || !('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  const one = o[0] || r[0], n = o.length + r.length;
  try {
    const pop = new Notification(n > 1 ? `${n} new orders and requests` : o.length ? 'New order' : 'New request', { body: n > 1 ? 'Open your dashboard to see them.' : `${one.reference}. Open your dashboard to see it.`, icon: new URL('assets/icons/favicon.svg', document.baseURI).href, tag: 'prs-inbox' });
    pop.onclick = () => { focus(); go(n > 1 ? 'home' : `${o.length ? 'orders' : 'requests'}/${one.reference}`); pop.close(); };
  } catch { /* some phones allow these only from installed apps */ }
}
async function open() {
  shell(); readySwitches(); hold(); addEventListener('hashchange', hold);
  try { await loadAll(); } catch (err) { console.warn(err); $('#main').innerHTML = '<div class="screen"><div class="none card-glass" role="alert"><h1>The shop could not be loaded</h1><p>Check your connection, then try again.</p><button class="btn" type="button" data-reload>Try again</button></div></div>'; $('[data-reload]').addEventListener('click', () => location.reload()); return; } finally { removeEventListener('hashchange', hold); }
  begin();
}

/* ---------- The door: sign in, or get back in ---------- */
const door = (html, onSubmit) => {
  $('.door').innerHTML = html;
  const form = $('.door form');
  form?.addEventListener('submit', (e) => { e.preventDefault(); if (check(form)) busy(form.querySelector('[type=submit]'), form.querySelector('[data-problem]'), () => onSubmit(form)).catch(() => {}); });
  return form;
};
const out = '<p class="error" data-problem role="alert"></p>';
function enter(note = '') {
  if (demo) { door(`<h1>Your dashboard</h1><p class="notice"><strong>Demo mode.</strong> Changes are saved in this browser only.</p><form>${out}<button class="btn" type="submit">Open dashboard</button></form>`, async () => { await signIn(); await open(); }); return; }
  if (!connected) { $('.door').innerHTML = `<h1>Not connected</h1><p>The dashboard cannot reach the shop's database. ${helper()}</p>`; return; }
  door(`<h1>Welcome back</h1>${note}<form class="stack" novalidate>${field('email', 'Email', { type: 'email', attrs: 'autocomplete="username"' })}${field('password', 'Password', { type: 'password', attrs: 'autocomplete="current-password"' })}${out}<button class="btn" type="submit">Sign in</button><button class="more-link" type="button" data-forgot>Forgot password?</button></form>`,
    async (form) => { await signIn(values(form).email, form.elements.password.value); await open(); })
    .querySelector('[data-forgot]').addEventListener('click', forgot);
}
const helper = () => { const { name, link } = getSettings().help; return `Please contact <a href="${esc(link)}" rel="noopener">${esc(name)}</a> for help.`; };
function forgot() {
  const back = '<button class="more-link" type="button" data-back>Back to sign in</button>';
  if (!getSettings().help.resetEmail) $('.door').innerHTML = `<h1>Forgot password</h1><p>Password emails are not set up yet, so it cannot be reset from here. ${helper()}</p>${back}`;
  else door(`<h1>Forgot password</h1><p>We will email you a link to choose a new one.</p><form class="stack" novalidate>${field('email', 'Email', { type: 'email', attrs: 'autocomplete="username"' })}${out}<button class="btn" type="submit">Send the link</button>${back}</form>`,
    async (form) => { await askReset(values(form).email); $('.door').innerHTML = '<h1 tabindex="-1">Check your email</h1><p>If that is the dashboard\'s email address, a link is on its way. It works once, for a short time. Look in your spam folder too.</p>'; $('.door h1').focus(); });
  $('.door [data-back]')?.addEventListener('click', () => enter());
}

initGlass(); initTheme();
initFolds();
initControls();
initPhones();
initHold();
initSaving();
initPictures();
$('.door').innerHTML = waitingDoor;
const inside = await start().catch(() => false);
if (arrival === 'reset' && inside) newPassword(door, async (next) => { await setPassword(next); history.replaceState(null, '', location.pathname); await open(); toast('Your new password is saved'); });
else if (inside) await open();
else enter(arrival ? '<p class="notice">That link has run out or was already used. Ask for a new one below.</p>' : '');
export { esc, go };
