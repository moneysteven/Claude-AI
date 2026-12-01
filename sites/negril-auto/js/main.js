/* ==========================================================================
   DATA: edit the business details here (everything else reads from this).
   Phone: show the local format in `phone`, digits only (country code first) in `tel` / `whatsapp`.
   Hours: 24h "HH:MM" pairs per day, e.g. mon: [['08:00','17:00']]. Empty [] = closed. Leave all empty to hide hours.
   ========================================================================== */
const BIZ = {
  // Source: credits.md supplied with the client's media (their archived website, Google listing, Trade Board list), Dec 2026.
  name: 'Negril Auto',
  tz: 'America/Jamaica',
  phone: '(876) 955-7861', tel: '18769557861',
  phone2: '', tel2: '',               // 876-542-3007 appeared only on third-party ads, so it is not shown
  whatsapp: '',                       // TODO: digits only, e.g. '18765551234' (adds WhatsApp buttons)
  email: 'info@negrilauto.com',
  address: 'Bay Road, Little London, Westmoreland, Jamaica',
  mapQuery: '18.237612,-78.198419',   // Google plus code 6RQ2+2JW
  hours: { mon: [['09:00', '17:00']], tue: [['09:00', '17:00']], wed: [['09:00', '17:00']], thu: [['09:00', '17:00']], fri: [['09:00', '17:00']],
           sat: [['09:00', '17:00']], sun: [] },
  socials: { instagram: 'https://www.instagram.com/negrilauto/', facebook: 'https://www.facebook.com/negrilauto', tiktok: '' },
  // Catalog: a starter list of common parts and accessories, grouped by department, plus their recent listings. No prices (ask for a quote).
  // TODO: confirm with the client what they stock. Add `price: 'JMD $...'` to show a price instead of the Ask button.
  catalog: [
    { name: 'Seat Covers', desc: 'Protect and refresh your seats.', category: 'Accessories', tag: 'Popular' },
    { name: 'Floor Mats', desc: 'Keep mud and water off your carpet.', category: 'Accessories' },
    { name: 'Steering Wheel Covers', desc: 'Better grip and a fresh look.', category: 'Accessories' },
    { name: 'LED Bulbs & Light Bars', desc: 'Brighter lighting upgrades.', category: 'Accessories' },
    { name: 'Phone Mounts & Chargers', desc: 'Handy extras for the road.', category: 'Accessories' },
    { name: 'Car Care', desc: 'Wash, wax, polish and cleaning supplies.', category: 'Accessories' },
    { name: 'Air Fresheners', desc: 'Keep the cabin smelling fresh.', category: 'Accessories' },
    { name: 'Spark Plugs & Ignition Coils', desc: 'Ignition parts for a clean, reliable start.', category: 'Engine' },
    { name: 'Timing Belts & Chains', desc: 'Keep your engine in time.', category: 'Engine' },
    { name: 'Gaskets & Seals', desc: 'Head gaskets, valve cover gaskets and oil seals.', category: 'Engine' },
    { name: 'Water Pumps & Thermostats', desc: 'Cooling parts that keep temperatures in check.', category: 'Engine' },
    { name: 'Engine Mounts', desc: 'Cut vibration and keep the engine steady.', category: 'Engine' },
    { name: 'Serpentine & Drive Belts', desc: 'Belts that run the alternator, A/C and more.', category: 'Engine' },
    { name: 'Headlight Assemblies', desc: 'Complete housings for a clear, bright beam.', category: 'Lighting' },
    { name: 'Headlight Bulbs', desc: 'Replacement bulbs for low and high beam.', category: 'Lighting' },
    { name: 'Tail Lights', desc: 'Rear light housings and lenses.', category: 'Lighting' },
    { name: 'Fog Lights', desc: 'Extra light for rain and low visibility.', category: 'Lighting' },
    { name: 'Signal & Indicator Bulbs', desc: 'Small bulbs for signals, brake lights and more.', category: 'Lighting' },
    { name: 'Hino Ranger Power Steering Pump', desc: 'Power steering pump for the Hino Ranger. Photos above.', category: 'Steering & Suspension', tag: 'Recently listed' },
    { name: 'Shock Absorbers & Struts', desc: 'Ride control for a smoother, safer drive.', category: 'Steering & Suspension', tag: 'Popular' },
    { name: 'Coil Springs', desc: 'Restore ride height and support.', category: 'Steering & Suspension' },
    { name: 'Control Arms & Bushings', desc: 'Keep your wheels aligned and the ride tight.', category: 'Steering & Suspension' },
    { name: 'Ball Joints & Tie Rod Ends', desc: 'Steering and suspension joints.', category: 'Steering & Suspension' },
    { name: 'Sway Bar Links', desc: 'Less body roll through the corners.', category: 'Steering & Suspension' },
    { name: 'Wheel Bearings & Hubs', desc: 'Quiet, smooth-rolling wheels.', category: 'Steering & Suspension' },
    { name: 'Hino Ranger Gearbox', desc: 'Listed as J05D / J07E. Photo above.', category: 'Drivetrain', tag: 'Recently listed' },
    { name: 'Gearboxes', desc: 'Gearboxes for cars, vans and trucks. Ask for your model.', category: 'Drivetrain' },
    { name: 'Brake Pads & Shoes', desc: 'Stopping power for front and rear.', category: 'Brakes', tag: 'Popular' },
    { name: 'Rotors & Drums', desc: 'Smooth, even braking surfaces.', category: 'Brakes' },
    { name: 'Calipers', desc: 'Calipers and caliper parts.', category: 'Brakes' },
    { name: 'Brake Hoses & Lines', desc: 'Keep brake fluid where it belongs.', category: 'Brakes' },
    { name: 'Car Batteries', desc: 'Reliable starts, every morning.', category: 'Electrical', tag: 'Popular' },
    { name: '4HL1 Alternator', desc: 'Alternator for the 4HL1 engine. Photos above.', category: 'Electrical', tag: 'Recently listed' },
    { name: 'Alternators & Starters', desc: 'Charging and starting system parts.', category: 'Electrical' },
    { name: 'Sensors', desc: 'Oxygen, ABS, temperature and other sensors.', category: 'Electrical' },
    { name: 'Fuses, Relays & Switches', desc: 'Small parts that keep circuits running.', category: 'Electrical' },
    { name: 'Engine Oil', desc: 'Oil for regular services and top-ups.', category: 'Oils & Fluids' },
    { name: 'Oil, Air & Fuel Filters', desc: 'Filters for regular servicing.', category: 'Oils & Fluids', tag: 'Service' },
    { name: 'Coolant & Antifreeze', desc: 'Keep your engine cool.', category: 'Oils & Fluids' },
    { name: 'Brake, Transmission & Steering Fluid', desc: 'The right fluid for each system.', category: 'Oils & Fluids' },
    { name: 'Radiators & Hoses', desc: 'Cooling system parts and hoses.', category: 'Cooling & Exhaust' },
    { name: 'Cooling Fans', desc: 'Radiator and condenser fans.', category: 'Cooling & Exhaust' },
    { name: 'Mufflers & Exhaust Pipes', desc: 'Exhaust parts and pipes.', category: 'Cooling & Exhaust' },
    { name: 'Nose Cuts', desc: 'Complete front-end sections, for example for the Toyota Hiace.', category: 'Body & Exterior' },
    { name: 'Bonnets & Bumpers', desc: 'Front-end body panels.', category: 'Body & Exterior' },
    { name: 'Side Mirrors', desc: 'Replacement mirrors and glass.', category: 'Body & Exterior' },
    { name: 'Bumpers & Grilles', desc: 'Front and rear body parts.', category: 'Body & Exterior' },
    { name: 'Wiper Blades', desc: 'Clear view in the rain.', category: 'Body & Exterior' },
  ],
};

