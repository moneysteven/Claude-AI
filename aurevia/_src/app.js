/* =====================================================================================
   AURÉVIA HAIR GROWTH — site script
   ▸ Fill in SITE below (anything left as null shows as a labelled placeholder on the page).
   ▸ Add real, permission-given reviews to REVIEWS. The Kind Words section stays hidden while it is empty.
   ▸ Payment runs through Whop (see WHOP_… below). Order and Club details are emailed to EMAIL.
   ===================================================================================== */
const SITE = {
  BRAND: 'Aurévia Hair Growth',
  MODEL: 'Alisaundra Lewis',  // her full name
  FIRST: 'Alisaundra',        // her first name
  TAGLINE: 'Nourish · Strengthen · *Grow*', // from the label; wrap one word in *stars* to set it in italic serif
  CITY: 'Kingston', COUNTRY: 'Jamaica',
  AREA: 'island-wide & overseas',
  PHONE: '+1 (876) 883-9057', // shown and used for calls, texts and WhatsApp questions
  WHATSAPP: '18768839057',     // digits with country code
  EMAIL: 'lewisalisaundra@gmail.com', // order and Club emails go here (FormSubmit: activate once, see README)
  ORDER_EMAIL: null,      // inbox for order emails, if different from EMAIL

  // ---- Payment: the Whop checkout appears right on the page (Whop Elements). Prices are set in Whop, not here.
  WHOP_CHECKOUT: 'https://whop.com/checkout/ch_533TVX1FAU0NyCK/', // the checkout link (used if the on-page checkout can't load)
  WHOP_CONFIG: 'ch_533TVX1FAU0NyCK', // the id at the end of that link
  WHOP_PLAN: 'plan_aduAdmQyupmrQ',   // the oil's pricing option on Whop (Aurévia Hair care · Hair Growth Oil)
  PRICE: 15, CURRENCY: 'USD',        // shown on the site; keep it the same as the price in Whop
  MAX_QTY: null,                     // null = no limit. In Whop, turn on “allow multiple quantity” for the oil’s price.

  // ---- Delivery. Fees are an extra charge on top of the product price (in JMD).
  // To have a fee charged in the same Whop payment, create a pricing option for it in Whop and put its plan_… id in `plan`.
  PREP_TIME: '1–3 days',
  PICKUP_PLACE: 'Kingston',
  DELIVERY_CURRENCY: 'JMD',
  DELIVERY: [
    { id: 'pickup', kind: 'pickup', label: 'Kingston pickup', note: 'Fee depends on where you collect', fee: null, feeLabel: 'Varies' },
    { id: 'knutsford', kind: 'branch', courier: 'Knutsford Express', label: 'Knutsford Express', note: 'Collect at your nearest Knutsford Express office', fee: 700, plan: null },
    { id: 'overseas', kind: 'overseas', label: 'Overseas', note: 'Shipping quoted for your country', fee: null }
  ],
  RANGE_INTRO: 'One blend of oils and herbs, with castor oil, rosemary oil and amla, to nourish the scalp and add shine and strength.',
  DELIVERY_SUMMARY: 'No same-day delivery: please allow 1–3 days for us to prepare your order. Kingston pickup (the fee depends on where you collect) · Knutsford Express JMD 700 (collect at your nearest office) · Overseas quoted by email. These fees are an extra charge on top of the product price.',
  PICKUP: 'Kingston. The fee depends on where in Kingston you’d like to collect. We’ll email you the fee, a secure link to pay it, and when your order is ready.',
  PICKUP_SHORT: 'Pickup in Kingston',
  PICKUP_MAPS_QUERY: null,
  REPLY_HOURS: '24/7',
  OVERSEAS: 'Yes. Choose Overseas when you order and we’ll email you a shipping quote and a secure link to pay it before your order ships.',
  ABOUT_LEAD: 'Alisaundra Lewis has used Aurévia consistently to keep her hair natural and beautiful.',
  ABOUT_STORY: 'It’s the oil in her own routine, and the same bottle she now shares with you: for a scalp that feels nourished and natural hair that looks healthy and full.',
  MODEL_TITLE: null,
  RESTOCK_WEEKS: null,    // e.g. 6
  WHOLESALE: false,       // true shows the "Salons & wholesale" card
  RETURN_DAYS: null, DAMAGE_WINDOW: null, REFUND_DAYS: null, RETURN_POSTAGE: null, OPENED_POLICY: null,
  WHEN_DIFFERENCE: null,  // her honest answer to "When might I notice a difference?"
  CREDIT: null, CREDIT_URL: null, // e.g. 'Powered by …' and its link
  LEGAL_UPDATED: null,    // e.g. '1 December 2026'
  /* Real customer results only, with written permission:
     RESULTS: { before: 'assets/img/…', after: 'assets/img/…', weeks: 8, product: 'Hair Growth Oil' } */
  RESULTS: null
};
const REVIEWS = [
  // { name: 'Initials or first name', place: 'Town', text: 'Copied word for word', product: 'Hair Growth Oil', date: '2026-11', permission: true }
];
const REGIONS = { Jamaica: ['Kingston', 'St. Andrew', 'St. Thomas', 'Portland', 'St. Mary', 'St. Ann', 'Trelawny', 'St. James', 'Hanover', 'Westmoreland', 'St. Elizabeth', 'Manchester', 'Clarendon', 'St. Catherine'] };
const SAFETY = 'Patch test 24 hours before first use. Do not use on broken or irritated skin. If you are pregnant, breastfeeding, have a scalp condition or take medication, ask your doctor first.';
/* Product text (from the label). The price is PRICE above, set in Whop. */
const SEED_PRODUCTS = [
  { id: 'growth-oil', name: 'Aurévia Hair Growth Oil', italic_word: 'Oil', product_type: 'Hair growth oil', size: '2 fl oz (60 ml)', price: null,
    short_desc: 'With castor oil, rosemary oil & amla.', who_for: 'Nourishes the scalp, helps reduce breakage and adds shine and strength, for longer, stronger, healthier-looking hair.',
    key_ingredients: 'Castor oil, rosemary oil & amla',
    inci: 'Fenugreek, Sunflower, Coconut Oil Infusion, Amla, Shikakai, Henna, Hibiscus, Castor, Peppermint E/Oil, Pumpkin Seed Oil, Vitamin E/Oil, Aloe Vera Oil, Essential Oils, Rosemary E/Oil, T3 E/Oil, Cloves E/Oil',
    how_to_use: ['Apply a small amount to scalp and hair.', 'Gently massage.', 'Style as desired.'], warnings: 'For external use only. Avoid contact with eyes. Keep out of reach of children.', image: 'product-front', in_stock: true, is_kit: false, kit_items: [], sort: 10 }
];
const IMG = { /* responsive widths generated for each image */
  'product-front': [480, 800, 1200], 'product-close': [480, 800, 1200], 'product-thumb': [160], 'hand-chin': [600, 900, 1200],
  'hand-present': [600, 900, 1200], 'hand-dryer': [600, 900, 1200], 'hand-ritual': [600, 900, 1200]
};

