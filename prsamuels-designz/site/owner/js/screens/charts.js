import { bundlePrice, getSubjects, getTypes, pic, picturesOf, placeOf, priceOf, STATUS } from '../../../assets/js/core/catalog.js';
import { money, plural } from '../../../assets/js/core/format.js';
import { getSettings } from '../../../assets/js/core/settings.js';
import { card } from '../../../assets/js/ui/card.js';
import { busy, check, clearAsYouType, field, flag, values } from '../../../assets/js/ui/form.js';
import { calm, curve } from '../../../assets/js/ui/motion.js';
import { read, write } from '../../../assets/js/core/storage.js';
import { commit, list, S, savePreview } from '../data.js';
import { holdButton } from '../hold.js';
import { cropper, makePreviews, readPhoto } from '../photos.js';
import { ask, attempt, chips, esc, go, grip, head, icon, reorder, slug, sortable, to, tag, toast, toggle, uid } from '../ui.js';
import { removeSamples } from './home.js';

/* In the dashboard a sold-out chart is "Out of stock". Customers still read "Sold out". */
const WORD = { ...STATUS, soldout: 'Out of stock' };
const filter = { q: '', grade: '', status: '', subject: '' };
const words = (p) => `${p.title} ${placeOf(p)}`.toLowerCase();
/* Grid or list, and which grades are folded away: remembered on this device. */
export const layout = () => ({ view: 'grid', shut: [], ...read('owner-charts', {}) });
const keepLayout = (x) => write('owner-charts', { ...layout(), ...x });
const counted = {}; // what the summary showed last, so the numbers count up once

const subjectOf = (p) => list('subjects').find((s) => s.slug === p.subject)?.name || '';
const menu = (p) => `<details class="more-menu"><summary class="icon-btn" aria-label="More for ${esc(p.title)}">${icon('dots')}</summary><div class="glass"><a href="${to(`charts/${p.id}`)}">${icon('edit')}Edit</a><button type="button" data-copy>${icon('copy')}Duplicate</button><button type="button" data-hide>${icon(p.status === 'hidden' ? 'eye' : 'unseen')}${p.status === 'hidden' ? 'Show on website' : 'Hide from website'}</button>${holdButton('delete', 'Hold to delete', icon('trash'), `Delete ${esc(p.title)}, with a confirm step`)}</div></details>`;
const star = (p) => `<button class="icon-btn star" type="button" data-star aria-pressed="${p.featured}" aria-label="Show ${esc(p.title)} on the home page">${icon('star')}</button>`;
const move = (p) => grip(p.title).replace('up and down arrow keys', 'arrow keys');

/* One line, for quick edits. */
const row = (p) => `<li data-id="${esc(p.id)}" class="${p.status === 'hidden' ? 'off' : ''}">${move(p)}<a class="who" href="${to(`charts/${p.id}`)}"><span class="thumb${p.wide ? ' wide' : ''}">${p.previews.small ? `<img src="${esc(pic(p.previews.small))}" alt="" draggable="false">` : icon('camera')}</span><span><strong>${esc(p.title)}</strong><small>${p.sample ? 'Sample. ' : ''}${esc(placeOf(p))}</small></span></a>
    <span class="cost">${money(priceOf(p))}</span>${tag(p.status, WORD[p.status])}${star(p)}${menu(p)}</li>`;