/* ---------- opening intro ---------- */
const op = document.getElementById('opener'), R = document.documentElement;
if (op && R.classList.contains('opener-on')) {
  const v = op.querySelector('video'); let stage = 0;
  const reveal = () => {
    if (stage === 2) return; stage = 2;
    try { sessionStorage.setItem('opener-seen', '1'); } catch (e) {}
    op.classList.add('is-out'); R.classList.remove('opener-on');
    setTimeout(() => { v.pause(); op.remove(); }, 1100);
  };
  const logo = () => { if (stage) return; stage = 1; op.classList.add('is-logo'); setTimeout(reveal, 1250); };
  const started = () => { op.classList.add('is-playing'); v.classList.add('is-playing'); };
  if (!v.paused && v.readyState > 2) started(); else v.addEventListener('playing', started, { once: true });
  v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime > v.duration - .45) logo(); });
  v.addEventListener('ended', logo);
  v.addEventListener('error', logo, true);
  setTimeout(() => { if (!op.classList.contains('is-playing')) logo(); }, 2200);
  setTimeout(logo, Math.max(0, 6500 - performance.now()));
  op.querySelector('[data-opener-skip]').addEventListener('click', reveal);
  addEventListener('keydown', e => { if (e.key === 'Escape' && stage < 2) reveal(); });
}

