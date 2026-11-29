// Glass dashboard: day/evening, the sliding nav circle, spring view transitions, count-ups,
// chart draw-ins, tick-every-item forms, table filters, the account menu and keyboard shortcuts.
// Motion uses the Web Animations API with a spring curve (stiffness 100, damping 20, mass 1).
(function () {
  var d = document, html = d.documentElement, body = d.body;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SPRING = 'cubic-bezier(.22, 1, .36, 1)';
  try {
    if (CSS.supports('animation-timing-function', 'linear(0, 1)')) SPRING = 'linear(0, 0.0616 5%, 0.1912 10%, 0.3374 15%, 0.4751 20%, 0.5940 25%, 0.6916 30%, 0.7689 35%, 0.8288 40%, 0.8743 45%, 0.9084 50%, 0.9337 55%, 0.9523 60%, 0.9658 65%, 0.9756 70%, 0.9826 75%, 0.9877 80%, 0.9913 85%, 0.9939 90%, 0.9957 95%, 1)';
  } catch (e) {}
  var SPRING_MS = 800;
  var store = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  window.__glass = { reduce: reduce, SPRING: SPRING, SPRING_MS: SPRING_MS };

  // ---- day / evening: a saved choice per person, crossfading over 600ms
  var toggle = d.querySelector('[data-mode-toggle]');
  if (toggle) {
    var key = html.getAttribute('data-mode-key');
    var label = function () { toggle.setAttribute('aria-label', body.getAttribute('data-mode') === 'day' ? 'Switch to the evening look' : 'Switch to the day look'); };
    label();
    toggle.addEventListener('click', function () {
      var next = body.getAttribute('data-mode') === 'day' ? 'evening' : 'day';
      body.setAttribute('data-mode', next);
      html.setAttribute('data-mode', next);
      try { localStorage.setItem(key, next); } catch (e) {}
      label();
    });
  }

  // ---- the nav: a solid circle slides to the active icon (FLIP from where it was last)
  var rail = d.querySelector('[data-rail]'), dot = d.querySelector('[data-rail-dot]');
  function placeDot(animate) {
    if (!rail || !dot) return;
    var active = Array.prototype.find.call(rail.querySelectorAll('a[aria-current="page"]'), function (a) { return a.offsetParent; });
    if (!active) { dot.style.opacity = '0'; return; }
    var horizontal = getComputedStyle(rail).flexDirection === 'row';
    var to = horizontal ? active.offsetLeft : active.offsetTop;
    var axis = horizontal ? 'X' : 'Y';
    dot.style.opacity = '1';
    dot.style.transform = 'translate' + axis + '(' + to + 'px)';
    var from = Number(store.get('pbs-rail-' + axis));
    store.set('pbs-rail-' + axis, String(to));
    if (animate && !reduce && dot.animate && isFinite(from) && store.get('pbs-rail-seen') && from !== to) {
      dot.animate([{ transform: 'translate' + axis + '(' + from + 'px)' }, { transform: 'translate' + axis + '(' + to + 'px)' }], { duration: SPRING_MS, easing: SPRING });
    }
    store.set('pbs-rail-seen', '1');
  }
  placeDot(true);
  addEventListener('resize', function () { placeDot(false); });

  // ---- view change: the new view settles in with the spring; its parts rise in a light stagger
  var view = d.querySelector('[data-view]');
  if (view && !reduce && view.animate) {
    view.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: SPRING_MS, easing: SPRING });
    var parts = Array.prototype.slice.call(view.querySelectorAll('[data-rise]')).slice(0, 8);
    parts.forEach(function (el, i) {
      el.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: SPRING_MS, easing: SPRING, delay: i * 50, fill: 'backwards' });
    });
  }
  // the old view shrinks and fades (220ms) before the next one loads
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !view || reduce || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return;
    var href = a.getAttribute('href');
    if (a.target || a.hasAttribute('download') || !/^\/(staff|owner)(\/|$|\?)/.test(href) || /format=csv|\.pdf|\/receipt|\/label/.test(href) || a.hasAttribute('data-order')) return;
    e.preventDefault();
    var went = false;
    var go = function () { if (went) return; went = true; location.href = href; };
    var anim = view.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
    anim.onfinish = go;
    setTimeout(go, 400);
  });

  // ---- numbers count up (from the last value seen, if any)
  d.querySelectorAll('[data-countup]').forEach(function (el) {
    var target = Number(el.getAttribute('data-countup'));
    var fmt = el.getAttribute('data-format');
    var show = function (v) { el.textContent = fmt === 'money' ? 'J$' + Math.round(v / 100).toLocaleString('en-US') : Math.round(v).toLocaleString('en-US'); };
    var k = 'pbs-count-' + el.getAttribute('data-key');
    var from = Number(store.get(k));
    store.set(k, String(target));
    if (reduce || !isFinite(target)) { show(target); return; }
    from = isFinite(from) && store.get(k) !== null && from !== target ? from : 0;
    if (from === target) { show(target); return; }
    var t0 = performance.now();
    (function step(t) {
      var p = Math.min(1, (t - t0) / 900);
      show(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  });

  // ---- charts draw in: lines (1200ms), rings and donuts (900ms), bars grow with a 40ms stagger
  if (!reduce) {
    d.querySelectorAll('[data-draw]').forEach(function (p) {
      var len = p.getTotalLength ? p.getTotalLength() : 0;
      if (!len || !p.animate) return;
      p.style.strokeDasharray = len;
      p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1200, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
    });
    d.querySelectorAll('[data-sweep]').forEach(function (c, i) {
      var full = Number(c.getAttribute('data-sweep'));
      var dash = (c.getAttribute('stroke-dasharray') || '').split(/[ ,]+/);
      if (!c.animate || dash.length < 2) return;
      c.animate([{ strokeDasharray: '0 ' + full }, { strokeDasharray: dash.join(' ') }], { duration: 900, easing: 'cubic-bezier(.22, 1, .36, 1)', delay: i * 60, fill: 'backwards' });
    });
    d.querySelectorAll('[data-grow]').forEach(function (b, i) {
      var x = b.getAttribute('data-grow') === 'x';
      if (!b.animate) return;
      b.animate([{ transform: x ? 'scaleX(0)' : 'scaleY(0)' }, { transform: 'none' }], { duration: SPRING_MS, easing: SPRING, delay: Math.min(i, 30) * 40, fill: 'backwards' });
    });
  }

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
          return;
        }
        if (btn) setTimeout(function () { btn.disabled = true; }, 0);
      });
      update();
    });
  }
  window.__wireTicks = wireTicks;
  wireTicks(d);

  // ---- type-to-filter for long tables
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

  // ---- owner money chart: one tooltip on hover and keyboard focus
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
  }

  // "Mark as bagged" from the keyboard: confirm with the item list, then tick and submit
  window.__bagOpenOrder = function (scope) {
    var form = (scope || d).querySelector('form[data-bag-form]');
    if (!form) return false;
    var names = Array.prototype.map.call(form.querySelectorAll('.check'), function (c) { return '• ' + c.textContent.replace(/\s+/g, ' ').trim(); });
    if (!window.confirm('Mark this order as bagged? Check that these are in the bag:\n\n' + names.join('\n'))) return true;
    form.querySelectorAll('input[name=packed]').forEach(function (b) { b.checked = true; });
    form.dispatchEvent(new Event('change'));
    if (form.requestSubmit) form.requestSubmit(); else form.submit();
    return true;
  };

  // keyboard: / find · P pickup · J/K orders · B bag · ? shortcuts (never while typing)
  d.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    var open = d.querySelector('dialog[open]');
    if (e.key === '?') { e.preventDefault(); if (keys && !keys.open) keys.showModal(); return; }
    if (open && open.id !== 'sheet') return;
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
      if (window.__bagOpenOrder(open || d)) e.preventDefault();
    }
  });
})();
