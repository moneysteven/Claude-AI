// Motion helpers for the staff app. Every duration and curve is read from the tokens in motion.css,
// so nothing here invents a number. With reduced motion, things only fade (120ms) and numbers are set
// at once. Nothing waits on an animation before showing content or moving focus.
(function () {
  var d = document, root = d.documentElement;
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var M = (window.PBSMotion = {});
  var REDUCED_MS = 120; // the add-on's figure for reduced motion
  M.reduce = function () { return !!(mq && mq.matches); };

  // ---- tokens
  var css = null, cache = {};
  var prop = function (name) { css = css || getComputedStyle(root); return css.getPropertyValue(name).trim(); };
  M.ms = function (name) {
    if (cache[name] == null) { var v = prop(name); cache[name] = (parseFloat(v) || 0) * (/ms$/.test(v) ? 1 : /s$/.test(v) ? 1000 : 1); }
    return cache[name];
  };
  M.ease = function (name) { return prop(name) || 'ease-out'; };
  M.px = function (name) { return parseFloat(prop(name)) || 0; };
  // the same curve for numbers counted in JavaScript (a small cubic-bezier solver)
  function bezier(str) {
    var m = /cubic-bezier\(([^)]+)\)/.exec(str || '');
    var p = m ? m[1].split(',').map(Number) : [0.22, 1, 0.36, 1];
    var cx = 3 * p[0], bx = 3 * (p[2] - p[0]) - cx, ax = 1 - cx - bx, cy = 3 * p[1], by = 3 * (p[3] - p[1]) - cy, ay = 1 - cy - by;
    var x = function (t) { return ((ax * t + bx) * t + cx) * t; }, y = function (t) { return ((ay * t + by) * t + cy) * t; };
    return function (X) {
      var lo = 0, hi = 1, t = X;
      for (var i = 0; i < 20; i++) { var v = x(t); if (Math.abs(v - X) < 1e-4) break; if (v < X) lo = t; else hi = t; t = (lo + hi) / 2; }
      return y(t);
    };
  }

  // ---- numbers: J$13,900 · 12 · 7 h 48 min. Counted once, from 0 (or from the last value shown)
  function parse(text) {
    var t = String(text).trim(), m;
    if (/^J\$/.test(t)) return { kind: 'money', v: Math.round(parseFloat(t.replace(/[^\d.]/g, '')) * 100) || 0 };
    if ((m = /^(?:(\d+) h)?\s*(?:(\d+) min)?$/.exec(t)) && (m[1] || m[2])) return { kind: 'dur', v: (Number(m[1]) || 0) * 60 + (Number(m[2]) || 0) };
    if (/^\d[\d,]*$/.test(t)) return { kind: 'int', v: Number(t.replace(/,/g, '')) };
    return null;
  }
  function format(kind, v) {
    v = Math.round(v);
    if (kind === 'money') return 'J$' + Math.round(v / 100).toLocaleString('en-US');
    if (kind === 'dur') { var h = Math.floor(v / 60), r = v % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; }
    return v.toLocaleString('en-US');
  }
  // count el from `fromText` to its own text in 600ms; the exact final text is always restored
  M.countUp = function (el, fromText) {
    var finalText = el.textContent, to = parse(finalText), from = fromText == null ? { v: 0 } : parse(fromText);
    if (!to || !from || from.v === to.v || M.reduce() || d.hidden) return;
    var dur = M.ms('--motion-number'), ease = bezier(M.ease('--motion-ease-out')), t0 = null;
    el.textContent = format(to.kind, from.v);
    function step(now) {
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / dur);
      if (k >= 1) { el.textContent = finalText; return; }
      el.textContent = format(to.kind, from.v + (to.v - from.v) * ease(k));
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  };
  // [data-count="key"]: counts up when it first appears in this session, or from the old value when it changed
  M.counts = function (scope) {
    (scope || d).querySelectorAll('[data-count]').forEach(function (el) {
      var key = 'pbs-count:' + el.getAttribute('data-count'), last = null;
      try { last = sessionStorage.getItem(key); sessionStorage.setItem(key, el.textContent.trim()); } catch (e) {}
      if (last === el.textContent.trim()) return;
      M.countUp(el, last);
    });
  };

  // ---- a message line: fades in (150ms); a changed message cross-fades in 150ms
  M.message = function (el, text) {
    if (!el) return;
    var had = !el.hidden && el.textContent.trim();
    var show = function () {
      el.textContent = text; el.hidden = !text;
      if (text) { el.classList.remove('m-msg-in'); void el.offsetWidth; el.classList.add('m-msg-in'); }
    };
    if (!had || !text || !el.animate) return show();
    var half = (M.reduce() ? REDUCED_MS : M.ms('--motion-fast')) / 2;
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: half, easing: 'linear' }).onfinish = function () {
      el.textContent = text;
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: half, easing: 'linear' });
    };
  };
  // a wrong password: the field moves 4px left and right twice in 200ms (never under reduced motion)
  M.shake = function (el) {
    if (!el || M.reduce()) return;
    el.classList.remove('m-shake'); void el.offsetWidth; el.classList.add('m-shake');
    el.addEventListener('animationend', function done() { el.classList.remove('m-shake'); el.removeEventListener('animationend', done); });
  };
  // an inline "Saved" (or "Paid"): fades in, stays 2s, fades out
  M.flashText = function (el, text) {
    if (!el) return;
    el.textContent = text; el.classList.add('is-on');
    clearTimeout(el.__t); el.__t = setTimeout(function () { el.classList.remove('is-on'); }, 2000);
  };

  // ---- rows a script puts on the page: the first time, the first 6 rise 40ms apart; later, one quick fade
  M.listIn = function (list, first) {
    if (first) Array.prototype.slice.call(list.children, 0, 6).forEach(function (el, i) { el.style.setProperty('--i', i); el.classList.add('m-enter'); });
    else { list.classList.remove('m-fade'); void list.offsetWidth; list.classList.add('m-fade'); }
  };
  // an empty state that has just appeared ("All caught up…"): one fade and 8px rise
  M.emptyIn = function (scope, before) {
    (scope || d).querySelectorAll('.empty, .empty--small').forEach(function (el) {
      if (before && before.indexOf(el.textContent.trim()) >= 0) return;
      el.classList.add('m-empty');
    });
  };
  M.emptyTexts = function (scope) { return Array.prototype.map.call((scope || d).querySelectorAll('.empty, .empty--small'), function (el) { return el.textContent.trim(); }); };
  // loading rows: shown only after 300ms and, once shown, kept for at least 300ms (no flicker)
  M.loading = function (box, html) {
    var shownAt = 0;
    var t = setTimeout(function () { box.innerHTML = html; shownAt = Date.now(); }, 300);
    return function (fn) {
      clearTimeout(t);
      var wait = shownAt ? Math.max(0, 300 - (Date.now() - shownAt)) : 0;
      if (wait) setTimeout(fn, wait); else fn();
    };
  };

  // ---- an order card travelling between New, Preparing and Ready (and on to Done today)
  var visible = function (scope) { return Array.prototype.filter.call(scope.querySelectorAll('.ocard[data-id]'), function (c) { return c.getClientRects().length > 0; }); };
  function flip(scope, update) {
    var first = {};
    visible(scope).forEach(function (c) { first[c.getAttribute('data-id')] = { el: c, rect: c.getBoundingClientRect() }; });
    update();
    var moves = [], seen = {};
    visible(scope).forEach(function (c) { var id = c.getAttribute('data-id'), f = first[id]; seen[id] = 1; if (f) moves.push([c, f.rect, c.getBoundingClientRect()]); });
    var dur = M.ms('--motion-slow'), ease = M.ease('--motion-ease-out');
    moves.forEach(function (m) {
      var dx = m[1].left - m[2].left, dy = m[1].top - m[2].top;
      if (!dx && !dy) return;
      m[0].style.willChange = 'transform';
      var a = m[0].animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: dur, easing: ease });
      a.onfinish = a.oncancel = function () { m[0].style.willChange = ''; };
    });
    // a card that left the open columns (handed over to the folded Done list): it fades where it was (240ms)
    Object.keys(first).forEach(function (id) {
      if (seen[id]) return;
      var g = first[id].el, r = first[id].rect;
      g.setAttribute('aria-hidden', 'true'); g.inert = true;
      g.style.cssText += ';position:fixed;margin:0;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;pointer-events:none;';
      d.body.appendChild(g);
      var a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: M.ms('--motion-base'), easing: M.ease('--motion-ease-exit'), fill: 'forwards' });
      a.onfinish = a.oncancel = function () { g.remove(); };
    });
  }
  // the card moves with a FLIP (measure once, update, then play transforms): it held 60fps at 1440 and
  // 390, where a View Transition's full-screen snapshot did not
  M.move = function (scope, update) {
    if (M.reduce() || d.hidden) { update(); return; }
    flip(scope, update);
  };

  // ---- leaving a full-screen moment (Welcome, the thanks): fade out (240ms, or 120ms with reduced motion), then go
  M.leave = function (el, href) {
    if (!el.animate || d.hidden) { location.href = href; return; }
    var r = M.reduce();
    var a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: r ? REDUCED_MS : M.ms('--motion-base'), easing: r ? 'linear' : M.ease('--motion-ease-exit'), fill: 'forwards' });
    a.onfinish = function () { location.href = href; };
  };

  // ---- keyboard users get the same press on Enter and Space
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var b = e.target.closest && e.target.closest('.btn, .result');
    if (!b) return;
    b.classList.add('is-pressed');
    setTimeout(function () { b.classList.remove('is-pressed'); }, M.ms('--motion-fast'));
  });

  // ---- after a page change, focus the page's heading (unless something else already has focus)
  function onReady() {
    M.counts();
    var a = d.activeElement;
    if (a && a !== d.body && a !== root) return;
    var h = d.querySelector('main h1');
    if (!h || d.querySelector('[autofocus]')) return;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', onReady); else onReady();
})();
