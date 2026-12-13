// The signed-in frame (UI.md §1): a top bar with the business's logo (32 px) and name (tap = Home) and the person's
// initials (tap = My account); a bottom bar on phones and a side menu on desktop with the logo at 64 px. Phase 1 has
// four places (PHASE-1-BRIEF.md §6): Home, Settings › Business and branding (for those who may change it), Help and
// My account; the phone's More list holds the person's name and Sign out. The logo, name, colours and tab title come
// from brand.js, which draws them again in place when the brand changes (data-brand-logo and data-brand-name mark the
// places); data-person-name marks where the person's own name shows.
import { h } from './dom.js';
import { initials } from './accounts.js';
import { logoMark, setPageTitle, currentBrand, applyBrand, brandFrom } from './brand.js';
import { WORDS } from '../shared/plain-words.js';

const W = WORDS.shell;

// Menu entries: [path, words, icon, permission or null]. Later steps add theirs; only screens the person can use are
// listed (not greyed).
export const NAV = [
  ['/home', W.home, 'home', null],
  ['/settings/business', W.settings, 'settings', 'settings.business'],
  ['/help', W.help, 'help', null],
  ['/account', W.account, 'account', null],
];

const ICONS = {
  home: 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 17.5h.01',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  out: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H4',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `icon icon-${name}`);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

// The small "?" beside a screen's heading (UI.md §16): its part of the guide. id: a section or heading id in
// help/guide.md; label: what a screen reader says ("Help: My account").
export function helpLink(id, label) {
  return h('a', { href: `/help#${id}`, class: 'help-link', 'aria-label': label, title: label }, '?');
}

// renderShell(root, app, { page, active }) → the <main> element the screen fills.
export function renderShell(root, app, { page, active = '/home' }) {
  const s = app.session;
  const business = s.business;
  if (!currentBrand()) applyBrand(brandFrom(business));
  const brand = currentBrand();
  setPageTitle(page);
  const can = (perm) => !perm || (s.permissions || []).includes(perm);

  const signOutBtn = (cls) => {
    const b = h('button', { type: 'button', class: cls, dataset: { action: 'sign-out' } }, icon('out'), h('span', {}, W.signOut));
    b.addEventListener('click', async () => {
      b.disabled = true;
      b.lastChild.textContent = W.signingOut;
      try { await app.signOut(); } catch { b.disabled = false; b.lastChild.textContent = W.signOut; }
    });
    return b;
  };
  const navLinks = (cls) => NAV.filter(([, , , perm]) => can(perm))
    .map(([path, words, ic]) => h('a', { href: path, class: cls, 'aria-current': path === active ? 'page' : null }, icon(ic), h('span', {}, words)));

  // Phone: "More" opens a short list: who is signed in, and Sign out.
  const moreList = h('div', { class: 'more-sheet', id: 'more-sheet', hidden: true },
    h('p', { class: 'more-person' }, h('span', { dir: 'auto', dataset: { personName: '' } }, s.person.fullName), h('br'), h('span', { class: 'more-email' }, s.person.email)),
    signOutBtn('more-item'));
  const moreBtn = h('button', { type: 'button', class: 'bottom-item', 'aria-expanded': 'false', 'aria-controls': 'more-sheet' }, icon('more'), h('span', {}, 'More'));
  moreBtn.addEventListener('click', () => {
    const open = moreList.hidden;
    moreList.hidden = !open;
    moreBtn.setAttribute('aria-expanded', String(open));
  });

  const main = h('main', { id: 'main', class: 'page-main', tabindex: '-1' });
  root.append(h('div', { class: 'app' },
    h('a', { class: 'skip-link btn btn-plain', href: '#main' }, 'Skip to the page'),
    h('header', { class: 'topbar' },
      h('a', { href: '/home', class: 'brand' }, logoMark(32, brand), h('span', { class: 'brand-name', dir: 'auto', dataset: { brandName: '' } }, brand.name)),
      h('a', { href: '/account', class: 'person-chip', title: W.account, 'aria-label': W.account }, initials(s.person.fullName))),
    h('nav', { class: 'side-menu', 'aria-label': W.nav },
      h('a', { href: '/home', class: 'side-brand' }, logoMark(64, brand), h('span', { class: 'side-brand-name', dir: 'auto', dataset: { brandName: '' } }, brand.name)),
      h('div', { class: 'side-items' }, navLinks('side-item')),
      h('div', { class: 'side-bottom' },
        h('p', { class: 'side-person', dir: 'auto', dataset: { personName: '' } }, s.person.fullName),
        signOutBtn('side-item side-signout'))),
    main,
    moreList,
    h('nav', { class: 'bottom-bar', 'aria-label': W.nav }, navLinks('bottom-item'), moreBtn)));
  return main;
}
