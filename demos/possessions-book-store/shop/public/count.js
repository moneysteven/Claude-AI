// Stock count: +/- steppers, and Save without leaving the row ("Saved" shows for 2 seconds).
// The same steppers work on the reorder list and the delivery count-in.
(function () {
  document.querySelectorAll('[data-qtyform], [data-stepbox]').forEach(function (box) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]');
      if (!b) return;
      var input = b.parentNode.querySelector('input[type=number]');
      var min = Number(input.min || 0), max = Number(input.max || 99999);
      input.value = Math.max(min, Math.min(max, (Number(input.value) || 0) + Number(b.getAttribute('data-step'))));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  document.querySelectorAll('form[data-count]').forEach(function (form) {
    var input = form.querySelector('input[name=counted]');
    var saved = form.querySelector('[data-saved]');
    var timer = null;
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]');
      if (!b) return;
      var v = Math.max(0, Math.min(99999, (Number(input.value) || 0) + Number(b.getAttribute('data-step'))));
      input.value = v;
    });
    function say(text, bad) {
      clearTimeout(timer);
      saved.textContent = text;
      saved.classList.toggle('is-error', !!bad);
      saved.classList.add('is-on');
      if (!bad) timer = setTimeout(function () { saved.classList.remove('is-on'); }, 2000);
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      fetch(form.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) return say(d.error, true);
          say('Saved');
          var row = form.closest('.task');
          var meta = row && row.querySelector('.task__meta');
          if (meta) meta.textContent = meta.textContent.split(' · ')[0] + ' · ' + (d.qty + d.held) + ' should be on the shelf' + (d.held ? ' (' + d.held + ' set aside)' : '');
        })
        .catch(function () { form.submit(); }); // fall back to a normal save
    });
  });
})();
// Receiving: "Matches order" keeps the expected number; untick it to count by hand.
(function () {
  document.querySelectorAll('[data-matches]').forEach(function (box) {
    var step = document.getElementById(box.getAttribute('aria-controls'));
    var input = step.querySelector('input');
    function sync() {
      step.hidden = box.checked;
      if (box.checked) input.value = input.getAttribute('data-expected');
    }
    box.addEventListener('change', function () { sync(); if (!box.checked) input.focus(); });
    sync();
  });
})();
// Stock page: find by words, category and level together
(function () {
  var bar = document.querySelector('[data-stockfilter]');
  if (!bar) return;
  var text = bar.querySelector('[data-f-text]'), cat = bar.querySelector('[data-f-cat]'), lvl = bar.querySelector('[data-f-lvl]');
  var rows = document.querySelectorAll('#stock-rows > li'), out = document.getElementById('stock-count'), none = document.querySelector('[data-none]');
  function run() {
    var q = text.value.trim().toLowerCase().split(/\s+/).filter(Boolean), c = cat.value, l = lvl.value, n = 0;
    rows.forEach(function (r) {
      var t = r.getAttribute('data-text');
      var show = (!c || r.getAttribute('data-cat') === c) && (!l || r.getAttribute('data-lvl') === l) && q.every(function (w) { return t.indexOf(w) !== -1; });
      r.hidden = !show; if (show) n++;
    });
    out.textContent = n === 1 ? '1 item' : n + ' items';
    none.hidden = n > 0;
  }
  [text, cat, lvl].forEach(function (el) { el.addEventListener('input', run); el.addEventListener('change', run); });
  run();
})();
