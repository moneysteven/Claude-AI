/* SARGE'S SEAFOOD: all business details live here. Empty values ('') are hidden on the page. */
const SITE = {
  name: "Sarge's Seafood",
  timezone: 'America/Jamaica',
  phone: '',          // TODO: local format, e.g. '(876) 555-1234' (becomes tap-to-call)
  whatsapp: '',       // TODO: digits with country code, e.g. '18765551234'
  waText: "Hi Sarge's Seafood! I'd like to place an order.",
  email: '',          // TODO (optional)
  address: '',        // TODO: e.g. 'Main Road, Town, Parish'
  mapQuery: '',       // TODO: what to search on Google Maps, e.g. "Sarge's Seafood, Town, Parish"
  orderLinks: [],     // e.g. [{ label: 'DoorDash', note: 'Order for delivery', url: 'https://…' }]
  socials: { instagram: '', facebook: '', tiktok: '' },   // TODO: full URLs
  // TODO: opening hours, 24-hour clock. e.g. fri: [['12:00', '22:00']]. Leave [] for closed.
  hours: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
  // TODO: real dish names + prices from the client (price optional, e.g. 'JMD $1,800')
  menu: [
    { name: 'Fish in Foil', desc: 'Whole red fish sealed in foil with okra, scallion and seasoning.', price: '', category: 'From the Foil', image: 'product-fish-foil' },
    { name: 'Seafood-Topped Fish', desc: 'Whole fish in foil, piled high with seafood, okra and scallion.', price: '', category: 'From the Foil', image: 'product-fish-topped' },
    { name: 'Fish & Soup Plate', desc: 'Fish in foil with a cup of soup and flatbread on the side.', price: '', category: 'Plates', image: 'product-fish-plate' },
    { name: 'Seafood & Okra', desc: 'Seafood tossed with okra and scallion, with flatbread for scooping.', price: '', category: 'Plates', image: 'product-seafood-mix' },
    { name: 'Seafood Plate', desc: 'A full plate of mixed seafood, peppers and scallion with crisp flatbread.', price: '', category: 'Plates', image: 'product-seafood-plate' },
    { name: 'Soup by the Cup', desc: 'Hot soup straight from the pot.', price: '', category: 'From the Pot', image: 'product-soup-pot' }
  ]
};

/* opening intro */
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
} else if (op) op.remove();

