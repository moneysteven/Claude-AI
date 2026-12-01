/* Aligrowth — owner dashboard.
   Plain JavaScript (ES2017+), no build step, no framework.
   Data comes from Supabase with the signed-in owner's session. The real permission check lives in the
   database (private.is_owner() in setup.sql); this page only reflects what the database allows.
   PREVIEW (PREVIEW: true in assets/js/config.js, or ?preview=1) swaps Supabase for an in-memory sample
   store with the same API shape, so every screen can be clicked through without saving or sending anything. */
(function () {
  'use strict';

  /* ================================================================== 1. environment */
  const CFG = window.ALIGROWTH_CONFIG || {};
  const QS = new URLSearchParams(location.search);
  const PREVIEW = CFG.PREVIEW === true || QS.get('preview') === '1';
  const HASH = new URLSearchParams(location.hash.replace(/^#/, ''));
  let recoveryMode = HASH.get('type') === 'recovery';
  const LINK_ERROR = HASH.get('error_description') || QS.get('error_description') || '';
  const MAX_ORDERS = 500;
  const PAGE = 30;
  const DAY = 864e5;

  /* ================================================================== 2. small DOM helpers */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // Builds elements with textContent only — user data never goes through innerHTML.
  function h(tag, props) {
    const el = document.createElement(tag);
    let value;
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'value') value = v;
        else if (k === 'checked' || k === 'selected' || k === 'open') el[k] = !!v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
    if (value !== undefined) el.value = value;
    return el;
  }
  function add(el, kid) {
    if (kid == null || kid === false || kid === '') return;
    if (Array.isArray(kid)) { kid.forEach(k => add(el, k)); return; }
    el.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }

  const SVGNS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    phone: ['M6.5 3.5h3l1.6 4.4-2.1 1.3a11 11 0 0 0 5.8 5.8l1.3-2.1 4.4 1.6v3a2 2 0 0 1-2 2A17 17 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z'],
    chat: ['M4.5 5.5h15v10.5H9l-4.5 3.5V5.5Z'],
    mail: ['M3.5 6.5h17v11h-17z', 'm4 7.5 8 5.5 8-5.5'],
    receipt: ['M6.5 3.5h11v17l-2.75-1.6L12 20.5l-2.75-1.6-2.75 1.6v-17Z', 'M9.5 8.5h5', 'M9.5 12h5'],
    eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z', 'c:12,12,3'],
    eyeOff: ['M3.5 3.5l17 17', 'M10.6 5.6c.46-.06.93-.1 1.4-.1 6 0 9.5 6.5 9.5 6.5a16.5 16.5 0 0 1-2.9 3.7', 'M6.6 6.7C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5c1.7 0 3.2-.5 4.5-1.2', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
    plus: ['M12 5v14', 'M5 12h14'],
    download: ['M12 4.5v10', 'm7.5 10.5 4.5 4.5 4.5-4.5', 'M5 19.5h14'],
    trash: ['M4.5 7h15', 'M9.5 7V4.5h5V7', 'M6.5 7l1 12.5h9l1-12.5'],
    close: ['m6 6 12 12', 'M18 6 6 18'],
    external: ['M13.5 4.5h6v6', 'm19.5 4.5-8.5 8.5', 'M17.5 13.5v5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1h5'],
    check: ['m5 12.5 4.5 4.5L19 7.5']
  };
  function icon(name, cls) {
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'icon' + (cls ? ' ' + cls : ''));
    for (const d of ICONS[name] || []) {
      let el;
      if (d.slice(0, 2) === 'c:') {
        const [cx, cy, r] = d.slice(2).split(',');
        el = document.createElementNS(SVGNS, 'circle');
        el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('r', r);
      } else {
        el = document.createElementNS(SVGNS, 'path');
        el.setAttribute('d', d);
      }
      svg.appendChild(el);
    }
    return svg;
  }

  let uidSeq = 0;
  const uid = p => (p || 'u') + (++uidSeq);
  const safeId = v => String(v).replace(/[^A-Za-z0-9_-]/g, '');

  function setStatus(el, msg, kind) {
    if (!el) return;
    el.textContent = msg || '';
    el.dataset.kind = kind || '';
  }
  function announce(msg) {
    const el = $('#live');
    el.textContent = '';
    setTimeout(() => { el.textContent = msg; }, 40);
  }
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 3600);
  }

  /* ================================================================== 3. formatting */
  const STATUS = {
    awaiting_payment: 'Awaiting payment', payment_to_check: 'Payment to check', paid: 'Paid',
    not_received: 'Payment not received', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered',
    cancelled: 'Cancelled', refunded: 'Refunded'
  };
  const STATUS_TONE = {
    awaiting_payment: 'quiet', payment_to_check: 'attention', not_received: 'problem', paid: 'strong',
    packed: 'sand', shipped: 'nude', delivered: 'soft', cancelled: 'closed', refunded: 'closed'
  };
  const VIA = { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email' };
  const KIND = { delivery: 'Delivery', pickup: 'Pickup', overseas: 'Overseas' };
  const PAYMETHOD = { bank: 'Bank transfer', paypal: 'PayPal', card: 'Card' };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const currency = () => (state.settings && state.settings.currency) || (state.stats && state.stats.currency) || 'JMD';
  function money(n, cur) {
    const v = Number(n);
    if (n == null || n === '' || !Number.isFinite(v)) return '—';
    return (cur || currency()) + ' ' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const plural = (n, word, many) => (Number(n) === 1 ? word : (many || word + 's'));
  const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
  const firstName = n => String(n || '').trim().split(/\s+/)[0] || 'there';

  function dateOnly(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function timeOnly(iso) {
    return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
  function dateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    const today = new Date();
    const yest = new Date(); yest.setDate(yest.getDate() - 1);
    const day = d.toDateString() === today.toDateString() ? 'Today'
      : d.toDateString() === yest.toDateString() ? 'Yesterday'
      : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    return day + ' · ' + timeOnly(iso);
  }
  function isoDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  const digits = s => String(s || '').replace(/\D/g, '');
  function fmtPhone(p) {
    const d = digits(p);
    if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    if (d.length === 11 && d[0] === '1') return '+1 ' + d.slice(1, 4) + '-' + d.slice(4, 7) + '-' + d.slice(7);
    if (d.length === 7) return d.slice(0, 3) + '-' + d.slice(3);
    return String(p || '');
  }
  // wa.me needs the full international number. Jamaican numbers are often typed without the country code,
  // so 7 digits get 1-876 in front and 10 digits get 1 in front. Numbers typed with "+" are left as they are.
  function waNumber(p) {
    const raw = String(p || '').trim();
    let d = digits(raw);
    if (raw.charAt(0) !== '+') {
      if (d.length === 7) d = '1876' + d;
      else if (d.length === 10) d = '1' + d;
    }
    return d;
  }
  const plusPrefix = p => (String(p || '').trim().charAt(0) === '+' ? '+' : '');
  const telHref = p => 'tel:' + plusPrefix(p) + digits(p);
  const waHref = (p, text) => 'https://wa.me/' + waNumber(p) + (text ? '?text=' + encodeURIComponent(text) : '');
  const smsHref = (p, text) => 'sms:' + plusPrefix(p) + digits(p) + '?&body=' + encodeURIComponent(text || '');
  function mailHref(email, subject, body) {
    let href = 'mailto:' + encodeURIComponent(String(email || '').trim()).replace(/%40/g, '@');
    const q = [];
    if (subject) q.push('subject=' + encodeURIComponent(subject));
    if (body) q.push('body=' + encodeURIComponent(body));
    return href + (q.length ? '?' + q.join('&') : '');
  }

  function slugify(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  }
  function uniqueSlug(base, used) {
    let id = base || 'option';
    if (id.length < 2) id = (id + '-option').slice(0, 40);
    let n = 2;
    while (used.has(id)) { const sfx = '-' + n++; id = base.slice(0, 40 - sfx.length) + sfx; }
    used.add(id);
    return id;
  }

  // CSV: every field quoted, quotes doubled; values that a spreadsheet would run as a formula get a leading '.
  function csvCell(v) {
    let s = v == null ? '' : String(v);
    if (/^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s))) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function friendly(err) {
    if (!err) return 'Something went wrong. Please try again.';
    if (err.userMessage) return err.userMessage;
    const msg = String(err.message || err.error_description || err.msg || err || '');
    const code = String(err.code || '');
    if (/failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(msg)) return 'Couldn’t reach the server. Check your internet connection and try again.';
    if (code === '42501' || /not allowed|permission denied|row-level security/i.test(msg)) return 'This account isn’t allowed to do that.';
    if (code === 'PGRST301' || /jwt|token.*expired|invalid claim/i.test(msg)) return 'Your sign-in has expired. Please sign out and sign in again.';
    if (code === '23505') return 'That already exists — please choose a different id.';
    if (code === '23514') return 'One of the values isn’t allowed. Please check the fields and try again.';
    if (code === '22P02' || code === '22003') return 'One of the numbers isn’t valid. Please check the fields.';
    if (/object not found|not found/i.test(msg)) return 'It couldn’t be found — it may have been removed.';
    return 'Something went wrong: ' + msg;
  }
  function authMessage(err) {
    const m = String((err && err.message) || '').toLowerCase();
    if (m.includes('invalid login')) return 'That email and password don’t match. Check them and try again.';
    if (m.includes('email not confirmed')) return 'This email address hasn’t been confirmed yet. Open the confirmation email from Supabase first.';
    if ((err && err.status === 429) || m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Please wait a few minutes and try again.';
    if (m.includes('session missing') || m.includes('session_not_found')) return 'This reset link has expired. Ask for a new one from the sign-in screen.';
    if (m.includes('same') && m.includes('password')) return 'The new password must be different from your old one.';
    if (m.includes('password') && (m.includes('should be') || m.includes('weak') || m.includes('at least'))) return 'That password is too short or too simple. Use at least 8 characters.';
    if (m.includes('fetch') || m.includes('network')) return 'Couldn’t reach the server. Check your internet connection and try again.';
    return 'Something went wrong: ' + ((err && err.message) || 'please try again.');
  }
  function refused() {
    const e = new Error('refused');
    e.userMessage = 'Not saved — the database didn’t accept the change. Try signing out and back in.';
    return e;
  }
  const isNotAllowed = e => !!e && (String(e.code) === '42501' || /not allowed|permission denied/i.test(String(e.message || '')));
  const isAuthExpired = e => !!e && (String(e.code) === 'PGRST301' || /jwt/i.test(String(e.message || '')));

  async function must(builder) {
    const res = await builder;
    if (res.error) throw res.error;
    return res.data;
  }

  /* ================================================================== 4. preview: in-memory sample store
     Mimics the parts of supabase-js this page uses (from().select/insert/update/delete/eq/order/limit/single,
     rpc(), storage.from().createSignedUrl(), auth.*) and the database rules from setup.sql. */
  function buildMockData() {
    const now = Date.now();
    const H = 36e5;
    const ago = ms => new Date(now - ms).toISOString();
    const d = new Date(now);
    const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const elapsed = now - monthStart;
    const inMonth = f => Math.max(60e3, Math.min(elapsed * f, elapsed - 60e3));
    const thisMonth = d.getMonth() + 1;

    const settings = {
      id: 1, shop_open: true, paused_message: '', currency: 'JMD', max_qty: 10, usd_rate: 155, paypal_me: 'SampleShop',
      bank_accounts: [
        { bank: 'Sample Bank', account_name: 'Sample Account Name', account_number: '000-000-0000', branch: 'Sample Branch', account_type: 'Savings', online_url: '' }
      ],
      delivery_options: [
        { id: 'kingston-delivery', label: 'Kingston delivery (sample)', kind: 'delivery', fee: 500, area: 'Kingston & St Andrew', eta: '1–2 working days', active: true },
        { id: 'island-courier', label: 'Island-wide courier (sample)', kind: 'delivery', fee: 800, area: 'All parishes', eta: '2–4 working days', active: true },
        { id: 'pickup', label: 'Pickup (sample)', kind: 'pickup', fee: 0, area: 'Sample pickup point', eta: 'Same or next day', active: true },
        { id: 'overseas', label: 'Overseas (sample)', kind: 'overseas', fee: 0, area: 'Outside Jamaica', eta: 'Quoted by email', active: false }
      ],
      alert_email_enabled: true, alert_email: 'owner@example.com', owner_last_visit: ago(6 * H), updated_at: ago(10 * DAY)
    };

    const base = { italic_word: null, product_type: null, size: null, price: null, short_desc: null, who_for: null, key_ingredients: null,
      inci: null, how_to_use: [], warnings: null, image: null, in_stock: true, stock_qty: null, low_stock_alert: null, is_kit: false,
      kit_items: [], sort: 100, active: true, created_at: ago(90 * DAY), updated_at: ago(9 * DAY) };
    const products = [
      Object.assign({}, base, { id: 'growth-oil', name: 'Hair & Scalp Oil (sample)', italic_word: 'Oil', product_type: 'Hair & scalp oil', size: '100 ml',
        price: 1000, short_desc: 'Sample text — a lightweight oil for the scalp and lengths.', who_for: 'Sample text — all hair types.',
        key_ingredients: 'Sample text — rosemary, castor, peppermint.', inci: 'Sample INCI list', image: 'product-front',
        how_to_use: ['Part the hair and apply a few drops to the scalp.', 'Massage gently for two minutes.', 'Leave in, or wash out after an hour.'],
        warnings: 'Sample text — patch test first.', stock_qty: 12, low_stock_alert: 5, sort: 10 }),
      Object.assign({}, base, { id: 'travel-oil', name: 'Travel Size Oil (sample)', italic_word: 'Oil', product_type: 'Hair & scalp oil', size: '30 ml',
        price: 600, short_desc: 'Sample text — the same oil, in a bag-sized bottle.', stock_qty: 3, low_stock_alert: 5, sort: 20,
        how_to_use: ['Apply a few drops to the scalp.', 'Massage in.', ''] }),
      Object.assign({}, base, { id: 'gift-kit', name: 'Gift Kit (sample)', italic_word: 'Kit', product_type: 'Kit', size: '100 ml + 30 ml',
        price: 2500, short_desc: 'Sample text — both bottles in a gift box.', in_stock: false, active: false, is_kit: true, sort: 30 })
    ];
    const P = {};
    products.forEach(p => { P[p.id] = p; });

    const PATHS = {
      awaiting_payment: ['awaiting_payment'],
      payment_to_check: ['awaiting_payment', 'payment_to_check'],
      not_received: ['awaiting_payment', 'payment_to_check', 'not_received'],
      paid: ['awaiting_payment', 'payment_to_check', 'paid'],
      packed: ['awaiting_payment', 'payment_to_check', 'paid', 'packed'],
      shipped: ['awaiting_payment', 'payment_to_check', 'paid', 'packed', 'shipped'],
      delivered: ['awaiting_payment', 'payment_to_check', 'paid', 'packed', 'shipped', 'delivered'],
      cancelled: ['awaiting_payment', 'cancelled'],
      refunded: ['awaiting_payment', 'payment_to_check', 'paid', 'refunded']
    };
    const CUST = 'ABCDEFGHJKLMN';
    const spec = [
      ['SAMP2A', 'A', 3 * H, 'payment_to_check', { items: [['growth-oil', 2]], del: 'kingston-delivery', via: 'whatsapp', pay: 'bank', receipt: true, notes: 'Please call when you’re outside (sample note).' }],
      ['SAMP3B', 'B', 5 * H, 'awaiting_payment', { items: [['travel-oil', 1]], del: 'pickup', via: 'email' }],
      ['SAMP4C', 'C', inMonth(0.7), 'paid', { items: [['growth-oil', 1], ['travel-oil', 1]], del: 'island-courier', via: 'sms', pay: 'bank', receipt: true }],
      ['SAMP5D', 'D', inMonth(0.9), 'packed', { items: [['growth-oil', 3]], del: 'kingston-delivery', via: 'whatsapp', pay: 'paypal' }],
      ['SAMP6E', 'E', 26 * H, 'payment_to_check', { items: [['growth-oil', 1]], del: 'island-courier', via: 'email', pay: 'paypal' }],
      ['SAMP7F', 'F', 3 * DAY, 'not_received', { items: [['travel-oil', 2]], del: 'kingston-delivery', via: 'whatsapp', pay: 'bank', receipt: true, reason: 'Nothing in the account yet (sample)' }],
      ['SAMP8G', 'G', 6 * DAY, 'shipped', { items: [['growth-oil', 2]], del: 'island-courier', via: 'sms', pay: 'bank', tracking: 'Sample courier, waybill 000123' }],
      ['SAMP9H', 'H', 15 * DAY, 'cancelled', { items: [['travel-oil', 1]], del: 'pickup', via: 'email', reason: 'Customer changed their mind (sample)' }],
      ['SAMPAJ', 'C', 21 * DAY, 'delivered', { items: [['growth-oil', 1]], del: 'kingston-delivery', via: 'sms', pay: 'bank' }],
      ['SAMPBK', 'J', 40 * DAY, 'delivered', { items: [['growth-oil', 2], ['travel-oil', 1]], del: 'island-courier', via: 'whatsapp', pay: 'bank' }],
      ['SAMPCM', 'K', 60 * DAY, 'refunded', { items: [['growth-oil', 1]], del: 'kingston-delivery', via: 'email', pay: 'paypal', reason: 'Bottle arrived damaged (sample)' }],
      ['SAMPDN', 'J', 75 * DAY, 'delivered', { items: [['growth-oil', 1]], del: 'pickup', via: 'whatsapp', pay: 'bank' }],
      ['SAMPEP', 'M', 110 * DAY, 'delivered', { items: [['travel-oil', 3]], del: 'island-courier', via: 'sms', pay: 'bank' }],
      ['SAMPFQ', 'N', 145 * DAY, 'delivered', { items: [['growth-oil', 2]], del: 'kingston-delivery', via: 'email', pay: 'bank' }]
    ];
    const orders = [], order_items = [], payments = [];
    let itemSeq = 1, paySeq = 1;
    spec.forEach(([code, cust, age, status, o], n) => {
      const ref = 'ALI-' + code;
      const id = 'sample-' + code.toLowerCase();
      const created = now - age;
      const lines = o.items.map(([pid, qty]) => ({ id: itemSeq++, order_id: id, product_id: pid, name: P[pid].name, size: P[pid].size,
        unit_price: P[pid].price, qty, line_total: P[pid].price * qty }));
      order_items.push.apply(order_items, lines);
      const del = settings.delivery_options.find(x => x.id === o.del);
      const fee = del.kind === 'overseas' ? 0 : del.fee;
      const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
      const path = PATHS[status];
      const step = Math.min(age / (path.length + 1), 20 * H);
      const history = path.map((s, i) => ({
        status: s, at: new Date(created + i * step).toISOString(),
        note: s === 'shipped' ? (o.tracking || null) : (s === status && /cancelled|refunded|not_received/.test(s) ? (o.reason || null) : null)
      }));
      const phoneNo = '87655501' + String(CUST.indexOf(cust) + 1).padStart(2, '0');
      const paid = path.indexOf('payment_to_check') >= 0;
      orders.push({
        id, reference: ref, status, customer_name: 'Sample Customer ' + cust, phone: phoneNo,
        email: 'sample.' + cust.toLowerCase() + '@example.com', confirm_via: o.via,
        delivery_id: del.id, delivery_label: del.label, delivery_kind: del.kind, delivery_fee: fee,
        address_street: del.kind === 'pickup' ? null : (10 + n) + ' Sample Street',
        address_town: del.kind === 'pickup' ? null : 'Sample Town', address_region: del.kind === 'pickup' ? null : (n % 2 ? 'St Catherine' : 'Kingston'),
        delivery_notes: o.notes || null, subtotal, total: subtotal + fee, currency: 'JMD',
        payment_method: paid ? (o.pay || 'bank') : null, payment_bank: paid && (o.pay || 'bank') === 'bank' ? 'Sample Bank' : null,
        receipt_path: paid && o.receipt ? ref + '/receipt-sample.jpg' : null,
        tracking_note: o.tracking || null, status_reason: o.reason || null, agreed_terms: true, status_history: history,
        created_at: new Date(created).toISOString(), status_changed_at: history[history.length - 1].at
      });
      if (paid) {
        const sent = history[1].at;
        payments.push({ id: paySeq++, order_id: id, method: o.pay || 'bank', bank: (o.pay || 'bank') === 'bank' ? 'Sample Bank' : null,
          amount: subtotal + fee, currency: 'JMD', usd_amount: o.pay === 'paypal' ? Math.round((subtotal + fee) / 155 * 100) / 100 : null,
          receipt_path: o.receipt ? ref + '/receipt-sample.jpg' : null,
          status: path.indexOf('paid') >= 0 ? 'received' : status === 'not_received' ? 'not_received' : 'sent', sent_at: sent,
          checked_at: path.indexOf('paid') >= 0 || status === 'not_received' ? history[2].at : null });
      }
    });

    const club_members = [
      { id: 'member-a', name: 'Sample Member A', contact_method: 'whatsapp', email: null, phone: '8765550111', birthday_day: 18, birthday_month: thisMonth,
        restock_reminder: true, restock_weeks: 6, consent: true, consent_at: ago(70 * DAY), interest: null, last_messaged_at: null, joined_at: ago(70 * DAY) },
      { id: 'member-b', name: 'Sample Member B', contact_method: 'email', email: 'member.b@example.com', phone: null, birthday_day: 3, birthday_month: thisMonth === 3 ? 4 : 3,
        restock_reminder: false, restock_weeks: null, consent: true, consent_at: ago(30 * DAY), interest: 'Travel Size Oil (sample)', last_messaged_at: null, joined_at: ago(30 * DAY) },
      { id: 'member-c', name: 'Sample Member C', contact_method: 'sms', email: null, phone: '8765550113', birthday_day: null, birthday_month: null,
        restock_reminder: true, restock_weeks: 8, consent: false, consent_at: null, interest: null, last_messaged_at: null, joined_at: ago(20 * DAY) },
      { id: 'member-d', name: 'Sample Member D', contact_method: 'email', email: 'member.d@example.com', phone: null, birthday_day: 2, birthday_month: thisMonth,
        restock_reminder: true, restock_weeks: 4, consent: true, consent_at: ago(100 * DAY), interest: null, last_messaged_at: ago(10 * DAY), joined_at: ago(100 * DAY) },
      { id: 'member-e', name: 'Sample Member E', contact_method: 'whatsapp', email: null, phone: '8765550115', birthday_day: 25, birthday_month: thisMonth === 7 ? 8 : 7,
        restock_reminder: true, restock_weeks: 6, consent: true, consent_at: ago(120 * DAY), interest: 'Gift Kit (sample)', last_messaged_at: ago(50 * DAY), joined_at: ago(120 * DAY) },
      { id: 'member-f', name: 'Sample Member F, "Jr."', contact_method: 'sms', email: null, phone: '8765550116', birthday_day: 9, birthday_month: thisMonth === 11 ? 12 : 11,
        restock_reminder: false, restock_weeks: null, consent: true, consent_at: ago(5 * DAY), interest: null, last_messaged_at: null, joined_at: ago(5 * DAY) }
    ];

    const alert_log = [
      { id: 3, kind: 'payment_sent', order_ref: 'ALI-SAMP2A', ok: true, detail: 'sent', at: ago(2 * H) },
      { id: 2, kind: 'order_placed', order_ref: 'ALI-SAMP2A', ok: true, detail: 'sent', at: ago(3 * H) },
      { id: 1, kind: 'order_placed', order_ref: 'ALI-SAMP3B', ok: false, detail: 'Resend not configured', at: ago(5 * H) }
    ];

    return { settings: [settings], products, orders, order_items, payments, club_members, alert_log };
  }

  function mockStats(db) {
    const paidStates = ['paid', 'packed', 'shipped', 'delivered'];
    const now = new Date();
    const mStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lmStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const sixStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const paid = db.orders.filter(o => paidStates.indexOf(o.status) >= 0);
    const sum = arr => arr.reduce((s, o) => s + Number(o.total), 0);
    const thisM = paid.filter(o => new Date(o.created_at) >= mStart);
    const lastM = paid.filter(o => { const t = new Date(o.created_at); return t >= lmStart && t < mStart; });
    const byPhone = {};
    paid.forEach(o => { byPhone[o.phone] = (byPhone[o.phone] || 0) + 1; });
    const best = {};
    db.order_items.forEach(i => {
      const o = db.orders.find(x => x.id === i.order_id);
      if (!o || paidStates.indexOf(o.status) < 0) return;
      const b = best[i.name] || (best[i.name] = { name: i.name, qty: 0, money: 0 });
      b.qty += i.qty; b.money += Number(i.line_total);
    });
    const bm = {};
    paid.filter(o => new Date(o.created_at) >= sixStart).forEach(o => {
      const t = new Date(o.created_at);
      const k = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0');
      const m = bm[k] || (bm[k] = { month: k, orders: 0, money: 0 });
      m.orders++; m.money += Number(o.total);
    });
    return {
      currency: db.settings[0].currency,
      this_month: { orders: thisM.length, money: sum(thisM) },
      last_month: { orders: lastM.length, money: sum(lastM) },
      average_order: paid.length ? Math.round(sum(paid) / paid.length * 100) / 100 : 0,
      repeat_customers: Object.keys(byPhone).filter(k => byPhone[k] > 1).length,
      club_members: db.club_members.length,
      to_check: db.orders.filter(o => o.status === 'payment_to_check').length,
      best_sellers: Object.keys(best).map(k => best[k]).sort((a, b) => b.qty - a.qty).slice(0, 5),
      by_month: Object.keys(bm).sort().map(k => bm[k])
    };
  }

  function createMockClient() {
    const db = buildMockData();
    let session = null;
    const listeners = new Set();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
    const emit = ev => listeners.forEach(fn => { try { fn(ev, session); } catch (e) { console.error(e); } });
    const isOwner = () => !!session && !/^not-?owner/i.test(session.user.email);
    const notAllowed = () => ({ data: null, error: { message: 'not allowed', code: '42501' } });
    const cleanNote = t => { const v = String(t == null ? '' : t).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300); return v || null; };
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

    function defaults(table) {
      const now = new Date().toISOString();
      if (table === 'products') {
        return { italic_word: null, product_type: null, size: null, price: null, short_desc: null, who_for: null, key_ingredients: null, inci: null,
          how_to_use: [], warnings: null, image: null, in_stock: true, stock_qty: null, low_stock_alert: null, is_kit: false, kit_items: [],
          sort: 100, active: true, created_at: now, updated_at: now };
      }
      return { id: 'mock-' + Math.random().toString(36).slice(2) };
    }

    class Query {
      constructor(table) {
        this.table = table; this.op = 'select'; this.cols = '*'; this.filters = []; this.sorts = [];
        this.max = null; this.one = null; this.returning = false; this.payload = null;
      }
      select(cols) { if (this.op === 'select') this.cols = cols || '*'; else this.returning = true; return this; }
      insert(v) { this.op = 'insert'; this.payload = v; return this; }
      update(v) { this.op = 'update'; this.payload = v; return this; }
      delete() { this.op = 'delete'; return this; }
      eq(c, v) { this.filters.push(r => r[c] === v); return this; }
      order(c, o) {
        const dir = o && o.ascending === false ? -1 : 1;
        this.sorts.push((a, b) => {
          if (a[c] === b[c]) return 0;
          if (a[c] == null) return 1;
          if (b[c] == null) return -1;
          return (a[c] < b[c] ? -1 : 1) * dir;
        });
        return this;
      }
      limit(n) { this.max = n; return this; }
      single() { this.one = 'single'; return this; }
      maybeSingle() { this.one = 'maybe'; return this; }
      then(ok, bad) { return this.run().then(ok, bad); }
      shape(r) {
        const o = clone(r);
        if (this.table === 'orders' && /order_items/.test(this.cols)) o.order_items = clone(db.order_items.filter(i => i.order_id === r.id));
        return o;
      }
      done(rows) {
        if (!this.one) return { data: rows, error: null };
        if (rows && rows.length === 1) return { data: rows[0], error: null };
        if (this.one === 'maybe' && rows && !rows.length) return { data: null, error: null };
        return { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } };
      }
      async run() {
        await wait(this.op === 'select' ? 160 : 380);
        const table = db[this.table];
        if (!table) return { data: null, error: { code: '42P01', message: 'relation "public.' + this.table + '" does not exist' } };
        const visible = isOwner() ? table : []; // row level security: anyone but the owner sees nothing
        const hit = r => this.filters.every(f => f(r));
        if (this.op === 'select') {
          let rows = visible.filter(hit);
          if (this.sorts.length) rows = rows.slice().sort((a, b) => { for (const s of this.sorts) { const x = s(a, b); if (x) return x; } return 0; });
          if (this.max != null) rows = rows.slice(0, this.max);
          return this.done(rows.map(r => this.shape(r)));
        }
        if (this.op === 'insert') {
          if (!isOwner()) return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } };
          const out = [];
          for (const r of [].concat(this.payload)) {
            const row = Object.assign(defaults(this.table), clone(r));
            if (this.table === 'products') {
              if (!/^[a-z0-9-]{2,40}$/.test(row.id || '')) return { data: null, error: { code: '23514', message: 'new row for relation "products" violates check constraint "products_id_check"' } };
              if (table.some(p => p.id === row.id)) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "products_pkey"' } };
            }
            table.push(row); out.push(row);
          }
          return this.done(this.returning ? out.map(r => this.shape(r)) : null);
        }
        if (this.op === 'update') {
          const p = this.payload || {};
          if (this.table === 'settings' && p.max_qty != null && (p.max_qty < 1 || p.max_qty > 99)) return { data: null, error: { code: '23514', message: 'violates check constraint "settings_max_qty_check"' } };
          if (this.table === 'products' && p.price != null && p.price < 0) return { data: null, error: { code: '23514', message: 'violates check constraint "products_price_check"' } };
          const rows = visible.filter(hit);
          rows.forEach(r => Object.assign(r, clone(p)));
          return this.done(this.returning ? rows.map(r => this.shape(r)) : null);
        }
        const rows = visible.filter(hit); // delete
        db[this.table] = table.filter(r => rows.indexOf(r) < 0);
        return this.done(this.returning ? rows.map(r => this.shape(r)) : null);
      }
    }

    async function rpc(name, args) {
      await wait(name === 'admin_set_order_status' ? 420 : 200);
      if (!isOwner()) return notAllowed();
      if (name === 'admin_stats') return { data: mockStats(db), error: null };
      if (name === 'admin_mark_visit') {
        const s = db.settings[0];
        const prev = s.owner_last_visit;
        s.owner_last_visit = new Date().toISOString();
        return { data: prev, error: null };
      }
      if (name === 'admin_set_order_status') {
        const a = args || {};
        if (Object.keys(STATUS).indexOf(a.p_status) < 0) return { data: null, error: { code: 'P0001', message: 'bad status' } };
        const o = db.orders.find(x => x.id === a.p_order);
        if (!o) return { data: null, error: { code: 'P0001', message: 'order not found' } };
        const note = cleanNote(a.p_note);
        const before = o.status;
        const at = new Date().toISOString();
        o.status = a.p_status; o.status_changed_at = at;
        if (a.p_status === 'shipped' && note) o.tracking_note = note;
        if (['cancelled', 'refunded', 'not_received'].indexOf(a.p_status) >= 0) o.status_reason = note;
        o.status_history = (o.status_history || []).concat([{ status: a.p_status, at, note }]);
        if (a.p_status === 'paid' || a.p_status === 'not_received') {
          const pay = db.payments.filter(p => p.order_id === o.id).sort((x, y) => (x.sent_at < y.sent_at ? 1 : -1))[0];
          if (pay) { pay.status = a.p_status === 'paid' ? 'received' : 'not_received'; pay.checked_at = at; }
        }
        if (a.p_status === 'cancelled' && ['awaiting_payment', 'payment_to_check', 'not_received'].indexOf(before) >= 0) {
          db.order_items.filter(i => i.order_id === o.id).forEach(i => {
            const pr = db.products.find(p => p.id === i.product_id);
            if (pr && pr.stock_qty != null) pr.stock_qty += i.qty;
          });
        }
        return { data: { ok: true, status: a.p_status }, error: null };
      }
      return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } };
    }

    function receiptPage(o) {
      return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>Sample receipt</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F7F2EC;color:#3B2A20;font:16px/1.6 system-ui,sans-serif}' +
        'div{max-width:340px;padding:32px;border-radius:22px;background:#fff;box-shadow:inset 0 0 0 1px rgba(200,176,138,.45)}small{color:#6E5646;letter-spacing:.2em;text-transform:uppercase;font-size:.66rem;font-weight:600}</style></head>' +
        '<body><div><small>Preview — sample receipt</small><h1 style="font-weight:600">Sample Bank transfer</h1><p>Reference ' + esc(o.reference) +
        '<br>Amount ' + esc(o.currency) + ' ' + esc(Number(o.total).toFixed(2)) + '</p><p>This is a made-up receipt for the preview. On the live site this opens the photo the customer uploaded.</p></div></body></html>';
    }

    return {
      from: t => new Query(t),
      rpc,
      storage: {
        from: bucket => ({
          createSignedUrl: async path => {
            await wait(260);
            const o = db.orders.find(x => x.receipt_path === path);
            if (!isOwner() || bucket !== 'receipts' || !o) return { data: null, error: { message: 'Object not found', statusCode: '404' } };
            return { data: { signedUrl: URL.createObjectURL(new Blob([receiptPage(o)], { type: 'text/html' })) }, error: null };
          }
        })
      },
      auth: {
        getSession: async () => ({ data: { session }, error: null }),
        signInWithPassword: async c => {
          await wait(450);
          const email = String((c && c.email) || '').trim().toLowerCase();
          if (!email || !(c && c.password)) return { data: {}, error: { message: 'Missing email or password' } };
          session = { user: { id: 'preview-user', email }, access_token: 'preview' };
          emit('SIGNED_IN');
          return { data: { session, user: session.user }, error: null };
        },
        signOut: async () => { await wait(120); session = null; emit('SIGNED_OUT'); return { error: null }; },
        resetPasswordForEmail: async () => { await wait(450); return { data: {}, error: null }; },
        updateUser: async u => {
          await wait(450);
          if (!session) return { data: { user: null }, error: { message: 'Auth session missing!' } };
          if (u && u.password != null && String(u.password).length < 6) return { data: { user: null }, error: { message: 'Password should be at least 6 characters.' } };
          return { data: { user: session.user }, error: null };
        },
        onAuthStateChange: fn => {
          listeners.add(fn);
          setTimeout(() => fn('INITIAL_SESSION', session), 0);
          return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } };
        },
        // preview only: behave as if the page was opened from a password-reset email
        _openRecoveryLink: () => {
          session = session || { user: { id: 'preview-user', email: 'owner@example.com' }, access_token: 'preview' };
          emit('PASSWORD_RECOVERY');
        }
      }
    };
  }

  /* ================================================================== 5. state */
  const state = {
    client: null, screen: 'loading', email: '', prevVisit: null, entered: false,
    orders: [], ordersError: null, ordersCapped: false, orderFilter: 'all', orderQuery: '', orderShown: PAGE,
    club: [], clubError: null, clubFilter: 'all', clubQuery: '',
    stats: null, statsError: null,
    settings: null, settingsError: null, products: [], productsError: null, alerts: [], alertsError: null,
    tab: 'orders', dirty: new Set(), busy: false
  };
  const TABS = ['orders', 'club', 'stats', 'settings'];

  /* ================================================================== 6. screens & sign-in */
  const SCREENS = ['loading', 'setup', 'signin', 'forgot', 'recovery', 'notowner', 'problem'];
  function showScreen(name) {
    state.screen = name;
    const inApp = name === 'app';
    $('#auth').hidden = inApp;
    $('#app').hidden = !inApp;
    SCREENS.forEach(s => { $('#screen-' + s).hidden = s !== name; });
    document.body.dataset.screen = name;
    if (!inApp && name !== 'loading') {
      const h1 = $('#screen-' + name + ' h1');
      if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    }
  }
  function showLoading(text) {
    $('#loading-text').textContent = text || 'Opening…';
    showScreen('loading');
  }
  function showProblem(text, retry, canSignOut) {
    $('#problem-text').textContent = text;
    const r = $('#btn-problem-retry');
    r.hidden = !retry;
    r.onclick = retry || null;
    $('#btn-problem-signout').hidden = canSignOut === false;
    showScreen('problem');
  }

  function wireEye(btn, input) {
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(show));
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.textContent = '';
      btn.appendChild(icon(show ? 'eye' : 'eyeOff')); // open eye while the password is visible
    });
  }
  function cleanUrl() {
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])(type|error|error_code|error_description)=[^&]*/g, '$1').replace(/[?&]+$/, '')); } catch (e) { /* ignore */ }
  }

  async function onSignIn(e) {
    e.preventDefault();
    const emailEl = $('#si-email'), pwEl = $('#si-password'), st = $('#si-status'), btn = $('#btn-signin');
    const email = emailEl.value.trim(), pw = pwEl.value;
    emailEl.removeAttribute('aria-invalid'); pwEl.removeAttribute('aria-invalid');
    if (!email) { emailEl.setAttribute('aria-invalid', 'true'); emailEl.focus(); return setStatus(st, 'Please enter your email.', 'error'); }
    if (!pw) { pwEl.setAttribute('aria-invalid', 'true'); pwEl.focus(); return setStatus(st, 'Please enter your password.', 'error'); }
    btn.disabled = true;
    setStatus(st, 'Signing in…', 'busy');
    try {
      const res = await state.client.auth.signInWithPassword({ email, password: pw });
      if (res.error) throw res.error;
      pwEl.value = '';
      setStatus(st, '', '');
      await enterDashboard();
    } catch (err) {
      setStatus(st, authMessage(err), 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function onForgot(e) {
    e.preventDefault();
    const el = $('#fp-email'), st = $('#fp-status'), btn = $('#btn-send-reset');
    const email = el.value.trim();
    el.removeAttribute('aria-invalid');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { el.setAttribute('aria-invalid', 'true'); el.focus(); return setStatus(st, 'Please enter the owner email address.', 'error'); }
    btn.disabled = true;
    setStatus(st, 'Sending…', 'busy');
    try {
      const res = await state.client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (res.error) throw res.error;
      setStatus(st, PREVIEW
        ? 'Preview — no email was sent. Use the button below to see the “set a new password” screen.'
        : 'If that is the owner email, a reset link is on its way. Open it on this device — it brings you back here to set a new password.', 'ok');
      $('#forgot-preview').hidden = !PREVIEW;
    } catch (err) {
      setStatus(st, authMessage(err), 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function onRecovery(e) {
    e.preventDefault();
    const p1 = $('#rp-password'), p2 = $('#rp-password2'), st = $('#rp-status'), btn = $('#btn-set-password');
    [p1, p2].forEach(x => x.removeAttribute('aria-invalid'));
    if (p1.value.length < 8) { p1.setAttribute('aria-invalid', 'true'); p1.focus(); return setStatus(st, 'Please use at least 8 characters.', 'error'); }
    if (p1.value !== p2.value) { p2.setAttribute('aria-invalid', 'true'); p2.focus(); return setStatus(st, 'The two passwords don’t match.', 'error'); }
    btn.disabled = true;
    setStatus(st, 'Saving…', 'busy');
    try {
      const res = await state.client.auth.updateUser({ password: p1.value });
      if (res.error) throw res.error;
      p1.value = ''; p2.value = '';
      setStatus(st, 'Password changed ✓', 'ok');
      recoveryMode = false;
      cleanUrl();
      setTimeout(() => { enterDashboard(); }, 700);
    } catch (err) {
      setStatus(st, authMessage(err), 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function signOut() {
    if (state.dirty.size && !window.confirm('You have changes in Settings that aren’t saved yet. Sign out anyway?')) return;
    const btn = $('#btn-signout');
    btn.disabled = true;
    try { await state.client.auth.signOut({ scope: 'local' }); } catch (e) { /* leave anyway */ }
    btn.disabled = false;
    afterSignOut();
    toast('Signed out');
  }
  function afterSignOut(msg) {
    wipeData();
    showScreen('signin');
    setStatus($('#si-status'), msg || '', msg ? 'error' : '');
  }
  function wipeData() {
    Object.assign(state, {
      email: '', prevVisit: null, entered: false, orders: [], ordersError: null, club: [], clubError: null, stats: null, statsError: null,
      settings: null, settingsError: null, products: [], productsError: null, alerts: [], alertsError: null, orderShown: PAGE
    });
    state.dirty.clear();
    ['orders-list', 'club-list', 'stats-body', 'settings-body', 'orders-notices', 'orders-count', 'club-count'].forEach(id => { $('#' + id).textContent = ''; });
    closeSheet();
  }

  async function enterDashboard() {
    showLoading('Opening your dashboard…');
    let email = '';
    try { const s = await state.client.auth.getSession(); email = (s.data && s.data.session && s.data.session.user && s.data.session.user.email) || ''; } catch (e) { /* ignore */ }
    state.email = email;
    const res = await state.client.rpc('admin_stats'); // raises "not allowed" for anyone but the owner
    if (res.error) {
      if (isNotAllowed(res.error)) {
        $('#notowner-email').textContent = email ? 'You’re signed in as ' + email + '.' : '';
        return showScreen('notowner');
      }
      if (isAuthExpired(res.error)) {
        try { await state.client.auth.signOut({ scope: 'local' }); } catch (e) { /* ignore */ }
        return afterSignOut('Your sign-in has expired. Please sign in again.');
      }
      return showProblem('The dashboard couldn’t open. ' + friendly(res.error), enterDashboard);
    }
    state.stats = res.data;
    state.statsError = null;
    const visit = await state.client.rpc('admin_mark_visit');
    state.prevVisit = visit.error ? null : visit.data;
    state.entered = true;
    showScreen('app');
    $('#today').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    selectTab(state.tab, false);
    renderStats();
    renderOrders();
    renderClub();
    renderSettings();
    await loadAll({ skipStats: true });
  }

  /* ================================================================== 7. loading data */
  async function loadOrders() {
    try {
      const data = await must(state.client.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(MAX_ORDERS));
      state.orders = data || [];
      state.ordersCapped = state.orders.length >= MAX_ORDERS;
      state.ordersError = null;
    } catch (err) {
      state.ordersError = friendly(err);
      throw err;
    } finally {
      renderOrders();
      updateBadge();
    }
  }
  async function loadClub() {
    try {
      state.club = (await must(state.client.from('club_members').select('*').order('joined_at', { ascending: false }))) || [];
      state.clubError = null;
    } catch (err) {
      state.clubError = friendly(err);
      throw err;
    } finally {
      renderClub();
    }
  }
  async function loadStats() {
    try {
      state.stats = await must(state.client.rpc('admin_stats'));
      state.statsError = null;
    } catch (err) {
      state.statsError = friendly(err);
      throw err;
    } finally {
      renderStats();
      updateBadge();
    }
  }
  async function loadSettings() {
    try {
      state.settings = await must(state.client.from('settings').select('*').eq('id', 1).single());
      state.settingsError = null;
    } catch (err) {
      state.settingsError = friendly(err);
      throw err;
    } finally {
      renderSettings();
      renderNotices();
    }
  }
  async function loadProducts() {
    try {
      state.products = (await must(state.client.from('products').select('*').order('sort', { ascending: true }).order('name', { ascending: true }))) || [];
      state.productsError = null;
    } catch (err) {
      state.productsError = friendly(err);
      throw err;
    } finally {
      renderSettings({ only: ['products'] });
      renderNotices();
    }
  }
  async function loadAlerts() {
    try {
      state.alerts = (await must(state.client.from('alert_log').select('*').order('at', { ascending: false }).limit(5))) || [];
      state.alertsError = null;
    } catch (err) {
      state.alertsError = friendly(err);
      throw err;
    } finally {
      renderSettings({ only: ['alerts'] });
    }
  }
  async function loadAll(opts) {
    // settings first-ish: currency and labels come from there
    const jobs = [loadSettings(), loadProducts(), loadOrders(), loadClub(), loadAlerts()];
    if (!(opts && opts.skipStats)) jobs.push(loadStats());
    const results = await Promise.allSettled(jobs);
    return results.every(r => r.status === 'fulfilled');
  }
  async function refresh() {
    const btn = $('#btn-refresh');
    if (state.busy) return;
    state.busy = true;
    btn.disabled = true;
    btn.classList.add('is-busy');
    announce('Refreshing…');
    const ok = await loadAll();
    state.busy = false;
    btn.disabled = false;
    btn.classList.remove('is-busy');
    toast(ok ? 'Up to date ✓' : 'Some parts couldn’t load — see the message on each tab.');
  }

  /* ================================================================== 8. tabs */
  function selectTab(name, focus) {
    if (TABS.indexOf(name) < 0) name = 'orders';
    state.tab = name;
    TABS.forEach(t => {
      const on = t === name;
      const tab = $('#tab-' + t);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      $('#panel-' + t).hidden = !on;
    });
    if (focus) $('#tab-' + name).focus();
    window.scrollTo(0, 0);
    try { sessionStorage.setItem('aligrowth-owner-tab', name); } catch (e) { /* ignore */ }
  }
  function updateBadge() {
    const n = state.orders.filter(o => o.status === 'payment_to_check').length;
    const b = $('#badge-orders');
    b.textContent = '';
    b.hidden = !n;
    if (n) add(b, [String(n), h('span', { class: 'sr-only' }, ' ' + plural(n, 'payment') + ' to check')]);
  }

  /* ================================================================== 9. shared bits */
  function chip(text, tone) { return h('span', { class: 'chip tone-' + (tone || 'quiet') }, text); }
  function statusChip(s) { return h('span', { class: 'chip tone-' + (STATUS_TONE[s] || 'quiet') }, STATUS[s] || s); }
  function errorBox(text, retry) {
    return h('div', { class: 'card error-box', role: 'alert' },
      h('p', null, text),
      retry && h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: retry }, 'Try again'));
  }
  function emptyBox(title, text) {
    return h('div', { class: 'empty' }, h('p', { class: 'empty-title' }, title), text && h('p', { class: 'muted' }, text));
  }
  function loadingLine(text) { return h('p', { class: 'muted loading-line' }, text); }

  // Filter chips are built once and then only updated, so keyboard focus is never lost.
  function syncChips(box, defs, counts, active, onPick) {
    if (!box.children.length) {
      defs.forEach(([key, label]) => {
        box.appendChild(h('button', { type: 'button', class: 'chip-btn', 'data-key': key, 'aria-pressed': 'false', onclick: () => onPick(key) },
          h('span', null, label), h('span', { class: 'count' })));
      });
    }
    $$('.chip-btn', box).forEach(b => {
      const key = b.dataset.key;
      b.setAttribute('aria-pressed', String(key === active));
      $('.count', b).textContent = counts[key] != null ? String(counts[key]) : '';
    });
  }

  /* ================================================================== 10. orders */
  const ORDER_FILTERS = [['all', 'All'], ['payment_to_check', 'Payment to check'], ['paid', 'Paid'], ['packed', 'Packed'],
    ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['refunded', 'Refunded']];
  const NEXT = {
    awaiting_payment: ['paid', 'not_received', 'cancelled'],
    payment_to_check: ['paid', 'not_received', 'cancelled'],
    not_received: ['paid', 'cancelled'],
    paid: ['packed', 'shipped', 'refunded'],
    packed: ['shipped', 'refunded'],
    shipped: ['delivered', 'refunded'],
    delivered: ['refunded'],
    cancelled: [],
    refunded: []
  };
  const ACTIONS = {
    paid: { label: 'Payment received ✓', yes: 'Yes, payment received',
      q: o => 'Mark ' + o.reference + ' as paid? Only do this once you can see ' + money(o.total, o.currency) + ' in your account.' },
    not_received: { label: 'Not received', yes: 'Yes, not received', note: { label: 'Note for your records (optional)', required: false },
      q: o => 'Mark the payment for ' + o.reference + ' as not received? The order stays open so you can follow up.' },
    packed: { label: 'Packed', yes: 'Yes, packed', q: o => 'Mark ' + o.reference + ' as packed?' },
    shipped: { label: 'Shipped', yes: 'Yes, shipped',
      note: { label: 'Tracking note (optional)', required: false, placeholder: 'e.g. Knutsford Express, waybill 12345' },
      q: o => 'Mark ' + o.reference + (o.delivery_kind === 'pickup' ? ' as shipped / ready for pickup?' : ' as shipped?') },
    delivered: { label: 'Delivered', yes: 'Yes, delivered', q: o => 'Mark ' + o.reference + ' as delivered?' },
    cancelled: { label: 'Cancel', yes: 'Yes, cancel order', danger: true, note: { label: 'Reason (required)', required: true },
      q: o => 'Cancel ' + o.reference + '? Any stock it was holding goes back on the shelf.' },
    refunded: { label: 'Refund', yes: 'Yes, mark refunded', danger: true, note: { label: 'Reason (required)', required: true },
      q: o => 'Mark ' + o.reference + ' as refunded? Do this after you’ve sent the money back — the dashboard doesn’t move money.' }
  };

  function orderMatches(o, q) {
    if (!q) return true;
    const hay = [o.customer_name, o.reference, o.email].join(' ').toLowerCase();
    if (hay.indexOf(q.toLowerCase()) >= 0) return true;
    const qd = digits(q);
    return qd.length >= 3 && digits(o.phone).indexOf(qd) >= 0;
  }
  const isNewOrder = o => !!state.prevVisit && new Date(o.created_at) > new Date(state.prevVisit);
  function visibleOrders() {
    const q = state.orderQuery.trim();
    return state.orders.filter(o => (state.orderFilter === 'all' || o.status === state.orderFilter) && orderMatches(o, q));
  }
  function renderOrderChips() {
    const counts = { all: state.orders.length };
    state.orders.forEach(o => { counts[o.status] = (counts[o.status] || 0) + 1; });
    ORDER_FILTERS.forEach(([k]) => { if (counts[k] == null) counts[k] = 0; });
    syncChips($('#orders-chips'), ORDER_FILTERS, counts, state.orderFilter, key => {
      state.orderFilter = key;
      state.orderShown = PAGE;
      renderOrders();
    });
  }
  function renderOrders() {
    renderOrderChips();
    const list = $('#orders-list');
    const count = $('#orders-count');
    list.textContent = '';
    if (state.ordersError) {
      count.textContent = '';
      list.appendChild(errorBox('Couldn’t load your orders. ' + state.ordersError, () => loadOrders().catch(() => {})));
      return;
    }
    if (!state.entered) { list.appendChild(loadingLine('Loading orders…')); return; }
    const shown = visibleOrders();
    const newCount = state.orders.filter(isNewOrder).length;
    const total = state.orders.length;
    let line = shown.length === total ? total + ' ' + plural(total, 'order') : shown.length + ' of ' + total + ' orders';
    if (newCount) line += ' · ' + newCount + ' new since your last visit';
    if (state.ordersCapped) line += ' · showing the latest ' + MAX_ORDERS;
    count.textContent = line;
    if (!shown.length) {
      list.appendChild(total
        ? emptyBox('Nothing here.', state.orderQuery.trim() ? 'No orders match “' + state.orderQuery.trim() + '”.' : 'No orders with this status right now.')
        : emptyBox('No orders yet.', 'New orders will appear here as soon as customers place them.'));
      return;
    }
    appendOrderPage(list, shown, 0);
  }
  function appendOrderPage(list, shown, from) {
    const to = Math.min(shown.length, Math.max(from + PAGE, state.orderShown));
    let first = null;
    for (let i = from; i < to; i++) {
      const card = orderCard(shown[i]);
      if (!first) first = card;
      list.appendChild(card);
    }
    state.orderShown = to;
    if (to < shown.length) {
      const more = h('div', { class: 'more' });
      more.appendChild(h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => {
        more.remove();
        const firstNew = appendOrderPage(list, shown, to);
        if (firstNew) { const r = $('.ref', firstNew); r.setAttribute('tabindex', '-1'); r.focus(); }
      } }, 'Show more (' + (shown.length - to) + ' more)'));
      list.appendChild(more);
    }
    return first;
  }

  function section(label, kids, cls) {
    return h('div', { class: 'order-sec' + (cls ? ' ' + cls : '') }, h('p', { class: 'sec-label' }, label), kids);
  }
  function orderCard(o, flash) {
    const rid = 'ref-' + safeId(o.id);
    const items = (o.order_items || []).slice().sort((a, b) => (a.id > b.id ? 1 : -1));
    const addr = [o.address_street, [o.address_town, o.address_region].filter(Boolean).join(', ')].filter(Boolean);
    const hist = (Array.isArray(o.status_history) ? o.status_history : []).slice().reverse();
    const status = h('p', { class: 'save-status', role: 'status', 'aria-live': 'polite' });
    const slot = h('div', { class: 'confirm-slot' });

    const head = h('div', { class: 'order-head' },
      h('div', { class: 'order-title' },
        h('h3', { class: 'ref', id: rid }, o.reference),
        h('p', { class: 'muted small' }, h('time', { datetime: o.created_at }, dateTime(o.created_at)))),
      h('div', { class: 'chip-row' }, isNewOrder(o) && h('span', { class: 'chip chip-new' }, 'New'), statusChip(o.status)));

    const customer = section('Customer', [
      h('p', { class: 'cust-name' }, o.customer_name),
      h('div', { class: 'contact-line' },
        h('a', { class: 'link-pill', href: telHref(o.phone), 'aria-label': 'Call ' + fmtPhone(o.phone) }, icon('phone'), h('span', null, fmtPhone(o.phone))),
        h('a', { class: 'link-pill', href: waHref(o.phone), target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'WhatsApp ' + fmtPhone(o.phone) + ' (opens WhatsApp)' }, icon('chat'), h('span', null, 'WhatsApp'))),
      o.email && h('p', { class: 'email-line' }, h('a', { class: 'text-link', href: mailHref(o.email) }, o.email)),
      h('p', { class: 'muted small' }, 'Wants updates by ' + (VIA[o.confirm_via] || o.confirm_via))
    ]);

    const itemsSec = section('Items', [
      h('ul', { class: 'lines' }, items.map(i => h('li', null,
        h('span', null, i.qty + ' × ' + i.name + (i.size ? ' · ' + i.size : '')),
        h('span', { class: 'num' }, money(i.line_total, o.currency))))),
      h('dl', { class: 'totals' },
        h('div', null, h('dt', null, 'Items'), h('dd', { class: 'num' }, money(o.subtotal, o.currency))),
        h('div', null, h('dt', null, KIND[o.delivery_kind] || 'Delivery'), h('dd', { class: 'num' },
          o.delivery_kind === 'overseas' ? 'Quoted separately' : money(o.delivery_fee, o.currency))),
        h('div', { class: 'total' }, h('dt', null, 'Total'), h('dd', { class: 'num' }, money(o.total, o.currency))))
    ]);

    const delivery = section('Delivery', [
      h('p', null, o.delivery_label + ' · ' + (KIND[o.delivery_kind] || o.delivery_kind)),
      addr.length ? h('address', null, addr.map((l, i) => [i ? h('br') : null, l]))
        : (o.delivery_kind === 'pickup' ? h('p', { class: 'muted small' }, 'The customer collects it.') : null),
      o.delivery_notes && h('p', { class: 'note' }, '“' + o.delivery_notes + '”'),
      o.tracking_note && h('p', { class: 'small' }, h('span', { class: 'muted' }, 'Tracking: '), o.tracking_note)
    ]);

    const payment = section('Payment', [
      h('p', null, o.payment_method ? (PAYMETHOD[o.payment_method] || o.payment_method) + (o.payment_bank ? ' · ' + o.payment_bank : '') : 'The customer hasn’t sent a payment yet.'),
      o.receipt_path ? receiptButton(o) : (o.payment_method ? h('p', { class: 'muted small' }, 'No receipt uploaded.') : null),
      o.status_reason && ['cancelled', 'refunded', 'not_received'].indexOf(o.status) >= 0 && h('p', { class: 'small' }, h('span', { class: 'muted' }, 'Reason: '), o.status_reason)
    ]);

    const history = h('details', { class: 'history' },
      h('summary', null, 'Status history (' + hist.length + ')'),
      h('ol', null, hist.map(ev => h('li', null,
        h('span', { class: 'h-status' }, STATUS[ev.status] || ev.status),
        h('time', { class: 'muted small', datetime: ev.at }, dateTime(ev.at)),
        ev.note && h('span', { class: 'h-note small' }, ev.note)))));

    const actions = h('div', { class: 'actions' });
    (NEXT[o.status] || []).forEach((next, i) => {
      const a = ACTIONS[next];
      const b = h('button', { type: 'button', class: 'btn btn-sm ' + (i === 0 ? 'btn-dark' : a.danger ? 'btn-ghost is-danger' : 'btn-ghost'), 'aria-expanded': 'false' }, a.label);
      b.addEventListener('click', () => openActionConfirm(o, next, b, slot, status, actions));
      actions.appendChild(b);
    });
    const msgBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost btn-message' }, icon('chat'), h('span', null, 'Message customer'));
    msgBtn.addEventListener('click', () => openOrderMessage(o, msgBtn));
    actions.appendChild(msgBtn);

    const card = h('article', { class: 'card order' + (isNewOrder(o) ? ' is-new' : ''), 'data-id': o.id, 'aria-labelledby': rid },
      head,
      h('div', { class: 'order-body' },
        h('div', { class: 'order-col' }, customer, itemsSec),
        h('div', { class: 'order-col' }, delivery, payment)),
      history, actions, slot, status);
    if (flash) setStatus(status, flash, 'ok');
    return card;
  }

  function receiptButton(o) {
    const st = h('span', { class: 'inline-status', role: 'status', 'aria-live': 'polite' });
    const btn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm' }, icon('receipt'), h('span', null, 'View receipt'));
    btn.addEventListener('click', async () => {
      // open the tab straight away (inside the tap) so phones don't block it, then point it at the signed link
      let win = null;
      try { win = window.open('', '_blank'); } catch (e) { win = null; }
      if (win) { try { win.document.title = 'Opening receipt…'; win.document.body.textContent = 'Opening receipt…'; } catch (e) { /* ignore */ } }
      btn.disabled = true;
      setStatus(st, 'Opening…', 'busy');
      try {
        const res = await state.client.storage.from('receipts').createSignedUrl(o.receipt_path, 300);
        if (res.error || !res.data || !res.data.signedUrl) throw res.error || new Error('No link came back.');
        if (win && !win.closed) {
          try { win.opener = null; } catch (e) { /* ignore */ }
          win.location.href = res.data.signedUrl;
          setStatus(st, 'Opened in a new tab. The link works for 5 minutes.', 'ok');
        } else {
          st.textContent = '';
          st.dataset.kind = 'ok';
          add(st, h('a', { class: 'text-link', href: res.data.signedUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Open the receipt'));
        }
      } catch (err) {
        if (win) { try { win.close(); } catch (e) { /* ignore */ } }
        setStatus(st, 'Couldn’t open the receipt. ' + friendly(err), 'error');
      } finally {
        btn.disabled = false;
      }
    });
    return h('div', { class: 'receipt-row' }, btn, st);
  }

  function openActionConfirm(o, next, trigger, slot, status, actions) {
    const a = ACTIONS[next];
    const prevOpen = $('.confirm', slot);
    if (prevOpen) prevOpen._close(false);
    const qid = uid('q');
    const note = a.note ? field({ label: a.note.label, textarea: true, rows: 2, attrs: { maxlength: 300, placeholder: a.note.placeholder || null } }) : null;
    const yes = h('button', { type: 'button', class: 'btn btn-sm ' + (a.danger ? 'btn-danger' : 'btn-dark') }, a.yes);
    const back = h('button', { type: 'button', class: 'btn btn-sm btn-ghost' }, 'Back');
    const box = h('div', { class: 'confirm', role: 'group', 'aria-labelledby': qid },
      h('p', { class: 'confirm-q', id: qid }, a.q(o)), note, h('div', { class: 'btn-row' }, yes, back));
    function close(refocus) {
      box.remove();
      trigger.setAttribute('aria-expanded', 'false');
      if (refocus !== false) trigger.focus();
    }
    box._close = close;
    back.addEventListener('click', () => { setStatus(status, '', ''); close(); });
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
    yes.addEventListener('click', async () => {
      const text = note ? note.input.value.trim() : '';
      if (note) note.input.removeAttribute('aria-invalid');
      if (a.note && a.note.required && !text) {
        note.input.setAttribute('aria-invalid', 'true');
        note.input.focus();
        return setStatus(status, 'Please write a reason — it’s saved with the order.', 'error');
      }
      yes.disabled = back.disabled = true;
      $$('button', actions).forEach(b => { b.disabled = true; });
      setStatus(status, 'Saving…', 'busy');
      const res = await state.client.rpc('admin_set_order_status', { p_order: o.id, p_status: next, p_note: text || null });
      if (res.error) {
        yes.disabled = back.disabled = false;
        $$('button', actions).forEach(b => { b.disabled = false; });
        return setStatus(status, 'Not saved. ' + friendly(res.error), 'error');
      }
      let fresh;
      try {
        fresh = await must(state.client.from('orders').select('*, order_items(*)').eq('id', o.id).single());
      } catch (e) {
        // the change is saved; only the re-read failed, so show it locally
        const at = new Date().toISOString();
        fresh = Object.assign({}, o, { status: next, status_changed_at: at, status_history: (o.status_history || []).concat([{ status: next, at, note: text || null }]) });
        if (next === 'shipped' && text) fresh.tracking_note = text;
        if (['cancelled', 'refunded', 'not_received'].indexOf(next) >= 0) fresh.status_reason = text || null;
      }
      replaceOrder(fresh, 'Saved ✓ — ' + o.reference + ' is now “' + STATUS[next] + '”.' + (PREVIEW ? ' (Preview — not really saved.)' : '') + ' Use “Message customer” to let ' + firstName(o.customer_name) + ' know.');
    });
    slot.appendChild(box);
    trigger.setAttribute('aria-expanded', 'true');
    (note ? note.input : yes).focus();
  }

  function replaceOrder(fresh, msg) {
    const i = state.orders.findIndex(x => x.id === fresh.id);
    if (i >= 0) state.orders[i] = fresh;
    const old = $('#orders-list [data-id="' + CSS.escape(fresh.id) + '"]');
    const card = orderCard(fresh, msg);
    if (old) old.replaceWith(card);
    renderOrderChips();
    updateBadge();
    announce(msg);
    const mb = $('.btn-message', card);
    if (mb && old) mb.focus({ preventScroll: true });
    loadStats().catch(() => {});
    if (['cancelled'].indexOf(fresh.status) >= 0) loadProducts().catch(() => {});
  }

  function orderMessage(o) {
    const n = firstName(o.customer_name);
    const ref = o.reference;
    const total = money(o.total, o.currency);
    const tn = o.tracking_note ? String(o.tracking_note).trim().replace(/[.!?]+$/, '') : '';
    const track = tn ? ' Tracking: ' + tn + '.' : '';
    const reason = o.status_reason ? ' (' + String(o.status_reason).trim().replace(/[.!?]+$/, '') + ')' : '';
    const T = {
      awaiting_payment: ['Your Aligrowth order ' + ref,
        'Hi ' + n + ', this is Aligrowth. Thank you for your order ' + ref + ' (' + total + ')! Once you’ve paid, just send me the receipt or upload it on the order page and I’ll confirm it.'],
      payment_to_check: ['Checking your payment — ' + ref,
        'Hi ' + n + ', this is Aligrowth. Thank you — I’ve got your payment details for order ' + ref + ' and I’m checking them now. I’ll confirm as soon as it shows in my account.'],
      paid: ['Payment received — ' + ref,
        'Hi ' + n + ', this is Aligrowth. Your payment for order ' + ref + ' is received ✓ — thank you! I’ll let you know when it ships.'],
      not_received: ['About your payment for ' + ref,
        'Hi ' + n + ', this is Aligrowth. I haven’t been able to find your payment for order ' + ref + ' (' + total + ') yet' + reason + '. Could you send me your receipt or double-check the transfer details? Thank you!'],
      packed: ['Your order ' + ref + ' is packed',
        'Hi ' + n + ', this is Aligrowth. Your order ' + ref + ' is packed and ready to go. I’ll message you again when it’s on its way.'],
      shipped: o.delivery_kind === 'pickup'
        ? ['Your order ' + ref + ' is ready for pickup', 'Hi ' + n + ', this is Aligrowth. Your order ' + ref + ' is ready for pickup.' + track + ' Reply here to let me know when you’re coming. Thank you!']
        : ['Your order ' + ref + ' is on its way', 'Hi ' + n + ', this is Aligrowth. Good news — your order ' + ref + ' is on its way!' + track + ' Thank you for your order.'],
      delivered: ['Your order ' + ref + ' has arrived',
        'Hi ' + n + ', this is Aligrowth. Your order ' + ref + ' has been delivered — I hope you love it! If anything isn’t right, just reply to this message.'],
      cancelled: ['Your order ' + ref + ' is cancelled',
        'Hi ' + n + ', this is Aligrowth. Your order ' + ref + ' has been cancelled' + reason + '. If you have any questions, or if this is a mistake, just reply to this message.'],
      refunded: ['Your refund for ' + ref,
        'Hi ' + n + ', this is Aligrowth. Your refund for order ' + ref + ' (' + total + ') has been sent' + reason + '. It can take a few working days to show in your account. Thank you for your patience.']
    };
    const t = T[o.status] || T.awaiting_payment;
    return { id: o.status, label: STATUS[o.status] || 'Update', subject: t[0], text: t[1] };
  }
  function openOrderMessage(o, trigger) {
    openSheet('Message', 'customer', body => composeMessage(body, {
      to: { name: o.customer_name, phone: o.phone, email: o.email },
      channel: o.confirm_via,
      templates: [orderMessage(o)],
      lead: 'Ready-written for “' + (STATUS[o.status] || o.status) + '”. ' + firstName(o.customer_name) + ' asked for updates by ' + (VIA[o.confirm_via] || o.confirm_via) + '.'
    }), trigger);
  }

  /* ================================================================== 11. message sheet (never sends — opens her own app) */
  let sheetReturn = null;
  function openSheet(title, accent, build, trigger) {
    const dlg = $('#sheet');
    const t = $('#sheet-title');
    t.textContent = '';
    add(t, [title + ' ', h('em', null, accent)]);
    const body = $('#sheet-body');
    body.textContent = '';
    build(body);
    sheetReturn = trigger || document.activeElement;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    const first = $('textarea', body) || $('button, a, input', body);
    if (first) first.focus();
  }
  function closeSheet() {
    const dlg = $('#sheet');
    if (dlg.open) { if (typeof dlg.close === 'function') dlg.close(); else { dlg.removeAttribute('open'); onSheetClosed(); } }
  }
  function onSheetClosed() {
    $('#sheet-body').textContent = ''; // don't leave customer details in the page
    const r = sheetReturn;
    sheetReturn = null;
    if (r && document.contains(r)) r.focus();
  }

  function composeMessage(body, o) {
    const to = o.to;
    const chans = [['whatsapp', 'WhatsApp', !!to.phone], ['sms', 'SMS', !!to.phone], ['email', 'Email', !!to.email]];
    const usable = chans.filter(c => c[2]);
    if (!usable.length) { body.appendChild(h('p', null, 'There’s no phone number or email saved for ' + to.name + '.')); return; }
    let channel = usable.some(c => c[0] === o.channel) ? o.channel : usable[0][0];
    let tpl = o.templates.find(t => t.id === o.templateId) || o.templates[0];
    const group = uid('ch');
    const seg = h('fieldset', { class: 'seg' }, h('legend', null, 'Send with'),
      h('div', { class: 'seg-row' }, chans.map(([v, label, ok]) => h('label', null,
        h('input', { type: 'radio', name: group, value: v, checked: v === channel, disabled: !ok }),
        h('span', null, label + (ok ? '' : ' — none saved'))))));
    const tplField = o.templates.length > 1 ? field({ label: 'Message', options: o.templates.map(t => [t.id, t.label]), value: tpl.id }) : null;
    const subj = field({ label: 'Subject', value: tpl.subject || '', attrs: { maxlength: 160 } });
    const text = field({ label: 'Text', textarea: true, rows: 6, value: tpl.text, hint: 'You can change the wording before you open it.' });
    const toLine = h('p', { class: 'to-line' });
    const open = h('a', { class: 'btn btn-dark btn-block' });
    const st = h('p', { class: 'save-status', role: 'status', 'aria-live': 'polite' });
    function sync() {
      subj.hidden = channel !== 'email';
      toLine.textContent = 'To: ' + to.name + ' · ' + (channel === 'email' ? to.email : fmtPhone(to.phone));
      const msg = text.input.value;
      open.textContent = '';
      if (channel === 'whatsapp') {
        open.href = waHref(to.phone, msg); open.target = '_blank'; open.rel = 'noopener noreferrer';
        add(open, [icon('chat'), 'Open WhatsApp']);
      } else if (channel === 'sms') {
        open.href = smsHref(to.phone, msg); open.removeAttribute('target'); open.removeAttribute('rel');
        add(open, [icon('chat'), 'Open Messages']);
      } else {
        open.href = mailHref(to.email, subj.input.value, msg); open.removeAttribute('target'); open.removeAttribute('rel');
        add(open, [icon('mail'), 'Open email']);
      }
    }
    seg.addEventListener('change', e => { if (e.target.name === group) { channel = e.target.value; sync(); } });
    if (tplField) tplField.input.addEventListener('change', () => {
      tpl = o.templates.find(t => t.id === tplField.input.value) || tpl;
      text.input.value = tpl.text;
      subj.input.value = tpl.subject || '';
      sync();
    });
    text.input.addEventListener('input', sync);
    subj.input.addEventListener('input', sync);
    open.addEventListener('click', () => {
      if (o.onOpen) o.onOpen(st);
      else setStatus(st, 'Opened in your app — nothing is sent until you press send there.', 'ok');
    });
    add(body, [
      h('p', { class: 'muted small' }, o.lead ? o.lead + ' ' : '', 'This opens your own app with the message ready. Nothing is sent until you press send there.'),
      o.warning && h('p', { class: 'notice-line' }, o.warning),
      toLine, seg, tplField, subj, text, open, st
    ]);
    sync();
  }

  /* ================================================================== 12. club */
  const CLUB_FILTERS = [['all', 'All'], ['due', 'Due to restock'], ['birthday', 'Birthday this month']];
  function memberDue(m) {
    if (!m.restock_reminder || !m.restock_weeks) return false;
    const from = new Date(m.last_messaged_at || m.joined_at).getTime();
    return Date.now() - from >= m.restock_weeks * 7 * DAY;
  }
  const memberBirthday = m => Number(m.birthday_month) === new Date().getMonth() + 1;
  function memberMatches(m, q) {
    if (!q) return true;
    const hay = [m.name, m.email, m.interest].join(' ').toLowerCase();
    if (hay.indexOf(q.toLowerCase()) >= 0) return true;
    const qd = digits(q);
    return qd.length >= 3 && digits(m.phone).indexOf(qd) >= 0;
  }
  function visibleMembers() {
    const q = state.clubQuery.trim();
    return state.club.filter(m => (state.clubFilter === 'all' || (state.clubFilter === 'due' ? memberDue(m) : memberBirthday(m))) && memberMatches(m, q));
  }
  function renderClubChips() {
    syncChips($('#club-chips'), CLUB_FILTERS,
      { all: state.club.length, due: state.club.filter(memberDue).length, birthday: state.club.filter(memberBirthday).length },
      state.clubFilter, key => { state.clubFilter = key; renderClub(); });
  }
  function renderClub() {
    renderClubChips();
    const list = $('#club-list');
    const count = $('#club-count');
    list.textContent = '';
    if (state.clubError) {
      count.textContent = '';
      list.appendChild(errorBox('Couldn’t load the club. ' + state.clubError, () => loadClub().catch(() => {})));
      return;
    }
    if (!state.entered) { list.appendChild(loadingLine('Loading members…')); return; }
    const shown = visibleMembers();
    const total = state.club.length;
    count.textContent = shown.length === total ? total + ' ' + plural(total, 'member') : shown.length + ' of ' + total + ' members';
    if (!shown.length) {
      list.appendChild(total
        ? emptyBox('Nobody here.', state.clubQuery.trim() ? 'No members match “' + state.clubQuery.trim() + '”.' : 'No members match this filter right now.')
        : emptyBox('No club members yet.', 'People who join the club on the shop will appear here.'));
      return;
    }
    shown.forEach(m => list.appendChild(memberCard(m)));
  }
  function fact(label, value) { return h('div', null, h('dt', null, label), h('dd', null, value)); }
  function contactLink(m) {
    if (m.contact_method === 'email') return m.email ? h('a', { class: 'text-link', href: mailHref(m.email) }, m.email) : '—';
    return m.phone ? h('a', { class: 'text-link', href: telHref(m.phone) }, fmtPhone(m.phone)) : '—';
  }
  function birthdayText(m) {
    return m.birthday_day && m.birthday_month ? m.birthday_day + ' ' + MONTHS[m.birthday_month - 1] : 'Not given';
  }
  function memberCard(m, flash) {
    const nid = 'm-' + safeId(m.id);
    const status = h('p', { class: 'save-status', role: 'status', 'aria-live': 'polite' });
    const slot = h('div', { class: 'confirm-slot' });
    const msgBtn = h('button', { type: 'button', class: 'btn btn-sm btn-dark' }, icon('chat'), h('span', null, 'Message'));
    const rmBtn = h('button', { type: 'button', class: 'btn btn-sm btn-ghost is-danger', 'aria-expanded': 'false' }, 'Remove member');
    msgBtn.addEventListener('click', () => openMemberMessage(m, msgBtn));
    rmBtn.addEventListener('click', () => openRemoveConfirm(m, rmBtn, slot, status));
    const card = h('article', { class: 'card member', 'data-id': m.id, 'aria-labelledby': nid },
      h('div', { class: 'member-head' },
        h('h3', { class: 'member-name', id: nid }, m.name),
        h('div', { class: 'chip-row' },
          memberDue(m) && chip('Due to restock', 'attention'),
          memberBirthday(m) && chip('Birthday this month', 'nude'),
          !m.consent && chip('No consent', 'problem'))),
      h('dl', { class: 'facts' },
        fact('Contact', [VIA[m.contact_method] || m.contact_method, ' · ', contactLink(m)]),
        fact('Birthday', birthdayText(m)),
        fact('Consent', m.consent ? 'Yes' + (m.consent_at ? ' · ' + dateOnly(m.consent_at) : '') : 'No'),
        fact('Restock reminder', m.restock_reminder ? 'On' + (m.restock_weeks ? ' · every ' + m.restock_weeks + ' weeks' : '') : 'Off'),
        m.interest && fact('Interested in', m.interest),
        fact('Joined', dateOnly(m.joined_at)),
        fact('Last messaged', m.last_messaged_at ? dateOnly(m.last_messaged_at) : 'Never')),
      h('div', { class: 'actions' }, msgBtn, rmBtn), slot, status);
    if (flash) setStatus(status, flash, 'ok');
    return card;
  }
  function memberTemplates(m) {
    const n = firstName(m.name);
    const stop = ' Reply STOP if you’d rather not get these messages.';
    const weeks = m.restock_weeks || 6;
    const list = [
      { id: 'restock', label: 'Restock reminder', subject: 'Time to restock?',
        text: 'Hi ' + n + ', it’s Aligrowth. It’s been about ' + weeks + ' weeks — running low on your hair oil? Reply here and I’ll set a bottle aside for you.' + stop },
      { id: 'birthday', label: 'Birthday wishes', subject: 'Happy birthday from Aligrowth',
        text: 'Happy birthday, ' + n + '! Wishing you a beautiful year ahead, from Aligrowth.' + stop }
    ];
    if (m.interest) list.push({ id: 'interest', label: 'Back in stock', subject: m.interest + ' is back',
      text: 'Hi ' + n + ', it’s Aligrowth. Good news — ' + m.interest + ' is back in stock. Reply here if you’d like me to put one aside for you.' + stop });
    list.push({ id: 'note', label: 'A short note', subject: 'A note from Aligrowth', text: 'Hi ' + n + ', it’s Aligrowth. ' });
    return list;
  }
  function openMemberMessage(m, trigger) {
    const templateId = memberBirthday(m) ? 'birthday' : memberDue(m) ? 'restock' : m.interest ? 'interest' : 'note';
    openSheet('Message', 'member', body => composeMessage(body, {
      to: { name: m.name, phone: m.phone, email: m.email },
      channel: m.contact_method,
      templates: memberTemplates(m),
      templateId,
      lead: m.name + ' chose ' + (VIA[m.contact_method] || m.contact_method) + '.',
      warning: m.consent ? null : 'This member hasn’t agreed to marketing messages. Only send something they asked for.',
      onOpen: async st => {
        setStatus(st, 'Opened your app. Marking ' + firstName(m.name) + ' as messaged today…', 'busy');
        try {
          const data = await must(state.client.from('club_members').update({ last_messaged_at: new Date().toISOString() }).eq('id', m.id).select());
          if (!data || !data.length) throw refused();
          replaceMember(data[0], 'Marked as messaged today ✓');
          setStatus(st, 'Marked as messaged today ✓' + (PREVIEW ? ' (Preview — not really saved.)' : ''), 'ok');
        } catch (err) {
          setStatus(st, 'Your app opened, but “last messaged” wasn’t updated. ' + friendly(err), 'error');
        }
      }
    }), trigger);
  }
  function replaceMember(fresh, msg) {
    const i = state.club.findIndex(x => x.id === fresh.id);
    if (i >= 0) state.club[i] = fresh;
    const old = $('#club-list [data-id="' + CSS.escape(fresh.id) + '"]');
    if (old) old.replaceWith(memberCard(fresh, msg));
    renderClubChips();
  }
  function openRemoveConfirm(m, trigger, slot, status) {
    if ($('.confirm', slot)) return $('.confirm button', slot).focus();
    const qid = uid('q');
    const yes = h('button', { type: 'button', class: 'btn btn-sm btn-danger' }, 'Yes, remove');
    const back = h('button', { type: 'button', class: 'btn btn-sm btn-ghost' }, 'Keep');
    const box = h('div', { class: 'confirm', role: 'group', 'aria-labelledby': qid },
      h('p', { class: 'confirm-q', id: qid }, 'Remove ' + m.name + ' from the club? Use this when someone asks to STOP. Their details are deleted and this can’t be undone.'),
      h('div', { class: 'btn-row' }, yes, back));
    const close = () => { box.remove(); trigger.setAttribute('aria-expanded', 'false'); trigger.focus(); };
    back.addEventListener('click', close);
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
    yes.addEventListener('click', async () => {
      yes.disabled = back.disabled = true;
      setStatus(status, 'Removing…', 'busy');
      try {
        const data = await must(state.client.from('club_members').delete().eq('id', m.id).select());
        if (!data || !data.length) throw refused();
        state.club = state.club.filter(x => x.id !== m.id);
        const card = $('#club-list [data-id="' + CSS.escape(m.id) + '"]');
        const next = card && (card.nextElementSibling || card.previousElementSibling);
        renderClub();
        const msg = m.name + ' was removed from the club ✓' + (PREVIEW ? ' (Preview — not really saved.)' : '');
        toast(msg);
        announce(msg);
        const target = next && $('#club-list [data-id="' + CSS.escape(next.dataset.id || '') + '"] .member-name');
        if (target) { target.setAttribute('tabindex', '-1'); target.focus(); } else $('#club-search').focus();
        loadStats().catch(() => {});
      } catch (err) {
        yes.disabled = back.disabled = false;
        setStatus(status, 'Not removed. ' + friendly(err), 'error');
      }
    });
    slot.appendChild(box);
    trigger.setAttribute('aria-expanded', 'true');
    back.focus();
  }
  function exportClubCsv() {
    const rows = visibleMembers();
    if (!rows.length) { toast('There are no members to export.'); return; }
    const head = ['Name', 'Contact method', 'Email', 'Phone', 'Birthday day', 'Birthday month', 'Consent', 'Consent date',
      'Restock reminder', 'Restock weeks', 'Interested in', 'Joined', 'Last messaged'];
    const lines = [head].concat(rows.map(m => [m.name, VIA[m.contact_method] || m.contact_method, m.email, m.phone, m.birthday_day,
      m.birthday_month, m.consent ? 'yes' : 'no', isoDate(m.consent_at), m.restock_reminder ? 'on' : 'off', m.restock_weeks,
      m.interest, isoDate(m.joined_at), isoDate(m.last_messaged_at)]));
    const csv = '﻿' + lines.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = h('a', { href: url, download: 'aligrowth-club-' + isoDate(new Date().toISOString()) + '.csv', hidden: true });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('Exported ' + rows.length + ' ' + plural(rows.length, 'member') + ' ✓');
  }

  /* ================================================================== 13. stats (all numbers from admin_stats()) */
  function tileMoney(n, cur, showZero) {
    if (!Number(n) && !showZero) return '—';
    return [h('span', { class: 'cur' }, cur), (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
  }
  function tile(label, value, sub, cls, extra) {
    return h('div', { class: 'card tile' + (cls ? ' ' + cls : '') },
      h('p', { class: 'sec-label' }, label), h('p', { class: 'tile-value' }, value), sub && h('p', { class: 'muted small' }, sub), extra);
  }
  function compareLine(tm, lm, cur) {
    if (!lm.orders && !tm.orders) return 'No paid orders last month either.';
    if (!lm.orders) return 'No paid orders last month.';
    const diff = Number(tm.money) - Number(lm.money);
    const word = diff > 0 ? 'Up from' : diff < 0 ? 'Down from' : 'Same as';
    return word + ' ' + money(lm.money, cur) + ' (' + lm.orders + ' ' + plural(lm.orders, 'order') + ') last month.';
  }
  function lastSixMonths() {
    const now = new Date();
    const out = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({ key: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'),
        label: d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }), current: i === 0 });
    }
    return out;
  }
  function barList(rows, labelOf, valueOf, textOf, currentOf) {
    const max = Math.max.apply(null, rows.map(valueOf).concat([0]));
    return h('ul', { class: 'bars' }, rows.map(r => {
      const v = valueOf(r);
      const pct = max > 0 ? Math.max(v > 0 ? 1.5 : 0, v / max * 100) : 0;
      const fill = h('span', { class: 'bar-fill' });
      fill.style.width = pct.toFixed(1) + '%';
      return h('li', { class: 'bar-row' + (currentOf && currentOf(r) ? ' is-current' : ''), title: labelOf(r) + ': ' + textOf(r) },
        h('span', { class: 'bar-label' }, labelOf(r)),
        h('span', { class: 'bar-track', 'aria-hidden': 'true' }, fill),
        h('span', { class: 'bar-value' }, textOf(r)));
    }));
  }
  function renderStats() {
    const box = $('#stats-body');
    box.textContent = '';
    if (state.statsError && !state.stats) { box.appendChild(errorBox('Couldn’t load the numbers. ' + state.statsError, () => loadStats().catch(() => {}))); return; }
    const s = state.stats;
    if (!s) { box.appendChild(loadingLine('Loading…')); return; }
    const cur = s.currency || currency();
    const tm = s.this_month || { orders: 0, money: 0 };
    const lm = s.last_month || { orders: 0, money: 0 };
    const toCheck = Number(s.to_check) || 0;
    const checkBtn = toCheck ? h('button', { type: 'button', class: 'btn btn-sm btn-dark tile-btn', onclick: () => {
      state.orderFilter = 'payment_to_check'; state.orderQuery = ''; $('#orders-search').value = ''; state.orderShown = PAGE;
      selectTab('orders'); renderOrders();
      const t = $('#panel-orders h1'); t.setAttribute('tabindex', '-1'); t.focus();
    } }, 'Check now') : null;

    const tiles = h('div', { class: 'tiles' },
      tile('This month', tileMoney(tm.money, cur, true), tm.orders + ' paid ' + plural(tm.orders, 'order') + '. ' + compareLine(tm, lm, cur), 'tile-wide'),
      tile('Payments to check', String(toCheck), toCheck ? 'Waiting for you to confirm' : 'All caught up', toCheck ? 'tile-alert' : '', checkBtn),
      tile('Average order', tileMoney(s.average_order, cur), Number(s.average_order) ? 'Across all paid orders' : 'No paid orders yet'),
      tile('Repeat customers', String(s.repeat_customers || 0), 'Ordered and paid more than once'),
      tile('Club members', String(s.club_members || 0), 'People in the club'));

    const months = lastSixMonths();
    const map = {};
    (s.by_month || []).forEach(m => { map[m.month] = m; });
    const rows = months.map(m => Object.assign({ label: m.label, current: m.current }, map[m.key] || { orders: 0, money: 0 }));
    const anyMonth = rows.some(r => Number(r.money) > 0);
    const monthsCard = h('section', { class: 'card chart', 'aria-labelledby': 'chart-months' },
      h('h2', { class: 'block-title', id: 'chart-months' }, 'Money by ', h('em', null, 'month')),
      h('p', { class: 'muted small' }, 'Paid orders over the last six months.'),
      anyMonth
        ? barList(rows, r => r.label, r => Number(r.money) || 0, r => money(r.money, cur) + ' · ' + (r.orders || 0) + ' ' + plural(r.orders || 0, 'order'), r => r.current)
        : emptyBox('No paid orders yet.', 'This fills in as payments are confirmed.'));

    const best = s.best_sellers || [];
    const bestCard = h('section', { class: 'card chart', 'aria-labelledby': 'chart-best' },
      h('h2', { class: 'block-title', id: 'chart-best' }, 'Best ', h('em', null, 'sellers')),
      h('p', { class: 'muted small' }, 'Bottles sold in paid orders, all time.'),
      best.length
        ? barList(best, r => r.name, r => Number(r.qty) || 0, r => r.qty + ' sold · ' + money(r.money, cur))
        : emptyBox('No paid orders yet.', 'Your best sellers will show here.'));

    add(box, [tiles, monthsCard, bestCard]);
    if (state.statsError) box.appendChild(h('p', { class: 'save-status', 'data-kind': 'error' }, 'These numbers may be out of date: ' + state.statsError));
  }

  /* ================================================================== 14. form helpers */
  function field(o) {
    const id = uid('f');
    let input;
    if (o.textarea) input = h('textarea', Object.assign({ id, rows: o.rows || 3 }, o.attrs));
    else if (o.options) input = h('select', Object.assign({ id }, o.attrs), o.options.map(([v, t]) => h('option', { value: v }, t)));
    else input = h('input', Object.assign({ id, type: o.type || 'text' }, o.attrs));
    input.value = o.value == null ? '' : String(o.value);
    const hint = o.hint ? h('p', { class: 'hint', id: id + '-hint' }, o.hint) : null;
    if (hint) input.setAttribute('aria-describedby', hint.id);
    const wrap = h('div', { class: 'field' + (o.cls ? ' ' + o.cls : '') }, h('label', { for: id }, o.label), input, hint);
    wrap.input = input;
    wrap.hintEl = hint;
    return wrap;
  }
  function switchField(o) {
    const id = uid('s');
    const input = h('input', { type: 'checkbox', id, role: 'switch', checked: !!o.checked });
    const hint = o.hint ? h('p', { class: 'hint', id: id + '-hint' }, o.hint) : null;
    if (hint) input.setAttribute('aria-describedby', hint.id);
    const wrap = h('div', { class: 'switch-field' },
      h('label', { class: 'switch', for: id }, input,
        h('span', { class: 'switch-track', 'aria-hidden': 'true' }, h('span', { class: 'switch-thumb' })),
        h('span', { class: 'switch-text' }, o.label)),
      hint);
    wrap.input = input;
    return wrap;
  }
  function passwordField(label, autocomplete) {
    const f = field({ label, type: 'password', attrs: { autocomplete, autocapitalize: 'none', spellcheck: 'false' } });
    const btn = h('button', { type: 'button', class: 'eye', 'aria-label': 'Show password', 'aria-pressed': 'false' }, icon('eyeOff'));
    const wrapIn = h('div', { class: 'pw-wrap' });
    f.input.replaceWith(wrapIn);
    wrapIn.appendChild(f.input);
    wrapIn.appendChild(btn);
    wireEye(btn, f.input);
    return f;
  }
  function checker() {
    const errs = [];
    const bad = (input, msg) => { input.setAttribute('aria-invalid', 'true'); errs.push({ input, msg }); };
    const ok = input => input.removeAttribute('aria-invalid');
    return {
      text(input, o) {
        o = o || {};
        ok(input);
        const v = input.value.trim();
        if (!v) { if (o.required) bad(input, 'Please fill in ' + (o.label || 'this field') + '.'); return null; }
        if (o.max && v.length > o.max) { bad(input, cap(o.label || 'this') + ' is too long — ' + o.max + ' characters at most.'); return null; }
        return v;
      },
      number(input, o) {
        ok(input);
        const raw = input.value.trim().replace(/,/g, '');
        if (!raw) { if (o.required) bad(input, 'Please fill in ' + o.label.toLowerCase() + '.'); return null; }
        if (!/^-?\d+(\.\d+)?$/.test(raw)) { bad(input, o.label + ' must be a number' + (o.int ? ' without decimals' : '') + ', e.g. ' + (o.int ? '10' : '1500') + '.'); return null; }
        const n = Number(raw);
        if (o.int && !Number.isInteger(n)) { bad(input, o.label + ' must be a whole number.'); return null; }
        if (o.min != null && n < o.min) { bad(input, o.label + ' can’t be less than ' + o.min + '.'); return null; }
        if (o.max != null && n > o.max) { bad(input, o.label + ' can’t be more than ' + o.max + '.'); return null; }
        return o.int ? n : Math.round(n * 100) / 100;
      },
      check(input, cond, msg) { if (!cond) bad(input, msg); return cond; },
      assert() {
        if (!errs.length) return;
        errs[0].input.focus();
        const more = errs.length - 1;
        const e = new Error(errs[0].msg);
        e.userMessage = errs[0].msg + (more ? ' (' + more + ' more ' + (more === 1 ? 'field needs' : 'fields need') + ' a look.)' : '');
        throw e;
      }
    };
  }
  function saveRow(label) {
    const btn = h('button', { type: 'submit', class: 'btn btn-dark' }, label || 'Save');
    const st = h('p', { class: 'save-status', role: 'status', 'aria-live': 'polite' });
    return { row: h('div', { class: 'save-row' }, btn, st), btn, st };
  }
  // prepare() checks the fields (throws a plain-English message) and returns the async save job.
  async function runSave(sr, key, prepare) {
    if (sr.btn.disabled) return;
    let job;
    try { job = prepare(); } catch (err) { setStatus(sr.st, friendly(err), 'error'); return; }
    sr.btn.disabled = true;
    sr.btn.setAttribute('aria-busy', 'true');
    setStatus(sr.st, 'Saving…', 'busy');
    try {
      const msg = await job();
      if (key) state.dirty.delete(key);
      setStatus(sr.st, (msg || 'Saved ✓') + (PREVIEW ? ' (Preview — not really saved.)' : ''), 'ok');
    } catch (err) {
      setStatus(sr.st, err && err.userMessage ? err.userMessage : 'Not saved. ' + friendly(err), 'error');
    } finally {
      sr.btn.disabled = false;
      sr.btn.removeAttribute('aria-busy');
    }
  }
  function trackDirty(el, key) {
    const mark = () => state.dirty.add(key);
    el.addEventListener('input', mark);
    el.addEventListener('change', mark);
  }
  function block(o) {
    const id = 'blk-' + o.key;
    const el = h('section', { class: 'card block', 'aria-labelledby': id, 'data-block': o.key },
      h('h2', { class: 'block-title', id }, o.title + ' ', h('em', null, o.accent)),
      o.intro && h('p', { class: 'muted block-intro' }, o.intro));
    add(el, o.content);
    if (o.track !== false) trackDirty(el, o.key);
    return el;
  }

  async function saveSettings(patch) {
    const data = await must(state.client.from('settings').update(Object.assign({}, patch, { updated_at: new Date().toISOString() })).eq('id', 1).select());
    if (!data || !data.length) throw refused();
    state.settings = data[0];
    return data[0];
  }
  async function saveProduct(id, patch) {
    const data = await must(state.client.from('products').update(Object.assign({}, patch, { updated_at: new Date().toISOString() })).eq('id', id).select());
    if (!data || !data.length) throw refused();
    const i = state.products.findIndex(p => p.id === id);
    if (i >= 0) state.products[i] = data[0];
    return data[0];
  }
  async function insertProduct(row) {
    const data = await must(state.client.from('products').insert(row).select());
    if (!data || !data.length) throw refused();
    state.products.push(data[0]);
    return data[0];
  }

  /* ================================================================== 15. settings blocks */
  const isLowStock = p => p.stock_qty != null && p.low_stock_alert != null && Number(p.stock_qty) <= Number(p.low_stock_alert);

  function renderNotices() {
    const box = $('#orders-notices');
    box.textContent = '';
    if (!state.entered) return;
    const goSettings = () => { selectTab('settings'); const t = $('#panel-settings h1'); t.setAttribute('tabindex', '-1'); t.focus(); };
    if (state.settings && !state.settings.shop_open) {
      box.appendChild(h('div', { class: 'notice' }, h('p', null, 'Your shop is paused — customers can’t place orders.'),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: goSettings }, 'Open the shop')));
    }
    const low = state.products.filter(p => p.active && isLowStock(p));
    if (low.length) {
      box.appendChild(h('div', { class: 'notice' }, h('p', null, 'Low stock: ' + low.map(p => p.name + ' (' + p.stock_qty + ' left)').join(', ') + '.'),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: goSettings }, 'Update stock')));
    }
  }

  function buildShopBlock() {
    const s = state.settings;
    const sw = switchField({ label: 'The shop is open for orders', checked: s.shop_open });
    const msg = field({ label: 'Message while paused', textarea: true, rows: 2, value: s.paused_message || '',
      attrs: { maxlength: 300, placeholder: 'Orders are paused until …' }, hint: 'Customers see this instead of the order button while the shop is paused.' });
    const line = h('p', { class: 'state-line' });
    const sync = () => { line.textContent = sw.input.checked ? 'Customers can order right now.' : 'Paused — customers can look around but can’t order.'; };
    sw.input.addEventListener('change', () => {
      if (!sw.input.checked && !msg.input.value.trim()) msg.input.value = 'Orders are paused until ';
      sync();
    });
    sync();
    const sr = saveRow('Save');
    const form = h('form', { class: 'form', novalidate: true }, sw, line, msg, sr.row);
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, 'shop', () => {
        const c = checker();
        const open = sw.input.checked;
        const text = c.text(msg.input, { label: 'the paused message', max: 300 });
        if (!open && text) c.check(msg.input, !/until\s*(…|\.\.\.)?$/i.test(text), 'Please finish the message — for example “Orders are paused until 5 January.”');
        c.assert();
        return async () => {
          await saveSettings({ shop_open: open, paused_message: text });
          renderNotices();
          return open ? 'Saved ✓ — the shop is open.' : 'Saved ✓ — the shop is paused.';
        };
      });
    });
    return block({ key: 'shop', title: 'Open or', accent: 'paused', intro: 'Pause the shop when you’re away or restocking.', content: form });
  }

  function productSummary(p) {
    return h('summary', null,
      h('span', { class: 'prod-sum' },
        h('span', { class: 'prod-name' }, p.name || p.id),
        h('span', { class: 'muted small' }, [p.size, p.price != null ? money(p.price) : 'No price yet',
          p.stock_qty != null ? p.stock_qty + ' in stock' : null].filter(Boolean).join(' · '))),
      h('span', { class: 'chip-row' },
        !p.active && chip('Hidden', 'quiet'),
        !p.in_stock && chip('Sold out', 'closed'),
        isLowStock(p) && chip('Low stock', 'problem')));
  }
  function productItem(p, open) {
    const key = 'product:' + p.id;
    const det = h('details', { class: 'prod', 'data-id': p.id, open: !!open });
    let summary = productSummary(p);
    det.appendChild(summary);
    const steps = Array.isArray(p.how_to_use) ? p.how_to_use : [];
    const f = {
      name: field({ label: 'Name', value: p.name, attrs: { maxlength: 120, autocomplete: 'off' } }),
      italic_word: field({ label: 'Word in italics', value: p.italic_word, hint: 'One word from the name, shown in italics in the shop — e.g. “Oil”.', attrs: { maxlength: 40 } }),
      product_type: field({ label: 'Type', value: p.product_type, hint: 'e.g. Hair & scalp oil', attrs: { maxlength: 60 } }),
      size: field({ label: 'Size', value: p.size, hint: 'e.g. 100 ml', attrs: { maxlength: 40 } }),
      price: field({ label: 'Price (' + currency() + ')', value: p.price, attrs: { inputmode: 'decimal', autocomplete: 'off' } }),
      sort: field({ label: 'Position', value: p.sort, hint: 'Lower numbers show first in the shop.', attrs: { inputmode: 'numeric' } }),
      short_desc: field({ label: 'Short description', textarea: true, rows: 2, value: p.short_desc, attrs: { maxlength: 400 } }),
      who_for: field({ label: 'Who it’s for', textarea: true, rows: 2, value: p.who_for, attrs: { maxlength: 800 } }),
      key_ingredients: field({ label: 'Key ingredients', textarea: true, rows: 2, value: p.key_ingredients, attrs: { maxlength: 800 } }),
      inci: field({ label: 'Full ingredients (INCI)', textarea: true, rows: 3, value: p.inci, attrs: { maxlength: 3000 } }),
      s1: field({ label: 'Step 1', value: steps[0], attrs: { maxlength: 300 } }),
      s2: field({ label: 'Step 2', value: steps[1], attrs: { maxlength: 300 } }),
      s3: field({ label: 'Step 3', value: steps[2], attrs: { maxlength: 300 } }),
      warnings: field({ label: 'Warnings', textarea: true, rows: 2, value: p.warnings, attrs: { maxlength: 800 } }),
      stock_qty: field({ label: 'Stock count', value: p.stock_qty, hint: 'Leave empty if you don’t count stock. Each order takes from this number.', attrs: { inputmode: 'numeric' } }),
      low_stock_alert: field({ label: 'Low stock at', value: p.low_stock_alert, hint: 'A “Low stock” note shows when the count is this or lower.', attrs: { inputmode: 'numeric' } }),
      in_stock: switchField({ label: 'In stock', checked: p.in_stock, hint: 'Off shows it as sold out.' }),
      active: switchField({ label: 'Show in the shop', checked: p.active, hint: 'Off hides it from customers.' })
    };
    const sr = saveRow('Save product');
    const form = h('form', { class: 'form', novalidate: true },
      h('p', { class: 'muted small' }, 'Product id: ', h('code', null, p.id), p.is_kit ? ' · a kit' : ''),
      h('div', { class: 'grid-2' }, f.name, f.italic_word, f.product_type, f.size, f.price, f.sort),
      f.short_desc, f.who_for, f.key_ingredients, f.inci,
      h('fieldset', { class: 'steps' }, h('legend', { class: 'sec-label' }, 'How to use'), f.s1, f.s2, f.s3),
      f.warnings,
      h('div', { class: 'grid-2' }, f.stock_qty, f.low_stock_alert),
      h('div', { class: 'switches' }, f.in_stock, f.active),
      sr.row);
    trackDirty(form, key);
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, key, () => {
        const c = checker();
        const patch = {
          name: c.text(f.name.input, { label: 'the name', required: true, max: 120 }),
          italic_word: c.text(f.italic_word.input, { label: 'the italic word', max: 40 }),
          product_type: c.text(f.product_type.input, { label: 'the type', max: 60 }),
          size: c.text(f.size.input, { label: 'the size', max: 40 }),
          price: c.number(f.price.input, { label: 'Price', min: 0, max: 10000000 }),
          sort: c.number(f.sort.input, { label: 'Position', int: true, required: true, min: -100000, max: 100000 }),
          short_desc: c.text(f.short_desc.input, { label: 'the short description', max: 400 }),
          who_for: c.text(f.who_for.input, { label: 'who it’s for', max: 800 }),
          key_ingredients: c.text(f.key_ingredients.input, { label: 'the key ingredients', max: 800 }),
          inci: c.text(f.inci.input, { label: 'the ingredients list', max: 3000 }),
          how_to_use: [f.s1, f.s2, f.s3].map(x => c.text(x.input, { label: 'the step', max: 300 })).filter(Boolean),
          warnings: c.text(f.warnings.input, { label: 'the warnings', max: 800 }),
          stock_qty: c.number(f.stock_qty.input, { label: 'Stock count', int: true, min: 0, max: 1000000 }),
          low_stock_alert: c.number(f.low_stock_alert.input, { label: 'Low stock at', int: true, min: 0, max: 1000000 }),
          in_stock: f.in_stock.input.checked,
          active: f.active.input.checked
        };
        c.assert();
        return async () => {
          const saved = await saveProduct(p.id, patch);
          const ns = productSummary(saved);
          summary.replaceWith(ns);
          summary = ns;
          renderNotices();
          if (saved.active && saved.price == null) return 'Saved ✓ — but it has no price yet, so customers can’t order it.';
          return 'Saved ✓';
        };
      });
    });
    det.appendChild(form);
    return det;
  }
  function addProductForm(list) {
    const det = h('details', { class: 'prod prod-add' },
      h('summary', null, h('span', { class: 'prod-sum' }, h('span', { class: 'prod-name' }, icon('plus'), ' Add a product'))));
    const name = field({ label: 'Name', attrs: { maxlength: 120, autocomplete: 'off' } });
    const pid = field({ label: 'Product id', hint: 'Lowercase letters, numbers and dashes, e.g. travel-oil. Made from the name — it can’t be changed later.',
      attrs: { maxlength: 40, autocapitalize: 'none', spellcheck: 'false', autocomplete: 'off' } });
    const price = field({ label: 'Price (' + currency() + ')', attrs: { inputmode: 'decimal', autocomplete: 'off' } });
    let touched = false;
    name.input.addEventListener('input', () => { if (!touched) pid.input.value = slugify(name.input.value); });
    pid.input.addEventListener('input', () => { touched = pid.input.value !== ''; });
    const sr = saveRow('Add product');
    const form = h('form', { class: 'form', novalidate: true },
      h('p', { class: 'muted small' }, 'New products start hidden from the shop, so you can fill in the details first.'),
      h('div', { class: 'grid-2' }, name, pid, price), sr.row);
    trackDirty(form, 'product:new');
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, 'product:new', () => {
        const c = checker();
        const n = c.text(name.input, { label: 'the name', required: true, max: 120 });
        const id = c.text(pid.input, { label: 'the product id', required: true, max: 40 });
        if (id && c.check(pid.input, /^[a-z0-9-]{2,40}$/.test(id), 'The product id can only use lowercase letters, numbers and dashes (2 to 40 of them).')) {
          c.check(pid.input, !state.products.some(p => p.id === id), 'There’s already a product with the id “' + id + '” — please choose another.');
        }
        const pr = c.number(price.input, { label: 'Price', min: 0, max: 10000000 });
        c.assert();
        return async () => {
          const sort = state.products.reduce((m, p) => Math.max(m, Number(p.sort) || 0), 0) + 10;
          const saved = await insertProduct({ id, name: n, price: pr, active: false, in_stock: true, sort, how_to_use: [] });
          list.appendChild(productItem(saved, true));
          form.reset();
          touched = false;
          return 'Added ✓ — “' + saved.name + '” is hidden from the shop until you switch on “Show in the shop” and save it.';
        };
      });
    });
    det.appendChild(form);
    return det;
  }
  function buildProductsBlock() {
    const old = $('#settings-body [data-block="products"]');
    const openIds = old ? $$('details.prod[open]', old).map(d => d.dataset.id).filter(Boolean) : [];
    const content = [];
    if (state.productsError) content.push(errorBox('Couldn’t load products. ' + state.productsError, () => loadProducts().catch(() => {})));
    const list = h('div', { class: 'prod-list' }, state.products.map(p => productItem(p, openIds.indexOf(p.id) >= 0)));
    if (!state.products.length && !state.productsError) content.push(h('p', { class: 'muted' }, 'No products yet — add your first one below.'));
    content.push(list, addProductForm(list));
    return block({ key: 'products', track: false, title: 'Products &', accent: 'prices', intro: 'Tap a product to edit it. Each product saves on its own.', content });
  }

  function rowsEditor(o) {
    // shared by delivery options and bank accounts: rows you can add, edit and remove before saving
    const list = h('div', { class: 'rows' });
    const empty = h('p', { class: 'muted small' }, o.emptyText);
    const note = h('p', { class: 'save-status', role: 'status', 'aria-live': 'polite' });
    const addBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm' }, icon('plus'), h('span', null, o.addLabel));
    const syncEmpty = () => { empty.hidden = list.children.length > 0; };
    function addRow(data, focus) {
      const row = o.buildRow(data, () => {
        const sib = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        syncEmpty();
        setStatus(note, 'Removed — press “' + o.saveLabel + '” to keep this change.', 'busy');
        const target = sib ? $('input, select', sib) : addBtn;
        target.focus();
        list.dispatchEvent(new Event('change', { bubbles: true }));
      });
      list.appendChild(row);
      syncEmpty();
      if (focus) $('input', row).focus();
    }
    o.rows.forEach(r => addRow(r));
    addBtn.addEventListener('click', () => { addRow(o.blank(), true); setStatus(note, '', ''); list.dispatchEvent(new Event('change', { bubbles: true })); });
    syncEmpty();
    return { list, el: h('div', { class: 'rows-editor' }, list, empty, h('div', { class: 'btn-row' }, addBtn), note) };
  }

  function deliveryRow(d, onRemove) {
    const row = h('fieldset', { class: 'subcard' });
    row.dataset.id = d.id || '';
    const legend = h('legend', null, d.label || 'New delivery option');
    const f = {
      label: field({ label: 'Name customers see', value: d.label, attrs: { maxlength: 80 } }),
      kind: field({ label: 'Type', options: [['delivery', 'Delivery'], ['pickup', 'Pickup'], ['overseas', 'Overseas']], value: d.kind || 'delivery' }),
      fee: field({ label: 'Fee (' + currency() + ')', value: d.fee != null ? d.fee : 0, attrs: { inputmode: 'decimal' } }),
      area: field({ label: 'Area', value: d.area, hint: 'e.g. Kingston & St Andrew', attrs: { maxlength: 120 } }),
      eta: field({ label: 'How long it takes', value: d.eta, hint: 'e.g. 1–2 working days', attrs: { maxlength: 80 } }),
      active: switchField({ label: 'Offer this at checkout', checked: d.active !== false })
    };
    const idLine = h('p', { class: 'muted small id-line' });
    const sync = () => {
      legend.textContent = f.label.input.value.trim() || 'New delivery option';
      const slug = slugify(f.label.input.value) || '…';
      idLine.textContent = row.dataset.id ? 'Saved as “' + row.dataset.id + '” (kept the same so past orders still match).' : 'Will be saved as “' + slug + '”.';
      const overseas = f.kind.input.value === 'overseas';
      f.fee.input.disabled = overseas;
      if (f.fee.hintEl) f.fee.hintEl.hidden = !overseas;
    };
    f.fee.hintEl = h('p', { class: 'hint', id: f.fee.input.id + '-hint' }, 'Overseas shipping isn’t charged at checkout — you quote it separately.');
    f.fee.appendChild(f.fee.hintEl);
    f.fee.input.setAttribute('aria-describedby', f.fee.hintEl.id);
    f.label.input.addEventListener('input', sync);
    f.kind.input.addEventListener('change', sync);
    const rm = h('button', { type: 'button', class: 'btn btn-ghost btn-sm is-danger' }, icon('trash'), h('span', null, 'Remove'));
    rm.setAttribute('aria-label', 'Remove ' + (d.label || 'this delivery option'));
    rm.addEventListener('click', onRemove);
    add(row, [legend, h('div', { class: 'grid-2' }, f.label, f.kind, f.fee, f.area, f.eta), idLine, f.active, h('div', { class: 'btn-row' }, rm)]);
    row._f = f;
    sync();
    return row;
  }
  function buildDeliveryBlock() {
    const ed = rowsEditor({
      rows: (state.settings.delivery_options || []).map(x => Object.assign({}, x)),
      buildRow: deliveryRow, blank: () => ({ kind: 'delivery', fee: 0, active: true }),
      addLabel: 'Add a delivery option', saveLabel: 'Save delivery', emptyText: 'No delivery options — customers can’t check out without one.'
    });
    const sr = saveRow('Save delivery');
    const form = h('form', { class: 'form', novalidate: true }, ed.el, sr.row);
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, 'delivery', () => {
        const c = checker();
        const rows = $$('.subcard', ed.list);
        const used = new Set(rows.map(r => r.dataset.id).filter(Boolean));
        const out = rows.map(r => {
          const f = r._f;
          const kind = f.kind.input.value;
          const label = c.text(f.label.input, { label: 'the option name', required: true, max: 80 });
          const fee = kind === 'overseas' ? 0 : c.number(f.fee.input, { label: 'Fee', min: 0, max: 1000000 });
          return { row: r, data: { id: r.dataset.id || '', label, kind, fee: fee == null ? 0 : fee,
            area: c.text(f.area.input, { label: 'the area', max: 120 }) || '', eta: c.text(f.eta.input, { label: 'the time it takes', max: 80 }) || '',
            active: f.active.input.checked } };
        });
        c.assert();
        out.forEach(x => { if (!x.data.id) x.data.id = uniqueSlug(slugify(x.data.label), used); });
        return async () => {
          await saveSettings({ delivery_options: out.map(x => x.data) });
          out.forEach(x => { x.row.dataset.id = x.data.id; x.row._f.label.input.dispatchEvent(new Event('input')); });
          state.dirty.delete('delivery');
          const live = out.filter(x => x.data.active).length;
          return 'Saved ✓ — ' + live + ' ' + plural(live, 'option') + ' offered at checkout.';
        };
      });
    });
    return block({ key: 'delivery', title: 'Delivery', accent: 'options', intro: 'What customers can choose at checkout. Turn an option off instead of removing it if you might use it again.', content: form });
  }

  function bankRow(b, onRemove) {
    const row = h('fieldset', { class: 'subcard' });
    const legend = h('legend', null, b.bank || 'New bank account');
    const f = {
      bank: field({ label: 'Bank', value: b.bank, attrs: { maxlength: 80 } }),
      account_name: field({ label: 'Account name', value: b.account_name, attrs: { maxlength: 120 } }),
      account_number: field({ label: 'Account number', value: b.account_number, attrs: { maxlength: 40, inputmode: 'text', autocomplete: 'off' } }),
      branch: field({ label: 'Branch', value: b.branch, attrs: { maxlength: 80 } }),
      account_type: field({ label: 'Account type', value: b.account_type, hint: 'e.g. Savings or Chequing', attrs: { maxlength: 40 } }),
      online_url: field({ label: 'Online banking link (optional)', type: 'url', value: b.online_url, hint: 'Starts with https://', attrs: { maxlength: 300, inputmode: 'url', autocapitalize: 'none', spellcheck: 'false' } })
    };
    f.bank.input.addEventListener('input', () => { legend.textContent = f.bank.input.value.trim() || 'New bank account'; });
    const rm = h('button', { type: 'button', class: 'btn btn-ghost btn-sm is-danger' }, icon('trash'), h('span', null, 'Remove'));
    rm.setAttribute('aria-label', 'Remove ' + (b.bank || 'this bank account'));
    rm.addEventListener('click', onRemove);
    add(row, [legend, h('div', { class: 'grid-2' }, f.bank, f.account_name, f.account_number, f.branch, f.account_type, f.online_url), h('div', { class: 'btn-row' }, rm)]);
    row._f = f;
    return row;
  }
  function buildPayBlock() {
    const s = state.settings;
    const cur = currency();
    const ed = rowsEditor({
      rows: (s.bank_accounts || []).map(x => Object.assign({}, x)),
      buildRow: bankRow, blank: () => ({}),
      addLabel: 'Add a bank account', saveLabel: 'Save payment details', emptyText: 'No bank accounts — bank transfer won’t be offered.'
    });
    const paypal = field({ label: 'PayPal.Me name', value: s.paypal_me, hint: 'Just the name after paypal.me/ — leave empty to turn PayPal off.',
      attrs: { maxlength: 60, autocapitalize: 'none', spellcheck: 'false', autocomplete: 'off' } });
    const rate = field({ label: 'How many ' + cur + ' per 1 USD', value: s.usd_rate, hint: 'Used to show PayPal customers the amount in US dollars. PayPal is only offered when both of these are filled in.',
      attrs: { inputmode: 'decimal', autocomplete: 'off' } });
    const sr = saveRow('Save payment details');
    const form = h('form', { class: 'form', novalidate: true },
      h('p', { class: 'sec-label' }, 'Bank transfer'), ed.el,
      h('p', { class: 'sec-label' }, 'PayPal'), h('div', { class: 'grid-2' }, paypal, rate), sr.row);
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, 'pay', () => {
        const c = checker();
        const accounts = $$('.subcard', ed.list).map(r => {
          const f = r._f;
          const url = c.text(f.online_url.input, { label: 'the online banking link', max: 300 });
          if (url) c.check(f.online_url.input, /^https:\/\/[^\s]+\.[^\s]+$/i.test(url), 'The online banking link must start with https://');
          return {
            bank: c.text(f.bank.input, { label: 'the bank name', required: true, max: 80 }) || '',
            account_name: c.text(f.account_name.input, { label: 'the account name', required: true, max: 120 }) || '',
            account_number: c.text(f.account_number.input, { label: 'the account number', required: true, max: 40 }) || '',
            branch: c.text(f.branch.input, { label: 'the branch', max: 80 }) || '',
            account_type: c.text(f.account_type.input, { label: 'the account type', max: 40 }) || '',
            online_url: url || ''
          };
        });
        let pp = c.text(paypal.input, { label: 'the PayPal.Me name', max: 60 });
        if (pp) {
          pp = pp.replace(/^https?:\/\/(www\.)?paypal\.me\//i, '').replace(/^paypal\.me\//i, '').replace(/^@/, '').replace(/\/+$/, '');
          c.check(paypal.input, /^[A-Za-z0-9]{1,40}$/.test(pp), 'The PayPal.Me name can only use letters and numbers — e.g. AligrowthJA.');
        }
        const r = c.number(rate.input, { label: 'The USD rate', min: 0.0001, max: 100000 });
        c.assert();
        return async () => {
          await saveSettings({ bank_accounts: accounts, paypal_me: pp || null, usd_rate: r });
          paypal.input.value = pp || '';
          const payPalOn = !!(pp && r);
          return 'Saved ✓ — ' + accounts.length + ' bank ' + plural(accounts.length, 'account') + '; PayPal is ' + (payPalOn ? 'on' : 'off') + '.';
        };
      });
    });
    return block({ key: 'pay', title: 'How customers', accent: 'pay', intro: 'Shown to customers after they place an order.', content: form });
  }

  function buildBasicsBlock() {
    const s = state.settings;
    const cur = field({ label: 'Currency', value: s.currency, hint: 'Three letters, e.g. JMD. Changing it doesn’t convert your prices.',
      attrs: { maxlength: 3, autocapitalize: 'characters', spellcheck: 'false', autocomplete: 'off' } });
    const max = field({ label: 'Most of one product per order', value: s.max_qty, hint: 'Between 1 and 99.', attrs: { inputmode: 'numeric' } });
    const sr = saveRow('Save');
    const form = h('form', { class: 'form', novalidate: true }, h('div', { class: 'grid-2' }, cur, max), sr.row);
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, 'basics', () => {
        const c = checker();
        const code = (c.text(cur.input, { label: 'the currency', required: true, max: 3 }) || '').toUpperCase();
        if (code) c.check(cur.input, /^[A-Z]{3}$/.test(code), 'The currency must be three letters, e.g. JMD.');
        const q = c.number(max.input, { label: 'The most per order', int: true, required: true, min: 1, max: 99 });
        c.assert();
        return async () => {
          const changed = code !== state.settings.currency;
          await saveSettings({ currency: code, max_qty: q });
          cur.input.value = code;
          if (changed) { renderSettings({ except: ['basics'] }); loadStats().catch(() => {}); }
          return 'Saved ✓';
        };
      });
    });
    return block({ key: 'basics', title: 'Currency &', accent: 'limits', content: form });
  }

  function buildAlertsBlock() {
    const s = state.settings;
    const sw = switchField({ label: 'Email me about new orders and payments', checked: s.alert_email_enabled });
    const em = field({ label: 'Send alerts to', type: 'email', value: s.alert_email,
      attrs: { maxlength: 160, autocomplete: 'email', inputmode: 'email', autocapitalize: 'none', spellcheck: 'false' } });
    const recent = h('div', { class: 'recent' }, h('p', { class: 'sec-label' }, 'Latest alerts'),
      state.alertsError ? h('p', { class: 'muted small' }, 'Couldn’t load the alert log. ' + state.alertsError)
        : !state.alerts.length ? h('p', { class: 'muted small' }, 'No alerts yet.')
        : h('ul', { class: 'alert-list' }, state.alerts.map(a => h('li', null,
            h('span', null, (a.kind === 'payment_sent' ? 'Payment sent' : 'New order') + (a.order_ref ? ' · ' + a.order_ref : '')),
            h('span', { class: 'muted small' }, dateTime(a.at) + ' — ' + (a.ok ? 'emailed ✓' : 'not sent: ' + (a.detail || 'unknown reason')))))),
      h('p', { class: 'hint' }, 'If alerts say “not sent”, the owner-alert email function isn’t set up yet (see the README).'));
    const sr = saveRow('Save');
    const form = h('form', { class: 'form', novalidate: true }, sw, em, sr.row, recent);
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, 'alerts', () => {
        const c = checker();
        const on = sw.input.checked;
        const addr = c.text(em.input, { label: 'the email address', required: on, max: 160 });
        if (addr) c.check(em.input, /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(addr), 'That email address doesn’t look right.');
        c.assert();
        return async () => {
          await saveSettings({ alert_email_enabled: on, alert_email: addr ? addr.toLowerCase() : null });
          return on ? 'Saved ✓ — alerts go to ' + addr.toLowerCase() + '.' : 'Saved ✓ — email alerts are off.';
        };
      });
    });
    return block({ key: 'alerts', title: 'Email', accent: 'alerts', intro: 'A private email to you when an order comes in or a customer says they’ve paid. Customers are never emailed from here.', content: form });
  }

  function buildPasswordBlock() {
    const p1 = passwordField('New password', 'new-password');
    const p2 = passwordField('Type it again', 'new-password');
    const sr = saveRow('Change password');
    const form = h('form', { class: 'form', novalidate: true }, h('p', { class: 'hint' }, 'At least 8 characters.'), h('div', { class: 'grid-2' }, p1, p2), sr.row);
    form.addEventListener('submit', e => {
      e.preventDefault();
      runSave(sr, null, () => {
        const c = checker();
        c.check(p1.input, p1.input.value.length >= 8, 'Please use at least 8 characters.');
        if (p1.input.value.length >= 8) c.check(p2.input, p1.input.value === p2.input.value, 'The two passwords don’t match.');
        c.assert();
        return async () => {
          const res = await state.client.auth.updateUser({ password: p1.input.value });
          if (res.error) { const err = new Error(res.error.message); err.userMessage = 'Not changed. ' + authMessage(res.error); throw err; }
          p1.input.value = '';
          p2.input.value = '';
          return 'Password changed ✓';
        };
      });
    });
    return block({ key: 'password', track: false, title: 'Change', accent: 'password', content: form });
  }

  const BLOCKS = { shop: buildShopBlock, products: buildProductsBlock, delivery: buildDeliveryBlock, pay: buildPayBlock,
    basics: buildBasicsBlock, alerts: buildAlertsBlock, password: buildPasswordBlock };
  function isDirty(key) {
    if (key === 'products') return Array.from(state.dirty).some(k => k.indexOf('product:') === 0);
    return state.dirty.has(key);
  }
  function renderSettings(opts) {
    opts = opts || {};
    const root = $('#settings-body');
    if (!state.entered) return;
    if (!state.settings) {
      root.textContent = '';
      root.appendChild(state.settingsError
        ? errorBox('Couldn’t load your settings. ' + state.settingsError, () => loadSettings().catch(() => {}))
        : loadingLine('Loading settings…'));
      return;
    }
    if (!$('[data-block]', root)) { root.textContent = ''; opts = {}; } // first time: build every block, in order
    Object.keys(BLOCKS).forEach(key => {
      if (opts.only && opts.only.indexOf(key) < 0) return;
      if (opts.except && opts.except.indexOf(key) >= 0) return;
      const old = $('[data-block="' + key + '"]', root);
      if (old && (key === 'password' || isDirty(key))) return; // never throw away unsaved typing
      const el = BLOCKS[key]();
      if (old) old.replaceWith(el); else root.appendChild(el);
    });
  }

  /* ================================================================== 16. wiring & start */
  function debounce(fn, ms) {
    let t = null;
    return function () { clearTimeout(t); const args = arguments; t = setTimeout(() => fn.apply(null, args), ms); };
  }
  function wireStatic() {
    $('#form-signin').addEventListener('submit', onSignIn);
    $('#form-forgot').addEventListener('submit', onForgot);
    $('#form-recovery').addEventListener('submit', onRecovery);
    $$('[data-eye]').forEach(b => wireEye(b, document.getElementById(b.dataset.eye)));
    $('#btn-forgot').addEventListener('click', () => {
      $('#fp-email').value = $('#si-email').value.trim();
      setStatus($('#fp-status'), '', '');
      $('#forgot-preview').hidden = true;
      showScreen('forgot');
    });
    $('#btn-back-signin').addEventListener('click', () => showScreen('signin'));
    $('#btn-preview-recovery').addEventListener('click', () => { state.client.auth._openRecoveryLink(); });
    const leave = async () => {
      try { await state.client.auth.signOut({ scope: 'local' }); } catch (e) { /* ignore */ }
      afterSignOut();
    };
    $('#btn-notowner-signout').addEventListener('click', leave);
    $('#btn-problem-signout').addEventListener('click', leave);
    $('#btn-refresh').addEventListener('click', refresh);
    $('#btn-signout').addEventListener('click', signOut);

    TABS.forEach(t => $('#tab-' + t).addEventListener('click', () => selectTab(t)));
    $('#tablist').addEventListener('keydown', e => {
      const i = TABS.indexOf(state.tab);
      let n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
      else if (e.key === 'ArrowLeft') n = (i + TABS.length - 1) % TABS.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = TABS.length - 1;
      if (n == null) return;
      e.preventDefault();
      selectTab(TABS[n], true);
    });

    $('#orders-search').addEventListener('input', debounce(e => {
      state.orderQuery = e.target.value;
      state.orderShown = PAGE;
      renderOrders();
    }, 150));
    $('#club-search').addEventListener('input', debounce(e => {
      state.clubQuery = e.target.value;
      renderClub();
    }, 150));
    $('#btn-export').addEventListener('click', exportClubCsv);

    const dlg = $('#sheet');
    dlg.addEventListener('close', onSheetClosed);
    dlg.addEventListener('click', e => { if (e.target === dlg) closeSheet(); }); // tap on the dimmed backdrop
    $('#sheet-close').addEventListener('click', closeSheet);

    window.addEventListener('beforeunload', e => {
      if (state.dirty.size) { e.preventDefault(); e.returnValue = ''; }
    });
  }

  async function boot() {
    wireStatic();
    if (PREVIEW) {
      document.body.classList.add('is-preview');
      $('#preview-banner').hidden = false;
      $('#signin-preview-hint').hidden = false;
    }
    try { const t = sessionStorage.getItem('aligrowth-owner-tab'); if (TABS.indexOf(t) >= 0) state.tab = t; } catch (e) { /* ignore */ }

    const url = String(CFG.SUPABASE_URL || '').trim();
    const key = String(CFG.SUPABASE_ANON_KEY || '').trim();
    if (!PREVIEW && (!url || !key)) { showScreen('setup'); return; }

    if (PREVIEW) {
      state.client = createMockClient();
    } else {
      if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        showProblem('The dashboard couldn’t load its database helper (assets/js/supabase-2.45.4.js). Check that the file was uploaded with the site, then reload.', () => location.reload(), false);
        return;
      }
      try {
        state.client = window.supabase.createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      } catch (err) {
        showProblem('The Supabase address in assets/js/config.js doesn’t look right (' + (err && err.message ? err.message : 'unknown error') + ').', null, false);
        return;
      }
    }

    // Don't call other Supabase methods inside this callback (supabase-js can deadlock) — defer instead.
    state.client.auth.onAuthStateChange(event => {
      setTimeout(() => {
        if (event === 'PASSWORD_RECOVERY') {
          recoveryMode = true;
          setStatus($('#rp-status'), '', '');
          showScreen('recovery');
        } else if (event === 'SIGNED_OUT' && ['signin', 'forgot', 'setup', 'recovery'].indexOf(state.screen) < 0) {
          afterSignOut('You’ve been signed out. Please sign in again.');
        }
      }, 0);
    });

    let session = null;
    try { const res = await state.client.auth.getSession(); session = res && res.data ? res.data.session : null; } catch (e) { session = null; }

    if (LINK_ERROR) {
      cleanUrl();
      showScreen('forgot');
      setStatus($('#fp-status'), /expired|invalid/i.test(LINK_ERROR)
        ? 'That reset link has expired or was already used. Enter your email to get a new one.'
        : 'That link didn’t work (' + LINK_ERROR + '). Enter your email to get a new one.', 'error');
      return;
    }
    if (recoveryMode) {
      if (PREVIEW) state.client.auth._openRecoveryLink();
      showScreen('recovery');
      return;
    }
    if (session) { await enterDashboard(); return; }
    showScreen('signin');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
