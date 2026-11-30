// Sign in, first-time setup, Welcome and the goodbye: the live clock (Jamaica time), the checks that
// need no lookup (empty fields, 8 characters, matching passwords), the 5-minute lock on the Sign-in
// button, and the timed welcome (1.5s) and goodbye (2s). Passwords are only ever checked on the server.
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
      var parts = tf.format(new Date()).split(/\s/);
      hm.textContent = parts[0]; ampm.textContent = parts[1] || '';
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
  // ---- goodbye: 2 seconds, then back to Sign in
  var bye = d.querySelector('[data-bye]');
  if (bye) {
    setTimeout(function () { fadeOut(bye, 240, function () { location.href = '/staff/signin'; }); }, 2000);
    return;
  }

  // ---- one message line under the heading; the field it is about is marked too
  function say(form, text, field) {
    var msg = form.querySelector('[data-msg]');
    form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    msg.textContent = text;
    msg.hidden = !text;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', msg.id); field.focus(); }
  }

  // ---- Sign in
  var signin = d.querySelector('[data-signin]');
  if (signin) {
    var btn = signin.querySelector('[data-signin-btn]');
    var wait = Number(signin.getAttribute('data-wait')) || 0;
    if (wait > 0) {
      // too many tries on this device: the button stays locked until the 5 minutes are up
      btn.disabled = true;
      var until = Date.now() + wait * 1000;
      var lockTimer = setInterval(function () {
        if (Date.now() < until) return;
        clearInterval(lockTimer);
        btn.disabled = false;
        say(signin, '');
      }, 1000);
    }
    // a counter tablet can sit on Sign in all night: refresh the page (and its form token) every
    // few hours while nobody is typing, so the first sign-in of the morning never says "expired"
    setInterval(function () {
      var pw = signin.elements.namedItem('password');
      if (!pw.value && d.activeElement !== pw) location.reload();
    }, 4 * 3600 * 1000);
    signin.addEventListener('submit', function (e) {
      if (btn.disabled) { e.preventDefault(); return; }
      var email = signin.elements.namedItem('email'), pw = signin.elements.namedItem('password');
      if (!email.value.trim() || !pw.value) {
        e.preventDefault();
        say(signin, 'Enter the shop email and your password.', !email.value.trim() ? email : pw);
      }
    });
  }

  // ---- first-time setup: name, 8 characters, both passwords the same (the server checks again,
  // and is the only one that can say a password is already in use)
  var setup = d.querySelector('[data-setup]');
  if (setup) {
    setup.addEventListener('submit', function (e) {
      var f = setup.elements, name = f.namedItem('name'), pw = f.namedItem('password'), pw2 = f.namedItem('password2');
      var problem = !name.value.trim() ? ['Enter the name you want to be called.', name]
        : pw.value.length < 8 ? ['Use at least 8 characters.', pw]
        : pw.value !== pw2.value ? ['Those passwords didn’t match. Please try again.', pw2] : null;
      if (problem) { e.preventDefault(); say(setup, problem[0], problem[1]); }
    });
  }

  // ---- My profile: the same checks when the password is being changed
  var profile = d.querySelector('[data-profile]');
  if (profile) {
    profile.addEventListener('submit', function (e) {
      var f = profile.elements, name = f.namedItem('name'), cur = f.namedItem('current'), pw = f.namedItem('password'), pw2 = f.namedItem('password2');
      var changing = cur.value || pw.value || pw2.value;
      var problem = !name.value.trim() ? ['Enter the name you want to be called.', name]
        : !changing ? null
        : !cur.value ? ['Enter your current password to change it.', cur]
        : pw.value.length < 8 ? ['Use at least 8 characters.', pw]
        : pw.value !== pw2.value ? ['Those passwords didn’t match. Please try again.', pw2] : null;
      if (problem) { e.preventDefault(); say(profile, problem[0], problem[1]); }
    });
  }
})();
