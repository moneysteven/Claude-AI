// Find: results update as you type (250ms after the last key), same rows as the board.
(function () {
  var form = document.querySelector('[data-find]');
  var out = document.querySelector('[data-results]');
  if (!form || !out) return;
  var input = form.querySelector('input[name=q]');
  var timer = null, slow = null, seq = 0;
  function run() {
    var q = input.value.trim();
    var my = ++seq;
    clearTimeout(slow);
    // skeleton only if it takes a while, so fast answers never flash
    slow = setTimeout(function () { if (my === seq) out.classList.add('is-loading'); }, 300);
    if (history.replaceState) history.replaceState(null, '', q ? '/staff/find?q=' + encodeURIComponent(q) : '/staff/find');
    fetch('/staff/find?partial=1&q=' + encodeURIComponent(q), { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) { if (my !== seq) return; out.innerHTML = html; })
      .catch(function () { if (my === seq) out.innerHTML = '<p class="note note--error">Couldn’t search just now. Check the connection.</p>'; })
      .then(function () { if (my === seq) { clearTimeout(slow); out.classList.remove('is-loading'); } });
  }
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 250); });
  form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); run(); });
})();