/* A print lying on its linen mat. */
const print = (p) => {
  const grades = p.grades.map((id) => list('grades').find((g) => g.id === id)?.name).filter(Boolean), bits = [...grades.slice(0, 2), grades.length > 2 ? `+${grades.length - 2}` : '', subjectOf(p), p.sample ? 'Sample' : ''].filter(Boolean);
  return `<li data-id="${esc(p.id)}" class="print${p.status === 'hidden' ? ' off' : ''}">
    <a class="preview wall${p.wide ? ' wide' : ''}" href="${to(`charts/${p.id}`)}" tabindex="-1" aria-hidden="true">${p.previews.front ? `<img src="${esc(pic(p.previews.front))}" alt="" width="${p.wide ? 800 : 518}" height="${p.wide ? 518 : 800}" loading="lazy" decoding="async" draggable="false">` : `<span class="no-photo">${icon('camera')}No photo yet</span>`}</a>
    ${move(p)}${star(p)}
    <h3><a href="${to(`charts/${p.id}`)}">${esc(p.title)}</a></h3>
    <p class="bits">${bits.map((t) => `<span>${esc(t)}</span>`).join('')}</p>
    <div class="print-state">${tag(p.status, WORD[p.status])}</div>
    <div class="print-foot"><span class="cost">${money(priceOf(p))}</span>${menu(p)}</div></li>`;
};
const PICTURE = `<svg class="first-art" viewBox="0 0 240 150" aria-hidden="true"><path class="wall-line" d="M14 134h212"/><rect class="board" x="34" y="16" width="172" height="104" rx="14"/><g class="sheet" transform="rotate(-4 78 66)"><rect x="54" y="34" width="46" height="64" rx="5"/><path d="M62 46h30M62 56h12M62 66h12M62 76h12"/><circle cx="85" cy="58" r="5"/><circle cx="85" cy="76" r="5"/></g><g class="sheet" transform="rotate(3 162 66)"><rect x="140" y="34" width="46" height="64" rx="5"/><path d="M148 46h30M148 84h30"/><path d="m154 72 9-14 9 14z"/></g><rect class="gap" x="104" y="36" width="32" height="60" rx="5"/><path class="plus" d="M120 58v16M112 66h16"/></svg>`;
const monday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const sums = () => { const all = list('products'), from = monday(); return { total: all.length, featured: all.filter((p) => p.featured).length, hidden: all.filter((p) => p.status === 'hidden').length, week: S.orders.filter((o) => new Date(o.createdAt) >= from).length }; };
const TALLY = [['total', 'Charts'], ['featured', 'Featured'], ['hidden', 'Hidden'], ['week', 'Orders this week']];

