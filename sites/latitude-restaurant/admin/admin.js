/* Latitude owner dashboard (vanilla JS, no libraries).
   Server mode (node server.js): sign in, edit, Publish -> the live website updates at once; every publish is kept in History.
   Preview mode (static hosting, e.g. Netlify Drop): edits are kept in this browser, "Preview on website" shows them,
   and Export gives the file (content/site-data.json) to upload to make them live. */
{
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mk = (k, s) => ({ get(n) { try { return s().getItem(n); } catch (e) { return null; } }, set(n, v) { try { s().setItem(n, v); } catch (e) {} }, del(n) { try { s().removeItem(n); } catch (e) {} } });
const local = mk('l', () => localStorage), session = mk('s', () => sessionStorage);
const clone = o => JSON.parse(JSON.stringify(o));
const digits = s => String(s || '').replace(/\D/g, '');
const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const S = { mode: 'static', auth: false, token: '', data: null, saved: '', base: '', undo: [], lastSnap: 0, lastField: '', images: {}, uploads: [], editing: null, photo: '', catPhoto: null };

const toast = (() => { const t = $('#toast'); let h; return m => { t.textContent = m; t.classList.add('is-on'); clearTimeout(h); h = setTimeout(() => t.classList.remove('is-on'), 2800); }; })();
function ask(text, yes = 'Yes') {
  const d = $('#confirmBox'); $('#confirmText').textContent = text; $('#confirmYes').textContent = yes; d.returnValue = ''; d.showModal();
  return new Promise(res => d.addEventListener('close', () => res(d.returnValue === 'yes'), { once: true }));
}
async function api(path, opts = {}) {
  const headers = { 'Content-Type': opts.type || 'application/json' }; if (S.token) headers.Authorization = 'Bearer ' + S.token;
  const r = await fetch('../api/' + path, { method: opts.method || 'GET', body: opts.body, headers, cache: 'no-store' });
  let body = null; try { body = await r.json(); } catch (e) {}
  if (r.status === 401 && path !== 'login') { S.token = ''; session.del('latitude-token'); showLogin('Your session ended. Please sign in again.'); }
  if (!r.ok) throw Object.assign(new Error((body && body.error) || `Something went wrong (${r.status}).`), { status: r.status, body });
  return body;
}

/* ---------- state ---------- */
const dirty = () => S.data && JSON.stringify(S.data) !== S.saved;
function setData(d, baseline) {
  S.data = clone(d);
  ['settings', 'hours'].forEach(k => { S.data[k] = S.data[k] || {}; });
  S.data.settings.announcement = S.data.settings.announcement || { on: false, text: '' };
  S.data.settings.promo = S.data.settings.promo || { eyebrow: '', line1: '', line2: '', text: '' };
  S.data.specials = S.data.specials || []; S.data.items = S.data.items || []; S.data.categories = normCats(S.data.categories, S.data.items);
  if (baseline) { S.saved = JSON.stringify(S.data); S.base = d.updated || ''; S.undo = []; }
  renderAll();
}
/* Undo: every button press is one step; typing in the same box is grouped into one step. */
function snap(field) {
  const now = Date.now();
  if (!field || field !== S.lastField || now - S.lastSnap > 1500) { S.undo.push(JSON.stringify(S.data)); if (S.undo.length > 80) S.undo.shift(); }
  S.lastSnap = now; S.lastField = field || '';
}
function change(fn, rerender, field) { snap(field); fn(); after(); if (rerender) rerender(); }
function after() {
  local.set('latitude-draft', JSON.stringify(S.data)); local.set('latitude-draft-base', S.base);
  updateStatus();
}
function updateStatus() {
  const st = $('#status'), d = dirty();
  st.className = 'pill ' + (d ? 'is-dirty' : 'is-saved');
  st.textContent = S.mode === 'server' ? (d ? 'Unsaved changes' : 'Published') : (d ? 'Draft (only in this browser)' : 'Same as the live site');
  $('#publish').disabled = !d || (S.mode === 'server' && !S.auth);
  $('#undo').disabled = !S.undo.length;
}
$('#undo').addEventListener('click', () => { const prev = S.undo.pop(); if (!prev) return; S.data = JSON.parse(prev); S.lastField = ''; renderAll(); after(); toast('Undone'); });

/* ---------- tabs ---------- */
$('.tabs').addEventListener('click', e => {
  const t = e.target.closest('.tab'); if (!t) return;
  openTab(t.dataset.tab);
});
function openTab(name) {
  $$('.tab').forEach(x => { const on = x.dataset.tab === name; x.classList.toggle('is-on', on); on ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'); });
  $$('.pane').forEach(p => { p.hidden = p.dataset.pane !== name; });
  if (name === 'history') renderHistory();
}

/* ---------- simple bound fields (settings, banner, promo) ---------- */
const getPath = p => p.split('.').reduce((o, k) => (o || {})[k], S.data);
const setPath = (p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => (o[k] = o[k] || {}), S.data)[last] = v; };
function renderBound() { $$('[data-bind]').forEach(el => { const v = getPath(el.dataset.bind); if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? ''; }); checkWa(); }
document.addEventListener('input', e => { const el = e.target.closest('[data-bind]'); if (!el) return; if (el.type === 'checkbox') return; change(() => setPath(el.dataset.bind, el.value), null, el.dataset.bind); if (el.id === 'waInput') checkWa(); });
document.addEventListener('change', e => { const el = e.target.closest('[data-bind]'); if (el && el.type === 'checkbox') change(() => setPath(el.dataset.bind, el.checked)); });
function checkWa() {
  const d = digits(S.data.settings.whatsapp), ok = d.length >= 10 && d.length <= 15;
  $('#waInput').setAttribute('aria-invalid', !ok); $('#waErr').textContent = ok ? '' : 'Enter the full number with the country code, e.g. 18765828898 for (876) 582-8898.';
  $('#waTest').href = ok ? `https://wa.me/${d}?text=${encodeURIComponent('Test from the Latitude owner dashboard: website orders will arrive here.')}` : '#';
  return ok;
}

/* ---------- menu ---------- */
const imgUrl = k => !k ? '' : k.startsWith('uploads/') ? '../' + k : S.images[k] ? `../assets/img/${k}-480.webp` : '';
/* Three menus on the website: food, the bar and soft drinks. Each category belongs to one of them. */
const MENUS = [['food', 'Food menu'], ['bar', 'Bar menu'], ['soft', 'Soft drinks']];
const MENU_NAME = Object.fromEntries(MENUS);
const guessMenu = n => /\b(sodas?|soft|juices?|waters?|malts?|energy|coconut|smoothies?|teas?|coffees?)\b/i.test(n) ? 'soft' : /bar|drink|rum|beer|wine|whisk|vodka|gin|liqueur|cocktail|stout|spirit/i.test(n) ? 'bar' : 'food';
function normCats(list, items) {
  const out = [];
  (list || []).forEach(c => {
    const name = String(typeof c === 'string' ? c : (c && c.name) || '').trim(); if (!name || out.some(x => x.name === name)) return;
    const menu = c && MENU_NAME[c.menu] ? c.menu : guessMenu(name), image = c && typeof c.image === 'string' ? c.image : '';
    out.push(image ? { name, menu, image } : { name, menu });
  });
  (items || []).forEach(i => { if (i.category && !out.some(x => x.name === i.category)) out.push({ name: i.category, menu: guessMenu(i.category) }); });
  return out;
}
const cats = () => S.data.categories;
const catNames = () => cats().map(c => c.name);
const menuOf = name => (cats().find(c => c.name === name) || {}).menu || 'food';
const noun = name => menuOf(name) === 'food' ? 'dish' : 'drink';
function renderItems() {
  const q = $('#itemSearch').value.trim().toLowerCase(), list = $('#itemList'), sel = $('#catFilter'), f = sel.value, cs = cats();
  sel.innerHTML = '<option value="">Everything</option>' + MENUS.map(([m, label]) => `<optgroup label="${label}"><option value="m:${m}"${f === 'm:' + m ? ' selected' : ''}>All of the ${label.toLowerCase()}</option>` +
    cs.filter(c => c.menu === m).map(c => `<option value="c:${esc(c.name)}"${f === 'c:' + c.name ? ' selected' : ''}>${esc(c.name)}</option>`).join('') + '</optgroup>').join('');
  if (sel.value !== f) sel.value = '';
  const fv = sel.value, show = c => !fv || fv === 'm:' + c.menu || fv === 'c:' + c.name;
  const html = MENUS.map(([m, label]) => {
    const groups = cs.filter(c => c.menu === m && show(c)).map(c => {
      const its = S.data.items.filter(i => i.category === c.name && (!q || (i.name + ' ' + i.desc + ' ' + i.tag).toLowerCase().includes(q)));
      if (!its.length) return '';
      return `<div class="group"><p class="group__title">${esc(c.name)} · ${its.length}</p>${its.map(it => {
        const u = imgUrl(it.image), out = it.available === false;
        return `<div class="item${out ? ' is-out' : ''}" data-id="${esc(it.id)}">${u ? `<img class="item__img" src="${esc(u)}" alt="" loading="lazy">` : '<span class="item__img">No photo</span>'}
          <div class="item__main"><div class="item__name">${esc(it.name)}${it.featured ? '<span class="t">Big card</span>' : ''}${out ? '<span class="t t--out">Sold out</span>' : ''}</div>
          <label class="item__price">Price <input value="${esc(it.price)}" data-price inputmode="decimal" placeholder="none" aria-label="Price for ${esc(it.name)}"></label></div>
          <div class="item__tools"><button type="button" class="ib sold" data-act="sold" aria-pressed="${out}">Sold out</button><button type="button" class="ib star" data-act="star" aria-pressed="${!!it.featured}" aria-label="Show ${esc(it.name)} as a big photo card" title="Big photo card">★</button><button type="button" class="ib" data-act="up" aria-label="Move ${esc(it.name)} up">↑</button><button type="button" class="ib" data-act="down" aria-label="Move ${esc(it.name)} down">↓</button><button type="button" class="ib" data-act="edit">Edit</button></div></div>`; }).join('')}</div>`;
    }).join('');
    return groups ? `<section class="menugroup" aria-label="${label}"><h3 class="menugroup__title">${label}</h3>${groups}</section>` : '';
  }).join('');
  list.innerHTML = html || `<p class="empty">${q ? 'Nothing matches your search.' : 'Nothing here yet. Add your first dish or drink.'}</p>`;
}
$('#itemSearch').addEventListener('input', renderItems);
$('#catFilter').addEventListener('change', renderItems);
$('#itemList').addEventListener('input', e => { if (!e.target.matches('[data-price]')) return; const it = item(e.target.closest('.item').dataset.id); change(() => { it.price = e.target.value.trim(); }, null, 'price:' + it.id); });
const item = id => S.data.items.find(i => i.id === id);
$('#itemList').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('.item').dataset.id, it = item(id), A = S.data.items;
  if (b.dataset.act === 'edit') return openItem(id);
  if (b.dataset.act === 'sold') change(() => { it.available = it.available === false; }, renderItems), toast(it.available === false ? `${it.name}: sold out today` : `${it.name} is back on`);
  if (b.dataset.act === 'star') { change(() => { it.featured = !it.featured; }, renderItems); const n = A.filter(i => i.featured && i.image && i.available !== false).length; if (it.featured && n > 6) toast('Only the first 6 starred dishes with photos show as big cards.'); }
  if (b.dataset.act === 'up' || b.dataset.act === 'down') {
    const i = A.indexOf(it), dir = b.dataset.act === 'up' ? -1 : 1; let j = i + dir;
    while (j >= 0 && j < A.length && A[j].category !== it.category) j += dir;
    if (j < 0 || j >= A.length) return;
    change(() => { [A[i], A[j]] = [A[j], A[i]]; }, renderItems);
    $(`.item[data-id="${CSS.escape(id)}"] [data-act="${b.dataset.act}"]`)?.focus();
  }
});

