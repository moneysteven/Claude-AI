/* Shop: search results, filters, sort. The address bar always holds the
   current view, so it can be shared and Back works. */
import { getGrades, getProducts, getSubjects, getTypes, priceOf } from '../core/catalog.js';
import { searchProducts } from '../core/search.js';
import { esc, plural } from '../core/format.js';
import { card } from '../ui/card.js';
import { arrive } from '../ui/arrive.js';
import { flip } from '../ui/flip.js';
import { icon } from '../ui/icon.js';
import { setupSheet } from '../ui/sheet.js';

const $ = (s) => document.querySelector(s);
const SORTS = {
  featured: null,
  name: (a, b) => a.title.localeCompare(b.title),
  low: (a, b) => priceOf(a) - priceOf(b),
  high: (a, b) => priceOf(b) - priceOf(a),
  newest: (a, b) => b.added.localeCompare(a.added),
};
const TESTS = {
  grade: (p, s) => !s.grade.length || p.grades.some((g) => s.grade.includes(g)),
  subject: (p, s) => !s.subject.length || s.subject.includes(p.subject),
  type: (p, s) => !s.type.length || s.type.includes(p.type),
  personal: (p, s) => !s.personal || p.personalizable,
};
const passes = (p, s, skip) => Object.keys(TESTS).every((k) => k === skip || TESTS[k](p, s));