(function () {
  'use strict';
  const doc = document, root = doc.documentElement;
  const $ = (s, r) => (r || doc).querySelector(s), $$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ph = label => `<span class="ph">[Owner to fill in: ${esc(label)}]</span>`;
  const CFG = window.AUREVIA_CONFIG || {};
  const PREVIEW = CFG.PREVIEW === true || /[?&]preview=1\b/.test(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  root.classList.remove('no-js'); root.classList.add('js');
  if (reduced) root.classList.add('reduced');

  /* ------------------------------------------------------------------ facts → page */
  const digits = s => String(s || '').replace(/\D/g, '');
  const waNumber = () => digits(SITE.WHATSAPP || SITE.PHONE);
  const FACT = Object.assign({}, SITE);
  function bigPhone(p) { const d = digits(p); if (!d) return p; const g = []; let rest = d;
    if (rest.length > 10) { g.push(rest.slice(0, rest.length - 10)); rest = rest.slice(-10); }
    if (rest.length === 10) g.push(rest.slice(0, 3), rest.slice(3, 6), rest.slice(6)); else if (rest.length === 7) g.push(rest.slice(0, 3), rest.slice(3)); else g.push(rest);
    return g.join(' – '); }
  // the big phone number stays on one line: shrink it to fit its column if needed
  function fitBig() { $$('.bignum').forEach(el => { el.style.fontSize = ''; if (el.classList.contains('ph') || el.querySelector('.ph')) return; const w = el.clientWidth, sw = el.scrollWidth;
    if (w && sw > w) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * w / sw * .98).toFixed(1) + 'px'; }); }
  let fitT; window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fitBig, 150); }, { passive: true });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fitBig);
  const richLine = t => esc(t).replace(/\*(.+?)\*/g, '<em>$1</em>');
  function fillFacts(scope) {
    $$('[data-f]', scope).forEach(el => {
      const key = el.dataset.f, v = FACT[key];
      if (v == null || v === '' || v === false) return;
      const pre = el.dataset.pre || '';
      if (el.dataset.rich !== undefined) el.innerHTML = richLine(v);
      else el.textContent = el.dataset.big !== undefined ? bigPhone(v) : pre + v;
      el.classList.remove('ph');
      if (el.dataset.href === 'tel') el.href = 'tel:+' + digits(v).replace(/^(?=\d{10}$)/, '1');
      if (el.dataset.href === 'mailto') el.href = 'mailto:' + v;
    });
    $$('[data-f]:not([data-href]):not(.ph)', scope).forEach(el => { if (/^\[.*\]$/.test(el.textContent.trim())) el.classList.add('ph'); });
    $$('[data-href]', scope).forEach(el => { if (el.classList.contains('ph')) el.removeAttribute('href'); });
  }
  // mark untouched placeholders
  $$('[data-f]').forEach(el => { if (/^\[.*\]$/.test(el.textContent.trim())) el.classList.add('ph'); });
  fillFacts(doc); fitBig();
  const waLink = msg => waNumber() ? `https://wa.me/${waNumber()}${msg ? '?text=' + encodeURIComponent(msg) : ''}` : null;
  const smsLink = msg => SITE.PHONE ? `sms:+${digits(SITE.PHONE)}${msg ? '?&body=' + encodeURIComponent(msg) : ''}` : null;
  const mailLink = (subj, body) => SITE.EMAIL ? `mailto:${SITE.EMAIL}?subject=${encodeURIComponent(subj || '')}${body ? '&body=' + encodeURIComponent(body) : ''}` : null;
  function wireContactLinks(scope) {
    $$('[data-wa]', scope).forEach(a => { const u = waLink(a.dataset.msg); if (u) { a.href = u; a.target = '_blank'; a.rel = 'noopener'; } else { a.href = '#shop'; a.title = 'WhatsApp number not added yet'; } });
    $$('[data-mail]', scope).forEach(a => { const u = mailLink(a.dataset.subject, a.dataset.body); if (u) a.href = u; else { a.href = '#shop'; a.title = 'Email not added yet'; } });
    $$('[data-sms]', scope).forEach(a => { const u = smsLink(a.dataset.msg); if (u) a.href = u; else { a.href = '#shop'; } });
  }
  wireContactLinks(doc);
  $$('[data-safety]').forEach(el => { el.innerHTML = esc(SAFETY) + ' <span class="ph">[Owner to confirm: exact wording]</span>'; });
  if (SITE.CREDIT) { const c = $('#credit'); c.textContent = SITE.CREDIT; c.classList.remove('ph'); if (SITE.CREDIT_URL) { c.href = SITE.CREDIT_URL; c.target = '_blank'; c.rel = 'noopener'; } }
  if (SITE.PICKUP_MAPS_QUERY) { const q = encodeURIComponent(SITE.PICKUP_MAPS_QUERY); $('#fApple').href = 'https://maps.apple.com/?q=' + q; $('#fGoogle').href = 'https://www.google.com/maps/search/?api=1&query=' + q; $('#fMaps').hidden = false; }
  if (SITE.WHOLESALE) $('#fWholesale').hidden = false;
  if (!SITE.LEGAL_UPDATED) FACT.LEGAL_UPDATED = null;

  /* ------------------------------------------------------------------ toast, copy */
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
  async function copyText(text, okMsg) {
    try { await navigator.clipboard.writeText(text); toast(okMsg || 'Copied'); }
    catch (e) { const ta = doc.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; doc.body.appendChild(ta); ta.select();
      let ok = false; try { ok = doc.execCommand('copy'); } catch (_) {} ta.remove(); toast(ok ? (okMsg || 'Copied') : 'Press and hold to copy'); }
  }
  $('#copyNum').addEventListener('click', () => SITE.PHONE ? copyText(SITE.PHONE, 'Number copied') : toast('The phone number hasn’t been added yet'));

  /* ------------------------------------------------------------------ smooth scrolling */
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let scrollAnim = null;
  function scrollToY(y, dur) {
    if (reduced) { window.scrollTo(0, y); return; }
    const start = window.scrollY, dist = y - start, t0 = performance.now(); dur = dur || 900;
    cancelAnimationFrame(scrollAnim);
    const step = now => { const p = Math.min(1, (now - t0) / dur); window.scrollTo(0, start + dist * easeIO(p)); if (p < 1) scrollAnim = requestAnimationFrame(step); };
    scrollAnim = requestAnimationFrame(step);
  }
  function scrollToEl(el, offset) { if (!el) return; const y = el.getBoundingClientRect().top + window.scrollY - (offset || 0); scrollToY(Math.max(0, y)); }
  const LEGAL = ['privacy', 'terms', 'shipping'];
  doc.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1);
    if (LEGAL.includes(id)) return; // handled by hashchange
    const el = id ? doc.getElementById(id) : null;
    if (!el && id) return;
    e.preventDefault();
    if (a.hasAttribute('data-close')) closeMenu(true);
    if (!$('#legal').hidden) closeLegal(false);
    scrollToEl(el || doc.body, id === 'order' ? 90 : 0);
    if (el && id !== 'hero') { el.setAttribute('tabindex', '-1'); setTimeout(() => el.focus({ preventScroll: true }), reduced ? 0 : 900); }
  });
  $('#toTop').addEventListener('click', () => scrollToY(0, 1100));

  /* ------------------------------------------------------------------ header, fab, menu */
  const hdr = $('#hdr'), fab = $('#fab'), hero = $('#hero');
  let lastY = window.scrollY;
  function onScrollUI() {
    const y = window.scrollY, heroH = hero.offsetHeight;
    if (y < 80) hdr.classList.remove('hide');
    else if (y > lastY + 4 && y > heroH * .6) hdr.classList.add('hide');
    else if (y < lastY - 4) hdr.classList.remove('hide');
    lastY = y;
    fab.classList.toggle('show', y > heroH * .75);
  }
  const menu = $('#menu'), menuBtn = $('#menuOpen');
  function openMenu() {
    menu.hidden = false; doc.body.classList.add('locked'); menuBtn.setAttribute('aria-expanded', 'true');
    const cur = currentSection();
    $$('#menu li a').forEach((a, i) => { a.setAttribute('aria-current', a.dataset.sec === cur ? 'true' : 'false'); a.parentElement.style.transitionDelay = (reduced ? 0 : 120 + i * 60) + 'ms'; });
    requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('open')));
    setTimeout(() => $('#menuClose').focus(), 50);
  }
  function closeMenu(skipFocus) {
    if (menu.hidden) return;
    menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); doc.body.classList.remove('locked');
    $$('#menu li').forEach(li => li.style.transitionDelay = '0ms');
    setTimeout(() => { menu.hidden = true; }, reduced ? 0 : 600);
    if (!skipFocus) menuBtn.focus();
  }
  menuBtn.addEventListener('click', openMenu);
  $('#menuClose').addEventListener('click', () => closeMenu());
  function trapFocus(container, e) {
    const f = $$('a[href],button:not([disabled]),input:not([type=hidden]):not(.hp),select,textarea,[tabindex]:not([tabindex="-1"])', container).filter(x => x.offsetParent !== null);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  doc.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!$('#sheet').hidden) closeSheet(); else if (!$('#legal').hidden) closeLegal(true); else if (!menu.hidden) closeMenu(); }
    if (e.key === 'Tab') { if (!menu.hidden) trapFocus(menu, e); else if (!$('#sheet').hidden) trapFocus($('#sheet'), e); else if (!$('#legal').hidden) trapFocus($('#legal'), e); }
  });
  const SECS = ['hero', 'shop', 'results', 'club', 'about'];
  function currentSection() { let cur = 'hero', best = Infinity; SECS.forEach(id => { const r = doc.getElementById(id).getBoundingClientRect(); const d = Math.abs(r.top); if (r.top < innerHeight * .5 && r.bottom > innerHeight * .3 && d < best) { best = d; cur = id; } }); return cur; }
  fab.addEventListener('click', () => scrollToEl($('#order'), 90));

  /* ------------------------------------------------------------------ legal pages (#privacy #terms #shipping) */
  let legalReturnY = 0, legalFrom = null;
  function openLegal(id) {
    const tpl = doc.getElementById('tpl-' + id); if (!tpl) return;
    if ($('#legal').hidden) { legalReturnY = window.scrollY; legalFrom = doc.activeElement; }
    const body = $('#legalBody'); body.innerHTML = ''; body.appendChild(tpl.content.cloneNode(true));
    $$('[data-f]', body).forEach(el => { if (/^\[.*\]$/.test(el.textContent.trim())) el.classList.add('ph'); });
    fillFacts(body);
    $$('.cur-fill', body).forEach(el => { if (state.currency) { el.textContent = state.currency; } else el.classList.add('ph'); });
    $('#legal').hidden = false; $('#legal').scrollTop = 0; doc.body.classList.add('locked');
    setTimeout(() => $('#legalBack').focus(), 30);
  }
  function closeLegal(restoreHash) {
    $('#legal').hidden = true; doc.body.classList.remove('locked');
    if (restoreHash && LEGAL.includes(location.hash.slice(1))) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } }
    window.scrollTo(0, legalReturnY);
    if (legalFrom && legalFrom.focus) legalFrom.focus({ preventScroll: true });
  }
  $('#legalBack').addEventListener('click', e => { e.preventDefault(); closeLegal(true); });
  function onHash() { const id = location.hash.slice(1); if (LEGAL.includes(id)) openLegal(id); else if (!$('#legal').hidden) closeLegal(false); }
  window.addEventListener('hashchange', onHash);

  /* ------------------------------------------------------------------ sheet (bottom drawer) */
  let sheetFrom = null;
  function openSheet(html) {
    sheetFrom = doc.activeElement;
    $('#sheetBody').innerHTML = html; const s = $('#sheet'), sc = $('#scrim');
    s.hidden = false; sc.hidden = false; doc.body.classList.add('locked');
    requestAnimationFrame(() => requestAnimationFrame(() => { s.classList.add('show'); sc.classList.add('show'); }));
    setTimeout(() => { const f = $('button,a[href]', s); f && f.focus(); }, 60);
    return s;
  }
  function closeSheet() {
    const s = $('#sheet'), sc = $('#scrim'); s.classList.remove('show'); sc.classList.remove('show');
    setTimeout(() => { s.hidden = true; sc.hidden = true; if (menu.hidden && $('#legal').hidden) doc.body.classList.remove('locked'); }, reduced ? 0 : 550);
    if (sheetFrom && sheetFrom.focus) sheetFrom.focus({ preventScroll: true });
  }
  $('#scrim').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-sheet-close]')) closeSheet(); });

  /* ------------------------------------------------------------------ reveal on scroll */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); $$('.display', en.target).forEach(d => d.classList.add('in')); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .08 }) : null;
  function observe(scope) {
    $$('.rv, .settle', scope).forEach((el, i) => {
      if (!io || reduced) { el.classList.add('in'); return; }
      const sib = el.parentElement ? $$(':scope > .rv', el.parentElement) : [];
      const k = sib.indexOf(el); if (k > 0) el.style.transitionDelay = (k * 80) + 'ms';
      io.observe(el);
    });
  }
  observe(doc);

  /* ------------------------------------------------------------------ results zoom + parallax (one rAF loop on scroll) */
  const zoom = $('#results'), zframe = $('#zframe'), zrows = $$('.zrow'), zbar = $('#zbar'), ztitle = $('#ztitle');
  const pars = $$('[data-par]');
  if (SITE.RESULTS && SITE.RESULTS.before && SITE.RESULTS.after) {
    const R = SITE.RESULTS;
    const setImg = (sel, src, alt) => { const pic = $(sel + ' picture', zframe); pic.innerHTML = `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">`; };
    setImg('.before', R.before, `Before: a real customer at the start, shared with permission`);
    setImg('.after', R.after, `After ${R.weeks} weeks of ${R.product}: the same customer, shared with permission`);
    $('.zbadge textPath').textContent = `REAL RESULTS • ${R.weeks} WEEKS • SHARED WITH PERMISSION •`;
    $('.zprogress').innerHTML = `Day 1 <span class="bar"><i id="zbar"></i></span> Week ${esc(R.weeks)}`;
    ztitle.innerHTML = `From day one to <em>week ${esc(R.weeks)}</em>`;
    const cap = doc.createElement('p'); cap.className = 'zcap'; cap.innerHTML = `<span>Real customer · ${esc(R.weeks)} weeks of ${esc(R.product)} · shared with permission. Individual results vary.</span>`;
    $('.zoom-stick').appendChild(cap);
  }
  let ticking = false;
  function frame() {
    ticking = false; onScrollUI();
    if (reduced) return;
    const vh = innerHeight;
    const zr = zoom.getBoundingClientRect();
    if (zr.bottom > 0 && zr.top < vh) {
      const p = Math.min(1, Math.max(0, -zr.top / (zr.height - vh)));
      const g = Math.min(1, p / .55), s = .42 + .58 * (1 - Math.pow(1 - g, 3));
      zframe.style.transform = `scale(${s.toFixed(4)})`; zframe.style.borderRadius = (18 / s).toFixed(1) + 'px';
      zframe.style.setProperty('--wipe', (((p - .38) / .44) * 112 - 6).toFixed(2));
      const bar = $('#zbar'); bar && bar.style.setProperty('--p', p.toFixed(3));
      zrows.forEach(r => { r.style.transform = `translateX(${(+r.dataset.dir * (p - .5) * 46).toFixed(2)}vw)`; });
      ztitle.classList.toggle('show', p > .8);
    }
    pars.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return; const c = r.top + r.height / 2 - vh / 2; el.style.transform = `translateY(${(c * +el.dataset.par).toFixed(1)}px)`; });
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  /* ------------------------------------------------------------------ marquee */
  (function () {
    const parts = ['Hair Growth Oil', '<em>Aurévia</em>', 'Nourish · Strengthen · Grow', '<em>Roots to ends</em>'];
    if (SITE.AREA) parts.push(`<em>Ships ${esc(SITE.AREA)}</em>`);
    const one = parts.map(p => `${p} <i>✦</i>`).join(' ');
    $('#marq').innerHTML = `<span>${one} ${one}</span><span>${one} ${one}</span>`;
  })();

  /* ------------------------------------------------------------------ cursor (desktop mouse only) */
  if (finePointer && !reduced) {
    const cur = $('#cursor'), lab = $('span', cur); let x = -100, y = -100, cx = -100, cy = -100, raf = 0;
    const loop = () => { cx += (x - cx) * .2; cy += (y - cy) * .2; cur.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`; raf = (Math.abs(x - cx) + Math.abs(y - cy) > .3) ? requestAnimationFrame(loop) : 0; };
    doc.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; x = e.clientX; y = e.clientY; cur.classList.add('on'); if (!raf) raf = requestAnimationFrame(loop);
      const t = e.target.closest && e.target.closest('[data-cursor]'); cur.classList.toggle('big', !!t); lab.textContent = t ? t.dataset.cursor : ''; }, { passive: true });
    doc.addEventListener('pointerleave', () => cur.classList.remove('on'));
  }

  /* ------------------------------------------------------------------ offline note */
  const offl = () => { $('#offline').hidden = navigator.onLine !== false; };
  window.addEventListener('online', offl); window.addEventListener('offline', offl); offl();

  /* ================================================================== NOTIFICATIONS
     Order and Club emails go to SITE.EMAIL through FormSubmit (formsubmit.co: free, no account). The very first
     submission sends a one-time "Activate" email to that inbox. Nothing is sent from the Claude preview. */
  const ownerInbox = () => SITE.ORDER_EMAIL || SITE.EMAIL;
  async function emailOwner(subject, fields) {
    if (PREVIEW || !ownerInbox()) return false;
    try {
      const r = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(ownerInbox()), {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.assign({ _subject: subject, _template: 'table' }, fields)) });
      const j = await r.json().catch(() => ({}));
      return String(j.success) === 'true';
    } catch (e) { return false; }
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function joinClub(p) {
    if (PREVIEW) { await wait(600); return { ok: true }; }
    if (p.website) return { ok: true }; // honeypot: a bot filled the hidden field
    const ok = await emailOwner('New Aurévia Club member', { Name: p.name, 'Contact by': p.contact_method, email: p.email || '—', Phone: p.phone || '—',
      Birthday: p.birthday_day && p.birthday_month ? `${p.birthday_day}/${p.birthday_month}` : '—', 'Restock reminder': p.restock_reminder ? 'Yes' : 'No',
      'Agreed to messages': p.consent ? 'Yes, ' + new Date().toISOString().slice(0, 10) : 'No', 'Interested in': p.interest || '—' });
    if (ok) return { ok: true }; throw new Error('offline');
  }

  /* ================================================================== STATE */
  const state = { products: SEED_PRODUCTS.slice(), stage: 'form', qty: 1, delivery: null, ref: null, paymentId: null, returnStatus: null,
    form: { name: '', phone: '', email: '', street: '', town: '', region: '', branch: '', spot: '', city: '', country: '', postcode: '', notes: '', terms: false } };
  const prod = id => state.products.find(p => p.id === id);
  const MAXQ = SITE.MAX_QTY ? Math.max(1, Math.floor(+SITE.MAX_QTY)) : 9999;
  const DELIV = SITE.DELIVERY || [];
  const delOpt = () => DELIV.find(d => d.id === state.delivery) || null;
  const fmtMoney = (cur, n, dec) => `${cur} ${Number(n).toLocaleString('en-US', { minimumFractionDigits: dec || 0, maximumFractionDigits: 2 })}`;
  const priceText = q => SITE.PRICE != null ? fmtMoney(SITE.CURRENCY || 'USD', SITE.PRICE * (q || 1), 2) : null;
  const priceHTML = () => priceText() ? `<span class="num">${esc(priceText())}</span>` : '<span class="small">Price shown at checkout</span>';
  const feeText = d => d.feeLabel ? d.feeLabel : d.fee == null ? 'Quoted' : +d.fee === 0 ? 'Free' : (d.from ? 'from ' : '') + fmtMoney(SITE.DELIVERY_CURRENCY || 'JMD', d.fee);
  const feePaidInCheckout = d => !!(d && d.plan && SITE.WHOP_PLAN);
  const nameHTML = p => { const n = esc(p.name), w = p.italic_word && esc(p.italic_word); if (!w) return n; const i = n.lastIndexOf(w); return i < 0 ? n : n.slice(0, i) + '<em>' + w + '</em>' + n.slice(i + w.length); };
  function picture(key, sizes, alt, cls) {
    if (!key) return `<div class="ph-box" role="img" aria-label="Photo to come">${ph('photo')}</div>`;
    if (/^(https?:)?\/\//.test(key) || key.indexOf('/') > -1) return `<img src="${esc(key)}" alt="${esc(alt)}" loading="lazy"${cls ? ` class="${cls}"` : ''}>`;
    const ws = IMG[key] || [800]; const set = ext => ws.map(w => `assets/img/${key}-${w}.${ext} ${w}w`).join(', ');
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="assets/img/${key}-${ws[Math.min(1, ws.length - 1)]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" alt="${esc(alt)}" loading="lazy" decoding="async"${cls ? ` class="${cls}"` : ''}></picture>`;
  }

  /* ================================================================== COLLECTION */
  const BAG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>';
  function renderCollection() {
    const cards = $('#cards'); const html = [];
    state.products.forEach(p => {
      const steps = (p.how_to_use || []).filter(Boolean);
      html.push(`<article class="card lift pcard rv" data-cursor="SHOP" aria-labelledby="pn-${esc(p.id)}">
        <div class="ph-wrap settle">${picture(p.image || 'product-front', '(min-width:1000px) 30vw, (min-width:700px) 46vw, 92vw', `${p.name} bottle`)}<span class="chip chip-glass">${p.product_type ? esc(p.product_type) : ph('product type')}</span></div>
        <div class="pc-body">
          <h3 class="h3" id="pn-${esc(p.id)}">${nameHTML(p)}</h3>
          <p class="pc-sub">${p.short_desc ? esc(p.short_desc) : ph('one-line description')} · ${p.size ? esc(p.size) : ph('size')}</p>
          <button class="toggle" type="button" aria-expanded="false" aria-controls="det-${esc(p.id)}">Details &amp; price <span class="pm-icon" aria-hidden="true"></span></button>
          <div class="collapse" id="det-${esc(p.id)}"><div><div class="details">
            <div class="price">${priceHTML()}</div>
            <dl>
              <div><dt>What it’s for</dt><dd>${p.who_for ? esc(p.who_for) : ph('what it is for and who it is for')}</dd></div>
              <div><dt>Key ingredients</dt><dd>${p.key_ingredients ? esc(p.key_ingredients) : ph('key ingredients')}</dd></div>
              <div><dt>How to use</dt><dd>${steps.length ? `<ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ph('how to use, 3 short steps')}</dd></div>
              <div><dt>Size</dt><dd>${p.size ? esc(p.size) : ph('size')}</dd></div>
            </dl>
            <button class="link" type="button" data-inci="${esc(p.id)}">Full ingredients</button>
            <p class="safety">${esc(SAFETY)}${p.warnings ? '<br>' + esc(p.warnings) : ''}</p>
            <div class="btns">${p.in_stock
              ? `<a class="btn btn-dark" href="#order" data-purchase>${BAG_SVG}Purchase now</a>`
              : `<button class="btn btn-glass btn-block" type="button" data-notify="${esc(p.id)}">Sold out · tell me when it’s back</button>`}</div>
          </div></div></div>
        </div></article>`);
    });
    // fewer than three products: complete the row with photos of the oil in her hands
    const tiles = [['hand-chin', 'Nourish the <em>scalp</em>', 'Castor oil, rosemary oil and amla, blended with fenugreek, hibiscus and peppermint.'], ['hand-present', 'Stronger-looking <em>lengths</em>', 'Helps reduce breakage and adds shine, for longer, healthier-looking hair.'], ['hand-dryer', 'Apply, massage, <em>style</em>', 'A small amount on scalp and hair, massage it in, then style as usual.']];
    for (let i = state.products.length; i < 3 && i - state.products.length < tiles.length; i++) {
      const t = tiles[i - state.products.length];
      html.push(`<figure class="card ptile rv" data-cursor="VIEW"><div class="ph-wrap settle">${picture(t[0], '(min-width:1000px) 30vw, (min-width:700px) 46vw, 92vw', 'Alisaundra holding the Hair Growth Oil bottle')}</div><figcaption><b>${t[1]}</b>${esc(t[2])}</figcaption></figure>`);
    }
    if (SITE.WHOLESALE) {
      const msg = `Hi ${SITE.FIRST || ''}, I'm interested in wholesale. Business name: ___. Location: ___. Products and quantities: ___.`.replace('Hi ,', 'Hi,');
      html.push(`<article class="card lift pcard rv"><div class="ph-wrap" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;background:none">${picture('hand-dryer', '15vw', 'Alisaundra holding the Hair Growth Oil beside her hair dryer')}${picture('product-close', '15vw', 'Close-up of the Hair Growth Oil bottle')}</div>
        <div class="pc-body"><h3 class="h3">Salons &amp; <em>wholesale</em></h3><p class="pc-sub">Priced on request. Every salon is different.</p>
        <div class="details"><div class="btns"><a class="btn btn-dark" data-wa data-msg="${esc(msg)}" href="#shop">Get a quote on WhatsApp</a><a class="btn btn-glass" data-mail data-subject="Wholesale enquiry" data-body="${esc(msg)}" href="#shop">Get a quote by email</a></div></div></div></article>`);
    }
    cards.innerHTML = html.join('');
    wireContactLinks(cards); observe(cards);
    $('#curNote').textContent = (SITE.CURRENCY ? `Price in ${SITE.CURRENCY}, paid securely through Whop. ` : 'Paid securely through Whop. ') + 'Delivery is an extra charge.';
  }
  $('#cards').addEventListener('click', e => {
    if (e.target.closest('[data-purchase]')) { e.preventDefault(); e.stopPropagation(); scrollToEl($('#order'), 90); setTimeout(() => { const c = $('#delChoices .choice', ob()); c && c.focus({ preventScroll: true }); }, reduced ? 0 : 950); return; }
    const t = e.target.closest('button'); if (!t) return;
    if (t.classList.contains('toggle')) {
      const open = t.getAttribute('aria-expanded') !== 'true'; t.setAttribute('aria-expanded', String(open));
      doc.getElementById(t.getAttribute('aria-controls')).classList.toggle('open', open);
    } else if (t.dataset.inci) { const p = prod(t.dataset.inci);
      openSheet(`<h3 class="h3" id="sheetTitle">Full <em>ingredients</em></h3><p class="caps">${esc(p.name)}</p><p class="inci">${p.inci ? esc(p.inci) : ph('full ingredient list (INCI), exactly as on the label')}</p><p class="safety">${esc(SAFETY)}</p><div class="btns"><button class="btn btn-dark" type="button" data-sheet-close>Close</button></div>`); }
    else if (t.dataset.notify) { const p = prod(t.dataset.notify); clubInterest = p.name; const ci = $('#clubInterest'); ci.hidden = false; ci.textContent = 'About: ' + p.name + ' restock'; scrollToEl($('#club'), 0); setTimeout(() => $('#c-name').focus({ preventScroll: true }), reduced ? 0 : 950); }
  });

  /* ================================================================== ORDER CARD
     1 Your order · 2 Delivery · 3 Your details · 4 Summary → 5 Pay securely (Whop checkout, right on the page) → Thank you.
     The order is emailed to the owner when the customer continues to payment, and again (with a confirmation to the
     customer) once Whop reports the payment. Prices come from Whop; nothing about the amount is set in the browser. */
  const ICON = {
    bag: '<path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>',
    arrow: '<path d="M9 6l6 6-6 6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    wa: '<path d="M4 20l1.3-3.8A8 8 0 1 1 8 19z"/>', sms: '<rect x="3" y="5" width="18" height="13" rx="3"/><path d="M8 21l3-3"/>'
  };
  const svg = (n, cls) => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${ICON[n]}</svg>`;
  const head = (n, title, extra) => `<div class="ohead"><span class="stepno">${n}</span><span class="caps">${title}</span>${extra || ''}</div>`;
  const ob = () => $('#orderBody');
  const newRef = () => 'AUR-' + Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  const prepLine = () => `We don’t offer same-day delivery. Please allow ${SITE.PREP_TIME || '1–3 days'} for us to prepare your order before it ships or is ready to collect.`;

  function renderFallback(msg) {
    const first = SITE.FIRST || 'us';
    ob().innerHTML = `<div class="fallback"><p class="eyebrow">Ordering</p><h3 class="h3">Online ordering is having a <em>moment</em></h3>
      <p>${esc(msg || `Please email or call ${first} on ${SITE.PHONE || 'the number on this page'} and ${SITE.FIRST ? 'she' : 'we'}’ll take your order.`)}</p>
      <div class="btns" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:18px"><a class="btn btn-dark" data-mail data-subject="Aurévia order" href="#shop">Email ${esc(SITE.FIRST || 'us')}</a>
      <a class="btn btn-glass" data-wa data-msg="Hi, I'd like to order the Aurévia Hair Growth Oil." href="#shop">${svg('wa')}WhatsApp</a></div></div>`;
    wireContactLinks(ob());
  }

  function field(id, label, opts) {
    const o = opts || {}, v = state.form[id] || '';
    const input = o.select
      ? `<select id="o-${id}"><option value="">Choose…</option>${o.select.map(r => `<option${v === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>`
      : o.area ? `<textarea id="o-${id}" maxlength="400">${esc(v)}</textarea>`
      : `<input id="o-${id}"${o.type ? ` type="${o.type}"` : ''}${o.mode ? ` inputmode="${o.mode}"` : ''} autocomplete="${o.ac || 'off'}" maxlength="${o.max || 120}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''} value="${esc(v)}">`;
    return `<div class="field" id="f-${id}"><label for="o-${id}">${label}</label>${input}${o.hint ? `<span class="hint">${o.hint}</span>` : ''}<span class="err"></span></div>`;
  }
  function delFieldsHTML() {
    const d = delOpt(); if (!d) return '';
    if (d.kind === 'pickup') return `<div class="formgrid">${field('spot', `Where in ${esc(SITE.PICKUP_PLACE || 'Kingston')} would you like to collect?`, { max: 120, hint: 'Name an area or a landmark. The pickup fee depends on the spot, and we’ll email it to you.' })}</div>`;
    if (d.kind === 'branch') return `<div class="formgrid">${field('branch', `Which ${esc(d.courier || d.label)} office or town?`, { ac: 'address-level2', hint: 'We ship to the office you name. Bring ID when you collect.' })}</div>`;
    if (d.kind === 'door') return `<div class="formgrid">${field('street', 'Street address', { ac: 'address-line1', max: 160 })}
      <div class="grid2">${field('town', 'Town / district', { ac: 'address-level2' })}${field('region', 'Parish', { select: REGIONS.Jamaica })}</div></div>`;
    if (d.kind === 'overseas') return `<div class="formgrid">${field('street', 'Street address', { ac: 'address-line1', max: 160 })}
      <div class="grid2">${field('city', 'City', { ac: 'address-level2' })}${field('postcode', 'Postcode / ZIP (optional)', { ac: 'postal-code', max: 20 })}</div>
      ${field('country', 'Country', { ac: 'country-name' })}</div>`;
    return '';
  }
  function feeNote(d) {
    if (!d) return '';
    if (d.kind === 'pickup') return `The pickup fee depends on where in ${SITE.PICKUP_PLACE || 'Kingston'} you collect. We’ll email you the fee and a secure link to pay it, and let you know when your order is ready.`;
    if (d.kind === 'overseas') return 'Overseas shipping is quoted for your country. We’ll email you the cost and a secure link to pay it before your order ships.';
    if (feePaidInCheckout(d)) return 'The delivery fee is added to your payment in the checkout.';
    return `Delivery (${feeText(d)}) is paid separately from the product. We’ll email you a secure link to pay it before your order ships.`;
  }
  function summaryHTML() {
    const p = state.products[0], d = delOpt(), q = state.qty;
    const inCheckout = feePaidInCheckout(d);
    return `<div class="bagsum" style="padding-top:0">
      <div><span>${esc(p.name)}${q > 1 ? ` × ${q}` : ''}</span>${priceText(q) ? `<span class="num">${esc(priceText(q))}</span>` : '<span class="small">At checkout</span>'}</div>
      <div><span>Delivery${d ? ' · ' + esc(d.label) : ''}</span><span>${d ? esc(feeText(d)) : '<span class="small">Choose above</span>'}</span></div>
      <div class="tot"><span class="caps" style="color:var(--espresso)">Pay now</span><span class="num">${inCheckout ? 'Shown in checkout' : esc(priceText(q) || 'Shown in checkout')}</span></div></div>
      ${d ? `<p class="small" style="margin:12px 0 0">${esc(feeNote(d))}</p>` : ''}`;
  }
  function formHTML() {
    const p = state.products[0];
    const qty = MAXQ > 1
      ? `<div class="qty" role="group" aria-label="Quantity"><button type="button" data-wq="-1" aria-label="One fewer"${state.qty > 1 ? '' : ' disabled'}>−</button><input id="o-qty" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${String(MAXQ).length}" autocomplete="off" value="${state.qty}" aria-label="Number of bottles"><button type="button" data-wq="1" aria-label="One more"${state.qty < MAXQ ? '' : ' disabled'}>+</button></div>`
      : '<span class="caps qty1">Qty 1</span>';
    return `<form id="orderForm" novalidate>
    <div class="ostep" id="step1">${head(1, 'Your order')}
      <div class="prow has" data-id="${esc(p.id)}">${picture('product-thumb', '62px', '')}
        <div style="min-width:0"><div class="pn">${nameHTML(p)}</div><div class="pm">${p.size ? `<span>${esc(p.size)}</span>` : ''}${priceHTML()}</div></div>${qty}</div>
      ${MAXQ > 1 ? '' : '<p class="small" style="margin:0">One bottle per order.</p>'}</div>
    <div class="ostep" id="step2">${head(2, 'Delivery')}
      <div class="choices" role="radiogroup" aria-label="Delivery or pickup" id="delChoices">${DELIV.map(o => `<button class="choice" type="button" role="radio" aria-checked="${state.delivery === o.id}" data-del="${esc(o.id)}"><span class="rad" aria-hidden="true"></span><span class="ct">${esc(o.label)}${o.note ? `<small>${esc(o.note)}</small>` : ''}</span><span class="num">${esc(feeText(o))}</span></button>`).join('')}</div>
      <p class="err small" id="delErr" role="alert" hidden></p>
      <p class="small prep">${esc(prepLine())}</p>
      <div id="delFields">${delFieldsHTML()}</div></div>
    <div class="ostep" id="step3">${head(3, 'Your details')}
      <div class="formgrid" style="margin-top:0">
        ${field('name', 'Your name', { ac: 'name', max: 80 })}
        ${field('phone', 'Phone number', { type: 'tel', mode: 'tel', ac: 'tel', max: 20, ph: '876-555-0101' })}
        ${field('email', 'Email', { type: 'email', mode: 'email', ac: 'email', max: 160, hint: 'Your confirmation and receipt are sent here.' })}
        ${field('notes', 'Notes (optional)', { area: true })}
        <label class="check" id="f-terms"><input type="checkbox" id="o-terms"${state.form.terms ? ' checked' : ''}><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span><span>I agree to the <a href="#terms">Terms of Sale</a> and <a href="#shipping">Shipping &amp; Returns</a>.</span></label>
        <p class="small" style="margin:0">By continuing you agree to our <a href="#privacy">Privacy Policy</a>.</p>
        <input class="hp" type="text" id="o-website" tabindex="-1" autocomplete="off" aria-hidden="true">
      </div></div>
    <div class="ostep" id="step4">${head(4, 'Summary')}<div id="sumBox">${summaryHTML()}</div>
      <button class="btn btn-dark btn-block" type="submit" id="toPay" style="margin-top:20px">${svg('lock')}Continue to secure payment</button>
      <p class="small" style="margin:10px 0 0">You’ll pay right here on this page. Payments are processed by Whop.</p></div>
    </form>`;
  }
  function payHTML() {
    const p = state.products[0], d = delOpt();
    return `<div class="ostep rise" id="payStep" tabindex="-1">${head(5, 'Pay securely', '<button class="link" type="button" data-edit style="min-height:32px">Change details</button>')}
      <p class="small" style="margin:0">Order <span class="num" style="color:var(--espresso)">${esc(state.ref)}</span> · ${esc(p.name)}${state.qty > 1 ? ' × ' + state.qty : ''} · ${esc(d.label)}</p>
      <div class="whop-box" id="whopBox"><div id="whopMount"></div><p class="small whop-load" id="whopLoad" aria-live="polite">Loading secure checkout…</p></div>
      <div id="whopFallback" hidden></div>
      <p class="small" style="margin:16px 0 0">${esc(feeNote(d))}</p></div>`;
  }
  function thanksHTML() {
    const d = delOpt(), first = (state.form.name.trim().split(' ')[0]) || '';
    const next = d && d.kind === 'pickup' ? `We’ll prepare it within ${SITE.PREP_TIME || '1–3 days'} and email you the pickup fee and when it’s ready to collect in ${SITE.PICKUP_PLACE || 'Kingston'}.`
      : `We’ll prepare it within ${SITE.PREP_TIME || '1–3 days'} and email you when it ships.`;
    return `<div class="ostep rise thanks" id="thanks" tabindex="-1"><p class="eyebrow">Payment received</p><h3 class="display">Thank you${first ? `, <em>${esc(first)}</em>` : ''}.</h3>
      <p class="lead" style="font-size:1.05rem">Your payment for order <span class="num">${esc(state.ref)}</span> went through. Whop has emailed your receipt${state.form.email ? ' to ' + esc(state.form.email.trim()) : ''}.</p>
      <p>${esc(next)}</p>${d && d.kind !== 'pickup' && d.fee !== 0 && !feePaidInCheckout(d) ? `<p class="small">${esc(feeNote(d))}</p>` : ''}
      <button class="btn btn-dark" type="button" id="againBtn" style="margin-top:22px">${svg('bag')}Shop again</button>
      <p class="small" style="margin-top:20px">Questions? Call or WhatsApp ${SITE.PHONE ? esc(SITE.PHONE) : ph('phone')} or email ${SITE.EMAIL ? esc(SITE.EMAIL) : ph('email')}. See <a href="#shipping">Shipping &amp; Returns</a>.</p></div>`;
  }
  function returnHTML() {
    const s = state.returnStatus;
    if (s === 'succeeded') return `<div class="ostep rise thanks" id="thanks" tabindex="-1"><p class="eyebrow">Payment received</p><h3 class="display">Thank <em>you</em>.</h3>
      <p class="lead" style="font-size:1.05rem">Your payment for order <span class="num">${esc(state.ref)}</span> went through. Whop has emailed your receipt.</p>
      <p>We’ll prepare your order within ${esc(SITE.PREP_TIME || '1–3 days')} and email you when it ships or is ready to collect.</p>
      <button class="btn btn-dark" type="button" id="againBtn" style="margin-top:22px">${svg('bag')}Shop again</button></div>`;
    if (s === 'failed' || s === 'canceled') return `<div class="ostep rise" id="thanks" tabindex="-1"><p class="eyebrow">Payment not completed</p><h3 class="h3">Your payment didn’t <em>go through</em></h3>
      <p>No money was taken for order <span class="num">${esc(state.ref)}</span>. You can try again, with the same or another payment method.</p>
      <button class="btn btn-dark" type="button" id="againBtn" style="margin-top:18px">${svg('bag')}Try again</button></div>`;
    return `<div class="ostep rise" id="thanks" tabindex="-1"><p class="eyebrow">Almost there</p><h3 class="h3">Confirming your <em>payment</em></h3>
      <p>Your payment for order <span class="num">${esc(state.ref)}</span> is still being processed. Whop will email you as soon as it’s confirmed.</p>
      <button class="btn btn-glass" type="button" id="againBtn" style="margin-top:18px">Back to the shop</button></div>`;
  }
  function renderOrder(focusSel) {
    ob().innerHTML = state.stage === 'pay' ? payHTML() : state.stage === 'thanks' ? thanksHTML() : state.stage === 'return' ? returnHTML() : formHTML();
    wireContactLinks(ob());
    if (focusSel) { const el = $(focusSel, ob()); if (el) { scrollToEl(el, 100); el.setAttribute('tabindex', '-1'); setTimeout(() => el.focus({ preventScroll: true }), reduced ? 0 : 700); } }
  }
  function updateFab() { const b = $('#fabCount'); if (b) b.hidden = true; fab.setAttribute('aria-label', 'Go to the order form'); }

  function readForm() {
    const f = state.form;
    Object.keys(f).forEach(k => { if (k === 'terms') return; const el = doc.getElementById('o-' + k); if (el) f[k] = el.value; });
    const t = doc.getElementById('o-terms'); if (t) f.terms = t.checked;
  }
  function fieldErr(id, msg) { const f = doc.getElementById(id); if (!f) return; f.classList.toggle('bad', !!msg); const e = $('.err', f); if (e) e.textContent = msg || ''; if (msg) { f.classList.remove('bad'); void f.offsetWidth; f.classList.add('bad'); } }
  function fmtPhone(v) { const plus = v.trim().startsWith('+'); const d = v.replace(/\D/g, '').slice(0, 15); let o;
    if (d.length <= 3) o = d; else if (d.length <= 7) o = d.slice(0, 3) + '-' + d.slice(3); else if (d.length <= 10) o = d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    else o = d.slice(0, d.length - 10) + '-' + d.slice(-10, -7) + '-' + d.slice(-7, -4) + '-' + d.slice(-4); return (plus ? '+' : '') + o; }
  const validEmail = s => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(s.trim());
  const validPhone = s => { const n = digits(s).length; return n >= 7 && n <= 15; };
  const e164 = s => { const d = digits(s); return d.length === 10 ? '+1' + d : d.length === 11 && d[0] === '1' ? '+' + d : (s.trim().startsWith('+') ? '+' + d : ''); };

  function validate() {
    readForm(); const f = state.form, d = delOpt(), errs = [];
    ['f-name', 'f-phone', 'f-email', 'f-terms', 'f-branch', 'f-spot', 'f-street', 'f-town', 'f-region', 'f-city', 'f-country'].forEach(id => fieldErr(id));
    const de = $('#delErr'); de.hidden = true;
    if (!d) { de.hidden = false; de.textContent = 'Choose pickup or a delivery option.'; errs.push([null, $('#delChoices .choice')]); }
    else if (d.kind === 'pickup' && !f.spot.trim()) errs.push(['f-spot', 'Tell us where in ' + (SITE.PICKUP_PLACE || 'Kingston') + ' you’d like to collect.']);
    else if (d.kind === 'branch' && !f.branch.trim()) errs.push(['f-branch', 'Tell us which office or town to ship to.']);
    else if (d.kind === 'door') { if (!f.street.trim()) errs.push(['f-street', 'Add your street address.']); if (!f.town.trim()) errs.push(['f-town', 'Add your town or district.']); if (!f.region) errs.push(['f-region', 'Choose your parish.']); }
    else if (d.kind === 'overseas') { if (!f.street.trim()) errs.push(['f-street', 'Add your street address.']); if (!f.city.trim()) errs.push(['f-city', 'Add your city.']); if (!f.country.trim()) errs.push(['f-country', 'Add your country.']); }
    if (f.name.trim().length < 2) errs.push(['f-name', 'Add your name.']);
    if (!validPhone(f.phone)) errs.push(['f-phone', 'Check your phone number.']);
    if (!validEmail(f.email)) errs.push(['f-email', 'Check your email address.']);
    if (!f.terms) errs.push(['f-terms', 'Please agree to the terms to continue.']);
    errs.forEach(([id, m]) => { if (id) fieldErr(id, m); });
    if (errs.length) { const [id, el] = errs[0]; const target = id ? $('input, select, textarea', doc.getElementById(id)) : el; if (target) target.focus(); return false; }
    return true;
  }
  function addressText() {
    const f = state.form, d = delOpt(); if (!d) return '';
    if (d.kind === 'pickup') return 'Pickup in ' + (SITE.PICKUP_PLACE || 'Kingston') + ': ' + f.spot.trim();
    if (d.kind === 'branch') return (d.courier || d.label) + ' office: ' + f.branch.trim();
    if (d.kind === 'door') return [f.street, f.town, f.region, 'Jamaica'].map(s => (s || '').trim()).filter(Boolean).join(', ');
    return [f.street, f.city, f.postcode, f.country].map(s => (s || '').trim()).filter(Boolean).join(', ');
  }
  function orderFields(status) {
    const f = state.form, d = delOpt(), p = state.products[0];
    return { Order: state.ref, Status: status, Product: p.name + (p.size ? ', ' + p.size : ''), Quantity: String(state.qty), Price: priceText(state.qty) || 'As shown on Whop',
      Delivery: d.label, 'Delivery fee': (d.kind === 'pickup' ? 'Depends on the pickup spot' : feeText(d)) + (d.fee === 0 ? '' : feePaidInCheckout(d) ? ' (paid in checkout)' : ' (to be paid separately)'),
      'Deliver to': addressText(), Name: f.name.trim(), Phone: f.phone.trim(), email: f.email.trim(), Notes: f.notes.trim() || '—' };
  }
  function goPay() {
    if (!validate()) return;
    if (($('#o-website') || {}).value) return; // honeypot
    state.ref = newRef(); state.paymentId = null; state.stage = 'pay';
    renderOrder('#payStep'); mountWhop();
    emailOwner(`New Aurévia order ${state.ref} – waiting for payment`, orderFields('Waiting for payment on Whop'));
  }
  function paid(paymentId) {
    if (state.stage !== 'pay') return;
    state.paymentId = paymentId || ''; state.stage = 'thanks'; renderOrder('#thanks');
    const f = orderFields('PAID on Whop'); f['Whop payment'] = state.paymentId;
    const d = delOpt(), next = d.kind === 'pickup' ? feeNote(d) : `We'll email you when it ships.${feePaidInCheckout(d) ? '' : ' ' + feeNote(d)}`;
    f._autoresponse = `Thank you for your Aurévia order ${state.ref}. Your payment went through, and Whop has emailed your receipt. Please allow ${SITE.PREP_TIME || '1–3 days'} for us to prepare your order. ${next} Questions? Reply to this email or call ${SITE.PHONE || ''}.`;
    emailOwner(`Paid ✓ Aurévia order ${state.ref}`, f);
  }

  /* ---- Whop checkout, mounted on the page (Whop Elements). Falls back to Whop's own checkout page if it can't load. */
  const WHOP_SRC = 'https://cdn.whop.com/elements/amber/elements.js';
  let whopReady = null, whopInst = null, whopHandle = null;
  function loadWhop() {
    if (window.WhopElements) return Promise.resolve();
    if (whopReady) return whopReady;
    whopReady = new Promise((res, rej) => {
      const s = doc.createElement('script'); s.src = WHOP_SRC; s.async = true; s.setAttribute('data-whop-elements', '');
      s.onload = () => window.WhopElements ? res() : rej(new Error('no WhopElements')); s.onerror = () => rej(new Error('script'));
      doc.head.appendChild(s); setTimeout(() => rej(new Error('timeout')), 20000);
    });
    whopReady.catch(() => { whopReady = null; });
    return whopReady;
  }
  function destroyWhop() { try { whopHandle && whopHandle.destroy(); } catch (e) {} whopHandle = null; }
  function whopFallback(kind) {
    const box = $('#whopBox'), fb = $('#whopFallback'); if (!fb) return;
    if (box) box.hidden = true;
    fb.hidden = false;
    if (kind !== 'preview' && state.qty > 1) {
      fb.innerHTML = `<p class="small" style="margin:16px 0 12px">The secure checkout couldn’t open for ${state.qty} bottles just now. Your order ${esc(state.ref)} is saved with us. Try again, or change the quantity. You can also email us and we’ll send you a secure link for the full order.</p>
        <button class="btn btn-dark btn-block" type="button" id="whopRetry">${svg('lock')}Try again</button>
        <div class="btns" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px"><button class="btn btn-glass" type="button" data-edit="qty">Change quantity</button><a class="btn btn-glass" data-mail data-subject="${esc('Aurévia order ' + state.ref + ' · ' + state.qty + ' bottles')}" href="#shop">Email us</a></div>`;
      wireContactLinks(fb); return;
    }
    fb.innerHTML = `<p class="small" style="margin:16px 0 12px">${kind === 'preview' ? `In this preview, the checkout opens on Whop’s secure page${state.qty > 1 ? ', which starts at 1 bottle' : ''}. On the live site it appears right here${state.qty > 1 ? `, with all ${state.qty} bottles` : ''}.` : 'The checkout couldn’t load here. You can pay on Whop’s secure page instead.'}</p>
      <a class="btn btn-dark btn-block" href="${esc(SITE.WHOP_CHECKOUT)}" target="_blank" rel="noopener" id="whopLink">${svg('lock')}Open secure checkout</a>
      <p class="small" style="margin:12px 0 0">Use the same email (${esc(state.form.email.trim())}) so we can match your payment to order ${esc(state.ref)}.</p>`;
  }
  async function mountWhop() {
    destroyWhop();
    if (PREVIEW || (!SITE.WHOP_CONFIG && !SITE.WHOP_PLAN)) { whopFallback('preview'); return; }
    try {
      await loadWhop();
      if (state.stage !== 'pay' || !$('#whopMount')) return;
      if (!whopInst) whopInst = window.WhopElements({ locale: 'en' });
      const f = state.form, d = delOpt();
      const opts = {
        metadata: { order: state.ref, delivery: d.label, deliver_to: addressText().slice(0, 300), phone: f.phone.trim() },
        appearance: { theme: { appearance: 'light', accentColor: 'brown', grayColor: 'sand' } },
        onComplete: c => { if (c && c.result === 'payment') paid(c.paymentId); }
      };
      const secure = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
      if (secure) opts.returnUrl = location.origin + location.pathname + '?order=' + encodeURIComponent(state.ref);
      if (feePaidInCheckout(d)) opts.items = [{ plan: SITE.WHOP_PLAN, quantity: state.qty }, { plan: d.plan, quantity: 1 }];
      else if (SITE.WHOP_CONFIG) { opts.checkoutConfiguration = SITE.WHOP_CONFIG; if (state.qty > 1 && SITE.WHOP_PLAN) { opts.plan = SITE.WHOP_PLAN; opts.quantity = state.qty; } }
      else { opts.plan = SITE.WHOP_PLAN; opts.quantity = state.qty; }
      whopHandle = whopInst.checkout.create(opts);
      const ship = d.kind === 'door' ? { name: f.name.trim(), line1: f.street.trim(), city: f.town.trim(), state: f.region, country: 'JM' }
        : d.kind === 'overseas' ? { name: f.name.trim(), line1: f.street.trim(), city: f.city.trim(), postal_code: f.postcode.trim() }
        : { name: f.name.trim(), country: 'JM' };
      const el = whopHandle.create('checkout', {
        defaultValues: Object.assign({ shippingAddress: ship }, e164(f.phone) ? { phone: e164(f.phone) } : {}),
        onReady: () => { const b = $('#whopBox'); if (b) b.classList.add('ready'); },
        onError: e => { try { console.warn('Whop checkout:', e && (e.code || e.message)); } catch (x) {} if (!$('#whopBox.ready')) whopFallback('error'); }
      });
      el.mount('#whopMount');
    } catch (e) { if (state.stage === 'pay') whopFallback('error'); }
  }
  // back from an off-site payment step (3-D Secure, bank page): Whop adds ?order=…&payment=…&status=…
  function handleReturn() {
    const qs = new URLSearchParams(location.search), ref = qs.get('order') || '', status = qs.get('status') || '', pay = qs.get('payment') || '';
    if (!/^AUR-[A-Z0-9]{6}$/.test(ref) || !status) return false;
    state.ref = ref; state.returnStatus = status; state.paymentId = /^pay_[A-Za-z0-9]+$/.test(pay) ? pay : ''; state.stage = 'return';
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    if (status === 'succeeded' && state.paymentId) {
      let seen = false; try { seen = sessionStorage.getItem('ag_paid_' + state.paymentId) === '1'; sessionStorage.setItem('ag_paid_' + state.paymentId, '1'); } catch (e) {}
      if (!seen) emailOwner(`Paid ✓ Aurévia order ${ref}`, { Order: ref, Status: 'PAID on Whop (after a 3-D Secure / bank check)', 'Whop payment': state.paymentId, Note: 'The full order details are in the earlier “waiting for payment” email for this order.' });
    }
    return true;
  }

  function setQty(v, final) {
    const n = parseInt(v, 10), r = $('.prow', ob()), inp = $('#o-qty');
    if (n >= 1) state.qty = Math.min(MAXQ, n); else if (final && n === 0) state.qty = 1;
    if (inp && (final || !(n >= 1) || n > MAXQ)) inp.value = final || n > MAXQ ? state.qty : String(v).replace(/\D/g, '');
    if (r) { $('[data-wq="-1"]', r).disabled = state.qty <= 1; $('[data-wq="1"]', r).disabled = state.qty >= MAXQ; }
    const sb = $('#sumBox'); if (sb) sb.innerHTML = summaryHTML();
  }
  ob().addEventListener('input', e => { if (e.target.id === 'o-qty') { setQty(e.target.value); return; } if (e.target.id === 'o-phone') e.target.value = fmtPhone(e.target.value); readForm();
    const fd = e.target.closest('.field.bad'); if (fd && fd.id) fieldErr(fd.id); });
  ob().addEventListener('change', e => { if (e.target.id === 'o-qty') { setQty(e.target.value, true); return; } readForm(); if (e.target.id === 'o-terms' && e.target.checked) fieldErr('f-terms'); const fd = e.target.closest('.field.bad'); if (fd && fd.id) fieldErr(fd.id); });
  ob().addEventListener('click', e => {
    const b = e.target.closest('button, a'); if (!b) return;
    if (b.dataset.del) { readForm(); state.delivery = b.dataset.del;
      $$('#delChoices .choice', ob()).forEach(x => x.setAttribute('aria-checked', String(x === b)));
      $('#delErr').hidden = true; $('#delFields').innerHTML = delFieldsHTML(); $('#sumBox').innerHTML = summaryHTML(); return; }
    if (b.dataset.wq) { state.qty = Math.max(1, Math.min(MAXQ, state.qty + +b.dataset.wq)); const r = $('.prow', ob()); $('#o-qty').value = state.qty;
      $('[data-wq="-1"]', r).disabled = state.qty <= 1; $('[data-wq="1"]', r).disabled = state.qty >= MAXQ; $('#sumBox').innerHTML = summaryHTML(); return; }
    if (b.hasAttribute('data-edit')) { destroyWhop(); state.stage = 'form'; renderOrder(b.dataset.edit === 'qty' ? '#step1' : '#step2'); return; }
    if (b.id === 'whopRetry') { const box = $('#whopBox'), fb = $('#whopFallback'); if (box) { box.hidden = false; box.classList.remove('ready'); } if (fb) { fb.hidden = true; fb.innerHTML = ''; } mountWhop(); return; }
    if (b.id === 'againBtn') { destroyWhop(); state.stage = 'form'; state.ref = null; state.paymentId = null; state.returnStatus = null;
      if (b.closest('.thanks')) { state.delivery = null; Object.keys(state.form).forEach(k => { state.form[k] = k === 'terms' ? false : ''; }); }
      renderOrder('#step1'); return; }
  });
  ob().addEventListener('submit', e => { if (e.target.id === 'orderForm') { e.preventDefault(); if (doc.activeElement && doc.activeElement.id === 'o-qty') { setQty(doc.activeElement.value, true); return; } goPay(); } });

  /* ================================================================== CLUB */
  let clubVia = 'email', clubInterest = null;
  const dSel = $('#c-day'), mSel = $('#c-month');
  for (let i = 1; i <= 31; i++) dSel.insertAdjacentHTML('beforeend', `<option value="${i}">${i}</option>`);
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].forEach((m, i) => mSel.insertAdjacentHTML('beforeend', `<option value="${i + 1}">${m}</option>`));
  $('#clubSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; clubVia = b.dataset.v;
    $$('#clubSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('#cf-email').hidden = clubVia !== 'email'; $('#cf-phone').hidden = clubVia === 'email'; });
  $('#c-phone').addEventListener('input', e => { e.target.value = fmtPhone(e.target.value); });
  $('#clubForm').addEventListener('submit', async e => {
    e.preventDefault(); const er = $('#clubErr'); er.hidden = true;
    const name = $('#c-name').value.trim(), email = $('#c-email').value.trim(), phone = $('#c-phone').value.trim(); let bad = null;
    fieldErr('cf-name'); fieldErr('cf-email'); fieldErr('cf-phone');
    if (name.length < 2) { fieldErr('cf-name', 'Add your name.'); bad = bad || 'c-name'; }
    if (clubVia === 'email' && !validEmail(email)) { fieldErr('cf-email', 'Check your email address.'); bad = bad || 'c-email'; }
    if (clubVia !== 'email' && !validPhone(phone)) { fieldErr('cf-phone', 'Check your phone number.'); bad = bad || 'c-phone'; }
    if (bad) { doc.getElementById(bad).focus(); return; }
    const btn = $('#clubBtn'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const r = await joinClub({ name, contact_method: clubVia, email: clubVia === 'email' ? email : null, phone: clubVia !== 'email' ? phone : null,
        birthday_day: dSel.value || null, birthday_month: mSel.value || null, restock_reminder: $('#c-restock').checked, restock_weeks: SITE.RESTOCK_WEEKS ? String(SITE.RESTOCK_WEEKS) : null,
        consent: $('#c-consent').checked, interest: clubInterest, website: $('#c-website').value });
      if (!r || !r.ok) throw new Error(r && r.error);
      $('#clubName').textContent = name.split(' ')[0]; $('#clubForm').hidden = true; $('#clubDone').hidden = false; $('#clubAgain').focus();
      if (PREVIEW) toast('Preview: not saved');
    } catch (err) { er.hidden = false; er.textContent = (err && err.message === 'rate_limited') ? 'Lots of sign-ups right now. Please try again in a little while.' : 'We couldn’t save that just now. Please try again, or message us on WhatsApp.'; }
    finally { btn.disabled = false; btn.textContent = 'Join the club'; }
  });
  $('#clubAgain').addEventListener('click', () => { $('#clubForm').reset(); clubInterest = null; $('#clubInterest').hidden = true; $('#clubDone').hidden = true; $('#clubForm').hidden = false; $('#c-name').focus(); });

  /* ================================================================== REVIEWS */
  const okReviews = REVIEWS.filter(r => r && r.permission === true && r.text);
  if (okReviews.length) {
    $('#reviews').hidden = false;
    $('#revs').innerHTML = okReviews.map(r => `<figure class="card rev rv" style="margin:0"><blockquote>“${esc(r.text)}”</blockquote><footer><span class="caps">${esc(r.name)}${r.place ? ' · ' + esc(r.place) : ''}</span><br><span class="small">${esc(r.product || '')}${r.date ? ' · ' + esc(r.date) : ''}</span></footer></figure>`).join('');
    observe($('#reviews'));
  }

  /* ================================================================== FAQ */
  (function () {
    const F = SITE.FIRST || 'we', She = SITE.FIRST ? 'she' : 'we';
    const items = [
      ['How long does delivery take?', esc(prepLine()) + ' We’ll email you when it ships, and the courier’s delivery time is added after that. For pickup in ' + esc(SITE.PICKUP_PLACE) + ', we’ll email you when it’s ready.'],
      ['How much is delivery?', 'Delivery and pickup are an extra charge on top of the product price: ' + DELIV.map(d => esc(d.label) + ' ' + esc(d.kind === 'pickup' ? 'depends on where you collect' : d.kind === 'overseas' ? 'quoted for your country' : feeText(d))).join(' · ') + '. Unless the fee is added in the checkout, we email you a secure link to pay it before your order ships or is ready to collect.'],
      ['How do I pay?', 'Tap Purchase now, choose pickup or delivery, add your details and pay securely in the checkout right here on the site. Payments are processed by Whop, and Whop emails your receipt.'],
      ['When is my order confirmed?', `As soon as your payment goes through. You’ll see a thank-you on the page, Whop emails your receipt and we email you a confirmation. We email again when it ships or is ready to collect.`],
      ['Can I return a product?', SITE.RETURN_DAYS ? `Unopened products can be returned within ${esc(SITE.RETURN_DAYS)} days. See <a href="#shipping">Shipping &amp; Returns</a>.` : ph('returns policy') + ' See <a href="#shipping">Shipping &amp; Returns</a>.'],
      ['How do I use it?', 'Apply a small amount to scalp and hair, gently massage and style as desired (see <a href="#ritual">The ritual</a>). Patch test 24 hours before first use.'],
      ['When might I notice a difference?', (SITE.WHEN_DIFFERENCE ? esc(SITE.WHEN_DIFFERENCE) : ph('her honest answer')) + ' Everyone’s hair is different and results vary.'],
      ['Can I use it while pregnant or breastfeeding?', 'Please ask your doctor first.'],
      ['Do you ship overseas?', SITE.OVERSEAS ? esc(SITE.OVERSEAS) : ph('yes or no')]
    ];
    $('#faqList').innerHTML = items.map(([q, a], i) => `<div><button class="q" type="button" aria-expanded="false" aria-controls="fa${i}" id="fq${i}">${esc(q)}<span class="pm-icon" aria-hidden="true"></span></button><div class="collapse" id="fa${i}" role="region" aria-labelledby="fq${i}"><div class="a"><p>${a}</p></div></div></div>`).join('');
    $('#faqList').addEventListener('click', e => { const b = e.target.closest('.q'); if (!b) return; const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(open)); doc.getElementById(b.getAttribute('aria-controls')).classList.toggle('open', open); });
  })();

  /* ================================================================== INTRO + HERO VIDEO
     The intro plays her selfie video until she turns and her hair fills the camera (BLEND_AT seconds),
     then zooms through the hair and fades into the site. The hero video starts on that same frame and loops. */
  const BLEND_AT = 4.72;
  const conn = navigator.connection || {};
  const lowData = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  const heroVid = $('#heroVid'), vidBtn = $('#heroVidBtn'), intro = $('#intro'), introVid = $('#introVid');
  const canVideo = !reduced && !lowData && !!heroVid;
  const vidSize = () => (Math.min(innerWidth, innerHeight * 1.2) < 700 ? 540 : 720);
  let introRunning = false, heroVidLoaded = false, heroVidUserPaused = false, heroInView = true;
  function loadHeroVid() { if (!canVideo || heroVidLoaded) return; heroVidLoaded = true; heroVid.preload = 'auto'; heroVid.src = `assets/video/hero-${vidSize()}.mp4`; }
  function playHeroVid() {
    if (!canVideo || heroVidUserPaused || !heroInView || doc.hidden) return;
    loadHeroVid(); const p = heroVid.play(); if (p && p.catch) p.catch(() => heroVid.classList.remove('on'));
  }
  if (canVideo) {
    heroVid.addEventListener('playing', () => { heroVid.classList.add('on'); vidBtn.hidden = false; });
    heroVid.addEventListener('error', () => { heroVid.classList.remove('on'); vidBtn.hidden = true; });
    vidBtn.addEventListener('click', () => {
      heroVidUserPaused = !heroVid.paused;
      if (heroVidUserPaused) heroVid.pause(); else playHeroVid();
      vidBtn.setAttribute('aria-label', heroVidUserPaused ? 'Play the video' : 'Pause the video');
      $('span', vidBtn).textContent = heroVidUserPaused ? 'Play' : 'Pause';
      $('path', vidBtn).setAttribute('d', heroVidUserPaused ? 'M8 5v14l11-7z' : 'M9 6v12M15 6v12');
    });
    doc.addEventListener('visibilitychange', () => { if (!doc.hidden) playHeroVid(); });
  }
  function watchHeroVid() {
    if (!canVideo) return;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { heroInView = es[0].isIntersecting; if (heroInView) playHeroVid(); else heroVid.pause(); }, { threshold: .05 }).observe(hero);
    playHeroVid();
  }
  function wantIntro() {
    if (!canVideo || !intro) return false;
    if (/[?&]intro=1\b/.test(location.search)) return true;
    if (location.hash.length > 1 || window.scrollY > 40) return false;
    try { if (sessionStorage.getItem('ag_intro')) return false; } catch (e) {}
    return true;
  }
  function runIntro() {
    const ilog = window.__agIntroLog = [['start', Math.round(performance.now())]];
    introRunning = true; intro.hidden = false; root.classList.add('intro-on'); doc.body.classList.add('locked');
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    window.scrollTo(0, 0);
    let started = false, done = false, raf = 0, stallT = 0;
    const startT = setTimeout(() => finish(true), 4500); // never wait long for the first frame
    const skipKeys = e => { if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return; if (e.key === ' ' || e.key.indexOf('Arrow') === 0) e.preventDefault(); finish(false); };
    const skipScroll = () => finish(false);
    doc.addEventListener('keydown', skipKeys);
    window.addEventListener('wheel', skipScroll, { passive: true });
    window.addEventListener('touchmove', skipScroll, { passive: true });
    $('#introSkip').addEventListener('click', () => finish(false));
    introVid.addEventListener('playing', () => {
      clearTimeout(stallT); if (started) return; started = true; clearTimeout(startT); ilog.push(['playing', Math.round(performance.now())]); doc.dispatchEvent(new Event('ag:intro-playing'));
      intro.classList.add('playing'); $('#loader').classList.add('out');
      setTimeout(loadHeroVid, 700); // fetch the hero clip once the intro is flowing
      const tick = () => {
        const t = introVid.currentTime; intro.style.setProperty('--ip', Math.min(1, t / BLEND_AT).toFixed(3));
        if (t >= BLEND_AT) finish(false); else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    introVid.addEventListener('waiting', () => { if (!started) return; clearTimeout(stallT); stallT = setTimeout(() => finish(false), 2500); });
    introVid.addEventListener('ended', () => finish(false));
    introVid.addEventListener('error', () => finish(true));
    introVid.src = `assets/video/intro-${vidSize()}.mp4`;
    const p = introVid.play(); if (p && p.catch) p.catch(() => finish(true)); // autoplay blocked (e.g. iPhone Low Power Mode)
    function finish(instant) {
      if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(startT); clearTimeout(stallT);
      ilog.push([instant ? 'skipped' : 'blend', Math.round(performance.now()), +introVid.currentTime.toFixed(2)]);
      doc.removeEventListener('keydown', skipKeys);
      window.removeEventListener('wheel', skipScroll);
      window.removeEventListener('touchmove', skipScroll);
      try { sessionStorage.setItem('ag_intro', '1'); } catch (e) {}
      const fr = $('#introFrame').getBoundingClientRect();
      intro.style.setProperty('--zoom', (Math.max(innerWidth / Math.max(1, fr.width), innerHeight / Math.max(1, fr.height)) * 1.22).toFixed(3));
      introRunning = false; root.classList.remove('intro-on'); doc.body.classList.remove('locked'); doc.dispatchEvent(new Event('ag:intro-done'));
      $('#loader').classList.add('out');
      // keep the hand-off seamless: the hero clip begins at 4.85s of the original video
      const off = started ? Math.max(0, introVid.currentTime - 4.85) : 0;
      if (off > .05 && heroVid) { const seek = () => { try { heroVid.currentTime = off; } catch (e) {} };
        if (heroVid.readyState >= 1) seek(); else heroVid.addEventListener('loadedmetadata', seek, { once: true }); }
      if (instant || !started) intro.hidden = true; else intro.classList.add('out');
      enter();
      setTimeout(() => { intro.hidden = true; introVid.pause(); }, instant ? 0 : 1300);
    }
  }

  /* ================================================================== BOOT */
  function boot() {
    updateFab(); renderCollection();
    if (!SITE.WHOP_CONFIG && !SITE.WHOP_PLAN && !SITE.WHOP_CHECKOUT) { renderFallback(); return; }
    const back = handleReturn(); renderOrder();
    if (back) setTimeout(() => { scrollToEl($('#order'), 90); const t = $('#thanks'); t && t.focus({ preventScroll: true }); }, reduced ? 0 : 600);
  }
  boot();
  onHash();
  onScrollUI(); frame();

  /* loader (or intro) → hero entrance. Without the intro the loader never stays longer than 2.5s. */
  let entered = false;
  function enter() { if (entered || introRunning) return; entered = true; $('#loader').classList.add('out'); hero.classList.add('go');
    $$('.hero .enter').forEach((el, i) => { el.style.transitionDelay = (el.classList.contains('hm-word') ? 0 : 380 + i * 80) + 'ms'; });
    watchHeroVid(); }
  window.__agEnter = enter;
  if (wantIntro()) runIntro();
  setTimeout(enter, 2500);
  window.addEventListener('load', () => setTimeout(enter, window.__ag3d ? 1600 : 200));
  if (reduced) enter();
  window.__ag = { state, toast, scrollToEl };
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__agTestPaid = paid; // local testing only
})();