/* item sheet */
const sheet = $('#itemSheet'), iform = $('#itemForm');
function openItem(id) {
  const f = $('#catFilter').value, inMenu = f.startsWith('m:') && cats().find(c => c.menu === f.slice(2));
  const first = f.startsWith('c:') ? f.slice(2) : inMenu ? inMenu.name : (catNames()[0] || 'Menu');
  const it = id ? item(id) : { id: '', name: '', desc: '', price: '', category: first, tag: '', image: '', featured: false, available: true };
  S.editing = id || null; S.photo = it.image || '';
  sheetTitle(id, it.category); $('#deleteItem').hidden = !id; $('#itemErr').textContent = '';
  iform.name.value = it.name; iform.desc.value = it.desc; iform.price.value = it.price; iform.tag.value = it.tag;
  iform.category.innerHTML = MENUS.map(([m, label]) => { const cs = cats().filter(c => c.menu === m); return cs.length ? `<optgroup label="${label}">${cs.map(c => `<option value="${esc(c.name)}"${c.name === it.category ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>` : ''; }).join('');
  iform.available.checked = it.available !== false; iform.featured.checked = !!it.featured;
  renderPhotos(); sheet.showModal(); iform.name.focus();
}
function sheetTitle(id, cat) { const n = noun(cat); $('#sheetTitle').textContent = id ? `Edit ${n}` : `Add a ${n}`; $('#deleteItem').textContent = `Delete ${n}`; }
iform.category.addEventListener('change', () => sheetTitle(S.editing, iform.category.value));
/* photo picker: the same grid is used for a dish/drink (item sheet) and for the photo at the top of a drinks group */
function photoGrid(grid, label, hint, current) {
  const keys = [...S.uploads, ...Object.keys(S.images).filter(k => !/^(logo|hero|og|bg-)/.test(k)).sort()];
  if (current && imgUrl(current)) { const at = keys.indexOf(current); if (at > -1) keys.splice(at, 1); keys.unshift(current); }
  $(grid).innerHTML = `<button type="button" class="ph ph--none" data-ph="" aria-pressed="${!current}">No photo</button>` +
    keys.map(k => `<button type="button" class="ph" data-ph="${esc(k)}" aria-pressed="${k === current}" aria-label="Use photo ${esc(k.replace('uploads/', 'upload '))}"><img src="${esc(imgUrl(k))}" alt="" loading="lazy"></button>`).join('');
  $(label).hidden = !(S.mode === 'server' && S.auth);
  $(hint).textContent = S.mode === 'server' ? 'Pick one of the photos above, or upload a new one (it is resized for you).' : 'Pick one of the photos above. New photos can be uploaded when the site runs with its server (see README).';
}
function pickIn(grid, set) {
  $(grid).addEventListener('click', e => { const b = e.target.closest('[data-ph]'); if (!b) return; set(b.dataset.ph); $(grid).querySelectorAll('.ph').forEach(x => x.setAttribute('aria-pressed', x === b)); });
}
async function uploadPhoto(e, done) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    toast('Uploading photo…');
    const bmp = await createImageBitmap(f), sc = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    let blob = await new Promise(r => c.toBlob(r, 'image/webp', .82)); if (!blob || blob.type !== 'image/webp') blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    const res = await api('upload', { method: 'POST', body: blob, type: blob.type });
    S.uploads.unshift(res.path); done(res.path); toast('Photo uploaded');
  } catch (err) { toast(err.message || 'That photo could not be uploaded.'); }
}
const renderPhotos = () => photoGrid('#photoGrid', '#uploadLabel', '#uploadHint', S.photo);
pickIn('#photoGrid', k => { S.photo = k; });
$('#uploadInput').addEventListener('change', e => uploadPhoto(e, p => { S.photo = p; renderPhotos(); }));
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 50) || 'dish';
iform.addEventListener('submit', e => {
  if (!e.submitter || e.submitter.value !== 'save') return;
  const name = iform.name.value.trim();
  if (!name) { e.preventDefault(); iform.name.setAttribute('aria-invalid', 'true'); $('#itemErr').textContent = `Give the ${noun(iform.category.value)} a name.`; iform.name.focus(); return; }
  iform.name.removeAttribute('aria-invalid');
  const vals = { name, desc: iform.desc.value.trim(), price: iform.price.value.trim(), category: iform.category.value, tag: iform.tag.value.trim(),
    image: S.photo, available: iform.available.checked, featured: iform.featured.checked };
  change(() => {
    if (S.editing) Object.assign(item(S.editing), vals);
    else { let id = slug(name); while (item(id)) id += '-2'; S.data.items.push({ id, ...vals }); }
  }, renderItems);
  { const n = noun(vals.category); toast(S.editing ? `${n[0].toUpperCase() + n.slice(1)} updated` : `${n[0].toUpperCase() + n.slice(1)} added`); }
});
$('#addItem').addEventListener('click', () => openItem(null));
$('#deleteItem').addEventListener('click', async () => {
  const it = item(S.editing); sheet.close();
  if (await ask(`Delete "${it.name}" from the ${MENU_NAME[menuOf(it.category)].toLowerCase()}?`, 'Delete')) { change(() => { S.data.items = S.data.items.filter(i => i !== it); }, renderItems); toast('Deleted. Undo is at the top if that was a mistake.'); }
});

/* categories: grouped by menu; the order inside each menu is the order on the website */
function renderCats() {
  const cs = cats();
  $('#catList').innerHTML = MENUS.map(([m, label]) => {
    const mine = cs.map((c, i) => ({ c, i })).filter(x => x.c.menu === m);
    return `<li class="cats__menu">${label}</li>` + (mine.length ? mine.map(({ c, i }, k) => { const n = S.data.items.filter(x => x.category === c.name).length, what = m === 'food' ? 'dish' : 'drink';
      const u = m === 'food' ? '' : imgUrl(c.image), photo = m === 'food' ? '' : `<button type="button" class="cph" data-cphoto aria-label="${u ? 'Change the' : 'Add a'} photo for ${esc(c.name)}" title="Photo at the top of ${esc(c.name)} on the website">${u ? `<img src="${esc(u)}" alt="">` : '<span>+ Photo</span>'}</button>`;
      return `<li data-i="${i}">${photo}<label class="sr" for="cat${i}">Category name</label><input id="cat${i}" value="${esc(c.name)}" maxlength="40" data-cat="${esc(c.name)}"><span class="count">${n} ${what}${n === 1 ? '' : what === 'dish' ? 'es' : 's'}</span>
        <label class="sr" for="catm${i}">Which menu ${esc(c.name)} is on</label><select id="catm${i}" data-cmenu>${MENUS.map(([v, l]) => `<option value="${v}"${v === m ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="ib" data-cmove="-1" aria-label="Move ${esc(c.name)} up"${k ? '' : ' disabled'}>↑</button><button type="button" class="ib" data-cmove="1" aria-label="Move ${esc(c.name)} down"${k < mine.length - 1 ? '' : ' disabled'}>↓</button>
        <button type="button" class="ib" data-cdel aria-label="Delete ${esc(c.name)}"${n ? ` disabled title="Move or delete its ${what === 'dish' ? 'dishes' : 'drinks'} first"` : ''}>Delete</button></li>`; }).join('') : '<li class="cats__none">No categories yet.</li>');
  }).join('');
}
$('#catList').addEventListener('change', e => {
  const li = e.target.closest('li[data-i]'); if (!li) return; const c = cats()[+li.dataset.i];
  const ms = e.target.closest('[data-cmenu]');
  if (ms) { const to = ms.value; change(() => { c.menu = to; }, () => { renderCats(); renderItems(); }); $(`#catList li[data-i="${li.dataset.i}"] [data-cmenu]`)?.focus(); return toast(`${c.name} is now on the ${MENU_NAME[to].toLowerCase()}`); }
  const inp = e.target.closest('[data-cat]'); if (!inp) return; const old = inp.dataset.cat, nw = inp.value.trim();
  if (!nw || nw === old) { inp.value = old; return; }
  if (catNames().includes(nw)) { toast('There is already a category with that name.'); inp.value = old; return; }
  change(() => { c.name = nw; S.data.items.forEach(i => { if (i.category === old) i.category = nw; }); }, () => { renderCats(); renderItems(); });
  toast('Category renamed');
});
$('#catList').addEventListener('click', e => {
  const li = e.target.closest('li[data-i]'); if (!li) return; const i = +li.dataset.i, c = cats(), me = c[i];
  if (e.target.closest('[data-cphoto]')) return openCatPhoto(i);
  const mv = e.target.closest('[data-cmove]');
  if (mv) {
    const dir = +mv.dataset.cmove; let j = i + dir; while (j >= 0 && j < c.length && c[j].menu !== me.menu) j += dir;
    if (j < 0 || j >= c.length) return;
    change(() => { [c[i], c[j]] = [c[j], c[i]]; }, () => { renderCats(); renderItems(); });
    const btn = $(`#catList li[data-i="${j}"] [data-cmove="${mv.dataset.cmove}"]`); (btn && !btn.disabled ? btn : $(`#catList li[data-i="${j}"] [data-cmove]:not([disabled])`))?.focus();
  }
  if (e.target.closest('[data-cdel]')) { change(() => { S.data.categories = c.filter((_, k) => k !== i); }, () => { renderCats(); renderItems(); }); toast(`${me.name} deleted`); }
});
/* the photo at the top of a drinks group on the website */
const csheet = $('#catPhotoSheet');
function openCatPhoto(i) {
  const c = cats()[i]; S.catPhoto = { i, name: c.name, photo: c.image || '' };
  $('#catPhotoTitle').textContent = `Photo for ${c.name}`;
  photoGrid('#catPhotoGrid', '#catUploadLabel', '#catUploadHint', S.catPhoto.photo); csheet.showModal();
}
pickIn('#catPhotoGrid', k => { S.catPhoto.photo = k; });
$('#catUploadInput').addEventListener('change', e => uploadPhoto(e, p => { S.catPhoto.photo = p; photoGrid('#catPhotoGrid', '#catUploadLabel', '#catUploadHint', p); }));
$('#catPhotoForm').addEventListener('submit', e => {
  if (!e.submitter || e.submitter.value !== 'save') return;
  const c = cats()[S.catPhoto.i], k = S.catPhoto.photo; if (!c || c.name !== S.catPhoto.name || (c.image || '') === k) return;
  change(() => { if (k) c.image = k; else Reflect.deleteProperty(c, 'image'); }, renderCats);
  toast(k ? `New photo for ${c.name}` : `${c.name} has no photo now`);
});
$('#catForm').addEventListener('submit', e => {
  e.preventDefault(); const v = $('#newCat').value.trim(), m = $('#newCatMenu').value; if (!v) return;
  if (catNames().includes(v)) return toast('That category already exists.');
  change(() => { S.data.categories = [...cats(), { name: v, menu: MENU_NAME[m] ? m : 'food' }]; }, () => { renderCats(); renderItems(); }); $('#newCat').value = ''; toast(`${v} added to the ${MENU_NAME[m].toLowerCase()}`);
});