export default function shop() {
  const nodes = new Map();
  const list = $('.shop-grid');
  const form = $('#filters');
  const sheet = setupSheet($('#filter-sheet'));
  let state;

  const subjectNames = new Map(getSubjects().map((s) => [s.slug, s.name]));
  const groups = [
    ['grade', 'Grade', getGrades().map((g) => [g.id, g.name])],
    ['subject', 'Subject', [...subjectNames]],
    ['type', 'Product type', getTypes().map((t) => [t.id, t.name])],
  ];

  function readUrl() {
    const q = new URLSearchParams(location.search);
    const pick = (key) => {
      const known = groups.find((g) => g[0] === key)[2].map((o) => o[0]);
      return (q.get(key) || '').split(',').filter((v) => known.includes(v));
    };
    state = { q: (q.get('q') || '').trim(), grade: pick('grade'), subject: pick('subject'), type: pick('type'), personal: q.get('personal') === '1', sort: SORTS[q.get('sort')] ? q.get('sort') : 'featured' };
  }
  function writeUrl() {
    const q = new URLSearchParams();
    if (state.q) q.set('q', state.q);
    for (const k of ['grade', 'subject', 'type']) if (state[k].length) q.set(k, state[k].join(','));
    if (state.personal) q.set('personal', '1');
    if (state.sort !== 'featured') q.set('sort', state.sort);
    history.pushState(null, '', `shop.html${q.size ? `?${q.toString().replaceAll('%2C', ',')}` : ''}`);
  }

  form.innerHTML = groups.map(([key, title, options]) => `
    <fieldset><legend>${title}</legend>${options.map(([value, name]) => `
      <label class="check"><input type="checkbox" name="${key}" value="${esc(value)}"><span class="tick">${icon('check')}</span><span>${esc(name)}</span><small></small></label>`).join('')}
    </fieldset>`).join('') + `
    <fieldset><legend>Options</legend>
      <label class="check"><input type="checkbox" name="personal" value="1"><span class="tick">${icon('check')}</span><span>Personalization available</span><small></small></label>
    </fieldset>`;

  function heading() {
    const one = (key) => (state[key].length === 1 ? groups.find((g) => g[0] === key)[2].find((o) => o[0] === state[key][0])[1] : '');
    const grade = one('grade'), subject = one('subject'), type = one('type');
    const title = state.q ? `Results for "${state.q}"` : [grade, subject].filter(Boolean).join(': ') || type || 'All charts';
    $('h1').textContent = title;
    document.title = `${title} | PRSamuels Designz`;
    const trail = [['Shop', 'shop.html']];
    if (grade) trail.push([grade, `shop.html?grade=${state.grade[0]}`]);
    if (subject) trail.push([subject, '']);
    if (!grade && !subject && type) trail.push([type, '']);
    if (state.q) trail.push(['Search', '']);
    $('.crumbs').hidden = trail.length < 2;
    $('.crumbs ol').innerHTML = trail.map(([name, href], i) => `<li>${i ? icon('chevron') : ''}${i < trail.length - 1
      ? `<a href="${esc(href)}">${esc(name)}</a>` : `<span aria-current="page">${esc(name)}</span>`}</li>`).join('');
  }

  function syncFilters(found) {
    form.querySelectorAll('input').forEach((input) => {
      const { name, value } = input;
      input.checked = name === 'personal' ? state.personal : state[name].includes(value);
      const n = found.filter((p) => passes(p, state, name) && (name === 'personal' ? p.personalizable : name === 'grade' ? p.grades.includes(value) : p[name] === value)).length;
      const label = input.closest('label');
      label.querySelector('small').textContent = n;
      label.classList.toggle('none', !n);
      label.hidden = name === 'subject' && !n && !input.checked;
    });
    const chips = [
      ...groups.flatMap(([key, , options]) => options.filter((o) => state[key].includes(o[0])).map((o) => [key, ...o])),
      ...(state.personal ? [['personal', '1', 'Personalization available']] : []),
    ];
    $('.chips').hidden = !chips.length;
    $('.chips').innerHTML = chips.map(([k, v, name]) => `<li><button type="button" class="chip" data-off="${k}" data-value="${esc(v)}">${esc(name)}${icon('close')}<span class="sr-only">, remove filter</span></button></li>`).join('')
      + (chips.length > 1 ? '<li><button type="button" class="chip clear" data-clear>Clear all</button></li>' : '');
    const badge = $('[data-filter-count]');
    badge.textContent = chips.length || '';
    badge.hidden = !chips.length;
  }

  function show(first) {
    const found = state.q ? searchProducts(state.q) : getProducts();
    const results = found.filter((p) => passes(p, state));
    if (SORTS[state.sort]) results.sort(SORTS[state.sort]);
    heading();
    syncFilters(found);
    $('#sort').value = state.sort;
    $('#sort option').textContent = state.q ? 'Best match' : 'Featured';
    const total = plural(results.length, 'item');
    $('[data-total]').textContent = total;
    $('[data-show]').textContent = results.length ? `Show ${total}` : 'No items match';
    $('.empty').hidden = results.length > 0;
    $('.empty h2').textContent = !getProducts().length ? 'New charts are being added' : state.q && !found.length ? `No charts match "${state.q}"` : 'No charts match these filters';
    $('.empty [data-clear]').hidden = !(state.grade.length || state.subject.length || state.type.length || state.personal);
    $('.empty .btn').href = state.q ? `custom.html?topic=${encodeURIComponent(state.q)}` : 'custom.html';
    const items = results.map((p, i) => {
      if (!nodes.has(p.id)) {
        const li = document.createElement('li');
        li.innerHTML = card(p, { eager: first && i < 6 });
        nodes.set(p.id, li);
      }
      return nodes.get(p.id);
    });
    if (!first) { flip(list, items); return; }
    items.slice(0, 4).forEach((li) => { const img = li.querySelector('img'); if (img) { img.loading = 'eager'; img.fetchPriority = 'high'; } }); // on screen at once
    list.replaceChildren(...items);
    arrive(items).forEach((li) => { li.firstElementChild.dataset.reveal = ''; });
  }

  function change(next, keepFocus) {
    Object.assign(state, next);
    writeUrl();
    show();
    if (keepFocus) $('h1').focus({ preventScroll: true });
  }
  const cleared = { grade: [], subject: [], type: [], personal: false };

  form.addEventListener('change', (e) => {
    const { name, value, checked } = e.target;
    if (name === 'personal') return change({ personal: checked });
    const next = { [name]: checked ? [...state[name], value] : state[name].filter((v) => v !== value) };
    // Drop subjects the newly chosen grades do not have.
    if (name === 'grade' && next.grade.length) {
      const has = new Set(next.grade.flatMap((g) => getSubjects(g).map((s) => s.slug)));
      next.subject = state.subject.filter((s) => has.has(s));
    }
    change(next);
  });
  $('#sort').addEventListener('change', (e) => change({ sort: e.target.value }));
  $('.shop').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-off]');
    if (chip) {
      const { off, value } = chip.dataset;
      change(off === 'personal' ? { personal: false } : { [off]: state[off].filter((v) => v !== value) }, true);
    } else if (e.target.closest('[data-clear]')) change({ ...cleared }, true);
  });
  addEventListener('popstate', () => { readUrl(); show(); });

  /* One form: beside the grid on wide screens, inside the sheet on phones. */
  const wide = matchMedia('(min-width: 1024px)');
  const place = () => { (wide.matches ? $('.filter-side') : $('.sheet-body')).append(form); if (wide.matches) sheet.close(); };
  const small = matchMedia('(max-width: 767px)'), sort = $('.sort');
  const placeSort = () => { (small.matches ? $('.sort-slot') : $('.shop-tools')).append(sort); };
  placeSort(); small.addEventListener('change', placeSort);
  place();
  wide.addEventListener('change', place);
  $('[data-open-filters]').addEventListener('click', () => sheet.showModal());

  readUrl();
  show(true);
}
