/* "Saving…" then "Saved", beside whatever was just changed. data.js says when a
   save starts and ends; this only remembers which control it came from, and finds
   that control again when the screen has been drawn afresh. */
import { icon } from '../../assets/js/ui/icon.js';

const LEAST = 420, STAY = 2400; // "Saving" stays long enough to read
const main = () => document.querySelector('#main');
const touched = new WeakMap(); // form -> the fields changed in it since the last save
let last = null, spots = [], marks = [], began = 0, going = 0, timer;

/* How to find a control again after the screen is redrawn. */
function spot(el) {
  if (el.matches('[data-next]')) return () => main().querySelector('[data-status]');
  const row = el.closest('[data-id]')?.dataset.id, shelf = el.closest('[data-shelf]')?.dataset.shelf, form = el.form, at = form ? [[...main().querySelectorAll('form')].indexOf(form), [...form.elements].indexOf(el)] : null;
  const attr = [...el.attributes].map((a) => a.name).find((n) => n.startsWith('data-') && n !== 'data-m' && n !== 'data-lens');
  const pick = el.type === 'radio' ? `[name="${el.name}"][value="${CSS.escape(el.value)}"]` : el.id ? `#${CSS.escape(el.id)}` : attr ? `[${attr}]` : el.name ? `[name="${el.name}"]` : '';
  return () => {
    if (el.isConnected) return el;
    const within = row ? main().querySelector(`${shelf ? `[data-shelf="${CSS.escape(shelf)}"] ` : ''}[data-id="${CSS.escape(row)}"]`) : main();
    return (pick && within?.querySelector(pick)) || (at && main().querySelectorAll('form')[at[0]]?.elements[at[1]]) || null;
  };
}
const seen = (el) => el.closest('.pop')?.querySelector('.pop-btn') || (el.type === 'checkbox' || el.type === 'radio' ? el.closest('label') : el);

function draw(state) {
  marks.forEach((m) => m.remove()); marks = [];
  const home = main(); if (!home) return;
  const base = home.getBoundingClientRect(), used = new Set();
  for (const find of spots) {
    const el = find(); if (!el) continue;
    const box = seen(el), r = box.getBoundingClientRect(); if (!r.width || used.has(box)) continue;
    used.add(box);
    const inside = box.closest('.float') ? 'in-top' : el.matches('[data-name]') ? 'in-mid' : '';
    const m = Object.assign(document.createElement('span'), { className: `save-mark ${inside}`, innerHTML: state === 'saving' ? '<i class="spin"></i>Saving…' : `${icon('check')}Saved` });
    m.dataset.state = state; m.setAttribute('aria-hidden', 'true'); // the message banner is read out already
    m.style.left = `${r.right - base.left - (inside ? 12 : 0)}px`; m.style.top = `${r.top - base.top + (inside === 'in-top' ? 7 : inside ? r.height / 2 : -6)}px`;
    home.append(m); marks.push(m);
    const off = 8 - m.getBoundingClientRect().left; if (off > 0) m.style.left = `${parseFloat(m.style.left) + off}px`; // never past the edge
  }
}
const clear = () => { marks.forEach((m) => m.remove()); marks = []; spots = []; };

function starts() {
  clearTimeout(timer);
  if (!going++) {
    const from = last, set = from?.tagName === 'FORM' ? [...(touched.get(from) || [])].filter((el) => el.isConnected) : from ? [from] : [];
    if (from) spots = (set.length ? set : [from.querySelector?.('[type=submit]')].filter(Boolean)).map(spot);
    began = performance.now(); draw('saving');
  }
}
function ends(ok) {
  going = Math.max(0, going - 1);
  if (going) return;
  clearTimeout(timer);
  if (!ok) { clear(); return; }
  requestAnimationFrame(() => { if (!going && marks.some((m) => !m.isConnected)) draw('saving'); }); // the screen was redrawn meanwhile
  timer = setTimeout(() => { if (last?.tagName === 'FORM') touched.delete(last); draw('saved'); timer = setTimeout(() => { marks.forEach((m) => m.classList.add('out')); timer = setTimeout(clear, 260); }, STAY); }, Math.max(40, LEAST - (performance.now() - began)));
}

export function initSaving() {
  addEventListener('saving', (e) => (e.detail === 'start' ? starts() : ends(e.detail === 'done')));
  const note = (e) => {
    const t = e.target; if (!(t instanceof Element) || !t.closest('#main') || t.closest('[type=search]')) return;
    if (e.type === 'input') { if (t.form && t.name !== 'tab') { if (!touched.has(t.form)) touched.set(t.form, new Set()); touched.get(t.form).add(t); } return; }
    const c = e.type === 'submit' ? t : t.closest('button, input, select, textarea'); if (c && !c.matches('.pop-btn, [type=submit]')) last = c;
  };
  ['input', 'change', 'submit', 'click', 'keydown', 'pointerdown'].forEach((n) => document.addEventListener(n, note, true));
  addEventListener('hashchange', clear);
}