/* ---------- specials ---------- */
function renderSpecials() {
  const L = S.data.specials;
  $('#specialList').innerHTML = L.length ? L.map((s, i) => `<li data-i="${i}"><label class="switch"><input type="checkbox" data-sf="on"${s.on ? ' checked' : ''}><span>Show</span></label>
    <div><label>When<input data-sf="day" value="${esc(s.day)}" maxlength="30" placeholder="Every Tuesday"></label><label>Name<input data-sf="title" value="${esc(s.title)}" maxlength="60"></label></div>
    <label>Details<textarea data-sf="desc" rows="3" maxlength="160">${esc(s.desc)}</textarea></label>
    <div class="item__tools"><button type="button" class="ib" data-smove="-1" aria-label="Move up"${i ? '' : ' disabled'}>↑</button><button type="button" class="ib" data-smove="1" aria-label="Move down"${i < L.length - 1 ? '' : ' disabled'}>↓</button><button type="button" class="ib" data-sdel>Delete</button></div></li>`).join('')
    : '<p class="empty">No specials. Add one for happy hour, a weekly night or an event.</p>';
}
$('#specialList').addEventListener('input', e => { const f = e.target.dataset.sf; if (!f || f === 'on') return; const i = +e.target.closest('li').dataset.i, s = S.data.specials[i]; change(() => { s[f] = e.target.value; }, null, 'sp:' + i + f); });
$('#specialList').addEventListener('change', e => { if (e.target.dataset.sf === 'on') { const s = S.data.specials[+e.target.closest('li').dataset.i]; change(() => { s.on = e.target.checked; }); } });
$('#specialList').addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li) return; const i = +li.dataset.i, L = S.data.specials, mv = e.target.closest('[data-smove]');
  if (mv) { const j = i + +mv.dataset.smove; change(() => { [L[i], L[j]] = [L[j], L[i]]; }, renderSpecials); }
  if (e.target.closest('[data-sdel]')) change(() => { L.splice(i, 1); }, renderSpecials);
});
$('#addSpecial').addEventListener('click', () => { change(() => { S.data.specials.push({ id: 'sp' + Date.now().toString(36), on: true, day: '', title: '', desc: '' }); }, renderSpecials); $('#specialList li:last-child [data-sf="day"]').focus(); });

