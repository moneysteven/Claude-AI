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

/* ---------- live backend (Supabase). The publishable key is safe in the browser; all writes go through RPCs. ---------- */
const SB = { url: 'https://uutwoechjbqlpkqwjxyd.supabase.co', key: 'sb_publishable_yCZwQEn-y0ULzcpNFZfVJg_OP7Vn6Tt' };
const LIVE = !window.SB_OFF;   // the private preview sets SB_OFF (its sandbox blocks outside connections)
const DEPTS = ['Accessories', 'Engine', 'Lighting', 'Steering & Suspension', 'Drivetrain', 'Brakes', 'Electrical', 'Oils & Fluids', 'Cooling & Exhaust', 'Body & Exterior'];
const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
let SID = ''; try { SID = sessionStorage.getItem('na-sid') || ''; if (!SID) { SID = uuid(); sessionStorage.setItem('na-sid', SID); } } catch (e) { SID = uuid(); }
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
async function rpc(fn, args = {}, opts = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), opts.timeout || 12000);
  try {
    const r = await fetch(`${SB.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SB.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal: ctl.signal, keepalive: !!opts.keepalive });
    const txt = await r.text(); let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
    if (!r.ok) {   // server errors come back as "CODE: message"
      const m = (data && data.message) || `HTTP_${r.status}`, i = m.indexOf(':');
      const er = new Error(i > 0 ? m.slice(i + 1).trim() : m); er.code = i > 0 ? m.slice(0, i).trim() : m; throw er;
    }
    return data;
  } finally { clearTimeout(timer); }
}
// anonymous site events: no personal data, fire and forget
function track(type, o = {}) {
  if (!LIVE) return;
  rpc('log_site_event', clean({ p_event_type: type, p_session_id: SID, p_path: location.pathname, p_part_id: o.part, p_department: o.dept,
    p_search_term: o.q ? String(o.q).slice(0, 80) : '' }), { keepalive: true, timeout: 8000 }).catch(() => {});
}
const jmd = n => 'J$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const phoneOk = p => { const d = String(p).replace(/\D/g, ''); return d.length === 7 || d.length === 10 || (d.length === 11 && d[0] === '1'); };

/* ---------- quote modal ---------- */
const modal = $('#modal'), form = $('#quote-form'), note = $('#quote-note'), send = $('#quote-send'), qDone = $('#quote-done');
const F = n => form.elements.namedItem(n);
let quoteOpen = false, quoteSent = false, sending = false;
function renderModal() {
  const opts = [];
  const opt = (href, ic, title, sub, ext) => href
    ? `<a class="opt" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}><span class="opt__ic">${IC[ic]}</span><span><b>${title}</b><small>${esc(sub)}</small></span></a>`
    : `<div class="opt opt--off"><span class="opt__ic">${IC[ic]}</span><span><b>${title}</b><small>${esc(sub)}</small></span></div>`;
  if (BIZ.whatsapp) opts.push(opt(waLink(`Hi ${BIZ.name}, I'm looking for a part.`), 'wa', 'Chat on WhatsApp', 'Send us a message', true));
  if (BIZ.tel) opts.push(opt('tel:+' + BIZ.tel, 'tel', `Call ${esc(BIZ.name)}`, BIZ.phone));
  if (BIZ.email) opts.push(opt('mailto:' + BIZ.email, 'mail', 'Email us', BIZ.email));
  $('#modal-opts').innerHTML = opts.join('');
  $('#modal-addr').textContent = BIZ.address || '';
  send.innerHTML = (LIVE ? 'Send request' : 'Send by email') + ' <span class="arrow" aria-hidden="true">→</span>';
  const qc = $('#quote-call'); qc.hidden = !BIZ.tel; if (BIZ.tel) { qc.href = 'tel:+' + BIZ.tel; qc.textContent = 'call ' + BIZ.phone; }
  $('#quote-email').hidden = !BIZ.email;
  $('#quote-alt').hidden = !BIZ.tel && !BIZ.email;
}
renderModal();
function fieldErr(input, msg) {
  input.setAttribute('aria-invalid', 'true');
  const host = input.closest('label') || input.parentElement; let s = host.querySelector('.field-err');
  if (!s) { s = document.createElement('span'); s.className = 'field-err'; s.id = 'err-' + input.name; host.appendChild(s); input.setAttribute('aria-describedby', s.id); }
  s.textContent = msg;
}
function clearFieldErr(input) { input.removeAttribute('aria-invalid'); const s = (input.closest('label') || input.parentElement).querySelector('.field-err'); if (s) s.textContent = ''; }
function clearErrs(f = form) { $$('[aria-invalid]', f).forEach(i => i.removeAttribute('aria-invalid')); $$('.field-err', f).forEach(s => { s.textContent = ''; }); }
function resetQuote() {
  form.reset(); clearErrs(); note.textContent = ''; form.hidden = false; qDone.hidden = true; qDone.classList.remove('is-in');
  $('#modal-opts').hidden = false; $('#modal-addr').hidden = false; $('#modal-h').textContent = 'Ask for a part.'; quoteSent = false;
}
function openQuote(part, partId) {
  closeDrawer();
  if (quoteSent) resetQuote();
  F('part').value = part || '';
  form.dataset.partId = partId || '';
  quoteOpen = true; track('quote_opened', { part: partId });
  openLayer(modal, form.hidden ? null : F('fullname'));
}
function closeModal() { if (quoteOpen && !quoteSent) track('quote_abandoned'); quoteOpen = false; closeLayer(modal); }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action]'); if (!t) return;
  e.preventDefault(); openQuote(t.dataset.part || '', t.dataset.partId || '');
});
$$('[data-close-modal]', modal).forEach(b => b.addEventListener('click', closeModal));

