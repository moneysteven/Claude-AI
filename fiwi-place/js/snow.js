/*
 * Holiday snow: soft flakes drifting down over the whole page.
 * The layer ignores taps and clicks, sits under the header and menu, rests
 * while the opening video or a booking form is open, and is skipped for visitors who ask
 * their device to reduce motion. The owner asked for it to stop on 1 January 2027: from
 * midnight in Jamaica it no longer starts, and a page left open fades it out. After that
 * the js/snow.js script line at the bottom of index.html can be deleted.
 */
(function () {
  'use strict';
  var SNOW_ENDS = Date.UTC(2027, 0, 1, 5, 0, 0); // 1 January 2027, 12:00 midnight in Jamaica (UTC-5)
  function over() { return Date.now() >= SNOW_ENDS; }
  if (over()) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = 'snow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  // each flake is drawn from a small pre-rendered picture; a faint shadow keeps
  // white flakes visible over the cream sections as well as the dark ones
  function sprite(size, draw) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    g.shadowColor = 'rgba(20, 40, 30, 0.45)';
    g.shadowBlur = size / 8;
    draw(g, size / 2);
    return c;
  }
  var dot = sprite(32, function (g, m) {
    var grad = g.createRadialGradient(m, m, 0, m, m, m * 0.62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(m, m, m * 0.62, 0, Math.PI * 2); g.fill();
  });
  var crystal = sprite(64, function (g, m) {
    var arm = m * 0.72;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.translate(m, m);
    for (var i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, -arm);
      g.moveTo(0, -arm * 0.55); g.lineTo(-arm * 0.24, -arm * 0.78);
      g.moveTo(0, -arm * 0.55); g.lineTo(arm * 0.24, -arm * 0.78);
      g.stroke();
      g.rotate(Math.PI / 3);
    }
  });

  var dpr = 1, w = 0, h = 0, flakes = [];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function makeFlake(anywhere) {
    var big = Math.random() < 0.14;
    var size = big ? rand(9, 15) : rand(2.5, 7);
    return {
      img: big ? crystal : dot,
      size: size,
      x: rand(0, w),
      y: anywhere ? rand(-h * 0.1, h) : rand(-40, -size),
      fall: (big ? rand(18, 32) : rand(22, 55)) * (0.6 + size / 12), // px per second
      sway: rand(8, 26),
      swaySpeed: rand(0.4, 1.1),
      phase: rand(0, Math.PI * 2),
      spin: big ? rand(-0.6, 0.6) : 0,
      angle: rand(0, Math.PI * 2),
      alpha: big ? rand(0.75, 0.95) : rand(0.55, 0.95)
    };
  }
  function resize() {
    var oldW = w, oldH = h;
    w = window.innerWidth; h = window.innerHeight;
    // re-read the pixel ratio each time: zooming or moving to another screen changes it
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    // spread the falling flakes over the new size instead of leaving new space empty
    if (oldW && oldH) flakes.forEach(function (f) { f.x *= w / oldW; f.y *= h / oldH; });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // gentle density: about 30 flakes on a phone, up to 100 on a large screen
    var count = Math.round(Math.min(100, Math.max(30, (w * h) / 13000)));
    while (flakes.length < count) flakes.push(makeFlake(true));
    flakes.length = count;
  }

  var last = 0, t = 0;
  // midnight on 1 January passed while the page was open: fade the snow away and stop
  function finish() {
    window.removeEventListener('resize', resize);
    canvas.style.transition = 'opacity 2s ease';
    canvas.style.opacity = '0';
    window.setTimeout(function () { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); }, 2100);
  }
  function frame(now) {
    if (over()) { finish(); return; }
    // while the opening video or a booking, quote or review page covers the
    // screen, rest instead of drawing
    if (document.documentElement.classList.contains('intro-lock') || document.querySelector('.quote-page.is-open')) {
      last = 0;
      window.setTimeout(function () { window.requestAnimationFrame(frame); }, 300);
      return;
    }
    var dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now; t += dt;
    var wind = Math.sin(t * 0.13) * 10;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.fall * dt;
      f.x += wind * dt * (f.size / 8);
      f.angle += f.spin * dt;
      if (f.y > h + f.size) { flakes[i] = f = makeFlake(false); }
      // wrap round the sides only once the flake (with its sway) is fully out of sight
      var edge = f.sway + f.size + 2;
      if (f.x < -edge) f.x += w + edge * 2; else if (f.x > w + edge) f.x -= w + edge * 2;
      var x = f.x + Math.sin(t * f.swaySpeed + f.phase) * f.sway;
      ctx.globalAlpha = f.alpha;
      if (f.spin) {
        ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.angle);
        ctx.drawImage(f.img, -f.size, -f.size, f.size * 2, f.size * 2);
        ctx.restore();
      } else {
        ctx.drawImage(f.img, x - f.size, f.y - f.size, f.size * 2, f.size * 2);
      }
    }
    ctx.globalAlpha = 1;
    window.requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  // the browser pauses animation frames while the tab is hidden; restart timing cleanly
  document.addEventListener('visibilitychange', function () { last = 0; });
  window.requestAnimationFrame(frame);
})();
