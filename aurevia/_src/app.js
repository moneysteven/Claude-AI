/* =====================================================================================
   AURÉVIA HAIR GROWTH — site script
   ▸ Fill in SITE below (anything left as null shows as a labelled placeholder on the page).
   ▸ Add real, permission-given reviews to REVIEWS. The Kind Words section stays hidden while it is empty.
   ▸ Products, prices, stock, delivery options and payment details are managed in the owner dashboard (/owner/).
   ===================================================================================== */
const SITE = {
  BRAND: 'Aurévia Hair Growth',
  MODEL: 'Alisaundra Lewis',  // her full name
  FIRST: 'Alisaundra',        // her first name
  TAGLINE: 'Nourish · Strengthen · *Grow*', // from the label; wrap one word in *stars* to set it in italic serif
  CITY: null, COUNTRY: null,
  AREA: null,             // e.g. 'island-wide'
  PHONE: '+1 (876) 883-9057', // shown and used for calls, texts and WhatsApp
  WHATSAPP: '18768839057',     // digits with country code (orders are sent here on WhatsApp)
  EMAIL: 'lewisalisaundra@gmail.com',
  // Checkout: "Purchase now" sends the order to EMAIL (automatically) and WhatsApp (customer taps Send), then opens this Whop link.
  // Set to null to use the built-in bank transfer / PayPal checkout with the owner dashboard instead.
  WHOP_CHECKOUT: 'https://whop.com/checkout/ch_533TVX1FAU0NyCK/',
  PRICE: null,            // optional price text to show on the site, e.g. 'JMD 3,500' (Whop shows the real price at checkout)
  ORDER_EMAIL: null,      // inbox for order emails, if different from EMAIL
  INSTAGRAM: null,        // handle without @
  TIKTOK: null, YOUTUBE: null,
  RANGE_INTRO: 'One blend of oils and herbs, with castor oil, rosemary oil and amla, to nourish the scalp and add shine and strength.',
  DELIVERY_SUMMARY: null, // e.g. 'Courier island-wide, JMD 800, 1–3 working days'
  PICKUP: null,           // address and times, or 'None'
  PICKUP_MAPS_QUERY: null,// address text for the Apple / Google Maps links
  REPLY_HOURS: null,      // e.g. 'Mon–Sat, 9am–6pm'
  OVERSEAS: null,         // e.g. 'Yes, quoted on WhatsApp' or 'No'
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
/* Product text shown before the database answers (and if it can't be reached). Prices are never kept here. */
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
  if (PREVIEW) $('#pv').hidden = false;

  /* ------------------------------------------------------------------ facts → page */
  const digits = s => String(s || '').replace(/\D/g, '');
  const waNumber = () => digits(SITE.WHATSAPP || SITE.PHONE);
  const social2 = SITE.TIKTOK ? ['TikTok', SITE.TIKTOK, h => `https://www.tiktok.com/@${h}`] : SITE.YOUTUBE ? ['YouTube', SITE.YOUTUBE, h => `https://www.youtube.com/@${h}`] : null;
  const FACT = Object.assign({}, SITE, { SOCIAL2: social2 && social2[1], SOCIAL2_LABEL: social2 ? social2[0] : null });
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
  const socialUrl = { INSTAGRAM: SITE.INSTAGRAM && `https://www.instagram.com/${SITE.INSTAGRAM}/`, TIKTOK: SITE.TIKTOK && `https://www.tiktok.com/@${SITE.TIKTOK}`,
    YOUTUBE: SITE.YOUTUBE && `https://www.youtube.com/@${SITE.YOUTUBE}`, SOCIAL2: social2 && social2[2](social2[1]) };
  $$('[data-social]').forEach(a => { const u = socialUrl[a.dataset.social]; if (u) { a.href = u; a.target = '_blank'; a.rel = 'noopener'; } else if (a.classList.contains('ibtn')) a.hidden = true; });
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
  fab.addEventListener('click', () => { const bag = $('#bagStep'); scrollToEl(bag && bagCount() ? bag : $('#order'), 90); });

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

  /* ================================================================== DATA LAYER */
  const PREVIEW_PRICE = 3500;
  const previewDB = {
    config: { shop_open: true, paused_message: null, currency: 'JMD', max_qty: 10, pay: { bank: true, paypal: true },
      delivery: [{ id: 'courier', label: 'Courier delivery', kind: 'delivery', fee: 800, area: 'Sample area', eta: 'Sample: 1–3 working days' },
                 { id: 'pickup', label: 'Pickup', kind: 'pickup', fee: 0, area: 'Owner adds the pickup place', eta: '' }] },
    orders: []
  };
  const sb = (!PREVIEW && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase) ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: false } }) : null;
  const api = {
    online: PREVIEW || !!sb,
    async config() {
      if (PREVIEW) return previewDB.config;
      const { data, error } = await sb.rpc('get_shop_config'); if (error) throw error; return data;
    },
    async products() {
      if (PREVIEW) return SEED_PRODUCTS.map(p => Object.assign({}, p, { price: PREVIEW_PRICE, sample: true }));
      const { data, error } = await sb.from('products').select('id,name,italic_word,product_type,size,price,short_desc,who_for,key_ingredients,inci,how_to_use,warnings,image,in_stock,is_kit,kit_items,sort').eq('active', true).order('sort');
      if (error) throw error; return data;
    },
    async submitOrder(p) {
      if (PREVIEW) {
        await wait(700);
        const lines = p.items.map(i => { const pr = state.products.find(x => x.id === i.product_id); return { product_id: pr.id, name: pr.name, size: pr.size, unit_price: pr.price, qty: i.qty, line_total: pr.price * i.qty }; });
        const del = previewDB.config.delivery.find(d => d.id === p.delivery_id); const sub = lines.reduce((s, l) => s + l.line_total, 0);
        const ref = 'AUR-' + Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
        return { ok: true, reference: ref, subtotal: sub, delivery_fee: del.fee, total: sub + del.fee, currency: 'JMD', lines, delivery_kind: del.kind,
          pay: { bank_accounts: [{ bank: 'Sample Bank', account_name: '[Owner adds in the dashboard]', account_number: '[Owner adds in the dashboard]', branch: '[Owner adds]', account_type: '[Owner adds]', online_url: '' }],
                 paypal_me: 'sample', usd_amount: Math.round((sub + del.fee) / 155 * 100) / 100 } };
      }
      const { data, error } = await sb.rpc('submit_order', { p }); if (error) throw error; return data;
    },
    async uploadReceipt(ref, file) {
      if (PREVIEW) { await wait(500); return ref + '/receipt.' + extOf(file); }
      const path = `${ref}/receipt-${Date.now()}.${extOf(file)}`;
      const { error } = await sb.storage.from('receipts').upload(path, file, { contentType: file.type, upsert: false }); if (error) throw error; return path;
    },
    async paymentSent(ref, method, bank, path) {
      if (PREVIEW) { await wait(500); return { ok: true }; }
      const { data, error } = await sb.rpc('payment_sent', { p_reference: ref, p_method: method, p_bank: bank || null, p_receipt_path: path || null }); if (error) throw error; return data;
    },
    async joinClub(p) {
      if (PREVIEW) { await wait(600); return { ok: true }; }
      if (!sb) { // no database yet: email the new member to the owner instead
        if (p.website) return { ok: true };
        const ok = await emailOwner('New Aurévia Club member', { Name: p.name, 'Contact by': p.contact_method, Email: p.email || '—', Phone: p.phone || '—',
          Birthday: p.birthday_day && p.birthday_month ? `${p.birthday_day}/${p.birthday_month}` : '—', 'Restock reminder': p.restock_reminder ? 'Yes' : 'No',
          'Agreed to messages': p.consent ? 'Yes, ' + new Date().toISOString().slice(0, 10) : 'No', 'Interested in': p.interest || '—' });
        if (ok) return { ok: true }; throw new Error('offline');
      }
      const { data, error } = await sb.rpc('join_club', { p }); if (error) throw error; return data;
    }
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const extOf = f => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' }[f.type] || 'bin');

  /* ================================================================== STATE */
  const state = { products: SEED_PRODUCTS.slice(), config: null, currency: null, ordering: false, bag: {}, stage: 1,
    delivery: null, form: { name: '', phone: '', email: '', via: 'email', street: '', town: '', region: '', notes: '', terms: false }, order: null, payMethod: null, payBank: null, sending: false };
  // bag kept on this device for 7 days (product ids and quantities only)
  try { const b = JSON.parse(localStorage.getItem('ag_bag') || 'null'); if (b && Date.now() - b.t < 7 * 864e5 && b.items) state.bag = b.items; } catch (e) {}
  function saveBag() { try { localStorage.setItem('ag_bag', JSON.stringify({ t: Date.now(), items: state.bag })); } catch (e) {} }
  const prod = id => state.products.find(p => p.id === id);
  const bagCount = () => Object.values(state.bag).reduce((a, b) => a + b, 0);
  const money = n => (state.currency || '') + ' ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const priceHTML = p => p.price == null ? (state.whop ? (SITE.PRICE ? `<span class="num">${esc(SITE.PRICE)}</span>` : '<span class="small">Price shown at checkout</span>') : ph('price')) : `<span class="num">${esc(money(p.price))}</span>${p.sample ? ' <span class="chip chip-sample">Sample price</span>' : ''}`;
  const nameHTML = p => { const n = esc(p.name), w = p.italic_word && esc(p.italic_word); if (!w) return n; const i = n.lastIndexOf(w); return i < 0 ? n : n.slice(0, i) + '<em>' + w + '</em>' + n.slice(i + w.length); };
  const subtotal = () => Object.entries(state.bag).reduce((s, [id, q]) => { const p = prod(id); return s + (p && p.price != null ? p.price * q : 0); }, 0);
  function picture(key, sizes, alt, cls) {
    if (!key) return `<div class="ph-box" role="img" aria-label="Photo to come">${ph('photo')}</div>`;
    if (/^(https?:)?\/\//.test(key) || key.indexOf('/') > -1) return `<img src="${esc(key)}" alt="${esc(alt)}" loading="lazy"${cls ? ` class="${cls}"` : ''}>`;
    const ws = IMG[key] || [800]; const set = ext => ws.map(w => `assets/img/${key}-${w}.${ext} ${w}w`).join(', ');
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="assets/img/${key}-${ws[Math.min(1, ws.length - 1)]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" alt="${esc(alt)}" loading="lazy" decoding="async"${cls ? ` class="${cls}"` : ''} width="${ws[0]}" height="${key === 'product-close' || key === 'product-thumb' ? ws[0] : Math.round(ws[0] * 4 / 3)}"></picture>`;
  }

  function setBag(id, q) {
    const p = prod(id); if (!p) return;
    const max = (state.config && state.config.max_qty) || 10;
    q = Math.max(0, Math.min(max, q));
    if (state.order && state.stage >= 5) return; // locked while paying; handled by caller
    if (state.order) { state.order = null; state.payMethod = null; toast('Changing your products starts a new order'); }
    if (q) state.bag[id] = q; else delete state.bag[id];
    saveBag(); updateBagUI();
  }
  function addToBag(id, jump) {
    const p = prod(id); if (!p) return;
    if (!state.ordering) { toast('Online ordering isn’t available right now'); scrollToEl($('#order'), 90); return; }
    if (p.price == null) { toast('This price hasn’t been added yet'); return; }
    if (!p.in_stock) return;
    if (state.stage >= 5) { state.order = null; state.payMethod = null; state.stage = 1; renderOrder(); toast('Starting a new order'); }
    setBag(id, (state.bag[id] || 0) + 1); toast('Added to bag');
    if (jump) setTimeout(() => scrollToEl($('#bagStep') || $('#order'), 90), 150);
  }

  /* ================================================================== COLLECTION */
  function renderCollection() {
    const cards = $('#cards'); const html = [];
    state.products.forEach((p, i) => {
      const steps = (p.how_to_use || []).filter(Boolean);
      html.push(`<article class="card lift pcard rv" data-cursor="SHOP" aria-labelledby="pn-${esc(p.id)}">
        <div class="ph-wrap settle">${picture(p.image || 'product-front', '(min-width:1000px) 30vw, (min-width:700px) 46vw, 92vw', `${p.name} bottle`)}<span class="chip chip-glass">${p.product_type ? esc(p.product_type) : ph('product type')}</span></div>
        <div class="pc-body">
          <h3 class="h3" id="pn-${esc(p.id)}">${nameHTML(p)}</h3>
          <p class="pc-sub">${p.short_desc ? esc(p.short_desc) : ph('one-line description')} · ${p.size && p.size !== '[size]' ? esc(p.size) : ph('size')}</p>
          <button class="toggle" type="button" aria-expanded="false" aria-controls="det-${esc(p.id)}">Details &amp; price <span class="pm-icon" aria-hidden="true"></span></button>
          <div class="collapse" id="det-${esc(p.id)}"><div><div class="details">
            <div class="price">${priceHTML(p)}</div>
            <dl>
              <div><dt>What it’s for</dt><dd>${p.who_for ? esc(p.who_for) : ph('what it is for and who it is for')}</dd></div>
              <div><dt>Key ingredients</dt><dd>${p.key_ingredients ? esc(p.key_ingredients) : ph('key ingredients')}</dd></div>
              <div><dt>How to use</dt><dd>${steps.length ? `<ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ph('how to use, 3 short steps')}</dd></div>
              <div><dt>Size</dt><dd>${p.size && p.size !== '[size]' ? esc(p.size) : ph('size')}</dd></div>
            </dl>
            <button class="link" type="button" data-inci="${esc(p.id)}">Full ingredients</button>
            <p class="safety">${esc(SAFETY)}${p.warnings ? '<br>' + esc(p.warnings) : ''}</p>
            <div class="btns">${p.in_stock && state.whop
              ? `<a class="btn btn-dark" href="#order" data-purchase><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>Purchase now</a>`
              : p.in_stock
              ? `<button class="btn btn-dark" type="button" data-add="${esc(p.id)}"${p.price == null ? ' aria-disabled="true"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Add to bag</button><button class="btn btn-glass" type="button" data-buy="${esc(p.id)}"${p.price == null ? ' aria-disabled="true"' : ''}>Buy now</button>`
              : `<button class="btn btn-glass btn-block" type="button" data-notify="${esc(p.id)}">Sold out · tell me when it’s back</button>`}</div>
          </div></div></div>
        </div></article>`);
    });
    // fewer than three products: complete the row with photos of the oil in her hands
    const tiles = [['hand-chin', 'The oil, <em>in hand</em>', 'Hair Growth Oil, held up to the camera'], ['hand-present', 'Roots to <em>ends</em>', 'Hair Growth Oil, presented in her open hand'], ['hand-dryer', 'Part of the <em>routine</em>', 'Hair Growth Oil beside her hair dryer']];
    for (let i = state.products.length; i < 3 && i - state.products.length < tiles.length; i++) {
      const t = tiles[i - state.products.length];
      html.push(`<figure class="card ptile rv" data-cursor="VIEW"><div class="ph-wrap settle">${picture(t[0], '(min-width:1000px) 30vw, (min-width:700px) 46vw, 92vw', 'Alisaundra holding the Hair Growth Oil bottle')}</div><figcaption><b>${t[1]}</b>${esc(t[2])}</figcaption></figure>`);
    }
    if (SITE.WHOLESALE) {
      const msg = `Hi ${SITE.FIRST || ''}, I'm interested in wholesale. Business name: ___. Location: ___. Products and quantities: ___.`.replace('Hi ,', 'Hi,');
      html.push(`<article class="card lift pcard rv"><div class="ph-wrap" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;background:none">${picture('hand-dryer', '15vw', 'Alisaundra holding the Hair Growth Oil beside her hair dryer')}${picture('product-close', '15vw', 'Hair Growth Oil bottle')}</div>
        <div class="pc-body"><h3 class="h3">Salons &amp; <em>wholesale</em></h3><p class="pc-sub">Priced on request. Every salon is different.</p>
        <div class="details"><div class="btns"><a class="btn btn-dark" data-wa data-msg="${esc(msg)}" href="#shop">Get a quote on WhatsApp</a><a class="btn btn-glass" data-mail data-subject="Wholesale enquiry" data-body="${esc(msg)}" href="#shop">Get a quote by email</a></div></div></div></article>`);
    }
    cards.innerHTML = html.join('');
    wireContactLinks(cards); observe(cards);
    if (state.whop) $('#curNote').textContent = SITE.PRICE ? 'Payment is processed securely by Whop.' : 'Price shown at checkout. Payment is processed securely by Whop.';
    else if ($('#curName')) { $('#curName').textContent = state.currency || ''; if (!state.currency) $('#curName').innerHTML = ph('currency'); }
  }
  $('#cards').addEventListener('click', e => {
    if (e.target.closest('[data-purchase]')) { e.preventDefault(); e.stopPropagation(); scrollToEl($('#order'), 90); setTimeout(() => { const n = $('#o-name'); n && n.focus({ preventScroll: true }); }, reduced ? 0 : 950); return; }
    const t = e.target.closest('button'); if (!t) return;
    if (t.classList.contains('toggle')) {
      const open = t.getAttribute('aria-expanded') !== 'true'; t.setAttribute('aria-expanded', String(open));
      doc.getElementById(t.getAttribute('aria-controls')).classList.toggle('open', open);
    } else if (t.dataset.add) { if (t.getAttribute('aria-disabled') === 'true') toast('This price hasn’t been added yet'); else addToBag(t.dataset.add, false); }
    else if (t.dataset.buy) { if (t.getAttribute('aria-disabled') === 'true') toast('This price hasn’t been added yet'); else addToBag(t.dataset.buy, true); }
    else if (t.dataset.inci) { const p = prod(t.dataset.inci);
      openSheet(`<h3 class="h3" id="sheetTitle">Full <em>ingredients</em></h3><p class="caps">${esc(p.name)}</p><p class="inci">${p.inci ? esc(p.inci) : ph('full ingredient list (INCI), exactly as on the label')}</p><p class="safety">${esc(SAFETY)}</p><div class="btns"><button class="btn btn-dark" type="button" data-sheet-close>Close</button></div>`); }
    else if (t.dataset.notify) { const p = prod(t.dataset.notify); clubInterest = p.name; const ci = $('#clubInterest'); ci.hidden = false; ci.textContent = 'About: ' + p.name + ' restock'; scrollToEl($('#club'), 0); setTimeout(() => $('#c-name').focus({ preventScroll: true }), 950); }
  });

  /* ================================================================== ORDER CARD */
  const ICON = {
    bag: '<path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    bank: '<path d="M3 10l9-5 9 5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    paypal: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h4"/>',
    arrow: '<path d="M9 6l6 6-6 6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    wa: '<path d="M4 20l1.3-3.8A8 8 0 1 1 8 19z"/>', sms: '<rect x="3" y="5" width="18" height="13" rx="3"/><path d="M8 21l3-3"/>'
  };
  const svg = (n, cls) => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${ICON[n]}</svg>`;
  const head = (n, title, back) => `<div class="ohead"><span class="stepno">${n}</span><span class="caps">${title}</span>${back ? `<button class="link" type="button" data-back="${back}">Back</button>` : ''}</div>`;
  const ob = () => $('#orderBody');

  function renderFallback(msg) {
    const first = SITE.FIRST || 'us';
    ob().innerHTML = `<div class="fallback"><p class="eyebrow">Ordering</p><h3 class="h3">Online ordering is having a <em>moment</em></h3>
      <p>${esc(msg || `Please message ${first} on WhatsApp or text ${SITE.PHONE || 'the number on this page'} and ${SITE.FIRST ? 'she' : 'we'}’ll take your order.`)}</p>
      <div class="btns" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:18px"><a class="btn btn-dark" data-wa data-msg="Hi, I'd like to order the Aurévia Hair Growth Oil." href="#shop">${svg('wa')}WhatsApp ${esc(SITE.FIRST || '')}</a>
      <a class="btn btn-glass" data-sms data-msg="Hi, I'd like to order the Aurévia Hair Growth Oil." href="#shop">${svg('sms')}Text ${SITE.PHONE ? esc(SITE.PHONE) : 'us'}</a></div></div>`;
    wireContactLinks(ob());
  }

  function step1HTML() {
    const max = (state.config && state.config.max_qty) || 10;
    const rows = state.products.map(p => {
      const q = state.bag[p.id] || 0, can = p.in_stock && p.price != null;
      return `<div class="prow${q ? ' has' : ''}" data-id="${esc(p.id)}">${picture('product-thumb', '62px', '')}
        <div style="min-width:0"><div class="pn">${nameHTML(p)}</div><div class="pm"><span>${p.size && p.size !== '[size]' ? esc(p.size) : ph('size')}</span>${priceHTML(p)}${!p.in_stock ? '<span class="chip chip-sample">Sold out</span>' : ''}</div></div>
        <div class="qty" role="group" aria-label="Quantity of ${esc(p.name)}"><button type="button" data-q="-1" aria-label="One fewer"${q ? '' : ' disabled'}>−</button><output aria-live="polite">${q}</output><button type="button" data-q="1" aria-label="One more"${can && q < max ? '' : ' disabled'}>+</button></div></div>`;
    }).join('');
    const wholesale = SITE.WHOLESALE ? `<div class="prow" style="grid-template-columns:1fr"><div><div class="pn">Salons &amp; <em>wholesale</em></div><div class="pm">Quote by WhatsApp or email</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><a class="btn btn-glass btn-sm" data-wa data-msg="Hi, I'm interested in wholesale. Business name: ___. Location: ___. Products and quantities: ___." href="#shop">WhatsApp</a><a class="btn btn-glass btn-sm" data-mail data-subject="Wholesale enquiry" href="#shop">Email</a></div></div></div>` : '';
    return `<div class="ostep" id="step1">${head(1, 'Choose your products')}${rows}${wholesale}</div>`;
  }
  function bagListHTML() {
    const ids = Object.keys(state.bag);
    if (!ids.length) return `<p class="empty">Your bag is empty. Add a product above.</p>`;
    const del = state.delivery && state.config.delivery.find(d => d.id === state.delivery);
    const sub = subtotal(), fee = del ? (del.kind === 'overseas' ? 0 : +del.fee || 0) : null;
    return ids.map(id => { const p = prod(id); const q = state.bag[id]; return p ? `<div class="bagline"><div class="l"><div>${q} × ${nameHTML(p)}</div><button class="link" type="button" data-remove="${esc(id)}" style="min-height:32px">Remove</button></div><span class="num">${p.price != null ? esc(money(p.price * q)) : ''}</span></div>` : ''; }).join('') +
      `<div class="bagsum"><div><span>Subtotal</span><span class="num">${esc(money(sub))}</span></div>
       <div><span>Delivery</span><span>${fee == null ? '<span class="small">Calculated next</span>' : `<span class="num">${esc(money(fee))}</span>`}</span></div>
       <div class="tot"><span class="caps" style="color:var(--espresso)">Total</span><span class="num">${esc(money(sub + (fee || 0)))}</span></div></div>`;
  }
  function step2HTML() {
    return `<div class="ostep" id="bagStep">${head(2, 'Your bag')}<div id="bagList">${bagListHTML()}</div>
      ${state.stage === 1 ? `<button class="btn btn-dark btn-block" type="button" id="toDelivery" style="margin-top:20px"${bagCount() ? '' : ' disabled'}>Continue to delivery</button>` : ''}</div>`;
  }
  function step3HTML() {
    const opts = (state.config.delivery || []);
    const choices = opts.map(d => d.kind === 'overseas'
      ? `<a class="choice" data-wa data-msg="Hi, I'd like a delivery quote for an overseas order of the Aurévia oil." href="#shop"><span class="rad" aria-hidden="true"></span><span class="ct">${esc(d.label || 'Overseas')}<small>Quote on WhatsApp</small></span>${svg('arrow', 'arr')}</a>`
      : `<button class="choice" type="button" role="radio" aria-checked="${state.delivery === d.id}" data-del="${esc(d.id)}"><span class="rad" aria-hidden="true"></span><span class="ct">${esc(d.label)}${d.area || d.eta ? `<small>${esc([d.area, d.eta].filter(Boolean).join(' · '))}</small>` : ''}</span><span class="num">${+d.fee ? esc(money(d.fee)) : 'Free'}</span></button>`).join('');
    const del = state.delivery && opts.find(d => d.id === state.delivery);
    const regions = REGIONS[SITE.COUNTRY];
    const addr = del && del.kind === 'delivery' ? `<div class="formgrid">
      <div class="field" id="f-street"><label for="o-street">Street address</label><input id="o-street" autocomplete="address-line1" maxlength="160" value="${esc(state.form.street)}"><span class="err"></span></div>
      <div class="grid2"><div class="field" id="f-town"><label for="o-town">Town / district</label><input id="o-town" autocomplete="address-level2" maxlength="80" value="${esc(state.form.town)}"><span class="err"></span></div>
      <div class="field"><label for="o-region">${SITE.COUNTRY === 'Jamaica' ? 'Parish' : 'Region / parish'}</label>${regions
        ? `<select id="o-region"><option value="">Choose…</option>${regions.map(r => `<option${state.form.region === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>`
        : `<input id="o-region" autocomplete="address-level1" maxlength="80" value="${esc(state.form.region)}">`}</div></div>
      <div class="field"><label for="o-notes">Delivery notes (optional)</label><textarea id="o-notes" maxlength="400">${esc(state.form.notes)}</textarea></div></div>` : '';
    return `<div class="ostep rise" id="step3">${head(3, 'Delivery', 1)}
      ${opts.length ? `<div class="choices" role="radiogroup" aria-label="Delivery method">${choices}</div>` : `<p class="small">${ph('delivery options (added in the dashboard)')}</p>`}
      <p class="err small" id="delErr" role="alert" hidden></p>${addr}
      ${state.stage === 3 ? `<button class="btn btn-dark btn-block" type="button" id="toDetails" style="margin-top:22px">Continue to your details</button>` : ''}</div>`;
  }
  function step4HTML() {
    const f = state.form; const total = subtotal() + deliveryFee();
    const methods = [['email', 'Email'], ['whatsapp', 'WhatsApp'], ['sms', 'Text (SMS)']];
    return `<div class="ostep rise" id="step4">${head(4, 'Your details', 3)}
      <form id="detailsForm" novalidate><div class="formgrid" style="margin-top:0">
        <div class="field" id="f-name"><label for="o-name">Your name</label><input id="o-name" autocomplete="name" maxlength="80" value="${esc(f.name)}"><span class="err"></span></div>
        <div class="field" id="f-phone"><label for="o-phone">Phone number</label><input id="o-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="876-555-0101" value="${esc(f.phone)}"><span class="err"></span></div>
        <div class="field" id="f-email"><label for="o-email">Email</label><input id="o-email" type="email" inputmode="email" autocomplete="email" maxlength="160" value="${esc(f.email)}"><span class="hint">We use this for your order and your confirmation.</span><span class="err"></span></div>
        <div class="field"><span class="lbl" id="o-via-l">How would you like to get your confirmation?</span>
          <div class="seg" role="group" aria-labelledby="o-via-l" id="viaSeg">${methods.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${f.via === v}">${l}</button>`).join('')}</div>
          <span class="hint">After ${esc(SITE.FIRST || 'we')} confirm${SITE.FIRST ? 's' : ''} your payment, ${SITE.FIRST ? 'she' : 'we'}’ll send it this way from ${SITE.FIRST ? 'her' : 'our'} own email, WhatsApp or Messages app.</span></div>
        <label class="check" id="f-terms"><input type="checkbox" id="o-terms"${f.terms ? ' checked' : ''}><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span><span>I agree to the <a href="#terms">Terms of Sale</a> and <a href="#shipping">Shipping &amp; Returns</a>.</span></label>
        <p class="small" style="margin:0">By continuing you agree to our <a href="#privacy">Privacy Policy</a> and Terms.</p>
        <input class="hp" type="text" id="o-website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn btn-dark btn-block" type="submit" id="placeBtn"${state.sending ? ' disabled' : ''}>${state.sending ? 'Saving…' : `Pay ${esc(money(total))} &amp; place order`}</button>
        <p class="err small" id="placeErr" role="alert" hidden></p>
      </div></form></div>`;
  }
  function deliveryFee() { const d = state.delivery && state.config && state.config.delivery.find(x => x.id === state.delivery); return d && d.kind !== 'overseas' ? (+d.fee || 0) : 0; }
  function step5HTML() {
    const o = state.order, pay = o.pay || {}, items = o.lines.reduce((s, l) => s + l.qty, 0);
    const banks = (pay.bank_accounts || []).filter(b => b && b.bank);
    const rows = banks.map((b, i) => `<button class="payrow" type="button" data-bank="${i}" aria-pressed="${state.payMethod === 'bank' && state.payBank === b.bank}"><span class="ico">${svg('bank')}</span><span class="pt"><b>${esc(b.bank)}</b><small>Bank transfer · tap for details</small></span>${svg('arrow', 'arr')}</button>`).join('') +
      (pay.paypal_me && pay.usd_amount ? `<a class="payrow" data-paypal href="https://www.paypal.me/${encodeURIComponent(pay.paypal_me)}/${pay.usd_amount}USD" target="_blank" rel="noopener" aria-pressed="${state.payMethod === 'paypal'}"><span class="ico">${svg('paypal')}</span><span class="pt"><b>PayPal</b><small>USD ${esc(Number(pay.usd_amount).toFixed(2))} · opens PayPal</small></span>${svg('arrow', 'arr')}</a>` : '');
    return `<div class="ostep rise" id="step5">${head(5, 'Choose how to pay', 4)}
      <p class="small" style="margin:0 0 12px">${items} item${items === 1 ? '' : 's'} · <span class="num" style="color:var(--espresso)">${esc(money(o.total))}</span></p>
      <div class="ref"><span class="caps">Order reference</span><span class="num">${esc(o.reference)}</span><button class="btn btn-glass btn-sm" type="button" id="copyRef">${svg('copy')}Copy</button></div>
      <p class="small" style="margin-top:14px">Put your order reference in the transfer note so ${esc(SITE.FIRST || 'we')} can match your payment.</p>
      <div class="paylist">${rows || `<p class="small">${ph('payment details (added in the dashboard)')} Please message ${esc(SITE.FIRST || 'us')} to pay.</p>`}</div>
      <button class="btn btn-dark btn-block" type="button" id="paidBtn" style="margin-top:22px">I’ve sent the payment</button>
      <p class="err small" id="paidErr" role="alert" hidden></p></div>`;
  }
  function step6HTML() {
    return `<div class="ostep rise" id="step6">${head(5, 'Add your receipt (optional)', 5)}
      <p class="small" style="margin:0">A screenshot or PDF of your transfer helps ${esc(SITE.FIRST || 'us')} find your payment faster. JPG, PNG or PDF, up to 5 MB.</p>
      <div class="upload"><div class="field" id="f-file"><label for="o-file">Receipt</label><input id="o-file" type="file" accept="image/jpeg,image/png,application/pdf"><span class="err"></span></div>
      <button class="btn btn-dark btn-block" type="button" id="finishBtn"${state.sending ? ' disabled' : ''}>${state.sending ? 'Sending…' : 'Finish'}</button>
      <p class="err small" id="finishErr" role="alert" hidden></p></div></div>`;
  }
  function thanksHTML() {
    const o = state.order, via = { email: 'email', whatsapp: 'WhatsApp', sms: 'text message' }[state.form.via];
    return `<div class="ostep rise thanks" id="thanks" tabindex="-1"><p class="eyebrow">Order received</p><h3 class="display">Thank you, <em>${esc(state.form.name.split(' ')[0])}</em>.</h3>
      <p class="lead" style="font-size:1.05rem">Your order <span class="num">${esc(o.reference)}</span> is waiting for ${esc(SITE.FIRST || 'us')} to check your payment. ${SITE.FIRST ? 'She' : 'We'}’ll confirm by ${via}${SITE.REPLY_HOURS ? `, usually within ${esc(SITE.REPLY_HOURS)}` : ` ${ph('reply hours')}`}.</p>
      <button class="btn btn-dark" type="button" id="againBtn" style="margin-top:22px">${svg('bag')}Shop again</button>
      <p class="small" style="margin-top:20px">Changed your mind? Text or call ${SITE.PHONE ? esc(SITE.PHONE) : ph('phone')} or email ${SITE.EMAIL ? esc(SITE.EMAIL) : ph('email')}. See <a href="#shipping">Shipping &amp; Returns</a>.</p></div>`;
  }
  function renderOrder(focusSel) {
    if (!state.ordering) return;
    if (state.whop) { ob().innerHTML = W.stage === 2 ? whopNextHTML() : whopFormHTML(); wireContactLinks(ob());
      if (focusSel) { const el = $(focusSel, ob()); if (el) { scrollToEl(el, 100); el.setAttribute('tabindex', '-1'); setTimeout(() => el.focus({ preventScroll: true }), reduced ? 0 : 700); } }
      updateFab(); return; }
    let html = '';
    if (state.config && state.config.shop_open === false) {
      html = `<div class="fallback"><p class="eyebrow">Orders paused</p><h3 class="h3">Back <em>soon</em></h3><p>${esc(state.config.paused_message || 'Orders are paused for now.')}</p></div>`;
    } else if (state.stage <= 4) {
      html = step1HTML() + step2HTML() + (state.stage >= 3 ? step3HTML() : '') + (state.stage >= 4 ? step4HTML() : '');
    } else if (state.stage === 5) html = step5HTML();
    else if (state.stage === 6) html = step6HTML();
    else html = thanksHTML();
    ob().innerHTML = html; wireContactLinks(ob());
    if (focusSel) { const el = $(focusSel, ob()); if (el) { scrollToEl(el, 100); el.setAttribute('tabindex', '-1'); setTimeout(() => el.focus({ preventScroll: true }), reduced ? 0 : 700); } }
    updateFab();
  }
  function updateBagUI() {
    $$('.prow[data-id]', ob()).forEach(r => { const id = r.dataset.id, q = state.bag[id] || 0, p = prod(id), max = (state.config && state.config.max_qty) || 10;
      r.classList.toggle('has', !!q); $('output', r).textContent = q; $('[data-q="-1"]', r).disabled = !q; $('[data-q="1"]', r).disabled = !(p.in_stock && p.price != null && q < max); });
    const bl = $('#bagList'); if (bl) bl.innerHTML = bagListHTML();
    const td = $('#toDelivery'); if (td) td.disabled = !bagCount();
    if (!bagCount() && state.stage > 1 && state.stage <= 4) { state.stage = 1; renderOrder(); }
    const pb = $('#placeBtn'); if (pb && !state.sending) pb.innerHTML = `Pay ${esc(money(subtotal() + deliveryFee()))} &amp; place order`;
    updateFab();
  }
  function updateFab() { const n = bagCount(), b = $('#fabCount'); b.hidden = !n; b.textContent = n; fab.setAttribute('aria-label', n ? `Go to your bag, ${n} item${n === 1 ? '' : 's'}` : 'Go to the shop'); }

  function readForm() {
    const v = id => { const el = doc.getElementById(id); return el ? el.value : undefined; };
    const f = state.form;
    ['street', 'town', 'region', 'notes', 'name', 'phone', 'email'].forEach(k => { const x = v('o-' + k); if (x !== undefined) f[k] = x; });
    const t = doc.getElementById('o-terms'); if (t) f.terms = t.checked;
  }
  function fieldErr(id, msg) { const f = doc.getElementById(id); if (!f) return; f.classList.toggle('bad', !!msg); const e = $('.err', f); if (e) e.textContent = msg || ''; if (msg) { f.classList.remove('bad'); void f.offsetWidth; f.classList.add('bad'); } }
  function fmtPhone(v) { const plus = v.trim().startsWith('+'); const d = v.replace(/\D/g, '').slice(0, 15); let o;
    if (d.length <= 3) o = d; else if (d.length <= 7) o = d.slice(0, 3) + '-' + d.slice(3); else if (d.length <= 10) o = d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    else o = d.slice(0, d.length - 10) + '-' + d.slice(-10, -7) + '-' + d.slice(-7, -4) + '-' + d.slice(-4); return (plus ? '+' : '') + o; }
  const validEmail = s => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(s.trim());
  const validPhone = s => { const n = digits(s).length; return n >= 7 && n <= 15; };

  ob().addEventListener('input', e => { if (e.target.id === 'o-phone') { const pos = e.target.value.length; e.target.value = fmtPhone(e.target.value); } readForm();
    const fd = e.target.closest('.field.bad'); if (fd && fd.id) fieldErr(fd.id); });
  ob().addEventListener('change', e => { readForm(); if (e.target.id === 'o-terms' && e.target.checked) fieldErr('f-terms'); });
  ob().addEventListener('click', async e => {
    const b = e.target.closest('button, a'); if (!b) return;
    if (state.whop && whopClick(b)) return;
    if (b.dataset.q) { const id = b.closest('.prow').dataset.id; setBag(id, (state.bag[id] || 0) + +b.dataset.q); return; }
    if (b.dataset.remove) { setBag(b.dataset.remove, 0); return; }
    if (b.dataset.back) { readForm(); const to = +b.dataset.back; state.stage = to === 5 ? 5 : to === 4 ? 4 : to === 3 ? 3 : 1; renderOrder(to === 1 ? '#step1' : to === 3 ? '#step3' : to === 4 ? '#step4' : '#step5'); return; }
    if (b.id === 'toDelivery') { if (!bagCount()) return; state.stage = 3; renderOrder('#step3'); return; }
    if (b.dataset.del) { readForm(); state.delivery = b.dataset.del; const keep = state.stage; renderOrder(); state.stage = keep; const st = $('#step3'); st && st.classList.remove('rise'); $(`[data-del="${b.dataset.del}"]`, ob()).focus(); return; }
    if (b.id === 'toDetails') { readForm(); if (!validateDelivery()) return; state.stage = 4; renderOrder('#step4'); return; }
    if (b.closest('#viaSeg')) { state.form.via = b.dataset.v; $$('#viaSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); return; }
    if (b.dataset.bank !== undefined) { openBankSheet(+b.dataset.bank); return; }
    if (b.hasAttribute('data-paypal')) { state.payMethod = 'paypal'; state.payBank = null; $$('.payrow', ob()).forEach(x => x.setAttribute('aria-pressed', String(x === b))); return; }
    if (b.id === 'copyRef') { copyText(state.order.reference, 'Reference copied'); return; }
    if (b.id === 'paidBtn') { if (!state.payMethod) { const er = $('#paidErr'); er.hidden = false; er.textContent = 'Choose how you paid first: tap your bank or PayPal above.'; return; } state.stage = 6; renderOrder('#step6'); return; }
    if (b.id === 'finishBtn') { finish(); return; }
    if (b.id === 'againBtn') { state.order = null; state.payMethod = null; state.stage = 1; state.delivery = null; renderOrder('#step1'); return; }
  });
  ob().addEventListener('submit', e => { if (e.target.id === 'detailsForm') { e.preventDefault(); placeOrder(); } if (e.target.id === 'whopForm') { e.preventDefault(); whopSubmit(); } });

  function validateDelivery() {
    const d = state.delivery && state.config.delivery.find(x => x.id === state.delivery);
    const er = $('#delErr'); if (!d) { er.hidden = false; er.textContent = 'Choose delivery or pickup.'; return false; } er.hidden = true;
    if (d.kind === 'delivery') { let ok = true, first = null;
      if (!state.form.street.trim()) { fieldErr('f-street', 'Add your street address.'); ok = false; first = first || 'o-street'; } else fieldErr('f-street');
      if (!state.form.town.trim()) { fieldErr('f-town', 'Add your town or district.'); ok = false; first = first || 'o-town'; } else fieldErr('f-town');
      if (first) doc.getElementById(first).focus(); return ok; }
    return true;
  }
  const ERRORS = { name: ['f-name', 'Add your name.'], phone: ['f-phone', 'Check your phone number.'], email: ['f-email', 'Check your email address.'], terms: ['f-terms', 'Please agree to the terms to continue.'],
    address: [null, 'Please add your delivery address (go back one step).'], rate_limited: [null, 'Too many orders from this phone or email in the last hour. Please message us instead.'],
    shop_paused: [null, 'Orders are paused right now.'], stock: [null, 'Sorry, one of your products just sold out. Please update your bag.'], price_missing: [null, 'One price hasn’t been set yet. Please message us to order.'],
    qty: [null, 'One quantity is too high. Please lower it.'], product: [null, 'One product is no longer available. Please update your bag.'], delivery: [null, 'Please choose delivery again.'], rejected: [null, 'Something went wrong. Please try again.'] };
  async function placeOrder() {
    if (state.sending) return; readForm();
    const f = state.form, errs = [];
    if (f.name.trim().length < 2) errs.push('name'); if (!validPhone(f.phone)) errs.push('phone'); if (!validEmail(f.email)) errs.push('email'); if (!f.terms) errs.push('terms');
    ['f-name', 'f-phone', 'f-email', 'f-terms'].forEach(id => fieldErr(id));
    if (errs.length) { errs.forEach(k => fieldErr(ERRORS[k][0], ERRORS[k][1])); const firstField = { name: 'o-name', phone: 'o-phone', email: 'o-email', terms: 'o-terms' }[errs[0]]; doc.getElementById(firstField).focus(); return; }
    if (!validateDeliveryQuiet()) { state.stage = 3; renderOrder('#step3'); return; }
    // an order already placed with the same bag: go straight back to paying
    if (state.order) { state.stage = 5; renderOrder('#step5'); return; }
    if (navigator.onLine === false) { showPlaceErr('You’re offline. Your bag is kept here. Check your connection and try again.'); return; }
    state.sending = true; const pb = $('#placeBtn'); pb.disabled = true; pb.textContent = 'Saving…';
    const d = state.config.delivery.find(x => x.id === state.delivery);
    const payload = { name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), confirm_via: f.via, delivery_id: state.delivery, agreed_terms: true,
      address_street: d.kind === 'delivery' ? f.street.trim() : null, address_town: d.kind === 'delivery' ? f.town.trim() : null, address_region: d.kind === 'delivery' ? f.region : null, delivery_notes: f.notes.trim() || null,
      items: Object.entries(state.bag).map(([product_id, qty]) => ({ product_id, qty })), website: ($('#o-website') || {}).value || '' };
    try {
      const r = await api.submitOrder(payload);
      if (!r || !r.ok) { const m = ERRORS[r && r.error] || [null, 'Something went wrong. Please try again.']; if (m[0]) fieldErr(m[0], m[1]); showPlaceErr(r && r.error === 'shop_paused' && r.message ? r.message : m[1]); return; }
      state.order = r; state.currency = r.currency || state.currency; state.stage = 5; state.payMethod = null; state.payBank = null;
      state.sending = false; renderOrder('#step5');
    } catch (err) { showPlaceErr('We couldn’t reach the shop. Your bag is kept here. Please try again, or message us to order.'); }
    finally { state.sending = false; const p2 = $('#placeBtn'); if (p2) { p2.disabled = false; p2.innerHTML = `Pay ${esc(money(subtotal() + deliveryFee()))} &amp; place order`; } }
  }
  function validateDeliveryQuiet() { const d = state.delivery && state.config.delivery.find(x => x.id === state.delivery); if (!d) return false; if (d.kind === 'delivery') return !!(state.form.street.trim() && state.form.town.trim()); return true; }
  function showPlaceErr(msg) { const e = $('#placeErr'); if (e) { e.hidden = false; e.textContent = msg; } }
  function openBankSheet(i) {
    const o = state.order, b = (o.pay.bank_accounts || []).filter(x => x && x.bank)[i]; if (!b) return;
    state.payMethod = 'bank'; state.payBank = b.bank;
    $$('.payrow', ob()).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.bank === String(i))));
    const rowsKV = [['Bank', b.bank], ['Account name', b.account_name], ['Account number', b.account_number], ['Branch', b.branch], ['Account type', b.account_type], ['Amount', money(o.total)], ['Transfer note', o.reference]];
    const kv = rowsKV.map(([k, v]) => `<div><span class="caps">${esc(k)}</span><span${k === 'Amount' || k === 'Transfer note' || k === 'Account number' ? ' class="num" style="font-size:1.15rem"' : ''}>${v ? esc(v) : ph(k.toLowerCase())}</span></div>`).join('');
    const all = rowsKV.map(([k, v]) => `${k}: ${v || ''}`).join('\n');
    const s = openSheet(`<h3 class="h3" id="sheetTitle">Pay by <em>bank transfer</em></h3><p class="small">Send exactly the amount below and put <b>${esc(o.reference)}</b> in the transfer note.</p><div class="kv">${kv}</div>
      <div class="btns"><button class="btn btn-dark" type="button" id="copyAll">${svg('copy')}Copy all details</button>${b.online_url ? `<a class="btn btn-glass" href="${esc(b.online_url)}" target="_blank" rel="noopener">Open ${esc(b.bank)} online banking</a>` : ''}<button class="btn btn-glass" type="button" data-sheet-close>Done</button></div>`);
    $('#copyAll', s).addEventListener('click', () => copyText(all, 'Bank details copied'));
  }
  async function finish() {
    if (state.sending) return;
    const inp = $('#o-file'), file = inp && inp.files && inp.files[0];
    fieldErr('f-file');
    if (file) { if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) { fieldErr('f-file', 'Please choose a JPG, PNG or PDF file.'); inp.focus(); return; }
      if (file.size > 5 * 1024 * 1024) { fieldErr('f-file', 'That file is over 5 MB. Please choose a smaller one.'); inp.focus(); return; } }
    if (navigator.onLine === false) { const e = $('#finishErr'); e.hidden = false; e.textContent = 'You’re offline. Check your connection and try again.'; return; }
    state.sending = true; const fb = $('#finishBtn'); fb.disabled = true; fb.textContent = 'Sending…';
    try {
      let path = null; if (file) path = await api.uploadReceipt(state.order.reference, file);
      const r = await api.paymentSent(state.order.reference, state.payMethod, state.payBank, path);
      if (!r || (!r.ok && r.error !== 'already')) throw new Error(r && r.error);
      state.bag = {}; saveBag(); state.stage = 7; state.sending = false; renderOrder('#thanks');
    } catch (err) { const e = $('#finishErr'); e.hidden = false; e.textContent = 'We couldn’t send that. Please try again, or message us your reference ' + state.order.reference + '.'; }
    finally { state.sending = false; const f2 = $('#finishBtn'); if (f2) { f2.disabled = false; f2.textContent = 'Finish'; } }
  }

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
      const r = await api.joinClub({ name, contact_method: clubVia, email: clubVia === 'email' ? email : null, phone: clubVia !== 'email' ? phone : null,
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
      ['How long does delivery take?', SITE.DELIVERY_SUMMARY ? esc(SITE.DELIVERY_SUMMARY) : ph('delivery times')],
      ['How much is delivery?', SITE.WHOP_CHECKOUT && !SITE.DELIVERY_SUMMARY ? ph('delivery fees, and whether they are included in the checkout price') : SITE.DELIVERY_SUMMARY ? esc(SITE.DELIVERY_SUMMARY) + ' The exact fee is shown at checkout before you pay.' : ph('delivery fees') + ' The exact fee is shown at checkout before you pay.'],
      ['How do I pay?', SITE.WHOP_CHECKOUT ? 'Tap Purchase now, add your delivery details, send your order on WhatsApp, then pay securely on the Whop checkout page.' : 'Place your order here on the site, then pay by bank transfer or PayPal using the details shown on the payment step. Put your order reference in the transfer note.'],
      ['When is my order confirmed?', SITE.WHOP_CHECKOUT ? `Once your payment has gone through on the Whop checkout page. ${esc(F)} then contacts you by WhatsApp or email to arrange delivery. Please send your order on WhatsApp too, so ${She} has your delivery details.` : `Only after ${esc(F)} has checked that your payment has arrived. ${She[0].toUpperCase() + She.slice(1)}’ll then confirm by the method you chose (email, WhatsApp or text).`],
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

  /* ================================================================== PURCHASE NOW (Whop checkout)
     The customer adds their details and taps "Purchase now". The order is emailed to the owner automatically
     (FormSubmit, no account needed: the first order sends a one-time "Activate" email to that inbox), WhatsApp
     opens with the order written out for the customer to send to the owner, and they pay on the Whop checkout. */
  const W = { qty: 1, ref: null, stage: 1, sent: null };
  const ownerInbox = () => SITE.ORDER_EMAIL || SITE.EMAIL;
  async function emailOwner(subject, fields) {
    if (PREVIEW || !ownerInbox()) return false; // the preview can't send email
    try {
      const r = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(ownerInbox()), {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.assign({ _subject: subject, _template: 'table' }, fields)) });
      const j = await r.json().catch(() => ({}));
      return String(j.success) === 'true';
    } catch (e) { return false; }
  }
  const newRef = () => 'AUR-' + Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  function orderLines() {
    const f = state.form, p = state.products[0];
    return [['Order', W.ref], ['Product', p.name + (p.size ? `, ${p.size}` : '')], ['Quantity', String(W.qty)], ['Name', f.name.trim()],
      ['Phone / WhatsApp', f.phone.trim()], ['Email', f.email.trim()], ['Delivery address', [f.street, f.town, f.region].map(s => (s || '').trim()).filter(Boolean).join(', ')],
      ['Notes', f.notes.trim() || '—'], ['Payment', 'Whop checkout']];
  }
  const orderText = () => `Hi${SITE.FIRST ? ' ' + SITE.FIRST : ''}, here's my Aurévia order:\n\n` + orderLines().map(([k, v]) => `${k}: ${v}`).join('\n') + `\n\nI'm paying on Whop now. Thank you!`;
  const priceLine = () => SITE.PRICE ? `<span class="num">${esc(SITE.PRICE)}</span>` : '<span>Price shown at checkout</span>';

  function whopFormHTML() {
    const p = state.products[0], f = state.form, regions = REGIONS[SITE.COUNTRY];
    return `<div class="ostep" id="step1">${head(1, 'Your order')}
      <div class="prow has" data-id="${esc(p.id)}">${picture('product-thumb', '62px', '')}
        <div style="min-width:0"><div class="pn">${nameHTML(p)}</div><div class="pm">${p.size ? `<span>${esc(p.size)}</span>` : ''}${priceLine()}</div></div>
        <div class="qty" role="group" aria-label="Quantity"><button type="button" data-wq="-1" aria-label="One fewer"${W.qty > 1 ? '' : ' disabled'}>−</button><output aria-live="polite">${W.qty}</output><button type="button" data-wq="1" aria-label="One more"${W.qty < 10 ? '' : ' disabled'}>+</button></div></div>
      <p class="small" style="margin:0">Choose the same quantity on the checkout page.</p></div>
    <div class="ostep" id="step2">${head(2, 'Your details')}
      <form id="whopForm" novalidate><div class="formgrid" style="margin-top:0">
        <div class="field" id="f-name"><label for="o-name">Your name</label><input id="o-name" autocomplete="name" maxlength="80" value="${esc(f.name)}"><span class="err"></span></div>
        <div class="field" id="f-phone"><label for="o-phone">Phone / WhatsApp</label><input id="o-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="876-555-0101" value="${esc(f.phone)}"><span class="err"></span></div>
        <div class="field" id="f-email"><label for="o-email">Email</label><input id="o-email" type="email" inputmode="email" autocomplete="email" maxlength="160" value="${esc(f.email)}"><span class="err"></span></div>
        <div class="field" id="f-street"><label for="o-street">Delivery address</label><input id="o-street" autocomplete="address-line1" maxlength="160" value="${esc(f.street)}"><span class="err"></span></div>
        <div class="grid2"><div class="field" id="f-town"><label for="o-town">Town / district</label><input id="o-town" autocomplete="address-level2" maxlength="80" value="${esc(f.town)}"><span class="err"></span></div>
          <div class="field"><label for="o-region">${SITE.COUNTRY === 'Jamaica' ? 'Parish' : 'Region / parish'}</label>${regions
            ? `<select id="o-region"><option value="">Choose…</option>${regions.map(r => `<option${f.region === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>`
            : `<input id="o-region" autocomplete="address-level1" maxlength="80" value="${esc(f.region)}">`}</div></div>
        <div class="field"><label for="o-notes">Delivery notes (optional)</label><textarea id="o-notes" maxlength="400">${esc(f.notes)}</textarea></div>
        <label class="check" id="f-terms"><input type="checkbox" id="o-terms"${f.terms ? ' checked' : ''}><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span><span>I agree to the <a href="#terms">Terms of Sale</a> and <a href="#shipping">Shipping &amp; Returns</a>.</span></label>
        <p class="small" style="margin:0">By continuing you agree to our <a href="#privacy">Privacy Policy</a>.</p>
        <input class="hp" type="text" id="o-website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn btn-dark btn-block" type="submit" id="purchaseBtn">${svg('bag')}Purchase now</button>
        <p class="small" style="margin:0">Next, WhatsApp opens with your order for you to send to ${esc(SITE.FIRST || 'us')}, then you pay securely on Whop.</p>
      </div></form></div>`;
  }
  function whopNextHTML() {
    const wa = waLink(orderText());
    const rows = orderLines().filter(([k]) => k !== 'Order' && k !== 'Payment').map(([k, v]) => `<div><span class="caps" style="flex:none">${esc(k)}</span><span style="text-align:right;overflow-wrap:anywhere;min-width:0">${esc(v)}</span></div>`).join('');
    return `<div class="ostep rise" id="whopNext" tabindex="-1">
      <p class="eyebrow">Almost done</p>
      <h3 class="h3">Order <span class="num">${esc(W.ref)}</span> is <em>ready</em></h3>
      <p class="small" id="whopSent" aria-live="polite">${W.sent ? `✓ Your order details were emailed to ${esc(SITE.FIRST || 'us')}.` : ''}</p>
      <ol class="steps" style="margin-top:18px">
        <li><span class="stepno">1</span><p><span class="caps">Send your order on WhatsApp</span>Your order is written out for you. Tap Send so ${esc(SITE.FIRST || 'we')} ${SITE.FIRST ? 'has' : 'have'} your delivery details.<br>
          ${wa ? `<a class="btn btn-glass btn-sm" style="margin-top:12px" href="${esc(wa)}" target="_blank" rel="noopener">${svg('wa')}Open WhatsApp</a>` : ph('WhatsApp number')}</p></li>
        <li><span class="stepno">2</span><p><span class="caps">Pay securely on Whop</span>Complete your payment on the Whop checkout page.<br>
          <a class="btn btn-dark" style="margin-top:12px" href="${esc(SITE.WHOP_CHECKOUT)}" target="_blank" rel="noopener" id="whopPay">${svg('bag')}Pay now on Whop</a></p></li>
      </ol>
      <div class="bagsum" style="margin-top:22px">${rows}</div>
      <p class="small" style="margin-top:18px">Questions? WhatsApp or text ${SITE.PHONE ? esc(SITE.PHONE) : ph('phone')}${SITE.EMAIL ? ` or email ${esc(SITE.EMAIL)}` : ''}. <button class="link" type="button" data-wback style="min-height:32px">Change my details</button></p></div>`;
  }
  function whopClick(b) {
    if (b.dataset.wq) { W.qty = Math.max(1, Math.min(10, W.qty + +b.dataset.wq)); const r = $('.prow', ob()); $('output', r).textContent = W.qty;
      $('[data-wq="-1"]', r).disabled = W.qty <= 1; $('[data-wq="1"]', r).disabled = W.qty >= 10; if (W.stage === 2) W.stage = 1; return true; }
    if (b.hasAttribute('data-wback')) { W.stage = 1; renderOrder('#step2'); return true; }
    return false;
  }
  function whopSubmit() {
    readForm(); const f = state.form, errs = [];
    ['f-name', 'f-phone', 'f-email', 'f-street', 'f-town', 'f-terms'].forEach(id => fieldErr(id));
    if (f.name.trim().length < 2) errs.push(['f-name', 'o-name', 'Add your name.']);
    if (!validPhone(f.phone)) errs.push(['f-phone', 'o-phone', 'Check your phone number.']);
    if (!validEmail(f.email)) errs.push(['f-email', 'o-email', 'Check your email address.']);
    if (!f.street.trim()) errs.push(['f-street', 'o-street', 'Add your delivery address.']);
    if (!f.town.trim()) errs.push(['f-town', 'o-town', 'Add your town or district.']);
    if (!f.terms) errs.push(['f-terms', 'o-terms', 'Please agree to the terms to continue.']);
    if (errs.length) { errs.forEach(e => fieldErr(e[0], e[2])); doc.getElementById(errs[0][1]).focus(); return; }
    if (($('#o-website') || {}).value) return; // honeypot: a bot filled the hidden field
    W.ref = newRef();
    // open WhatsApp straight away (it has to happen inside the tap), then show the next steps
    const wa = waLink(orderText());
    if (wa) { try { const w = window.open(wa, '_blank'); if (w) w.opener = null; } catch (e) {} }
    W.stage = 2; W.sent = null; renderOrder('#whopNext');
    const fields = Object.fromEntries(orderLines()); fields._replyto = f.email.trim();
    emailOwner(`New Aurévia order ${W.ref}`, fields).then(ok => { W.sent = ok; const s = $('#whopSent'); if (s && ok) s.textContent = `✓ Your order details were emailed to ${SITE.FIRST || 'us'}.`; });
  }

  /* ================================================================== BOOT */
  async function boot() {
    if (SITE.WHOP_CHECKOUT) { // Whop checkout: no database needed to take orders
      state.whop = true; state.ordering = true; state.bag = {}; updateFab(); renderCollection(); renderOrder();
      const pr = $('#payRow'); if (pr) pr.textContent = 'Secure checkout by Whop'; return;
    }
    const pr = $('#payRow'); if (pr) pr.textContent = 'Bank transfer or PayPal';
    renderCollection();
    if (!api.online) { state.ordering = false; renderFallback(); return; }
    try {
      const [cfg, prods] = await Promise.all([api.config(), api.products()]);
      state.config = cfg || { delivery: [] }; state.currency = cfg && cfg.currency; state.ordering = true;
      if (Array.isArray(prods) && prods.length) state.products = prods;
      // drop bag entries for products that no longer exist
      Object.keys(state.bag).forEach(id => { if (!prod(id)) delete state.bag[id]; }); saveBag();
      renderCollection(); renderOrder();
    } catch (e) { state.ordering = false; renderFallback(); }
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
})();
