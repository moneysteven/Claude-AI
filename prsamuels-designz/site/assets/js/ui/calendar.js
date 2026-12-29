/* A small month calendar over a native date box. Arrow keys move by day and week,
   Page Up and Page Down by month. */
import { icon } from './icon.js';
import { announce, attach, standIn, watch } from './controls.js';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const say = (d, o) => d.toLocaleDateString('en-JM', o);

export function dressDate(input) {
  const { button, menu, mirror, text } = standIn(input, 'calendar', 'dialog');
  menu.classList.add('month'); menu.setAttribute('role', 'dialog');
  let on = new Date();
  const draw = (focus) => {
    const first = new Date(on.getFullYear(), on.getMonth(), 1), days = new Date(on.getFullYear(), on.getMonth() + 1, 0).getDate(), today = iso(new Date());
    menu.innerHTML = `<div class="month-head"><button type="button" data-go="-1" aria-label="Previous month">${icon('left')}</button><strong aria-live="polite">${say(on, { month: 'long', year: 'numeric' })}</strong><button type="button" data-go="1" aria-label="Next month">${icon('right')}</button></div>
      <div class="month-days"><i aria-hidden="true">S</i><i aria-hidden="true">M</i><i aria-hidden="true">T</i><i aria-hidden="true">W</i><i aria-hidden="true">T</i><i aria-hidden="true">F</i><i aria-hidden="true">S</i>${'<b></b>'.repeat(first.getDay())}${Array.from({ length: days }, (_, i) => { const d = new Date(on.getFullYear(), on.getMonth(), i + 1), k = iso(d); return `<button type="button" data-day="${k}" tabindex="${k === iso(on) ? 0 : -1}" aria-label="${say(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}"${k === input.value ? ' aria-pressed="true"' : ''}${k === today ? ' aria-current="date"' : ''}>${i + 1}</button>`; }).join('')}</div>
      <div class="month-foot"><button type="button" data-clear>Clear</button><button type="button" data-day="${today}">Today</button></div>`;
    if (focus) menu.querySelector('.month-days [tabindex="0"]').focus();
  };
  const pop = attach(button, menu, { width: 320, onOpen: () => { on = input.value ? day(input.value) : new Date(); draw(); }, onClose: () => { if (menu.contains(document.activeElement)) button.focus(); } });
  const pick = (v) => { pop.close(); button.focus(); if (v !== input.value) { input.value = v; announce(input); } };
  let was = false;
  button.addEventListener('pointerdown', () => { was = pop.isOpen(); });
  button.addEventListener('click', () => { if (was || pop.isOpen()) pop.close(); else { pop.open(); menu.querySelector('.month-days [tabindex="0"]').focus(); } was = false; });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button'); e.preventDefault(); if (!b) return;
    if (b.dataset.day) pick(b.dataset.day); else if ('clear' in b.dataset) pick('');
    else { const go = b.dataset.go; on = new Date(on.getFullYear(), on.getMonth() + Number(go), 1); draw(); menu.querySelector(`[data-go="${go}"]`).focus(); }
  });
  menu.addEventListener('keydown', (e) => {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], m = { PageUp: -1, PageDown: 1 }[e.key];
    if (!e.target.closest('.month-days') || (!n && !m)) return;
    e.preventDefault();
    on = n ? new Date(on.getFullYear(), on.getMonth(), on.getDate() + n) : new Date(on.getFullYear(), on.getMonth() + m, Math.min(on.getDate(), 28));
    draw(true);
  });
  watch(input, () => { text.textContent = input.value ? say(day(input.value), { day: 'numeric', month: 'long', year: 'numeric' }) : 'Choose a date'; button.classList.toggle('blank', !input.value); mirror(); });
}
