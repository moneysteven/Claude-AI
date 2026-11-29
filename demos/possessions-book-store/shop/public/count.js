// Stock count: +/- steppers, and Save without leaving the row ("Saved" shows for 2 seconds).
(function () {
  document.querySelectorAll('form[data-count]').forEach(function (form) {
    var input = form.querySelector('input[name=counted]');
    var saved = form.querySelector('[data-saved]');
    var timer = null;
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]');
      if (!b) return;
      var v = Math.max(0, Math.min(99999, (Number(input.value) || 0) + Number(b.getAttribute('data-step'))));
      input.value = v;
    });
    function say(text, bad) {
      clearTimeout(timer);
      saved.textContent = text;
      saved.classList.toggle('is-error', !!bad);
      saved.classList.add('is-on');
      if (!bad) timer = setTimeout(function () { saved.classList.remove('is-on'); }, 2000);
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      fetch(form.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) return say(d.error, true);
          say('Saved');
          var row = form.closest('tr');
          var should = row && row.querySelector('td[data-label="Should be on shelf"] .num');
          if (should) should.textContent = d.qty + d.held;
          var not = row && row.querySelector('td:first-child small');
          if (not) not.remove();
        })
        .catch(function () { form.submit(); }); // fall back to a normal save
    });
  });
})();