export default function charts() {
  const all = list('products'), samples = all.some((p) => p.sample);
  const subjects = [...new Map(list('subjects').filter((s) => all.some((p) => p.subject === s.slug)).map((s) => [s.slug, s.name]))];
  if (!subjects.some(([id]) => id === filter.subject)) filter.subject = '';
  const { view } = layout(), choice = (id, label, sign) => `<button type="button" data-view="${id}" aria-pressed="${view === id}" aria-label="${label}">${icon(sign)}</button>`;
  return {
    html: `${head('Charts', { sub: all.length ? 'Starred charts show on the home page.' : '', action: all.length ? `<a class="btn" href="${to('charts/new')}">${icon('plus')}Add a chart</a>` : '' })}
      ${all.length ? `<dl class="tally card-glass">${TALLY.map(([id, label]) => `<div><dt>${label}</dt><dd data-tally="${id}">${counted[id] ?? 0}</dd></div>`).join('')}</dl>
      <div class="finder"><label class="find">${icon('search')}<input type="search" placeholder="Search charts" aria-label="Search charts" value="${esc(filter.q)}"></label><button class="round glass on-phone" type="button" data-more-filters aria-expanded="false" aria-label="Filters">${icon('filter')}</button>
        <select aria-label="Grade" data-f="grade"><option value="">All grades</option>${list('grades').map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
        <select aria-label="Status" data-f="status"><option value="">Any status</option>${Object.entries(WORD).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
        <div class="views glass" role="group" aria-label="View">${choice('grid', 'Grid', 'shop')}${choice('list', 'List', 'menu')}</div></div>
      ${subjects.length > 1 ? `<div class="scroller" role="group" aria-label="Subject">${chips('subject', [['', 'All subjects'], ...subjects], filter.subject)}</div>` : ''}
      <div class="shelves" data-list></div><p class="none-found soft" role="status" hidden>No charts match. Try a shorter word, or fewer filters.</p>${samples ? '<p class="foot-act"><button class="btn clear" type="button" data-samples>Remove all sample charts</button></p>' : ''}`
      : `<div class="none first card-glass">${PICTURE}<h2>No charts yet</h2><p>Add a photo, a title and a grade. It takes less than a minute.</p><a class="btn" href="${to('charts/new')}">${icon('plus')}Add your first chart</a></div>`}`,
    mount(root) {
      const box = root.querySelector('[data-list]');
      if (!box) return;
      root.querySelector('[data-more-filters]').addEventListener('click', (e) => { const on = root.querySelector('.finder').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(on)); });

      /* ---------- Drawing. Cards that have not changed are kept, so nothing blinks. ---------- */
      const cards = new Map(), shelves = new Map();
      const made = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
      const cardFor = (key, html) => {
        const had = cards.get(key);
        if (had?.html === html) return had.el;
        const el = made(html), was = had?.el.querySelector('img'), now = el.querySelector('img');
        if (was?.complete && now && was.getAttribute('src') === now.getAttribute('src') && was.className === now.className) now.replaceWith(was);
        cards.set(key, { html, el });
        return el;
      };
      const shelfFor = (id, name) => {
        if (shelves.has(id)) return shelves.get(id);
        const el = made(`<section class="shelf" data-shelf="${esc(id)}"><h2 class="shelf-head"><button type="button" data-fold aria-controls="shelf-${esc(id)}">${icon('down')}<span>${esc(name)}</span><small></small></button></h2><ul id="shelf-${esc(id)}"></ul></section>`);
        sortable(el.querySelector('ul'), (ids) => save(reorder(list('products'), ids), 'New order saved'));
        shelves.set(id, el);
        return el;
      };
      const fits = (p) => { const q = filter.q.toLowerCase().split(/\s+/).filter(Boolean); return q.every((w) => words(p).includes(w)) && (!filter.grade || p.grades.includes(filter.grade)) && (!filter.status || p.status === filter.status) && (!filter.subject || p.subject === filter.subject); };
      const same = (el, kids) => el.children.length === kids.length && kids.every((k, i) => el.children[i] === k);
      const draw = () => {
        const { view: how, shut } = layout(), show = list('products').filter(fits), known = new Set(list('grades').map((g) => g.id));
        const groups = [...list('grades').filter((g) => !filter.grade || g.id === filter.grade).map((g) => [g.id, g.name, show.filter((p) => p.grades.includes(g.id))]), ['other', 'For any grade', show.filter((p) => !p.grades.some((g) => known.has(g)))]].filter((g) => g[2].length);
        const on = document.activeElement, spot = box.contains(on) && [on.closest('[data-shelf]')?.dataset.shelf, on.closest('[data-id]')?.dataset.id, ['data-star', 'data-grip', 'data-fold'].find((a) => on.hasAttribute(a))];
        const kids = groups.map(([id, name, items]) => {
          const el = shelfFor(id, name), ul = el.querySelector('ul'), closed = shut.includes(id);
          ul.className = how === 'grid' ? 'prints' : 'rows sort card-glass';
          const next = items.map((p) => cardFor(`${how}/${id}/${p.id}`, how === 'grid' ? print(p) : row(p)));
          if (!same(ul, next)) ul.replaceChildren(...next);
          ul.hidden = closed; el.querySelector('[data-fold]').setAttribute('aria-expanded', String(!closed));
          el.querySelector('small').textContent = plural(items.length, 'chart');
          return el;
        });
        if (!same(box, kids)) box.replaceChildren(...kids);
        box.hidden = !kids.length; root.querySelector('.none-found').hidden = !!kids.length;
        if (spot && !on.isConnected) { const at = spot[1] ? [...box.querySelectorAll(`[data-shelf="${CSS.escape(spot[0])}"] [data-id]`)].find((n) => n.dataset.id === spot[1]) : null; (at?.querySelector(spot[2] ? `[${spot[2]}]` : 'summary'))?.focus({ preventScroll: true }); }
      };
      /* Whatever was on screen slides to its new place; what is new fades in. */
      const places = () => new Map([...box.querySelectorAll('.shelf-head, [data-id]')].map((el) => [`${el.closest('[data-shelf]').dataset.shelf}/${el.dataset.id || ''}`, [el, el.getBoundingClientRect()]]));
      const paint = (slide = true) => {
        if (!slide || calm()) { draw(); if (slide) box.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 200 }); tally(); return; }
        const was = places(); draw(); tally();
        const near = (r) => r.width && r.bottom > -60 && r.top < innerHeight + 60;
        places().forEach(([el, r], key) => {
          const old = was.get(key)?.[1], seen = old?.width ? old : null;
          if (!near(r) && !(seen && near(seen))) return;
          if (seen) { const x = seen.left - r.left, y = Math.max(-innerHeight, Math.min(innerHeight, seen.top - r.top)); if (Math.abs(x) + Math.abs(y) > 1) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 480, easing: curve.out }); } else el.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: curve.out });
        });
      };
      const tally = () => Object.entries(sums()).forEach(([id, n]) => {
        const el = root.querySelector(`[data-tally=${id}]`), from = counted[id] ?? 0, t0 = performance.now();
        counted[id] = n; clearInterval(el.run); cancelAnimationFrame(el.run);
        if (calm() || from === n) { el.textContent = n; return; }
        const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 800)); el.textContent = Math.round(from + (n - from) * (1 - (1 - k) ** 3)); if (k < 1) el.run = requestAnimationFrame(step); };
        el.run = requestAnimationFrame(step);
      });
      paint(false);

      root.querySelector('.find input').addEventListener('input', (e) => { filter.q = e.target.value; paint(); });
      root.querySelectorAll('[data-f]').forEach((s) => { s.value = filter[s.dataset.f]; s.addEventListener('change', () => { filter[s.dataset.f] = s.value; paint(); }); });
      root.querySelector('.scroller')?.addEventListener('change', (e) => { filter.subject = e.target.value; paint(); });
      root.querySelector('.views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; keepLayout({ view: b.dataset.view }); root.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); paint(); });
      const save = (next, text) => attempt(async () => { const was = await commit('products', next); paint(); toast(text, { undo: async () => { await commit('products', was); paint(); } }); });
      root.querySelector('[data-samples]')?.addEventListener('click', async () => { if (await removeSamples()) dispatchEvent(new Event('hashchange')); });
      /* The last chart gone: the page for an empty shop takes over. */
      const gone = () => { if (list('products').length) paint(); else dispatchEvent(new Event('hashchange')); };
      const chartOf = (el) => list('products').find((x) => x.id === el.closest('[data-id]')?.dataset.id);
      box.addEventListener('held', (e) => { const p = chartOf(e.target); if (p) dropChart(p, gone); });
      box.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (b?.matches('[data-fold]')) { const { shelf } = b.closest('[data-shelf]').dataset, { shut } = layout(); keepLayout({ shut: shut.includes(shelf) ? shut.filter((x) => x !== shelf) : [...shut, shelf] }); paint(); return; }
        const p = b && chartOf(b);
        if (!p || b.matches('[data-grip]')) return;
        const swap = (x) => list('products').map((y) => (y.id === p.id ? { ...y, ...x } : y));
        if (b.matches('[data-star]')) save(swap({ featured: !p.featured }), p.featured ? 'Taken off the home page' : 'Now on the home page');
        if (b.matches('[data-hide]')) save(swap({ status: p.status === 'hidden' ? 'available' : 'hidden' }), p.status === 'hidden' ? `${p.title} is back on the website` : `${p.title} is hidden`);
        if (b.matches('[data-copy]')) { const i = list('products').indexOf(p), n = structuredClone(p); Object.assign(n, { id: `${slug(p.title)}-${uid()}`, title: `${p.title} (copy)`, status: 'hidden', featured: false }); save(list('products').toSpliced(i + 1, 0, n), 'Copied. The copy is hidden until you are ready.'); }
        if (b.matches('[data-delete-ask]')) removeChart(p, gone);
      });
      /* The menu opens inside the screen, whichever column the card is in. */
      box.addEventListener('toggle', (e) => {
        const d = e.target; if (!d.matches?.('.more-menu') || !d.open) return;
        const m = d.lastElementChild; m.style.translate = ''; d.classList.remove('up');
        const r = m.getBoundingClientRect(), tabs = document.querySelector('.owner-tabs'), foot = tabs.offsetWidth ? tabs.getBoundingClientRect().top : innerHeight;
        if (r.left < 12) m.style.translate = `${12 - r.left}px`;
        if (r.bottom > foot - 8 && r.top > r.height + 120) d.classList.add('up');
      }, true);
    },
  };
}

