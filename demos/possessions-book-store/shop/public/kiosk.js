// Clock-in kiosk: live clock, name tiles, PIN pad (with physical keys), and the welcome moment.
(function () {
  var d = document;
  var g = window.__glass || {};
  var reduce = g.reduce;
  var SPRING = g.SPRING || 'ease-out', SPRING_MS = g.SPRING_MS || 800;

  // ---- live clock in Jamaica time, ticking every second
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

  // ---- welcome: hold 1.6s, then dissolve into the dashboard
  var welcome = d.querySelector('[data-welcome]');
  if (welcome) {
    var to = welcome.getAttribute('data-to');
    var go = function () { location.href = to; };
    setTimeout(function () {
      if (reduce || !welcome.animate) { if (welcome.animate) welcome.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).onfinish = go; else go(); return; }
      welcome.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 420, easing: 'ease-in', fill: 'forwards' }).onfinish = go;
    }, 1600);
    return;
  }

  var panel = d.querySelector('[data-kiosk]');
  if (!panel) return;
  var choose = panel.querySelector('[data-step="choose"]'), pad = panel.querySelector('[data-step="pin"]');
  var who = pad.querySelector('[data-who]'), dots = pad.querySelectorAll('[data-dots] i'), msg = pad.querySelector('[data-msg]');
  var keys = pad.querySelectorAll('button');
  var no = '', pin = '', busy = false, lockTimer = null;

  function show(step) {
    choose.hidden = step !== 'choose';
    pad.hidden = step !== 'pin';
    var el = step === 'pin' ? pad : choose;
    if (!reduce && el.animate) el.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: SPRING_MS, easing: SPRING });
  }
  function paint() {
    dots.forEach(function (dot, i) {
      var on = i < pin.length;
      if (on && !dot.classList.contains('on') && !reduce && dot.animate) dot.animate([{ transform: 'scale(.6)' }, { transform: 'none' }], { duration: SPRING_MS, easing: SPRING });
      dot.classList.toggle('on', on);
    });
  }
  function openPin(staffNo, first) {
    no = staffNo; pin = ''; msg.textContent = '';
    who.textContent = first ? 'Hello, ' + first : 'Staff ID ' + staffNo;
    paint();
    show('pin');
    pad.querySelector('[data-key="1"]').focus();
  }
  function shake() {
    var row = pad.querySelector('[data-dots]');
    if (reduce || !row.animate) return;
    row.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(0)' }], { duration: 300, easing: 'ease-in-out' });
  }
  function lock(seconds) {
    keys.forEach(function (k) { if (k.hasAttribute('data-key') || k.hasAttribute('data-del')) k.disabled = true; });
    var left = seconds;
    clearInterval(lockTimer);
    var say = function () { msg.textContent = 'Too many wrong PINs. Try again in ' + left + (left === 1 ? ' second.' : ' seconds.'); };
    say();
    lockTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) { clearInterval(lockTimer); keys.forEach(function (k) { k.disabled = false; }); msg.textContent = ''; return; }
      say();
    }, 1000);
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
        else msg.textContent = 'That PIN didn’t match. Try again.';
      })
      .catch(function () { pin = ''; paint(); msg.textContent = 'Couldn’t reach the shop’s system. Check the connection and try again.'; })
      .then(function () { busy = false; });
  }
  function press(k) {
    if (busy) return;
    if (pin.length >= 4) return;
    pin += k; paint();
    if (pin.length === 4) setTimeout(submit, 120);
  }
  pad.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-key')) press(b.getAttribute('data-key'));
    else if (b.hasAttribute('data-del')) { pin = pin.slice(0, -1); paint(); }
    else if (b.hasAttribute('data-back')) { clearInterval(lockTimer); keys.forEach(function (k) { k.disabled = false; }); show('choose'); var t = choose.querySelector('[data-no="' + no + '"]'); if (t) t.focus(); }
  });
  // physical number keys, Backspace, Enter and Esc work too
  d.addEventListener('keydown', function (e) {
    if (pad.hidden) return;
    if (/^[0-9]$/.test(e.key)) { var k = pad.querySelector('[data-key="' + e.key + '"]'); if (k && !k.disabled) { e.preventDefault(); press(e.key); } }
    else if (e.key === 'Backspace') { e.preventDefault(); pin = pin.slice(0, -1); paint(); }
    else if (e.key === 'Enter' && pin.length === 4) { e.preventDefault(); submit(); }
    else if (e.key === 'Escape') { e.preventDefault(); show('choose'); }
  });
  panel.querySelectorAll('[data-no]').forEach(function (t) {
    t.addEventListener('click', function () { openPin(t.getAttribute('data-no'), t.getAttribute('data-first')); });
  });
  // the ID + PIN form: checked in place (it still works as a plain form without scripts)
  var idform = panel.querySelector('[data-idform]');
  idform.addEventListener('submit', function (e) {
    e.preventDefault();
    no = idform.staff_no.value.replace(/\D/g, '');
    pin = idform.pin.value.replace(/\D/g, '').slice(0, 4);
    if (!no || pin.length !== 4) return;
    who.textContent = 'Staff ID ' + no;
    submit();
    // show the pad so a wrong PIN can be retried there
    show('pin'); paint();
    idform.pin.value = '';
  });
})();
