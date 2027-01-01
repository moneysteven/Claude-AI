/* My classroom wall. Drag a chart, or select it and use the buttons or arrow
   keys. Only a text list can be copied: there is no picture export. */
import { canOrder, getBundles, getGrades, getProduct, getProducts, inStock, pic, placeOf, priceOf, subjectName } from '../core/catalog.js';
import { addToCart, getCart } from '../core/cart.js';
import { searchProducts } from '../core/search.js';
import { esc, money, plural } from '../core/format.js';
import { addGroup, hang, loadWall, onWall, saveWall, tidy, wallTotal } from '../core/wall.js';
import { sampleTag, whyNot } from '../ui/card.js';
import { flyToCart } from '../ui/fly.js';
import { arrive } from '../ui/arrive.js';
import { icon } from '../ui/icon.js';
import { calm, curve } from '../ui/motion.js';
import { setupSheet } from '../ui/sheet.js';
import { read, write } from '../core/storage.js';

const $ = (s) => document.querySelector(s);
const LONG = 17 / 11;

export default function wallPage() {
  const stage = $('.stage-wall'), scroller = $('.wall-scroll'), board = $('.board'), tools = $('.wall-tools'), note = $('.wall-note'), shelf = $('.shelf-list');
  let wall = loadWall(), before = null, picked = null, h = 200, drag = null, noteTimer, squelch = false;
  const pins = new Map(), strips = new Map();
  const spring = getComputedStyle(document.documentElement).getPropertyValue('--ease-spring').trim();
  /* On phones one header shows at a time, picked with the pills above the wall. */
  const phone = matchMedia('(max-width: 767px)'), tabs = $('.wall-tabs'), menu = setupSheet($('#wall-menu')), stripName = $('#strip-name');
  let open = null, full = 0;
  const current = () => wall.groups.find((g) => g.id === open) || wall.groups[0];
  const shown = () => (phone.matches ? [current()].filter(Boolean) : wall.groups);
  const across = () => (phone.matches ? 2 : wall.rows);
  const groupOf = (id) => wall.groups.find((g) => g.items.includes(id));

  /* ---------- Drawing ---------- */
  function pin(id) {
    if (pins.has(id)) return pins.get(id);
    const p = getProduct(id), li = document.createElement('li');
    li.className = `pin${p.wide ? ' wide' : ''}`; li.dataset.id = id;
    li.innerHTML = `<button type="button" class="tile" aria-pressed="false" aria-label="${esc(p.title)}, ${esc(placeOf(p))}. Use the arrow keys to move it."><span class="preview front"><img src="${esc(pic(p.previews.front))}" alt="" draggable="false"></span><i class="sheen"></i></button>`;
    pins.set(id, li); return li;
  }
  function strip(g) {
    if (strips.has(g.id)) return strips.get(g.id);
    const el = document.createElement('section');
    el.className = 'group'; el.dataset.group = g.id;
    el.innerHTML = '<div class="strip-head"><input maxlength="32" placeholder="Name this header" autocomplete="off" spellcheck="false"><button type="button" data-strip aria-label="Move or remove this header"></button></div><ul></ul>';
    el.querySelector('[data-strip]').innerHTML = icon('grip');
    strips.set(g.id, el); return el;
  }
  /* The biggest charts that fit. When even small ones do not, the wall scrolls. */
  function size() {
    if (phone.matches) {
      // Two charts always fill the width exactly, so nothing is cut off.
      full = stage.clientWidth - 32; h = (full - 14) / 2 * LONG;
      board.style.setProperty('--h', `${h}px`); board.style.setProperty('--full', `${full}px`); board.style.setProperty('--rows', wall.rows);
      return;
    }
    const room = scroller.clientWidth - 96, tall = scroller.clientHeight - 104;
    const most = Math.min(340, (tall - (wall.rows - 1) * 14) / wall.rows), least = Math.min(most, wall.rows === 1 ? 190 : 140);
    const wide = (x) => wall.groups.reduce((sum, g) => {
      let w = 0;
      for (let i = 0; i < Math.max(1, g.items.length); i += wall.rows) w += (g.items.slice(i, i + wall.rows).some((id) => getProduct(id).wide) ? x : x / LONG) + 12;
      return sum + Math.max(w, 60 + (g.title.length || 16) * 9.5) + 34;
    }, 0);
    h = most;
    while (h > least && wide(h) > room) h -= 3;
    board.style.setProperty('--h', `${Math.max(h, least)}px`); board.style.setProperty('--rows', wall.rows);
  }
  const places = () => new Map([...board.querySelectorAll('.pin, .strip-head')].map((n) => [n, [n.offsetLeft, n.offsetTop]]));

  /* from: where new charts start, as [chart id, screen box] */
  function paint({ from = new Map(), focus } = {}) {
    const was = places(), had = new Set(was.keys()), before_ = board.firstElementChild?.dataset.group;
    if (phone.matches) { const g = groupOf(drag?.id || picked); if (g) open = g.id; else open = current()?.id; }
    size();
    board.classList.toggle('line', phone.matches && wall.rows === 1);
    board.replaceChildren(...shown().map((g) => {
      const el = strip(g), input = el.querySelector('input'), ul = el.querySelector('ul');
      if (document.activeElement !== input) input.value = g.title;
      input.setAttribute('aria-label', `Header, ${plural(g.items.length, 'chart')} below`); input.size = Math.max(5, (g.title || input.placeholder).length);
      el.classList.toggle('bare', !g.items.length); el.classList.toggle('picked', picked === `g:${g.id}`);
      ul.replaceChildren(...g.items.map((id) => { const li = pin(id), out = !inStock(getProduct(id)); li.classList.toggle('out', out); li.classList.toggle('picked', picked === id); li.firstElementChild.setAttribute('aria-pressed', String(picked === id)); return li; }));
      return el;
    }));
    const empty = !wall.groups.length;
    stage.classList.toggle('empty', empty); $('.wall-start').hidden = !empty;
    pills();
    if (phone.matches && before_ && before_ !== open && !drag) { scroller.scrollLeft = 0; if (!calm()) board.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: curve.out }); } else if (!calm()) {
      const rect = board.getBoundingClientRect(); let i = 0;
      for (const n of board.querySelectorAll('.pin, .strip-head')) {
        if (drag?.li === n) continue;
        const start = from.get(n.dataset.id), a = was.get(n);
        if (start) {
          const k = start.height / n.offsetHeight, x = start.left - rect.left - n.offsetLeft, y = start.top - rect.top - n.offsetTop, delay = i++ * 60;
          n.animate([{ transform: `translate(${x}px, ${y}px) scale(${k})`, transformOrigin: '0 0', zIndex: 5 }, { transform: 'none', transformOrigin: '0 0', zIndex: 5 }], { duration: 760, delay, easing: curve.out, fill: 'backwards' });
          shine(n, delay + 520);
        } else if (a && (a[0] !== n.offsetLeft || a[1] !== n.offsetTop)) n.animate([{ transform: `translate(${a[0] - n.offsetLeft}px, ${a[1] - n.offsetTop}px)` }, { transform: 'none' }], { duration: 620, easing: spring || curve.out });
        else if (!had.has(n)) n.animate([{ opacity: 0, transform: 'translateY(-14px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: Math.min(i++, 12) * 45, easing: curve.out, fill: 'backwards' });
      }
    }
    if (focus) pins.get(focus)?.firstElementChild.focus({ preventScroll: true });
    count(); inspector(); shelfMarks();
  }
  function pills() {
    const now = current();
    tabs.hidden = !wall.groups.length;
    tabs.innerHTML = wall.groups.map((g) => `<button type="button" data-pill="${g.id}" aria-pressed="${g === now}">${esc(g.title || 'New header')}<b>${g.items.length}</b></button>`).join('');
    const on = tabs.querySelector('[aria-pressed="true"]');
    if (on && phone.matches) tabs.scrollTo({ left: on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  }
  function shine(li, delay = 0) {
    if (calm()) return;
    li.querySelector('.sheen')?.animate([{ transform: 'translateX(-130%) skewX(-18deg)', opacity: 1 }, { transform: 'translateX(230%) skewX(-18deg)', opacity: 1 }], { duration: 900, delay, easing: curve.soft });
  }

  /* Every change goes through here, so each one is saved and can be undone. */
  function change(fn, text, opts) {
    const old = structuredClone(wall);
    if (fn(wall) === false) return;
    tidy(wall); before = old; saveWall(wall); paint(opts); if (text) say(text, true);
  }
  function say(text, undo = false) {
    clearTimeout(noteTimer);
    note.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button" data-undo>Undo</button>' : ''}`; note.classList.add('on');
    noteTimer = setTimeout(() => note.classList.remove('on'), phone.matches ? 3000 : undo ? 7000 : 3500);
  }

  function count() {
    const ids = onWall(wall), cols = wall.groups.reduce((n, g) => n + Math.ceil(g.items.length / wall.rows), 0);
    // 11-inch charts with a 2-inch gap; wide labels take 17.
    const inches = wall.groups.reduce((n, g) => { for (let i = 0; i < g.items.length; i += wall.rows) n += g.items.slice(i, i + wall.rows).some((id) => getProduct(id).wide) ? 19 : 13; return n; }, 0) - 2;
    const shown = ids.filter((id) => getProduct(id).sample).length;
    $('[data-count]').textContent = plural(ids.length, 'chart') + (shown ? `, ${shown === ids.length ? (shown > 1 ? 'all samples' : 'a sample') : `${shown} not for sale`}` : '');
    $('[data-total]').textContent = money(wallTotal(wall));
    $('[data-span]').textContent = cols ? `fits a wall about ${Math.max(1, Math.round(inches / 12))} ${Math.round(inches / 12) <= 1 ? 'foot' : 'feet'} wide` : '';
    $('[data-buy]').disabled = !ids.some((id) => canOrder(getProduct(id)));
    document.querySelector('[data-can-undo]').disabled = !before;
    document.querySelectorAll('[data-needs]').forEach((b) => { b.disabled = !wall.groups.length; });
    document.querySelectorAll('[data-rows]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.rows) === wall.rows)));
  }

  /* ---------- The selected chart or header ---------- */
  function select(what) {
    picked = picked === what ? null : what; note.classList.remove('on');
    board.querySelectorAll('.pin').forEach((n) => { n.classList.toggle('picked', n.dataset.id === picked); n.firstElementChild.setAttribute('aria-pressed', String(n.dataset.id === picked)); });
    board.querySelectorAll('.group').forEach((n) => n.classList.toggle('picked', `g:${n.dataset.group}` === picked));
    inspector();
  }
  function inspector() {
    const g = picked?.startsWith('g:') && wall.groups.find((x) => `g:${x.id}` === picked), p = !g && picked && groupOf(picked) && getProduct(picked);
    if (!g && !p) { picked = null; tools.innerHTML = ''; tools.hidden = true; $('.wall-sum').hidden = false; return; }
    tools.hidden = false; $('.wall-sum').hidden = true;
    const at = g ? wall.groups.indexOf(g) : 0, home = p && groupOf(p.id);
    tools.innerHTML = `<div class="chosen"><strong>${esc(g ? g.title || 'New header' : p.title)}</strong>${p ? `<span>${sampleTag(p)} ${canOrder(p) ? money(priceOf(p)) : `${whyNot(p)}, so not in the total`}</span>` : ''}</div><div class="acts">
      <button class="round glass" type="button" data-act="left" aria-label="Move left"${g && !at ? ' disabled' : ''}>${icon('left')}</button><button class="round glass" type="button" data-act="right" aria-label="Move right"${g && at === wall.groups.length - 1 ? ' disabled' : ''}>${icon('right')}</button>
      ${p && wall.groups.length > 1 ? `<label class="under"><span class="sr-only">Hang it under</span><select data-act-under>${wall.groups.map((x) => `<option value="${x.id}"${x === home ? ' selected' : ''}>${esc(x.title || 'New header')}</option>`).join('')}</select></label>` : ''}
      ${p ? `<a class="btn clear" href="product.html?id=${encodeURIComponent(p.id)}">Details</a>` : ''}<button class="btn clear" type="button" data-act="off">${g ? 'Remove header' : `<span class="off-phone">Take down</span><span class="on-phone">${icon('trash')}<span class="sr-only">Take down</span></span>`}</button><button class="round glass" type="button" data-act="done" aria-label="Done">${icon('check')}</button></div>`;
  }
  /* One step along the wall, moving into the next header at the ends. */
  function step(id, by, keep) {
    change((w) => {
      const g = groupOf(id), i = g.items.indexOf(id), to = i + by, next = w.groups[w.groups.indexOf(g) + Math.sign(by)];
      if (to >= 0 && to < g.items.length) { g.items.splice(i, 1); g.items.splice(to, 0, id); return true; }
      if (!next) return false;
      g.items.splice(i, 1); if (by > 0) next.items.unshift(id); else next.items.push(id);
      return true;
    }, '', keep && { focus: id });
    if (pins.get(id)?.isConnected) { const n = pins.get(id); if (n.offsetLeft < scroller.scrollLeft || n.offsetLeft + n.offsetWidth > scroller.scrollLeft + scroller.clientWidth) scroller.scrollTo({ left: n.offsetLeft - scroller.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); }
  }
  const takeDown = (id) => { const g = groupOf(id); picked = null; change(() => { g.items = g.items.filter((x) => x !== id); }, `${getProduct(id).title} taken down`); };
  function act(what) {
    if (what === 'done') { select(picked); return; }
    const g = picked.startsWith('g:') && wall.groups.find((x) => `g:${x.id}` === picked);
    if (!g) { if (what === 'off') takeDown(picked); else step(picked, what === 'left' ? -1 : 1); return; }
    moveStrip(g, what);
  }
  function moveStrip(g, what) {
    const i = wall.groups.indexOf(g);
    if (what === 'off') { picked = null; change((w) => { w.groups.splice(i, 1); if (g.items.length) { const home = w.groups[i - 1] || w.groups[i] || addGroup(w); home.items.push(...g.items); } }, 'Header removed. Its charts moved along.'); } else change((w) => { w.groups.splice(i, 1); w.groups.splice(i + (what === 'left' ? -1 : 1), 0, g); });
  }
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const what = b.dataset.act; act(what); (tools.hidden ? scroller : tools.querySelector(`[data-act="${what}"]:not([disabled])`))?.focus({ preventScroll: true });
  });
  tools.addEventListener('change', (e) => { const id = picked; change((w) => { const g = groupOf(id); g.items = g.items.filter((x) => x !== id); w.groups.find((x) => x.id === e.target.value).items.push(id); }); });

  board.addEventListener('click', (e) => {
    if (squelch) return;
    const tile = e.target.closest('.tile'), head = e.target.closest('[data-strip]');
    if (tile) select(tile.parentElement.dataset.id); else if (head) select(`g:${head.closest('.group').dataset.group}`); else if (picked && !e.target.closest('input')) select(picked);
  });
  board.addEventListener('keydown', (e) => {
    if (e.target.matches('input')) { if (e.key === 'Enter') e.target.blur(); return; }
    const id = e.target.closest('.pin')?.dataset.id; if (!id) return;
    const by = (phone.matches ? { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 } : { ArrowLeft: -wall.rows, ArrowRight: wall.rows, ArrowUp: -1, ArrowDown: 1 })[e.key];
    if (by) { e.preventDefault(); const g = groupOf(id), i = g.items.indexOf(id), last = g.items.length - 1; step(id, Math.abs(by) > 1 && (i + by < 0 ? i > 0 : i + by > last && i < last) ? Math.sign(by) : by, true); }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); takeDown(id); board.querySelector('.tile')?.focus(); }
  });
  board.addEventListener('input', (e) => { const g = wall.groups.find((x) => x.id === e.target.closest('.group').dataset.group); g.title = e.target.value; g.auto = ''; e.target.size = Math.max(5, (g.title || e.target.placeholder).length); saveWall(wall); });
  board.addEventListener('change', () => paint());

  /* ---------- Dragging, from the wall or from the shelf ---------- */
  function lift(e, id, el) {
    const old = structuredClone(wall), box = el.getBoundingClientRect(), fresh = !groupOf(id);
    if (fresh && !hang(wall, id)) return;
    const ghost = document.createElement('div'), p = getProduct(id);
    ghost.className = `ghost${p.wide ? ' wide' : ''}`; ghost.innerHTML = `<img src="${esc(pic(p.previews.front))}" alt="">`;
    const tall = p.wide ? h / LONG : h, broad = p.wide ? h : h / LONG;
    ghost.style.cssText = `width:${broad}px;height:${tall}px`; document.body.append(ghost);
    drag = { id, ghost, old, li: pin(id), x: e.clientX, y: e.clientY, dx: fresh ? broad / 2 : Math.min(broad, (e.clientX - box.left) / box.width * broad), dy: fresh ? tall / 2 : Math.min(tall, (e.clientY - box.top) / box.height * tall), last: e.clientX, tilt: 0 };
    stage.classList.add('dragging'); stage.style.setProperty('--rx', '0deg'); stage.style.setProperty('--ry', '0deg');
    drag.li.classList.add('held'); picked = null; paint(); navigator.vibrate?.(8); follow();
  }
  /* Runs once a frame while a chart is held: it trails the pointer, leans into
     the movement, and the others make room. */
  function follow() {
    if (!drag) return;
    const d = drag, edge = scroller.getBoundingClientRect();
    d.tilt += ((d.x - d.last) * .9 - d.tilt) * .14; d.last = d.x;
    d.ghost.style.transform = `translate3d(${d.x - d.dx}px, ${d.y - d.dy}px, 0) rotate(${Math.max(-9, Math.min(9, d.tilt)).toFixed(2)}deg) scale(1.05)`;
    if (d.y > edge.top && d.y < edge.bottom) { if (d.x < edge.left + 50) scroller.scrollLeft -= 9; if (d.x > edge.right - 50) scroller.scrollLeft += 9; }
    let pill = null;
    if (phone.matches) {
      // Near the top or bottom of the screen, the page follows the chart.
      if (d.y < 130 && edge.top < 90) scrollBy(0, -8); else if (d.y > innerHeight - 190 && edge.bottom > innerHeight - 170) scrollBy(0, 8);
      pill = document.elementFromPoint(d.x, d.y)?.closest('[data-pill]');
      if (pill && pill.dataset.pill !== groupOf(d.id).id) { wall.groups.forEach((g) => { g.items = g.items.filter((n) => n !== d.id); if (g.id === pill.dataset.pill) g.items.push(d.id); }); paint(); }
    }
    const over = d.y > edge.top - (phone.matches ? 64 : 30) && d.y < edge.bottom + 10; d.ghost.classList.toggle('away', !over);
    if (over && d.y > edge.top - 30) place(d); d.over = over;
    d.frame = requestAnimationFrame(follow);
  }
  function place(d) {
    const r = board.getBoundingClientRect(), x = d.x - r.left - d.dx + d.ghost.offsetWidth / 2, y = d.y - r.top - d.dy + d.ghost.offsetHeight / 2;
    let el = null, near = Infinity;
    for (const s of board.children) { const l = s.offsetLeft, w = s.offsetWidth, off = x < l ? l - x : x > l + w ? x - l - w : 0; if (off < near) { near = off; el = s; } }
    const g = wall.groups.find((n) => n.id === el.dataset.group), n2 = across(), others = g.items.filter((n) => n !== d.id);
    // Which slot is nearest? Slots run down each column, then across.
    const ul = el.querySelector('ul'), slots = g.items.includes(d.id) ? g.items.length : g.items.length + 1, col = h / LONG + (phone.matches ? 14 : 12), row = h + 14, down = phone.matches && wall.rows === 2;
    let slot = 0; near = Infinity;
    for (let i = 0; i < slots; i++) {
      const n = pins.get(g.items[i]), cx = n?.isConnected ? n.offsetLeft + n.offsetWidth / 2 : ul.offsetLeft + col * ((down ? i % 2 : phone.matches ? i : Math.floor(i / n2)) + .5), cy = n?.isConnected ? n.offsetTop + n.offsetHeight / 2 : ul.offsetTop + row * ((down ? Math.floor(i / 2) : phone.matches ? 0 : i % n2) + .5), far = Math.hypot(cx - x, cy - y);
      if (far < near) { near = far; slot = i; }
    }
    others.splice(slot, 0, d.id);
    if (others.join() === g.items.join()) return;
    wall.groups.forEach((n) => { n.items = n.items.filter((i) => i !== d.id); }); g.items = others;
    paint();
  }
  function drop(cancel) {
    const d = drag; if (!d) return;
    cancelAnimationFrame(d.frame); drag = null; stage.classList.remove('dragging'); d.li.classList.remove('held');
    squelch = true; setTimeout(() => { squelch = false; }, 60);
    const box = d.ghost.getBoundingClientRect(), had = d.old.groups.some((g) => g.items.includes(d.id)); d.ghost.remove();
    if (cancel) { wall = d.old; paint(); return; }
    if (!d.over) { wall.groups.forEach((g) => { g.items = g.items.filter((i) => i !== d.id); }); if (!had) { wall = d.old; paint(); return; } }
    tidy(wall); before = d.old; saveWall(wall); paint({ from: new Map([[d.id, box]]) });
    if (!d.over) say(`${getProduct(d.id).title} taken down`, true); else if (!had) say(`${getProduct(d.id).title} is on your wall`, true);
  }
  /* A mouse lifts after a small move. A finger presses and holds, so swiping
     still scrolls the page and the wall. */
  function grab(root, find) {
    root.addEventListener('pointerdown', (e) => {
      const hit = !e.button && !drag && find(e.target); if (!hit) return;
      const touch = e.pointerType !== 'mouse', x0 = e.clientX, y0 = e.clientY; let hold = 0;
      const up = () => { if (!drag) lift({ clientX: x0, clientY: y0 }, hit.id, hit.el); };
      if (touch) hold = setTimeout(up, 260);
      const move = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        if (!drag) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > (touch ? 9 : 5)) { if (touch) { clearTimeout(hold); end(); } else up(); } if (!drag) return; }
        drag.x = ev.clientX; drag.y = ev.clientY;
      };
      const stop = (ev) => { if (drag) ev.preventDefault(); };
      const finish = (ev) => { if (ev.pointerId !== e.pointerId) return; clearTimeout(hold); end(); drop(ev.type === 'pointercancel'); };
      const esc_ = (ev) => { if (ev.key === 'Escape' && drag) { end(); drop(true); } };
      const end = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', finish); removeEventListener('pointercancel', finish); removeEventListener('touchmove', stop); removeEventListener('keydown', esc_); };
      addEventListener('pointermove', move); addEventListener('pointerup', finish); addEventListener('pointercancel', finish); addEventListener('touchmove', stop, { passive: false }); addEventListener('keydown', esc_);
    });
    root.addEventListener('contextmenu', (e) => { if (find(e.target)) e.preventDefault(); });
  }
  grab(board, (t) => { const el = t.closest('.tile'); return el && { id: el.parentElement.dataset.id, el }; });
  grab(shelf, (t) => { const el = t.closest('[data-hang]:not([aria-pressed="true"])'); return el && { id: el.dataset.hang, el: el.querySelector('img') }; });

  /* The wall turns a little with the pointer, for depth. */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stage.addEventListener('pointermove', (e) => { if (drag || calm()) return; const r = stage.getBoundingClientRect(); stage.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 5}deg`); stage.style.setProperty('--rx', `${(.5 - (e.clientY - r.top) / r.height) * 3.4}deg`); });
    stage.addEventListener('pointerleave', () => { stage.style.setProperty('--rx', '0deg'); stage.style.setProperty('--ry', '0deg'); });
  }

  /* ---------- The shelf of charts below ---------- */
  const look = { q: '', grade: '' };
  function stock() {
    const list = (look.q ? searchProducts(look.q) : getProducts()).filter((p) => inStock(p) && (!look.grade || (look.grade === 'other' ? !p.grades.length : p.grades.includes(look.grade))));
    const some = phone.matches && !look.all ? list.slice(0, 8) : list;
    $('[data-more-charts]').hidden = some.length === list.length;
    shelf.innerHTML = some.map((p) => `<li><button type="button" data-hang="${esc(p.id)}" aria-pressed="false"><span class="preview small${p.wide ? ' wide' : ''}"><img src="${esc(pic(p.previews.small))}" alt="" loading="lazy" draggable="false"></span><strong>${esc(p.title)}</strong><small>${sampleTag(p)} ${esc(subjectName(p) || placeOf(p))}</small><i>${icon('plus')}${icon('check')}</i></button></li>`).join('');
    $('.shelf-none').hidden = !!list.length; shelf.scrollLeft = 0; shelfMarks();
  }
  function shelfMarks() { const up = new Set(onWall(wall)); shelf.querySelectorAll('[data-hang]').forEach((b) => { b.setAttribute('aria-pressed', String(up.has(b.dataset.hang))); }); }
  function hangAll(ids, text, boxes = new Map()) {
    let n = 0;
    change((w) => { ids.forEach((id) => { if (hang(w, id)) { n++; if (n === 1) open = groupOf(id).id; } }); return n > 0; }, '', { from: boxes });
    if (n) say(text(n), true); else say('Those charts are already on your wall');
    return n;
  }
  shelf.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hang]'); if (!b || squelch) return;
    const id = b.dataset.hang;
    if (groupOf(id)) { takeDown(id); return; }
    hangAll([id], () => `${getProduct(id).title} is on your wall`, new Map([[id, b.querySelector('img').getBoundingClientRect()]]));
    const li = pins.get(id); scroller.scrollTo({ left: li.offsetLeft - scroller.clientWidth / 2 + li.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' });
  });
  $('.shelf input').addEventListener('input', (e) => { look.q = e.target.value.trim(); stock(); });
  $('.shelf select').innerHTML = `<option value="">All grades</option>${getGrades().map((g) => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}<option value="other">Posters and labels</option>`;
  $('.shelf select').addEventListener('change', (e) => { look.grade = e.target.value; stock(); });

  /* ---------- Starting points and the buttons ---------- */
  const mine = getCart().lines.flatMap((l) => (l.product.bundle ? getBundles().find((b) => `bundle:${b.id}` === l.id)?.products || [] : [l.id]));
  const starts = [...(mine.length ? [['cart', 'Use the charts in my cart']] : []), ...getGrades().filter((g) => getProducts().some((p) => p.grades.includes(g.id) && inStock(p))).map((g) => [g.id, g.name])];
  $('.wall-start div').innerHTML = starts.map(([id, name]) => `<button class="strip${id === 'cart' ? ' lead' : ''}" type="button" data-start="${esc(id)}">${esc(name)}</button>`).join('');
  document.querySelector('.wall-page').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.start) hangAll(b.dataset.start === 'cart' ? mine : getProducts().filter((p) => p.grades.includes(b.dataset.start)).slice(0, 12).map((p) => p.id), (n) => `${plural(n, 'chart')} on your wall`);
    if (b.dataset.rows) change((w) => { if (w.rows === Number(b.dataset.rows)) return false; w.rows = Number(b.dataset.rows); return true; });
    if (b.matches('[data-undo]')) { if (before) { [wall, before] = [before, null]; picked = null; saveWall(wall); paint(); say('Undone'); } }
    if (b.matches('[data-new-strip]')) { change((w) => { open = addGroup(w).id; }); if (phone.matches) { editStrip(); stripName.focus(); return; } const last = board.lastElementChild; scroller.scrollLeft = scroller.scrollWidth; last.querySelector('input').focus({ preventScroll: true }); }
    if (b.matches('[data-wall-menu]')) { editStrip(); menu.showModal(); }
    if (b.dataset.pill) { open = b.dataset.pill; picked = null; paint(); }
    if (b.dataset.stripAct) { const g = current(); if (b.dataset.stripAct === 'off') menu.close(); moveStrip(g, b.dataset.stripAct); editStrip(); }
    if (b.matches('[data-clear], [data-copy], [data-undo]')) menu.close();
    if (b.matches('[data-clear]')) { picked = null; change((w) => { w.groups = []; }, 'Wall cleared'); }
    if (b.matches('[data-more-charts]')) { look.all = true; stock(); shelf.children[8]?.firstElementChild.focus({ preventScroll: true }); }
    if (b.matches('[data-copy]')) {
      const text = wall.groups.map((g) => [g.title, ...g.items.map((id) => `- ${getProduct(id).title}`)].filter(Boolean).join('\n')).join('\n\n');
      try { await navigator.clipboard.writeText(`My classroom wall, from PRSamuels Designz\n\n${text}\n\nTotal: ${money(wallTotal(wall))}`); say('List copied'); } catch { say('Your browser did not allow copying'); }
    }
    if (b.matches('[data-buy]')) {
      const inCart = new Set(getCart().lines.map((l) => l.id)), ids = onWall(wall).filter((id) => canOrder(getProduct(id))), add = ids.filter((id) => !inCart.has(id)), had = ids.length - add.length;
      if (add.length) flyToCart(pins.get(add[0]).querySelector('img'));
      add.forEach((id) => addToCart(id));
      say(!add.length ? 'All of these are already in your cart' : `${plural(add.length, 'chart')} added to your cart${had ? `. ${had} already there` : ''}`);
      b.classList.add('added'); clearTimeout(b.timer); b.timer = setTimeout(() => b.classList.remove('added'), 1700);
    }
  });

  /* The header on show, edited from the menu. */
  function editStrip() {
    const g = current(), i = wall.groups.indexOf(g);
    $('.strip-edit').hidden = !g; if (!g) return;
    stripName.value = g.title; $('[data-strip-act="left"]').disabled = !i; $('[data-strip-act="right"]').disabled = i === wall.groups.length - 1;
  }
  stripName.addEventListener('input', () => { const g = current(); g.title = stripName.value; g.auto = ''; saveWall(wall); pills(); });
  stripName.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); menu.close(); } });
  phone.addEventListener('change', () => paint());

  stock(); arrive(shelf.children); arrive($('.wall-start div').children);
  const add = new URLSearchParams(location.search).get('add');
  if (add) { history.replaceState(null, '', 'wall.html'); const p = getProduct(add); if (p && groupOf(add)) say(`${p.title} is already on your wall`); else if (hang(wall, add)) { saveWall(wall); say(`${p.title} is on your wall`); } }
  paint();
  if (add && pins.get(add)) { const li = pins.get(add); scroller.scrollLeft = li.offsetLeft - scroller.clientWidth / 2; shine(li, 700); }
  if (phone.matches && wall.groups.length && !read('wall-tip')) { write('wall-tip', 1); setTimeout(() => say('Press and hold a chart to move it'), add ? 3400 : 900); }
  let last = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== last) { last = innerWidth; paint(); } });
}
