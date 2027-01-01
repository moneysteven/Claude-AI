/* Dashboard pieces: messages, confirm box, switches, drag to reorder. */
import { code, dial, esc } from '../../assets/js/core/format.js';
import { toggle } from '../../assets/js/ui/form.js';
import { icon } from '../../assets/js/ui/icon.js';
import { calm, curve } from '../../assets/js/ui/motion.js';

export { code, esc, icon, toggle };
/* Every status is a word with an icon; the colour only backs it up. */
const LOOK = { received: ['wait', 'clock'], confirmed: ['good', 'check'], paid: ['good', 'check'], preparing: ['', 'clock'], sent: ['', 'out'], completed: ['good', 'check'], cancelled: ['bad', 'ban'], contacted: ['', 'message'], quoted: ['wait', 'clock'], accepted: ['good', 'check'], declined: ['bad', 'ban'], available: ['', 'check'], made: ['wait', 'clock'], soldout: ['bad', 'ban'], published: ['', 'check'], hidden: ['hidden', 'unseen'] };
export const tag = (id, text) => `<span class="tag ${LOOK[id]?.[0] ?? ''}">${icon(LOOK[id]?.[1] ?? 'dots')}${esc(text)}</span>`;
export const go = (path) => { location.hash = `#/${path}`; };
export const to = (path) => `owner/#/${path}`;
export const uid = () => crypto.randomUUID().slice(0, 8);
export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || uid();

/* One message at a time: a banner under the header, never over it. */
let timer;
const phone = matchMedia('(max-width: 767px)');
/* The last change that can still be undone. The More menu offers it too. */
export const latest = { undo: null };
export function toast(text, { undo, link, long, bad } = {}) {
  const box = document.querySelector('#toast');
  clearTimeout(timer);
  if (!link) latest.undo = undo || null;
  box.innerHTML = `<div class="banner glass${bad ? ' bad' : ''}"${bad ? ' role="alert"' : ''}><i class="disc">${icon(bad ? 'info' : link ? 'bell' : 'check')}</i><span>${esc(text)}</span>${undo ? '<button type="button">Undo</button>' : ''}${link ? `<a href="${to(link)}">Open</a>` : ''}</div>`;
  const el = box.firstElementChild, end = () => { clearTimeout(timer); el.remove(); };
  el.querySelector('button')?.addEventListener('click', async () => { end(); try { await undo(); toast('Undone'); } catch (err) { toast(err.message, { bad: true }); } });
  el.querySelector('a')?.addEventListener('click', end);
  if (!calm()) el.animate([{ opacity: 0, transform: 'translateY(-18px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: curve.out });
  timer = setTimeout(end, phone.matches ? (long ? 5000 : 3000) : undo || link || long ? 9000 : 3500);
}
export const attempt = async (task) => { try { return await task(); } catch (err) { toast(err.message, { long: true, bad: true }); return undefined; } };

export function ask(title, text, yes = 'Delete') {
  return new Promise((done) => {
    document.body.insertAdjacentHTML('beforeend', `<dialog class="ask" aria-labelledby="ask-t"><h2 id="ask-t">${esc(title)}</h2><p>${esc(text)}</p><div class="btn-row"><button class="btn clear" value="no">Cancel</button><button class="btn" value="yes">${esc(yes)}</button></div></dialog>`);
    const d = document.body.lastElementChild;
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) d.close(b.value); else if (e.target === d) d.close('no'); });
    d.addEventListener('close', () => { done(d.returnValue === 'yes'); d.remove(); });
    d.showModal();
  });
}

/* An iOS-style group: a small title, a card, and a line under it when needed. */
export const group = (title, body, foot = '') => `<section class="set"><h2>${title}</h2>${body}${foot ? `<p class="soft">${foot}</p>` : ''}</section>`;
export const chips = (name, options, chosen, multi = false) => `<div class="checks">${options.map(([v, t, n]) => `<label class="chip"><input type="${multi ? 'checkbox' : 'radio'}" name="${name}" value="${esc(v)}"${(multi ? chosen.includes(v) : chosen === v) ? ' checked' : ''}>${esc(t)}${n ? `<b>${n}</b>` : ''}</label>`).join('')}</div>`;
export const head = (title, { back, sub = '', action = '', isCode } = {}) => `<header class="top">${back ? `<a class="round glass" href="${to(back[0])}" aria-label="Back to ${esc(back[1])}">${icon('left')}</a>` : ''}<div><h1 tabindex="-1">${isCode ? code(title) : esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${action ? `<div class="top-act">${action}</div>` : ''}</header>`;
export const empty = (title, text, action = '') => `<div class="none card-glass"><h2>${esc(title)}</h2><p>${esc(text)}</p>${action}</div>`;
export const when = (d) => {
  const t = new Date(d), now = new Date(), same = (a, b) => a.toDateString() === b.toDateString(), clock = t.toLocaleTimeString('en-JM', { hour: 'numeric', minute: '2-digit' });
  if (same(t, now)) return `Today, ${clock}`;
  if (same(t, new Date(now - 864e5))) return `Yesterday, ${clock}`;
  return `${t.toLocaleDateString('en-JM', { day: 'numeric', month: 'short', ...(t.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) })}, ${clock}`;
};
export const reach = (c, text) => {
  if (!c.phone) return '';
  const tel = dial(c.phone), q = encodeURIComponent(text);
  return `<div class="reach"><a class="btn clear" href="tel:${tel}">${icon('phone')}Call</a><a class="btn clear" href="sms:${tel}?&body=${q}">${icon('message')}Text</a>${c.email ? `<a class="btn clear" href="mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent('PRSamuels Designz')}&body=${q}">${icon('mail')}Email</a>` : ''}</div>`;
};
export const grip = (label) => `<button class="grip" type="button" data-grip aria-label="Move ${esc(label)}. Use the up and down arrow keys.">${icon('grip')}</button>`;

