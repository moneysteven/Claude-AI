// Staff app behaviours: day/evening, search (⌘K) with quick actions, the clock-out sheet,
// confirmations for things that can't be undone, field checks as you go, tick-every-item forms,
// quick filters, chart tooltips and keyboard shortcuts. Everything still works without it.
(function () {
  var d = document, html = d.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var local = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  // the orders board reads these (no spring any more: short, plain easing)
  window.__glass = { reduce: reduce, SPRING: 'ease-out', SPRING_MS: 200 };

  // ---- light / dark, saved per person on this device
  var toggle = d.querySelector('[data-mode-toggle]');
  if (toggle) {
    var key = html.getAttribute('data-mode-key');
    var label = function () { toggle.setAttribute('aria-label', html.getAttribute('data-mode') === 'evening' ? 'Switch to the light look' : 'Switch to the dark look'); };
    label();
    toggle.addEventListener('click', function () {
      var next = html.getAttribute('data-mode') === 'evening' ? 'day' : 'evening';
      html.setAttribute('data-mode', next);
      local.set(key, next);
      label();
    });
  }

  // ---- confirm before anything that can't be undone: <form data-confirm="What happens">
  var confirmBox = d.getElementById('confirm');
  d.addEventListener('submit', function (e) {
    var form = e.target;
    var msg = form.getAttribute('data-confirm');
    if (!msg || form.__confirmed || !confirmBox || !confirmBox.showModal) return;
    if (!form.checkValidity()) return; // the browser shows what's missing first
    e.preventDefault();
    confirmBox.querySelector('#confirm-h').textContent = form.getAttribute('data-confirm-title') || 'Are you sure?';
    confirmBox.querySelector('#confirm-p').textContent = msg;
    var ok = confirmBox.querySelector('[data-confirm-ok]');
    ok.textContent = form.getAttribute('data-confirm-ok') || 'Yes, go ahead';
    ok.className = 'btn ' + (form.hasAttribute('data-confirm-safe') ? '' : 'btn--danger-solid');
    var submitter = e.submitter || null;
    confirmBox.returnValue = '';
    confirmBox.showModal();
    confirmBox.querySelector('[data-confirm-cancel]').focus();
    confirmBox.addEventListener('close', function done() {
      confirmBox.removeEventListener('close', done);
      if (confirmBox.returnValue !== 'ok') { if (submitter) submitter.focus(); return; }
      form.__confirmed = true;
      if (form.requestSubmit) form.requestSubmit(submitter && submitter.form === form ? submitter : undefined); else form.submit();
    });
  }, true);

  // ---- field checks: a clear message under the field once someone has left it
  function messageFor(el) {
    var v = el.validity;
    var name = (el.labels && el.labels[0] ? el.labels[0].firstChild.textContent : 'This field').trim().replace(/\s*\(.*$/, '');
    if (v.valueMissing) return el.type === 'checkbox' ? 'Tick this to go on.' : 'Enter ' + name.toLowerCase() + '.';
    if (v.typeMismatch && el.type === 'email') return 'Enter an email address like name@example.com.';
    if (v.tooShort) return 'Use at least ' + el.minLength + ' characters.';
    if (v.rangeUnderflow) return 'The smallest allowed is ' + el.min + '.';
    if (v.rangeOverflow) return 'The largest allowed is ' + el.max + '.';
    if (v.stepMismatch) return 'Use a whole number.';
    if (v.patternMismatch) return el.getAttribute('data-pattern-msg') || 'Check the format.';
    if (v.badInput) return 'Enter a number.';
    return el.validationMessage;
  }
  function showError(el) {
    var field = el.closest('.field');
    if (!field || el.type === 'hidden') return;
    var err = field.querySelector('.field__error');
    if (!err) {
      err = d.createElement('p');
      err.className = 'field__error';
      err.id = (el.id || 'f' + Math.random().toString(36).slice(2)) + '-err';
      field.appendChild(err);
    }
    var bad = !el.validity.valid;
    field.classList.toggle('is-invalid', bad);
    err.textContent = bad ? messageFor(el) : '';
    if (bad) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', ((el.getAttribute('aria-describedby') || '').replace(err.id, '') + ' ' + err.id).trim()); }
    else el.removeAttribute('aria-invalid');
  }
  d.addEventListener('blur', function (e) {
    var el = e.target;
    if (el.matches && el.matches('.field input, .field select, .field textarea') && (el.value || el.required)) showError(el);
  }, true);
  d.addEventListener('input', function (e) { var f = e.target.closest && e.target.closest('.field.is-invalid'); if (f) showError(e.target); });
  d.addEventListener('invalid', function (e) {
    var el = e.target;
    showError(el);
    // move to the first problem only once per submit
    var form = el.form;
    if (form && !form.__focusedErr) { form.__focusedErr = true; setTimeout(function () { form.__focusedErr = false; }, 0); el.focus(); }
  }, true);
  d.querySelectorAll('form[data-validate]').forEach(function (f) { f.setAttribute('novalidate', ''); f.addEventListener('submit', function (e) { if (!f.checkValidity()) { e.preventDefault(); e.stopImmediatePropagation(); Array.prototype.forEach.call(f.elements, function (el) { if (el.willValidate && !el.validity.valid) showError(el); }); var first = f.querySelector(':invalid'); if (first) first.focus(); } }, true); });

  // ---- one press only: a submit button can't be pressed twice while the page loads
  d.addEventListener('submit', function (e) {
    var form = e.target;
    if (e.defaultPrevented || form.method === 'get' || form.hasAttribute('data-count')) return;
    var b = e.submitter || form.querySelector('button[type=submit], button:not([type])');
    if (b && !b.hasAttribute('data-keep')) setTimeout(function () { b.disabled = true; b.setAttribute('aria-busy', 'true'); }, 0);
  });

  // ---- forms where every box must be ticked: show progress, never allow a half-checked submit
  function wireTicks(root) {
    (root || d).querySelectorAll('form[data-allticks]').forEach(function (form) {
      if (form.__ticks) return;
      form.__ticks = true;
      var boxes = form.querySelectorAll('input[type=checkbox][required]');
      var out = form.querySelector('[data-tickcount]');
      var btn = form.querySelector('button[type=submit]');
      var locked = btn && btn.disabled;
      function update() {
        var done = 0;
        boxes.forEach(function (b) { if (b.checked) done++; });
        if (out) out.textContent = done === boxes.length ? 'All ' + boxes.length + ' ticked.' : done + ' of ' + boxes.length + ' ticked';
        if (btn && !locked) btn.setAttribute('aria-disabled', done === boxes.length ? 'false' : 'true');
      }
      form.addEventListener('change', update);
      form.addEventListener('submit', function (e) {
        if (btn && btn.getAttribute('aria-disabled') === 'true') {
          e.preventDefault();
          var first = Array.prototype.find.call(boxes, function (b) { return !b.checked; });
          if (first) first.focus();
        }
      });
      update();
    });
  }
  window.__wireTicks = wireTicks;
  wireTicks(d);

  // ---- type-to-filter for short lists already on the page
  d.querySelectorAll('[data-filter]').forEach(function (input) {
    var rows = d.querySelectorAll(input.getAttribute('data-filter'));
    var count = input.getAttribute('data-count-out') && d.querySelector(input.getAttribute('data-count-out'));
    function run() {
      var q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      var shown = 0;
      rows.forEach(function (r) {
        var t = r.getAttribute('data-text') || r.textContent.toLowerCase();
        r.hidden = !q.every(function (w) { return t.indexOf(w) !== -1; });
        if (!r.hidden) shown++;
      });
      if (count) count.textContent = shown + (shown === 1 ? ' item' : ' items');
    }
    input.addEventListener('input', run);
    run();
  });
  // filter dropdowns apply as soon as they change
  d.querySelectorAll('[data-autosubmit]').forEach(function (el) { el.addEventListener('change', function () { if (el.form.requestSubmit) el.form.requestSubmit(); else el.form.submit(); }); });

  // ---- bar charts: one tooltip on hover and keyboard focus
  d.querySelectorAll('[data-chart]').forEach(function (chart) {
    var tip = chart.querySelector('.tip');
    if (!tip) return;
    var strong = tip.querySelector('strong'), span = tip.querySelector('span');
    function show(col) {
      strong.textContent = col.getAttribute('data-tip-value');
      span.textContent = col.getAttribute('data-tip-title') + ' · ' + col.getAttribute('data-tip-sub');
      var cr = chart.getBoundingClientRect(), r = col.getBoundingClientRect();
      var bar = col.querySelector('.chart__bar');
      var top = bar ? bar.getBoundingClientRect().top : r.bottom - 4;
      var half = tip.offsetWidth / 2;
      tip.style.left = Math.max(half, Math.min(cr.width - half, r.left + r.width / 2 - cr.left)) + 'px';
      tip.style.top = (top - cr.top) + 'px';
      tip.classList.add('is-on');
    }
    function hide() { tip.classList.remove('is-on'); }
    chart.addEventListener('pointerover', function (e) { var c = e.target.closest('.chart__col'); if (c) show(c); });
    chart.addEventListener('pointerleave', hide);
    chart.addEventListener('focusin', function (e) { var c = e.target.closest('.chart__col'); if (c) show(c); });
    chart.addEventListener('focusout', hide);
  });

  // ---- the account menu closes on Esc or a click elsewhere
  var menu = d.querySelector('.menu');
  if (menu) {
    d.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    menu.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }
  // dialogs: a close button, a click on the backdrop, and focus back where it came from
  function wireDialog(dlg) {
    if (!dlg) return;
    dlg.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }
  function openDialog(dlg, from) {
    if (!dlg || dlg.open) return;
    if (menu) menu.open = false;
    dlg.__from = from || d.activeElement;
    dlg.showModal();
    dlg.addEventListener('close', function back() { dlg.removeEventListener('close', back); var f = dlg.__from; if (f && f.isConnected && f.focus) f.focus({ preventScroll: true }); });
  }
  var keys = d.getElementById('keys');
  wireDialog(keys);
  d.querySelectorAll('[data-keys-open]').forEach(function (b) { b.addEventListener('click', function () { openDialog(keys, menu && menu.querySelector('summary')); }); });
  // ⌘K on a Mac, Ctrl K elsewhere
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  if (mac) d.querySelectorAll('[data-kbd]').forEach(function (k) { k.textContent = '⌘K'; });

  // ---- clock out: "Ready to finish?"
  var finish = d.getElementById('finish');
  wireDialog(finish);
  d.querySelectorAll('[data-finish-open]').forEach(function (b) { b.addEventListener('click', function (e) { if (!finish) return; e.preventDefault(); openDialog(finish, menu && menu.querySelector('summary')); }); });

  // ---- search: books, orders and customers, plus this person's quick actions
  var search = d.getElementById('search');
  if (search) {
    wireDialog(search);
    var sq = search.querySelector('#sq'), body = search.querySelector('[data-results]'), quick = search.querySelector('[data-quick]');
    var seq = 0, timer = null, slow = null;
    var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var STATUS = { pending: 'Not paid yet', paid: 'New', preparing: 'Preparing', ready: 'Ready for pickup', collected: 'Handed over', cancelled: 'Cancelled', expired: 'Not paid', refunded: 'Refunded' };
    function cover(b) { return '<span class="thumb ' + (b.img ? '' : b.cls) + '" style="--cv:' + esc(b.color) + '" aria-hidden="true">' + (b.img ? '<img src="' + esc(b.img) + '" alt="" width="32" height="44" onerror="this.parentNode.classList.add(\'' + esc(b.cls) + '\');this.remove()">' : '') + '</span>'; }
    function group(title, html) { return html ? '<div class="search__group"><h3>' + title + '</h3>' + html + '</div>' : ''; }
    function render(r) {
      var books = r.books.map(function (b) { return '<a class="search__item" href="/staff/lookup?q=' + encodeURIComponent(b.name) + '">' + cover(b) + '<span>' + esc(b.name) + '<small>' + esc(b.level) + ' · ' + (b.counted ? (b.qty > 0 ? 'In stock: ' + b.qty : 'Out of stock') : 'Not counted yet') + '</small></span></a>'; }).join('');
      var ords = r.orders.map(function (o) { return '<a class="search__item" href="/staff/orders/' + encodeURIComponent(o.id) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg><span>#' + esc(o.number) + ' · ' + esc(o.name) + '<small>' + esc(STATUS[o.preparing && o.status === 'paid' ? 'preparing' : o.status] || o.status) + (o.channel === 'store' ? ' · counter sale' : '') + ' · ' + esc(o.when) + '</small></span></a>'; }).join('');
      var cust = r.customers.map(function (c) { return '<a class="search__item" href="/staff/customers/' + encodeURIComponent(c.id) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span>' + esc(c.name) + '<small>' + esc(c.phone || 'No phone on file') + '</small></span></a>'; }).join('');
      var html = group('Books', books) + group('Orders', ords) + group('Customers', cust);
      body.innerHTML = html || '<p class="search__empty">Nothing matches “' + esc(r.q) + '”. Try a title, an order number or a phone number.</p>';
    }
    function run() {
      var q = sq.value.trim();
      quick.hidden = !!q;
      clearTimeout(slow);
      if (!q) { body.innerHTML = ''; return; }
      var my = ++seq;
      slow = setTimeout(function () { if (my === seq) body.innerHTML = '<div class="placeholder" aria-hidden="true" style="padding:8px"><i></i><i></i><i></i></div>'; }, 300);
      fetch('/staff/search.json?q=' + encodeURIComponent(q), { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (r) { if (my !== seq) return; clearTimeout(slow); render(r); })
        .catch(function () { if (my !== seq) return; clearTimeout(slow); body.innerHTML = '<p class="search__empty">Couldn’t load this. Check the connection and try again. <button class="linkbtn" type="button" data-again>Try again</button></p>'; var a = body.querySelector('[data-again]'); if (a) a.onclick = run; });
    }
    sq.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 150); });
    // Esc always closes (a search box would otherwise only clear itself)
    search.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); search.close(); } });
    var items = function () { return Array.prototype.filter.call(search.querySelectorAll('.search__item'), function (a) { return a.offsetParent; }); };
    search.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var list = items(); if (!list.length) return;
      e.preventDefault();
      var i = list.indexOf(d.activeElement);
      if (e.key === 'ArrowDown') list[Math.min(list.length - 1, i + 1)].focus();
      else if (i <= 0) sq.focus(); else list[i - 1].focus();
    });
    var openSearch = function (from) { sq.value = ''; quick.hidden = false; body.innerHTML = ''; openDialog(search, from); sq.focus(); };
    d.querySelectorAll('[data-search-open]').forEach(function (b) { b.addEventListener('click', function () { openSearch(b); }); });
    window.__openSearch = openSearch;
  }

  // ---- keyboard: ⌘K/Ctrl K search · quick-action letters · ? shortcuts (never while typing)
  var quickKeys = {};
  d.querySelectorAll('[data-quick-key]').forEach(function (a) { quickKeys[a.getAttribute('data-quick-key').toLowerCase()] = a.getAttribute('href'); });
  d.addEventListener('keydown', function (e) {
    if (e.target && e.target.type === 'password') return; // no shortcut ever fires from a password field
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      if (window.__openSearch) { e.preventDefault(); if (search.open) search.close(); else window.__openSearch(d.activeElement); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    var open = d.querySelector('dialog[open]');
    if (e.key === '?') { e.preventDefault(); if (keys && !keys.open) { if (open) open.close(); openDialog(keys); } return; }
    if (open) return;
    if (e.key === '/' && window.__openSearch) { e.preventDefault(); window.__openSearch(d.activeElement); return; }
    if (d.querySelector('[data-board]') && /^[nprjkNPRJK]$/.test(e.key)) return; // the Orders keys (board.js)
    var href = quickKeys[e.key.toLowerCase()];
    if (href && e.key.length === 1) { e.preventDefault(); location.href = href; }
  });

  // ---- copy a setup link (More > Staff)
  d.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var src = d.querySelector(b.getAttribute('data-copy')), msg = d.querySelector('[data-copy-msg]');
      if (!src) return;
      var done = function () { if (msg) msg.textContent = 'Link copied.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(src.value).then(done, function () { src.select(); });
      else { src.select(); }
    });
  });
  d.querySelectorAll('[data-select-all]').forEach(function (el) { el.addEventListener('focus', function () { el.select(); }); });

  // ---- the shared counter tablet: sign out after 5 minutes without use (never in the middle of a sale)
  if (d.body.hasAttribute('data-shared')) {
    var IDLE = 5 * 60 * 1000, lastUse = Date.now(), lastPing = Date.now(), leaving = false;
    var idleBox = d.getElementById('idle'), idleForm = d.querySelector('[data-idle-form]');
    var ping = function () { lastPing = Date.now(); fetch('/staff/ping', { credentials: 'same-origin', cache: 'no-store' }).catch(function () {}); };
    var used = function () {
      lastUse = Date.now();
      // the server signs a quiet tablet out too, so keep it told while someone is working here
      if (Date.now() - lastPing > 60000) ping();
    };
    ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach(function (ev) { d.addEventListener(ev, used, { capture: true, passive: true }); });
    var saleInProgress = function () {
      try { var c = JSON.parse(sessionStorage.getItem('pbs-cart') || '[]'); if (Array.isArray(c) && c.some(function (l) { return l && l.qty > 0; })) return true; } catch (e) {}
      return false;
    };
    var check = function () {
      if (leaving || Date.now() - lastUse < IDLE) return;
      if (saleInProgress()) {
        // warn, and stay signed in until they answer or finish the sale
        if (idleBox && !idleBox.open) { var open = d.querySelector('dialog[open]'); if (open) open.close(); idleBox.showModal(); }
        if (Date.now() - lastPing > 60000) ping();
        return;
      }
      leaving = true;
      if (idleForm) idleForm.submit(); else location.href = '/staff/signin';
    };
    setInterval(check, 10000);
    d.addEventListener('visibilitychange', function () { if (!d.hidden) check(); });
    if (idleBox) {
      var stay = idleBox.querySelector('[data-idle-stay]');
      if (stay) stay.addEventListener('click', function () { used(); idleBox.close(); });
      idleBox.addEventListener('cancel', function () { used(); });
    }
  }
})();
