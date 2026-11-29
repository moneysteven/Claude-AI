// Staff app behaviours: light/dark, the menu (narrow, wide, phone drawer), confirmations for
// things that can't be undone, field checks as you go, tick-every-item forms, quick filters,
// chart tooltips and keyboard shortcuts. Everything still works as plain forms without it.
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

  // ---- the sidebar: narrow or wide on big screens, a drawer on phones
  var side = d.getElementById('side');
  var sideBtn = d.querySelector('[data-side-toggle]');
  function syncSide() {
    if (!sideBtn) return;
    var min = html.classList.contains('side-min');
    sideBtn.setAttribute('aria-expanded', String(!min));
    sideBtn.querySelector('span').textContent = min ? 'Expand menu' : 'Collapse menu';
    sideBtn.setAttribute('aria-label', min ? 'Expand menu' : 'Collapse menu');
  }
  function flipSide() { html.classList.toggle('side-min'); local.set('pbs-side', html.classList.contains('side-min') ? 'min' : 'wide'); syncSide(); }
  if (sideBtn) { sideBtn.addEventListener('click', flipSide); syncSide(); }
  var opener = null;
  function openNav(from) {
    opener = from || null;
    html.classList.add('nav-open');
    d.querySelectorAll('[data-nav-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    var first = side && side.querySelector('[data-nav-close], a');
    if (first) first.focus();
  }
  function closeNav() {
    if (!html.classList.contains('nav-open')) return;
    html.classList.remove('nav-open');
    d.querySelectorAll('[data-nav-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (opener) opener.focus();
  }
  d.querySelectorAll('[data-nav-open]').forEach(function (b) { b.addEventListener('click', function () { openNav(b); }); });
  d.querySelectorAll('[data-nav-close]').forEach(function (b) { b.addEventListener('click', closeNav); });
  if (side) {
    side.addEventListener('keydown', function (e) {
      if (!html.classList.contains('nav-open')) return;
      if (e.key === 'Escape') { e.preventDefault(); closeNav(); return; }
      if (e.key !== 'Tab') return;
      // keep the keyboard inside the open drawer
      var f = Array.prototype.filter.call(side.querySelectorAll('a, button'), function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && d.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && d.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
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
  var keys = d.getElementById('keys');
  if (keys) {
    keys.querySelector('[data-close]').addEventListener('click', function () { keys.close(); });
    keys.addEventListener('click', function (e) { if (e.target === keys) keys.close(); });
    d.querySelectorAll('[data-keys-open]').forEach(function (b) { b.addEventListener('click', function () { if (menu) menu.open = false; keys.showModal(); }); });
  }

  // "Mark as bagged" from the keyboard: tick every item and submit (after a confirmation)
  window.__bagOpenOrder = function (scope) {
    var form = (scope || d).querySelector('form[data-bag-form]');
    if (!form) return false;
    form.querySelectorAll('input[name=packed]').forEach(function (b) { b.checked = true; });
    form.dispatchEvent(new Event('change'));
    form.setAttribute('data-confirm', 'All items will be marked as in the bag. Only do this if you have checked each one.');
    form.setAttribute('data-confirm-title', 'Mark as bagged?');
    form.setAttribute('data-confirm-ok', 'Mark as bagged');
    form.setAttribute('data-confirm-safe', '');
    if (form.requestSubmit) form.requestSubmit(); else form.submit();
    return true;
  };

  // ---- keyboard: / search · N new sale · P pickup · J/K orders · B bag · [ menu · ? shortcuts (never while typing)
  d.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    var open = d.querySelector('dialog[open]');
    if (e.key === '?') { e.preventDefault(); if (keys && !keys.open) keys.showModal(); return; }
    if (open && open.id !== 'sheet') return;
    var nav = function (href) { var a = d.querySelector('.nav-link[href="' + href + '"]'); if (a) location.href = href; };
    if (e.key === '/') {
      var q = d.getElementById('q') || d.getElementById('top-q');
      if (q && q.offsetParent) { e.preventDefault(); q.focus(); q.select(); } else { e.preventDefault(); location.href = '/staff/search'; }
    } else if (e.key === '[') { if (sideBtn && innerWidth >= 900) { e.preventDefault(); flipSide(); } }
    else if (e.key === 'n' || e.key === 'N') { if (location.pathname !== '/staff/checkout') nav('/staff/checkout'); }
    else if (e.key === 'p' || e.key === 'P') {
      var code = d.getElementById('code');
      if (code && location.pathname === '/staff/pickup') { e.preventDefault(); code.focus(); } else nav('/staff/pickup');
    } else if (e.key === 'j' || e.key === 'k') {
      var rows = Array.prototype.filter.call(d.querySelectorAll('[data-order]'), function (r) { return r.offsetParent; });
      if (!rows.length) return;
      e.preventDefault();
      var i = rows.indexOf(d.activeElement);
      var next = rows[e.key === 'j' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1)];
      next.focus();
      next.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    } else if (e.key === 'b' || e.key === 'B') {
      if (window.__bagOpenOrder(open || d)) e.preventDefault();
    }
  });
})();
