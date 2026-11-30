// Online orders (on the Orders page and the Counter's Home): live updates (Server-Sent Events,
// plus a BroadcastChannel / storage ping from a tab on this computer, plus a 15-second check),
// the order sheet, the phone tabs, New / Preparing / Ready keys, and the pickup-code check.
(function () {
  var d = document;
  var root = d.querySelector('[data-board]');
  if (!root) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var M = window.PBSMotion;
  var from = root.getAttribute('data-from') || 'board';
  var host = root.querySelector('[data-lists-host]');
  var status = root.querySelector('[data-status]');
  var errorLine = root.querySelector('[data-error]');
  var announce = root.querySelector('[data-announce]');
  var sheet = d.getElementById('sheet');
  var body = sheet.querySelector('[data-sheet-body]');
  var crumb = sheet.querySelector('[data-sheet-crumb]');
  var lastGood = new Date();
  var clockFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', minute: '2-digit' });
  var baseTitle = d.title.replace(/^\(\d+\) /, '');
  var lists = function () { return host.querySelector('[data-lists]'); };
  var idsIn = function (pane) { return Array.prototype.map.call(host.querySelectorAll('[data-pane="' + pane + '"] > .col__list > .ocard'), function (c) { return c.getAttribute('data-id'); }); };

  // ---- phone: one column at a time, chosen with text tabs
  var tabs = root.querySelectorAll('.switcher [data-show]');
  var shown = 'new';
  function showPane(name) {
    shown = name;
    tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-show') === name)); });
    host.querySelectorAll('[data-pane]').forEach(function (p) { p.classList.toggle('is-shown', p.getAttribute('data-pane') === name); });
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { showPane(b.getAttribute('data-show')); }); });
  showPane('new');
  function setCounts() {
    var c = (lists().getAttribute('data-counts') || '0,0,0,0').split(',');
    root.querySelectorAll('.switcher [data-n]').forEach(function (n) { n.textContent = c[Number(n.getAttribute('data-n'))]; });
    var waiting = Number(c[0]) + Number(c[1]);
    d.title = (waiting ? '(' + waiting + ') ' : '') + baseTitle;
  }
  setCounts();

  // ---- the order sheet
  var opener = null;
  function openSheet(id, fromEl) {
    opener = fromEl || null;
    host.querySelectorAll('.ocard[aria-current]').forEach(function (c) { c.removeAttribute('aria-current'); });
    var card = host.querySelector('.ocard[data-id="' + CSS.escape(id) + '"]');
    if (card) card.setAttribute('aria-current', 'true');
    body.innerHTML = '';
    // loading rows only after 300ms, and then for at least 300ms (motion.js)
    var settle = M ? M.loading(body, '<div class="placeholder" aria-hidden="true"><i></i><i></i><i></i></div>') : function (fn) { fn(); };
    if (!sheet.open) sheet.showModal(); // the sheet's enter (240ms) and exit (150ms) are in motion.css
    fetch('/staff/orders/' + encodeURIComponent(id) + '?panel=1&from=' + from, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) { settle(function () { fill(html); }); })
      .catch(function () {
        settle(function () { body.innerHTML = '<p class="note note--error">Couldn’t load this. Check the connection and try again. <a href="/staff/orders/' + encodeURIComponent(id) + '">Open the order page</a></p>'; });
      });
    function fill(html) {
        body.innerHTML = html;
        var v = body.querySelector('[data-order-view]');
        if (v) crumb.textContent = 'Order #' + v.getAttribute('data-number');
        if (window.__wireTicks) window.__wireTicks(body);
        wireHandover(body);
        wireReady(body, id);
        var h = body.querySelector('#order-h');
        if (h) { h.tabIndex = -1; h.focus(); }
    }
  }
  function closeSheet() { if (sheet.open) sheet.close(); }
  sheet.addEventListener('cancel', function (e) { e.preventDefault(); closeSheet(); });
  sheet.addEventListener('close', function () {
    host.querySelectorAll('.ocard[aria-current]').forEach(function (c) { c.removeAttribute('aria-current'); });
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    if (history.replaceState && /[?&]open=/.test(location.search)) history.replaceState(null, '', location.pathname);
  });
  sheet.querySelector('[data-close]').addEventListener('click', closeSheet);
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  host.addEventListener('click', function (e) {
    var a = e.target.closest('.ocard [data-order], .ocard [data-open]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    openSheet(a.closest('.ocard').getAttribute('data-id'), a);
  });
  // "Start preparing" from a row: save it, then open the order to tick the books
  host.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-prepare]');
    if (!f) return;
    e.preventDefault();
    var id = f.closest('.ocard').getAttribute('data-id');
    var btn = f.querySelector('button');
    btn.disabled = true;
    fetch(f.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(f)) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) { btn.disabled = false; announce.textContent = res.error; return; }
        refresh();
        openSheet(id, null);
      })
      .catch(function () { f.submit(); });
  });
  var wantOpen = root.getAttribute('data-open-id');
  if (wantOpen) {
    var c0 = host.querySelector('.ocard[data-id="' + CSS.escape(wantOpen) + '"]');
    if (c0) { var pane = c0.closest('[data-pane]'); if (pane) showPane(pane.getAttribute('data-pane')); }
    openSheet(wantOpen, c0 && c0.querySelector('[data-order]'));
  }

  // ---- hand over: "Check code" first, then the button turns on
  function wireHandover(scope) {
    var f = scope.querySelector('form[data-handover]');
    if (!f) return;
    var input = f.querySelector('input[name=code]'), check = f.querySelector('[data-check-code]'), msg = f.querySelector('[data-code-msg]'), go = f.querySelector('[data-handover-btn]');
    var id = scope.querySelector('[data-order-view]').getAttribute('data-id');
    var ok = false;
    var set = function (v, text, good) { ok = v; go.setAttribute('aria-disabled', String(!v)); msg.textContent = text || ''; msg.style.color = text ? (good ? 'var(--green)' : 'var(--error)') : ''; };
    set(false, '');
    function run() {
      if (!input.value.trim()) { set(false, 'Type the code the customer shows you.'); input.focus(); return; }
      fetch('/staff/orders/' + encodeURIComponent(id) + '/check.json?code=' + encodeURIComponent(input.value), { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (res) { if (res.ok) { input.value = res.code; set(true, 'Code matches.', true); go.focus(); } else set(false, res.error); })
        .catch(function () { set(false, 'Couldn’t load this. Check the connection and try again.'); });
    }
    check.addEventListener('click', run);
    input.addEventListener('input', function () { if (ok) set(false, ''); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !ok) { e.preventDefault(); run(); } });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!ok) { run(); return; }
      if (go.getAttribute('aria-busy') === 'true') return;
      go.setAttribute('aria-busy', 'true');
      send(f).then(function (res) {
        go.removeAttribute('aria-busy');
        if (!res.ok) { set(false, res.error); return; }
        // the confirmation replaces the form, in place (no covering toast)
        var done = d.createElement('p');
        done.className = 'order__state is-ready m-fade';
        done.setAttribute('role', 'status');
        done.textContent = res.message;
        f.replaceWith(done);
        refresh();
      }).catch(function () { f.submit(); });
    });
  }
  // "Ready for pickup": sent in place, then the card travels to Ready and the sheet shows the hand-over
  function wireReady(scope, id) {
    var f = scope.querySelector('form[data-bag-form]');
    if (!f) return;
    f.addEventListener('submit', function (e) {
      if (e.defaultPrevented) return; // the tick check said not yet
      e.preventDefault();
      var btn = f.querySelector('button[type=submit]');
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('aria-busy', 'true');
      send(f).then(function (res) {
        btn.removeAttribute('aria-busy');
        if (!res.ok) { announce.textContent = res.error; return; }
        announce.textContent = res.message;
        refresh();
        openSheet(id, opener);
      }).catch(function () { f.submit(); });
    });
  }
  function send(f) {
    return fetch(f.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(f)) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  // ---- live refresh
  function stamp() {
    if (!status) return;
    status.classList.toggle('is-offline', !navigator.onLine);
    status.textContent = navigator.onLine ? 'Live · updated ' + clockFmt.format(lastGood) : 'Offline · showing orders from ' + clockFmt.format(lastGood);
  }
  function swapIn(html) {
    var before = idsIn('new');
    var all = Array.prototype.map.call(host.querySelectorAll('.ocard'), function (c) { return c.getAttribute('data-id'); });
    var focused = d.activeElement && d.activeElement.closest && d.activeElement.closest('.ocard');
    var focusId = focused && focused.getAttribute('data-id');
    var doneOpen = host.querySelector('.done-today') && host.querySelector('.done-today').open;
    var tmp = d.createElement('div');
    tmp.innerHTML = html;
    var next = tmp.querySelector('[data-lists]');
    if (!next) return;
    var fresh = [];
    var emptyBefore = M ? M.emptyTexts(host) : [];
    var update = function () {
      host.replaceChildren(next);
      if (M) M.emptyIn(host, emptyBefore);
      if (doneOpen) host.querySelector('.done-today').open = true;
      showPane(shown);
      setCounts();
      host.querySelectorAll('[data-pane="new"] > .col__list > .ocard').forEach(function (c) {
        if (before.indexOf(c.getAttribute('data-id')) === -1 && all.indexOf(c.getAttribute('data-id')) === -1) { c.classList.add('is-new'); fresh.push(c); }
      });
      after();
    };
    if (M) M.move(host, update); else update();
    function after() {
    fresh.forEach(function (c) { setTimeout(function () { c.classList.remove('is-new'); }, 4300); });
    if (fresh.length) announce.textContent = fresh.map(function (c) { return 'New order ' + c.getAttribute('data-number') + ' from ' + c.getAttribute('data-name'); }).join('. ');
    if (focusId) { var again = host.querySelector('.ocard[data-id="' + CSS.escape(focusId) + '"] [data-order]'); if (again) again.focus({ preventScroll: true }); }
    // landed out of sight? a quiet button at the top of the list, never over it
    var off = fresh.filter(function (c) { var r = c.getBoundingClientRect(); return r.top > innerHeight || r.bottom < 0; });
    var btn = host.querySelector('[data-newer]');
    if (off.length && btn) {
      btn.textContent = off.length === 1 ? '1 new order' : off.length + ' new orders';
      btn.hidden = false;
      btn.onclick = function () { off[0].scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); var l = off[0].querySelector('[data-order]'); if (l) l.focus({ preventScroll: true }); btn.hidden = true; };
    }
    }
  }
  var busy = false, again = false;
  function refresh() {
    if (busy) { again = true; return; }
    if (!navigator.onLine) { stamp(); return; }
    busy = true;
    fetch('/staff?partial=lists&from=' + from, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (r.redirected || r.status === 401) { location.reload(); throw 0; } if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        var m = html.match(/data-sig="([^"]+)"/);
        if (!m || m[1] !== lists().getAttribute('data-sig')) swapIn(html);
        lastGood = new Date();
        if (errorLine) errorLine.hidden = true;
        stamp();
      })
      .catch(function (e) { if (e !== 0 && errorLine) errorLine.hidden = false; stamp(); })
      .then(function () { busy = false; if (again) { again = false; refresh(); } });
  }
  if (errorLine) errorLine.querySelector('[data-retry]').addEventListener('click', refresh);
  // pushed from the server the moment an order changes
  if (window.EventSource) {
    var es = new EventSource('/staff/stream');
    es.addEventListener('orders', refresh);
    es.onerror = function () { stamp(); };
    addEventListener('pagehide', function () { es.close(); });
  }
  // a website tab on this same computer says an order was just paid
  try { var bc = new BroadcastChannel('possessions-orders'); bc.onmessage = refresh; addEventListener('pagehide', function () { bc.close(); }); } catch (e) {}
  addEventListener('storage', function (e) { if (e.key === 'possessions-orders') refresh(); });
  setInterval(function () { if (!d.hidden) refresh(); }, 15000);
  addEventListener('online', refresh);
  addEventListener('offline', stamp);
  d.addEventListener('visibilitychange', function () { if (!d.hidden) refresh(); });

  // ---- keys: N New · P Preparing · R Ready · J/K move · Enter opens (never while typing)
  d.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    if (d.querySelector('dialog[open]')) return;
    var k = e.key.toLowerCase();
    var col = { n: 'new', p: 'preparing', r: 'ready' }[k];
    if (col) {
      e.preventDefault();
      showPane(col);
      var pane = host.querySelector('[data-pane="' + col + '"]');
      var target = pane.querySelector('[data-order]');
      if (!target) { target = pane.querySelector('.col__head > :first-child'); target.tabIndex = -1; }
      target.focus();
      pane.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    if (k === 'j' || k === 'k') {
      var rows = Array.prototype.filter.call(host.querySelectorAll('[data-order]'), function (r) { return r.offsetParent; });
      if (!rows.length) return;
      e.preventDefault();
      var i = rows.indexOf(d.activeElement);
      var nx = rows[k === 'j' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1)];
      var p = nx.closest('[data-pane]');
      if (p) showPane(p.getAttribute('data-pane'));
      nx.focus();
      nx.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    }
  });
})();
