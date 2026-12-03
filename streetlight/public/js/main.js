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
  var safe = function (name, fn) { try { fn(); } catch (e) { if (window.console) console.error("[StreetLight] " + name, e); } };
  var C = S.contact || {};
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

  /* ---------- The lamp ---------- */
  var METAL =
    '<g fill="url(#sl-metal)">' +
    '<circle cx="60" cy="9" r="5"/><rect x="58" y="12" width="4" height="13"/>' +
    '<path d="M22 62C30 40 46 27 60 23C74 27 90 40 98 62Z"/>' +
    '<rect x="18" y="59" width="84" height="8" rx="2"/>' +
    '<path d="M36 129H84L76 142H44Z"/><path d="M51 142H69L64 157H56Z"/>' +
    '<rect x="53" y="156" width="14" height="24"/><ellipse cx="60" cy="181" rx="11" ry="4"/>' +
    '<rect x="11" y="204" width="98" height="5" rx="2.5"/><circle cx="11" cy="206.5" r="4.5"/><circle cx="109" cy="206.5" r="4.5"/>' +
    '<path d="M55 183H65L69 498H51Z"/><rect x="50" y="222" width="20" height="6" rx="2"/><rect x="47" y="484" width="26" height="9" rx="2"/>' +
    '<path d="M50 493C49 530 39 556 30 578H90C81 556 71 530 70 493Z"/>' +
    '<rect x="24" y="577" width="72" height="10" rx="1.5"/><rect x="19" y="586" width="82" height="14" rx="1.5"/>' +
    "</g>";
  var LAMP =
    '<svg class="lamp" viewBox="0 0 120 600" aria-hidden="true" focusable="false">' + METAL +
    '<path d="M26 67H94L80 129H40Z" fill="url(#sl-glass-off)"/>' +
    '<path class="glass-lit" d="M26 67H94L80 129H40Z" fill="url(#sl-glass-lit)"/>' +
    '<path d="M26 67L40 129M94 67L80 129M49 67L53 129M71 67L67 129" stroke="#050505" stroke-width="2.4" fill="none"/>' +
    '<g class="wash"><path d="M38 129.5H82M20 67.5H100M14 204.5H106" stroke="#FFC07A" stroke-width="1.2" fill="none"/>' +
    '<path d="M55 183H65L69 498H51Z" fill="url(#sl-wash)"/></g></svg>';

  // At Christmas the post wears a wreath, hung from the collar on a red ribbon.
  // It sits in the lamp's "wash" layer, so it only shows once the lamp is lit.
  var LAMP_XMAS = FESTIVE ? LAMP.replace("</svg>",
    '<g class="wash"><path d="M60 227V246" stroke="#A50E25" stroke-width="2.4"/>' +
    wreathSVG({ cx: 60, cy: 263, r: 15.5, w: 8.5, n: 150, seed: 5, berries: 7 }) + "</g></svg>") : LAMP;

  function lampHTML(opts) {
    opts = opts || {};
    return '<span class="light ambient"></span><span class="light cone"></span><span class="light halo"></span>' +
      (opts.ground ? '<span class="light pool"></span><span class="light streak"></span>' : "") +
      LAMP_XMAS + (opts.reflect ? '<div class="reflection">' + LAMP_XMAS + "</div>" : "");
  }

  function light(post, on, quick) {
    if (!post) return;
    if (on) {
      if (post.classList.contains("on")) return;
      post.classList.toggle("quick", !!quick);
      post.classList.add("on");
    } else {
      post.classList.remove("on", "blink");
    }
  }

  /* ---------- Hero ---------- */
  var startRain = function () {};
  safe("hero", function () {
    var hero = $(".hero"), post = $(".post-main"), copy = $(".hero-copy");
    post.innerHTML = lampHTML({ ground: true, reflect: true });
    var lights = festoon($("#hero-festoon"));

    var go = function () {
      hero.classList.add("ready");
      setTimeout(function () { light(post, true); hero.classList.add("lit"); }, reduce ? 0 : 950);
      setTimeout(function () { if (lights) lights.on(); }, reduce ? 0 : 1900);
      if (!reduce) setTimeout(function () { startRain(); }, 1500);
    };
    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 900); })]).then(go);

    // Now and then the lamp stutters, the way old sodium lamps do.
    if (!reduce) (function loop() {
      setTimeout(function () {
        if (document.visibilityState === "visible" && post.classList.contains("on")) {
          post.classList.remove("blink"); void post.offsetWidth; post.classList.add("blink");
        }
        loop();
      }, 9000 + Math.random() * 10000);
    })();

    onScroll(function (y) {
      if (reduce) return;
      var h = hero.offsetHeight;
      if (y > h) return;
      copy.style.transform = "translate3d(0," + (y * 0.32).toFixed(1) + "px,0)";
      copy.style.opacity = String(Math.max(0, 1 - y / (h * 0.42)).toFixed(3));
    });
  });

  /* ---------- Drizzle (snow at Christmas), visible only inside the light ---------- */
  safe("rain", function () {
    var scene = $(".scene"), cv = $(".rain"), post = $(".post-main");
    if (!cv || !cv.getContext || reduce) return;
    var ctx = cv.getContext("2d");
    var W = 0, Hh = 0, apex, glass, groundY, haloR, drops = [], splashes = [];
    var running = false, visible = true, raf = 0, last = 0, level = 0, wind = -0.16, windTarget = -0.16;
    var TAN = Math.tan(26 * Math.PI / 180);

    function geom() {
      var sr = scene.getBoundingClientRect(), pr = post.getBoundingClientRect();
      apex = { x: pr.left - sr.left + pr.width / 2, y: pr.top - sr.top + pr.height * 0.216 };
      glass = { x: apex.x, y: pr.top - sr.top + pr.height * 0.163 };
      groundY = pr.bottom - sr.top;
      haloR = pr.width * 2.4;
    }
    var SNOW = FESTIVE;
    function spawn(init) {
      var z = 0.35 + Math.random() * 0.65;
      return {
        x: Math.random() * (W + 240) - 120,
        y: init ? Math.random() * Hh : -30 - Math.random() * Hh * (SNOW ? 0.1 : 0.4),
        z: z, len: 8 + 16 * z, v: SNOW ? 22 + 50 * z : 560 + 640 * z,
        r: 0.6 + 2.3 * z * z, ph: Math.random() * 6.283, sw: 0.5 + Math.random() * 1.1,
        land: groundY + (Hh - groundY) * Math.pow(Math.random(), 1.6)
      };
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = scene.clientWidth; Hh = scene.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      geom();
      var n = Math.round(SNOW ? Math.min(320, (W * Hh) / 4200) : Math.min(240, (W * Hh) / 7000));
      drops = []; for (var i = 0; i < n; i++) drops.push(spawn(true));
    }
    function lightAt(x, y) {
      var i = 0;
      if (y > apex.y) {
        var hw = (y - apex.y) * TAN + 8, dx = Math.abs(x - apex.x) / hw;
        if (dx < 1) i = Math.pow(1 - dx, 0.85) * (1 - Math.min(1, (y - apex.y) / (Hh - apex.y)) * 0.4);
      }
      var d = Math.hypot(x - glass.x, y - glass.y);
      if (d < haloR) i = Math.max(i, (1 - d / haloR) * 1.15);
      return Math.min(1, i) * level;
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      level = Math.min(1, level + dt * 0.8);
      wind += (windTarget - wind) * 0.02;
      ctx.clearRect(0, 0, W, Hh);
      if (SNOW) { snowFrame(t, dt); return; }
      ctx.lineCap = "round";
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        d.y += d.v * dt; d.x += d.v * dt * wind;
        if (d.y >= d.land) {
          var li0 = lightAt(d.x, d.land);
          if (li0 > 0.12 && splashes.length < 90) splashes.push({ x: d.x, y: d.land, r: 0, a: li0 * 0.7, z: d.z });
          drops[i] = spawn(false); continue;
        }
        var li = lightAt(d.x, d.y);
        var a = (0.035 + li * 0.62 * d.z) * Math.min(1, Math.max(0, (d.y - 20) / 140));
        ctx.strokeStyle = li > 0.04
          ? "rgba(255," + (196 + li * 40 | 0) + "," + (128 + li * 70 | 0) + "," + a.toFixed(3) + ")"
          : "rgba(235,235,245," + a.toFixed(3) + ")";
        ctx.lineWidth = 0.6 + d.z * 0.8;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.len * wind, d.y - d.len); ctx.stroke();
      }
      for (var j = splashes.length - 1; j >= 0; j--) {
        var s = splashes[j];
        s.r += dt * 26 * (0.6 + s.z); s.a -= dt * 1.7;
        if (s.a <= 0) { splashes.splice(j, 1); continue; }
        ctx.strokeStyle = "rgba(255,206,150," + s.a.toFixed(3) + ")";
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 1.7 * s.z, s.r * 0.38 * s.z, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // Slow flakes that drift on the breeze, catch the lamp and melt on the wet street.
    function snowFrame(t, dt) {
      var tt = t / 1000;
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        d.y += d.v * dt;
        d.x += (Math.sin(tt * d.sw + d.ph) * 18 * d.z + wind * 110 * d.z) * dt;
        if (d.y >= d.land) { drops[i] = spawn(false); continue; }
        var li = lightAt(d.x, d.y);
        var a = (0.05 + li * 0.9 * (0.35 + 0.65 * d.z)) * Math.min(1, Math.max(0, (d.y - 10) / 120)) * Math.min(1, (d.land - d.y) / 26);
        if (a < 0.01) continue;
        ctx.fillStyle = li > 0.04
          ? "rgba(255," + (226 + li * 22 | 0) + "," + (190 + li * 50 | 0) + "," + a.toFixed(3) + ")"
          : "rgba(235,235,245," + a.toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      }
    }
    function play() { if (!running && visible && document.visibilityState === "visible") { running = true; last = 0; raf = requestAnimationFrame(frame); } }
    function stop() { running = false; cancelAnimationFrame(raf); }

    startRain = function () { size(); play(); };
    var sizeQueued = false;
    var ro = new ResizeObserver(function () {
      if (sizeQueued) return; sizeQueued = true;
      requestAnimationFrame(function () { sizeQueued = false; if (W) size(); });
    });
    ro.observe(scene);
    var heroWatch = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible ? (W && play()) : stop(); });
    heroWatch.observe(scene);
    document.addEventListener("visibilitychange", function () { document.visibilityState === "visible" ? (W && play()) : stop(); });
    scene.parentNode.addEventListener("pointermove", function (e) {
      windTarget = -0.16 + (e.clientX / window.innerWidth - 0.5) * 0.28;
    }, { passive: true });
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

  /* ---------- Specials, one card per night ---------- */
  function specialFor(wd, dateStr) {
    var sp = (S.week || [])[wd] || {};
    var month = Number(String(dateStr).split("-")[1]);
    if (sp.offSeason && !H.inSeason(sp, month)) {
      return { dish: sp.offSeason.dish, desc: sp.offSeason.desc, price: sp.offSeason.price, night: sp.night };
    }
    return sp;
  }

  safe("week", function () {
    var list = $("#week-cards"), sd = H.serviceDay(S, now), g = S.goldenHour || {};
    var html = "";
    for (var i = 0; i < 7; i++) {
      var ds = H.addDays(sd.date, i), wd = H.dowOf(ds), sp = specialFor(wd, ds);
      var closed = H.closedOn(S, ds) || !H.windowFor(S.hours, wd);
      var label = i === 0 ? "Tonight" : i === 1 ? "Tomorrow" : "";
      var golden = !closed && (g.days || []).indexOf(wd) !== -1;
      html += '<li class="card' + (closed ? " closed" : "") + '" data-date="' + ds + '" style="--i:' + i + '">' +
        '<div class="card-lamp" aria-hidden="true"><div class="post' + (i === 0 && !closed ? " on" : "") + '">' + lampHTML() + "</div></div>" +
        '<p class="card-day">' + (label ? '<span class="badge' + (i ? " badge-quiet" : "") + '">' + label + "</span>" : "") + H.DAYS[wd] + "</p>" +
        (closed
          ? "<h3>Closed</h3><p class=\"card-desc\">" + esc((H.closedOn(S, ds) || {}).note || "We’re closed this day.") + " See you the next night.</p>"
          : "<h3>" + esc(sp.dish) + '</h3><p class="card-desc">' + esc(sp.desc) + "</p>") +
        '<div class="card-foot"><div>' +
        (closed ? "" : '<p class="card-price">' + money(sp.price) + "</p>") +
        (sp.night && !closed ? '<p class="card-night">' + esc(sp.night) + "</p>" : "") +
        (golden ? '<p class="card-night">Golden hour ' + esc(g.time || "") + "</p>" : "") +
        "</div>" +
        (closed ? "" : '<button class="round" type="button" data-book-date="' + ds + '" aria-label="Book a table for ' + H.DAYS[wd] + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>') +
        "</div></li>";
    }
    list.innerHTML = html;

    // Hovering a night lights its lamp.
    $$(".card", list).forEach(function (card, i) {
      var post = $(".post", card);
      if (card.classList.contains("closed") || i === 0) return;
      card.addEventListener("pointerenter", function () { light(post, true, true); });
      card.addEventListener("pointerleave", function () { light(post, false); });
      card.addEventListener("focusin", function () { light(post, true, true); });
      card.addEventListener("focusout", function () { light(post, false); });
    });

    var rail = $(".carousel"), prev = $("#week-prev"), next = $("#week-next");
    var step = function () { var c = $(".card", list); return c ? c.offsetWidth + 20 : 300; };
    var update = function () {
      prev.disabled = rail.scrollLeft < 8;
      next.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8;
    };
    prev.addEventListener("click", function () { rail.scrollBy({ left: -step(), behavior: reduce ? "auto" : "smooth" }); });
    next.addEventListener("click", function () { rail.scrollBy({ left: step(), behavior: reduce ? "auto" : "smooth" }); });
    rail.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();

    list.addEventListener("click", function (e) {
      var b = e.target.closest("[data-book-date]");
      if (b) bookFor(b.getAttribute("data-book-date"));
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
    $("#xmas-party").addEventListener("click", function () { bookEvent(); });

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
            '<p class="dish-price">' + esc(p.text) + "</p>" +
            (it.desc ? '<p class="dish-desc">' + esc(it.desc) + "</p>" : "") + "</div>";
        }).join("") + "</div>";
    }).join("");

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
    var b = S.bar || {};
    var row = function (it, full) {
      var p = itemPrice(it);
      return "<li><span class=\"n\">" + esc(it.name) + (it.fav ? '<span class="fav-dot" title="House favourite"></span>' : "") + xmasChip(it) + "</span>" +
        '<span class="p' + (p.sold ? " sold" : "") + '">' + esc(p.text) + "</span>" +
        (full && it.desc ? '<span class="d">' + esc(it.desc) + "</span>" : "") + "</li>";
    };
    var shown = function (list) { return (list || []).filter(function (it) { return !it.season || H.inSeason(it, now.month); }); };
    $("#cocktails").innerHTML = shown(b.cocktails).map(function (it) { return row(it, true); }).join("");
    $("#rum-list").innerHTML = shown(b.rum).map(function (it) { return row(it); }).join("");
    $("#more-list").innerHTML = shown(b.more).map(function (it) { return row(it); }).join("");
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
        (w ? "<span>" + H.hm(w.o) + " to " + H.hm(w.c) + "<small>Kitchen until " + H.hm(w.k) + "</small></span>" : "<span>Closed</span>") + "</li>";
    });
    (S.closedDates || []).forEach(function (c) {
      if (!c || !c.date || c.date < now.date || c.date > H.addDays(now.date, 45)) return;
      rows += "<li><span>" + esc(H.longDate(c.date)) + "</span><span>Closed" + (c.note ? "<small>" + esc(c.note) + "</small>" : "") + "</span></li>";
    });
    $("#hours-list").innerHTML = rows;
  });

  /* ---------- Booking ---------- */
  var B = S.booking || {};
  var bookFor = function () {};
  var bookEvent = function () {};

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
    g += '<label class="tile-opt"><input type="radio" name="guests" value="' + (max + 1) + '+"><span>' + (max + 1) + "+<small>Events team</small></span></label>";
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
      sub.textContent = /\+$/.test(guests) ? "Party of " + guests + ", the events team will call" : (guests === "1" ? "Table for one" : "Table for " + guests);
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
      if (t.name === "guests" && /\+$/.test(t.value)) { $("#res-occasion").value = "Private event"; }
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
    bookEvent = function () {
      var r = $('input[name="guests"][value$="+"]', guestBox);
      if (r) { r.checked = true; state.guests = r.value; }
      $("#res-occasion").value = "Private event";
      renderSummary();
      $("#book").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      setTimeout(function () { $("#res-name").focus({ preventScroll: true }); }, reduce ? 0 : 700);
    };
    $("#plan-event").addEventListener("click", function () { bookEvent(); });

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
          .then(function (r) { if (!r.ok) throw new Error(); msg.textContent = "You’re on the list. See you Monday."; f.reset(); })
          .catch(function () { msg.textContent = "That didn’t go through. Please try again in a moment."; });
      } else {
        try {
          location.href = "mailto:" + (C.email || "") + "?subject=" + encodeURIComponent("Add me to the Monday specials email") +
            "&body=" + encodeURIComponent("Please add " + email + " to the weekly specials list.");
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
    ["tonight", "menu", "bar", "events", "visit"].forEach(function (id) { var el = document.getElementById(id); if (el) spy.observe(el); });
  });

  /* ---------- Reveal on scroll ---------- */
  /* ---------- Photos fade in once loaded; the bar firms up after the hero ---------- */
  safe("images", function () {
    var imgs = $$(".tile-photo img, .bar-hero img, .events-photo img");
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
    if (!cv || !cv.getContext || reduce) return;
    var ctx = cv.getContext("2d"), fig = cv.parentNode, W = 0, Hh = 0, ps = [], raf = 0, running = false, last = 0;
    function spawn(init) {
      return {
        x: W * (0.12 + Math.random() * 0.76), y: init ? Hh * (0.3 + Math.random() * 0.7) : Hh + 8,
        v: 16 + Math.random() * 46, r: 0.9 + Math.random() * 1.9, life: init ? Math.random() * 2 : 0,
        max: 2.4 + Math.random() * 3.6, ph: Math.random() * 6.283, f: 1 + Math.random() * 2.6
      };
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = fig.clientWidth; Hh = fig.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ps = []; for (var i = 0; i < 60; i++) ps.push(spawn(true));
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      ctx.clearRect(0, 0, W, Hh);
      ctx.globalCompositeOperation = "lighter";
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        p.life += dt; p.y -= p.v * dt; p.x += Math.sin(p.life * p.f + p.ph) * 14 * dt;
        var k = p.life / p.max;
        if (k >= 1 || p.y < -10) { ps[i] = spawn(false); continue; }
        var a = Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.sin(p.life * 13 + p.ph));
        var g = 170 - 120 * k | 0, b = 60 - 50 * k | 0;
        ctx.fillStyle = "rgba(255," + g + "," + b + "," + (a * 0.24).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = "rgba(255," + (g + 60) + "," + (b + 60) + "," + a.toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting && document.visibilityState === "visible") {
        if (!W) size();
        if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
      } else { running = false; cancelAnimationFrame(raf); }
    });
    io.observe(fig);
    window.addEventListener("resize", function () { if (W) size(); });
  });

  /* ---------- On dark sections, a warm light follows the pointer ---------- */
  safe("glow", function () {
    if (reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    $$(".week, .story, .bar, .xmas").forEach(function (sec) {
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
