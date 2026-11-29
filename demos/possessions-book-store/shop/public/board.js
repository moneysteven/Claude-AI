// Orders board: live updates (Server-Sent Events, with a 15-second check as a backup), the
// order side sheet, the phone switcher, and new orders arriving in place with a gold glow.
(function () {
  var d = document;
  var root = d.querySelector('[data-board]');
  if (!root) return;
  var g = window.__glass || {};
  var reduce = g.reduce, SPRING = g.SPRING || 'ease-out', SPRING_MS = g.SPRING_MS || 800;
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

  // ---- phone: one column at a time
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

  // ---- the side sheet with one order
  var opener = null;
  function openSheet(id, from) {
    opener = from || null;
    host.querySelectorAll('.ocard[aria-current]').forEach(function (c) { c.removeAttribute('aria-current'); });
    var card = host.querySelector('.ocard[data-id="' + CSS.escape(id) + '"]');
    if (card) card.setAttribute('aria-current', 'true');
    body.innerHTML = '';
    var slow = setTimeout(function () { body.innerHTML = '<div class="card card--sm" style="height:88px"></div><div class="card card--sm" style="height:88px;margin-top:12px"></div>'; }, 300);
    if (!sheet.open) {
      sheet.showModal();
      if (!reduce && sheet.animate) sheet.animate([{ opacity: 0, transform: matchMedia('(max-width: 699px)').matches ? 'translateY(24px)' : 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: SPRING_MS, easing: SPRING });
    }
    fetch('/staff/orders/' + encodeURIComponent(id) + '?panel=1', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        clearTimeout(slow);
        body.innerHTML = html;
        var v = body.querySelector('[data-order-view]');
        if (v) crumb.textContent = 'Order #' + v.getAttribute('data-number');
        if (window.__wireTicks) window.__wireTicks(body);
        var h = body.querySelector('#order-h');
        if (h) { h.tabIndex = -1; h.focus(); }
      })
      .catch(function () {
        clearTimeout(slow);
        body.innerHTML = '<p class="note note--error">Couldn’t load this order. Check the connection. <a href="/staff/orders/' + encodeURIComponent(id) + '">Open the order page</a></p>';
      });
  }
  function closeSheet() {
    if (!sheet.open) return;
    if (reduce || !sheet.animate) { sheet.close(); return; }
    var a = sheet.animate([{ opacity: 1 }, { opacity: 0, transform: matchMedia('(max-width: 699px)').matches ? 'translateY(24px)' : 'translateX(24px)' }], { duration: 220, easing: 'ease-in' });
    a.onfinish = function () { sheet.close(); };
  }
  sheet.addEventListener('cancel', function (e) { e.preventDefault(); closeSheet(); });
  sheet.addEventListener('close', function () {
    host.querySelectorAll('.ocard[aria-current]').forEach(function (c) { c.removeAttribute('aria-current'); });
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    if (history.replaceState && /[?&]open=/.test(location.search)) history.replaceState(null, '', '/staff');
  });
  sheet.querySelector('[data-close]').addEventListener('click', closeSheet);
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  host.addEventListener('click', function (e) {
    var a = e.target.closest('[data-order], [data-open]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    var card = a.closest('.ocard');
    openSheet(card.getAttribute('data-id'), a);
  });
  var wantOpen = root.getAttribute('data-open');
  if (wantOpen) {
    var c0 = host.querySelector('.ocard[data-id="' + CSS.escape(wantOpen) + '"]');
    if (c0) { var pane = c0.closest('[data-pane]'); if (pane) showPane(pane.getAttribute('data-pane')); }
    openSheet(wantOpen, c0 && c0.querySelector('[data-order]'));
  }

  // ---- live refresh
  function stamp() {
    status.classList.toggle('is-offline', !navigator.onLine);
    status.textContent = navigator.onLine ? 'Live · updated ' + clockFmt.format(lastGood) : 'Offline · showing orders from ' + clockFmt.format(lastGood);
  }
  function swapIn(html) {
    var before = idsIn('prep');
    var all = Array.prototype.map.call(host.querySelectorAll('.ocard'), function (c) { return c.getAttribute('data-id'); });
    var focused = d.activeElement && d.activeElement.closest && d.activeElement.closest('.ocard');
    var focusId = focused && focused.getAttribute('data-id');
    var tmp = d.createElement('div');
    tmp.innerHTML = html;
    var next = tmp.querySelector('[data-lists]');
    if (!next) return;
    host.replaceChildren(next);
    showPane(shown);
    setCounts();
    var fresh = [];
    host.querySelectorAll('[data-pane="prep"] > .col__list > .ocard').forEach(function (c) {
      if (before.indexOf(c.getAttribute('data-id')) === -1) { c.classList.add('is-new'); fresh.push(c); }
    });
    host.querySelectorAll('.ocard').forEach(function (c) { if (all.indexOf(c.getAttribute('data-id')) === -1 && !c.classList.contains('is-new')) c.classList.add('is-new'); });
    if (fresh.length) {
      announce.textContent = fresh.map(function (c) { return 'New order ' + c.getAttribute('data-number') + ' from ' + c.getAttribute('data-name'); }).join('. ');
    }
    if (focusId) { var again = host.querySelector('.ocard[data-id="' + CSS.escape(focusId) + '"] [data-order]'); if (again) again.focus({ preventScroll: true }); }
    // landed out of sight? a small glass link at the top of the list, never over it
    var scroller = d.querySelector('.scroll') || d.documentElement;
    var off = fresh.filter(function (c) { var r = c.getBoundingClientRect(); return r.top > innerHeight || r.bottom < 0; });
    var btn = host.querySelector('[data-newer]');
    if (off.length && btn) {
      var up = off[0].getBoundingClientRect().bottom < 0;
      btn.textContent = (off.length === 1 ? '1 new order' : off.length + ' new orders') + (up ? ' ↑' : ' ↓');
      btn.hidden = false;
      btn.onclick = function () { off[0].scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); var l = off[0].querySelector('[data-order]'); if (l) l.focus({ preventScroll: true }); btn.hidden = true; };
      var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { btn.hidden = true; io.disconnect(); } }, { root: scroller === d.documentElement ? null : scroller });
      io.observe(off[0]);
    }
  }
  var busy = false, again = false;
  function refresh() {
    if (busy) { again = true; return; }
    if (!navigator.onLine) { stamp(); return; }
    busy = true;
    fetch('/staff?partial=lists', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (r.redirected || r.status === 401) { location.reload(); throw 0; } if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        var tmp = html.match(/data-sig="([^"]+)"/);
        if (!tmp || tmp[1] !== lists().getAttribute('data-sig')) swapIn(html);
        lastGood = new Date();
        errorLine.hidden = true;
        stamp();
      })
      .catch(function (e) { if (e !== 0) errorLine.hidden = false; stamp(); })
      .then(function () { busy = false; if (again) { again = false; refresh(); } });
  }
  errorLine.querySelector('[data-retry]').addEventListener('click', refresh);
  // pushed from the server the moment an order changes
  if (window.EventSource) {
    var es = new EventSource('/staff/stream');
    es.addEventListener('orders', refresh);
    es.onerror = function () { stamp(); };
    addEventListener('pagehide', function () { es.close(); });
  }
  setInterval(function () { if (!d.hidden) refresh(); }, 15000);
  addEventListener('online', refresh);
  addEventListener('offline', stamp);
  d.addEventListener('visibilitychange', function () { if (!d.hidden) refresh(); });
})();