const bundlesWith = (p) => list('bundles').filter((b) => b.products.includes(p.id));
async function removeChart(p, after) {
  const inside = bundlesWith(p);
  if (await ask(`Delete ${p.title}?`, `It comes off the website${inside.length ? ` and out of ${inside.map((b) => b.name).join(', ')}` : ''}. Past orders keep it.`)) await dropChart(p, after);
}
const dropChart = (p, after) => attempt(async () => {
  const inside = bundlesWith(p), bundles = list('bundles');
  if (inside.length) await commit('bundles', bundles.map((b) => (inside.includes(b) ? { ...b, products: b.products.filter((x) => x !== p.id), published: b.published && b.products.length > 2 } : b)));
  const was = await commit('products', list('products').filter((x) => x.id !== p.id));
  after();
  toast(`${p.title} deleted${inside.length ? ', and taken out of its bundles' : ''}`, { undo: async () => { await commit('products', was); if (inside.length) await commit('bundles', bundles); after(); } });
});

/* ---------- Add or edit ---------- */
export function chart(id) {
  const old = list('products').find((p) => p.id === id), isNew = id === 'new', standard = Number(getSettings().pricing.chart);
  if (!old && !isNew) return { html: `${head('Chart not found', { back: ['charts', 'Charts'] })}` };
  const p = old ? structuredClone(old) : { id: '', title: '', grades: [], subject: null, type: 'chart', size: null, finish: null, price: null, wide: false, description: '', previews: {}, photos: [], personalizable: true, status: 'available', featured: false, sample: false, added: new Date().toISOString().slice(0, 10) };
  /* Each photo is either saved already ({front, small, wall, wide}) or new ({src, crop, blobs}). */
  let photos = (p.photos?.length ? p.photos : p.previews.front ? [p.previews] : []).map((f) => ({ ...f, wide: f.wide ?? p.wide }));
  let cover = Math.max(0, photos.findIndex((f) => f.front === p.previews.front)), changed = false;
  const size = p.size || getSettings().chartDefaults.size;
  return {
    html: `${head(isNew ? 'Add a chart' : 'Edit chart', { back: ['charts', 'Charts'] })}
      <form class="editor" novalidate><div class="stack">
        <section class="card-glass stack"><h2>Photos</h2><div class="drop"><ul class="shots"></ul>
          <div class="adders"><label class="btn clear">${icon('plus')}Add photos<input class="sr-only" type="file" accept="image/*" multiple data-photos></label><label class="btn clear cam">${icon('camera')}Take a photo<input class="sr-only" type="file" accept="image/*" capture="environment" data-photos></label></div>
          <p class="soft" data-photo-note><span class="off-phone">You can also drag photos here. </span>The website only ever shows a small copy with your watermark. The full photo stays on this device.</p><p class="error" data-photo-problem role="alert"></p></div></section>
        <section class="card-glass stack"><h2>Details</h2>${field('title', 'Title', { value: p.title, attrs: 'maxlength="140" autocomplete="off"' })}
          <fieldset class="checks-wrap"><legend>Grade</legend>${chips('grades', list('grades').map((g) => [g.id, g.name]), p.grades, true)}<small class="soft">Choose one or more. Leave empty for posters and labels.</small></fieldset>
          <div class="two"><div class="field float"><label for="f-subject">Subject</label><select id="f-subject" name="subject"></select></div>${field('type', 'Type', { options: getTypes().map((t) => [t.id, t.one]), value: p.type })}</div>
          <div data-new-subject hidden>${field('newsubject', 'Name of the new subject', { attrs: 'maxlength="80" autocomplete="off"' })}</div>
          <div class="two">${field('price', 'Price (JMD)', { type: 'number', value: p.price ?? standard, attrs: 'min="0" max="1000000" inputmode="numeric"' })}${field('size', 'Size', { value: size, attrs: 'maxlength="40"' })}</div>
          ${field('description', 'Description', { value: p.description, required: false, area: true, attrs: 'maxlength="800"' })}</section>
        <section class="card-glass stack"><h2>On the website</h2>${chips('status', Object.entries(WORD), p.status)}
          <div class="ios-list">${toggle('personalizable', 'Personalization', p.personalizable, 'Customers can ask for a name or class on it')}${toggle('featured', 'Show on the home page', p.featured)}
          ${old?.sample ? toggle('real', 'This is a real chart', false, 'Takes the "Sample" label off') : ''}</div></section>
        ${old ? `<p class="foot-act"><button class="btn clear" type="button" data-remove>${icon('trash')}Delete chart</button></p>` : ''}
      </div><aside><div class="card-glass stack"><h2>How it will look</h2><div class="look" inert></div></div></aside>
      <div class="savebar"><p class="error" data-problem role="alert"></p><button class="btn" type="submit">${isNew ? 'Add chart' : 'Save changes'}</button></div></form>`,
    dirty: () => changed,
    mount(root) {
      const form = root.querySelector('form'), shots = root.querySelector('.shots'), subject = form.elements.subject, look = root.querySelector('.look'), trouble = root.querySelector('[data-photo-problem]');
      clearAsYouType(form);
      const grades = () => [...form.querySelectorAll('[name=grades]:checked')].map((x) => x.value);
      const fillSubjects = (keep) => {
        const g = grades(), names = new Map((g.length ? list('subjects').filter((s) => g.includes(s.grade)) : getSubjects()).map((s) => [s.slug, s.name]));
        subject.innerHTML = `<option value="">None</option>${[...names].map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}<option value="+">Add a new subject</option>`;
        subject.value = keep && names.has(keep) ? keep : keep === '+' ? '+' : '';
        root.querySelector('[data-new-subject]').hidden = subject.value !== '+' ;
      };
      const read = () => {
        const v = values(form), price = Number(v.price);
        return { ...p, title: v.title, grades: grades(), subject: v.subject && v.subject !== '+' ? v.subject : null, type: v.type || 'chart', size: v.size === getSettings().chartDefaults.size ? null : v.size, price: price === standard ? null : price,
          description: v.description, personalizable: form.elements.personalizable.checked, featured: form.elements.featured.checked, status: v.status, sample: p.sample && !form.elements.real?.checked };
      };
      const preview = () => {
        const f = photos[cover], n = { ...read(), id: 'preview' };
        n.title ||= 'Your chart title'; if (!Number.isFinite(n.price)) n.price = null; n.previews = f || {};
        look.innerHTML = card(n); if (!f) look.querySelector('.preview').innerHTML = `<span class="no-photo">${icon('camera')}Add a photo</span>`;
      };
      const paintShots = () => {
        shots.innerHTML = photos.map((f, i) => `<li><span class="shot"><img src="${esc(pic(f.small))}" alt="Photo ${i + 1}" draggable="false"></span>${i === cover ? '<b>Cover</b>' : `<button type="button" class="strip" data-cover="${i}">Make cover</button>`}<span class="shot-act">${f.src ? `<button class="icon-btn" type="button" data-crop="${i}" aria-label="Crop photo ${i + 1}">${icon('edit')}</button>` : ''}<button class="icon-btn" type="button" data-off="${i}" aria-label="Remove photo ${i + 1}">${icon('close')}</button></span></li>`).join('');
        shots.hidden = !photos.length; preview();
      };
      const finish = async (src, crop) => { const { blobs, wide } = await makePreviews(src, crop); return { src, crop, blobs, wide, ...Object.fromEntries(Object.entries(blobs).map(([k, b]) => [k, URL.createObjectURL(b)])) }; };
      const add = async (files) => {
        const list_ = [...files]; if (!list_.length) return;
        trouble.textContent = ''; shots.closest('.drop').classList.add('working'); changed = true;
        for (const file of list_.slice(0, 8)) {
          try {
            let src = await readPhoto(file), crop;
            if (list_.length === 1) { const r = await cropper(src); if (!r) continue; ({ src, crop } = r); }
            photos.push(await finish(src, crop || { x: 0, y: 0, w: 1, h: 1 })); paintShots();
          } catch (err) { trouble.textContent = err.message; }
        }
        shots.closest('.drop').classList.remove('working');
      };
      root.querySelectorAll('[data-photos]').forEach((i) => i.addEventListener('change', () => { add(i.files).then(() => { i.value = ''; }); }));
      const drop = root.querySelector('.drop');
      ['dragenter', 'dragover'].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add('over'); }));
      ['dragleave', 'drop'].forEach((n) => drop.addEventListener(n, () => drop.classList.remove('over')));
      drop.addEventListener('drop', (e) => { e.preventDefault(); add(e.dataTransfer.files); });
      shots.addEventListener('click', async (e) => {
        const b = e.target.closest('button'); if (!b) return; changed = true;
        if (b.dataset.cover) cover = Number(b.dataset.cover);
        if (b.dataset.off) { const i = Number(b.dataset.off); photos.splice(i, 1); if (i < cover || cover >= photos.length) cover = Math.max(0, cover - 1); }
        if (b.dataset.crop) { const i = Number(b.dataset.crop), r = await cropper(photos[i].src, photos[i].crop); if (r) photos[i] = await finish(r.src, r.crop); }
        paintShots();
      });
      form.addEventListener('input', () => { changed = true; preview(); });
      form.addEventListener('change', (e) => { if (e.target.name === 'grades') fillSubjects(subject.value); if (e.target === subject) { root.querySelector('[data-new-subject]').hidden = subject.value !== '+'; if (subject.value === '+') form.elements.newsubject.focus(); } preview(); });
      root.querySelector('[data-remove]')?.addEventListener('click', () => removeChart(old, () => { changed = false; if (location.hash.includes(old.id)) go('charts'); }));
      fillSubjects(p.subject); paintShots();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!check(form)) return;
        const n = read();
        if (subject.value === '+' && !n.grades.length) { flag(form, 'newsubject', 'Choose a grade for it first.').focus(); return; }
        if (!photos.length && n.status !== 'hidden') { trouble.textContent = 'Add a photo, or choose Hidden for now.'; drop.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
        busy(form.querySelector('[type=submit]'), form.querySelector('[data-problem]'), async () => {
          n.id ||= `${slug(n.title)}-${uid()}`;
          for (const f of photos) if (f.blobs) { const key = `${n.id}-${uid()}`; for (const k of ['front', 'small', 'wall']) f[k] = await savePreview(`${key}-${k}.${f.blobs[k].type.split('/')[1]}`, f.blobs[k]); delete f.blobs; delete f.src; }
          n.photos = photos.map(({ front, small, wall, wide }) => ({ front, small, wall, wide }));
          if (photos[cover]) { const { front, small, wall } = photos[cover]; n.previews = { front, small, wall }; n.wide = !!photos[cover].wide; } else n.previews = {};
          if (subject.value === '+') {
            const name = form.elements.newsubject.value.trim(), s = slug(name);
            const more = n.grades.filter((g) => !list('subjects').some((x) => x.grade === g && x.slug === s)).map((g) => ({ id: `${g}-${s}`, grade: g, slug: s, name, hidden: false, sample: false }));
            if (more.length) await commit('subjects', [...list('subjects'), ...more]);
            n.subject = s;
          }
          const was = await commit('products', old ? list('products').map((x) => (x.id === n.id ? n : x)) : [n, ...list('products')]);
          changed = false; go('charts');
          toast(isNew ? `${n.title} is ${n.status === 'hidden' ? 'saved' : 'on the website'}` : 'Saved', { undo: async () => { await commit('products', was); dispatchEvent(new Event('hashchange')); } });
        }).catch(() => {});
      });
    },
  };
}
export { bundlePrice, picturesOf };
