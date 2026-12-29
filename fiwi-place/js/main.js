(function (init) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---- Header: solid glass background once the page scrolls ----
  var header = document.getElementById('siteHeader');
  function onScroll() {
    header.classList.toggle('is-scrolled', window.scrollY > 40);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- Mobile menu ----
  var hamburger = document.getElementById('hamburgerBtn');
  var mainNav = document.getElementById('mainNav');
  function setMenu(open) {
    mainNav.classList.toggle('is-open', open);
    hamburger.classList.toggle('is-open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  hamburger.addEventListener('click', function () {
    setMenu(!mainNav.classList.contains('is-open'));
  });
  mainNav.querySelectorAll('a, button').forEach(function (el) {
    el.addEventListener('click', function () { setMenu(false); });
  });

  // ---- Hero carousel ----
  var hero = document.getElementById('hero');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.hero-slide'));
  var dotsWrap = document.getElementById('heroDots');
  var current = 0;
  var timer = null;

  slides.forEach(function (slide, i) {
    slide.setAttribute('aria-hidden', i === 0 ? 'false' : 'true');
    var dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', 'Slide ' + (i + 1));
    dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    if (i === 0) dot.classList.add('is-active');
    dot.addEventListener('click', function () { goTo(i); restart(); });
    dotsWrap.appendChild(dot);
  });
  var dots = Array.prototype.slice.call(dotsWrap.children);

  // slides after the first wait for the page to finish loading, so the first
  // screen gets the bandwidth (matters most on mobile data)
  function loadSlide(i) {
    var img = slides[(i + slides.length) % slides.length].querySelector('img[data-srcset]');
    if (!img) return;
    img.srcset = img.getAttribute('data-srcset');
    img.src = img.getAttribute('data-src');
    img.removeAttribute('data-srcset');
    img.removeAttribute('data-src');
  }
  function loadAllSlides() { slides.forEach(function (s, i) { loadSlide(i); }); }
  if (document.readyState === 'complete') loadAllSlides();
  else window.addEventListener('load', loadAllSlides);

  function goTo(index) {
    loadSlide(index);
    slides[current].classList.remove('is-active');
    slides[current].setAttribute('aria-hidden', 'true');
    dots[current].classList.remove('is-active');
    dots[current].setAttribute('aria-selected', 'false');
    current = (index + slides.length) % slides.length;
    slides[current].classList.add('is-active');
    slides[current].setAttribute('aria-hidden', 'false');
    dots[current].classList.add('is-active');
    dots[current].setAttribute('aria-selected', 'true');
  }
  function restart() {
    clearInterval(timer);
    if (!reduceMotion) timer = setInterval(function () { goTo(current + 1); }, 6500);
  }

  document.getElementById('heroNext').addEventListener('click', function () { goTo(current + 1); restart(); });
  document.getElementById('heroPrev').addEventListener('click', function () { goTo(current - 1); restart(); });

  var touchX = null;
  hero.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener('touchend', function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) { goTo(current + (dx < 0 ? 1 : -1)); restart(); }
    touchX = null;
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) clearInterval(timer); else restart();
  });
  // start the slideshow once the opening video has finished
  if (document.documentElement.classList.contains('intro-lock')) document.addEventListener('fiwi:intro-done', restart, { once: true });
  else restart();

  // ---- Merch order modal ----
  var overlay = document.getElementById('bookModalOverlay');
  var modalEventName = document.getElementById('bookModalEvent');
  var lastFocus = null;
  function openModal(itemName) {
    lastFocus = document.activeElement;
    modalEventName.textContent = itemName;
    overlay.hidden = false;
    requestAnimationFrame(function () { overlay.classList.add('is-open'); });
    document.body.style.overflow = 'hidden';
    document.getElementById('bookModalClose').focus();
  }
  function closeModal() {
    if (overlay.hidden) return;
    overlay.classList.remove('is-open');
    document.body.style.overflow = '';
    setTimeout(function () { overlay.hidden = true; }, reduceMotion ? 0 : 250);
    if (lastFocus) lastFocus.focus();
  }
  document.querySelectorAll('[data-order]').forEach(function (btn) {
    btn.addEventListener('click', function (e) { e.preventDefault(); openModal(btn.getAttribute('data-order')); });
  });
  document.getElementById('bookModalClose').addEventListener('click', closeModal);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });

  // ---- Booking, quote, review and viewing pages (full-screen forms emailed to FiWi Place) ----
  var FORM_ENDPOINT = 'https://formsubmit.co/ajax/fiwiplacejaofficial@gmail.com';
  var FORM_CC = 'roanthephotographer@gmail.com'; // a copy of every form goes here too (comma-separate to add more)
  var SEND_SLOW_MS = 6000;   // after this the button says "Still sending..."
  var SEND_LIMIT_MS = 20000; // after this we stop waiting and show the copy / call options
  var pages = {};
  var openPage = null;
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function pad2(n) { return ('0' + n).slice(-2); }
  // the venue's own date and time (Jamaica), so a visitor abroad can't pick a day or hour already past there
  function venueNow() {
    var d = new Date();
    try {
      var p = {};
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Jamaica', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      if (p.year && p.hour) return { date: p.year + '-' + p.month + '-' + p.day, time: pad2(+p.hour % 24) + ':' + p.minute };
    } catch (e) {}
    return { date: d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()), time: pad2(d.getHours()) + ':' + pad2(d.getMinutes()) };
  }
  function todayISO() { return venueNow().date; }
  // "2027-01-09" -> "Sat 9 Jan 2027", "16:00" -> "4:00 pm", for easy-to-read emails
  function niceDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    if (!m) return v || '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function niceTime(v) {
    var m = /^(\d{1,2}):(\d{2})/.exec(v || '');
    if (!m) return v || '';
    var h = +m[1];
    return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' am' : ' pm');
  }

  function setupPage(page) {
    var kind = page.getAttribute('data-kind');
    var form = page.querySelector('.fp-form');
    var eventSel = form.querySelector('.fp-event');
    var errorEl = page.querySelector('.fp-error');
    var submitBtn = page.querySelector('.fp-submit');
    var submitLabel = submitBtn.textContent;
    var doneEl = page.querySelector('.fp-done');
    var fallbackEl = page.querySelector('.fp-fallback');
    var summaryEl = page.querySelector('.fp-summary');
    var capacityEl = form.querySelector('.q-capacity');
    var returnFocus = null;

    function cateringSite() {
      var r = form.querySelector('input[name="Catering location"]:checked');
      return r ? r.value : '';
    }
    function setVisible(el, show) {
      el.hidden = !show;
      el.querySelectorAll('input, select, textarea').forEach(function (c) { c.disabled = !show || c.hasAttribute('data-off'); });
      if (el.matches('input, select, textarea')) el.disabled = !show;
    }
    function listHas(attr, ev) {
      return attr.split(',').map(function (s) { return s.trim(); }).indexOf(ev) !== -1;
    }
    function refresh() {
      var ev = eventSel.value;
      var offsite = ev === 'Catering' && /^Off/.test(cateringSite());
      form.querySelectorAll('[data-show-events]').forEach(function (el) { setVisible(el, listHas(el.getAttribute('data-show-events'), ev)); });
      form.querySelectorAll('[data-hide-events]:not([data-venue])').forEach(function (el) { setVisible(el, !listHas(el.getAttribute('data-hide-events'), ev)); });
      // venue areas: hidden for off-site catering and for events listed in data-hide-events
      form.querySelectorAll('[data-venue]').forEach(function (el) {
        var hideFor = el.getAttribute('data-hide-events');
        setVisible(el, !offsite && !(hideFor && listHas(hideFor, ev)));
      });
      form.querySelectorAll('[data-offsite]').forEach(function (el) { setVisible(el, offsite); });
      // follow-up choices for one location (e.g. picnic area seating)
      var locPick = form.querySelector('input[name="Location"]:checked');
      form.querySelectorAll('[data-show-location]').forEach(function (el) {
        setVisible(el, !!locPick && !locPick.disabled && locPick.value.indexOf(el.getAttribute('data-show-location')) === 0);
      });
      // follow-up questions for one answer, e.g. "Field name=Answer" for the chair & table rental details
      form.querySelectorAll('[data-show-choice]').forEach(function (el) {
        var rule = el.getAttribute('data-show-choice').split('=');
        var pick = Array.prototype.filter.call(form.querySelectorAll('input[type="radio"]:checked'), function (r) { return r.name === rule[0]; })[0];
        setVisible(el, !!pick && !pick.disabled && pick.value.indexOf(rule[1]) === 0);
      });
      // ...and the opposite: hide a section for one answer ("Field name=Answer")
      form.querySelectorAll('[data-hide-choice]').forEach(function (el) {
        var rule = el.getAttribute('data-hide-choice').split('=');
        var pick = Array.prototype.filter.call(form.querySelectorAll('input[type="radio"]:checked'), function (r) { return r.name === rule[0]; })[0];
        setVisible(el, !(pick && !pick.disabled && pick.value.indexOf(rule[1]) === 0));
      });
      // private dinner: show the starters and mains of the chosen menu only
      var pdMenu = form.querySelector('input[name="Private dinner menu"]:checked');
      form.querySelectorAll('[data-pd-menu]').forEach(function (el) {
        setVisible(el, ev === 'Private Dinner' && !!pdMenu && !pdMenu.disabled && pdMenu.value.indexOf(el.getAttribute('data-pd-menu') + ' ') === 0);
      });
      lockBridgeGuests(ev);
      checkCapacity();
    }
    // a dinner on the bridge is for two: show 2 guests and lock the field
    var guestsEl = form.querySelector('.fp-guests');
    var guestsHint = form.querySelector('.fp-guests-hint');
    function lockBridgeGuests(ev) {
      if (!guestsEl) return;
      var setting = form.querySelector('input[name="Private dinner setting"]:checked');
      var bridge = ev === 'Private Dinner' && setting && !setting.disabled && /^On the bridge/.test(setting.value);
      if (bridge) {
        guestsEl.value = '2';
        guestsEl.readOnly = true;
        guestsEl.dataset.locked = '1';
        guestsEl.max = 2;
        guestsEl.closest('[data-req]').classList.remove('has-error');
        guestsEl.classList.remove('is-invalid');
      } else if (guestsEl.dataset.locked) {
        guestsEl.readOnly = false;
        guestsEl.value = '';
        delete guestsEl.dataset.locked;
      }
      if (guestsHint && bridge) { guestsHint.textContent = 'Dinners on the bridge are for 2 people only.'; guestsHint.hidden = false; }
    }
    // the most guests the chosen dinner setting or area allows (none for the
    // entire venue or the open lawn); the guest count can't go above it
    var WORD_NUMBERS = { two: 2, four: 4, eight: 8 };
    function guestCap() {
      var ev = eventSel.value;
      if (ev === 'Private Dinner') {
        var setting = form.querySelector('input[name="Private dinner setting"]:checked');
        var w = setting && !setting.disabled && setting.value.match(/maximum (\w+) people/);
        if (w && WORD_NUMBERS[w[1]]) return { max: WORD_NUMBERS[w[1]], where: setting.value.replace(/ \(.*$/, '').replace(/^(In|On) the /, 'The ') };
        return null;
      }
      var loc = form.querySelector('input[name="Location"]:checked');
      // "capacity 20-30" caps at 30, "capacity 40" at 40; "capacity 1000+" has no cap
      var m = loc && !loc.disabled && loc.value.match(/capacity (\d+)(?:-(\d+))?(?![\d+])/);
      return m ? { max: parseInt(m[2] || m[1], 10), where: loc.value.replace(/ \(.*$/, '') } : null;
    }
    function checkCapacity() {
      if (capacityEl) capacityEl.hidden = true;
      if (!guestsEl || guestsEl.dataset.locked) return;
      var cap = guestCap();
      if (!cap) {
        guestsEl.removeAttribute('max');
        if (guestsHint) guestsHint.hidden = true;
        return;
      }
      guestsEl.max = cap.max;
      var guests = parseInt(guestsEl.value, 10);
      if (guests > cap.max) guestsEl.value = cap.max;
      if (guestsHint) {
        guestsHint.textContent = cap.where + ' holds up to ' + cap.max + ' guests.';
        guestsHint.hidden = false;
      }
    }
    function clearError(e) {
      var wrap = e.target.closest('[data-req]');
      if (wrap) wrap.classList.remove('has-error');
      e.target.classList.remove('is-invalid');
    }
    form.addEventListener('change', function (e) { clearError(e); refresh(); });
    form.addEventListener('input', clearError);
    form.addEventListener('input', function (e) { if (e.target.classList.contains('fp-guests')) checkCapacity(); });

    function showView(view) {
      form.hidden = view !== 'form';
      doneEl.hidden = view !== 'done';
      fallbackEl.hidden = view !== 'fallback';
      page.scrollTop = 0;
      // the button that was focused is now hidden: move focus to the result heading so it is read out
      var result = view === 'done' ? doneEl : view === 'fallback' ? fallbackEl : null;
      var heading = result && result.querySelector('h3');
      if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    }
    function selectEvent(ev) {
      if (!ev) return;
      var parts = ev.split(':');
      ev = parts[0];
      if (!Array.prototype.some.call(eventSel.options, function (o) { return o.value === ev; })) {
        var opt = document.createElement('option');
        opt.textContent = ev;
        eventSel.insertBefore(opt, eventSel.lastElementChild);
      }
      eventSel.value = ev;
      if (parts[1]) {
        var want = parts[1] === 'offsite' ? /^Off/ : /^On/;
        form.querySelectorAll('input[name="Catering location"]').forEach(function (r) { r.checked = want.test(r.value); });
      }
    }
    function setDateLimits() {
      form.querySelectorAll('input.fp-from-today').forEach(function (d) { d.min = todayISO(); });
    }
    function open(ev, notes) {
      returnFocus = document.activeElement;
      setDateLimits();
      if (openPage && openPage !== api) openPage.close(true);
      closeModal();
      setMenu(false);
      selectEvent(ev);
      page.dispatchEvent(new CustomEvent('fp:open'));
      if (notes) {
        var box = form.querySelector('textarea[name="Special requests"], textarea[name="Additional details"]');
        if (box && box.value.indexOf(notes) === -1) box.value = box.value ? box.value + '\n' + notes : notes;
      }
      refresh();
      showView('form');
      page.hidden = false;
      requestAnimationFrame(function () { page.classList.add('is-open'); });
      document.body.style.overflow = 'hidden';
      page.querySelector('.fp-close').focus();
      openPage = api;
    }
    function close(silent) {
      if (page.hidden) return;
      page.classList.remove('is-open');
      document.body.style.overflow = '';
      if (silent) page.hidden = true;
      else setTimeout(function () { page.hidden = true; }, reduceMotion ? 0 : 300);
      if (openPage === api) openPage = null;
      if (!silent && returnFocus) returnFocus.focus();
    }

    function validate() {
      var missing = [];
      setDateLimits(); // the page may have stayed open past midnight
      page.dispatchEvent(new CustomEvent('fp:validate'));
      form.querySelectorAll('[data-req]').forEach(function (wrap) {
        if (wrap.closest('[hidden]')) return;
        var radios = wrap.querySelectorAll('input[type="radio"]');
        var bad;
        var label = wrap.getAttribute('data-req');
        if (radios.length) {
          bad = !Array.prototype.some.call(radios, function (r) { return r.checked; });
        } else {
          var c = wrap.querySelector('input, select, textarea');
          bad = !c || !c.value.trim() || (c.type === 'email' && !c.checkValidity());
          if (!bad && c.type === 'date' && c.min && c.value < c.min) { bad = true; label += ' (today or later)'; }
          if (c) c.classList.toggle('is-invalid', bad);
        }
        wrap.classList.toggle('has-error', bad);
        if (bad) missing.push(label);
      });
      // optional dates that must be today or later (e.g. the tour form's exact event date)
      form.querySelectorAll('input.fp-from-today').forEach(function (c) {
        if (c.disabled || c.closest('[data-req]') || c.closest('[hidden]') || !c.value || !c.min || c.value >= c.min) return;
        c.classList.add('is-invalid');
        missing.push(c.name.toLowerCase() + ' (today or later)');
      });
      // optional email boxes: blank is fine, but a mistyped address would bounce our reply
      form.querySelectorAll('input[type="email"]').forEach(function (c) {
        if (c.disabled || c.closest('[data-req]') || c.closest('[hidden]') || !c.value.trim()) return;
        var bad = !c.checkValidity();
        c.classList.toggle('is-invalid', bad);
        if (bad) missing.push('a valid email (or leave it blank)');
      });
      // number boxes: keep within their min/max
      form.querySelectorAll('input[type="number"]').forEach(function (c) {
        if (c.disabled || c.readOnly || c.closest('[hidden]') || (!c.value && !c.validity.badInput) || c.checkValidity()) return;
        var wrap = c.closest('[data-req]');
        c.classList.add('is-invalid');
        if (wrap) wrap.classList.add('has-error');
        var range = c.min && c.max ? ' (' + c.min + '-' + c.max + ')' : c.min ? ' (' + c.min + ' or more)' : '';
        missing.push((wrap ? wrap.getAttribute('data-req') : c.name.toLowerCase()) + range);
      });
      // a time on today's date must still be ahead (Jamaica time)
      var now = venueNow();
      var timeBox = form.querySelector('input.fp-after-now');
      form.querySelectorAll('input.fp-from-today').forEach(function (d) {
        if (!timeBox || timeBox.disabled || d.value !== now.date || !timeBox.value || timeBox.value > now.time) return;
        timeBox.classList.add('is-invalid');
        var wrap = timeBox.closest('[data-req]');
        if (wrap) wrap.classList.add('has-error');
        missing.push('a time later than now (it is ' + niceTime(now.time) + ' in Jamaica)');
      });
      // a choice that needs another answer, e.g. "confirm by Email" needs the email box
      form.querySelectorAll('input[data-needs]:checked').forEach(function (r) {
        var box = form.querySelector('[name="' + r.getAttribute('data-needs') + '"]');
        if (!box || box.disabled || box.value.trim()) return;
        box.classList.add('is-invalid');
        missing.push('your ' + r.getAttribute('data-needs') + ' (to confirm by ' + r.value.toLowerCase() + ')');
      });
      return missing;
    }
    function collect() {
      var data = {};
      new FormData(form).forEach(function (value, key) {
        value = String(value).trim();
        if (!value) return;
        data[key] = data[key] ? data[key] + ', ' + value : value;
      });
      return data;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorEl.hidden = true;
      var missing = validate();
      if (missing.length) {
        errorEl.textContent = 'Please fill in: ' + missing.join(', ') + '.';
        errorEl.hidden = false;
        var first = form.querySelector('.has-error');
        if (first) first.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        return;
      }
      var data = collect();
      if (kind === 'Review') {
        data._subject = 'New FiWi Experience review: ' + data['Rating'] + ' from ' + data['Name'] + ' (' + data['Event type'] + ')' +
          (data['OK to post'] ? ' - OK to post' : ' - private, do not post');
      } else if (kind === 'Tour') {
        delete data.vslot; // the time buttons only fill in the two tour times
        ['Preferred date 1', 'Preferred date 2'].forEach(function (k) {
          if (!data[k]) return;
          var p = data[k].split(' ');
          data[k] = niceDate(p[0]) + ' at ' + niceTime(p[1]);
        });
        if (data['Event date']) data['Event date'] = niceDate(data['Event date']);
        var how = data['Tour type'] || '';
        data._subject = (/^Just/.test(how) ? 'Photos + pricing request'
          : (/^Virtual/.test(how) ? 'Video call tour request: ' : 'Tour request: ') + data['Preferred date 1']) +
          ' (' + data['Name'] + ')' + (data['Event type'] ? ' - ' + data['Event type'] : '');
      } else {
        data._subject = kind + ' request: ' + data['Event type'] + ' (' + data['Name'] + ')';
      }
      data._template = 'table';
      data._cc = FORM_CC;
      data._replyto = data.email;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      // never leave the visitor on "Sending..." if the email service is slow or doesn't answer
      var ctrl = window.AbortController ? new AbortController() : null;
      var slowTimer = setTimeout(function () { submitBtn.textContent = 'Still sending...'; }, SEND_SLOW_MS);
      var limitTimer;
      var tooSlow = new Promise(function (resolve, reject) {
        limitTimer = setTimeout(function () {
          if (ctrl) ctrl.abort();
          reject(new Error('The email service took too long to answer'));
        }, SEND_LIMIT_MS);
      });
      Promise.race([fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        return res.json().then(function (body) {
          if (!res.ok || String(body.success) !== 'true') throw new Error(body.message || 'Send failed');
        });
      }), tooSlow]).then(function () {
        form.reset();
        refresh();
        showView('done');
      }).catch(function () {
        summaryEl.textContent = Object.keys(data).filter(function (k) { return k.charAt(0) !== '_'; })
          .map(function (k) { return k + ': ' + data[k]; }).join('\n');
        showView('fallback');
      }).then(function () {
        clearTimeout(slowTimer);
        clearTimeout(limitTimer);
        submitBtn.disabled = false;
        submitBtn.textContent = submitLabel;
      });
    });

    page.querySelectorAll('.fp-close').forEach(function (b) { b.addEventListener('click', function () { close(); }); });
    page.querySelector('.fp-back').addEventListener('click', function () { showView('form'); });
    page.querySelector('.fp-copy').addEventListener('click', function () {
      var btn = this;
      function show(label) { btn.textContent = label; setTimeout(function () { btn.textContent = 'Copy Request'; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(summaryEl.textContent).then(function () { show('Copied'); }, function () {
          var r = document.createRange(); r.selectNodeContents(summaryEl);
          var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); show('Text selected');
        });
      } else { show('Select the text above'); }
    });

    var api = { open: open, close: close, element: page, currentEvent: function () { return eventSel.value; } };
    refresh();
    return api;
  }

  // ---- FiWi Experience wall: approved reviews from js/reviews.js ----
  (function renderReviews() {
    var wall = document.getElementById('reviewWall');
    var summary = document.getElementById('reviewSummary');
    var list = (window.FIWI_REVIEWS || []).filter(function (r) { return r && r.name && r.text; });
    if (!wall || !list.length) return;
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    function stars(n) {
      n = Math.max(1, Math.min(5, Math.round(Number(n) || 5)));
      return new Array(n + 1).join('★') + new Array(6 - n).join('☆');
    }
    function el(tag, cls, text) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    }
    list.forEach(function (r) {
      var card = el('figure', 'review-card');
      var s = el('p', 'review-stars', stars(r.rating));
      s.setAttribute('aria-label', (Math.round(Number(r.rating) || 5)) + ' out of 5 stars');
      card.appendChild(s);
      if (r.title) card.appendChild(el('h3', 'review-title', r.title));
      card.appendChild(el('blockquote', 'review-text', r.text));
      var by = el('figcaption', 'review-by');
      by.appendChild(el('strong', '', r.name));
      var meta = [r.event];
      var m = /^(\d{4})-(\d{2})/.exec(r.date || '');
      if (m) meta.push(months[parseInt(m[2], 10) - 1] + ' ' + m[1]);
      meta = meta.filter(Boolean).join(' · ');
      if (meta) by.appendChild(el('span', '', meta));
      card.appendChild(by);
      wall.appendChild(card);
    });
    var avg = list.reduce(function (t, r) { return t + (Number(r.rating) || 5); }, 0) / list.length;
    summary.textContent = avg.toFixed(1) + ' out of 5 from ' + list.length + ' guest review' + (list.length === 1 ? '' : 's');
    summary.hidden = false;
    wall.hidden = false;
  })();

  pages.booking = setupPage(document.getElementById('bookingPage'));
  pages.quote = setupPage(document.getElementById('quotePage'));
  pages.review = setupPage(document.getElementById('reviewPage'));
  pages.viewing = setupPage(document.getElementById('viewingPage'));
  setupViewingPicker(document.getElementById('viewingPage'));

  // ---- Book Your Tour: calendar (Sunday to Saturday) and time slots (8:00 am to 5:00 pm) ----
  // Visitors pick 2 preferred tour times. "Preferred Date 1" / "Preferred Date 2" buttons choose which
  // one the calendar and time buttons fill in; each is kept in a hidden input as "YYYY-MM-DD HH:MM"
  // (empty until it has both a day and a time), so the shared form code checks and sends it like
  // any other field. Days and hours already past in Jamaica can't be picked.
  function setupViewingPicker(page) {
    var cal = page && page.querySelector('.vcal');
    if (!cal) return;
    var form = page.querySelector('form');
    var section = page.querySelector('.vwhen');
    var hidden = [form.querySelector('input[name="Preferred date 1"]'), form.querySelector('input[name="Preferred date 2"]')];
    var choiceBtns = Array.prototype.slice.call(page.querySelectorAll('.vchoice'));
    var times = Array.prototype.slice.call(page.querySelectorAll('input[name="vslot"]'));
    var monthEl = cal.querySelector('.vcal-month');
    var daysEl = cal.querySelector('.vcal-days');
    var prevBtn = cal.querySelector('[data-step="-1"]');
    var nextBtn = cal.querySelector('[data-step="1"]');
    var summary = page.querySelector('.vpick-summary');
    var monthSel = form.querySelector('.vmonth');
    var exact = form.querySelector('.vexact');
    var FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var MONTHS_AHEAD = 12;
    var picks = [{ date: '', time: '' }, { date: '', time: '' }];
    var active = 0; // which preferred date is being chosen
    var view = null; // month on show: { y, m } (m 0-11)
    var focusDate = ''; // the day button that keyboard focus should land on

    function utc(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
    function isoOf(d) { return d.toISOString().slice(0, 10); }
    function addDays(iso, n) { var d = utc(iso); d.setUTCDate(d.getUTCDate() + n); return isoOf(d); }
    function monthOf(iso) { var d = utc(iso); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; }
    function shortDate(iso) { var d = utc(iso); return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
    function range() {
      var now = venueNow();
      var lastSlot = times[times.length - 1].value;
      var first = now.time < lastSlot ? now.date : addDays(now.date, 1); // after 5 pm, today is over
      var end = utc(now.date); end.setUTCMonth(end.getUTCMonth() + MONTHS_AHEAD + 1, 0);
      return { now: now, first: first, last: isoOf(end) };
    }
    function complete(p) { return !!(p.date && p.time); }
    function writeHidden(i) {
      var v = complete(picks[i]) ? picks[i].date + ' ' + picks[i].time : '';
      if (hidden[i].value === v) return;
      hidden[i].value = v;
      if (v) hidden[i].dispatchEvent(new Event('change', { bubbles: true })); // clears the "please fill in" mark
    }
    // drop choices that are no longer possible (the page may have stayed open past a time, or past midnight)
    function dropStale(r) {
      var dropped = false;
      picks.forEach(function (p, i) {
        if (p.date && (p.date < r.first || p.date > r.last)) { p.date = ''; dropped = true; }
        if (p.date === r.now.date && p.time && p.time <= r.now.time) { p.time = ''; dropped = true; }
        writeHidden(i);
      });
      // point the calendar at the choice that now needs a new time, so the next tap fills that one
      if (dropped && complete(picks[active]) && !complete(picks[1 - active])) {
        active = 1 - active;
        if (picks[active].date) view = monthOf(picks[active].date);
      }
    }

    function render() {
      var r = range();
      dropStale(r);
      var cur = picks[active], other = picks[1 - active];
      if (!view) view = monthOf(cur.date || r.first);
      var firstM = monthOf(r.first), lastM = monthOf(r.last);
      if (view.y * 12 + view.m < firstM.y * 12 + firstM.m) view = firstM;
      if (view.y * 12 + view.m > lastM.y * 12 + lastM.m) view = lastM;
      monthEl.textContent = FULL_MONTHS[view.m] + ' ' + view.y;
      prevBtn.disabled = view.y === firstM.y && view.m === firstM.m;
      nextBtn.disabled = view.y === lastM.y && view.m === lastM.m;

      var hadFocus = daysEl.contains(document.activeElement);
      var lead = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
      var count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
      var html = '';
      for (var i = 0; i < lead; i++) html += '<span class="vcal-blank"></span>';
      var tabDate = '';
      for (var d = 1; d <= count; d++) {
        var iso = view.y + '-' + pad2(view.m + 1) + '-' + pad2(d);
        var off = iso < r.first || iso > r.last;
        var dow = (lead + d - 1) % 7;
        var sel = iso === cur.date, mark = !sel && iso === other.date;
        html += '<button type="button" class="vcal-day' + (iso === r.now.date ? ' is-today' : '') + (sel ? ' is-selected' : '') +
          (mark ? ' is-other' : '') + '" data-date="' + iso + '"' + (mark ? ' data-mark="' + (2 - active) + '"' : '') +
          ' tabindex="-1"' + (off ? ' disabled' : '') + ' aria-pressed="' + sel + '" aria-label="' + FULL_DAYS[dow] + ' ' + d + ' ' +
          FULL_MONTHS[view.m] + ' ' + view.y + (iso === r.now.date ? ', today' : '') + (mark ? ', Preferred Date ' + (2 - active) : '') +
          (off ? ', not available' : '') + '">' + d + '</button>';
        if (!off && !tabDate) tabDate = iso;
      }
      daysEl.innerHTML = html;
      // one day button takes Tab focus: the one being moved to, else the chosen day, else the first open day
      var want = [focusDate, cur.date, tabDate].filter(function (x) { return x && daysEl.querySelector('[data-date="' + x + '"]:not([disabled])'); })[0];
      if (want) {
        var btn = daysEl.querySelector('[data-date="' + want + '"]');
        btn.tabIndex = 0;
        if (hadFocus) btn.focus(); // keep keyboard users in the calendar after a pick
      }
      syncTimes(r);
      syncChoices();
    }
    function syncTimes(r) {
      var cur = picks[active], other = picks[1 - active];
      var sectionOff = section.hidden;
      times.forEach(function (t) {
        var gone = cur.date === r.now.date && t.value <= r.now.time;
        var taken = !!cur.date && other.date === cur.date && other.time === t.value; // same slot as the other choice
        var off = gone || taken;
        t.disabled = off || sectionOff;
        t.toggleAttribute('data-off', off);
        t.parentNode.classList.toggle('is-off', gone);
        t.parentNode.classList.toggle('is-taken', taken);
        t.nextElementSibling.setAttribute('data-taken', taken ? 'Date ' + (2 - active) : '');
        t.checked = !off && t.value === cur.time;
      });
    }
    function choiceText(p) {
      if (complete(p)) return shortDate(p.date) + ' at ' + niceTime(p.time);
      if (p.date) return shortDate(p.date) + ', now pick a time';
      if (p.time) return niceTime(p.time) + ', now pick a day';
      return 'Pick a day and time';
    }
    function syncChoices() {
      choiceBtns.forEach(function (b, i) {
        b.classList.toggle('is-active', i === active);
        b.classList.toggle('is-done', complete(picks[i]));
        b.setAttribute('aria-pressed', String(i === active));
        b.querySelector('.vchoice-value').textContent = choiceText(picks[i]);
      });
      var cur = picks[active];
      summary.textContent = complete(picks[0]) && complete(picks[1])
        ? 'Your tour times: ' + niceDate(picks[0].date) + ' at ' + niceTime(picks[0].time) + ', or ' + niceDate(picks[1].date) + ' at ' + niceTime(picks[1].time) + '.'
        : complete(cur)
          ? 'Preferred Date ' + (active + 1) + ': ' + niceDate(cur.date) + ' at ' + niceTime(cur.time) + '. Next, tap Preferred Date ' + (2 - active) + '.'
          : 'Choosing Preferred Date ' + (active + 1) + ': ' + (cur.date ? 'now pick a time.' : cur.time ? 'now pick a day.' : 'pick a day, then a time.');
    }
    // once one choice has a day and a time, move on to the other if it still needs one
    // (not while arrow keys are stepping through the times: each step checks a radio)
    function afterPick(advance) {
      writeHidden(0); writeHidden(1);
      if (advance !== false && complete(picks[active]) && !complete(picks[1 - active])) {
        active = 1 - active;
        if (picks[active].date) view = monthOf(picks[active].date);
      }
      render();
    }
    function pickDay(iso) {
      picks[active].date = iso;
      focusDate = iso;
      var other = picks[1 - active];
      if (other.date === iso && other.time === picks[active].time) picks[active].time = ''; // not the same slot twice
      afterPick();
    }
    function step(n) {
      view = { y: view.y, m: view.m + n };
      if (view.m < 0) { view.m = 11; view.y--; }
      if (view.m > 11) { view.m = 0; view.y++; }
      focusDate = '';
      render();
    }

    choiceBtns.forEach(function (b, i) {
      b.addEventListener('click', function () {
        active = i;
        focusDate = '';
        if (picks[i].date) view = monthOf(picks[i].date);
        render();
      });
    });
    prevBtn.addEventListener('click', function () { step(-1); });
    nextBtn.addEventListener('click', function () { step(1); });
    daysEl.addEventListener('click', function (e) {
      var b = e.target.closest('.vcal-day');
      if (b && !b.disabled) pickDay(b.getAttribute('data-date'));
    });
    // arrow keys move between days (into the next or previous month too); Home/End go to the week's ends
    daysEl.addEventListener('keydown', function (e) {
      var b = e.target.closest('.vcal-day');
      if (!b) return;
      var moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
      var iso = b.getAttribute('data-date'), to = null;
      if (moves[e.key]) to = addDays(iso, moves[e.key]);
      else if (e.key === 'Home') to = addDays(iso, -utc(iso).getUTCDay());
      else if (e.key === 'End') to = addDays(iso, 6 - utc(iso).getUTCDay());
      if (!to) return;
      e.preventDefault();
      var r = range();
      if (to < r.first || to > r.last) return;
      focusDate = to;
      var m = monthOf(to);
      if (m.y !== view.y || m.m !== view.m) { view = m; render(); }
      else {
        daysEl.querySelectorAll('.vcal-day').forEach(function (x) { x.tabIndex = -1; });
        daysEl.querySelector('[data-date="' + to + '"]').tabIndex = 0;
      }
      var next = daysEl.querySelector('[data-date="' + to + '"]');
      if (next && !next.disabled) next.focus();
    });
    // a tap, click or Space picks a time; arrow keys only step through them (and set the time) without moving on
    var deliberate = false;
    var timesEl = page.querySelector('.vtimes');
    timesEl.addEventListener('pointerdown', function () { deliberate = true; });
    timesEl.addEventListener('keydown', function (e) { deliberate = e.key === ' ' || e.key === 'Spacebar'; });
    times.forEach(function (t) {
      t.addEventListener('change', function () {
        if (!t.checked) return;
        picks[active].time = t.value;
        afterPick(deliberate);
        deliberate = false;
      });
    });

    // "When is your event?": the next 24 months; an exact date picks its month too
    function exactMonth() {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(exact.value)) return '';
      var d = utc(exact.value);
      return FULL_MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    }
    function hasMonth(label) { return Array.prototype.some.call(monthSel.options, function (o) { return o.value === label; }); }
    // the exact date's month is always chosen (added to the list if it is further ahead)
    function syncMonthToExact() {
      var label = exactMonth();
      if (!label || exact.value < todayISO()) return;
      if (!hasMonth(label)) { var o = document.createElement('option'); o.textContent = label; monthSel.appendChild(o); }
      monthSel.value = label;
    }
    function fillMonths() {
      var now = venueNow();
      var y = +now.date.slice(0, 4), m = +now.date.slice(5, 7) - 1;
      var keep = monthSel.value;
      var html = '<option value="">Not sure yet</option>';
      for (var i = 0; i < 24; i++) html += '<option>' + FULL_MONTHS[(m + i) % 12] + ' ' + (y + Math.floor((m + i) / 12)) + '</option>';
      monthSel.innerHTML = html;
      monthSel.value = keep;
      if (monthSel.value !== keep) monthSel.value = '';
      syncMonthToExact();
    }
    exact.addEventListener('change', syncMonthToExact);
    // choosing another month means the exact date no longer applies
    monthSel.addEventListener('change', function () {
      if (exact.value && monthSel.value !== exactMonth()) exact.value = '';
    });

    // the thank-you note matches the request: a tour, or photos + pricing first
    form.addEventListener('submit', function () {
      var how = form.querySelector('input[name="Tour type"]:checked');
      var photos = !!how && /^Just/.test(how.value);
      page.querySelector('.tour-done-photos').hidden = !photos;
      page.querySelector('.tour-done-tour').hidden = photos;
    });
    // the "send photos + pricing first" choice hides the tour times; refresh the time buttons when it changes
    form.addEventListener('change', function (e) { if (e.target.name === 'Tour type') syncTimes(range()); });
    // before checking the form: drop any time that has passed while the page was open
    page.addEventListener('fp:validate', function () { render(); });
    // each time the form opens: today may have moved on
    page.addEventListener('fp:open', function () { fillMonths(); view = null; focusDate = ''; render(); });
    // after a request is sent the form is reset; the hidden choices need clearing by hand
    form.addEventListener('reset', function () {
      setTimeout(function () {
        picks = [{ date: '', time: '' }, { date: '', time: '' }];
        active = 0; view = null; focusDate = '';
        hidden[0].value = ''; hidden[1].value = '';
        render();
      }, 0);
    });
    fillMonths();
    render();
  }

  document.querySelectorAll('[data-book]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var ev = btn.getAttribute('data-book');
      pages.booking.open(ev === 'General Inquiry' ? '' : ev);
    });
  });
  document.querySelectorAll('[data-review]').forEach(function (btn) {
    btn.addEventListener('click', function (e) { e.preventDefault(); pages.review.open(btn.getAttribute('data-review')); });
  });
  document.querySelectorAll('[data-quote]').forEach(function (btn) {
    btn.addEventListener('click', function (e) { e.preventDefault(); pages.quote.open(btn.getAttribute('data-quote')); });
  });
  document.querySelectorAll('[data-viewing]').forEach(function (btn) {
    btn.addEventListener('click', function (e) { e.preventDefault(); pages.viewing.open(btn.getAttribute('data-viewing')); });
  });
  document.querySelector('#bookingPage .fp-to-quote').addEventListener('click', function () {
    pages.quote.open(pages.booking.currentEvent());
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeModal(); if (openPage) openPage.close(); setMenu(false); }
  });

  // Copy buttons: the visible text is the fallback when the clipboard is unavailable
  document.querySelectorAll('.copy-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var original = btn.textContent;
      function show(label) {
        btn.textContent = label;
        setTimeout(function () { btn.textContent = original; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(btn.getAttribute('data-copy')).then(
          function () { show('Copied'); },
          function () { show('Select text'); }
        );
      } else {
        show('Select text');
      }
    });
  });

  // Booking card: Private Dinner Options only applies to a private dinner, so it is greyed out
  // (and cleared) once another event is picked; picking a setting first chooses Private Dinner
  var widgetEvent = document.getElementById('eventType');
  var widgetMenu = document.getElementById('menuOption');
  var widgetMenuHint = widgetMenu.options[0];
  var widgetMenuLabel = widgetMenuHint.textContent;
  function syncWidgetMenu() {
    var off = widgetEvent.value !== '' && widgetEvent.value !== 'Private Dinner';
    if (off) widgetMenu.value = '';
    widgetMenu.disabled = off;
    widgetMenuHint.textContent = off ? 'Private Dinner only' : widgetMenuLabel;
    widgetMenu.closest('.widget-field').classList.toggle('is-off', off);
  }
  widgetEvent.addEventListener('change', syncWidgetMenu);
  widgetMenu.addEventListener('change', function () {
    if (widgetMenu.value && !widgetEvent.value) { widgetEvent.value = 'Private Dinner'; syncWidgetMenu(); }
  });
  window.addEventListener('pageshow', syncWidgetMenu); // a restored page keeps its old choices
  syncWidgetMenu();

  // Booking card: open the booking page with what the visitor picked
  function widgetNotes() {
    var menu = document.getElementById('menuOption').value;
    var shuttle = document.getElementById('shuttleOption').checked;
    var parts = [];
    if (menu) parts.push('Private dinner setting: ' + menu.replace(/^setting:/, ''));
    if (shuttle) parts.push('Shuttle / transportation requested');
    return parts.join('\n');
  }
  // take out the note lines the booking card added last time (lines the visitor changed stay)
  function removeWidgetLines(text, old) {
    var lines = text.split('\n');
    old.split('\n').forEach(function (line) {
      var i = lines.indexOf(line);
      if (i !== -1) lines.splice(i, 1);
    });
    return lines.join('\n').replace(/^\n+|\n+$/g, '');
  }
  function openFromWidget(page) {
    var ev = document.getElementById('eventType').value;
    var menu = document.getElementById('menuOption').value;
    var setting = menu.indexOf('setting:') === 0 ? menu.slice(8) : '';
    if (setting && !ev) ev = 'Private Dinner';
    var box = page.element.querySelector('textarea[name="Special requests"], textarea[name="Additional details"]');
    var lastNotes = page.element.getAttribute('data-widget-notes');
    if (box && lastNotes) box.value = removeWidgetLines(box.value, lastNotes);
    var notes = widgetNotes();
    page.element.setAttribute('data-widget-notes', notes);
    page.open(ev, notes);
    var radios = page.element.querySelectorAll('input[name="Private dinner setting"]');
    if (setting) {
      var radio = page.element.querySelector('input[name="Private dinner setting"][value="' + setting + '"]');
      if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
    } else if (ev && ev !== 'Private Dinner' && radios.length) {
      // another event was picked, so a private dinner setting from earlier doesn't come back
      radios.forEach(function (r) { r.checked = false; });
      radios[0].dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  document.getElementById('bookingWidget').addEventListener('submit', function (e) {
    e.preventDefault();
    openFromWidget(pages.booking);
  });
  document.getElementById('widgetQuote').addEventListener('click', function () {
    openFromWidget(pages.quote);
  });
});