/* ---------- helpers ---------- */
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = !!(navigator.connection && navigator.connection.saveData);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IC = {
  wa: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.6 11.6 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z"/></svg>',
  tel: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M3 5h18v14H3zM3 6l9 7 9-7"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 22s7-6.3 7-12a7 7 0 0 0-14 0c0 5.7 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};
const waLink = msg => BIZ.whatsapp ? `https://wa.me/${BIZ.whatsapp}?text=${encodeURIComponent(msg)}` : '';
const dirLink = () => BIZ.address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(BIZ.mapQuery || BIZ.address)}` : '';

/* focus trap: one handler, current container */
let trapEl = null, lastFocus = null;
const focusables = el => $$('a[href],button:not([disabled]),input,select,textarea,video[controls],[tabindex]:not([tabindex="-1"])', el).filter(x => x.offsetParent !== null || x === document.activeElement);
document.addEventListener('keydown', e => {
  if (!trapEl || e.key !== 'Tab') return;
  const f = focusables(trapEl); if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
function openLayer(el, focusEl) {
  lastFocus = document.activeElement; el.hidden = false; R.classList.add('is-locked'); trapEl = el;
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-open')));
  setTimeout(() => (focusEl || focusables(el)[0])?.focus(), 60);
}
function closeLayer(el) {
  el.classList.remove('is-open'); trapEl = null; R.classList.remove('is-locked');
  setTimeout(() => { el.hidden = true; }, reduce ? 0 : 320);
  lastFocus && lastFocus.focus && lastFocus.focus();
}

/* ---------- reveals ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .15 });
$$('[data-reveal], .hero').forEach(el => io.observe(el));

/* ---------- nav ---------- */
const nav = $('.nav'), fab = $('#fab'), hero = $('.hero');
const onScroll = () => {
  nav.classList.toggle('is-scrolled', scrollY > 80);
  const past = scrollY > hero.offsetHeight * .8;
  if (past && fab.hidden) { fab.hidden = false; requestAnimationFrame(() => fab.classList.add('is-on')); }
  else if (!past && !fab.hidden) { fab.classList.remove('is-on'); fab.hidden = true; }
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const links = $$('.nav__links a');
const secIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
['home', 'carry', 'departments', 'gallery', 'visit'].forEach(id => { const s = document.getElementById(id); s && secIO.observe(s); });

/* drawer */
const drawer = $('#drawer'), burger = $('.burger');
const closeDrawer = () => { if (drawer.hidden) return; burger.setAttribute('aria-expanded', 'false'); closeLayer(drawer); };
burger.addEventListener('click', () => { burger.setAttribute('aria-expanded', 'true'); openLayer(drawer); });
$$('[data-close-drawer], .drawer nav a', drawer).forEach(el => el.addEventListener('click', closeDrawer));

/* ---------- hero video ---------- */
const hv = $('.hero__video');
if (hv && (reduce || saveData)) { hv.removeAttribute('autoplay'); hv.pause(); hv.preload = 'none'; }

/* ---------- action modal ---------- */
const modal = $('#modal'), form = $('#quote-form'), note = $('#quote-note'), send = $('#quote-send');
function renderModal() {
  const opts = [];
  const opt = (href, ic, title, sub, ext) => href
    ? `<a class="opt" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}><span class="opt__ic">${IC[ic]}</span><span><b>${title}</b><small>${esc(sub)}</small></span></a>`
    : `<div class="opt opt--off"><span class="opt__ic">${IC[ic]}</span><span><b>${title}</b><small>${esc(sub)}</small></span></div>`;
  if (BIZ.whatsapp) opts.push(opt(waLink(`Hi ${BIZ.name}, I'm looking for a part.`), 'wa', 'Chat on WhatsApp', 'Send us a message', true));
  opts.push(opt(BIZ.tel && 'tel:+' + BIZ.tel, 'tel', `Call ${esc(BIZ.name)}`, BIZ.phone || 'Phone number coming soon'));
  if (BIZ.tel2) opts.push(opt('tel:+' + BIZ.tel2, 'tel', 'Call our second line', BIZ.phone2));
  if (BIZ.email) opts.push(opt('mailto:' + BIZ.email, 'mail', 'Email us', BIZ.email));
  $('#modal-opts').innerHTML = opts.join('');
  $('#modal-addr').textContent = BIZ.address ? BIZ.address : '';
  send.innerHTML = (BIZ.whatsapp ? 'Send on WhatsApp' : 'Send by email') + ' <span class="arrow" aria-hidden="true">→</span>';
  if (!BIZ.whatsapp && !BIZ.email) { form.hidden = true; opts.unshift('<p class="modal__lead">Call us with your make, model, year and the part you need.</p>'); $('#modal-opts').innerHTML = opts.join(''); }
}
renderModal();
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action]'); if (!t) return;
  e.preventDefault(); closeDrawer();
  const part = t.dataset.part || '';
  $('#quote-part').value = part;
  openLayer(modal, form.hidden ? null : form.vehicle);
});
$$('[data-close-modal]', modal).forEach(b => b.addEventListener('click', () => closeLayer(modal)));
form.addEventListener('submit', e => {
  e.preventDefault();
  const v = form.vehicle.value.trim(), y = form.year.value.trim(), p = form.part.value.trim();
  if (!p) { note.textContent = 'Tell us which part you need.'; form.part.focus(); return; }
  const msg = `Hi ${BIZ.name}, I'm looking for: ${p}${v ? `\nVehicle: ${v}` : ''}${y ? ` (${y})` : ''}\nCan you check price and availability?`;
  const url = waLink(msg) || (BIZ.email ? `mailto:${BIZ.email}?subject=${encodeURIComponent('Part request: ' + p)}&body=${encodeURIComponent(msg)}` : '');
  if (url) { window.open(url, '_blank', 'noopener'); note.textContent = 'Opening your message…'; }
});