const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };
const EXT_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
async function preparePhoto(file) {
  let type = PHOTO_TYPES[file.type] ? file.type : (EXT_TYPES[(file.name.split('.').pop() || '').toLowerCase()] || '');
  if (!type) throw new Error('Use a JPG, PNG, WebP or HEIC photo.');
  let blob = file;
  if (/jpeg|png|webp/.test(type) && file.size > 1.5e6 && window.createImageBitmap) {   // shrink big phone photos before upload
    try {
      const bmp = await createImageBitmap(file), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); if (b) { blob = b; type = 'image/jpeg'; }
    } catch (e) { /* keep the original */ }
  }
  if (blob.size > 5 * 1024 * 1024) throw new Error('That photo is over 5 MB. Try a smaller one.');
  return { blob, type, ext: PHOTO_TYPES[type] };
}
async function uploadPhoto(p) {
  const path = `incoming/${uuid()}.${p.ext}`;
  const r = await fetch(`${SB.url}/storage/v1/object/quote-photos/${path}`, { method: 'POST',
    headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, 'Content-Type': p.type, 'x-upsert': 'false' }, body: p.blob });
  if (!r.ok) throw new Error('UPLOAD_FAILED');
  return path;
}
function quoteValues() {
  return { name: F('fullname').value.trim(), phone: F('phone').value.trim(), email: F('email').value.trim(), vehicle: F('vehicle').value.trim(),
    year: F('year').value.trim(), part: F('part').value.trim(), pref: (form.querySelector('input[name=pref]:checked') || {}).value || 'call', hp: F('website').value };
}
function emailFallback(d) {
  if (!BIZ.email) return;
  const msg = `Hi ${BIZ.name}, I'm looking for: ${d.part || '(part)'}${d.vehicle ? `\nVehicle: ${d.vehicle}` : ''}${d.year ? ` (${d.year})` : ''}`
    + `${d.name ? `\nName: ${d.name}` : ''}${d.phone ? `\nPhone: ${d.phone}` : ''}\nCan you check price and availability?`;
  location.href = `mailto:${BIZ.email}?subject=${encodeURIComponent('Part request: ' + (d.part || 'auto part'))}&body=${encodeURIComponent(msg)}`;
}
$('#quote-email').addEventListener('click', () => emailFallback(quoteValues()));
[form, $('#cart-form')].forEach(f => f.addEventListener('input', e => { if (e.target.matches('[aria-invalid]')) clearFieldErr(e.target); if (e.target.name === 'pref' || e.target.name === 'email') clearFieldErr(f.elements.namedItem('email') || e.target); }));
function showDone(extra, pref) {
  form.hidden = true; $('#modal-opts').hidden = true; $('#modal-addr').hidden = true; $('#modal-h').textContent = 'Request sent.';
  const how = { whatsapp: 'We\'ll reply on WhatsApp.', email: 'We\'ll reply by email.' }[pref] || '';
  $('#quote-done-note').textContent = [how, BIZ.tel ? `Need it sooner? Call ${BIZ.phone}.` : '', extra].filter(Boolean).join(' ');
  qDone.hidden = false; qDone.classList.remove('is-in'); requestAnimationFrame(() => requestAnimationFrame(() => qDone.classList.add('is-in'))); qDone.focus();
}
form.addEventListener('submit', async e => {
  e.preventDefault(); if (sending) return;
  clearErrs(); note.textContent = '';
  const d = quoteValues(), bad = [];
  if (!d.name) bad.push([F('fullname'), 'Tell us your name.']);
  if (!phoneOk(d.phone)) bad.push([F('phone'), 'Enter a phone number like 876-555-1234.']);
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) bad.push([F('email'), 'Check the email address.']);
  if (d.pref === 'email' && !d.email) bad.push([F('email'), 'Add your email so we can reply by email.']);
  if (!d.vehicle) bad.push([F('vehicle'), 'Tell us the make and model.']);
  if (d.year && !/^(19[5-9]\d|20[0-4]\d)$/.test(d.year)) bad.push([F('year'), 'Use a 4-digit year, e.g. 2015.']);
  if (!d.part) bad.push([F('part'), 'Tell us which part you need.']);
  let photo = null; const file = F('photo').files && F('photo').files[0];
  if (file) { try { photo = await preparePhoto(file); } catch (er) { bad.push([F('photo'), er.message]); } }
  if (bad.length) { bad.forEach(([i, m]) => fieldErr(i, m)); bad[0][0].focus(); return; }
  if (!LIVE) { emailFallback(d); return; }
  sending = true; send.disabled = true; send.classList.add('is-busy'); note.textContent = 'Sending…';
  let photoPath = null, photoMsg = '';
  if (photo) { try { photoPath = await uploadPhoto(photo); } catch (er) { photoMsg = 'Your photo didn\'t upload, but your request is in. You can show us the part when you come in.'; } }
  try {
    await rpc('submit_quote', clean({ p_name: d.name, p_phone: d.phone, p_make_model: d.vehicle, p_part_requested: d.part, p_year: d.year ? Number(d.year) : null,
      p_email: d.email, p_preferred_contact: d.pref, p_photo_path: photoPath, p_website: d.hp }));
    quoteSent = true; note.textContent = ''; track('quote_sent', { part: form.dataset.partId }); showDone(photoMsg, d.pref);
  } catch (er) {
    if (er.code === 'INVALID_PHONE') { note.textContent = ''; fieldErr(F('phone'), er.message || 'Enter a phone number like 876-555-1234.'); F('phone').focus(); }
    else if (er.code === 'RATE_LIMITED') note.textContent = `You've sent a few requests already. Please ${BIZ.tel ? 'call us on ' + BIZ.phone : 'try again later'}.`;
    else if (/^[A-Z][A-Z_]+$/.test(er.code || '') && !/^HTTP_/.test(er.code) && er.message) note.textContent = er.message;
    else note.textContent = `We couldn't send that right now. ${BIZ.tel ? `Please call ${BIZ.phone} or` : 'Please'} send it by email below.`;
  } finally { sending = false; send.disabled = false; send.classList.remove('is-busy'); }
});

