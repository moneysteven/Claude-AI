// Item picker: scan an ISBN/barcode or type part of a title, then pick from the list.
// A scanner types the code and Enter, so an exact code match is picked straight away.
(function () {
  var d = document;
  d.querySelectorAll('[data-picker]').forEach(function (root) {
    var input = root.querySelector('input[type=search]');
    var box = root.querySelector('.suggest');
    var mode = root.getAttribute('data-mode');
    var items = [], active = -1, timer = null, seq = 0;
    function close() { box.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; }
    function render() {
      box.innerHTML = '';
      if (!items.length) {
        box.innerHTML = '<p class="empty--small" style="padding:10px 12px">Nothing matches. Check the spelling, or scan the barcode.</p>';
      }
      items.forEach(function (it, i) {
        var b = d.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'option'); b.id = input.id + '-o' + i; b.tabIndex = -1;
        b.innerHTML = '<span></span><small></small>';
        b.firstChild.textContent = it.name;
        b.lastChild.textContent = it.level + ' · ' + (it.counted ? it.qty + ' on record' : 'not counted yet') + (it.price ? ' · ' + it.priceText : '');
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () { pick(it); });
        box.appendChild(b);
      });
      box.hidden = false; input.setAttribute('aria-expanded', 'true');
    }
    function highlight(i) {
      var opts = box.querySelectorAll('[role=option]');
      opts.forEach(function (o, n) { o.setAttribute('aria-selected', String(n === i)); o.style.background = n === i ? 'var(--hover)' : ''; });
      active = i;
      if (opts[i]) { input.setAttribute('aria-activedescendant', opts[i].id); opts[i].scrollIntoView({ block: 'nearest' }); }
    }
    function search(q, thenPickExact) {
      var my = ++seq;
      fetch('/staff/inventory/search.json?q=' + encodeURIComponent(q), { credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (list) {
          if (my !== seq) return;
          items = list;
          if (thenPickExact && list.length && list[0].exact) { pick(list[0]); return; }
          render(); highlight(list.length ? 0 : -1);
        })
        .catch(function () { box.innerHTML = '<p class="empty--small" style="padding:10px 12px">Couldn’t search just now. Check the connection.</p>'; box.hidden = false; });
    }
    function pick(it) {
      close(); input.value = '';
      if (mode === 'single') {
        root.querySelector('[data-picked]').value = it.id;
        root.querySelector('[data-chosen-name]').textContent = it.name;
        root.querySelector('[data-chosen-meta]').textContent = it.level + ' · ' + (it.counted ? it.qty + ' on record' : 'not counted yet');
        root.querySelector('[data-chosen]').hidden = false;
        input.hidden = true;
        root.dispatchEvent(new CustomEvent('picked', { detail: it, bubbles: true }));
        var next = root.closest('form').querySelector('[data-after-pick]');
        if (next) next.focus();
        return;
      }
      var body = d.querySelector(root.getAttribute('data-lines'));
      var have = body.querySelector('tr[data-id="' + CSS.escape(it.id) + '"]');
      if (have) { var q0 = have.querySelector('input[name=qty]'); q0.value = Number(q0.value || 0) + 1; q0.focus(); q0.select(); return; }
      var tpl = d.querySelector(root.getAttribute('data-template'));
      var row = tpl.content.firstElementChild.cloneNode(true);
      row.setAttribute('data-id', it.id);
      row.querySelector('[name=product_id]').value = it.id;
      row.querySelector('[data-f=name]').textContent = it.name;
      var meta = row.querySelector('[data-f=meta]');
      if (meta) meta.textContent = it.level + ' · ' + (it.counted ? it.qty + ' on record' : 'not counted yet');
      var cost = row.querySelector('[name=cost]');
      if (cost && it.cost) cost.value = (it.cost / 100).toFixed(2);
      body.appendChild(row);
      var empty = body.parentNode.querySelector('[data-empty]');
      if (empty) empty.hidden = true;
      var qty = row.querySelector('input[name=qty]');
      qty.focus(); qty.select();
      root.dispatchEvent(new CustomEvent('picked', { detail: it, bubbles: true }));
    }
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var q = input.value.trim();
      if (!q) { close(); return; }
      timer = setTimeout(function () { search(q, false); }, 200);
    });
    input.addEventListener('keydown', function (e) {
      var opts = box.querySelectorAll('[role=option]');
      if (e.key === 'ArrowDown') { e.preventDefault(); if (box.hidden && input.value.trim()) search(input.value.trim()); else highlight(Math.min(opts.length - 1, active + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(0, active - 1)); }
      else if (e.key === 'Escape') { close(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(timer);
        if (!box.hidden && active >= 0 && items[active] && input.value.trim()) pick(items[active]);
        else if (input.value.trim()) search(input.value.trim(), true);
      }
    });
    input.addEventListener('blur', function () { setTimeout(close, 150); });
    var un = root.querySelector('[data-unpick]');
    if (un) un.addEventListener('click', function () {
      root.querySelector('[data-picked]').value = '';
      root.querySelector('[data-chosen]').hidden = true;
      input.hidden = false; input.focus();
    });
    if (mode === 'single' && root.querySelector('[data-picked]').value) input.hidden = true;
  });
  // remove a line from any picker table
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-remove]');
    if (!b) return;
    var row = b.closest('tr'), body = row.parentNode;
    row.remove();
    if (!body.children.length) { var empty = body.parentNode.querySelector('[data-empty]'); if (empty) empty.hidden = false; }
  });
  // a form with a single picker needs an item before it can be sent
  d.querySelectorAll('form').forEach(function (f) {
    var picked = f.querySelector('[data-picker][data-mode=single] [data-picked]');
    if (!picked) return;
    f.addEventListener('submit', function (e) {
      if (picked.value) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var input = f.querySelector('[data-picker] input[type=search]');
      var field = input.closest('.field');
      field.classList.add('is-invalid');
      var err = field.querySelector('.field__error') || field.appendChild(Object.assign(d.createElement('p'), { className: 'field__error' }));
      err.textContent = 'Choose the item first: scan it or type part of the title.';
      input.focus();
    }, true);
  });
})();
