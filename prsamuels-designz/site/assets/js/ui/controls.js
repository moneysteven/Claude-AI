/* Drop-downs and date boxes in the site's own style. The browser's control stays
   underneath as the one that holds the value, so forms, checks and autofill work
   exactly as before. Browsers without popovers keep the native control. */
import { icon } from './icon.js';

const able = 'popover' in HTMLElement.prototype;
let made = 0;

/* Opens `menu` beside `button`, inside the screen, and keeps it there on scroll. */
export function attach(button, menu, { onOpen, onClose, width = 0 } = {}) {
  const put = () => {
    const r = button.getBoundingClientRect(), gap = 8, edge = 12, below = innerHeight - r.bottom - gap - edge, above = r.top - gap - edge, tall = Math.min(menu.scrollHeight + 2, 380), up = below < tall && above > below, w = Math.min(Math.max(r.width, width), innerWidth - edge * 2);
    Object.assign(menu.style, { width: `${w}px`, left: `${Math.min(Math.max(edge, r.left), innerWidth - w - edge)}px`, maxHeight: `${Math.min(tall, up ? above : below)}px`, top: up ? 'auto' : `${r.bottom + gap}px`, bottom: up ? `${innerHeight - r.top + gap}px` : 'auto', transformOrigin: up ? '50% 100%' : '50% 0' });
  };
  menu.addEventListener('beforetoggle', (e) => {
    const on = e.newState === 'open';
    button.setAttribute('aria-expanded', String(on));
    if (on) onOpen?.(); else onClose?.();
  });
  menu.addEventListener('toggle', (e) => {
    const how = e.newState === 'open' ? addEventListener : removeEventListener;
    how('scroll', put, { capture: true, passive: true }); how('resize', put);
  });
  return { put, isOpen: () => menu.matches(':popover-open'), open: () => { if (menu.matches(':popover-open')) return; menu.showPopover(); put(); }, close: () => { if (menu.matches(':popover-open')) menu.hidePopover(); } };
}

/* A button that stands in for a native control, named by the same label. */
export function standIn(el, sign, popup) {
  const id = `pop-${++made}`, box = document.createElement('span'), label = el.labels?.[0], name = label && (label.contains(el) ? label.querySelector('span') : label);
  box.className = 'pop';
  box.innerHTML = `<button class="pop-btn" type="button" aria-haspopup="${popup}" aria-expanded="false" aria-controls="${id}"><span class="pop-text"></span>${icon(sign)}</button><div class="pop-menu" id="${id}" popover="auto"></div>`;
  const button = box.firstElementChild, menu = box.lastElementChild;
  if (name) name.id ||= `${id}-l`;
  for (const x of [button, menu]) { if (name) x.setAttribute('aria-labelledby', name.id); else x.setAttribute('aria-label', el.getAttribute('aria-label') || 'Choose'); }
  el.before(box); box.prepend(el);
  el.dataset.ui = '1'; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true');
  el.focus = (o) => button.focus(o); el.addEventListener('focus', () => button.focus());
  const mirror = () => {
    for (const a of ['aria-invalid', 'aria-describedby']) { const v = el.getAttribute(a); if (v) button.setAttribute(a, v); else button.removeAttribute(a); }
    button.disabled = el.disabled;
  };
  return { box, button, menu, mirror, text: box.querySelector('.pop-text') };
}
/* Tells the page about a change, just as the native control would. */
export const announce = (el) => ['input', 'change'].forEach((n) => el.dispatchEvent(new Event(n, { bubbles: true })));
/* Scripts that set .value directly are noticed too. */
export function watch(el, sync) {
  const real = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
  Object.defineProperty(el, 'value', { configurable: true, get: () => real.get.call(el), set: (v) => { real.set.call(el, v); sync(); } });
  el.addEventListener('change', sync);
  el.form?.addEventListener('reset', () => setTimeout(sync));
  new MutationObserver(sync).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-invalid', 'aria-describedby', 'disabled'] });
  sync();
}

