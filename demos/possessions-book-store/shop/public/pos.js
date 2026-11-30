// Selling at the counter: scan or search, a cart that survives a page reload, customer lookup,
// cash and change. The Counter's Home has a smaller "Quick sale" with the same cart: its
// "Take payment" opens Sell with the cart. The server prices everything again; the browser
// only sends ids and quantities.
(function () {
  var d = document;
  if (d.querySelector('[data-done]')) { try { sessionStorage.removeItem('pbs-cart'); } catch (e) {} var n = d.querySelector('[data-new-sale]'); if (n) n.focus(); return; }
  var root = d.querySelector('[data-pos]');
  if (!root) return;
  var KEY = 'pbs-cart';
  var quick = root.hasAttribute('data-quick');
  var fmt = function (c) { var whole = c % 100 === 0; return (c < 0 ? '-' : '') + 'J$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }); };
  var cart = [];
  try { cart = JSON.parse(sessionStorage.getItem(KEY) || '[]').filter(function (l) { return l && l.id && l.qty > 0; }); } catch (e) { cart = []; }
  var scan = d.getElementById('scan'), msg = root.querySelector('[data-scan-msg]'), results = root.querySelector('[data-results]'), resultsEmpty = root.querySelector('[data-results-empty]');
  var linesEl = root.querySelector('[data-lines]'), emptyEl = root.querySelector('[data-empty]'), totalEl = root.querySelector('[data-total]'), countEl = root.querySelector('[data-count]');
  var form = root.querySelector('[data-sale-form]'), pay = root.querySelector('[data-pay]'), clearBtn = root.querySelector('[data-clear]');
  var tendered = d.getElementById('tendered'), changeRow = root.querySelector('[data-change-row]'), changeEl = root.querySelector('[data-change]'), cashBox = root.querySelector('[data-cash]');

  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function total() { return cart.reduce(function (a, l) { return a + l.price * l.qty; }, 0); }
  function say(t) { msg.textContent = t; }
  var M = window.PBSMotion, shownIds = null, lastTotal = null, rendered = false;
  function render() {
    // a line just added slides in (200ms); lines already there stay still
    var had = shownIds || {};
    shownIds = {};
    linesEl.innerHTML = '';
    cart.forEach(function (l, i) {
      var li = d.createElement('li');
      li.className = 'cart__line';
      li.innerHTML = '<div><div class="name"></div><div class="each"></div></div><div class="total num"></div>' +
        '<div class="qtybox" role="group"><button type="button" data-dec>−</button><output></output><button type="button" data-inc>+</button></div>' +
        '<div style="text-align:right"><button class="btn btn--text btn--sm" type="button" data-del>Remove</button></div>';
      li.querySelector('.name').textContent = l.name;
      li.querySelector('.each').textContent = fmt(l.price) + ' each' + (l.level ? ' · ' + l.level : '');
      li.querySelector('.total').textContent = fmt(l.price * l.qty);
      li.querySelector('output').textContent = l.qty;
      li.querySelector('[role=group]').setAttribute('aria-label', 'Quantity of ' + l.name);
      li.querySelector('[data-dec]').setAttribute('aria-label', 'One fewer ' + l.name);
      li.querySelector('[data-inc]').setAttribute('aria-label', 'One more ' + l.name);
      li.querySelector('[data-del]').setAttribute('aria-label', 'Remove ' + l.name);
      if (l.counted && l.qty > l.stock) { var w = d.createElement('p'); w.className = 'warn'; w.textContent = 'The count says ' + l.stock + ' on the shelf. You can still sell it; it will be flagged for a recount.'; li.appendChild(w); }
      li.querySelector('[data-dec]').onclick = function () { if (l.qty > 1) { l.qty--; changed(); } else remove(i); };
      li.querySelector('[data-inc]').onclick = function () { l.qty++; changed(); };
      li.querySelector('[data-del]').onclick = function () { remove(i); };
      linesEl.appendChild(li);
      if (M && rendered && !had[l.id]) { li.style.setProperty('--i', 0); li.classList.add('m-enter'); }
      shownIds[l.id] = true;
    });
    rendered = true;
    var units = cart.reduce(function (a, l) { return a + l.qty; }, 0);
    emptyEl.hidden = cart.length > 0;
    clearBtn.hidden = !cart.length;
    countEl.textContent = units ? '· ' + units + (units === 1 ? ' item' : ' items') : '';
    // the total counts to its new value (600ms) only when the amount changes
    totalEl.textContent = fmt(total());
    if (M && lastTotal !== null && lastTotal !== total()) M.countUp(totalEl, fmt(lastTotal));
    lastTotal = total();
    if (quick) { pay.setAttribute('aria-disabled', String(!cart.length)); pay.lastChild.textContent = cart.length ? 'Take payment · ' + fmt(total()) : 'Take payment'; }
    else {
      pay.disabled = !cart.length;
      pay.lastChild.textContent = cart.length ? 'Complete sale · ' + fmt(total()) : 'Complete sale';
      form.cart.value = JSON.stringify(cart.map(function (l) { return { id: l.id, qty: l.qty }; }));
    }
    var peek = root.querySelector('[data-peek]');
    if (peek) { peek.hidden = !cart.length; peek.querySelector('[data-peek-count]').textContent = units + (units === 1 ? ' item' : ' items'); peek.querySelector('[data-peek-total]').textContent = fmt(total()); }
    if (!quick) updateChange();
  }
  function changed() { save(); render(); }
  if (quick) pay.addEventListener('click', function (e) { if (!cart.length) { e.preventDefault(); say('Scan or search a book first.'); scan.focus(); } });
  function remove(i) { var l = cart[i]; cart.splice(i, 1); changed(); say('Removed ' + l.name + '.'); scan.focus(); }
  function add(it) {
    if (!it.price) { say(it.name + ' has no price yet. Ask the owner to set it in Products & prices.'); return; }
    var have = cart.find(function (l) { return l.id === it.id; });
    if (have) have.qty++;
    else cart.push({ id: it.id, name: it.name, level: it.level, price: it.price, stock: it.qty + (it.held || 0), counted: it.counted, qty: 1 });
    changed();
    say('Added ' + it.name + '. ' + (have ? have.qty : 1) + ' in the sale.');
    scan.value = ''; results.innerHTML = ''; resultsEmpty.hidden = false;
    scan.focus();
  }
  var peekLink = root.querySelector('[data-peek]');
  if (peekLink) peekLink.addEventListener('click', function (e) { e.preventDefault(); var h = d.getElementById('cart-h'); h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); });
  clearBtn.onclick = function () { cart = []; changed(); say('Sale cleared.'); scan.focus(); };

  // ---- search and scan
  var seq = 0, timer = null;
  function showResults(list) {
    results.innerHTML = '';
    resultsEmpty.hidden = !!list.length || !!scan.value.trim();
    if (!list.length && scan.value.trim()) { results.innerHTML = '<p class="empty--small">Nothing matches “' + scan.value.trim().replace(/[<&]/g, '') + '”. Check the spelling, or scan the barcode.</p>'; return; }
    list.forEach(function (it) {
      var b = d.createElement('button');
      b.type = 'button'; b.className = 'result';
      b.innerHTML = '<span class="thumb ' + (it.img ? '' : it.cls) + '" style="--cv:' + it.color + '" aria-hidden="true"></span><span style="min-width:0"><span class="result__name"></span><span class="result__meta"></span></span><span class="result__price num"></span>';
      if (it.img) { var img = d.createElement('img'); img.src = it.img; img.alt = ''; img.width = 30; img.height = 42; b.firstChild.appendChild(img); }
      b.querySelector('.result__name').textContent = it.name;
      b.querySelector('.result__meta').textContent = it.level + ' · ' + (it.counted ? it.qty + ' on the shelf' : 'not counted yet');
      b.querySelector('.result__price').textContent = it.price ? it.priceText : 'No price';
      b.setAttribute('aria-label', 'Add ' + it.name + ', ' + (it.price ? it.priceText : 'no price yet'));
      b.onclick = function () { add(it); };
      results.appendChild(b);
    });
  }
  function run(q, exact) {
    var my = ++seq;
    fetch('/staff/inventory/search.json?q=' + encodeURIComponent(q), { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (list) {
        if (my !== seq) return;
        if (exact && list.length && list[0].exact) { add(list[0]); return; }
        if (exact && list.length === 1) { add(list[0]); return; }
        showResults(list);
        if (exact && !list.length) say('No item has that barcode. Search by title instead.');
      })
      .catch(function () { say('Couldn’t search just now. Check the connection.'); });
  }
  scan.addEventListener('input', function () {
    clearTimeout(timer);
    var q = scan.value.trim();
    if (!q) { results.innerHTML = ''; resultsEmpty.hidden = false; return; }
    if (/^\d{8,}$/.test(q)) return; // a scanner is typing a code: wait for its Enter
    timer = setTimeout(function () { run(q, false); }, 200);
  });
  scan.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); var q = scan.value.trim(); if (q) run(q, true); }
    if (e.key === 'ArrowDown') { var f = results.querySelector('button'); if (f) { e.preventDefault(); f.focus(); } }
  });
  results.addEventListener('keydown', function (e) {
    var bs = Array.prototype.slice.call(results.querySelectorAll('button')), i = bs.indexOf(d.activeElement);
    if (e.key === 'ArrowDown' && i < bs.length - 1) { e.preventDefault(); bs[i + 1].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) bs[i - 1].focus(); else scan.focus(); }
  });

  // ---- camera scanning, where the browser can read barcodes
  var camBtn = root.querySelector('[data-camera]'), camBox = root.querySelector('[data-camera-box]'), stream = null, looking = false;
  if (camBtn && 'BarcodeDetector' in window && navigator.mediaDevices) {
    camBtn.hidden = false;
    var detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
    var video = camBox.querySelector('video');
    var stop = function () { looking = false; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; camBox.hidden = true; camBtn.hidden = false; };
    camBtn.onclick = function () {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
        stream = s; video.srcObject = s; video.play(); camBox.hidden = false; camBtn.hidden = true; looking = true;
        say('Hold the barcode in front of the camera.');
        (function tick() {
          if (!looking) return;
          detector.detect(video).then(function (codes) {
            if (codes.length) { scan.value = codes[0].rawValue; stop(); run(codes[0].rawValue, true); return; }
            setTimeout(tick, 250);
          }).catch(function () { setTimeout(tick, 500); });
        })();
      }).catch(function () { say('The camera isn’t available. Type or scan the code instead.'); });
    };
    camBox.querySelector('[data-camera-stop]').onclick = stop;
  }

  if (quick) { render(); if (cart.length) say('The unfinished sale was kept: ' + cart.length + (cart.length === 1 ? ' line.' : ' lines.')); return; }

  // ---- customer (optional)
  var cust = root.querySelector('[data-cust]'), cq = d.getElementById('cust-q'), clist = cust.querySelector('[data-cust-list]');
  var choose = function (c) {
    form.customer_id.value = c.id;
    cust.querySelector('[data-cust-name]').textContent = c.name;
    cust.querySelector('[data-cust-phone]').textContent = c.phone || 'No phone on file';
    cust.querySelector('[data-cust-chosen]').hidden = false;
    cust.querySelector('[data-cust-find]').hidden = true;
    cust.querySelector('[data-cust-open]').hidden = true;
    clist.hidden = true;
  };
  cust.querySelector('[data-cust-open]').onclick = function () { this.hidden = true; cust.querySelector('[data-cust-find]').hidden = false; cq.focus(); };
  cust.querySelector('[data-cust-clear]').onclick = function () { form.customer_id.value = ''; cust.querySelector('[data-cust-chosen]').hidden = true; cust.querySelector('[data-cust-open]').hidden = false; cq.value = ''; };
  var ct = null;
  cq.addEventListener('input', function () {
    clearTimeout(ct);
    var q = cq.value.trim();
    if (q.length < 2) { clist.hidden = true; return; }
    ct = setTimeout(function () {
      fetch('/staff/checkout/customers.json?q=' + encodeURIComponent(q), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (list) {
        clist.innerHTML = '';
        list.forEach(function (c) {
          var b = d.createElement('button'); b.type = 'button';
          b.innerHTML = '<span></span><small></small>'; b.firstChild.textContent = c.name; b.lastChild.textContent = c.phone || 'No phone';
          b.onclick = function () { choose(c); };
          clist.appendChild(b);
        });
        // not found: add them with the name or number typed
        var add = d.createElement('button'); add.type = 'button';
        var digits = q.replace(/\D/g, '');
        add.innerHTML = '<span></span><small>New customer record</small>';
        add.firstChild.textContent = '+ Add “' + q + '”';
        add.onclick = function () {
          var box = cust.querySelector('[data-cust-new]');
          d.getElementById('nc-name').value = digits.length >= 7 ? '' : q;
          d.getElementById('nc-phone').value = digits.length >= 7 ? q : '';
          clist.hidden = true; box.hidden = false;
          (digits.length >= 7 ? d.getElementById('nc-name') : d.getElementById('nc-phone')).focus();
        };
        clist.appendChild(add);
        clist.hidden = false;
      });
    }, 200);
  });

  var nc = cust.querySelector('[data-cust-new]'), ncErr = cust.querySelector('[data-nc-err]');
  cust.querySelector('[data-nc-cancel]').onclick = function () { nc.hidden = true; cq.focus(); };
  cust.querySelector('[data-nc-save]').onclick = function () {
    var body = new URLSearchParams({ _csrf: form._csrf.value, name: d.getElementById('nc-name').value, phone: d.getElementById('nc-phone').value });
    fetch('/staff/checkout/customers', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (res) { if (res.ok) { nc.hidden = true; ncErr.hidden = true; choose(res.customer); } else { ncErr.textContent = res.error; ncErr.hidden = false; } })
      .catch(function () { ncErr.textContent = 'Couldn’t save just now. Check the connection.'; ncErr.hidden = false; });
  };

  // ---- cash and change
  var methodIsCash = function () { var m = form.querySelector('input[name=method]:checked'); return m && /cash/i.test(m.value); };
  function updateChange() {
    cashBox.hidden = !methodIsCash();
    var v = parseFloat(String(tendered.value).replace(/[J$,\s]/gi, ''));
    var t = total();
    if (methodIsCash() && v && t) {
      var c = Math.round(v * 100) - t;
      changeRow.hidden = false;
      changeEl.textContent = c >= 0 ? fmt(c) : 'Short by ' + fmt(-c);
      changeEl.style.color = c >= 0 ? '' : 'var(--danger)';
    } else changeRow.hidden = true;
  }
  form.addEventListener('change', updateChange);
  tendered.addEventListener('input', updateChange);
  form.addEventListener('submit', function (e) {
    if (!cart.length) { e.preventDefault(); scan.focus(); return; }
    if (!methodIsCash()) tendered.value = '';
    var v = parseFloat(String(tendered.value).replace(/[J$,\s]/gi, ''));
    if (methodIsCash() && v && Math.round(v * 100) < total()) { e.preventDefault(); say('The cash given is less than the total.'); tendered.focus(); }
  });
  render();
  if (cart.length) say('The unfinished sale was kept: ' + cart.length + (cart.length === 1 ? ' line.' : ' lines.'));
})();
