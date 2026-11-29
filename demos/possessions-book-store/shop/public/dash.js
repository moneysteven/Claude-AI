// Dashboard helpers: tick-every-item forms, list filters, chart tooltips.
(function () {
  // forms where every box must be ticked: show progress, keep the button honest
  document.querySelectorAll('form[data-allticks]').forEach(function (form) {
    var boxes = form.querySelectorAll('input[type=checkbox][required]');
    var out = form.querySelector('[data-tickcount]');
    var btn = form.querySelector('button[type=submit]');
    var locked = btn && btn.disabled; // disabled by the server (flagged order): never unlock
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

  // type-to-filter for long tables
  document.querySelectorAll('[data-filter]').forEach(function (input) {
    var rows = document.querySelectorAll(input.getAttribute('data-filter'));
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

  // chart: one tooltip, on hover and keyboard focus (the table view has every value too)
  document.querySelectorAll('[data-chart]').forEach(function (chart) {
    var tip = chart.querySelector('.tip');
    var strong = tip.querySelector('strong'), span = tip.querySelector('span');
    function show(col) {
      strong.textContent = col.getAttribute('data-tip-value');
      span.textContent = col.getAttribute('data-tip-title') + ' · ' + col.getAttribute('data-tip-sub');
      var cr = chart.getBoundingClientRect(), r = col.getBoundingClientRect();
      var bar = col.querySelector('.chart__bar');
      var top = bar ? bar.getBoundingClientRect().top : r.bottom - 4;
      var x = r.left + r.width / 2 - cr.left;
      var half = tip.offsetWidth / 2;
      x = Math.max(half, Math.min(cr.width - half, x));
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
})();
