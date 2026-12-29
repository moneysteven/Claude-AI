import { bundlePrice, getSubjects, getTypes, pic, picturesOf, placeOf, priceOf, STATUS } from '../../../assets/js/core/catalog.js';
import { money } from '../../../assets/js/core/format.js';
import { getSettings } from '../../../assets/js/core/settings.js';
import { card } from '../../../assets/js/ui/card.js';
import { busy, check, clearAsYouType, field, flag, values } from '../../../assets/js/ui/form.js';
import { commit, list, savePreview } from '../data.js';
import { cropper, makePreviews, readPhoto } from '../photos.js';
import { ask, attempt, chips, empty, esc, go, grip, head, icon, reorder, slug, sortable, to, tag, toast, toggle, uid } from '../ui.js';
import { removeSamples } from './home.js';

const filter = { q: '', grade: '', status: '' };
const thumb = (p) => (p.previews.small ? `<img src="${esc(pic(p.previews.small))}" alt="" draggable="false">` : icon('camera'));
const words = (p) => `${p.title} ${placeOf(p)}`.toLowerCase();

export default function charts() {
  const row = (p) => `<li data-id="${esc(p.id)}" class="${p.status === 'hidden' ? 'off' : ''}">${grip(p.title)}<a class="who" href="${to(`charts/${p.id}`)}"><span class="thumb${p.wide ? ' wide' : ''}">${thumb(p)}</span><span><strong>${esc(p.title)}</strong><small>${p.sample ? 'Sample. ' : ''}${esc(placeOf(p))}</small></span></a>
    <span class="cost">${money(priceOf(p))}</span>${tag(p.status, STATUS[p.status])}
    <button class="icon-btn star" type="button" data-star aria-pressed="${p.featured}" aria-label="Show ${esc(p.title)} on the home page">${icon('star')}</button>
    <details class="more-menu"><summary class="icon-btn" aria-label="More for ${esc(p.title)}">${icon('menu')}</summary><div class="glass"><button type="button" data-copy>${icon('copy')}Duplicate</button><button type="button" data-hide>${icon('eye')}${p.status === 'hidden' ? 'Show on website' : 'Hide from website'}</button><button type="button" data-delete>${icon('trash')}Delete</button></div></details></li>`;
  const all = list('products'), samples = all.some((p) => p.sample);
  return {
    html: `${head('Charts', { sub: all.length ? `${all.length} in your shop. <span class="off-phone">Tap the star to show one on the home page.</span><span class="on-phone">Starred ones show on the home page.</span>` : '', action: `<a class="btn" href="${to('charts/new')}">${icon('plus')}Add a chart</a>` })}
      ${all.length ? `<div class="finder"><label class="find">${icon('search')}<input type="search" placeholder="Search charts" aria-label="Search charts" value="${esc(filter.q)}"></label><button class="round glass on-phone" type="button" data-more-filters aria-expanded="false" aria-label="Filters">${icon('filter')}</button>
        <select aria-label="Grade" data-f="grade"><option value="">All grades</option>${list('grades').map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
        <select aria-label="Status" data-f="status"><option value="">Any status</option>${Object.entries(STATUS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
      <ul class="rows sort card-glass" data-list></ul><p class="none-found soft" hidden>No charts match. Try a shorter word.</p>${samples ? '<p class="foot-act"><button class="btn clear" type="button" data-samples>Remove all sample charts</button></p>' : ''}` : empty('No charts yet', 'Add a photo, a title and a grade. It takes less than a minute.', `<a class="btn" href="${to('charts/new')}">Add your first chart</a>`)}`,
    mount(root) {
      const box = root.querySelector('[data-list]');
      if (!box) return;
      root.querySelector('[data-more-filters]').addEventListener('click', (e) => { const on = root.querySelector('.finder').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(on)); });
      const paint = () => {
        const q = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
        const show = list('products').filter((p) => q.every((w) => words(p).includes(w)) && (!filter.grade || p.grades.includes(filter.grade)) && (!filter.status || p.status === filter.status));
        box.innerHTML = show.map(row).join(''); box.hidden = !show.length; root.querySelector('.none-found').hidden = !!show.length;
      };
      paint();
      root.querySelector('.find input').addEventListener('input', (e) => { filter.q = e.target.value; paint(); });
      root.querySelectorAll('[data-f]').forEach((s) => { s.value = filter[s.dataset.f]; s.addEventListener('change', () => { filter[s.dataset.f] = s.value; paint(); }); });
      const save = (next, text) => attempt(async () => { const was = await commit('products', next); paint(); toast(text, { undo: async () => { await commit('products', was); paint(); } }); });
      sortable(box, (ids) => save(reorder(list('products'), ids), 'New order saved'));
      root.querySelector('[data-samples]')?.addEventListener('click', async () => { if (await removeSamples()) dispatchEvent(new Event('hashchange')); });
      box.addEventListener('click', async (e) => {
        const b = e.target.closest('button'), p = b && list('products').find((x) => x.id === b.closest('[data-id]').dataset.id);
        if (!p || b.matches('[data-grip]')) return;
        const swap = (x) => list('products').map((y) => (y.id === p.id ? { ...y, ...x } : y));
        if (b.matches('[data-star]')) save(swap({ featured: !p.featured }), p.featured ? 'Taken off the home page' : 'Now on the home page');
        if (b.matches('[data-hide]')) save(swap({ status: p.status === 'hidden' ? 'available' : 'hidden' }), p.status === 'hidden' ? `${p.title} is back on the website` : `${p.title} is hidden`);
        if (b.matches('[data-copy]')) { const i = list('products').indexOf(p), n = structuredClone(p); Object.assign(n, { id: `${slug(p.title)}-${uid()}`, title: `${p.title} (copy)`, status: 'hidden', featured: false }); save(list('products').toSpliced(i + 1, 0, n), 'Copied. The copy is hidden until you are ready.'); }
        if (b.matches('[data-delete]')) removeChart(p, paint);
      });
    },
  };
}

async function removeChart(p, after) {
  const inside = list('bundles').filter((b) => b.products.includes(p.id));
  if (!await ask(`Delete ${p.title}?`, `It comes off the website${inside.length ? ` and out of ${inside.map((b) => b.name).join(', ')}` : ''}. Past orders keep it.`)) return;
  await attempt(async () => {
    const bundles = list('bundles');
    if (inside.length) await commit('bundles', bundles.map((b) => (inside.includes(b) ? { ...b, products: b.products.filter((x) => x !== p.id), published: b.published && b.products.length > 2 } : b)));
    const was = await commit('products', list('products').filter((x) => x.id !== p.id));
    after();
    toast(`${p.title} deleted`, { undo: async () => { await commit('products', was); if (inside.length) await commit('bundles', bundles); after(); } });
  });
}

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
        <section class="card-glass stack"><h2>On the website</h2>${chips('status', Object.entries(STATUS), p.status)}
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