/* Drag by the grip, or press the arrow keys on it. Calls done(ids) at the end. */
export function sortable(box, done) {
  const ids = () => [...box.children].map((n) => n.dataset.id);
  const slide = (node, move) => {
    const was = node.getBoundingClientRect().top; move();
    const d = was - node.getBoundingClientRect().top;
    if (d && !calm()) node.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: curve.out });
  };
  /* A grid of cards (.prints) moves both ways; a list only up and down. */
  const grid = () => box.classList.contains('prints');
  const slideAll = (held, go_) => {
    const was = new Map([...box.children].map((n) => [n, [n.offsetLeft, n.offsetTop]])); go_();
    if (!calm()) was.forEach(([x, y], n) => { const dx = x - n.offsetLeft, dy = y - n.offsetTop; if (n !== held && (dx || dy)) n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: curve.out }); });
  };
  box.addEventListener('keydown', (e) => {
    const g = e.target.closest('[data-grip]'), row = g?.closest('[data-id]');
    if (!row || row.parentElement !== box || !/^Arrow/.test(e.key)) return;
    e.preventDefault();
    const back = /Up|Left/.test(e.key), all = [...box.children], across = grid() && /Up|Down/.test(e.key) ? getComputedStyle(box).gridTemplateColumns.split(' ').length : 1;
    const other = all[all.indexOf(row) + (back ? -across : across)];
    if (!other) return;
    slideAll(null, () => (back ? other.before(row) : other.after(row)));
    g.focus(); done(ids());
  });
  box.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-grip]'), row = g?.closest('[data-id]');
    if (!row || row.parentElement !== box || e.button) return;
    e.preventDefault();
    const start = ids().join(), hold = e.clientY - row.getBoundingClientRect().top, side = e.clientX - row.getBoundingClientRect().left;
    let y = e.clientY, x = e.clientX, on = true;
    g.setPointerCapture(e.pointerId); row.classList.add('lifted');
    const tick = () => {
      if (!on) return;
      if (y < 110) scrollBy(0, -9); else if (y > innerHeight - 120) scrollBy(0, 9);
      if (grid()) {
        const r = box.getBoundingClientRect(), left = x - side - r.left, top = y - hold - r.top, cx = left + row.offsetWidth / 2, cy = top + row.offsetHeight / 2;
        const n = [...box.children].find((c) => c !== row && cx >= c.offsetLeft && cx <= c.offsetLeft + c.offsetWidth && cy >= c.offsetTop && cy <= c.offsetTop + c.offsetHeight);
        if (n) slideAll(row, () => (row.compareDocumentPosition(n) & 4 ? n.after(row) : n.before(row)));
        row.style.transform = `translate(${left - row.offsetLeft}px, ${top - row.offsetTop}px) scale(1.04)`;
        requestAnimationFrame(tick); return;
      }
      row.style.transform = '';
      const mid = y - hold + row.offsetHeight / 2;
      for (const n of box.children) {
        if (n === row) continue;
        const r = n.getBoundingClientRect(), c = r.top + r.height / 2, after = row.compareDocumentPosition(n) & 4;
        if (after ? mid > c : mid < c) { slide(n, () => (after ? n.after(row) : n.before(row))); if (!after) break; }
      }
      row.style.transform = `translateY(${y - hold - row.getBoundingClientRect().top}px) scale(1.015)`;
      requestAnimationFrame(tick);
    };
    const move = (ev) => { y = ev.clientY; x = ev.clientX; };
    const end = () => {
      on = false; row.classList.remove('lifted'); const t = row.style.transform; row.style.transform = '';
      if (!calm()) row.animate([{ transform: t }, { transform: 'none' }], { duration: 300, easing: curve.out });
      ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => g.removeEventListener(n, n === 'pointermove' ? move : end));
      if (ids().join() !== start) done(ids());
    };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    tick();
  });
}
/* Puts the shown rows in a new order without disturbing the ones a filter hides. */
export function reorder(all, ids) {
  const shown = new Set(ids), queue = ids.map((id) => all.find((r) => r.id === id));
  return all.map((r) => (shown.has(r.id) ? queue.shift() : r));
}

/* Remove a customer's personal details, or the whole record. Neither can be undone. */
export const personal = (r, what) => `<section class="card-glass stack"><h2>Customer's information</h2><p class="soft">${r.erasedAt ? `Personal details were removed ${when(r.erasedAt)}.` : `Use this when a customer asks you to remove their details, or when you no longer need them.${r.accepted ? ` They agreed to your terms ${when(r.accepted.at)}.` : ''}`}</p><div class="reach">${r.erasedAt ? '' : '<button class="btn clear" type="button" data-erase>Remove details</button>'}<button class="btn clear" type="button" data-destroy>${icon('trash')}Delete ${what}</button></div></section>`;
