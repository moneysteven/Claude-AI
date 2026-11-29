// "In Stock": a searchable card-catalogue of what the shop carries, plus a per-visitor
// "My Booklist" that parents fill while browsing and then email or copy for the shop.
// Data: src/data/possessions-inventory.json (embedded at build, so the page also works
// from disk). Every item and category carries "confidence" and "source".
//
// Live view shows only confirmed, non-sample items. Add ?review=1 to the address to see
// everything (likely / unverified items, samples, owner-to-confirm notes), clearly marked,
// so the owner can check the list. Nothing from review mode is put in the live page.
// No timers for motion: rendering is batched with requestAnimationFrame, feedback uses WAAPI.
import { initSuggest } from './suggest.js';

const SVG = 'http://www.w3.org/2000/svg';
const STATUS = { in: 'In stock', low: 'Few left', out: 'Out of stock', ask: 'Ask us' };
const RANK = { in: 0, low: 1, ask: 2, out: 3 };
// used only if the data has no category list
const CATS = [
  ['School Textbooks', 'Textbooks'],
  ['Workbooks', 'Workbooks'],
  ['Stationery', 'Stationery'],
  ['Gifts', 'Gifts'],
];
const ALL = 'All levels';
const CAP = 24; // cards shown before "Show all"
const KEY = 'pbs-booklist';
const SHOP_EMAIL = 'possessionsbookshop@gmail.com';
const PHONE = ['(876) 918-1433', '+18769181433'];
// WhatsApp, digits only (confirmed by the shop's family). Set to '' to remove every WhatsApp button.
const WHATSAPP = '16582130349';