/* ---------- catalog: the parts table (via public_parts) when it has parts; the starter list in BIZ.catalog until then ---------- */
const list = $('#cat-list'), chipsEl = $('#cat-chips'), search = $('#cat-search'), count = $('#cat-count'), empty = $('#cat-empty');
let cat = 'All', showAll = false, fromDb = false, reserveOn = false, deptCounts = null;
const more = $('#cat-more');
more.addEventListener('click', () => { showAll = true; renderCat(); list.children[12]?.querySelector('button')?.focus(); });
// All view mixes departments so the first rows show the range
const mix = arr => { const by = {}; arr.forEach(i => (by[i.category] = by[i.category] || []).push(i)); const out = []; for (let k = 0; out.length < arr.length; k++) Object.values(by).forEach(g => g[k] && out.push(g[k])); return out; };
function renderChips() {
  const cats = ['All', ...DEPTS.filter(d => BIZ.catalog.some(i => i.category === d))];
  if (!cats.includes(cat)) cat = 'All';
  chipsEl.innerHTML = cats.map(c => `<button type="button" class="chip" aria-pressed="${c === cat}" data-cat="${esc(c)}">${esc(c)}${deptCounts && deptCounts[c] ? ` <span class="chip__n">${deptCounts[c]}</span>` : ''}</button>`).join('');
}
function renderCat() {
  const q = search.value.trim().toLowerCase();
  const items = BIZ.catalog.filter(i => (cat === 'All' || i.category === cat) && (!q || `${i.name} ${i.desc} ${i.category} ${(i.fits || []).join(' ')}`.toLowerCase().includes(q)));
  const all = cat === 'All', ordered = all && !q ? mix(items) : items, shown = all && !q && !showAll ? ordered.slice(0, 12) : ordered;
  more.hidden = shown.length === ordered.length;
  list.innerHTML = shown.map(i => {
    const pid = i.id ? ` data-part-id="${esc(i.id)}"` : '';
    const label = i.price ? `${esc(i.name)}, ${esc(i.price)}. Ask about it` : `Ask for price: ${esc(i.name)}`;
    return `<li class="item">${all ? `<span class="item__cat">${esc(i.category)}</span>` : ''}<div class="item__top"><h3>${esc(i.name)}</h3><span class="item__dots" aria-hidden="true"></span>
    <button type="button" class="item__ask" data-action data-part="${esc(i.name)}"${pid} aria-label="${label}">${i.price ? esc(i.price) : 'Ask'}</button></div>
    ${i.desc ? `<p>${esc(i.desc)}</p>` : ''}${i.fits && i.fits.length ? `<p class="item__fits">Fits: ${esc(i.fits.join(', '))}</p>` : ''}${i.tag ? `<span class="tag">${esc(i.tag)}</span>` : ''}${i.inStock ? '<span class="tag tag--ok">In stock</span>' : ''}${reserveOn && i.canReserve ? `<button type="button" class="item__res" data-reserve="${esc(i.id)}">Reserve for pickup</button>` : ''}</li>`;
  }).join('');
  count.textContent = `${items.length} ${fromDb ? 'part' : 'part type'}${items.length === 1 ? '' : 's'}${cat !== 'All' ? ' in ' + cat : ''}`;
  empty.hidden = !!items.length;
}
chipsEl.addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  cat = b.dataset.cat; $$('.chip', chipsEl).forEach(c => c.setAttribute('aria-pressed', c === b)); renderCat();
  if (DEPTS.includes(cat)) track('department_filter', { dept: cat });
});
let searchTimer = 0, lastQ = '';
search.addEventListener('input', () => {
  renderCat(); clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { const q = search.value.trim().toLowerCase(); if (q.length >= 2 && q !== lastQ) { lastQ = q; track('search', { q }); } }, 900);
});
renderChips();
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
const lb = $('#lightbox'), lbMedia = $('#lb-media');
let items = [], cur = 0, SETS = {};
try { SETS = JSON.parse($('#photo-sets').textContent); } catch (e) {}
function showLb(i) {
  cur = (i + items.length) % items.length; const it = items[cur];
  lbMedia.innerHTML = `<img src="${esc(it.src)}" alt="${esc(it.alt)}">`;
  $('#lb-cap').textContent = it.caption || ''; $('#lb-count').textContent = `${cur + 1} / ${items.length}`;
  $('.lb__prev', lb).hidden = $('.lb__next', lb).hidden = items.length < 2;
}
const openLb = (list, i) => { items = list; showLb(i); openLayer(lb, $('.lb__close', lb)); };
document.addEventListener('click', e => {
  const t = e.target.closest('.g__btn'); if (!t) return;
  const all = $$('.g__btn'); openLb(all.map(x => ({ src: x.dataset.src, alt: $('img', x).alt, caption: x.dataset.caption })), all.indexOf(t));
});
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
    if (!modal.hidden) closeModal(); else if (!$('#cart').hidden) closeLayer($('#cart')); else closeDrawer();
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

