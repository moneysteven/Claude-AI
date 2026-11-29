// Orders board: lists that refresh in place, the order panel, and the phone switcher.
// New paid orders arrive in their place (oldest first) with a soft wash; nothing covers the list.
(function () {
  var d = document;
  var root = d.querySelector('[data-board]');
  if (!root) return;
  var host = root.querySelector('[data-lists-host]');
  var status = root.querySelector('[data-status]');
  var updated = root.querySelector('[data-updated]');
  var errorLine = root.querySelector('[data-error]');
  var panel = d.getElementById('panel');
  var body = panel.querySelector('[data-panel-body]');
  var crumb = panel.querySelector('[data-panel-crumb]');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INTERVAL = 15000;
  var lastGood = new Date();
  var clockFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', minute: '2-digit' });
  var baseTitle = d.title.replace(/^\(\d+\) /, '');

  function lists() { return host.querySelector('[data-lists]'); }
  function ids(sel) { return Array.prototype.map.call(host.querySelectorAll(sel + ' [data-order]'), function (a) { return a.getAttribute('data-id'); }); }

  // ---- phone: one list at a time
  var tabs = root.querySelectorAll('.switcher [data-show]');
  var shown = 'prep';
  function showPane(name) {
    shown = name;
    tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-show') === name)); });
    host.querySelectorAll('[data-pane]').forEach(function (p) { p.classList.toggle('is-shown', p.getAttribute('data-pane') === name); });
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { showPane(b.getAttribute('data-show')); }); });
  showPane('prep');

  function setCounts() {
    var c = (lists().getAttribute('data-counts') || '0,0,0').split(',');
    root.querySelectorAll('.switcher [data-n]').forEach(function (n) { n.textContent = c[Number(n.getAttribute('data-n'))]; });
    d.title = (Number(c[0]) ? '(' + c[0] + ') ' : '') + baseTitle;
  }
  setCounts();

  // ---- the order panel
  var current = null;
  function openPanel(id, fromRow) {
    current = fromRow || null;
    host.querySelectorAll('[data-order][aria-current]').forEach(function (r) { r.removeAttribute('aria-current'); });
    if (fromRow) fromRow.setAttribute('aria-current', 'true');
    body.innerHTML = '';
    var sk = d.createElement('div');
    var showSk = setTimeout(function () { body.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>'; }, 300);
    if (!panel.open) panel.showModal();
    fetch('/staff/orders/' + encodeURIComponent(id) + '?panel=1', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        clearTimeout(showSk);
        body.innerHTML = html;
        var v = body.querySelector('[data-order-view]');
        if (v) crumb.textContent = 'Order #' + v.getAttribute('data-number');
        if (window.__wireTicks) window.__wireTicks(body);
        var first = body.querySelector('input:not([type=hidden]), button, a');
        var h = body.querySelector('#order-h');
        if (h) { h.tabIndex = -1; h.focus(); } else if (first) first.focus();
      })
      .catch(function () {
        clearTimeout(showSk);
        body.innerHTML = '<p class="note note--error">Couldn’t load this order. Check the connection. <a href="/staff/orders/' + encodeURIComponent(id) + '">Open the order page</a></p>';
      });
  }
  function closePanel() {
    if (!panel.open) return;
    if (reduce) { panel.close(); return; }
    panel.classList.add('is-closing');
    panel.addEventListener('animationend', function done() {
      panel.removeEventListener('animationend', done);
      panel.classList.remove('is-closing');
      panel.close();
    });
  }
  panel.addEventListener('cancel', function (e) { e.preventDefault(); closePanel(); }); // Esc
  panel.addEventListener('close', function () {
    host.querySelectorAll('[data-order][aria-current]').forEach(function (r) { r.removeAttribute('aria-current'); });
    if (current && current.isConnected) current.focus({ preventScroll: true });
    if (history.replaceState && /[?&]open=/.test(location.search)) history.replaceState(null, '', '/staff');
  });
  panel.querySelector('[data-close]').addEventListener('click', closePanel);
  panel.addEventListener('click', function (e) { if (e.target === panel) closePanel(); });
  host.addEventListener('click', function (e) {
    var row = e.target.closest('[data-order]');
    if (!row || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    openPanel(row.getAttribute('data-id'), row);
  });
  var wantOpen = root.getAttribute('data-open');
  if (wantOpen) {
    var r0 = host.querySelector('[data-order][data-id="' + CSS.escape(wantOpen) + '"]');
    // after bagging, the order sits in the Bagged list: show that list on phones
    if (r0) { var pane = r0.closest('[data-pane]'); if (pane) showPane(pane.getAttribute('data-pane')); }
    openPanel(wantOpen, r0);
  }

  // ---- live refresh
  var newer = function () { return host.querySelector('[data-newer]'); };
  function stamp() {
    status.classList.toggle('is-offline', !navigator.onLine);
    status.textContent = '';
    if (!navigator.onLine) {
      status.textContent = 'Offline · showing orders from ' + clockFmt.format(lastGood);
    } else {
      status.append('Updated ', Object.assign(d.createElement('span'), { textContent: clockFmt.format(lastGood) }), ' · Checks for new orders every 15 seconds');
    }
  }
  function swapIn(html) {
    var before = ids('[data-pane="prep"] .rows');
    var beforeAll = ids('');
    var focused = d.activeElement && d.activeElement.closest && d.activeElement.closest('[data-order]');
    var focusId = focused && focused.getAttribute('data-id');
    var tmp = d.createElement('div');
    tmp.innerHTML = html;
    var next = tmp.querySelector('[data-lists]');
    if (!next) return;
    // keep the "Handed over" fold as the person left it
    var fold = host.querySelector('[data-pane="done"] details');
    var nextFold = next.querySelector('[data-pane="done"] details');
    if (fold && nextFold && fold.open !== nextFold.open && Number((next.getAttribute('data-counts') || '0,0,0').split(',')[2]) > 0) nextFold.open = fold.open;
    host.replaceChildren(next);
    showPane(shown);
    setCounts();
    // new paid orders: arrive in place with a soft wash
    var fresh = [];
    host.querySelectorAll('[data-pane="prep"] .rows [data-order]').forEach(function (r) {
      if (before.indexOf(r.getAttribute('data-id')) === -1) { r.classList.add('is-new'); fresh.push(r); }
    });
    host.querySelectorAll('[data-order]').forEach(function (r) {
      if (beforeAll.indexOf(r.getAttribute('data-id')) === -1 && !r.classList.contains('is-new')) r.classList.add('is-new');
    });
    if (focusId) { var again = host.querySelector('[data-order][data-id="' + CSS.escape(focusId) + '"]'); if (again) again.focus({ preventScroll: true }); }
    if (current) { var cur = host.querySelector('[data-order][data-id="' + CSS.escape(current.getAttribute('data-id')) + '"]'); if (cur) { current = cur; if (panel.open) cur.setAttribute('aria-current', 'true'); } }
    // landed below the fold? a small text button at the top of the list, never over it
    var below = fresh.filter(function (r) { return r.getBoundingClientRect().top > innerHeight; });
    var btn = newer();
    if (below.length && btn) {
      btn.textContent = (below.length === 1 ? '1 new order' : below.length + ' new orders') + ' ↓';
      btn.hidden = false;
      btn.onclick = function () { below[0].scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); below[0].focus({ preventScroll: true }); btn.hidden = true; };
      var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { btn.hidden = true; io.disconnect(); } });
      io.observe(below[0]);
    }
  }
  var busy = false;
  function tick() {
    if (busy || d.hidden) return;
    if (!navigator.onLine) { stamp(); return; }
    busy = true;
    fetch('/staff/board.json', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (r.redirected || r.status === 401) { location.reload(); throw 0; } if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        if (data.sig === lists().getAttribute('data-sig')) return null;
        return fetch('/staff?partial=lists', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });
      })
      .then(function (html) {
        if (html) swapIn(html);
        lastGood = new Date();
        errorLine.hidden = true;
        stamp();
      })
      .catch(function (e) { if (e !== 0) errorLine.hidden = false; stamp(); })
      .then(function () { busy = false; });
  }
  errorLine.querySelector('[data-retry]').addEventListener('click', tick);
  setInterval(tick, INTERVAL);
  addEventListener('online', tick);
  addEventListener('offline', stamp);
  d.addEventListener('visibilitychange', function () { if (!d.hidden) tick(); });
})();