// J$1,250.00 (amounts arrive as cents; only when the ordering system serves the page)
const fmtMoney = (c) => 'J$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Illustrated cover colour and icon: by subject for books, by category otherwise.
const SUBJECT_COVER = {
  Mathematics: ['#1f4d38', 'sub-math'],
  English: ['#5d1b20', 'sub-english'],
  'English Literature': ['#5a1a1f', 'book'],
  Science: ['#1d4a4c', 'sub-science'],
  'Social Studies': ['#24344a', 'sub-social'],
  Business: ['#6a2817', 'sub-business'],
  'Mixed subjects': ['#4e1c10', 'sub-mixed'],
  Languages: ['#24344a', 'sub-english'],
  History: ['#40170d', 'sub-social'],
  Geography: ['#1a4431', 'sub-social'],
  Reading: ['#6a2817', 'book'],
};
const CATEGORY_COVER = {
  'School Textbooks': ['#4e1c10', 'book'],
  Workbooks: ['#2b5a43', 'workbook'],
  'Literature & Set Texts': ['#5a1a1f', 'book'],
  'Dictionaries & Atlases': ['#24344a', 'book'],
};
// things that aren't books get a flat cream "object tag" instead of a book cover
const OBJECTS = new Set(['Stationery', 'Art & Craft Supplies', 'Gifts', 'Office Supplies', 'School Bags & Accessories', 'Toys & Games', 'Electronics', 'Uniforms']);
const OBJECT_ICON = { Stationery: 'pencil', 'Art & Craft Supplies': 'brush', Gifts: 'gift', 'Office Supplies': 'pencil', 'School Bags & Accessories': 'gift', 'Toys & Games': 'gift', Electronics: 'pencil', Uniforms: 'gift' };
const catInfo = new Map(); // filled from data.categories
const coverFor = (it) => {
  if (OBJECTS.has(it.category)) return ['#f1e6cc', OBJECT_ICON[it.category] || (catInfo.get(it.category) || {}).icon || 'gift', 'is-tag'];
  const c = catInfo.get(it.category);
  return SUBJECT_COVER[it.subject] || CATEGORY_COVER[it.category] || (c ? [c.color, c.icon === 'workbook' ? 'workbook' : 'book'] : ['#4e1c10', 'book']);
};

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[–—]/g, '-');
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// "maths" should find "Mathematics", "books" should find "book"
const has = (hay, word) => hay.includes(word) || (word.length > 3 && word.endsWith('s') && hay.includes(word.slice(0, -1)));
const levelParts = (l) => {
  const m = /^(.*?)\s*\((.*)\)$/.exec(l);
  return m ? [m[1], m[2]] : [l, ''];
};
const shortLevel = (l) => {
  if (/csec/i.test(l)) return 'CSEC';
  if (/cape/i.test(l)) return 'CAPE';
  const m = /(\d+)\s*[–-]\s*(\d+)/.exec(l);
  if (m) return `${m[1]}–${m[2]}`;
  return l === ALL ? 'ALL' : l.slice(0, 6).toUpperCase();
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function icon(name, size) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('width', size);
  s.setAttribute('height', size);
  s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(SVG, 'use');
  u.setAttribute('href', '#i-' + name);
  s.appendChild(u);
  return s;
}
// "Ask if it's in": call, WhatsApp, email, with the item already written in
const askMessage = (what) => `Hello Possessions Book Store,\n\nDo you have ${what}?\n\nThank you.`;
function askLinks(what) {
  const msg = askMessage(what);
  const links = [{ cls: 'call', icon: 'phone', text: `Call ${PHONE[0]}`, href: `tel:${PHONE[1]}` }];
  if (WHATSAPP) links.push({ cls: 'wa', icon: 'whatsapp', text: 'WhatsApp us', href: `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, ext: true });
  links.push({ cls: 'mail', icon: 'mail', text: 'Email us', href: `mailto:${SHOP_EMAIL}?subject=${encodeURIComponent(`Do you have ${what}?`)}&body=${encodeURIComponent(msg)}` });
  return links.map((l) => {
    const a = el('a', `ask-link ask-link--${l.cls}`);
    a.href = l.href;
    if (l.ext) { a.target = '_blank'; a.rel = 'noopener'; }
    a.append(icon(l.icon, 18), el('span', null, l.text));
    return a;
  });
}

export function initStock({ reduce = false, html = document.documentElement } = {}) {
  const d = document;
  const $ = (id) => d.getElementById(id);
  const root = $('in-stock');
  const src = $('stock-data');
  if (!root || !src) return;
  let data;
  try {
    data = JSON.parse(src.textContent);
  } catch (e) {
    return;
  }

  // ---- live or review?
  const REVIEW = new URLSearchParams(location.search).get('review') === '1';
  if (REVIEW) html.classList.add('is-review');
  const conf = (x) => x.confidence || 'confirmed';
  const isLive = (x) => conf(x) === 'confirmed' && !x.sample;
  const visible = (x) => REVIEW || isLive(x);
  const sources = data.sources || {};

  const catDefs = (data.categories && data.categories.length ? data.categories : CATS.map(([label, short]) => ({ label, short, confidence: 'confirmed' })));
  catDefs.forEach((c) => catInfo.set(c.label, c));
  const catRank = new Map(catDefs.map((c, i) => [c.label, i]));

  const items = (data.items || []).filter(visible).map((it, i) => {
    const c = catInfo.get(it.category) || {};
    const digits = String(it.isbn || '').replace(/[^0-9xX ]/g, '');
    return {
      ...it,
      i,
      id: it.id || slug(`${it.item}-${it.level}`),
      status: STATUS[it.status] ? it.status : 'ask',
      hay: norm([it.item, it.author, it.isbn, digits, digits.replace(/\s+/g, ''), it.category, c.short, it.subject, it.level, /csec/i.test(it.level) ? 'cxc' : ''].join(' ')),
    };
  });
  const byId = new Map(items.map((it) => [it.id, it]));
  // categories: live shows confirmed ones that have live items; review shows all
  const cats = catDefs.filter((c) => REVIEW || (conf(c).startsWith('confirmed') && items.some((it) => it.category === c.label)));
  const levels = (data.levels && data.levels.length ? data.levels : [...new Set(items.map((it) => it.level))]).filter((l) => l !== ALL);
  const unconfirmed = (it) => !isLive(it);
  const reviewTag = (x) => (x.sample ? 'Sample' : conf(x) === 'likely' ? (/cac-2017/.test(x.source) ? 'Likely: 2017 source' : /obs-2023/.test(x.source) ? 'Likely: photo' : 'Likely') : 'Owner to confirm');

  // the demo notice is for review mode only
  root.querySelectorAll('[data-sample-only]').forEach((n) => { if (!REVIEW) n.remove(); });

  const form = root.querySelector('.stock__tools');
  const q = $('stock-q');
  const sortSel = $('stock-sort');
  const avail = $('stock-avail');
  const list = $('stock-list');
  const ledger = $('stock-count');
  const empty = $('stock-empty');
  const more = $('stock-more');

  const state = { cat: '', level: '', words: [], avail: false, sort: 'shelf', all: false, toConfirm: false };

  // every control counts what it would show given the *other* active filters
  const matches = (it, skip) =>
    (skip === 'cat' || !state.cat || it.category === state.cat) &&
    (skip === 'level' || !state.level || it.level === state.level || it.level === ALL) &&
    (!state.avail || it.status !== 'out') &&
    (!state.toConfirm || unconfirmed(it)) &&
    state.words.every((wd) => has(it.hay, wd));

  // ---- controls built from the data
  const chipEls = [['', 'All'], ...cats.map((c) => [c.label, c.short || c.label])].map(([value, label]) => {
    const b = el('button', 'chip');
    b.type = 'button';
    b.dataset.cat = value;
    b.setAttribute('aria-pressed', String(value === ''));
    const c = catInfo.get(value);
    if (REVIEW && c && !conf(c).startsWith('confirmed')) b.classList.add('is-unconfirmed');
    const n = el('span', 'chip__n', '0');
    n.setAttribute('aria-hidden', 'true');
    b.append(el('span', null, label), n);
    $('stock-cats').appendChild(b);
    return b;
  });
  const tabEls = [['', 'All levels', ''], ...levels.map((l) => [l, ...levelParts(l)])].map(([value, title, sub]) => {
    const b = el('button', 'tab');
    b.type = 'button';
    b.dataset.level = value;
    b.setAttribute('aria-pressed', String(value === ''));
    // word joiner after dashes so "Grades 7–9" never breaks as "7–" / "9"
    b.append(el('span', 'tab__t', title.replace(/[–-]/g, '$&⁠')));
    if (sub) b.append(el('span', 'tab__s', sub));
    b.append(el('span', 'tab__n', ''));
    $('stock-levels').appendChild(b);
    return b;
  });

  // a longer search hint where it fits, the short one on small screens (never cut off)
  const hintLong = 'Search titles, authors, subjects or supplies';
  const hintShort = q.placeholder;
  const fitHint = () => {
    const cs = getComputedStyle(q);
    const ctx = d.createElement('canvas').getContext('2d');
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const room = q.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    q.placeholder = ctx.measureText(hintLong).width + 4 < room ? hintLong : hintShort;
  };
  fitHint();
  addEventListener('resize', () => requestAnimationFrame(fitHint), { passive: true });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitHint);

  // ---- booklist (kept in this browser only)
  const picked = new Set();
  try {
    (JSON.parse(localStorage.getItem(KEY)) || []).forEach((id) => byId.has(id) && picked.add(id));
  } catch (e) {
    /* storage blocked: the list still works for this visit */
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...picked]));
    } catch (e) {
      /* ignore */
    }
  };

  // ---- cards
  // cover photo: only a checked ("exact") cover on live; review may also show unchecked editions
  const coverSrc = (it) => (it.image && (it.image_match === 'exact' || (REVIEW && it.image_match === 'edition-unverified')) ? it.image : null);
  function bookCover(it) {
    const [cv, ic, mod] = coverFor(it);
    const book = el('span', 'ccard__book' + (mod ? ' ' + mod : ''));
    book.style.setProperty('--cv', cv);
    book.append(icon(ic, 26), el('b', null, shortLevel(it.level)));
    return book;
  }
  // matched words get a soft gold underline in the title
  function markedTitle(text) {
    const h = el('h4', 'ccard__title');
    const low = norm(text);
    if (!state.words.length || state.picked || low.length !== text.length) { h.textContent = text; return h; }
    const marks = new Array(text.length).fill(false);
    state.words.forEach((w) => {
      const stem = w.length > 3 && w.endsWith('s') && !low.includes(w) ? w.slice(0, -1) : w;
      for (let at = low.indexOf(stem); at !== -1; at = low.indexOf(stem, at + stem.length)) marks.fill(true, at, at + stem.length);
    });
    let k = 0;
    while (k < text.length) {
      const on = marks[k];
      let j = k;
      while (j < text.length && marks[j] === on) j++;
      const part = text.slice(k, j);
      h.append(on ? el('mark', 'hit', part) : d.createTextNode(part));
      k = j;
    }
    return h;
  }
  function card(it, n) {
    const li = el('li', 'ccard');
    li.dataset.status = it.status;
    li.dataset.id = it.id;
    li.style.setProperty('--n', String(Math.min(n, 10)));
    if (REVIEW && unconfirmed(it)) li.classList.add('is-unconfirmed');

    const cover = el('div', 'ccard__cover');
    cover.setAttribute('aria-hidden', 'true');
    const pic = coverSrc(it);
    if (pic) {
      const frame = el('span', 'ccard__photo');
      const img = el('img');
      img.src = pic;
      img.alt = it.item;
      img.width = 58;
      img.height = 80;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => frame.replaceWith(bookCover(it)), { once: true });
      frame.append(img);
      cover.append(frame);
    } else {
      cover.append(bookCover(it));
    }

    const head = el('div', 'ccard__head');
    head.append(el('span', 'ccard__cat', (catInfo.get(it.category) || {}).short || it.category));
    if (REVIEW && unconfirmed(it)) head.append(el('span', 'ccard__tag', reviewTag(it)));

    const status = el('p', 'ccard__status');
    status.append(el('i'), d.createTextNode(STATUS[it.status]));
    const add = el('button', 'ccard__add');
    add.type = 'button';
    add.dataset.id = it.id;
    add.setAttribute('aria-pressed', String(picked.has(it.id)));
    const off = el('span', 'is-off');
    off.append(icon('plus', 14), d.createTextNode('Add to list'));
    const on = el('span', 'is-on');
    on.append(icon('check', 14), d.createTextNode('On my list'));
    // spoken name starts with the visible words, then says which item
    add.append(off, on, el('span', 'sr-only', `: ${it.item}, ${it.level}`));
    const ask = el('button', 'ccard__ask');
    ask.type = 'button';
    ask.dataset.id = it.id;
    ask.setAttribute('aria-haspopup', 'dialog');
    ask.append(icon('ask', 14), d.createTextNode('Ask if it’s in'), el('span', 'sr-only', `: ${it.item}, ${it.level}`));
    const acts = el('div', 'ccard__acts');
    acts.append(ask, add);

    const left = el('div', 'ccard__stat');
    left.append(status);
    if (REVIEW && pic && it.image_match === 'edition-unverified') left.append(el('span', 'ccard__note', 'Cover: edition not checked'));
    const foot = el('div', 'ccard__foot');
    foot.append(left, acts);
    // every card has a price line; until the shop sets prices it says so plainly
    const priced = typeof it.price === 'number' && it.price > 0;
    const price = el('p', 'ccard__price' + (priced ? '' : ' is-soon'), priced ? fmtMoney(it.price) : 'Price coming soon');
    if (priced && it.price_sample) price.append(el('small', null, 'Demo price'));

    const body = el('div', 'ccard__body');
    // word joiner after dashes so "(Ages 3–5)" never breaks as "3–" / "5)"
    const meta = el('p', 'ccard__meta', `${it.author ? it.author + ' · ' : ''}${it.subject} · ${it.level.replace(/[–-]/g, '$&⁠')}`);
    body.append(head, markedTitle(it.item), meta, price);
    if (REVIEW) {
      const keys = String(it.source || '').split(';').filter((k) => sources[k]);
      if (keys.length) {
        const line = el('p', 'ccard__src', 'Source: ');
        keys.forEach((k, j) => {
          if (j) line.append(d.createTextNode(' · '));
          const s = sources[k];
          if (s.url) {
            const a = el('a', null, s.label);
            a.href = s.url;
            a.target = '_blank';
            a.rel = 'noopener';
            line.append(a);
          } else line.append(d.createTextNode(s.label));
        });
        body.append(line);
      }
    }
    body.append(foot);
    li.append(cover, body);
    return li;
  }

  const sorter = () =>
    state.sort === 'az'
      ? (a, b) => a.item.localeCompare(b.item) || a.i - b.i
      : state.sort === 'avail'
      ? (a, b) => RANK[a.status] - RANK[b.status] || a.i - b.i
      : (a, b) => (catRank.get(a.category) ?? 99) - (catRank.get(b.category) ?? 99) || a.i - b.i;

  let firstPaint = true;
  function render() {
    chipEls.forEach((b) => {
      const v = b.dataset.cat;
      b.lastChild.textContent = items.filter((it) => matches(it, 'cat') && (!v || it.category === v)).length;
    });
    // level tabs: only levels that have something in the chosen category
    tabEls.forEach((b) => {
      const v = b.dataset.level;
      const n = items.filter((it) => matches(it, 'level') && (!v || it.level === v || it.level === ALL)).length;
      b.lastChild.textContent = plural(n, 'item');
      if (v) b.hidden = !items.some((it) => (!state.cat || it.category === state.cat) && it.level === v);
    });
    if (state.level && tabEls.some((b) => b.dataset.level === state.level && b.hidden)) {
      state.level = '';
      press(tabEls, tabEls[0]);
    }

    const hits = items.filter((it) => matches(it));
    // screen-reader count (the visible tally was removed by request)
    const N = items.length;
    let line = hits.length === N ? `${N} titles and items · Ask us to confirm stock` : `${hits.length} of ${N} titles and items · Ask us to confirm stock`;
    const tally = { in: 0, low: 0, out: 0 };
    hits.forEach((it) => { if (it.status in tally) tally[it.status]++; });
    if (tally.in + tally.low + tally.out) line += ` · ${tally.in} in stock · ${tally.low} few left · ${tally.out} out of stock`;
    if (REVIEW) {
      const L = items.filter((it) => !it.sample && conf(it) === 'likely').length;
      const U = items.filter((it) => !it.sample && conf(it) === 'unverified').length;
      const S = items.filter((it) => it.sample).length;
      line += ` · ${L} likely · ${U} to confirm · ${S} sample`;
    }
    ledger.textContent = line;

    const sort = sorter();
    const order = [...levels, ALL];
    const groups = order.map((lv) => [lv, hits.filter((it) => it.level === lv).sort(sort)]).filter(([, g]) => g.length);
    const stray = hits.filter((it) => !order.includes(it.level)).sort(sort);
    if (stray.length) groups.push(['Other', stray]);

    let budget = state.all ? Infinity : CAP;
    let n = 0;
    const frag = d.createDocumentFragment();
    for (const [lv, g] of groups) {
      if (budget <= 0) break;
      const group = el('div', 'shelf-group');
      const h = el('h3', 'shelf-label');
      const [title, sub] = lv === ALL ? ['For every level', ''] : levelParts(lv);
      h.append(d.createTextNode(title));
      if (sub) h.append(el('small', null, sub));
      h.append(el('small', 'shelf-label__n', plural(g.length, 'item')));
      const ul = el('ul', 'catalog');
      g.slice(0, budget).forEach((it) => ul.appendChild(card(it, n++)));
      budget -= g.length;
      group.append(h, ul);
      frag.appendChild(group);
    }
    swap(frag);

    empty.hidden = hits.length > 0;
    if (!empty.hidden) {
      const term = q.value.trim();
      $('stock-empty-ask').replaceChildren(...askLinks(term ? `“${term}”` : 'an item from your booklist'));
    }
    const shown = Math.min(hits.length, state.all ? hits.length : CAP);
    more.hidden = shown >= hits.length;
    if (!more.hidden) more.textContent = `Show all ${hits.length} items`;
  }

  // outgoing cards fade (160ms) before the new set plays its card-in stagger; the list
  // keeps its height during the swap so nothing below jumps
  let leaving = null;
  function swap(frag) {
    const old = list.querySelectorAll('.ccard');
    if (firstPaint || reduce || !old.length || !list.animate) {
      firstPaint = false;
      list.replaceChildren(frag);
      return;
    }
    if (leaving) leaving.cancel();
    list.style.minHeight = list.offsetHeight + 'px';
    leaving = list.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(0, 6px, 0)' }], { duration: 160, easing: 'ease-in' });
    const done = leaving;
    done.onfinish = () => {
      if (leaving !== done) return;
      leaving = null;
      list.replaceChildren(frag);
      list.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1 });
      requestAnimationFrame(() => { list.style.minHeight = ''; });
    };
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };
  const refilter = () => {
    state.all = false;
    schedule();
  };
  const press = (els, current) => els.forEach((b) => b.setAttribute('aria-pressed', String(b === current)));

  // ---- control events
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    q.blur();
  });
  q.addEventListener('input', () => {
    state.picked = false;
    state.words = norm(q.value).split(/[^a-z0-9-]+/).filter(Boolean);
    refilter();
  });
  root.querySelectorAll('.try').forEach((b) =>
    b.addEventListener('click', () => {
      q.value = b.dataset.q;
      q.dispatchEvent(new Event('input'));
    })
  );
  const pickCat = (value) => {
    const b = chipEls.find((c) => c.dataset.cat === value);
    if (!b) return false;
    press(chipEls, b);
    state.cat = value;
    refilter();
    return b;
  };
  chipEls.forEach((b) => b.addEventListener('click', () => pickCat(b.dataset.cat)));
  tabEls.forEach((b) =>
    b.addEventListener('click', () => {
      press(tabEls, b);
      state.level = b.dataset.level;
      refilter();
    })
  );
  sortSel.addEventListener('change', () => {
    state.sort = sortSel.value;
    refilter();
  });
  avail.addEventListener('change', () => {
    state.avail = avail.checked;
    refilter();
  });
  $('stock-reset').addEventListener('click', () => {
    q.value = '';
    state.words = [];
    state.cat = '';
    state.level = '';
    state.avail = avail.checked = false;
    press(chipEls, chipEls[0]);
    press(tabEls, tabEls[0]);
    render();
    q.focus();
  });
  more.addEventListener('click', () => {
    const before = list.querySelectorAll('.ccard').length;
    state.all = true;
    render();
    const next = list.querySelectorAll('.ccard')[before];
    if (next) {
      next.tabIndex = -1;
      next.focus({ preventScroll: true });
    }
  });

  // ---- "What we sell" spines open the stock list on their category
  d.querySelectorAll('.spine__link[data-cat]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const b = chipEls.find((c) => c.dataset.cat === a.dataset.cat);
      if (!b) return; // no items for it (Gifts): the link goes to Contact instead
      e.preventDefault();
      pickCat(a.dataset.cat);
      root.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      b.focus({ preventScroll: true });
    })
  );
  // spines with nothing live to show point at Contact
  d.querySelectorAll('.spine__link[data-cat]').forEach((a) => {
    if (!chipEls.some((c) => c.dataset.cat === a.dataset.cat)) a.href = '#contact';
  });

  // ---- review mode: extra spines, unconfirmed services, and a pill to filter to "to confirm"
  if (REVIEW) {
    const stack = d.querySelector('.sell .stack:not(.stack--services)');
    if (stack) {
      catDefs.filter((c) => !conf(c).startsWith('confirmed') && !d.querySelector(`.spine__link[data-cat="${CSS.escape(c.label)}"]`)).forEach((c, k) => {
        const li = el('li', 'spine spine--cream spine--review');
        li.style.cssText = `--w:${[94, 97, 91][k % 3]}%;--x:${[2, 0, 4][k % 3]}%;--z:0`;
        const face = el('div', 'spine__face');
        const txt = el('div', 'spine__txt');
        txt.append(el('h3', 'spine__title', c.label), el('p', 'spine__sub', c.desc || '[Owner to fill in: confirm]'));
        face.append(icon(c.icon === 'brush' ? 'brush' : c.icon || 'book', 30), txt);
        face.firstChild.classList.add('spine__icon');
        const box = el('div', 'spine__box');
        box.append(face);
        li.append(box);
        stack.append(li);
      });
    }
    const L = items.filter((it) => !it.sample && conf(it) === 'likely').length;
    const U = items.filter((it) => (!it.sample && conf(it) === 'unverified') || it.sample).length;
    const pill = el('button', 'review-pill');
    pill.type = 'button';
    pill.setAttribute('aria-pressed', 'false');
    pill.textContent = `Review mode · ${L} likely · ${U} to confirm`;
    pill.addEventListener('click', () => {
      state.toConfirm = !state.toConfirm;
      pill.setAttribute('aria-pressed', String(state.toConfirm));
      refilter();
      root.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
    d.body.append(pill);
  }
  // "Also at the counter": live shows confirmed services only; review shows the rest, marked
  const counter = $('counter-list');
  if (counter && data.services) {
    // printing, laminating and binding (soon) are already shown above, as the shop's family confirmed
    const onShelf = new Set(['printing', 'lamination', 'binding']);
    const rows = data.services.filter((s) => !onShelf.has(s.id) && (REVIEW || conf(s) === 'confirmed'));
    counter.replaceChildren(
      ...rows.map((s) => {
        const li = el('li', 'counter__item' + (conf(s) === 'confirmed' ? '' : ' is-unconfirmed'));
        li.append(el('h4', 'counter__name', s.name), el('p', 'counter__desc', s.id === 'booklist-help' ? 'Bring or send your school booklist and we will help you find what is on it.' : s.desc));
        const row = el('div', 'ask-row');
        row.append(...askLinks(s.id === 'booklist-help' ? 'help with my school booklist' : s.name.toLowerCase()));
        li.append(row);
        return li;
      })
    );
    if (!rows.length) counter.closest('.counter').remove();
  }

  // ---- "Ask if it's in": one small dialog (a bottom sheet on phones)
  const askDlg = $('ask');
  let askFrom = null;
  const openAsk = (it, from) => {
    askFrom = from;
    $('ask-item').textContent = it.item;
    $('ask-level').textContent = `${it.author ? it.author + ' · ' : ''}${it.level}`;
    $('ask-links').replaceChildren(...askLinks(`${it.item} (${it.level})`));
    if (REVIEW && !WHATSAPP) $('ask-links').append(el('span', 'ask-link ask-link--todo', 'WhatsApp: [Owner to fill in: confirm number]'));
    if (typeof askDlg.showModal === 'function') askDlg.showModal();
    else askDlg.setAttribute('open', '');
    html.classList.add('dialog-open');
  };
  const closeAsk = () => (typeof askDlg.close === 'function' ? askDlg.close() : askDlg.removeAttribute('open'));
  $('ask-close').addEventListener('click', closeAsk);
  askDlg.addEventListener('click', (e) => { if (e.target === askDlg) closeAsk(); });
  askDlg.addEventListener('close', () => {
    html.classList.remove('dialog-open');
    if (askFrom && askFrom.isConnected) askFrom.focus({ preventScroll: true });
  });

  // ---- suggestions as you type (whole stock list, whatever filters are on)
  const cabinet = root.querySelector('.cabinet');
  // bring one item's card into view, whatever filters were on, and ring it briefly
  function showItem(it) {
    if (state.cat && state.cat !== it.category) { state.cat = ''; press(chipEls, chipEls[0]); }
    if (state.level && state.level !== it.level && it.level !== ALL) { state.level = ''; press(tabEls, tabEls[0]); }
    if (state.avail && it.status === 'out') { state.avail = avail.checked = false; }
    q.value = it.item;
    state.words = norm(it.item).split(/[^a-z0-9-]+/).filter(Boolean);
    state.picked = true; // one chosen book: no need to underline every word of its title
    state.all = true;
    firstPaint = true; // the card must exist right now to scroll to it
    render();
    const target = list.querySelector(`.ccard[data-id="${CSS.escape(it.id)}"]`);
    if (!target) return;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    target.classList.remove('is-found');
    requestAnimationFrame(() => requestAnimationFrame(() => target.classList.add('is-found')));
    const btn = target.querySelector('.ccard__ask') || target.querySelector('.ccard__add');
    if (btn) btn.focus({ preventScroll: true });
  }
  initSuggest({
    input: q,
    box: $('stock-suggest'),
    list: $('stock-suggest-list'),
    allBtn: $('stock-suggest-all'),
    items,
    norm,
    has,
    cover: coverFor,
    photo: coverSrc,
    money: fmtMoney,
    reduce,
    onPick: showItem,
    onShowAll() {
      cabinet.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    },
  });

  // ---- search from the menu bar: type, pick a book, land on its card on the shelf
  const findDlg = $('find');
  const findQ = $('find-q');
  const findBtn = $('find-open');
  if (findDlg && findQ && findBtn) {
    const closeFind = () => (typeof findDlg.close === 'function' ? findDlg.close() : findDlg.removeAttribute('open'));
    findBtn.addEventListener('click', () => {
      if (typeof findDlg.showModal === 'function') findDlg.showModal();
      else findDlg.setAttribute('open', '');
      html.classList.add('dialog-open');
      findQ.focus();
    });
    $('find-close').addEventListener('click', closeFind);
    findDlg.addEventListener('click', (e) => { if (e.target === findDlg) closeFind(); });
    findDlg.addEventListener('close', () => {
      html.classList.remove('dialog-open');
      if (!findDlg.dataset.picked) findBtn.focus({ preventScroll: true });
      delete findDlg.dataset.picked;
    });
    const showAllFromFind = () => {
      const text = findQ.value.trim();
      findDlg.dataset.picked = '1';
      closeFind();
      q.value = text;
      q.dispatchEvent(new Event('input'));
      cabinet.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    };
    $('find-form').addEventListener('submit', (e) => { e.preventDefault(); if (findQ.value.trim()) showAllFromFind(); });
    initSuggest({
      input: findQ,
      box: $('find-suggest'),
      list: $('find-suggest-list'),
      allBtn: $('find-suggest-all'),
      items,
      norm,
      has,
      cover: coverFor,
      photo: coverSrc,
      money: fmtMoney,
      reduce,
      prefix: 'fd',
      allText: (n) => `See all ${n} matches on the shelves`,
      onPick(it) {
        findDlg.dataset.picked = '1';
        closeFind();
        findQ.value = '';
        showItem(it);
      },
      onShowAll: showAllFromFind,
    });
  }

  // ---- my booklist: floating button + dialog
  const fab = $('mylist-open');
  const fabN = $('mylist-n');
  const dlg = $('mylist');
  const dItems = $('mylist-items');
  const dEmpty = $('mylist-empty');
  const actions = dlg.querySelector('.mylist__actions');
  const mail = $('mylist-mail');
  const copyBtn = $('mylist-copy');
  const copyLabel = copyBtn.querySelector('span');
  const clearBtn = $('mylist-clear');
  const ping = el('span', 'mylist-fab__ping');
  ping.setAttribute('aria-hidden', 'true');
  fab.appendChild(ping);

  // "/" jumps to the search box (desktop habit)
  d.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || dlg.open || askDlg.open || (findDlg && findDlg.open)) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    q.focus();
  });

  // When the ordering system serves the page (data.shop), the list can be paid for
  // online and collected in store with a pickup code.
  const shop = data.shop === true;
  // links that only work when the shop's server runs the site (the staff kiosk)
  if (shop) d.querySelectorAll('[data-shop-only]').forEach((n) => { n.hidden = false; });
  const orderable = (it) => shop && typeof it.price === 'number' && it.price > 0 && it.status !== 'out' && it.status !== 'ask';
  let shopBox = null, shopTotal = null, shopNote = null, shopLink = null;
  if (shop) {
    dlg.querySelector('.mylist__sub').textContent = 'The items you picked from the stock list. Pay online and collect in store, or send the list to the shop.';
    shopBox = el('div', 'mylist__shop');
    shopTotal = el('p', 'mylist__total');
    shopLink = el('a', 'btn btn--gold mylist__order');
    shopLink.append(icon('list', 18), el('span', null, 'Order & pay online'));
    shopNote = el('p', 'mylist__note');
    shopBox.append(shopTotal, shopLink, shopNote);
    actions.before(shopBox);
  }

  const lines = () =>
    [...picked].map((id, k) => {
      const it = byId.get(id);
      return `${k + 1}. ${it.item}${it.author ? ' — ' + it.author : ''} (${it.level})`;
    });

  function syncCards() {
    list.querySelectorAll('.ccard__add').forEach((b) => b.setAttribute('aria-pressed', String(picked.has(b.dataset.id))));
  }
  function syncList(bump) {
    const n = picked.size;
    fabN.textContent = n;
    fab.setAttribute('aria-label', `Open my booklist, ${plural(n, 'item')}`);
    if (n && fab.hidden) {
      fab.hidden = false;
      requestAnimationFrame(() => fab.classList.add('is-on'));
    } else {
      fab.classList.toggle('is-on', n > 0);
    }
    if (bump && n && !reduce && ping.animate) {
      ping.animate([{ opacity: 0.9, transform: 'scale(.8)' }, { opacity: 0, transform: 'scale(1.8)' }], { duration: 650, easing: 'ease-out' });
    }
    dItems.replaceChildren(
      ...[...picked].map((id) => {
        const it = byId.get(id);
        const li = el('li');
        const name = el('span', 'mylist__name', it.item);
        const extra = shop ? (it.status === 'out' ? ' · sold out' : orderable(it) ? ` · ${fmtMoney(it.price)}` : ' · ask in store') : '';
        name.append(el('small', null, `${it.author ? it.author + ' · ' : ''}${it.level}${extra}`));
        const rm = el('button', 'mylist__rm');
        rm.type = 'button';
        rm.dataset.id = id;
        rm.setAttribute('aria-label', `Remove ${it.item}, ${it.level}, from my booklist`);
        rm.append(icon('close', 18));
        li.append(name, rm);
        return li;
      })
    );
    dEmpty.hidden = n > 0;
    actions.hidden = n === 0;
    clearBtn.hidden = n === 0;
    if (shopBox) {
      const ok = [...picked].map((id) => byId.get(id)).filter(orderable);
      const total = ok.reduce((a, it) => a + it.price, 0);
      shopBox.hidden = n === 0;
      shopTotal.replaceChildren('Total ', el('strong', null, fmtMoney(total)), el('small', null, `${plural(ok.length, 'item')}, one of each`));
      shopLink.hidden = ok.length === 0;
      shopLink.href = `/checkout?items=${ok.map((it) => encodeURIComponent(it.id)).join(',')}`;
      shopNote.textContent = ok.length
        ? `Choose how many on the next page. Pay now, then collect at the counter with your pickup code.${ok.length < n ? ' Items without a price or out of stock stay on your list but aren’t included.' : ''}`
        : 'None of these can be ordered online right now. Send the list to the shop instead.';
    }
    const body = `Hello Possessions Book Store,\n\nI am looking for these items:\n\n${lines().join('\n')}\n\nThank you.`;
    mail.href = `mailto:${SHOP_EMAIL}?subject=${encodeURIComponent('My booklist')}&body=${encodeURIComponent(body)}`;
  }

  list.addEventListener('click', (e) => {
    const askBtn = e.target.closest('.ccard__ask');
    if (askBtn) {
      openAsk(byId.get(askBtn.dataset.id), askBtn);
      return;
    }
    const b = e.target.closest('.ccard__add');
    if (!b) return;
    const id = b.dataset.id;
    if (picked.has(id)) picked.delete(id);
    else picked.add(id);
    save();
    b.setAttribute('aria-pressed', String(picked.has(id)));
    syncList(picked.has(id));
  });

  fab.addEventListener('click', () => {
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    html.classList.add('dialog-open');
  });
  const close = () => (typeof dlg.close === 'function' ? dlg.close() : dlg.removeAttribute('open'));
  $('mylist-close').addEventListener('click', close);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close(); // backdrop
  });
  dlg.addEventListener('close', () => {
    html.classList.remove('dialog-open');
    if (picked.size) fab.focus({ preventScroll: true });
  });
  dItems.addEventListener('click', (e) => {
    const b = e.target.closest('.mylist__rm');
    if (!b) return;
    const idx = [...dItems.children].indexOf(b.closest('li'));
    picked.delete(b.dataset.id);
    save();
    syncList(false);
    syncCards();
    // keep focus in the list: the row that moved into this spot, else the one above, else Close
    const target = dItems.children[Math.min(idx, dItems.children.length - 1)];
    (target ? target.querySelector('.mylist__rm') : $('mylist-close')).focus();
  });
  clearBtn.addEventListener('click', () => {
    picked.clear();
    save();
    syncList(false);
    syncCards();
    $('mylist-close').focus();
  });
  const flash = (text) => {
    copyLabel.textContent = text;
    copyBtn.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1800 }).onfinish = () => {
      copyLabel.textContent = 'Copy list';
    };
  };
  copyBtn.addEventListener('click', () => {
    const text = `My booklist\n\n${lines().join('\n')}\n\nPossessions Book Store: ${SHOP_EMAIL} · (876) 918-1433 · WhatsApp (658) 213-0349`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => flash('Copied'),
        () => flash('Copy not available')
      );
    } else {
      flash('Copy not available');
    }
  });

  render();
  syncList(false);
}
