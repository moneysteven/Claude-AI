// Sign in, first-time setup, My profile, Welcome and the thanks: the live clock (Jamaica time), the
// checks that need no lookup (empty fields, 8 characters, matching passwords), the 5-minute lock on
// the Sign-in button, and the timed Welcome (1.5s once the name has landed) and thanks (2s).
// Forms are sent in place, so a wrong password fades in under the heading without the page
// starting over; without JavaScript they post as normal forms. Passwords are only checked on the server.
(function () {
  var d = document, M = window.PBSMotion;
  var reduce = M ? M.reduce() : false;

  // ---- live clock in Jamaica time (only the digits change; it never pulses)
  var hm = d.querySelector('[data-hm]'), ampm = d.querySelector('[data-ampm]'), date = d.querySelector('[data-date]');
  if (hm) {
    var tf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', minute: '2-digit' });
    var df = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', weekday: 'long', day: 'numeric', month: 'long' });
    var tick = function () {
      var parts = tf.format(new Date()).split(/\s/);
      if (hm.textContent !== parts[0]) hm.textContent = parts[0];
      if (ampm.textContent !== (parts[1] || '')) ampm.textContent = parts[1] || '';
      var dt = df.format(new Date()).replace(',', '');
      if (date.textContent !== dt) date.textContent = dt;
    };
    tick();
    setInterval(tick, 1000);
  }

  // the greeting has landed after the hero enter (480ms; 120ms with reduced motion)
  var landed = M ? (reduce ? 120 : M.ms('--motion-hero')) : 0;
  var leave = function (el, href) { if (M) M.leave(el, href); else location.href = href; };

  // ---- Welcome: hold 1.5s once the name has landed, then into Home ("Tap to continue" goes at once)
  var welcome = d.querySelector('[data-welcome]');
  if (welcome) {
    var to = welcome.getAttribute('data-to'), gone = false;
    var go = function () { if (gone) return; gone = true; leave(welcome, to); };
    var timer = setTimeout(go, landed + 1500);
    d.addEventListener('click', function (e) { e.preventDefault(); clearTimeout(timer); go(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clearTimeout(timer); go(); } });
    return;
  }
  // ---- the thanks after clocking out: 2 seconds, then back to Sign in
  var bye = d.querySelector('[data-bye]');
  if (bye) {
    setTimeout(function () { leave(bye, '/staff/signin'); }, landed + 2000);
    return;
  }

  // ---- one message line under the heading; the field it is about is marked (and nudged, if asked)
  function say(form, text, field, nudge) {
    var msg = form.querySelector('[data-msg]');
    form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    if (M) M.message(msg, text); else { msg.textContent = text; msg.hidden = !text; }
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', msg.id);
      field.focus();
      if (nudge && M) M.shake(field);
    }
  }
  // send a form in place; the server answers in JSON. Anything unexpected: post it the normal way
  function send(form) {
    return fetch(form.getAttribute('action'), { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  var fieldOf = function (form, name) { return name ? form.elements.namedItem(name) : null; };

  // ---- Sign in
  var signin = d.querySelector('[data-signin]');
  if (signin) {
    var btn = signin.querySelector('[data-signin-btn]');
    var email = signin.elements.namedItem('email'), pw = signin.elements.namedItem('password');
    var lockTimer = null;
    var lock = function (seconds) {
      // too many tries on this device: the button stays locked until the 5 minutes are up (it never shakes)
      btn.disabled = true;
      var until = Date.now() + seconds * 1000;
      clearInterval(lockTimer);
      lockTimer = setInterval(function () {
        if (Date.now() < until) return;
        clearInterval(lockTimer);
        btn.disabled = false;
        say(signin, '');
      }, 1000);
    };
    var wait = Number(signin.getAttribute('data-wait')) || 0;
    if (wait > 0) lock(wait);
    // a counter tablet can sit on Sign in all night: refresh the page (and its form token) every
    // few hours while nobody is typing, so the first sign-in of the morning never says "expired"
    setInterval(function () { if (!pw.value && d.activeElement !== pw) location.reload(); }, 4 * 3600 * 1000);
    var busy = false;
    signin.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled || busy) return;
      if (!email.value.trim() || !pw.value) { say(signin, 'Enter the shop email and your password.', !email.value.trim() ? email : pw); return; }
      busy = true;
      btn.setAttribute('aria-busy', 'true');
      send(signin).then(function (res) {
        if (res.ok) { location.href = res.to; return; } // the browser cross-fades into Welcome
        busy = false;
        btn.removeAttribute('aria-busy');
        pw.value = '';
        if (res.wait) { lock(res.wait); say(signin, res.msg); pw.focus(); return; }
        var emailWrong = /shop email/.test(res.msg) && !/password/.test(res.msg);
        say(signin, res.msg, emailWrong ? email : pw, /didn’t match/.test(res.msg));
      }).catch(function () { busy = false; signin.submit(); });
    });
  }

  // ---- first-time setup: name, 8 characters, both passwords the same (the server checks again,
  // and is the only one that can say a password is already in use)
  var setup = d.querySelector('[data-setup]');
  if (setup) {
    var sending = false;
    setup.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      var f = setup.elements, name = f.namedItem('name'), p1 = f.namedItem('password'), p2 = f.namedItem('password2');
      var problem = !name.value.trim() ? ['Enter the name you want to be called.', name]
        : p1.value.length < 8 ? ['Use at least 8 characters.', p1]
        : p1.value !== p2.value ? ['Those passwords didn’t match. Please try again.', p2] : null;
      if (problem) { say(setup, problem[0], problem[1], problem[1] !== name); return; }
      sending = true;
      send(setup).then(function (res) {
        sending = false;
        if (res.ok) { location.href = res.to; return; }
        if (res.expired) { location.reload(); return; }
        var field = fieldOf(setup, res.field);
        if (field && /^password/.test(res.field)) { p1.value = ''; p2.value = ''; field = p1; }
        say(setup, res.msg, field, !!field && field !== name);
      }).catch(function () { sending = false; setup.submit(); });
    });
  }

  // ---- My profile: the same checks when the password is being changed; "Saved" shows in place
  var profile = d.querySelector('[data-profile]');
  if (profile) {
    var saving = false;
    profile.addEventListener('submit', function (e) {
      e.preventDefault();
      if (saving) return;
      var f = profile.elements, name = f.namedItem('name'), cur = f.namedItem('current'), p1 = f.namedItem('password'), p2 = f.namedItem('password2');
      var changing = cur.value || p1.value || p2.value;
      var problem = !name.value.trim() ? ['Enter the name you want to be called.', name]
        : !changing ? null
        : !cur.value ? ['Enter your current password to change it.', cur]
        : p1.value.length < 8 ? ['Use at least 8 characters.', p1]
        : p1.value !== p2.value ? ['Those passwords didn’t match. Please try again.', p2] : null;
      if (problem) { say(profile, problem[0], problem[1], problem[1] !== name); return; }
      saving = true;
      send(profile).then(function (res) {
        saving = false;
        if (!res.ok) { say(profile, res.msg, fieldOf(profile, res.field), res.field && res.field !== 'name'); return; }
        say(profile, '');
        cur.value = ''; p1.value = ''; p2.value = '';
        // the device setting changes the top bar, so that one needs the page again
        if (res.shared !== d.body.hasAttribute('data-shared')) { location.reload(); return; }
        var who = d.querySelector('.menu__who b'), av = d.querySelector('.menu > summary .avatar'), sum = d.querySelector('.menu > summary');
        if (who) who.textContent = res.name;
        if (av) av.textContent = res.initials;
        if (sum) sum.setAttribute('aria-label', 'Account menu, ' + res.first);
        if (M) M.flashText(profile.querySelector('[data-saved]'), res.saved);
      }).catch(function () { saving = false; profile.submit(); });
    });
  }
})();