/* ---------- catalog ---------- */
const list = $('#cat-list'), chipsEl = $('#cat-chips'), search = $('#cat-search'), count = $('#cat-count'), empty = $('#cat-empty');
const cats = ['All', ...new Set(BIZ.catalog.map(i => i.category))];
let cat = 'All', showAll = false;
const more = $('#cat-more');
more.addEventListener('click', () => { showAll = true; renderCat(); list.children[12]?.querySelector('button')?.focus(); });
// All view mixes departments so the first rows show the range
const mix = arr => { const by = {}; arr.forEach(i => (by[i.category] = by[i.category] || []).push(i)); const out = []; for (let k = 0; out.length < arr.length; k++) Object.values(by).forEach(g => g[k] && out.push(g[k])); return out; };
chipsEl.innerHTML = cats.map(c => `<button type="button" class="chip" aria-pressed="${c === 'All'}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
function renderCat() {
  const q = search.value.trim().toLowerCase();
  const items = BIZ.catalog.filter(i => (cat === 'All' || i.category === cat) && (!q || `${i.name} ${i.desc} ${i.category}`.toLowerCase().includes(q)));
  const all = cat === 'All', ordered = all && !q ? mix(items) : items, shown = all && !q && !showAll ? ordered.slice(0, 12) : ordered;
  more.hidden = shown.length === ordered.length;
  list.innerHTML = shown.map(i => `<li class="item">${all ? `<span class="item__cat">${esc(i.category)}</span>` : ''}<div class="item__top"><h3>${esc(i.name)}</h3><span class="item__dots" aria-hidden="true"></span>
    <button type="button" class="item__ask" data-action data-part="${esc(i.name)}" aria-label="Ask for price: ${esc(i.name)}">${i.price ? esc(i.price) : 'Ask'}</button></div>
    <p>${esc(i.desc)}</p>${i.tag ? `<span class="tag">${esc(i.tag)}</span>` : ''}</li>`).join('');
  count.textContent = `${items.length} part type${items.length === 1 ? '' : 's'}${cat !== 'All' ? ' in ' + cat : ''}`;
  empty.hidden = !!items.length;
}
chipsEl.addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  cat = b.dataset.cat; $$('.chip', chipsEl).forEach(c => c.setAttribute('aria-pressed', c === b)); renderCat();
});
search.addEventListener('input', renderCat);
renderCat();

/* ---------- spotlight tabs ---------- */
const tabs = $$('[role="tab"]');
function selectTab(t, focus) {
  tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
  const k = t.id.replace('tab-', '');
  $$('.spot__img').forEach(i => i.classList.toggle('is-active', i.dataset.img === k));
  focus && t.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', e => {
    const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (n) { e.preventDefault(); selectTab(tabs[(i + n + tabs.length) % tabs.length], true); }
    if (e.key === 'Home') { e.preventDefault(); selectTab(tabs[0], true); }
    if (e.key === 'End') { e.preventDefault(); selectTab(tabs[tabs.length - 1], true); }
  });
});

/* ---------- gallery + lightbox (gallery tiles and per-vehicle / per-part photo sets) ---------- */
const tiles = $$('.g__btn'), lb = $('#lightbox'), lbMedia = $('#lb-media');
let items = [], cur = 0, SETS = {};
try { SETS = JSON.parse($('#photo-sets').textContent); } catch (e) {}
const galleryItems = tiles.map(t => ({ src: t.dataset.src, alt: $('img', t).alt, caption: t.dataset.caption }));
function showLb(i) {
  cur = (i + items.length) % items.length; const it = items[cur];
  lbMedia.innerHTML = `<img src="${esc(it.src)}" alt="${esc(it.alt)}">`;
  $('#lb-cap').textContent = it.caption || ''; $('#lb-count').textContent = `${cur + 1} / ${items.length}`;
  $('.lb__prev', lb).hidden = $('.lb__next', lb).hidden = items.length < 2;
}
const openLb = (list, i) => { items = list; showLb(i); openLayer(lb, $('.lb__close', lb)); };
tiles.forEach((t, i) => t.addEventListener('click', () => openLb(galleryItems, i)));
document.addEventListener('click', e => {
  const b = e.target.closest('[data-set]'); if (!b || !SETS[b.dataset.set]) return;
  openLb(SETS[b.dataset.set].map(x => ({ ...x, caption: b.dataset.title })), 0);
});
lb.addEventListener('click', e => {
  const b = e.target.closest('[data-lb]');
  if (b) ({ close: () => { lbMedia.innerHTML = ''; closeLayer(lb); }, prev: () => showLb(cur - 1), next: () => showLb(cur + 1) })[b.dataset.lb]();
  else if (e.target === lb || e.target.classList.contains('lightbox__panel')) { lbMedia.innerHTML = ''; closeLayer(lb); }
});
let sx = null;
lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', e => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) showLb(cur + (d < 0 ? 1 : -1)); sx = null; });
document.addEventListener('keydown', e => {
  if (!lb.hidden) {
    if (e.key === 'ArrowRight') showLb(cur + 1);
    if (e.key === 'ArrowLeft') showLb(cur - 1);
    if (e.key === 'Escape') { lbMedia.innerHTML = ''; closeLayer(lb); }
  } else if (e.key === 'Escape') {
    if (!modal.hidden) closeLayer(modal); else closeDrawer();
  }
});
// video tiles play while on screen
if (!reduce && !saveData) {
  const vio = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target, b = v.parentElement;
    if (e.isIntersecting) { v.play().then(() => b.classList.add('is-playing')).catch(() => {}); } else { v.pause(); }
  }), { threshold: .3 });
  $$('video[data-loop]').forEach(v => vio.observe(v));
}

/* ---------- parallax ---------- */
const px = $('[data-parallax]');
if (px && !reduce) {
  let tick = false;
  addEventListener('scroll', () => {
    if (tick) return; tick = true;
    requestAnimationFrame(() => { const r = px.parentElement.getBoundingClientRect(); px.style.transform = `translate3d(0,${(r.top * -0.15).toFixed(1)}px,0)`; tick = false; });
  }, { passive: true });
}

/* ---------- visit, hours, footer ---------- */
const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const hasHours = DAYS.some(([k]) => (BIZ.hours[k] || []).length);
const fmt = t => { let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
const range = k => typeof BIZ.hours[k] === 'string' ? BIZ.hours[k] : (BIZ.hours[k] || []).map(([a, b]) => `${fmt(a)} – ${fmt(b)}`).join(', ') || 'Closed';
function nowParts() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: BIZ.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { day: p.weekday.toLowerCase().slice(0, 3), now: `${p.hour.replace('24', '00')}:${p.minute}` };
}
function openNow() { const { day, now } = nowParts(); const v = BIZ.hours[day]; return Array.isArray(v) && v.some(([a, b]) => now >= a && now < b); }
const soon = t => `<span class="soon">${t}</span>`;
$('#visit-list').innerHTML = [
  ['Address', BIZ.address ? esc(BIZ.address) : soon('Address coming soon')],
  ['Phone', BIZ.tel ? `<a href="tel:+${esc(BIZ.tel)}">${esc(BIZ.phone)}</a>${BIZ.tel2 ? `<br><a href="tel:+${esc(BIZ.tel2)}">${esc(BIZ.phone2)}</a>` : ''}` : soon('Coming soon')],
  BIZ.whatsapp && ['WhatsApp', `<a href="${esc(waLink(`Hi ${BIZ.name}, I'm looking for a part.`))}" target="_blank" rel="noopener">Chat with us</a>`],
  BIZ.email && ['Email', `<a href="mailto:${esc(BIZ.email)}">${esc(BIZ.email)}</a>`],
  BIZ.socials.facebook && ['Facebook', `<a href="${esc(BIZ.socials.facebook)}" target="_blank" rel="noopener">facebook.com/negrilauto</a>`],
  BIZ.socials.instagram && ['Instagram', `<a href="${esc(BIZ.socials.instagram)}" target="_blank" rel="noopener">@negrilauto</a>`],
].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
const tbody = $('#hours-table tbody');
if (hasHours) {
  const { day } = nowParts();
  tbody.innerHTML = DAYS.map(([k, n]) => `<tr${k === day ? ' class="is-today"' : ''}><td>${n}${k === day ? ' (today)' : ''}</td><td>${range(k)}</td></tr>`).join('');
  const b = $('#open-badge'), o = openNow(); b.hidden = false; b.textContent = o ? 'Open now' : 'Closed'; b.classList.add(o ? 'is-open' : 'is-closed');
  $('#footer-hours').innerHTML = DAYS.map(([k, n]) => `<li>${n.slice(0, 3)}: ${range(k)}</li>`).join('');
} else {
  tbody.innerHTML = `<tr><td colspan="2">${soon('Opening hours coming soon')}</td></tr>`;
  $('#footer-hours').innerHTML = `<li>${soon('Coming soon')}</li>`;
}
const ctas = [];
if (dirLink()) ctas.push(`<a class="btn btn--solid" href="${esc(dirLink())}" target="_blank" rel="noopener">Get directions <span class="arrow" aria-hidden="true">→</span></a>`);
if (BIZ.tel) ctas.push(`<a class="btn btn--outline" href="tel:+${esc(BIZ.tel)}">Call now</a>`);
if (!ctas.length) ctas.push(`<button class="btn btn--solid" type="button" data-action>Get a quote <span class="arrow" aria-hidden="true">→</span></button>`);
$('#visit-ctas').innerHTML = ctas.join('');
if ((BIZ.mapQuery || BIZ.address) && window.NO_MAP) {
  $('#map-note').innerHTML = `<p class="eyebrow">Map</p><p>${esc(BIZ.address)}</p><p><a class="link" href="${esc(dirLink())}" target="_blank" rel="noopener">Open in Google Maps</a></p>`;
} else if (BIZ.mapQuery || BIZ.address) {
  $('#visit-map').innerHTML = `<iframe title="Map to ${esc(BIZ.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(BIZ.mapQuery || BIZ.address)}&output=embed"></iframe>`;
}
const fc = [];
if (BIZ.tel) fc.push(`<li><a href="tel:+${esc(BIZ.tel)}">${esc(BIZ.phone)}</a></li>`);
if (BIZ.tel2) fc.push(`<li><a href="tel:+${esc(BIZ.tel2)}">${esc(BIZ.phone2)}</a></li>`);
if (BIZ.whatsapp) fc.push(`<li><a href="${esc(waLink(`Hi ${BIZ.name}!`))}" target="_blank" rel="noopener">WhatsApp</a></li>`);
if (BIZ.email) fc.push(`<li><a href="mailto:${esc(BIZ.email)}">${esc(BIZ.email)}</a></li>`);
if (BIZ.address) fc.push(`<li>${esc(BIZ.address)}</li>`);
Object.entries(BIZ.socials).forEach(([k, u]) => u && fc.push(`<li><a href="${esc(u)}" target="_blank" rel="noopener">${k[0].toUpperCase() + k.slice(1)}</a></li>`));
fc.push(`<li><button type="button" class="link" data-action>Ask for a quote</button></li>`);
$('#footer-contact').innerHTML = fc.join('');
$('#year').textContent = new Date().getFullYear();
// FAB: WhatsApp or call when available, otherwise opens the quote modal
if (BIZ.whatsapp) { fab.href = waLink(`Hi ${BIZ.name}, I'm looking for a part.`); fab.removeAttribute('data-action'); fab.target = '_blank'; fab.rel = 'noopener'; fab.setAttribute('aria-label', 'Chat on WhatsApp'); fab.innerHTML = IC.wa; }
else if (BIZ.tel) { fab.href = 'tel:+' + BIZ.tel; fab.removeAttribute('data-action'); fab.setAttribute('aria-label', 'Call now'); fab.innerHTML = IC.tel; }
