// Dashboard helpers on every staff/owner page: tick-every-item forms, table filters,
// chart tooltips, the account menu and keyboard shortcuts.
(function () {
  var d = document;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var plural = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };

  // forms where every box must be ticked: show progress, never allow a half-checked submit
  function wireTicks(root) {
    (root || d).querySelectorAll('form[data-allticks]').forEach(function (form) {
      if (form.__ticks) return;
      form.__ticks = true;
      var boxes = form.querySelectorAll('input[type=checkbox][required]');
      var out = form.querySelector('[data-tickcount]');
      var btn = form.querySelector('button[type=submit]');
      var locked = btn && btn.disabled; // flagged by the server: never unlock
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
          return;
        }
        if (btn) setTimeout(function () { btn.disabled = true; }, 0); // no double submits
      });
      update();
    });
  }
  window.__wireTicks = wireTicks;
  wireTicks(d);

  // type-to-filter for long tables
  d.querySelectorAll('[data-filter]').forEach(function (input) {
    var rows = d.querySelectorAll(input.getAttribute('data-filter'));
    function run() {
      var q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      rows.forEach(function (r) {
        var t = r.getAttribute('data-text') || r.textContent.toLowerCase();
        r.hidden = !q.every(function (w) { return t.indexOf(w) !== -1; });
      });
    }
    input.addEventListener('input', run);
    run();
  });

  // owner chart: one tooltip on hover and keyboard focus (the table view has every value too)
  d.querySelectorAll('[data-chart]').forEach(function (chart) {
    var tip = chart.querySelector('.tip');
    var strong = tip.querySelector('strong'), span = tip.querySelector('span');
    function show(col) {
      strong.textContent = col.getAttribute('data-tip-value');
      span.textContent = col.getAttribute('data-tip-title') + ' · ' + col.getAttribute('data-tip-sub');
      var cr = chart.getBoundingClientRect(), r = col.getBoundingClientRect();
      var bar = col.querySelector('.chart__bar');
      var top = bar ? bar.getBoundingClientRect().top : r.bottom - 4;
      var half = tip.offsetWidth / 2;
      var x = Math.max(half, Math.min(cr.width - half, r.left + r.width / 2 - cr.left));
      tip.style.left = x + 'px';
      tip.style.top = (top - cr.top) + 'px';
      tip.classList.add('is-on');
    }
    function hide() { tip.classList.remove('is-on'); }
    chart.addEventListener('pointerover', function (e) { var c = e.target.closest('.chart__col'); if (c) show(c); });
    chart.addEventListener('pointerleave', hide);
    chart.addEventListener('focusin', function (e) { var c = e.target.closest('.chart__col'); if (c) show(c); });
    chart.addEventListener('focusout', hide);
  });

  // the account menu closes on Esc or a click elsewhere
  var menu = d.querySelector('.menu');
  if (menu) {
    d.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    menu.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }

  // shortcuts sheet
  var keys = d.getElementById('keys');
  if (keys) {
    keys.querySelector('[data-close]').addEventListener('click', function () { keys.close(); });
    keys.addEventListener('click', function (e) { if (e.target === keys) keys.close(); });
  }

  // "Mark as bagged" from the keyboard: confirm with the item list, then tick and submit
  window.__bagOpenOrder = function (scope) {
    var form = (scope || d).querySelector('form[data-bag-form]');
    if (!form) return false;
    var names = Array.prototype.map.call(form.querySelectorAll('.check'), function (c) { return '• ' + c.textContent.replace(/\s+/g, ' ').trim(); });
    if (!window.confirm('Mark this order as bagged? Check that these are in the bag:\n\n' + names.join('\n'))) return true;
    form.querySelectorAll('input[name=packed]').forEach(function (b) { b.checked = true; });
    form.dispatchEvent(new Event('change'));
    form.requestSubmit ? form.requestSubmit() : form.submit();
    return true;
  };

  // keyboard: / find · P pickup · J/K rows · B bag · ? shortcuts (never while typing)
  d.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    var open = d.querySelector('dialog[open]');
    if (e.key === '?') { e.preventDefault(); if (keys && !keys.open) keys.showModal(); return; }
    if (open && open !== d.getElementById('panel')) return;
    if (e.key === '/') {
      e.preventDefault();
      var q = d.getElementById('q');
      if (q && location.pathname === '/staff/find') q.focus(); else location.href = '/staff/find';
    } else if (e.key === 'p' || e.key === 'P') {
      var code = d.getElementById('code');
      if (code && location.pathname === '/staff/pickup') { e.preventDefault(); code.focus(); } else location.href = '/staff/pickup';
    } else if (e.key === 'j' || e.key === 'k') {
      var rows = Array.prototype.filter.call(d.querySelectorAll('[data-order]'), function (r) { return r.offsetParent; });
      if (!rows.length) return;
      e.preventDefault();
      var i = rows.indexOf(d.activeElement);
      var next = rows[e.key === 'j' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1)];
      next.focus();
      next.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    } else if (e.key === 'b' || e.key === 'B') {
      var panelBody = open ? open : d;
      if (window.__bagOpenOrder(panelBody)) e.preventDefault();
    }
  });
  window.__plural = plural;
})();