function dressSelect(sel) {
  const { button, menu, mirror, text } = standIn(sel, 'down', 'listbox');
  button.setAttribute('role', 'combobox'); menu.setAttribute('role', 'listbox');
  let at = -1, typed = '', timer;
  const rows = () => [...menu.children];
  const mark = (i) => {
    const all = rows(); if (!all.length) return;
    at = Math.max(0, Math.min(all.length - 1, i));
    all.forEach((r, n) => r.classList.toggle('on', n === at));
    button.setAttribute('aria-activedescendant', all[at].id);
    const r = all[at]; if (r.offsetTop < menu.scrollTop) menu.scrollTop = r.offsetTop - 6; else if (r.offsetTop + r.offsetHeight > menu.scrollTop + menu.clientHeight) menu.scrollTop = r.offsetTop + r.offsetHeight - menu.clientHeight + 6;
  };
  const pop = attach(button, menu, {
    width: 220,
    onOpen: () => { menu.innerHTML = ''; [...sel.options].forEach((o, i) => { const r = document.createElement('div'); r.id = `${menu.id}-${i}`; r.setAttribute('role', 'option'); r.setAttribute('aria-selected', String(o.selected)); r.innerHTML = `<span></span>${icon('check')}`; r.firstChild.textContent = o.textContent; menu.append(r); }); },
    onClose: () => { button.removeAttribute('aria-activedescendant'); },
  });
  const open = () => { pop.open(); mark(sel.selectedIndex); };
  const choose = (i) => { pop.close(); button.focus(); if (i < 0 || i === sel.selectedIndex) return; sel.selectedIndex = i; sync(); announce(sel); };
  const sync = () => { const o = sel.options[sel.selectedIndex]; text.textContent = o?.textContent || ''; button.classList.toggle('blank', !sel.value); mirror(); };
  // A tap while it is open closes it: the popover shuts itself on pointer-down first.
  let was = false;
  button.addEventListener('pointerdown', () => { was = pop.isOpen(); });
  button.addEventListener('click', () => { if (was || pop.isOpen()) pop.close(); else open(); was = false; });
  button.addEventListener('keyup', (e) => { if (e.key === ' ' && typed) e.preventDefault(); }); // a space inside a name is not a press
  button.addEventListener('keydown', (e) => {
    const on = pop.isOpen(), go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: 1e4, PageDown: at + 8, PageUp: at - 8 }[e.key];
    if (go !== undefined) { e.preventDefault(); if (on) mark(go); else open(); return; }
    if (on && ['Enter', ' '].includes(e.key) && !(e.key === ' ' && typed)) { e.preventDefault(); choose(at); return; }
    if (on && e.key === 'Tab') { choose(at); return; }
    if (e.key.length === 1 && (typed || e.key !== ' ') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); typed += e.key.toLowerCase(); clearTimeout(timer); timer = setTimeout(() => { typed = ''; }, 700);
      if (!on) open();
      const i = rows().findIndex((r) => r.textContent.toLowerCase().startsWith(typed)); if (i >= 0) mark(i);
    }
  });
  menu.addEventListener('pointerdown', (e) => e.preventDefault()); // the button keeps the focus
  menu.addEventListener('pointermove', (e) => { const r = e.target.closest('[role=option]'); if (r && e.pointerType === 'mouse') { rows().forEach((x) => x.classList.toggle('on', x === r)); at = rows().indexOf(r); } });
  menu.addEventListener('click', (e) => { const r = e.target.closest('[role=option]'); e.preventDefault(); e.stopPropagation(); if (r) choose(rows().indexOf(r)); });
  watch(sel, sync);
}

function dress(root) {
  root.querySelectorAll('select:not([data-ui])').forEach(dressSelect);
  const dates = [...root.querySelectorAll('input[type=date]:not([data-ui])')];
  if (dates.length) import('./calendar.js').then((m) => dates.forEach((d) => { if (d.isConnected && !d.dataset.ui) m.dressDate(d); }));
}
/* Anything added to the page later is dressed too, before it is painted. */
export function initControls() {
  if (!able) return;
  dress(document);
  new MutationObserver((list) => { if (list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches('select, input') || n.querySelector('select, input'))))) dress(document); }).observe(document.body, { childList: true, subtree: true });
}