/* ---------- hours ---------- */
function renderHours() {
  $('#hoursList').innerHTML = DAYS.map(([k, n]) => { const rs = S.data.hours[k] || [];
    return `<div class="day" data-day="${k}"><span class="day__name">${n}</span><div class="ranges">${rs.length ? rs.map((r, i) =>
      `<div class="range" data-r="${i}"><label class="sr" for="${k}${i}a">${n} opens</label><input type="time" id="${k}${i}a" data-h="0" value="${esc(r[0])}"><span class="to">to</span><label class="sr" for="${k}${i}b">${n} closes</label><input type="time" id="${k}${i}b" data-h="1" value="${esc(r[1])}"><button type="button" class="ib" data-hdel aria-label="Remove these ${n} hours">×</button></div>`).join('')
      : '<span class="closed">Closed</span>'}<div><button type="button" class="b" data-hadd${rs.length >= 3 ? ' hidden' : ''}>${rs.length ? '+ Add another time' : '+ Add opening hours'}</button></div></div></div>`; }).join('');
}
$('#hoursList').addEventListener('change', e => {
  const inp = e.target.closest('[data-h]'); if (!inp) return; const k = inp.closest('.day').dataset.day, i = +inp.closest('.range').dataset.r;
  change(() => { S.data.hours[k][i][+inp.dataset.h] = inp.value; });
});
$('#hoursList').addEventListener('click', e => {
  const day = e.target.closest('.day'); if (!day) return; const k = day.dataset.day;
  if (e.target.closest('[data-hadd]')) { change(() => { (S.data.hours[k] = S.data.hours[k] || []).push(S.data.hours[k].length ? ['18:00', '23:00'] : ['11:00', '22:00']); }, renderHours); $$(`.day[data-day="${k}"] .range input`).slice(-2)[0]?.focus(); }
  if (e.target.closest('[data-hdel]')) change(() => { S.data.hours[k].splice(+e.target.closest('.range').dataset.r, 1); }, renderHours);
});
$('#copyMon').addEventListener('click', async () => { if (await ask('Give every day the same hours as Monday?', 'Copy')) change(() => { DAYS.forEach(([k]) => { S.data.hours[k] = clone(S.data.hours.mon || []); }); }, renderHours); });

