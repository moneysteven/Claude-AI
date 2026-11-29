// Search-as-you-type suggestions under the stock search box.
// Searches the whole stock list (whatever tab or category is selected), best matches first,
// with the typed letters highlighted. Keyboard: Up/Down to move, Enter to pick, Esc to close.
// Accessible combobox pattern (role=combobox + listbox + aria-activedescendant).
// Animation: opacity/transform only; none with reduced motion.

const LIMIT = 6;
const STATUS = { in: 'In stock', low: 'Few left', out: 'Out of stock', ask: 'Ask us' };

export function initSuggest({ input, box, list, allBtn, items, norm, has, cover, money, reduce, onPick, onShowAll, prefix = 'sg', allText, photo }) {
  const d = document;
  let open = false;
  let active = -1;
  let shown = [];
  let queued = false;

  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('autocomplete', 'off');

  const words = (v) => norm(v).split(/[^a-z0-9-]+/).filter(Boolean);

  function rank(query) {
    const ws = words(query);
    if (!ws.length) return [];
    const q = norm(query).trim();
    return items
      .filter((it) => ws.every((w) => has(it.hay, w)))
      .map((it) => {
        const name = norm(it.item);
        const score = name.startsWith(q) ? 0 : name.split(/\s+/).some((w) => w.startsWith(ws[0])) ? 1 : name.includes(ws[0]) ? 2 : 3;
        return { it, score };
      })
      .sort((a, b) => a.score - b.score || (a.it.status === 'out') - (b.it.status === 'out') || a.it.item.localeCompare(b.it.item))
      .map((r) => r.it);
  }

  // item name with the typed words wrapped in <mark>, built without innerHTML
  function highlighted(text, query) {
    const lower = norm(text);
    const ranges = [];
    for (const w of words(query)) {
      for (const term of [w, w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : null]) {
        if (!term) continue;
        let i = lower.indexOf(term);
        while (i !== -1) { ranges.push([i, i + term.length]); i = lower.indexOf(term, i + term.length); }
      }
    }
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const r of ranges) { const last = merged[merged.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push([...r]); }
    const frag = d.createDocumentFragment();
    let pos = 0;
    for (const [a, b] of merged) {
      if (a > pos) frag.append(text.slice(pos, a));
      const m = d.createElement('mark');
      m.textContent = text.slice(a, b);
      frag.append(m);
      pos = b;
    }
    if (pos < text.length) frag.append(text.slice(pos));
    return frag;
  }

  function option(it, i, query) {
    const li = d.createElement('li');
    li.className = 'suggest__opt';
    li.id = `${prefix}-${it.id}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    li.dataset.i = String(i);
    li.style.setProperty('--i', String(i));
    const [color, , mod] = cover(it);
    const sw = d.createElement('span');
    const pic = photo ? photo(it) : null;
    sw.className = 'suggest__swatch' + (pic ? ' is-photo' : mod ? ' ' + mod : '');
    sw.style.setProperty('--cv', color);
    sw.setAttribute('aria-hidden', 'true');
    if (pic) {
      const img = d.createElement('img');
      img.src = pic;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => { img.remove(); sw.className = 'suggest__swatch' + (mod ? ' ' + mod : ''); }, { once: true });
      sw.append(img);
    }
    const txt = d.createElement('span');
    txt.className = 'suggest__txt';
    const name = d.createElement('span');
    name.className = 'suggest__name';
    name.append(highlighted(it.item, query));
    const meta = d.createElement('span');
    meta.className = 'suggest__meta';
    meta.textContent = `${it.level} · ${it.category}`;
    txt.append(name, meta);
    const side = d.createElement('span');
    side.className = 'suggest__side';
    const st = d.createElement('span');
    st.className = `suggest__status is-${it.status}`;
    st.textContent = STATUS[it.status] || '';
    side.append(st);
    if (typeof it.price === 'number' && it.price > 0 && money) {
      const pr = d.createElement('span');
      pr.className = 'suggest__price';
      pr.textContent = money(it.price);
      side.append(pr);
    }
    li.append(sw, txt, side);
    return li;
  }

  function setActive(i) {
    const opts = list.children;
    if (active >= 0 && opts[active]) opts[active].setAttribute('aria-selected', 'false');
    active = i;
    if (active >= 0 && opts[active]) {
      opts[active].setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', opts[active].id);
      opts[active].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function show() {
    if (open) return;
    open = true;
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (reduce) box.classList.add('is-open');
    else requestAnimationFrame(() => requestAnimationFrame(() => open && box.classList.add('is-open')));
  }
  function hide() {
    if (!open) return;
    open = false;
    setActive(-1);
    input.setAttribute('aria-expanded', 'false');
    box.classList.remove('is-open');
    if (reduce) box.hidden = true;
  }
  box.addEventListener('transitionend', (e) => { if (e.target === box && !open) box.hidden = true; });

  function update() {
    const query = input.value;
    if (!words(query).length || d.activeElement !== input) { hide(); return; }
    const all = rank(query);
    shown = all.slice(0, LIMIT);
    const prevId = active >= 0 && list.children[active] ? list.children[active].id : '';
    list.replaceChildren(...(shown.length ? shown.map((it, i) => option(it, i, query)) : [emptyRow(query)]));
    allBtn.hidden = all.length <= shown.length || !all.length;
    allBtn.textContent = allText ? allText(all.length) : `Show all ${all.length} matches in the list`;
    active = -1;
    if (prevId) { const k = shown.findIndex((it) => `${prefix}-${it.id}` === prevId); if (k >= 0) setActive(k); }
    show();
  }
  function emptyRow(query) {
    const li = d.createElement('li');
    li.className = 'suggest__empty';
    li.setAttribute('role', 'option');
    li.setAttribute('aria-disabled', 'true');
    li.textContent = `Nothing in the stock list matches “${query.trim().slice(0, 40)}”. Try another word, or call us.`;
    return li;
  }
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  };

  function pick(i) {
    const it = shown[i];
    if (!it) return;
    hide();
    onPick(it);
  }

  input.addEventListener('input', schedule);
  input.addEventListener('focus', () => { if (words(input.value).length) schedule(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) { update(); return; }
      if (shown.length) setActive(active < shown.length - 1 ? active + 1 : 0);
    } else if (e.key === 'ArrowUp') {
      if (!open || !shown.length) return;
      e.preventDefault();
      setActive(active > 0 ? active - 1 : shown.length - 1);
    } else if (e.key === 'Enter' && open && active >= 0) {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      hide();
    }
  });
  // keep focus in the box while choosing with a mouse or finger
  box.addEventListener('pointerdown', (e) => { if (e.target.closest('.suggest__opt, .suggest__all')) e.preventDefault(); });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('.suggest__opt');
    if (li) pick(Number(li.dataset.i));
  });
  list.addEventListener('pointermove', (e) => {
    const li = e.target.closest('.suggest__opt');
    if (li && Number(li.dataset.i) !== active) setActive(Number(li.dataset.i));
  });
  allBtn.addEventListener('click', () => { hide(); onShowAll(); });
  input.addEventListener('blur', () => hide());
}
