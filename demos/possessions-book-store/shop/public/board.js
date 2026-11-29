// Staff board: checks for new paid orders every 15 seconds. When something changes it
// refreshes the page, unless someone is typing, then it shows a button instead.
// A short chime plays for a new paid order (after the first tap on the page; browsers
// don't allow sound before that).
(function () {
  var root = document.querySelector('[data-board]');
  if (!root) return;
  var sig = root.getAttribute('data-sig');
  var bar = root.querySelector('[data-newbar]');
  var updated = root.querySelector('[data-updated]');
  var last = Date.now();
  var audio = null;
  var prevPrep = null;
  document.addEventListener('pointerdown', function () {
    if (!audio && window.AudioContext) { try { audio = new AudioContext(); } catch (e) {} }
  }, { once: true });
  function chime() {
    if (!audio) return;
    try {
      [880, 1318.5].forEach(function (f, i) {
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.18;
        o.frequency.value = f; o.type = 'sine';
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.55);
      });
    } catch (e) {}
  }
  function busy() {
    var a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.value;
  }
  function tick() {
    if (document.hidden) return;
    fetch('/staff/board.json', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (r.status === 401 || r.redirected) { location.reload(); throw 0; } return r.json(); })
      .then(function (d) {
        last = Date.now();
        if (prevPrep !== null && d.toPrepare > prevPrep) chime();
        prevPrep = d.toPrepare;
        document.title = (d.toPrepare ? '(' + d.toPrepare + ') ' : '') + document.title.replace(/^\(\d+\) /, '');
        if (d.sig !== sig) {
          if (busy()) { bar.hidden = false; requestAnimationFrame(function () { bar.classList.add('is-on'); }); }
          else location.reload();
        }
      })
      .catch(function () {});
  }
  if (bar) bar.addEventListener('click', function () { location.reload(); });
  setInterval(tick, 15000);
  setInterval(function () {
    var s = Math.round((Date.now() - last) / 1000);
    if (updated) updated.textContent = s < 20 ? 'just now' : s < 90 ? s + ' seconds ago' : Math.round(s / 60) + ' min ago';
  }, 5000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  tick();
})();
