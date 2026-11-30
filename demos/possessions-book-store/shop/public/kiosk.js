// RETIRED: the name-tile kiosk and PIN pad. No page loads this script any more (Sign in uses signin.js).
// Clock-in kiosk: live clock, name tiles, the PIN pad (physical number keys too), the welcome
// moment and the goodbye. The PIN is checked on the server; the browser never sees a PIN.
(function () {
  var d = document;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fadeOut = function (el, ms, then) {
    if (!el.animate) { then(); return; }
    var a = el.animate(reduce ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: reduce ? 120 : ms, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = then;
  };

  // ---- live clock in Jamaica time
  var hm = d.querySelector('[data-hm]'), ampm = d.querySelector('[data-ampm]'), date = d.querySelector('[data-date]');
  if (hm) {
    var tf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', minute: '2-digit' });
    var df = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', weekday: 'long', day: 'numeric', month: 'long' });
    var tick = function () {
      var parts = tf.format(new Date()).split(' ');
      hm.textContent = parts[0]; ampm.textContent = parts[1];
      date.textContent = df.format(new Date()).replace(',', '');
    };
    tick();
    setInterval(tick, 1000);
  }

  // ---- welcome: hold 1.5s, then fade into Home ("Tap to continue" skips the wait)
  var welcome = d.querySelector('[data-welcome]');
  if (welcome) {
    var to = welcome.getAttribute('data-to'), gone = false;
    var go = function () { if (gone) return; gone = true; fadeOut(welcome, 240, function () { location.href = to; }); };
    var timer = setTimeout(go, 1500);
    d.addEventListener('click', function (e) { e.preventDefault(); clearTimeout(timer); go(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clearTimeout(timer); go(); } });
    return;
  }
  // ---- goodbye: 2 seconds, then back to the kiosk
  var bye = d.querySelector('[data-bye]');
  if (bye) {
    var back = function () { fadeOut(bye, 240, function () { location.href = '/staff/clock'; }); };
    setTimeout(back, 2000);
    return;
  }

  var panel = d.querySelector('[data-kiosk]');
  if (!panel) return;
  var choose = panel.querySelector('[data-step="choose"]'), pad = panel.querySelector('[data-step="pin"]');
  var who = pad.querySelector('[data-who]'), dotsRow = pad.querySelector('[data-dots]'), dots = dotsRow.querySelectorAll('i'), msg = pad.querySelector('[data-msg]');
  var keys = pad.querySelectorAll('button');
  var no = '', pin = '', busy = false, lockTimer = null, opener = null;

  function show(step) {
    choose.hidden = step !== 'choose';
    pad.hidden = step !== 'pin';
    var el = step === 'pin' ? pad : choose;
    if (el.animate) el.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: reduce ? 120 : 240, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  function paint() { dots.forEach(function (dot, i) { dot.classList.toggle('on', i < pin.length); }); }
  function openPin(staffNo, first, from) {
    no = staffNo; pin = ''; msg.textContent = ''; opener = from || null;
    who.textContent = first ? first : 'Staff ID ' + staffNo;
    paint();
    show('pin');
    who.focus();
  }
  function backToChoose() {
    clearInterval(lockTimer); unlock();
    show('choose');
    if (opener && opener.isConnected) opener.focus();
  }
  function shake() {
    if (reduce) return;
    dotsRow.classList.remove('shake');
    void dotsRow.offsetWidth;
    dotsRow.classList.add('shake');
  }
  function unlock() { keys.forEach(function (k) { k.disabled = false; }); }
  function lock(seconds) {
    keys.forEach(function (k) { if (k.hasAttribute('data-key') || k.hasAttribute('data-clear')) k.disabled = true; });
    msg.textContent = 'Too many tries. Please wait 1 minute.';
    clearInterval(lockTimer);
    var left = seconds || 60;
    lockTimer = setInterval(function () { left -= 1; if (left <= 0) { clearInterval(lockTimer); unlock(); msg.textContent = ''; } }, 1000);
  }
  function submit() {
    if (busy) return;
    busy = true;
    var body = new URLSearchParams({ _csrf: window.__csrf, staff_no: no, pin: pin });
    fetch('/staff/clock', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res.ok) { location.href = res.redirect; return; }
        pin = ''; paint(); shake();
        if (res.error === 'locked') lock(res.wait || 60);
        else msg.textContent = 'That PIN didn’t match. Please try again.';
      })
      .catch(function () { pin = ''; paint(); msg.textContent = 'Couldn’t reach the shop’s system. Check the connection and try again.'; })
      .then(function () { busy = false; });
  }
  function press(k) {
    if (busy || pin.length >= 4) return;
    if (msg.textContent && !/wait/.test(msg.textContent)) msg.textContent = '';
    pin += k; paint();
    if (pin.length === 4) setTimeout(submit, 120); // checks itself on the 4th number
  }
  pad.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-key')) press(b.getAttribute('data-key'));
    else if (b.hasAttribute('data-clear')) { pin = ''; paint(); }
    else if (b.hasAttribute('data-back')) backToChoose();
  });
  // physical number keys, Backspace, Esc
  d.addEventListener('keydown', function (e) {
    if (pad.hidden) return;
    if (/^[0-9]$/.test(e.key)) { var k = pad.querySelector('[data-key="' + e.key + '"]'); if (k && !k.disabled) { e.preventDefault(); press(e.key); } }
    else if (e.key === 'Backspace') { e.preventDefault(); pin = pin.slice(0, -1); paint(); }
    else if (e.key === 'Escape') { e.preventDefault(); backToChoose(); }
  });
  panel.querySelectorAll('[data-no]').forEach(function (t) {
    t.addEventListener('click', function () { openPin(t.getAttribute('data-no'), t.getAttribute('data-first'), t); });
  });
  // "Use my staff ID instead"
  var idOpen = panel.querySelector('[data-id-open]'), idform = panel.querySelector('[data-idform]');
  idOpen.addEventListener('click', function () {
    var show_ = idform.hidden;
    idform.hidden = !show_;
    idOpen.setAttribute('aria-expanded', String(show_));
    if (show_) idform.staff_no.focus();
  });
  idform.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = idform.staff_no.value.replace(/\D/g, '');
    if (!n) { idform.staff_no.focus(); return; }
    openPin(n, '', idform.staff_no);
  });
})();