/* ---------- order types ---------- */
function renderTypes() {
  const cur = S.data.settings.orderTypes || [], all = [...new Set(['Delivery', 'Pick-up', 'Dine-in', ...cur])];
  $('#orderTypes').innerHTML = all.map(t => `<label class="switch"><input type="checkbox" value="${esc(t)}"${cur.includes(t) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('');
}
$('#orderTypes').addEventListener('change', e => {
  const on = $$('#orderTypes input:checked').map(x => x.value);
  if (!on.length) { e.target.checked = true; return toast('Keep at least one way to order.'); }
  change(() => { S.data.settings.orderTypes = on; });
});

/* ---------- history / export ---------- */
async function renderHistory() {
  const card = $('#historyCard');
  if (S.mode === 'server') {
    $('#historyTitle').textContent = 'History'; $('#historyLead').textContent = 'Every time you publish, the version before it is kept (the last 30). Loading one puts it in the editor; press Publish to make it live again.';
    card.innerHTML = '<p class="hint">Loading…</p>';
    try {
      const h = await api('history');
      card.innerHTML = h.length ? h.map(v => `<div class="hist"><div><strong>${esc(new Date(v.updated).toLocaleString('en-JM', { dateStyle: 'medium', timeStyle: 'short' }))}</strong> <span>· ${v.items} dishes</span></div><button type="button" class="b" data-load="${esc(v.id)}">Load this version</button></div>`).join('')
        : '<p class="empty">Nothing yet. After your first publish, older versions appear here.</p>';
    } catch (e) { card.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    return;
  }
  $('#historyTitle').textContent = 'Export & import';
  $('#historyLead').textContent = 'This copy of the website has no server, so changes live in this browser. To make them live, export the file and replace content/site-data.json in the website folder (your web team can do this), then redeploy.';
  card.innerHTML = `<div class="row-head"><h3>Your current menu file</h3><span></span></div>
    <p><a class="b b--primary" id="dl" download="site-data.json" href="#">Download site-data.json</a> <button type="button" class="b" id="copyJson">Copy to clipboard</button> <button type="button" class="b b--danger" id="discard">Discard draft</button></p>
    <label>site-data.json<textarea class="json" id="jsonOut" readonly rows="8"></textarea></label>
    <h3>Import a file</h3><p class="hint">Paste the contents of a site-data.json file and press Load.</p>
    <label class="sr" for="jsonIn">Paste site-data.json</label><textarea class="json" id="jsonIn" rows="5" placeholder='{"settings": …}'></textarea>
    <p><button type="button" class="b" id="loadJson">Load</button></p>`;
  const txt = JSON.stringify({ ...S.data, updated: new Date().toISOString() }, null, 1);
  $('#jsonOut').value = txt; $('#dl').href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
  $('#copyJson').addEventListener('click', () => navigator.clipboard.writeText(txt).then(() => toast('Copied'), () => { $('#jsonOut').select(); toast('Select all and copy it from the box'); }));
  $('#discard').addEventListener('click', async () => { if (await ask('Throw away your draft and go back to what is live?', 'Discard')) { change(() => { S.data = JSON.parse(S.saved); }, renderAll); local.del('latitude-preview'); toast('Draft discarded'); } });
  $('#loadJson').addEventListener('click', () => { try { const d = JSON.parse($('#jsonIn').value); if (!Array.isArray(d.items) || !d.settings) throw 0; snap(); setData(d); after(); toast('Loaded. Check it, then Preview.'); } catch (e) { toast('That is not a valid site-data.json file.'); } });
}
$('#historyCard').addEventListener('click', async e => {
  const b = e.target.closest('[data-load]'); if (!b) return;
  try { const d = await api('history/' + b.dataset.load); snap(); setData(d); after(); toast('Loaded into the editor. Press Publish to make it live.'); } catch (err) { toast(err.message); }
});

/* ---------- publish / preview / sign in ---------- */
function problems() {
  if (!checkWa()) return 'Fix the WhatsApp number first (WhatsApp & settings).';
  const noName = S.data.items.find(i => !String(i.name || '').trim()); if (noName) return 'Every dish and drink needs a name.';
  for (const [k, n] of DAYS) for (const r of S.data.hours[k] || []) if (!r[0] || !r[1] || r[0] === r[1]) return `Check the ${n} hours.`;
  return '';
}
$('#publish').addEventListener('click', async () => {
  const p = problems(); if (p) return toast(p);
  if (S.mode !== 'server') { local.set('latitude-draft', JSON.stringify(S.data)); openTab('history'); $('#main').scrollIntoView({ behavior: 'smooth' }); return; }
  const btn = $('#publish'); btn.disabled = true; btn.textContent = 'Publishing…';
  try {
    const r = await api('site', { method: 'PUT', body: JSON.stringify({ data: S.data, base: S.base }) });
    setData(r.data, true); local.del('latitude-draft'); local.del('latitude-draft-base'); local.del('latitude-preview');
    toast('Published! The website is updated.');
  } catch (e) {
    if (e.status === 409 && await ask(e.message + ' Load the latest version now? (Your edits here will be replaced.)', 'Load latest')) setData(e.body.current, true);
    else if (e.status !== 409) toast(e.message);
  } finally { btn.textContent = 'Publish changes'; updateStatus(); }
});
$('#previewBtn').addEventListener('click', () => { local.set('latitude-draft', JSON.stringify(S.data)); local.set('latitude-preview', '1'); });
function showLogin(msg) { $('#app').hidden = true; $('#login').hidden = false; $('.top__actions').hidden = true; $('#status').hidden = true; $('#loginErr').textContent = msg || ''; $('#loginForm').password.focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); const pw = e.target.password.value; $('#loginErr').textContent = '';
  try { const r = await api('login', { method: 'POST', body: JSON.stringify({ password: pw }) }); S.token = r.token; session.set('latitude-token', r.token); e.target.password.value = ''; startServer(); }
  catch (err) { $('#loginErr').textContent = err.message; }
});
$('#logout').addEventListener('click', async () => { try { await api('logout', { method: 'POST' }); } catch (e) {} S.token = ''; session.del('latitude-token'); showLogin('Signed out.'); });

function renderAll() { renderBound(); renderItems(); renderCats(); renderSpecials(); renderHours(); renderTypes(); updateStatus(); if (!$('[data-pane="history"]').hidden) renderHistory(); }
function showApp() { $('#login').hidden = true; $('#app').hidden = false; $('.top__actions').hidden = false; $('#status').hidden = false; }
function restoreDraft(live) {
  const raw = local.get('latitude-draft'), base = local.get('latitude-draft-base');
  if (!raw || base !== (live.updated || '')) return false;
  try { const d = JSON.parse(raw); if (JSON.stringify(d) === JSON.stringify(live) || !Array.isArray(d.items)) return false; snap(); setData(d); updateStatus(); return true; } catch (e) { return false; }
}
async function startServer() {
  showApp(); $('#logout').hidden = !S.auth; $('#publish').textContent = 'Publish changes';
  const note = $('#modeNote');
  if (!S.auth) { note.hidden = false; note.innerHTML = '<strong>Read-only.</strong> The server has no ADMIN_PASSWORD set, so nobody can publish. Set it and restart the server (see README).'; }
  try {
    const live = await api('site'); setData(live, true);
    if (restoreDraft(live)) { note.hidden = false; note.innerHTML = '<strong>Welcome back.</strong> Your unpublished changes were restored. Press Publish to make them live, or Undo to drop them.'; }
    if (S.auth) S.uploads = await api('uploads').catch(() => []);
  } catch (e) { $('#status').textContent = 'Could not load'; $('#status').className = 'pill is-error'; toast(e.message); }
}
async function startStatic() {
  showApp(); $('#historyTab').textContent = 'Export'; $('#publish').textContent = 'Export changes';
  const note = $('#modeNote'); note.hidden = false;
  note.innerHTML = '<strong>Preview mode.</strong> This copy of the website runs without its server, so your changes are kept in this browser only. Use <em>Preview on website</em> to see them. To make them live for everyone, use <em>Export</em>, or run the site with its server so <em>Publish</em> updates it instantly (see README).';
  let live = null;
  try { const r = await fetch('../content/site-data.json', { cache: 'no-cache' }); if (r.ok) live = await r.json(); } catch (e) {}
  if (!live) { $('#status').textContent = 'Could not load the menu'; $('#status').className = 'pill is-error'; return; }
  setData(live, true);
  const raw = local.get('latitude-draft');
  if (raw) try { const d = JSON.parse(raw); if (Array.isArray(d.items) && JSON.stringify(d) !== S.saved) { snap(); setData(d); updateStatus(); toast('Your draft from last time was restored.'); } } catch (e) {}
}
(async () => {
  try { const r = await fetch('../content/images.json'); if (r.ok) S.images = await r.json(); } catch (e) {}
  let st = null;
  try { const r = await fetch('../api/status', { cache: 'no-store' }); if (r.ok && (r.headers.get('content-type') || '').includes('json')) st = await r.json(); } catch (e) {}
  if (st && st.mode === 'server') {
    S.mode = 'server'; S.auth = !!st.auth; S.token = session.get('latitude-token') || '';
    if (S.auth && !S.token) return showLogin();
    return startServer();
  }
  startStatic();
})();
}
