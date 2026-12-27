// Meet Conroy · "Powered by StevenScaleSolutions.com" at the end of every screen (the owner, 26 December 2026: "put at the
// bottom, all over the app, powered by Stevenscalesolutions.com in a nice style"; docs/CHANGES-2026-12-27.md).
//
//   import { placePowered, poweredEl, showsPowered, SITE, SITE_URL } from './powered.js';
//   showsPowered(route) → boolean  js/app.js asks before placePowered: false for the routes in NO_POWERED (below)
//   placePowered(root)  → stop()   js/app.js, after every view mounts: ONE line at the very end of the screen, in the normal
//                                  flow (inside the view, so the view's own bottom room keeps it above the tab bar and the
//                                  floating mic). A view that re-renders its root (CRM set-up → the CRM, Run my business)
//                                  keeps it at the end. A view whose end is not its root's end gives it a place with
//                                  <div data-powered-slot></div> (Welcome: above its pinned Back / Continue; Conroy:
//                                  above the composer). stop() lets go when the view unmounts.
//   poweredEl()         → the line itself (js/lock.js puts one under every lock: the PIN, the password, Face ID)
//
// The look (the owner, 27 December 2026: "a little smaller, something average to the standard powered by on another app,
// nothing to front up on the app too much"): one quiet centred line the size of any app's "Powered by", 12 px, the words
// muted, the name a little bolder in gold; no hairline, no diamond, no arrow (css/components.css).
// The words: "Powered by {site}" from the dictionaries (t(), so every language can put the name where it belongs:
// "{site} द्वारा संचालित", "由 {site} 提供支持"), the name written StevenScaleSolutions.com and never translated
// (translate="no" on the name only, left to right inside Arabic, never broken across lines). The line is built in the
// language in use, built again once the saved language's dictionary is in (a lock, or a first screen that waited its
// 1.2 s, is built before it arrives) and again when the language changes. The words themselves are not translate="no":
// the page's own translator never matches them (no dictionary key is "Powered by" alone, or any translation of it), and a
// browser's translator may translate them like the rest of the screen.
// The link opens the site in a new tab with no way back to the app (rel="noopener noreferrer"), as the app's other
// outside links do (the Account credit, WhatsApp): a plain link, which the claude.ai preview frame opens outside the page;
// where a frame refuses new tabs, the address is still there to read, written out in full.
// Screens only: never on anything a business sends its customers (invoices, PDFs, e-books, emails, shared cards). The
// documents the app makes carry their own small credit instead, "Created by MeetConroy.si" (js/credit.js).
// Not on the seller's shop (the owner, 27 December 2026, asked whether sellers' shop pages keep the line: "No leave it out
// of the sellers shop page"): the shop page buyers see has no app line at all, and neither has the Storefront screen
// (#store), where the seller sees their shop and its checkout page preview, so the owner never meets the line on anything
// called the shop or storefront. Every other screen keeps it exactly as it is.
import { t, ready } from './i18n.js';
import { esc } from './ui.js';

export const SITE = 'StevenScaleSolutions.com';
export const SITE_URL = 'https://stevenscalesolutions.com';
/** Routes that never show the line: the seller's Storefront (the owner's answer of 27 December 2026, above). */
export const NO_POWERED = Object.freeze(['store']);
/** Does this route (its id, js/app.js ROUTES) end with the line? */
export const showsPowered = route => !NO_POWERED.includes(route);

/** The line in the language in use: the words before and after the name are muted, the name is the gold link. */
function paint(el) {
  // a literal t('…') so tools/extract_strings.js collects it; {site} stays a placeholder until it is split here
  const tpl = t('Powered by {site}'), sr = t('(opens a new tab)');
  // already saying exactly this: leave it alone (a repaint would drop the focus from the link)
  if (el._said === `${tpl}\n${sr}`) return;
  el._said = `${tpl}\n${sr}`;
  const at = tpl.indexOf('{site}');
  const [pre, post] = at < 0 ? [tpl, ''] : [tpl.slice(0, at), tpl.slice(at + 6)];
  const words = s => (s.trim() ? `<span class="powered__by">${esc(s.trim())}</span>` : '');
  el.querySelector('.powered__line').innerHTML = `${words(pre)}<a class="powered__link" href="${SITE_URL}" target="_blank" rel="noopener noreferrer">`
    + `<bdi class="powered__site" translate="no" dir="ltr">${SITE}</bdi><span class="sr-only">${esc(sr)}</span></a>${words(post)}`;
}

/**
 * A fresh "Powered by" line. A plain <div>, never a landmark: a <footer> outside <main> (the locks are) is exposed as the
 * page's "contentinfo", which this line is not.
 */
export function poweredEl() {
  const el = document.createElement('div');
  el.className = 'powered';
  el.dataset.powered = '';
  el.innerHTML = '<p class="powered__line"></p>';
  paint(el);
  // the saved language's dictionary may still be on its way (the lock is built at start-up; a first screen waits for it
  // only 1.2 s), and its arrival fires no 'mc:lang': say the line again once it is in (nothing changes in English)
  ready().then(() => paint(el));
  return el;
}

/**
 * Put one line at the end of a mounted view (or in its [data-powered-slot]) and keep it there while the view re-renders.
 * → stop(), for the view's cleanups.
 */
export function placePowered(root) {
  const el = poweredEl();
  const put = () => {
    const slot = root.querySelector('[data-powered-slot]');
    if (slot) { if (el.parentNode !== slot) slot.appendChild(el); }
    else if (root.lastElementChild !== el) root.appendChild(el);
  };
  put();
  const mo = new MutationObserver(put);
  mo.observe(root, { childList: true });
  return () => mo.disconnect();
}

// a new language: every line on the page says it again (Welcome stays mounted through a language change; a lock too)
if (typeof document !== 'undefined') document.addEventListener('mc:lang', () => document.querySelectorAll('[data-powered]').forEach(paint));
