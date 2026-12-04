/*
  StreetLight Bar & Grill: page behaviour.
  Content comes from js/site-data.js (window.SITE); hours logic from js/hours.js.
*/
(function () {
  "use strict";
  window.SL_READY = true;

  var S = window.SITE || {};
  var H = window.SLHours;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var money = function (n) { return Number(n || 0).toLocaleString("en-US"); };
  var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  var safe = function (name, fn) { try { fn(); } catch (e) { if (window.console) console.error("[StreetLight] " + name, e); } };
  var C = S.contact || {};
  var B = S.booking || {};
  var now = H.venueNow(S.timeZone || "America/Jamaica");
  var TAGS = { V: "Vegetarian", VG: "Vegan", GF: "Gluten-free", H: "Made with scotch bonnet" };

  /* ---------- Christmas ---------- */
  var FESTIVE = false;
  try { FESTIVE = H.festiveOn(S, now); } catch (e) { FESTIVE = false; }
  if (FESTIVE) document.documentElement.classList.add("festive");

  // A small seeded random, so a wreath looks the same on every visit.
  function seeded(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }
  var f1 = function (n) { return n.toFixed(1); };

  // A pine wreath drawn needle by needle, lit from above, with berries and a red bow.
  function wreathSVG(o) {
    var rnd = seeded(o.seed || 7), cx = o.cx, cy = o.cy, r = o.r, w = o.w;
    var greens = ["#0F3A1E", "#154628", "#1C5531", "#25653B", "#327548", "#468957"];
    var needles = "";
    for (var i = 0; i < o.n; i++) {
      var a = rnd() * Math.PI * 2, rr = r + (rnd() - 0.5) * w * 0.95;
      var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      var t = a + Math.PI / 2 + (rnd() - 0.5) * 1.7, L = w * (0.24 + rnd() * 0.28);
      var dx = Math.cos(t) * L / 2, dy = Math.sin(t) * L / 2;
      var lit = 1 - (y - (cy - r - w / 2)) / (2 * r + w);
      var shade = Math.max(0, Math.min(5, Math.round(lit * 4 + rnd() * 1.6)));
      needles += '<path stroke="' + greens[shade] + '" d="M' + f1(x - dx) + " " + f1(y - dy) + "L" + f1(x + dx) + " " + f1(y + dy) + '"/>';
    }
    var berries = "", nb = o.berries || 8;
    for (var k = 0; k < nb; k++) {
      var ba = -Math.PI / 2 + (k + 0.5) * (Math.PI * 2 / nb) + (rnd() - 0.5) * 0.3;
      if (Math.abs(Math.sin(ba) + 1) < 0.08) continue;
      for (var j = 0; j < 3; j++) {
        var bx = cx + Math.cos(ba) * (r + (rnd() - 0.5) * w * 0.5) + (rnd() - 0.5) * w * 0.28;
        var by = cy + Math.sin(ba) * (r + (rnd() - 0.5) * w * 0.5) + (rnd() - 0.5) * w * 0.28;
        var br = w * (0.085 + rnd() * 0.04);
        berries += '<circle cx="' + f1(bx) + '" cy="' + f1(by) + '" r="' + f1(br) + '" fill="#B3122B"/>' +
          '<circle cx="' + f1(bx - br * 0.35) + '" cy="' + f1(by - br * 0.35) + '" r="' + f1(br * 0.32) + '" fill="#FF8C8C" opacity=".75"/>';
      }
    }
    var bx0 = cx, by0 = cy - r - w * 0.15, s = w * 1.05;
    var loop = function (dir, k, fill) {
      return '<path fill="' + fill + '" d="M' + bx0 + " " + f1(by0) + "C" + f1(bx0 + dir * s * 1.25 * k) + " " + f1(by0 - s * 0.95 * k) + " " +
        f1(bx0 + dir * s * 1.45 * k) + " " + f1(by0 + s * 0.45 * k) + " " + bx0 + " " + f1(by0) + 'Z"/>';
    };
    var tail = function (dir) {
      return '<path fill="#A50E25" d="M' + bx0 + " " + f1(by0) + "L" + f1(bx0 + dir * s * 0.78) + " " + f1(by0 + s * 0.95) + "L" + f1(bx0 + dir * s * 0.42) + " " + f1(by0 + s * 0.88) + 'Z"/>';
    };
    var bow = tail(-1) + tail(1) + loop(-1, 1, "#C8102E") + loop(1, 1, "#C8102E") + loop(-1, 0.55, "#8E0C20") + loop(1, 0.55, "#8E0C20") +
      '<circle cx="' + bx0 + '" cy="' + f1(by0) + '" r="' + f1(s * 0.24) + '" fill="#E0283F"/>';
    return '<g class="wreath"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#0F3219" stroke-width="' + f1(w * 0.78) + '"/>' +
      '<g fill="none" stroke-linecap="round" stroke-width="' + f1(w * 0.07) + '">' + needles + "</g>" + berries + bow + "</g>";
  }
  // Fairy lights woven through a wreath. Drawn on their own layer so their
  // twinkle doesn't make the browser repaint every needle.
  function wreathLights(o) {
    var rnd = seeded(o.seed || 3), out = '<defs><radialGradient id="fl-glow"><stop offset="0" stop-color="#FFD58A" stop-opacity=".9"/><stop offset=".4" stop-color="#FFB24D" stop-opacity=".3"/><stop offset="1" stop-color="#FFB24D" stop-opacity="0"/></radialGradient></defs>';
    for (var q = 0; q < o.n; q++) {
      var la = rnd() * Math.PI * 2, lr = o.r + (rnd() - 0.5) * o.w * 0.7;
      var x = f1(o.cx + Math.cos(la) * lr), y = f1(o.cy + Math.sin(la) * lr);
      out += '<g class="fl" style="--td:' + (rnd() * 3).toFixed(2) + "s;--tw:" + (1.4 + rnd() * 2.4).toFixed(2) + 's">' +
        '<circle cx="' + x + '" cy="' + y + '" r="' + f1(o.w * 0.24) + '" fill="url(#fl-glow)"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="' + f1(o.w * 0.055) + '" fill="#FFF1D6"/></g>';
    }
    return out;
  }

  // Festoon lights strung in swags across the top of a section.
  // Warm white all year; red, warm and green at Christmas.
  function festoon(el) {
    if (!el) return null;
    var id = "fz" + Math.random().toString(36).slice(2, 7), built = 0;
    function build() {
      var W = el.clientWidth || window.innerWidth;
      if (Math.abs(W - built) < 2) return;
      built = W;
      var rnd = seeded(31), swags = Math.max(2, Math.round(W / 460)), span = W / swags;
      var sag = Math.min(62, span * 0.15), cols = FESTIVE ? ["r", "w", "g", "w"] : ["w"];
      var wire = "", bulbs = "", k = 0;
      for (var sg = 0; sg < swags; sg++) {
        var x0 = sg * span, x1 = x0 + span, y0 = -2, cx = x0 + span / 2, cy = y0 + 2 * sag;
        wire += "M" + f1(x0) + " " + y0 + "Q" + f1(cx) + " " + f1(cy) + " " + f1(x1) + " " + y0;
        var n = Math.max(4, Math.round(span / 48));
        for (var i = 0; i < n; i++) {
          var t = (i + 0.5) / n, u = 1 - t;
          var x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y0;
          var c = cols[k % cols.length];
          bulbs += '<rect class="sock" x="' + f1(x - 2.2) + '" y="' + f1(y - 1) + '" width="4.4" height="5.5" rx="1"/>' +
            '<g class="b c-' + c + '" style="--dl:' + (k * 55) + "ms;--tw:" + (2.4 + rnd() * 3.2).toFixed(2) + "s;--td:" + (rnd() * 2.5).toFixed(2) + 's">' +
            '<circle class="glow" cx="' + f1(x) + '" cy="' + f1(y + 10) + '" r="17" fill="url(#' + id + "-" + c + ')"/>' +
            '<ellipse class="glass" cx="' + f1(x) + '" cy="' + f1(y + 10) + '" rx="3.6" ry="4.8"/></g>';
          k++;
        }
      }
      var grad = function (c, col) {
        return '<radialGradient id="' + id + "-" + c + '"><stop offset="0" stop-color="' + col + '" stop-opacity=".6"/><stop offset=".35" stop-color="' + col + '" stop-opacity=".22"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient>';
      };
      el.innerHTML = '<svg viewBox="0 0 ' + f1(W) + " " + f1(sag + 34) + '" height="' + f1(sag + 34) + '" aria-hidden="true" focusable="false"><defs>' +
        grad("w", "#FFB65C") + grad("r", "#FF3B30") + grad("g", "#30D158") + '</defs><path class="wire" d="' + wire + '"/>' + bulbs + "</svg>";
    }
    build();
    var q = false;
    window.addEventListener("resize", function () {
      if (q) return; q = true;
      setTimeout(function () { q = false; build(); }, 150);
    });
    return { on: function () { el.classList.add("on"); } };
  }

  /* ---------- One scroll loop for everything scroll-linked ---------- */
  var scrollFns = [], queued = false;
  function onScroll(fn) { scrollFns.push(fn); fn(window.scrollY); }
  window.addEventListener("scroll", function () {
    if (queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; var y = window.scrollY; scrollFns.forEach(function (f) { f(y); }); });
  }, { passive: true });

  /* ---------- Sparks off the coals (and snow at Christmas) ---------- */
  // Embers rise from a band near the bottom of the canvas. With o.snow, flakes drift down
  // from the top and melt as they near the fire. Runs only while `host` is on screen.
  function fireField(cv, host, o) {
    if (!cv || !cv.getContext || reduce) return null;
    var ctx = cv.getContext("2d"), W = 0, Hh = 0, sp = [], fl = [], raf = 0, running = false, last = 0, armed = false, seen = false;
    var X0 = o.xs ? o.xs[0] : 0.12, X1 = o.xs ? o.xs[1] : 0.88, B0 = o.band ? o.band[0] : 1, B1 = o.band ? o.band[1] : 1.02;
    var melt = o.melt || 0.6;
    function spark(init) {
      var y0 = Hh * (B0 + Math.random() * (B1 - B0));
      return {
        x: W * (X0 + Math.random() * (X1 - X0)), y: init ? y0 - Math.random() * Hh * 0.5 : y0,
        v: 16 + Math.random() * 46, r: 0.9 + Math.random() * 1.9, life: init ? Math.random() * 2 : 0,
        max: 2.4 + Math.random() * 3.6, ph: Math.random() * 6.283, f: 1 + Math.random() * 2.6
      };
    }
    function flake(init) {
      var z = 0.35 + Math.random() * 0.65;
      return {
        x: Math.random() * W, y: init ? Math.random() * Hh * melt : -8 - Math.random() * 60,
        z: z, v: 14 + 30 * z, r: 0.6 + 1.8 * z * z, ph: Math.random() * 6.283, sw: 0.5 + Math.random() * 1.1
      };
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; Hh = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = typeof o.n === "function" ? o.n(W, Hh) : (o.n || 60);
      sp = []; for (var i = 0; i < n; i++) sp.push(spark(true));
      fl = [];
      if (o.snow) for (var j = 0, m = Math.round(Math.max(40, Math.min(140, (W * Hh * melt) / 9000))); j < m; j++) fl.push(flake(true));
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016), tt = t / 1000; last = t;
      ctx.clearRect(0, 0, W, Hh);
      if (fl.length) {
        ctx.globalCompositeOperation = "source-over";
        var my = Hh * melt;
        for (var j = 0; j < fl.length; j++) {
          var f = fl[j];
          f.y += f.v * dt; f.x += Math.sin(tt * f.sw + f.ph) * 16 * f.z * dt;
          if (f.y > my) { fl[j] = flake(false); continue; }
          var k = f.y / my, warm = Math.max(0, k - 0.45) / 0.55;
          var a = (0.22 + 0.55 * f.z) * Math.min(1, Math.max(0, f.y) / 60) * Math.min(1, (1 - k) / 0.35);
          if (a < 0.01) continue;
          ctx.fillStyle = "rgba(255," + (245 - warm * 40 | 0) + "," + (240 - warm * 100 | 0) + "," + a.toFixed(3) + ")";
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "lighter";
      for (var i = 0; i < sp.length; i++) {
        var p = sp[i];
        p.life += dt; p.y -= p.v * dt; p.x += Math.sin(p.life * p.f + p.ph) * 14 * dt;
        var q = p.life / p.max;
        if (q >= 1 || p.y < -10) { sp[i] = spark(false); continue; }
        var al = Math.sin(Math.PI * q) * (0.6 + 0.4 * Math.sin(p.life * 13 + p.ph));
        var g = 170 - 120 * q | 0, b = 60 - 50 * q | 0;
        ctx.fillStyle = "rgba(255," + g + "," + b + "," + (al * 0.24).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = "rgba(255," + (g + 60) + "," + (b + 60) + "," + al.toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
    function play() {
      if (running || !armed || !seen || document.visibilityState !== "visible") return;
      if (!W) size();
      running = true; last = 0; raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; seen ? play() : stop(); }).observe(host);
    document.addEventListener("visibilitychange", function () { document.visibilityState === "visible" ? play() : stop(); });
    var queuedSize = false;
    window.addEventListener("resize", function () {
      if (!W || queuedSize) return; queuedSize = true;
      requestAnimationFrame(function () { queuedSize = false; size(); });
    });
    return { start: function () { armed = true; play(); } };
  }

  /* ---------- Hero: four fish over the fire ---------- */
  // The picture flickers on, the way a streetlight does, then sparks rise off the coals.
  safe("hero", function () {
    var hero = $(".hero"), copy = $(".hero-copy"), shot = $(".hero-shot"), plate = $(".hero-plate"), img = $("img", plate);
    var lights = festoon($("#hero-festoon"));
    var fire = fireField($(".sparks", shot), shot, {
      n: function (w) { return Math.round(Math.max(24, Math.min(90, w / 16))); },
      band: [0.58, 0.96], xs: [0.12, 0.88]
    });
    // At Christmas, snow falls through the night sky above the headline and melts
    // behind the photo, so it never lands on the food.
    var snow = null;
    if (FESTIVE && !reduce) {
      var sky = document.createElement("canvas");
      sky.className = "hero-sky"; sky.setAttribute("aria-hidden", "true");
      hero.insertBefore(sky, hero.firstChild);
      snow = fireField(sky, hero, { n: 0, snow: true, melt: 1 });
    }

    var go = function () {
      hero.classList.add("ready");
      setTimeout(function () { hero.classList.add("lit"); }, reduce ? 0 : 650);
      setTimeout(function () { if (lights) lights.on(); }, reduce ? 0 : 1700);
      if (fire) setTimeout(fire.start, 1500);
      if (snow) setTimeout(snow.start, 1900);
    };
    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    var imgReady = img && img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    Promise.race([Promise.all([fontsReady, imgReady]), new Promise(function (r) { setTimeout(r, 2200); })]).then(go);

    onScroll(function (y) {
      if (reduce) return;
      var h = hero.offsetHeight;
      if (y > h) return;
      copy.style.transform = "translate3d(0," + (y * 0.32).toFixed(1) + "px,0)";
      copy.style.opacity = String(Math.max(0, 1 - y / (h * 0.42)).toFixed(3));
      plate.style.transform = "translate3d(0," + (y * 0.08).toFixed(1) + "px,0)";
    });
  });

  /* ---------- The reel: the walk in, the kitchen and the food, on a loop ---------- */
  // Each video plays through once, each photo holds for a few seconds with a slow zoom, then the
  // next one fades in. It only runs while it's on screen, and the button pauses it. With reduced
  // motion it starts paused and doesn't zoom.
  var REEL = [
    { video: "walk", wide: "assets/video/walk-wide.mp4", tall: "assets/video/walk-tall.mp4", poster: "assets/video/walk-wide-poster.webp", tallPoster: "assets/video/walk-tall-poster.webp", cap: "Walking in off the street", alt: "Walking across the terrace and into the dining room" },
    { img: "room-window", cap: "The dining room", alt: "The dining room at StreetLight" },
    { img: "grilled-lobster", cap: "Lobster, off the grill", alt: "Grilled lobster" },
    { img: "seafood-boil", cap: "Seafood boil", alt: "A seafood boil" },
    { img: "escovitch-pair", cap: "Escovitch fish", alt: "Two escovitch fish with pickled peppers" },
    { video: "cabbage", wide: "assets/video/cabbage.mp4", poster: "assets/video/cabbage-poster.webp", pos: "60% 50%", cap: "Cabbage, cut by hand", alt: "Cabbage being chopped by hand on a board" },
    { img: "fry-chicken", cap: "Fry chicken", alt: "Fried chicken" },
    { img: "lobster-three-ways", cap: "Lobster, three ways", alt: "Lobster served three ways" },
    { img: "steam-fish-pot", cap: "Steam fish", alt: "Steam fish in the pot" },
    { img: "curry-shrimp", cap: "Curry shrimp and roti", alt: "Curry shrimp with roti" },
    { img: "room-tables", cap: "Tables set for the night", alt: "Tables set in the dining room" }
  ];
  safe("reel", function () {
    var fig = $("#reel"), stage = $("#reel-stage"), bars = $("#reel-bars"), capEl = $("#reel-cap"), btn = $("#reel-pause");
    if (!fig || !stage) return;
    var HOLD = 3600, FADE = 900;
    var tall = function () { return fig.clientWidth < fig.clientHeight; };
    stage.innerHTML = "";
    var slides = REEL.map(function (r, i) {
      var el = document.createElement("div");
      el.className = "reel-slide"; el.setAttribute("aria-hidden", "true");
      var m;
      if (r.video) {
        m = document.createElement("video");
        m.muted = true; m.defaultMuted = true; m.playsInline = true; m.preload = "none";
        m.setAttribute("muted", ""); m.setAttribute("playsinline", ""); m.setAttribute("aria-label", r.alt);
        m.poster = (r.tall && tall() && r.tallPoster) || r.poster;
      } else {
        m = document.createElement("img");
        m.alt = r.alt; m.decoding = "async"; m.width = 1600; m.height = 1000;
        m.style.transformOrigin = ["30% 40%", "70% 60%", "50% 30%", "40% 70%"][i % 4];
      }
      if (r.pos) m.style.objectPosition = r.pos;
      el.appendChild(m); stage.appendChild(el);
      return { r: r, el: el, m: m, loaded: false };
    });
    bars.innerHTML = slides.map(function () { return "<span><i></i></span>"; }).join("");
    var fills = $$("i", bars);

    function load(s) {
      if (s.loaded) return; s.loaded = true;
      if (s.r.video) { s.m.src = s.r.tall && tall() ? s.r.tall : s.r.wide; s.m.preload = "auto"; s.m.load(); }
      else s.m.src = "assets/img/" + s.r.img + "-1600.webp";
    }

    var cur = -1, t0 = 0, held = 0, playing = !reduce, seen = false, raf = 0, failed = false;
    function show(i) {
      var prev = slides[cur];
      cur = (i + slides.length) % slides.length;
      var s = slides[cur];
      load(s); load(slides[(cur + 1) % slides.length]);
      s.el.classList.add("on"); s.el.removeAttribute("aria-hidden");
      capEl.textContent = s.r.cap;
      fig.classList.remove("cap-in"); void fig.offsetWidth; fig.classList.add("cap-in");
      fills.forEach(function (f, k) { f.style.transform = "scaleX(" + (k < cur ? 1 : 0) + ")"; });
      if (prev && prev !== s) {
        prev.el.classList.remove("on"); prev.el.setAttribute("aria-hidden", "true");
        setTimeout(function () {
          if (prev.r.video) { prev.m.pause(); }
          else prev.m.style.transform = "";
        }, FADE);
      }
      held = 0; t0 = performance.now(); failed = false;
      if (s.r.video) { try { s.m.currentTime = 0; } catch (e) {} if (playing && seen) playVideo(s); }
    }
    function playVideo(s) {
      var p = s.m.play();
      if (p && p.catch) p.catch(function () { failed = true; });
    }
    function progress(now) {
      var s = slides[cur];
      if (s.r.video && !failed) {
        var d = s.m.duration;
        return d ? Math.min(1, s.m.currentTime / d) : 0;
      }
      return Math.min(1, (held + (playing && seen ? now - t0 : 0)) / HOLD);
    }
    function tick(now) {
      raf = 0;
      if (!playing || !seen) return;
      var s = slides[cur], p = progress(now);
      fills[cur].style.transform = "scaleX(" + p.toFixed(4) + ")";
      if (!s.r.video && !reduce) s.m.style.transform = "scale(" + (1.02 + 0.08 * p).toFixed(4) + ")";
      var done = s.r.video && !failed ? s.m.ended || (s.m.duration && s.m.currentTime >= s.m.duration - 0.05) : p >= 1;
      if (done) show(cur + 1);
      raf = requestAnimationFrame(tick);
    }
    function resume() {
      if (!playing || !seen || raf) return;
      t0 = performance.now();
      var s = slides[cur];
      if (s && s.r.video) playVideo(s);
      raf = requestAnimationFrame(tick);
    }
    function halt() {
      var s = slides[cur];
      if (s && !s.r.video) held += performance.now() - t0;
      if (s && s.r.video) s.m.pause();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    var ICON = {
      pause: '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="1.5" width="3" height="11" rx="1"/><rect x="8.5" y="1.5" width="3" height="11" rx="1"/></svg>',
      play: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 1.8v10.4a.8.8 0 0 0 1.2.7l8.3-5.2a.8.8 0 0 0 0-1.4L4.7 1.1a.8.8 0 0 0-1.2.7z"/></svg>'
    };
    function label() {
      btn.innerHTML = playing ? ICON.pause : ICON.play;
      btn.setAttribute("aria-label", playing ? "Pause the videos and photos" : "Play the videos and photos");
    }
    btn.hidden = false; label();
    btn.addEventListener("click", function () {
      if (playing) { halt(); playing = false; } else { playing = true; resume(); }
      label();
    });
    show(0);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        var was = seen; seen = es[0].isIntersecting;
        if (seen && !was) resume(); else if (!seen && was) halt();
      }, { threshold: 0.25 }).observe(fig);
    } else { seen = true; resume(); }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") { if (seen) resume(); } else if (seen) halt();
    });
  });

  /* ---------- Opening status, notice, contact details ---------- */
  function renderStatus() {
    now = H.venueNow(S.timeZone);
    var st = H.status(S, now), el = $("#status");
    $("#status-text").textContent = st.text;
    el.classList.toggle("open", st.open);
  }
  safe("status", function () { renderStatus(); setInterval(renderStatus, 60000); });

  safe("notice", function () {
    var n = S.notice;
    if (n && n.text && (!n.until || now.date <= n.until)) {
      $("#notice-text").textContent = n.text;
      $("#notice").hidden = false;
    }
  });

  safe("contact", function () {
    $$("[data-contact]").forEach(function (el) {
      el.textContent = C[el.getAttribute("data-contact")] || "";
      if (el.hasAttribute("hidden") || !el.textContent) el.hidden = !el.textContent;
    });
    $$("[data-contact-link]").forEach(function (a) {
      var k = a.getAttribute("data-contact-link");
      if (k === "phone") { a.href = "tel:" + (C.phone || ""); if (!a.textContent.trim()) a.textContent = C.phoneDisplay || C.phone || ""; }
      else if (k === "whatsapp") { a.href = "https://wa.me/" + String(C.whatsapp || "").replace(/\D/g, ""); }
      else { a.href = "mailto:" + (C[k] || ""); if (!a.textContent.trim()) a.textContent = C[k] || ""; }
    });
    var q = C.mapsQuery || [C.street, C.area, C.country].filter(Boolean).join(", ");
    var map = C.mapsUrl || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
    $("#directions").href = map;
    var card = $("#map-card"), place = [C.street, C.area].filter(Boolean).join(", ");
    card.href = map;
    card.setAttribute("aria-label", "Open " + (S.name || "StreetLight") + " in Google Maps" + (place ? ", " + place : ""));
    if (place) $("#map-addr").textContent = place;
    var social = C.social || [];
    $("#social-list").innerHTML = social.map(function (s) {
      return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + "</a></li>";
    }).join("");
    var ig = social.filter(function (s) { return /instagram/i.test(s.label); })[0];
    $$('[data-social="Instagram"]').forEach(function (a) {
      if (!ig) { (a.closest("[data-social-wrap]") || a).hidden = true; return; }
      a.href = ig.url;
      var h = $("[data-handle]", a), handle = ig.url.split("?")[0].replace(/\/+$/, "").split("/").pop();
      if (h && handle) h.textContent = "@" + handle;
    });
    $("#year").textContent = now.date.slice(0, 4);
  });

  /* ---------- Order by the plate ---------- */
  // Dish photos live in assets/img as <name>-800.webp and <name>-1600.webp.
  function dishPhoto(name) {
    if (!/^[a-z0-9-]{1,40}$/.test(name || "")) return "";
    var p = "assets/img/" + name;
    return '<div class="plate-shot"><img src="' + p + '-800.webp" srcset="' + p + "-800.webp 800w, " + p + '-1600.webp 1600w" sizes="(max-width: 734px) 92vw, 380px" width="800" height="500" alt="" loading="lazy" decoding="async"></div>';
  }
  // The plates on offer this month: out of season, a plate shows its stand-in instead.
  function platesOn(month) {
    return (S.plates || []).map(function (p) {
      return p && p.offSeason && !H.inSeason(p, month)
        ? { dish: p.offSeason.dish, desc: p.offSeason.desc, price: p.offSeason.price, photo: p.offSeason.photo, soldOut: p.soldOut } : p;
    }).filter(function (p) { return p && p.dish; });
  }
  var waURL = function (text) { return "https://wa.me/" + String(C.whatsapp || "").replace(/\D/g, "") + "?text=" + encodeURIComponent(text); };
  // Sends a form to the server. Rejects with the server's own message when it gives one.
  function postJSON(url, data) {
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j && j.error || "failed"); return j; }); });
  }
  var failText = function (e) {
    return (e && e.message && e.message !== "failed" && e.message.length < 140 ? e.message + " " : "We couldn’t send that just now. ") + "You can also call " + (C.phoneDisplay || "us") + ".";
  };
  function fieldFail(errEl, msg, el) {
    errEl.textContent = msg;
    if (!el) return;
    if (el.parentNode.classList.contains("field")) el.parentNode.classList.add("invalid");
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }
  function showDone(box, focusFirst) {
    box.hidden = false;
    box.focus({ preventScroll: true });
    box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }
  var ICON_MINUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>';
  var ICON_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

  safe("order", function () {
    var form = $("#order-form"), list = $("#plates"), lines = $("#order-lines"), total = $("#order-total");
    var daySel = $("#ord-day"), timeSel = $("#ord-time"), err = $("#ord-error"), submit = $("#ord-submit"), bar = $("#order-bar");
    if (!form) return;
    var O = S.order || {}, MAX = 200;
    var plates = platesOn(Number(now.date.slice(5, 7)));
    var qty = plates.map(function () { return 0; });

    list.innerHTML = plates.map(function (p, i) {
      var id = "plate-" + i;
      return '<li class="plate' + (p.soldOut ? " sold" : "") + '">' + dishPhoto(p.photo) +
        '<div class="plate-body"><h3 id="' + id + '">' + esc(p.dish) + "</h3>" + (p.desc ? '<p class="plate-desc">' + esc(p.desc) + "</p>" : "") +
        '<div class="plate-foot"><p class="plate-price">' + (p.price ? money(p.price) + " a plate" : "") + "</p>" +
        (p.soldOut ? '<p class="plate-sold">Sold out for now</p>'
          : '<div class="stepper" role="group" aria-labelledby="' + id + '">' +
            '<button class="round" type="button" data-step="-1" data-i="' + i + '" aria-label="One plate fewer of ' + esc(p.dish) + '" disabled>' + ICON_MINUS + "</button>" +
            '<input type="number" inputmode="numeric" min="0" max="' + MAX + '" step="1" value="0" data-i="' + i + '" aria-label="Plates of ' + esc(p.dish) + '">' +
            '<button class="round" type="button" data-step="1" data-i="' + i + '" aria-label="One more plate of ' + esc(p.dish) + '">' + ICON_PLUS + "</button></div>") +
        "</div></div></li>";
    }).join("");
    $$(".plate-shot img", list).forEach(function (img) {
      img.addEventListener("error", function () { var s = img.parentNode; if (s && s.parentNode) s.parentNode.removeChild(s); });
    });

    var count = function () { return qty.reduce(function (a, n) { return a + n; }, 0); };
    var chosen = function () { return plates.map(function (p, i) { return { p: p, n: qty[i] }; }).filter(function (x) { return x.n > 0; }); };
    var platesText = function (n) { return n + (n === 1 ? " plate" : " plates"); };

    function renderOrder() {
      var c = chosen(), n = count();
      lines.innerHTML = c.map(function (x) {
        return "<li><span>" + x.n + " × " + esc(x.p.dish) + "</span><span>" + (x.p.price ? money(x.p.price * x.n) : "") + "</span></li>";
      }).join("");
      var priced = c.length && c.every(function (x) { return x.p.price > 0; });
      var sum = c.reduce(function (a, x) { return a + x.p.price * x.n; }, 0);
      total.textContent = !n ? "No plates yet. Use + to add some."
        : platesText(n) + (priced ? ", " + money(sum) + " JMD" : ". We’ll confirm the price when we reply.");
      $("#order-bar-n").textContent = platesText(n);
      form.classList.toggle("has-items", n > 0);
      updateBar();
    }
    function setQty(i, n) {
      n = Math.max(0, Math.min(MAX, Math.round(Number(n) || 0)));
      qty[i] = n;
      var inp = $('input[data-i="' + i + '"]', list);
      if (inp && Number(inp.value) !== n) inp.value = n;
      var minus = $('button[data-step="-1"][data-i="' + i + '"]', list), plus = $('button[data-step="1"][data-i="' + i + '"]', list);
      if (minus) minus.disabled = n <= 0;
      if (plus) plus.disabled = n >= MAX;
      var li = inp && inp.closest(".plate");
      if (li) li.classList.toggle("picked", n > 0);
      err.textContent = "";
      renderOrder();
    }
    list.addEventListener("click", function (e) {
      var b = e.target.closest("[data-step]");
      if (!b) return;
      var i = +b.getAttribute("data-i");
      setQty(i, qty[i] + Number(b.getAttribute("data-step")));
    });
    list.addEventListener("input", function (e) {
      var t = e.target;
      if (t.matches("input[data-i]") && t.value !== "") setQty(+t.getAttribute("data-i"), t.value);
    });
    list.addEventListener("change", function (e) {
      var t = e.target;
      if (t.matches("input[data-i]")) setQty(+t.getAttribute("data-i"), t.value);
    });

    // Pick-up: the days we're open, then the times that day.
    var ahead = Number(B.daysAhead) || 60, days = [];
    for (var d = 0; d <= ahead; d++) { var ds = H.addDays(now.date, d); if (H.slotsFor(S, ds, now).length) days.push(ds); }
    daySel.innerHTML = days.length ? days.map(function (ds) {
      var name = ds === now.date ? "Today" : ds === H.addDays(now.date, 1) ? "Tomorrow" : "";
      return '<option value="' + ds + '">' + (name ? name + ", " : "") + esc(H.longDate(ds, { weekday: "short", month: "short" })) + "</option>";
    }).join("") : '<option value="">No days open right now</option>';
    function renderTimes() {
      var keep = timeSel.value, slots = daySel.value ? H.slotsFor(S, daySel.value, now) : [];
      timeSel.innerHTML = slots.map(function (t) { return '<option value="' + t + '">' + H.hm(H.toMin(t)) + "</option>"; }).join("");
      if (slots.indexOf(keep) !== -1) timeSel.value = keep;
    }
    daySel.addEventListener("change", renderTimes);
    renderTimes();
    $$(".field input, .field textarea", form).forEach(function (inp) {
      inp.addEventListener("input", function () { inp.parentNode.classList.remove("invalid"); err.textContent = ""; });
    });

    // On phones the order sits below the plates, so a bar at the bottom shows the count.
    var panelSeen = false, sectionSeen = false;
    function updateBar() { bar.hidden = !(count() > 0 && sectionSeen && !panelSeen && !$("#order-form").hidden); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { panelSeen = es[0].isIntersecting; updateBar(); }, { threshold: 0.15 }).observe($("#order-panel"));
      new IntersectionObserver(function (es) { sectionSeen = es[0].isIntersecting; updateBar(); }).observe(list);
    }
    bar.addEventListener("click", function (e) {
      e.preventDefault();
      $("#order-panel").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      err.textContent = "";
      var c = chosen(), name = $("#ord-name").value.trim(), phone = $("#ord-phone").value.trim(), email = $("#ord-email").value.trim();
      if (!c.length) return fieldFail(err, "Add at least one plate with the + button.", $('.stepper button[data-step="1"]', list));
      if (!daySel.value || !timeSel.value) return fieldFail(err, "Choose when to pick up your order.", daySel);
      if (!name) return fieldFail(err, "Add your name.", $("#ord-name"));
      if (phone.replace(/\D/g, "").length < 7) return fieldFail(err, "Add a mobile number so we can confirm.", $("#ord-phone"));
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fieldFail(err, "That email address doesn’t look right.", $("#ord-email"));
      var order = {
        items: c.map(function (x) { return { dish: x.p.dish, plates: x.n }; }),
        date: daySel.value, time: timeSel.value, name: name, phone: phone, email: email,
        notes: $("#ord-notes").value.trim(), company: $("#ord-company").value
      };
      var when = H.longDate(order.date) + " at " + H.hm(H.toMin(order.time));
      var summary = platesText(count()) + ", ready " + when + ".";
      if (O.endpoint) {
        submit.disabled = true; submit.textContent = "Sending…";
        postJSON(O.endpoint, order)
          .then(function () { done("sent", summary, phone, null); })
          .catch(function (e2) { err.textContent = failText(e2); })
          .then(function () { submit.disabled = false; submit.textContent = "Send order"; });
      } else {
        var url = waURL("Hi StreetLight, I'd like to order:\n\n" + c.map(function (x) { return x.n + " x " + x.p.dish; }).join("\n") +
          "\n\nPick up: " + when + "\nName: " + name + "\nPhone: " + phone + (email ? "\nEmail: " + email : "") + (order.notes ? "\nNotes: " + order.notes : ""));
        try { window.open(url, "_blank", "noopener"); } catch (e3) { /* pop-up blocked: the button below still works */ }
        done("whatsapp", summary, phone, url);
      }
    });

    function done(mode, summary, phone, url) {
      form.hidden = true; updateBar();
      $("#ordered-summary").textContent = summary;
      var wa = $("#ordered-wa");
      if (mode === "sent") {
        $("#ordered-title").textContent = "Your order is in.";
        $("#ordered-next").textContent = "We’ll confirm on WhatsApp or by text at " + phone + ", usually within the hour.";
        wa.hidden = true;
      } else {
        $("#ordered-title").textContent = "Almost there.";
        $("#ordered-next").textContent = "Your order is written out in WhatsApp. Press send there and we’ll confirm shortly. If WhatsApp didn’t open, use the button below.";
        wa.href = url; wa.hidden = false;
      }
      showDone($("#ordered"));
    }
    $("#ordered-again").addEventListener("click", function () {
      form.reset();
      qty.forEach(function (_, i) { setQty(i, 0); });
      renderTimes();
      $("#ordered").hidden = true; form.hidden = false;
      $("#order").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
    renderOrder();
  });

  /* ---------- Event requests ---------- */
  safe("request", function () {
    var form = $("#request-form"), err = $("#ev-error"), submit = $("#ev-submit");
    if (!form) return;
    var E = S.eventRequests || {};
    $("#ev-date").min = now.date;
    $$(".field input, .field textarea, .field select", form).forEach(function (inp) {
      inp.addEventListener("input", function () { inp.parentNode.classList.remove("invalid"); err.textContent = ""; });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      err.textContent = "";
      var v = function (id) { return $("#" + id).value.trim(); };
      var guests = Number(v("ev-guests"));
      if (!v("ev-type")) return fieldFail(err, "Choose the kind of event.", $("#ev-type"));
      if (!Number.isInteger(guests) || guests < 1 || guests > 1000) return fieldFail(err, "Add roughly how many guests.", $("#ev-guests"));
      if (v("ev-date") && v("ev-date") < now.date) return fieldFail(err, "Choose a date from today on, or leave it blank.", $("#ev-date"));
      if (!v("ev-name")) return fieldFail(err, "Add your name.", $("#ev-name"));
      if (v("ev-phone").replace(/\D/g, "").length < 7) return fieldFail(err, "Add a mobile number so we can call you back.", $("#ev-phone"));
      if (v("ev-email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("ev-email"))) return fieldFail(err, "That email address doesn’t look right.", $("#ev-email"));
      var r = { type: v("ev-type"), guests: guests, date: v("ev-date"), name: v("ev-name"), phone: v("ev-phone"), email: v("ev-email"), message: v("ev-message"), company: $("#ev-company").value };
      var summary = r.type + " for " + guests + (guests === 1 ? " guest" : " guests") + (r.date ? ", on " + H.longDate(r.date) : "") + ".";
      if (E.endpoint) {
        submit.disabled = true; submit.textContent = "Sending…";
        postJSON(E.endpoint, r)
          .then(function () { done("sent", summary, r.phone, null); })
          .catch(function (e2) { err.textContent = failText(e2); })
          .then(function () { submit.disabled = false; submit.textContent = "Send request"; });
      } else {
        var url = waURL("Hi StreetLight, I'd like to ask about an event.\n\nEvent: " + r.type + "\nGuests: " + guests + "\nDate: " + (r.date ? H.longDate(r.date) : "Not set yet") +
          "\nName: " + r.name + "\nPhone: " + r.phone + (r.email ? "\nEmail: " + r.email : "") + (r.message ? "\n\n" + r.message : ""));
        try { window.open(url, "_blank", "noopener"); } catch (e3) { /* pop-up blocked: the button below still works */ }
        done("whatsapp", summary, r.phone, url);
      }
    });
    function done(mode, summary, phone, url) {
      form.hidden = true;
      $("#requested-summary").textContent = summary;
      var wa = $("#requested-wa");
      if (mode === "sent") {
        $("#requested-title").textContent = "Request sent.";
        $("#requested-next").textContent = "We’ll get back to you at " + phone + " to talk it through.";
        wa.hidden = true;
      } else {
        $("#requested-title").textContent = "Almost there.";
        $("#requested-next").textContent = "Your request is written out in WhatsApp. Press send there and we’ll get back to you. If WhatsApp didn’t open, use the button below.";
        wa.href = url; wa.hidden = false;
      }
      showDone($("#requested"));
    }
    $("#requested-again").addEventListener("click", function () {
      form.reset();
      $("#requested").hidden = true; form.hidden = false;
      $("#request").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
  });

  /* ---------- Christmas section ---------- */
  safe("christmas", function () {
    var sec = $("#christmas");
    if (!sec || !FESTIVE) return;
    var f = S.festive || {};
    sec.hidden = false;
    if (f.title) $("#xmas-title").textContent = f.title;
    $("#xmas-text").textContent = f.text || "";
    $("#xmas-text").hidden = !f.text;
    var ring = { cx: 150, cy: 158, r: 94, w: 46 };
    $("#wreath-big").innerHTML =
      '<svg class="w" viewBox="0 0 300 300" focusable="false">' + wreathSVG({ cx: ring.cx, cy: ring.cy, r: ring.r, w: ring.w, n: 1500, seed: 11, berries: 13 }) + "</svg>" +
      '<svg class="l" viewBox="0 0 300 300" focusable="false">' + wreathLights({ cx: ring.cx, cy: ring.cy, r: ring.r, w: ring.w, n: 24, seed: 4 }) + "</svg>";

    var last = H.addDays(now.date, ((S.booking || {}).daysAhead || 60));
    var dates = (f.dates || []).filter(function (d) { return d && d.date && d.date >= now.date; });
    var next = dates[0];
    if (next) {
      var days = Math.round((Date.parse(next.date) - Date.parse(now.date)) / 864e5);
      var n = $("#xmas-n");
      n.textContent = days === 0 ? "Tonight" : days === 1 ? "Tomorrow" : String(days);
      n.classList.toggle("word", days < 2);
      $("#xmas-label").textContent = days < 2 ? next.title : (days === 1 ? "day" : "days") + " to " + next.title;
      $("#xmas-count").hidden = false;
    }
    $("#xmas-dates").innerHTML = dates.map(function (d, i) {
      var closed = H.closedOn(S, d.date) || !H.windowFor(S.hours, H.dowOf(d.date));
      var bookable = !closed && d.date <= last && H.slotsFor(S, d.date, now).length;
      var parts = H.longDate(d.date, { weekday: "short", month: "short" }).split(" ");
      return '<li class="xd' + (closed ? " closed" : "") + (i === 0 ? " next" : "") + '" data-reveal style="--d:' + (i * 0.08).toFixed(2) + 's">' +
        '<p class="xd-date"><span class="xd-day">' + esc(String(Number(d.date.slice(8, 10)))) + '</span><span class="xd-mon">' + esc(parts[0]) + "<br>" + esc(parts[parts.length - 1]) + "</span></p>" +
        "<h3>" + esc(d.title) + "</h3>" + (d.text ? '<p class="xd-t">' + esc(d.text) + "</p>" : "") +
        (bookable ? '<button class="chev" type="button" data-book-date="' + esc(d.date) + '">Book this night</button>' : "") + "</li>";
    }).join("");
    $("#xmas-dates").addEventListener("click", function (e) {
      var b = e.target.closest("[data-book-date]");
      if (b) bookFor(b.getAttribute("data-book-date"));
    });
    $("#xmas-party").addEventListener("click", function () { bookGroup(); });

    var lights = festoon($("#xmas-festoon"));
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { lights.on(); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(sec);
  });

  /* ---------- Story: words light up as they scroll into the light ---------- */
  safe("lit-text", function () {
    var p = $("#lit-text");
    if (!p) return;
    var wrapWords = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var s = document.createElement("span"); s.className = "w"; s.textContent = part; frag.appendChild(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) wrapWords(n);
      });
    };
    wrapWords(p);
    var words = $$(".w", p), lit = -1;
    if (reduce) { words.forEach(function (w) { w.classList.add("on"); }); return; }
    onScroll(function () {
      var r = p.getBoundingClientRect(), vh = window.innerHeight;
      var prog = (vh * 0.78 - r.top) / (r.height + vh * 0.25);
      var n = Math.max(0, Math.min(words.length, Math.round(prog * words.length)));
      if (n === lit) return;
      lit = n;
      for (var i = 0; i < words.length; i++) words[i].classList.toggle("on", i < n);
    });
  });

  /* ---------- Menu ---------- */
  function itemPrice(it) {
    if (it.soldOut) return { text: "Sold out today", sold: true };
    if (!H.inSeason(it, now.month)) return { text: it.offSeasonNote || "Out of season", sold: true };
    if (!it.price) return { text: "", sold: false };   // no price set yet
    return { text: (it.from ? "from " : "") + money(it.price), sold: false };
  }
  function tagsHTML(tags) {
    return (tags || []).filter(function (t) { return TAGS[t]; }).map(function (t) {
      return '<span class="k" title="' + TAGS[t] + '">' + t + "</span>";
    }).join("");
  }

  // Seasonal dishes with no "back in..." note simply leave the menu out of season.
  function listed(it) { return it && (!it.season || it.offSeasonNote || H.inSeason(it, now.month)); }
  function xmasChip(it) {
    var sz = it.season || [];
    return FESTIVE && sz.length && sz.length <= 2 && sz.indexOf(12) !== -1 ? '<span class="xmas-chip">Christmas</span>' : "";
  }

  safe("menu", function () {
    var seg = $("#menu-seg"), panels = $("#menu-panels"), thumb = $(".seg-thumb", seg);
    var cats = (S.menu || []).filter(function (c) { return c && (c.items || []).filter(listed).length; });
    seg.insertAdjacentHTML("beforeend", cats.map(function (c, i) {
      return '<button type="button" role="tab" id="mt' + i + '" aria-controls="mp' + i + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' + esc(c.title) + "</button>";
    }).join(""));
    panels.innerHTML = cats.map(function (c, i) {
      return '<div class="menu-panel" id="mp' + i + '" role="tabpanel" aria-labelledby="mt' + i + '"' + (i ? " hidden" : "") + ">" +
        (c.note ? '<p class="menu-note">' + esc(c.note) + "</p>" : "") +
        c.items.filter(listed).map(function (it, k) {
          var p = itemPrice(it);
          return '<div class="dish' + (p.sold ? " sold" : "") + '" style="--i:' + k + '"><h3 class="dish-name">' + esc(it.name) +
            (it.fav ? '<span class="fav-dot" title="House favourite"></span>' : "") + tagsHTML(it.tags) + xmasChip(it) + "</h3>" +
            (p.text ? '<p class="dish-price">' + esc(p.text) + "</p>" : "") +
            (it.desc ? '<p class="dish-desc">' + esc(it.desc) + "</p>" : "") + "</div>";
        }).join("") + "</div>";
    }).join("");

    // Only explain the marks when a dish uses one.
    var key = $("#menu-key");
    if (key) key.hidden = !cats.some(function (c) { return c.items.some(function (it) { return it.fav || (it.tags || []).length; }); });

    var tabs = $$("button", seg);
    var place = function (btn) {
      if (!btn) return;
      thumb.style.width = btn.offsetWidth + "px";
      thumb.style.transform = "translateX(" + btn.offsetLeft + "px)";
    };
    var select = function (i, focus) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
        var panel = $("#mp" + j);
        if (on && panel.hidden) { panel.hidden = false; panel.classList.remove("enter"); void panel.offsetWidth; panel.classList.add("enter"); }
        else if (!on) panel.hidden = true;
      });
      place(tabs[i]);
      if (focus) tabs[i].focus();
      tabs[i].scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); select((i + 1) % tabs.length, true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); select((i - 1 + tabs.length) % tabs.length, true); }
      });
    });
    var re = function () { place(tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0]); };
    window.addEventListener("resize", re);
    if (document.fonts) document.fonts.ready.then(re);
    re();
  });

  /* ---------- Bar ---------- */
  safe("bar", function () {
    var row = function (it) {
      var p = itemPrice(it);
      return "<li><span class=\"n\">" + esc(it.name) + (it.fav ? '<span class="fav-dot" title="House favourite"></span>' : "") + xmasChip(it) + "</span>" +
        '<span class="p' + (p.sold ? " sold" : "") + '">' + esc(p.text) + "</span>" +
        (it.desc ? '<span class="d">' + esc(it.desc) + "</span>" : "") + "</li>";
    };
    var shown = function (list) { return (list || []).filter(function (it) { return !it.season || H.inSeason(it, now.month); }); };
    // One column for each group of drinks. Each column fades in a moment after the one before.
    var groups = (Array.isArray(S.bar) ? S.bar : []).filter(function (g) { return shown(g.items).length; });
    $("#bar-groups").innerHTML = groups.map(function (g, i) {
      return '<div class="bar-col" data-reveal style="--d:' + ((i % 3) * 0.08).toFixed(2) + 's"><h3>' + esc(g.title) +
        (g.note ? " <span>" + esc(g.note) + "</span>" : "") + '</h3><ul class="drink-list compact">' +
        shown(g.items).map(row).join("") + "</ul></div>";
    }).join("");
    // The drinks count in the highlights.
    var dc = $("#drink-count"), total = groups.reduce(function (n, g) { return n + shown(g.items).length; }, 0);
    if (dc && total) { dc.setAttribute("data-count", total); dc.textContent = total; }
    var g = S.goldenHour || {};
    $(".golden-time").textContent = g.time || "";
    $("#golden-text").textContent = g.text || "";

    var img = $(".bar-hero img"), fig = $(".bar-hero");
    if (!reduce) onScroll(function () {
      var r = fig.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      var p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
      img.style.setProperty("--zoom", (1.14 - p * 0.14).toFixed(4));
    });
  });

  /* ---------- Hours ---------- */
  safe("hours", function () {
    var order = [1, 2, 3, 4, 5, 6, 0], rows = "";
    order.forEach(function (d) {
      var w = H.windowFor(S.hours, d), today = d === now.wd;
      rows += '<li class="' + (today ? "today" : "") + '"><span>' + H.DAYS[d] + (today ? '<span class="now">Today</span>' : "") + "</span>" +
        (w ? "<span>" + cap(H.hm(w.o) + " to " + H.hm(w.c)) + (w.k < w.c ? "<small>Kitchen until " + H.hm(w.k) + "</small>" : "") + "</span>" : "<span>Closed</span>") + "</li>";
    });
    (S.closedDates || []).forEach(function (c) {
      if (!c || !c.date || c.date < now.date || c.date > H.addDays(now.date, 45)) return;
      rows += "<li><span>" + esc(H.longDate(c.date)) + "</span><span>Closed" + (c.note ? "<small>" + esc(c.note) + "</small>" : "") + "</span></li>";
    });
    $("#hours-list").innerHTML = rows;
  });

  /* ---------- Booking ---------- */
  var bookFor = function () {};
  var bookGroup = function () {};

  safe("booking", function () {
    var form = $("#booking"), guestBox = $("#guest-tiles"), dayBox = $("#day-tiles"), timeBox = $("#time-tiles");
    var other = $("#res-date"), timeNote = $("#time-note"), err = $("#res-error"), submit = $("#res-submit");
    var max = Number(B.maxGuests) || 10;
    var state = { guests: "2", date: null, time: null };

    // Guests
    var g = "";
    for (var n = 1; n <= max; n++) {
      g += '<label class="tile-opt"><input type="radio" name="guests" value="' + n + '"' + (n === 2 ? " checked" : "") + '><span>' + n + "</span></label>";
    }
    g += '<label class="tile-opt"><input type="radio" name="guests" value="' + (max + 1) + '+"><span>' + (max + 1) + "+<small>We’ll call</small></span></label>";
    guestBox.innerHTML = g;

    // Days: the next two weeks as tiles, any later date from the picker.
    var days = [];
    for (var i = 0; i < 14; i++) days.push(H.addDays(now.date, i));
    var bookable = function (ds) { return H.slotsFor(S, ds, now).length > 0; };
    dayBox.innerHTML = days.map(function (ds, i) {
      var d = H.dowOf(ds), ok = bookable(ds);
      var top = i === 0 ? "Today" : i === 1 ? "Tomorrow" : H.SHORT[d];
      var mon = H.longDate(ds, { weekday: undefined, day: undefined, month: "short" });
      return '<label class="tile-opt"><input type="radio" name="day" value="' + ds + '"' + (ok ? "" : " disabled") + ">" +
        "<span><small>" + top + "</small>" + Number(ds.slice(8)) + "<small>" + (ok ? mon : "Closed") + "</small></span></label>";
    }).join("");
    other.min = now.date;
    other.max = H.addDays(now.date, Number(B.daysAhead) || 60);

    function renderTimes() {
      var slots = state.date ? H.slotsFor(S, state.date, now) : [];
      if (state.time && slots.indexOf(state.time) === -1) state.time = null;
      timeBox.innerHTML = slots.map(function (t) {
        return '<label class="tile-opt"><input type="radio" name="time" value="' + t + '"' + (t === state.time ? " checked" : "") + "><span>" + H.hm(H.toMin(t)) + "</span></label>";
      }).join("");
      var note = "";
      if (!state.date) note = "Choose a day first.";
      else if (!slots.length) {
        var c = H.closedOn(S, state.date);
        note = c ? "We’re closed that day" + (c.note ? " for " + c.note : "") + ". Try another date."
          : state.date === now.date ? "Online booking has closed for today. Call us and we’ll find you a seat." : "We’re closed that day. Try another date.";
      } else note = "Times shown are when your table is ready. Kitchen hours are under Find us.";
      timeNote.textContent = note;
    }

    function renderSummary() {
      var main = $("#sum-main"), sub = $("#sum-sub");
      if (state.date) main.textContent = H.longDate(state.date) + (state.time ? ", " + H.hm(H.toMin(state.time)) : "");
      else main.textContent = "Choose a day and time";
      var guests = state.guests;
      sub.textContent = /\+$/.test(guests) ? "Party of " + guests + ", we’ll call to arrange it" : (guests === "1" ? "Table for one" : "Table for " + guests);
      if (state.date && !state.time) sub.textContent += ". Now choose a time.";
    }

    function setDate(ds) {
      state.date = ds;
      var r = $('input[name="day"][value="' + ds + '"]', dayBox);
      $$('input[name="day"]', dayBox).forEach(function (x) { x.checked = false; });
      if (r && !r.disabled) { r.checked = true; other.value = ""; }
      else other.value = ds;
      renderTimes(); renderSummary();
    }

    var firstOpen = days.filter(bookable)[0];
    setDate(firstOpen || now.date);

    form.addEventListener("change", function (e) {
      var t = e.target;
      if (t.name === "guests") state.guests = t.value;
      if (t.name === "day") setDate(t.value);
      if (t.name === "time") state.time = t.value;
      if (t === other && other.value) setDate(other.value);
      err.textContent = "";
      renderSummary();
    });
    $$(".field input", form).forEach(function (inp) {
      inp.addEventListener("input", function () { inp.parentNode.classList.remove("invalid"); });
    });

    bookFor = function (ds) {
      setDate(ds);
      $("#book").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    };
    // A big table: picks the last guests option, where the team calls back to arrange it.
    bookGroup = function () {
      var r = $('input[name="guests"][value$="+"]', guestBox);
      if (r) { r.checked = true; state.guests = r.value; }
      renderSummary();
      $("#book").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      setTimeout(function () { $("#res-name").focus({ preventScroll: true }); }, reduce ? 0 : 700);
    };

    function fail(msg, el) {
      err.textContent = msg;
      if (el) {
        if (el.parentNode.classList.contains("field")) el.parentNode.classList.add("invalid");
        el.focus({ preventScroll: true });
        el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      }
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      err.textContent = "";
      var name = $("#res-name").value.trim(), phone = $("#res-phone").value.trim(), email = $("#res-email").value.trim();
      if (!state.date || !H.slotsFor(S, state.date, now).length) return fail("Choose a day we’re open.", $('input[name="day"]:not([disabled])', dayBox));
      if (!state.time) return fail("Choose a time for your table.", $('input[name="time"]', timeBox) || other);
      if (!name) return fail("Add the name for the booking.", $("#res-name"));
      if (phone.replace(/\D/g, "").length < 7) return fail("Add a mobile number so we can confirm.", $("#res-phone"));
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email address doesn’t look right.", $("#res-email"));

      var booking = {
        date: state.date, time: state.time, guests: state.guests, name: name, phone: phone, email: email,
        occasion: $("#res-occasion").value, notes: $("#res-notes").value.trim(), company: $("#res-company").value
      };
      var when = H.longDate(booking.date) + " at " + H.hm(H.toMin(booking.time));
      var party = /\+$/.test(booking.guests) ? "a party of " + booking.guests : (booking.guests === "1" ? "one" : booking.guests + " guests");

      if (B.endpoint) {
        submit.disabled = true; submit.textContent = "Sending…";
        fetch(B.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(booking) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; }); })
          .then(function (res) {
            if (!res.ok) throw new Error(res.body && res.body.error || "failed");
            done("sent", booking, when, party, null);
          })
          .catch(function (e2) {
            fail((e2 && e2.message && e2.message !== "failed" && e2.message.length < 140 ? e2.message + " " : "We couldn’t send that just now. ") + "You can also call " + (C.phoneDisplay || "us") + ".");
          })
          .then(function () { submit.disabled = false; submit.textContent = "Request this table"; });
      } else {
        var msg = "Hi StreetLight, I'd like to book a table.\n\n" +
          "Name: " + name + "\nWhen: " + when + "\nGuests: " + booking.guests + "\nPhone: " + phone +
          (email ? "\nEmail: " + email : "") + (booking.occasion ? "\nOccasion: " + booking.occasion : "") +
          (booking.notes ? "\nNotes: " + booking.notes : "");
        var url = "https://wa.me/" + String(C.whatsapp || "").replace(/\D/g, "") + "?text=" + encodeURIComponent(msg);
        try { window.open(url, "_blank", "noopener"); } catch (e3) { /* pop-up blocked: the button below still works */ }
        done("whatsapp", booking, when, party, url);
      }
    });

    function done(mode, booking, when, party, waUrl) {
      form.hidden = true;
      var box = $("#booked");
      $("#booked-summary").textContent = when + ", " + party + ".";
      if (mode === "sent") {
        $("#booked-title").textContent = "Your table is requested.";
        $("#booked-next").textContent = "We’ll confirm on WhatsApp or by text at " + booking.phone + ", usually within the hour.";
        $("#booked-wa").hidden = true;
      } else {
        $("#booked-title").textContent = "Almost there.";
        $("#booked-next").textContent = "Your booking is written out in WhatsApp. Press send there and we’ll confirm shortly. If WhatsApp didn’t open, use the button below.";
        var wa = $("#booked-wa"); wa.href = waUrl; wa.hidden = false; wa.textContent = "Send on WhatsApp";
      }
      box.hidden = false;
      box.focus({ preventScroll: true });
      box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }

    $("#booked-again").addEventListener("click", function () {
      form.reset();
      state.guests = "2"; state.time = null;
      setDate(firstOpen || now.date);
      $("#booked").hidden = true; form.hidden = false;
      $("#book").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
  });

  /* ---------- Newsletter ---------- */
  safe("signup", function () {
    var f = $("#signup"), msg = $("#signup-msg");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = $("#signup-email").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Enter an email address."; return; }
      var ep = (S.newsletter || {}).endpoint;
      if (ep) {
        msg.textContent = "Signing you up…";
        fetch(ep, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email }) })
          .then(function (r) { if (!r.ok) throw new Error(); msg.textContent = "You’re on the list."; f.reset(); })
          .catch(function () { msg.textContent = "That didn’t go through. Please try again in a moment."; });
      } else {
        try {
          location.href = "mailto:" + (C.email || "") + "?subject=" + encodeURIComponent("Add me to the StreetLight email list") +
            "&body=" + encodeURIComponent("Please add " + email + " to your email list.");
        } catch (e2) { /* some browsers block mail links; the message below covers it */ }
        msg.textContent = "Your email app should open with the request written out. If it doesn’t, email " + (C.email || "us") + " and we’ll add you.";
      }
    });
  });

  /* ---------- Navigation ---------- */
  safe("nav", function () {
    var toggle = $("#gnav-toggle"), sheet = $("#sheet-nav");
    var setOpen = function (open) {
      toggle.setAttribute("aria-expanded", open);
      document.documentElement.style.overflow = open ? "hidden" : "";
      if (open) { sheet.hidden = false; requestAnimationFrame(function () { sheet.classList.add("open"); }); }
      else { sheet.classList.remove("open"); sheet.hidden = true; }
    };
    toggle.addEventListener("click", function () { setOpen(toggle.getAttribute("aria-expanded") !== "true"); });
    sheet.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") { setOpen(false); toggle.focus(); } });
    window.addEventListener("resize", function () { if (window.innerWidth > 734 && !sheet.hidden) setOpen(false); });

    var links = $$(".gnav-links a");
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["menu", "order", "bar", "events", "visit"].forEach(function (id) { var el = document.getElementById(id); if (el) spy.observe(el); });
  });

  /* ---------- Reveal on scroll ---------- */
  /* ---------- Photos fade in once loaded; the bar firms up after the hero ---------- */
  safe("images", function () {
    var imgs = $$(".tile-photo img, .bar-hero img, .card-shot img");
    imgs.forEach(function (img) {
      var done = function () { img.classList.add("loaded"); };
      if (img.complete && img.naturalWidth) done();
      else { img.addEventListener("load", done); img.addEventListener("error", done); }
    });
    setTimeout(function () { imgs.forEach(function (img) { img.classList.add("loaded"); }); }, 6000);
  });
  safe("nav-scrolled", function () {
    var nav = $(".gnav");
    onScroll(function (y) { nav.classList.toggle("scrolled", y > 24); });
  });

  /* ---------- Numbers count up as they come into view ---------- */
  safe("count", function () {
    if (reduce || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target, to = Number(el.getAttribute("data-count")), t0 = 0;
        requestAnimationFrame(function step(t) {
          if (!t0) t0 = t;
          var p = Math.min(1, (t - t0) / 1500), e = 1 - Math.pow(1 - p, 4);
          el.textContent = String(Math.round(to * e));
          if (p < 1) requestAnimationFrame(step);
        });
      });
    }, { threshold: 0.6 });
    $$("[data-count]").forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) el.textContent = "0";
      io.observe(el);
    });
  });

  /* ---------- Embers rising off the grill ---------- */
  safe("embers", function () {
    var cv = $(".embers");
    var f = cv && fireField(cv, cv.parentNode, { n: 60 });
    if (f) f.start();
  });

  /* ---------- On dark sections, a warm light follows the pointer ---------- */
  safe("glow", function () {
    if (reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    $$(".story, .bar, .xmas").forEach(function (sec) {
      sec.classList.add("glow");
      sec.addEventListener("pointermove", function (e) {
        var r = sec.getBoundingClientRect();
        sec.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px");
        sec.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px");
        sec.classList.add("glowing");
      }, { passive: true });
      sec.addEventListener("pointerleave", function () { sec.classList.remove("glowing"); });
    });
  });

  safe("reveal", function () {
    var items = $$("[data-reveal]");
    if (reduce || !("IntersectionObserver" in window)) { items.forEach(function (el) { el.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    items.forEach(function (el) { io.observe(el); });
  });

})();