/* ---------- visit, hours, footer (re-rendered when live settings arrive) ---------- */
const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const fmt = t => { let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
const range = k => typeof BIZ.hours[k] === 'string' ? BIZ.hours[k] : (BIZ.hours[k] || []).map(([a, b]) => `${fmt(a)} – ${fmt(b)}`).join(', ') || 'Closed';
function nowParts() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: BIZ.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { day: p.weekday.toLowerCase().slice(0, 3), now: `${p.hour.replace('24', '00')}:${p.minute}` };
}
function openNow() { const { day, now } = nowParts(); const v = BIZ.hours[day]; return Array.isArray(v) && v.some(([a, b]) => now >= a && now < b); }
const soon = t => `<span class="soon">${t}</span>`;
const FAB_QUOTE = fab.innerHTML;
function renderContact() {
  $('#visit-list').innerHTML = [
    ['Address', BIZ.address ? esc(BIZ.address) : soon('Address coming soon')],
    ['Phone', BIZ.tel ? `<a href="tel:+${esc(BIZ.tel)}">${esc(BIZ.phone)}</a>${BIZ.tel2 ? `<br><a href="tel:+${esc(BIZ.tel2)}">${esc(BIZ.phone2)}</a>` : ''}` : soon('Coming soon')],
    BIZ.whatsapp && ['WhatsApp', `<a href="${esc(waLink(`Hi ${BIZ.name}, I'm looking for a part.`))}" target="_blank" rel="noopener">Chat with us</a>`],
    BIZ.email && ['Email', `<a href="mailto:${esc(BIZ.email)}">${esc(BIZ.email)}</a>`],
    BIZ.socials.facebook && ['Facebook', `<a href="${esc(BIZ.socials.facebook)}" target="_blank" rel="noopener">facebook.com/negrilauto</a>`],
    BIZ.socials.instagram && ['Instagram', `<a href="${esc(BIZ.socials.instagram)}" target="_blank" rel="noopener">@negrilauto</a>`],
  ].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const tbody = $('#hours-table tbody'), badge = $('#open-badge');
  if (DAYS.some(([k]) => (BIZ.hours[k] || []).length)) {
    const { day } = nowParts();
    tbody.innerHTML = DAYS.map(([k, n]) => `<tr${k === day ? ' class="is-today"' : ''}><td>${n}${k === day ? ' (today)' : ''}</td><td>${range(k)}</td></tr>`).join('');
    const o = openNow(); badge.hidden = false; badge.textContent = o ? 'Open now' : 'Closed';
    badge.classList.toggle('is-open', o); badge.classList.toggle('is-closed', !o);
    $('#footer-hours').innerHTML = DAYS.map(([k, n]) => `<li>${n.slice(0, 3)}: ${range(k)}</li>`).join('');
  } else {
    badge.hidden = true; tbody.innerHTML = `<tr><td colspan="2">${soon('Opening hours coming soon')}</td></tr>`;
    $('#footer-hours').innerHTML = `<li>${soon('Coming soon')}</li>`;
  }
  const ctas = [];
  if (dirLink()) ctas.push(`<a class="btn btn--solid" href="${esc(dirLink())}" target="_blank" rel="noopener">Get directions <span class="arrow" aria-hidden="true">→</span></a>`);
  if (BIZ.tel) ctas.push(`<a class="btn btn--outline" href="tel:+${esc(BIZ.tel)}">Call now</a>`);
  if (!ctas.length) ctas.push(`<button class="btn btn--solid" type="button" data-action>Get a quote <span class="arrow" aria-hidden="true">→</span></button>`);
  $('#visit-ctas').innerHTML = ctas.join('');
  const fc = [];
  if (BIZ.tel) fc.push(`<li><a href="tel:+${esc(BIZ.tel)}">${esc(BIZ.phone)}</a></li>`);
  if (BIZ.tel2) fc.push(`<li><a href="tel:+${esc(BIZ.tel2)}">${esc(BIZ.phone2)}</a></li>`);
  if (BIZ.whatsapp) fc.push(`<li><a href="${esc(waLink(`Hi ${BIZ.name}!`))}" target="_blank" rel="noopener">WhatsApp</a></li>`);
  if (BIZ.email) fc.push(`<li><a href="mailto:${esc(BIZ.email)}">${esc(BIZ.email)}</a></li>`);
  if (BIZ.address) fc.push(`<li>${esc(BIZ.address)}</li>`);
  Object.entries(BIZ.socials).forEach(([k, u]) => u && fc.push(`<li><a href="${esc(u)}" target="_blank" rel="noopener">${k[0].toUpperCase() + k.slice(1)}</a></li>`));
  fc.push(`<li><button type="button" class="link" data-action>Ask for a quote</button></li>`);
  $('#footer-contact').innerHTML = fc.join('');
  // floating button: WhatsApp, else call, else the quote form
  fab.removeAttribute('target'); fab.removeAttribute('rel');
  if (BIZ.whatsapp) { fab.href = waLink(`Hi ${BIZ.name}, I'm looking for a part.`); fab.removeAttribute('data-action'); fab.target = '_blank'; fab.rel = 'noopener'; fab.setAttribute('aria-label', 'Chat on WhatsApp'); fab.innerHTML = IC.wa; }
  else if (BIZ.tel) { fab.href = 'tel:+' + BIZ.tel; fab.removeAttribute('data-action'); fab.setAttribute('aria-label', 'Call now'); fab.innerHTML = IC.tel; }
  else { fab.href = '#'; fab.setAttribute('data-action', ''); fab.setAttribute('aria-label', 'Get a quote'); fab.innerHTML = FAB_QUOTE; }
}
renderContact();
setInterval(() => { if (!document.hidden) renderContact(); }, 60000);   // keeps OPEN NOW / Closed correct while the page is open
if ((BIZ.mapQuery || BIZ.address) && window.NO_MAP) {
  $('#map-note').innerHTML = `<p class="eyebrow">Map</p><p>${esc(BIZ.address)}</p><p><a class="link" href="${esc(dirLink())}" target="_blank" rel="noopener">Open in Google Maps</a></p>`;
} else if (BIZ.mapQuery || BIZ.address) {
  $('#visit-map').innerHTML = `<iframe title="Map to ${esc(BIZ.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(BIZ.mapQuery || BIZ.address)}&output=embed"></iframe>`;
}
$('#year').textContent = new Date().getFullYear();

/* ---------- live data: settings (contact, hours, reserve switch) and parts ---------- */
const telDigits = v => { const d = String(v || '').replace(/\D/g, ''); return d.length === 10 ? '1' + d : d.length === 7 ? '1876' + d : d; };
function applySettings(s) {
  if (!s || typeof s !== 'object') return;
  if (s.business_name) BIZ.name = s.business_name;
  if (s.timezone) BIZ.tz = s.timezone;
  BIZ.phone = s.phone || ''; BIZ.tel = s.phone ? telDigits(s.phone) : '';
  BIZ.whatsapp = s.whatsapp ? telDigits(s.whatsapp) : '';
  BIZ.email = s.email || '';
  const addr = [s.address_line, s.town, s.parish, s.country].filter(Boolean).join(', '); if (addr) BIZ.address = addr;
  if (s.hours && typeof s.hours === 'object') {
    const h = {}; DAYS.forEach(([k]) => { const v = s.hours[k]; h[k] = v && v.open && v.close ? [[String(v.open).slice(0, 5), String(v.close).slice(0, 5)]] : []; }); BIZ.hours = h;
  }
  reserveOn = !!s.online_reserve_enabled;
  renderContact(); renderModal();
}
const photoUrl = p => /^https?:\/\//.test(p) ? p : `${SB.url}/storage/v1/object/public/part-photos/${String(p).split('/').map(encodeURIComponent).join('/')}`;
async function fetchParts() {   // page through public_parts 48 at a time
  const all = [];
  for (let off = 0; off < 2000; off += 48) { const rows = await rpc('public_parts', { p_limit: 48, p_offset: off }); if (!Array.isArray(rows)) break; all.push(...rows); if (rows.length < 48) break; }
  return all;
}
function renderRecent(rows) {
  const grid = $('.vgrid--parts'); if (!grid) return;
  const recent = [...rows].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 3);
  grid.innerHTML = recent.map(r => {
    const n = (r.photos || []).length, ph = `${n} photo${n === 1 ? '' : 's'}`, key = 'db-' + r.id, name = esc(r.name);
    if (n) SETS[key] = r.photos.map((p, i) => ({ src: photoUrl(p), alt: `${r.name}, photo ${i + 1}` }));
    const media = n
      ? `<button class="vcard__img" type="button" data-set="${key}" data-title="${name}" data-part-id="${esc(r.id)}" aria-label="View ${ph} of the ${name}"><img src="${esc(photoUrl(r.photos[0]))}" width="960" height="720" alt="${name}" loading="lazy" decoding="async"><span class="vcard__count">${ph}</span></button>`
      : `<div class="vcard__img vcard__img--empty"><span class="vcard__ph">${esc(r.department)}</span></div>`;
    return `<article class="vcard">${media}<div class="vcard__body"><h3>${name}</h3>${r.description ? `<p>${esc(r.description)}</p>` : '<p></p>'}${r.sell_price != null ? `<p class="vcard__price">${jmd(r.sell_price)}</p>` : ''}
      <div class="vcard__actions"><button class="btn btn--solid btn--sm" type="button" data-action data-part="${name}" data-part-id="${esc(r.id)}">${r.sell_price != null ? 'Ask about it' : 'Ask for price'} <span class="arrow" aria-hidden="true">→</span></button>
      ${n ? `<button class="link" type="button" data-set="${key}" data-title="${name}" data-part-id="${esc(r.id)}">View ${ph}</button>` : ''}${reserveOn && r.can_reserve ? `<button class="link" type="button" data-reserve="${esc(r.id)}">Reserve for pickup</button>` : ''}</div></div></article>`;
  }).join('');
}
function renderGalleryPhotos(rows) {
  const ul = $('.gallery'); if (!ul) return;
  $$('li[data-db]', ul).forEach(li => ul.removeChild(li));
  const photos = [...rows].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
    .flatMap(r => (r.photos || []).slice(0, 2).map(p => ({ src: photoUrl(p), name: r.name }))).slice(0, 8);
  ul.insertAdjacentHTML('afterbegin', photos.map(p => `<li class="g" data-db><button type="button" class="g__btn" data-src="${esc(p.src)}" data-caption="${esc(p.name)}" aria-label="Open photo: ${esc(p.name)}">`
    + `<img src="${esc(p.src)}" alt="${esc(p.name)}" loading="lazy" decoding="async" width="960" height="720"></button></li>`).join(''));
}
async function loadLive() {
  if (!LIVE) return;
  const [s, parts, depts] = await Promise.allSettled([rpc('public_settings'), fetchParts(), rpc('public_part_departments')]);
  if (s.status === 'fulfilled') applySettings(s.value);
  if (parts.status === 'fulfilled' && parts.value.length) {
    fromDb = true;
    BIZ.catalog = parts.value.map(r => ({ id: r.id, name: r.name, desc: r.description || '', category: r.department, price: r.sell_price != null ? jmd(r.sell_price) : '',
      priceNum: r.sell_price, canReserve: !!r.can_reserve, inStock: !!r.in_stock, fits: r.fits || [] }));
    if (depts.status === 'fulfilled' && Array.isArray(depts.value)) deptCounts = Object.fromEntries(depts.value.map(d => [d.department, d.part_count]));
    renderChips(); renderRecent(parts.value); renderGalleryPhotos(parts.value);
  }
  renderCat();
}

