/*
  Glass pickers for the dashboard's time and date fields.

  A field is a button: <button class="tchip" data-pick="time" value="19:00">.
  Tapping it grows a frosted-glass panel out of the button, with spinning
  wheels for a time or a calendar for a date. The value updates as you
  choose, and each change fires an "input" event on the button, so the
  dashboard's usual autosave picks it up. Read it with button.value.

  Optional attributes on the button:
    data-step="15"   minutes between choices on the minute wheel (default 5)
    data-min="2026-12-24"   the earliest date that can be picked
    data-clear       shows a Clear button, for a date that can be left empty
    data-ph="No end date"   what the button says while it has no value
    data-title="Monday opens"   heading on the panel, and the button's name
*/
(function (root) {
  "use strict";
  var doc = document;
  var reduce = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var narrow = root.matchMedia ? root.matchMedia("(max-width: 760px)") : { matches: false };
  var ROW = 40;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var SPRING = "cubic-bezier(.2, .8, .2, 1)";
  var cur = null;

  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var isTime = function (v) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(v || ""); };
  var isDate = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || ""); };
  var utc = function (v) { return new Date(Date.UTC(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10))); };
  var iso = function (y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); };
  var addDays = function (v, n) { var d = utc(v); d.setUTCDate(d.getUTCDate() + n); return iso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
  var still = function () { return reduce.matches || !doc.body.animate; };

  // The dashboard replaces this with the restaurant's own date.
  var api = {
    today: function () { var d = new Date(); return iso(d.getFullYear(), d.getMonth(), d.getDate()); }
  };

  /* ---------- What a field shows ---------- */
  function timeText(v) {
    if (!isTime(v)) return "";
    var h = +v.slice(0, 2);
    return (h % 12 || 12) + ":" + v.slice(3) + " " + (h < 12 ? "AM" : "PM");
  }
  function dateText(v) {
    if (!isDate(v)) return "";
    var d = utc(v), y = +api.today().slice(0, 4);
    return DAYS[d.getUTCDay()].slice(0, 3) + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3) + (d.getUTCFullYear() !== y ? " " + d.getUTCFullYear() : "");
  }
  function inner(type, v, ph) {
    var t = type === "time" ? timeText(v) : dateText(v);
    if (!t) return '<span class="ph">' + esc(ph || (type === "time" ? "Set time" : "Pick a date")) + "</span>";
    return type === "time" ? esc(t.slice(0, -3)) + '<span class="ap">' + t.slice(-2) + "</span>" : esc(t);
  }
  function name(title, type, v, ph) {
    return title + ", " + ((type === "time" ? timeText(v) : dateText(v)) || ph || "not set");
  }

  // The HTML for a field. extra is a string of attributes, already escaped.
  api.field = function (type, value, o) {
    o = o || {};
    var title = o.title || (type === "time" ? "Time" : "Date");
    return '<button type="button" class="tchip ' + (type === "date" ? "tdate" : "ttime") + (o.cls ? " " + o.cls : "") + '" data-pick="' + type + '"' +
      ' value="' + esc(value || "") + '" data-title="' + esc(title) + '" aria-haspopup="dialog" aria-expanded="false"' +
      ' aria-label="' + esc(name(title, type, value, o.ph)) + '"' +
      (o.step ? ' data-step="' + o.step + '"' : "") + (o.min ? ' data-min="' + esc(o.min) + '"' : "") +
      (o.clear ? " data-clear" : "") + (o.ph ? ' data-ph="' + esc(o.ph) + '"' : "") + (o.attrs || "") + ">" +
      inner(type, value, o.ph) + "</button>";
  };

  function commit(c, v) {
    var b = c.btn;
    if (v === b.value) return;
    b.value = v;
    b.innerHTML = inner(c.type, v, b.getAttribute("data-ph"));
    b.setAttribute("aria-label", name(b.getAttribute("data-title"), c.type, v, b.getAttribute("data-ph")));
    c.changed = true;
    b.dispatchEvent(new Event("input", { bubbles: true }));
  }

  /* ---------- Opening and closing: the panel grows out of the field ---------- */
  function morph(from, to) {
    var dx = from.left + from.width / 2 - (to.left + to.width / 2);
    var dy = from.top + from.height / 2 - (to.top + to.height / 2);
    var sx = Math.max(0.12, from.width / to.width), sy = Math.max(0.08, from.height / to.height);
    return "translate(" + dx.toFixed(1) + "px, " + dy.toFixed(1) + "px) scale(" + sx.toFixed(3) + ", " + sy.toFixed(3) + ")";
  }

  function place(c) {
    var p = c.p, sheet = narrow.matches;
    p.classList.toggle("as-sheet", sheet);
    if (sheet) { p.style.left = p.style.top = ""; return; }
    var r = c.btn.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    var vw = doc.documentElement.clientWidth, vh = root.innerHeight, gap = 10;
    var below = r.bottom + gap + h <= vh - 12 || r.top - gap - h < 12;
    var top = below ? r.bottom + gap : r.top - gap - h;
    p.style.left = Math.round(Math.max(12, Math.min(r.left + r.width / 2 - w / 2, vw - w - 12))) + "px";
    p.style.top = Math.round(Math.max(12, Math.min(top, vh - h - 12))) + "px";
    c.below = below;
  }

  function scroller(el) {
    for (var n = el.parentElement; n && n !== doc.body; n = n.parentElement) {
      var s = getComputedStyle(n).overflowY;
      if ((s === "auto" || s === "scroll") && n.scrollHeight > n.clientHeight) return n;
    }
    return doc.scrollingElement || doc.documentElement;
  }

  function open(btn) {
    if (cur && cur.btn === btn) return close(false, true);
    if (cur) close(true);
    var type = btn.getAttribute("data-pick");
    var p = doc.createElement("div");
    var title = btn.getAttribute("data-title") || (type === "time" ? "Time" : "Date");
    p.className = "gp gp-" + type;
    p.setAttribute("role", "dialog");
    p.setAttribute("aria-label", title);
    var top = typeof p.showPopover === "function";
    if (top) p.setAttribute("popover", "manual");
    (btn.closest("dialog") || doc.body).appendChild(p);
    var c = cur = { btn: btn, type: type, p: p, title: title, changed: false };
    (type === "time" ? buildTime : buildDate)(c);
    if (top) p.showPopover();
    place(c);
    if (c.ready) c.ready();
    btn.setAttribute("aria-expanded", "true");
    btn.classList.add("picking");

    var from = btn.getBoundingClientRect(), to = p.getBoundingClientRect();
    if (still()) {
      if (p.animate) p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 });
    } else {
      // Out of the field, overshooting a little and settling, like a drop of liquid.
      p.animate([
        { transform: morph(from, to), opacity: 0, borderRadius: "18px" },
        { opacity: 1, offset: 0.2 },
        { transform: "translate(0, 0) scale(1.035, .97)", offset: 0.56 },
        { transform: "scale(.992, 1.01)", offset: 0.8 },
        { transform: "none", opacity: 1, borderRadius: getComputedStyle(p).borderRadius }
      ], { duration: 580, easing: SPRING });
      c.body.animate([
        { opacity: 0, transform: "translateY(" + (c.below === false ? 8 : -8) + "px) scale(.97)" },
        { opacity: 1, transform: "none" }
      ], { duration: 380, delay: 110, easing: SPRING, fill: "backwards" });
    }

    // On a phone the panel sits at the bottom: keep the field in view above it.
    if (narrow.matches) {
      var gapAbove = to.top - 16 - from.bottom;
      if (gapAbove < 0) scroller(btn).scrollBy({ top: -gapAbove, behavior: still() ? "auto" : "smooth" });
    }
    var f = c.focus && c.focus();
    if (f) f.focus({ preventScroll: true });
  }

  function close(instant, refocus) {
    var c = cur;
    if (!c) return;
    cur = null;
    var b = c.btn, p = c.p;
    b.setAttribute("aria-expanded", "false");
    b.classList.remove("picking");
    p.style.pointerEvents = "none";
    var done = function () {
      if (p.hidePopover && p.matches(":popover-open")) p.hidePopover();
      p.remove();
    };
    if (refocus && b.isConnected) b.focus({ preventScroll: true });
    if (instant || still() || !b.isConnected) return done();
    var from = p.getBoundingClientRect(), to = b.getBoundingClientRect();
    var a = p.animate([
      { transform: "none", opacity: 1 },
      { transform: "scale(1.025, .975)", opacity: 1, offset: 0.22 },
      { transform: morph(to, from), opacity: 0 }
    ], { duration: 300, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "forwards" });
    a.onfinish = done;
    // The field takes the drop back in with a small wobble.
    b.animate([
      { transform: "none" },
      { transform: "scale(1.07, .92)", offset: 0.55 },
      { transform: "scale(.98, 1.03)", offset: 0.78 },
      { transform: "none" }
    ], { duration: 520, delay: 160, easing: "ease-out" });
  }

  /* ---------- Time: three wheels ---------- */
  // A looping wheel repeats its list, starts in the middle copy, and quietly
  // jumps back to the middle whenever it comes to rest, so it never runs out.
  var LOOPS = 7;
  function wheelHTML(label, items, cls, loop) {
    var html = "", reps = loop ? LOOPS : 1;
    for (var r = 0, k = 0; r < reps; r++) {
      for (var i = 0; i < items.length; i++, k++) html += '<div class="wi" data-i="' + k + '">' + items[i] + "</div>";
    }
    return '<div class="wheel' + (cls ? " " + cls : "") + '" role="spinbutton" tabindex="0" aria-label="' + label + '"><div class="wpad"></div>' + html + '<div class="wpad"></div></div>';
  }

  function Wheel(el, labels, start, loop, onPick) {
    var items = el.querySelectorAll(".wi"), n = labels.length, home = loop ? Math.floor(LOOPS / 2) * n : 0;
    var last = -1, target = home + start, raf = 0, acc = 0, idle = 0;
    var clamp = function (i) { return Math.max(0, Math.min(items.length - 1, i)); };
    function go(i, smooth) {
      target = clamp(i);
      el.scrollTo({ top: target * ROW, behavior: smooth && !still() ? "smooth" : "auto" });
    }
    function paint() {
      raf = 0;
      var pos = el.scrollTop / ROW;
      // Only rows near the lens can be seen; the rest are clipped by the wheel.
      for (var i = Math.max(0, Math.floor(pos) - 4), to = Math.min(items.length - 1, Math.ceil(pos) + 4); i <= to; i++) {
        var d = i - pos, a = Math.abs(d);
        // Curve the list away from you, like the face of a drum.
        items[i].style.transform = "translateY(" + (d * a * -2.2).toFixed(2) + "px) rotateX(" + (-d * 22).toFixed(2) + "deg) scale(" + (1 - a * 0.05).toFixed(3) + ")";
        items[i].style.opacity = Math.max(0, 1 - a * 0.3).toFixed(3);
      }
      var k = clamp(Math.round(pos));
      if (k !== last) {
        var changed = last < 0 || k % n !== last % n;
        if (last >= 0) items[last].classList.remove("on");
        items[k].classList.add("on");
        last = k;
        if (changed) {
          el.setAttribute("aria-valuenow", k % n);
          el.setAttribute("aria-valuetext", labels[k % n]);
          onPick();
        }
      }
    }
    function settle() {
      acc = 0;
      if (loop && last >= 0 && Math.floor(last / n) !== LOOPS >> 1) {
        var k = home + (last % n);
        items[last].classList.remove("on");
        items[k].classList.add("on");
        last = k;
        el.scrollTop = k * ROW;
      }
      target = last;
    }
    el.addEventListener("scroll", function () {
      if (!raf) raf = requestAnimationFrame(paint);
      clearTimeout(idle);
      idle = setTimeout(settle, 160);
    }, { passive: true });
    // A mouse wheel moves one step a notch; a trackpad moves as far as you swipe.
    el.addEventListener("wheel", function (e) {
      e.preventDefault();
      var dy = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
      if (Math.abs(dy) >= 50) { acc = 0; go(target + (dy > 0 ? 1 : -1), true); return; }
      acc += dy;
      if (Math.abs(acc) >= 26) { go(target + (acc > 0 ? 1 : -1), true); acc = 0; }
    }, { passive: false });
    el.addEventListener("click", function (e) {
      var it = e.target.closest(".wi");
      if (it) go(+it.getAttribute("data-i"), true);
    });
    el.addEventListener("keydown", function (e) {
      var key = e.key, step = { ArrowUp: -1, ArrowDown: 1, PageUp: -4, PageDown: 4 }[key], base = target - (target % n);
      if (step) { e.preventDefault(); go(target + step, true); }
      else if (key === "Home") { e.preventDefault(); go(base, true); }
      else if (key === "End") { e.preventDefault(); go(base + n - 1, true); }
    });
    el.setAttribute("aria-valuemin", 0);
    el.setAttribute("aria-valuemax", n - 1);
    return {
      get: function () { return last < 0 ? -1 : last % n; },
      jump: function () { el.scrollTop = (home + start) * ROW; paint(); }
    };
  }

  function buildTime(c) {
    var step = Math.max(1, Math.min(30, +c.btn.getAttribute("data-step") || 5));
    var v = isTime(c.btn.value) ? c.btn.value : "12:00";
    var h = +v.slice(0, 2), m = +v.slice(3);
    var hours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], mins = [];
    for (var i = 0; i < 60; i += step) mins.push(i);
    if (mins.indexOf(m) === -1) { mins.push(m); mins.sort(function (a, b) { return a - b; }); }
    var mLabels = mins.map(pad), hLabels = hours.map(String);

    c.p.innerHTML = '<div class="gp-in">' +
      '<div class="gp-h"><span class="gp-t">' + esc(c.title) + '</span><button type="button" class="gp-done">Done</button></div>' +
      '<div class="wheels"><div class="wsel" aria-hidden="true"></div>' +
      wheelHTML("Hour", hLabels, "", true) + '<span class="wcolon" aria-hidden="true">:</span>' + wheelHTML("Minutes", mLabels, "", mins.length > 2) +
      wheelHTML("AM or PM", ["AM", "PM"], "wap", false) +
      "</div></div>";
    c.body = c.p.querySelector(".gp-in");
    var els = c.p.querySelectorAll(".wheel"), ws = [];
    var pick = function () {
      if (ws.length < 3 || ws[0].get() < 0 || ws[1].get() < 0 || ws[2].get() < 0) return;
      commit(c, pad(hours[ws[0].get()] % 12 + (ws[2].get() ? 12 : 0)) + ":" + pad(mins[ws[1].get()]));
    };
    ws.push(Wheel(els[0], hLabels, hours.indexOf(h % 12 || 12), true, pick));
    ws.push(Wheel(els[1], mLabels, mins.indexOf(m), mins.length > 2, pick));
    ws.push(Wheel(els[2], ["AM", "PM"], h < 12 ? 0 : 1, false, pick));
    c.ready = function () { ws.forEach(function (w) { w.jump(); }); };
    c.focus = function () { return els[0]; };
    c.p.querySelector(".gp-done").addEventListener("click", function () { close(false, true); });
  }

  /* ---------- Date: a month at a time ---------- */
  var CHEV = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '"/></svg>'; };

  function buildDate(c) {
    var min = c.btn.getAttribute("data-min") || "", today = api.today();
    var sel = isDate(c.btn.value) ? c.btn.value : "";
    var base = sel || (min > today ? min : today);
    c.y = +base.slice(0, 4); c.m = +base.slice(5, 7) - 1;
    c.p.innerHTML = '<div class="gp-in">' +
      '<div class="gp-h"><span class="gp-month" aria-live="polite"></span><span class="gp-nav">' +
      '<button type="button" class="gp-arrow" data-dir="-1" aria-label="Previous month">' + CHEV(-1) + "</button>" +
      '<button type="button" class="gp-arrow" data-dir="1" aria-label="Next month">' + CHEV(1) + "</button></span></div>" +
      '<div class="gp-wd" aria-hidden="true">' + ["S", "M", "T", "W", "T", "F", "S"].map(function (d) { return "<span>" + d + "</span>"; }).join("") + "</div>" +
      '<div class="gp-grid"></div>' +
      '<div class="gp-f">' + (c.btn.hasAttribute("data-clear") ? '<button type="button" class="gp-link" data-gp="clear">Clear</button>' : "<span></span>") +
      '<button type="button" class="gp-link" data-gp="today">Today</button></div></div>';
    c.body = c.p.querySelector(".gp-in");
    var grid = c.p.querySelector(".gp-grid");

    function month(dir, focusDate) {
      var y = c.y, m = c.m, first = new Date(Date.UTC(y, m, 1)).getUTCDay(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      var sel = c.btn.value, html = "";
      for (var i = 0; i < first; i++) html += "<span></span>";
      for (var d = 1; d <= n; d++) {
        var v = iso(y, m, d), wd = (first + d - 1) % 7, off = min && v < min;
        html += '<button type="button" class="gd' + (v === today ? " today" : "") + (v === sel ? " on" : "") + '" data-date="' + v + '" tabindex="-1"' +
          ' aria-label="' + DAYS[wd] + " " + d + " " + MONTHS[m] + " " + y + (v === today ? ", today" : "") + '"' + (v === sel ? ' aria-pressed="true"' : "") + (off ? " disabled" : "") + ">" + d + "</button>";
      }
      for (var j = first + n; j < 42; j++) html += "<span></span>";
      grid.innerHTML = html;
      c.p.querySelector(".gp-month").textContent = MONTHS[m] + " " + y;
      c.p.querySelector('[data-dir="-1"]').disabled = !!min && iso(y, m, 1) <= min.slice(0, 8) + "01";
      var f = grid.querySelector('[data-date="' + focusDate + '"]:not(:disabled)') || grid.querySelector(".gd.on:not(:disabled)") ||
        grid.querySelector(".gd.today:not(:disabled)") || grid.querySelector(".gd:not(:disabled)");
      if (f) f.tabIndex = 0;
      if (dir && !still()) grid.animate([{ opacity: 0, transform: "translateX(" + dir * 32 + "px)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: SPRING });
      return f;
    }
    function shift(dir, focusDate) {
      var d = new Date(Date.UTC(c.y, c.m + dir, 1));
      c.y = d.getUTCFullYear(); c.m = d.getUTCMonth();
      return month(dir, focusDate);
    }
    function choose(v) {
      commit(c, v);
      var b = grid.querySelector('[data-date="' + v + '"]');
      grid.querySelectorAll(".gd.on").forEach(function (x) { x.classList.remove("on"); x.removeAttribute("aria-pressed"); });
      if (b) { b.classList.add("on"); b.setAttribute("aria-pressed", "true"); }
      setTimeout(function () { if (cur === c) close(false, true); }, still() ? 0 : 260);
    }

    c.p.addEventListener("click", function (e) {
      var t = e.target.closest("button");
      if (!t || t.disabled) return;
      if (t.hasAttribute("data-dir")) return shift(+t.getAttribute("data-dir"));
      if (t.hasAttribute("data-date")) return choose(t.getAttribute("data-date"));
      var g = t.getAttribute("data-gp");
      if (g === "clear") { commit(c, ""); close(false, true); }
      if (g === "today") {
        if (min && today < min) return;
        if (c.y !== +today.slice(0, 4) || c.m !== +today.slice(5, 7) - 1) { c.y = +today.slice(0, 4); c.m = +today.slice(5, 7) - 1; month(0); }
        choose(today);
      }
    });
    grid.addEventListener("keydown", function (e) {
      var t = e.target.closest(".gd");
      var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!t || !step) return;
      e.preventDefault();
      var v = addDays(t.getAttribute("data-date"), step);
      if (min && v < min) return;
      var next = grid.querySelector('[data-date="' + v + '"]');
      if (!next) next = shift(step > 0 ? 1 : -1, v);
      else { t.tabIndex = -1; next.tabIndex = 0; }
      if (next) next.focus();
    });
    var first = month(0);
    c.focus = function () { return first; };
    var tb = c.p.querySelector('[data-gp="today"]');
    if (min && today < min) tb.disabled = true;
  }

  /* ---------- Wiring ---------- */
  doc.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-pick]");
    if (b && !b.disabled) { e.preventDefault(); open(b); }
  });
  doc.addEventListener("keydown", function (e) {
    if (cur && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(false, true); return; }
    var b = e.target.closest && e.target.closest("[data-pick]");
    if (b && (e.key === "ArrowDown" || e.key === "ArrowUp") && !cur) { e.preventDefault(); open(b); }
  }, true);
  doc.addEventListener("pointerdown", function (e) {
    if (!cur || cur.p.contains(e.target) || cur.btn.contains(e.target)) return;
    // Tapping another field opens that one instead, so don't animate this one away twice.
    close(!!(e.target.closest && e.target.closest("[data-pick]")));
  }, true);
  doc.addEventListener("focusin", function (e) {
    if (cur && !cur.p.contains(e.target) && e.target !== cur.btn) close();
  });
  var reflow = function (e) {
    if (!cur || (e && e.target && e.target.nodeType === 1 && cur.p.contains(e.target))) return;
    if (!cur.btn.isConnected) return close(true);
    place(cur);
  };
  root.addEventListener("resize", reflow);
  doc.addEventListener("scroll", reflow, true);

  api.close = function () { close(true); };
  api.isOpen = function () { return !!cur; };
  api.timeText = timeText;
  api.dateText = dateText;
  root.SLPicker = api;
})(window);
