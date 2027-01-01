/* Placeholders that depend on what this device holds: as many cart lines, orders
   or wall charts as there really are. A classic script, so they stand in place
   before anything else has loaded. */
(function () {
  function read(key) { try { return JSON.parse(localStorage.getItem('prs:' + key)) || null; } catch (e) { return null; } }
  function times(n, s) { return new Array(n + 1).join(s); }
  function bar(w) { return '<i class="sh w' + w + '"></i>'; }
  function $(s) { return document.querySelector(s); }
  var page = document.body.dataset.page, sheet = '<i class="sh sheet"></i>';
  var cart = read('cart'), lines = cart && Array.isArray(cart.lines) ? cart.lines : [];
  var said = function (t) { return '<p class="sr-only" role="status">' + t + '</p>'; };
  var hold = window.prsHold = {
    line: '<li class="sk" aria-hidden="true"><span class="preview small">' + sheet + '</span><div class="line-info"><a>' + bar(4) + '</a><p>' + bar(3) + '</p><p>' + bar(4) + '</p><div class="line-buy"><i class="sh pill"></i>' + bar(2) + '</div></div></li>',
    orders: function (n) {
      return said('Loading your orders') + '<ul class="mine-list">' + times(Math.min(n, 4), '<li class="note-card mine sk" aria-hidden="true"><div class="card-top"><span class="mine-id">' + bar(4) + '<small>' + bar(4) + '</small></span><i class="sh pill"></i></div><div class="meter"></div><div class="mine-body"><span class="stacked"><span class="mini">' + sheet + '</span></span><span><strong>' + bar(5) + '</strong><small>' + bar(4) + '</small></span><data>' + bar(5) + '</data></div><div class="btn-row"><i class="sh btn-bar half"></i><i class="sh btn-bar half"></i></div></li>') + '</ul><p class="forget-hold sk" aria-hidden="true">' + bar(3) + '<i class="sh pill"></i></p>';
    },
    order: said('Loading your order') + '<div class="split order-cards" aria-hidden="true"><div class="stack"><div class="note-card stack sk"><div class="card-top"><h2>' + bar(5) + '</h2><i class="sh pill"></i></div><ol class="timeline">' + times(6, '<li><i></i><span><strong>' + bar(3) + '</strong><small>' + bar(2) + '</small></span></li>') + '</ol></div></div><div class="note-card stack sk"><h2>' + bar(3) + '</h2><ul class="review">' + times(2, '<li><span class="mini">' + sheet + '</span><span><strong>' + bar(4) + '</strong><small>' + bar(3) + '</small></span><data>' + bar(5) + '</data></li>') + '</ul>' + times(4, '<p>' + bar(5) + '</p>') + '</div></div>',
  };

  if (page === 'cart' && lines.length) $('[data-cart]').innerHTML = said('Loading your cart') + '<ul class="lines">' + times(Math.min(lines.length, 6), hold.line) + '</ul><div class="cart-foot sk" aria-hidden="true"><p class="sum">' + bar(2) + bar(2) + '</p><p class="fee">' + bar(5) + '</p><div class="btn-row"><i class="sh btn-bar half"></i><i class="sh btn-bar half"></i></div></div>';
  if (page === 'checkout' && lines.length) {
    $('[data-checkout-form]').innerHTML = said('Loading your order summary') + '<ol class="steps sk" aria-hidden="true">' + times(3, '<li><span></span>' + bar(3) + '</li>') + '</ol><div class="fold peek sk" aria-hidden="true"><div class="peek-hold"><span class="stacked">' + times(Math.min(lines.length, 3), '<span class="mini">' + sheet + '</span>') + '</span><span class="peek-text"><strong>' + bar(4) + '</strong><small>' + bar(3) + '</small></span>' + bar(2) + '</div></div><div class="note-card form-hold sk" aria-hidden="true"><h2>' + bar(3) + '</h2>' + times(3, '<i class="sh field-sh"></i>') + '<i class="sh btn-bar"></i></div>';
  }
  if (page === 'order') {
    var mine = read('mine'), n = Array.isArray(mine) ? mine.length : 0, q = new URLSearchParams(location.search), plain = function (s) { return String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    var ref = q.get('ref') || q.get('placed');
    if (ref && n && mine.some(function (m) { return plain(m.reference) === plain(ref); })) { $('[data-track]').hidden = $('[data-mine]').hidden = true; $('[data-order]').innerHTML = hold.order; }
    else if (n && !ref) $('[data-mine]').innerHTML = hold.orders(n);
  }
  if (page === 'wall') {
    var wall = read('wall'), groups = wall && Array.isArray(wall.groups) ? wall.groups.filter(function (g) { return g.items && g.items.length; }) : [];
    if (!groups.length) return;
    var stage = $('.stage-wall'), board = $('.board'), scroller = $('.wall-scroll'), phone = matchMedia('(max-width: 767px)').matches, rows = wall.rows === 1 ? 1 : 2, h;
    stage.classList.remove('empty'); $('.wall-start').hidden = true;
    if (phone) {
      var full = stage.clientWidth - 32; h = (full - 14) / 2 * 17 / 11;
      board.style.setProperty('--full', full + 'px'); board.classList.toggle('line', rows === 1);
      $('.wall-tabs').innerHTML = groups.map(function () { return '<i class="sh tab-sh sk"></i>'; }).join('');
      groups = groups.slice(0, 1);
    } else {
      var tall = scroller.clientHeight - 104, room = scroller.clientWidth - 96, most = Math.min(340, (tall - (rows - 1) * 14) / rows), least = Math.min(most, rows === 1 ? 190 : 140);
      var wide = function (x) { return groups.reduce(function (sum, g) { return sum + Math.max(Math.ceil(g.items.length / rows) * (x * 11 / 17 + 12), 60 + (g.title.length || 16) * 9.5) + 34; }, 0); };
      for (h = most; h > least && wide(h) > room;) h -= 3;
      h = Math.max(h, least);
    }
    board.style.setProperty('--h', h + 'px'); board.style.setProperty('--rows', rows);
    board.innerHTML = groups.map(function (g) { return '<section class="group" aria-hidden="true"><div class="strip-head sk">' + '<i class="sh head-sh"></i></div><ul>' + times(Math.min(g.items.length, 12), '<li class="pin sk"><i class="sh sheet"></i></li>') + '</ul></section>'; }).join('');
  }
})();