/* ---------- reserve for pickup (only when the owner switches it on in Settings) ---------- */
const cart = new Map(), cartEl = $('#cart'), cartPill = $('#cart-pill'), cartForm = $('#cart-form'), cartNote = $('#cart-note'), cartDone = $('#cart-done');
const CF = n => cartForm.elements.namedItem(n);
let cartBusy = false;
function renderCart() {
  const items = [...cart.values()], n = items.reduce((a, c) => a + c.qty, 0), total = items.reduce((a, c) => a + c.qty * (c.price || 0), 0);
  cartPill.hidden = !n || !reserveOn; $('#cart-n').textContent = n;
  $('#cart-list').innerHTML = items.map(c => `<li><b>${esc(c.name)}</b><span class="cart__price">${jmd(c.price || 0)}</span>
    <span class="qty"><button type="button" data-qty="-1" data-id="${esc(c.id)}" aria-label="One less ${esc(c.name)}">−</button><span aria-live="polite">${c.qty}</span><button type="button" data-qty="1" data-id="${esc(c.id)}" aria-label="One more ${esc(c.name)}">+</button></span></li>`).join('')
    || '<li class="cart__empty">Your reserve list is empty.</li>';
  $('#cart-total').textContent = jmd(total);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-reserve]'); if (!b || !reserveOn) return;
  const p = BIZ.catalog.find(i => i.id === b.dataset.reserve); if (!p || !p.canReserve) return;
  if (!cart.size) track('reserve_started', { part: p.id });
  const c = cart.get(p.id) || { id: p.id, name: p.name, price: Number(p.priceNum) || 0, qty: 0 }; c.qty = Math.min(20, c.qty + 1); cart.set(p.id, c);
  renderCart(); b.textContent = 'Added ✓'; setTimeout(() => { b.textContent = 'Reserve for pickup'; }, 1400);
});
$('#cart-list').addEventListener('click', e => {
  const b = e.target.closest('[data-qty]'); if (!b) return; const c = cart.get(b.dataset.id); if (!c) return;
  c.qty += Number(b.dataset.qty); if (c.qty <= 0) cart.delete(c.id); renderCart();
});
cartPill.addEventListener('click', () => {
  if (!cartDone.hidden) { cartDone.hidden = true; cartForm.hidden = false; $('#cart-list').hidden = false; }
  renderCart(); openLayer(cartEl, CF('fullname'));
});
$$('[data-close-cart]', cartEl).forEach(b => b.addEventListener('click', () => closeLayer(cartEl)));
cartForm.addEventListener('submit', async e => {
  e.preventDefault(); if (cartBusy) return; clearErrs(cartForm); cartNote.textContent = '';
  const name = CF('fullname').value.trim(), phone = CF('phone').value.trim(), bad = [];
  if (!cart.size) { cartNote.textContent = 'Add a part to your reserve list first.'; return; }
  if (!name) bad.push([CF('fullname'), 'Tell us your name.']);
  if (!phoneOk(phone)) bad.push([CF('phone'), 'Enter a phone number like 876-555-1234.']);
  if (bad.length) { bad.forEach(([i, m]) => fieldErr(i, m)); bad[0][0].focus(); return; }
  cartBusy = true; $('#cart-send').disabled = true; cartNote.textContent = 'Sending…';
  try {
    const res = await rpc('submit_reservation', clean({ p_name: name, p_phone: phone, p_items: [...cart.values()].map(c => ({ part_id: c.id, qty: c.qty })),
      p_note: CF('note').value.trim(), p_website: CF('website').value }));
    track('reserve_sent'); cart.clear(); cartForm.reset(); cartNote.textContent = '';
    const no = res && (res.reservation_no || res.reservation_number);
    $('#cart-done-note').textContent = `${no ? `Reservation #${no}. ` : ''}${BIZ.tel ? `Questions? Call ${BIZ.phone}.` : ''}`;
    cartForm.hidden = true; $('#cart-list').hidden = true; cartDone.hidden = false; cartDone.classList.remove('is-in');
    requestAnimationFrame(() => requestAnimationFrame(() => cartDone.classList.add('is-in'))); cartDone.focus(); renderCart(); cartPill.hidden = true;
  } catch (er) {
    if (er.code === 'INVALID_PHONE') { cartNote.textContent = ''; fieldErr(CF('phone'), er.message); }
    else if (er.code === 'RESERVE_DISABLED') { reserveOn = false; renderCat(); cartNote.textContent = 'Online reservations are switched off right now. Please call us.'; }
    else if (/^[A-Z][A-Z_]+$/.test(er.code || '') && !/^HTTP_/.test(er.code) && er.message) cartNote.textContent = er.message;
    else cartNote.textContent = `We couldn't send that right now. ${BIZ.tel ? 'Please call ' + BIZ.phone + '.' : 'Please try again.'}`;
  } finally { cartBusy = false; $('#cart-send').disabled = false; }
});

/* ---------- anonymous events: taps on call / email / WhatsApp / directions, gallery and part views ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (a) {
    const h = a.getAttribute('href') || '';
    if (h.startsWith('tel:')) track('call_tapped'); else if (h.startsWith('mailto:')) track('email_tapped');
    else if (h.includes('wa.me/')) track('whatsapp_tapped'); else if (h.includes('google.com/maps')) track('directions_tapped');
  }
  if (e.target.closest('.g__btn')) track('gallery_opened');
  const s = e.target.closest('[data-set]'); if (s) track('part_opened', { part: s.dataset.partId });
  const ask = e.target.closest('.item__ask'); if (ask) track('part_opened', { part: ask.dataset.partId });
}, true);
track('page_view');
loadLive();
