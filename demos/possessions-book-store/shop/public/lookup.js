// Look up a book: results as you type (cover, title, level, how many are in), on Home and on
// the Look up page. Enter opens the full list. Covers fall back to the illustrated cover.
(function () {
  var d = document;
  d.querySelectorAll('[data-lookup]').forEach(function (box) {
    var input = box.querySelector('[data-lookup-input]'), list = box.querySelector('[data-lookup-list]');
    if (!input || !list) return;
    var seq = 0, timer = null, shown = false;
    var M = window.PBSMotion;
    var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    function row(b) {
      var n = !b.counted ? '<span class="stock-n">Not counted yet</span>' : b.qty > 0 ? '<span class="stock-n">In stock: ' + b.qty + '</span>' : '<span class="stock-n is-out">Out of stock</span>';
      return '<div class="find-row"><span class="thumb ' + (b.img ? '' : b.cls) + '" style="--cv:' + esc(b.color) + '" aria-hidden="true">' + (b.img ? '<img src="' + esc(b.img) + '" alt="" width="32" height="44" onerror="this.parentNode.classList.add(\'' + esc(b.cls) + '\');this.remove()">' : '') + '</span><span><b>' + esc(b.name) + '</b><span class="meta">' + esc(b.level) + (b.author ? ' · ' + esc(b.author) : '') + '</span></span>' + n + '</div>';
    }
    // the first results rise in, 40ms apart (at most 6); after that a new search just fades in once
    function put(html, rows) {
      list.innerHTML = html;
      if (M && rows) M.listIn(list, !shown);
      if (M && !rows) M.emptyIn(list);
      shown = !!rows;
    }
    function run() {
      var q = input.value.trim();
      if (!q) { list.innerHTML = ''; shown = false; return; }
      var my = ++seq;
      var done = M ? M.loading(list, '<div class="placeholder" aria-hidden="true"><i></i><i></i></div>') : function (fn) { fn(); };
      fetch('/staff/lookup.json?q=' + encodeURIComponent(q), { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (rows) {
          done(function () {
            if (my !== seq) return;
            if (rows.length) put(rows.map(row).join('') + (rows.length >= 8 ? '<p style="margin-top:8px"><a href="/staff/lookup?q=' + encodeURIComponent(q) + '">See every match</a></p>' : ''), true);
            else put('<p class="empty--small">Nothing matches “' + esc(q) + '”. Try part of the title, the author or the ISBN.</p>', false);
          });
        })
        .catch(function () { done(function () { if (my === seq) put('<p class="empty--small">Couldn’t load this. Check the connection and try again.</p>', false); }); });
    }
    // wait until typing pauses (150ms), so the list isn't redrawn on every key
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 150); });
  });
})();