/* helpers */
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = !!(navigator.connection && navigator.connection.saveData);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const digits = s => String(s).replace(/\D/g, '');
const tel = SITE.phone ? '+' + (digits(SITE.phone).length === 10 ? '1' : '') + digits(SITE.phone) : '';
const wa = SITE.whatsapp ? `https://wa.me/${digits(SITE.whatsapp)}?text=${encodeURIComponent(SITE.waText)}` : '';
const dirs = SITE.address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(SITE.address)}` : '';
const FOCUSABLE = 'a[href],button:not([disabled]),input,video[controls],[tabindex]:not([tabindex="-1"])';
const ICON = {
  phone: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/>',
  wa: '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/>',
  bag: '<path d="M6 7V6a6 6 0 0 1 12 0v1h3l-1 15H4L3 7zm2 0h8V6a4 4 0 0 0-8 0z"/>',
  mail: '<path d="M2 5h20v14H2zm2 2v.5l8 5 8-5V7z"/>',
  pin: '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/>',
  instagram: '<path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM12 2c-2.7 0-3 0-4.1.1C4.3 2.3 2.3 4.3 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.2 3.6 2.2 5.6 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.6-.2 5.6-2.2 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.2-3.6-2.2-5.6-5.8-5.8C15 2 14.7 2 12 2z"/>',
  facebook: '<path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22z"/>',
  tiktok: '<path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.8a5.7 5.7 0 1 0 4.9 5.6V9.1a7.3 7.3 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6z"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/* focus trap for drawer / modal / lightbox */
function trap(el) {
  if (!el._trap) el.addEventListener('keydown', el._trap = e => {
    if (e.key !== 'Tab') return;
    const f = $$(FOCUSABLE, el).filter(x => x.offsetParent !== null || x === document.activeElement);
    const first = f[0], last = f[f.length - 1]; if (!first) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  const f = $(FOCUSABLE, el); f && f.focus({ preventScroll: true });
}
function openLayer(el, cls = 'is-open') {
  el.hidden = false; document.body.classList.add('no-scroll');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add(cls)));
}
function closeLayer(el, after, cls = 'is-open') {
  el.classList.remove(cls); document.body.classList.remove('no-scroll');
  setTimeout(() => { el.hidden = true; after && after(); }, reduce ? 0 : 320);
}

/* hero video (phone or wide cut, never with reduced motion or data saver) */
(() => {
  const v = $('.hero__video'); if (!v) return;
  const name = matchMedia('(max-aspect-ratio: 1/1)').matches ? 'hero-mobile' : 'hero';
  v.poster = `assets/img/${name}-poster.jpg`;
  if (reduce || saveData) { v.removeAttribute('autoplay'); v.pause(); return; }
  v.innerHTML = `<source src="assets/video/${name}.webm" type="video/webm"><source src="assets/video/${name}.mp4" type="video/mp4">`;
  v.autoplay = true; v.load(); const p = v.play(); p && p.catch(() => {});
})();

/* reveals */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .15 });
$$('[data-reveal], .hero, .promo').forEach(el => io.observe(el));

/* nav: solid bar on scroll, active link, floating button */
const nav = $('#nav'), fab = $('#fab'), hero = $('#home');
const onScroll = () => {
  nav.classList.toggle('is-scrolled', scrollY > 80);
  const f = document.getElementById('fab'); f && f.classList.toggle('is-shown', scrollY > hero.offsetHeight * .8);
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const links = $$('.nav__links a');
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
['home', 'featured', 'menu', 'gallery', 'visit'].forEach(id => { const s = document.getElementById(id); s && spy.observe(s); });

/* mobile drawer */
const drawer = $('#drawer'), burger = $('.nav__burger');
const closeDrawer = (focusBack = true) => { if (drawer.hidden) return; burger.setAttribute('aria-expanded', 'false'); closeLayer(drawer, focusBack ? () => burger.focus() : null); };
burger.addEventListener('click', () => { burger.setAttribute('aria-expanded', 'true'); openLayer(drawer); trap($('.drawer__panel')); });
$$('[data-drawer-close]', drawer).forEach(b => b.addEventListener('click', () => closeDrawer()));
$$('nav a', drawer).forEach(a => a.addEventListener('click', () => closeDrawer(false)));

/* action modal (every [data-action] opens it) */
const modal = $('#action-modal'); let opener = null;
(() => {
  const rows = [];
  const row = (href, icon, title, note, ext) => `<a class="opt" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}><span class="opt__icon">${svg(icon)}</span><span class="opt__text"><b>${esc(title)}</b><small>${esc(note)}</small></span></a>`;
  SITE.orderLinks.forEach(o => rows.push(row(o.url, 'bag', o.label, o.note || 'Order online', true)));
  if (wa) rows.push(row(wa, 'wa', 'Order on WhatsApp', 'Send us your order in a message', true));
  if (tel) rows.push(row('tel:' + tel, 'phone', "Call Sarge's Seafood", SITE.phone));
  if (SITE.email) rows.push(row('mailto:' + SITE.email, 'mail', 'Email us', SITE.email));
  if (!rows.length) rows.push(
    `<div class="opt opt--soon"><span class="opt__icon">${svg('phone')}</span><span class="opt__text"><b>Phone &amp; WhatsApp orders</b><small>Coming soon. Check back shortly.</small></span></div>`,
    `<a class="opt" href="#visit" data-close><span class="opt__icon">${svg('pin')}</span><span class="opt__text"><b>Come see us</b><small>Location and hours</small></span></a>`,
    `<a class="opt" href="#menu" data-close><span class="opt__icon">${svg('bag')}</span><span class="opt__text"><b>See what's cooking</b><small>Fish in foil, seafood plates, soup</small></span></a>`);
  $('#modal-opts').innerHTML = rows.join('');
  $('#modal-addr').textContent = SITE.address ? `${SITE.name} · ${SITE.address}` : '';
})();
const closeModal = () => { if (modal.hidden) return; closeLayer(modal, () => opener && opener.focus({ preventScroll: true })); };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action]');
  if (t) { e.preventDefault(); opener = t; openLayer(modal); trap($('.modal__box')); return; }
  if (e.target.closest('[data-close]') && !modal.hidden) { const a = e.target.closest('a[href^="#"]'); closeModal(); if (a) opener = null; }
});

/* parallax + lazy promo video */
const px = $('[data-parallax]');
if (px && !reduce) {
  let ticking = false;
  const move = () => { const r = px.parentElement.getBoundingClientRect(), y = Math.max(-110, Math.min(110, (r.top + r.height / 2 - innerHeight / 2) * -0.15)); px.style.transform = `translate3d(0,${y.toFixed(1)}px,0) scale(1.15)`; ticking = false; };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(move); } }, { passive: true }); move();
}
const pv = $('.promo__video'), pm = matchMedia('(max-aspect-ratio: 1/1)').matches ? '-mobile' : '';
if (pv) pv.poster = `assets/img/promo-plate${pm}-poster.jpg`;
if (pv && !reduce && !saveData) new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) {
    if (!pv.dataset.loaded) { const s = pv.dataset.src + pm; pv.innerHTML = `<source src="${s}.webm" type="video/webm"><source src="${s}.mp4" type="video/mp4">`; pv.load(); pv.dataset.loaded = 1; }
    const p = pv.play(); p && p.catch(() => {});
  } else pv.pause();
}), { rootMargin: '200px 0px' }).observe(pv);

/* menu: search + category chips */
(() => {
  const list = $('#menu-list'), q = $('#menu-search'), chips = $('#menu-chips'), count = $('#menu-count'), empty = $('#menu-empty');
  const cats = ['All', ...new Set(SITE.menu.map(m => m.category))]; let cat = 'All';
  chips.innerHTML = cats.map((c, i) => `<button class="chip" type="button" aria-pressed="${!i}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  list.innerHTML = SITE.menu.map(m => `<li class="menu__item" data-cat="${esc(m.category)}" data-text="${esc((m.name + ' ' + m.desc + ' ' + m.category).toLowerCase())}">
    ${m.image ? `<img class="menu__thumb" src="assets/img/${esc(m.image)}-480.webp" width="72" height="72" alt="" loading="lazy" decoding="async">` : ''}
    <div class="menu__line"><span class="menu__name">${esc(m.name)}</span>${m.price ? `<span class="menu__dots"></span><span class="menu__price">${esc(m.price)}</span>` : ''}</div>
    <p class="menu__desc">${esc(m.desc)}</p><span class="menu__cat">${esc(m.category)}</span></li>`).join('');
  const items = $$('.menu__item', list);
  const run = () => {
    const term = q.value.trim().toLowerCase(); let n = 0;
    items.forEach(li => { const ok = (cat === 'All' || li.dataset.cat === cat) && (!term || li.dataset.text.includes(term)); li.hidden = !ok; n += ok; });
    count.textContent = `${n} ${n === 1 ? 'dish' : 'dishes'}${cat !== 'All' ? ' in ' + cat : ''}${term ? ` matching “${q.value.trim()}”` : ''}`;
    empty.hidden = n > 0;
  };
  q.addEventListener('input', run);
  chips.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.cat;
    $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', c === b)); run();
  });
  run();
})();

/* spotlight tabs (ARIA tabs, arrow keys) */
(() => {
  const tabs = $$('.tab');
  const select = (t, focus) => {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    const key = t.id.replace('tab-', '');
    $$('.spot__img').forEach(p => p.classList.toggle('is-active', p.dataset.panel === key));
    focus && t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
    });
  });
})();

/* gallery lightbox */
(() => {
  const lb = $('#lightbox'), stage = $('#lb-stage'), cap = $('#lb-cap'), cnt = $('#lb-count'), tiles = $$('.tile');
  let i = 0, back = null, x0 = null;
  const show = n => {
    i = (n + tiles.length) % tiles.length; const t = tiles[i], alt = $('img', t).alt;
    stage.innerHTML = t.dataset.video
      ? `<video controls playsinline muted loop autoplay poster="${t.dataset.full}" aria-label="${esc(alt)}"><source src="${t.dataset.video}.webm" type="video/webm"><source src="${t.dataset.video}.mp4" type="video/mp4"></video>`
      : `<img src="${t.dataset.full}" alt="${esc(alt)}">`;
    cap.textContent = t.dataset.cap || ''; cnt.textContent = `${i + 1} / ${tiles.length}`;
  };
  const close = () => { if (lb.hidden) return; stage.innerHTML = ''; closeLayer(lb, () => back && back.focus({ preventScroll: true })); };
  tiles.forEach((t, n) => t.addEventListener('click', () => { back = t; show(n); openLayer(lb); trap($('.lb', lb)); }));
  $('.lb__close', lb).addEventListener('click', close);
  $('.lb__prev', lb).addEventListener('click', () => show(i - 1));
  $('.lb__next', lb).addEventListener('click', () => show(i + 1));
  lb.addEventListener('click', e => { if (e.target.classList.contains('lb')) close(); });
  lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
  addEventListener('keydown', e => {
    if (!lb.hidden) { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); return; }
    if (e.key === 'Escape') { closeModal(); closeDrawer(); }
  });
})();

/* visit: contact, hours, open-now badge (business timezone) */
function openNow(hours, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  const day = p.weekday.toLowerCase().slice(0, 3), now = `${p.hour.replace('24', '00')}:${p.minute}`;
  return { day, open: (hours[day] || []).some(([a, b]) => now >= a && now < b) };
}
(() => {
  const days = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
  const fmt = t => { let [h, m] = t.split(':').map(Number); const ap = h >= 12 && h < 24 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
  const hasHours = days.some(([d]) => (SITE.hours[d] || []).length);
  if (hasHours) {
    const { day, open } = openNow(SITE.hours, SITE.timezone);
    const table = `<table class="hours"><tbody>${days.map(([d, n]) => `<tr${d === day ? ' class="is-today"' : ''}><th scope="row">${n}</th><td>${(SITE.hours[d] || []).length ? SITE.hours[d].map(([a, b]) => `${fmt(a)} – ${fmt(b)}`).join(', ') : 'Closed'}</td></tr>`).join('')}</tbody></table>`;
    $('#v-hours').innerHTML = table; $('#f-hours').innerHTML = table;
    const b = $('#open-badge'); b.hidden = false; b.textContent = open ? 'Open now' : 'Closed now'; b.classList.toggle('is-open', open);
  }
  if (SITE.address) { $('#v-address').textContent = SITE.address; const d = $('#v-directions'); d.href = dirs; d.hidden = false; $('#v-order').classList.replace('btn--solid', 'btn--outline'); }
  if (tel) { $('#v-phone').innerHTML = `<a href="tel:${tel}">${esc(SITE.phone)}</a>`; const c = $('#v-call'); c.href = 'tel:' + tel; c.hidden = false; }
  if (wa) { $('#v-wa-row').hidden = false; $('#v-wa').innerHTML = `<a href="${esc(wa)}" target="_blank" rel="noopener">Chat on WhatsApp</a>`; }
  if (SITE.mapQuery) $('#v-map').innerHTML = `<iframe title="Map to ${esc(SITE.name)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(SITE.mapQuery)}&output=embed"></iframe>`;
  const c = [SITE.address && `<p>${esc(SITE.address)}</p>`, tel && `<p><a href="tel:${tel}">${esc(SITE.phone)}</a></p>`,
    wa && `<p><a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></p>`, SITE.email && `<p><a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a></p>`].filter(Boolean);
  if (c.length) $('#f-contact').innerHTML = c.join('');
  $('#f-socials').innerHTML = Object.entries(SITE.socials).filter(([, u]) => u).map(([k, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${k}">${svg(k)}</a>`).join('');
  $('#year').textContent = new Date().getFullYear();
  /* floating button: WhatsApp, else call, else the order modal */
  if (wa || tel) {
    const a = document.createElement('a'); a.className = fab.className; a.id = 'fab';
    a.href = wa || 'tel:' + tel; if (wa) { a.target = '_blank'; a.rel = 'noopener'; }
    a.setAttribute('aria-label', wa ? 'Chat on WhatsApp' : "Call Sarge's Seafood"); a.innerHTML = svg(wa ? 'wa' : 'phone');
    fab.replaceWith(a);
  }
})();
