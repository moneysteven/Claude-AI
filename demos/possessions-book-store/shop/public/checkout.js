// Checkout: +/− buttons and a live total (the server always re-checks prices and stock).
(function () {
  var form = document.querySelector('[data-checkout]');
  if (!form) return;
  var fmt = function (c) { return 'J$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var totalEl = form.querySelector('[data-total]');
  var payBtn = form.querySelector('[data-pay]');
  var payLabel = form.querySelector('[data-pay-label]');
  var baseLabel = payLabel ? payLabel.textContent : '';
  function clamp(input) {
    var max = Number(input.max), v = Math.round(Number(input.value));
    if (!isFinite(v) || v < 0) v = 0;
    if (v > max) v = max;
    if (String(v) !== input.value) input.value = v;
    return v;
  }
  function update() {
    var total = 0, count = 0;
    form.querySelectorAll('[data-line]').forEach(function (li) {
      var input = li.querySelector('input[type=number]');
      if (!input) return;
      var q = clamp(input), unit = Number(li.getAttribute('data-unit'));
      total += q * unit; count += q;
      li.querySelector('[data-line-total]').textContent = q ? fmt(q * unit) : '–';
      li.querySelector('[data-step="-1"]').disabled = q <= 0;
      li.querySelector('[data-step="1"]').disabled = q >= Number(input.max);
    });
    if (totalEl) totalEl.textContent = fmt(total);
    if (payBtn) {
      payBtn.disabled = count === 0;
      if (payLabel) payLabel.textContent = count ? baseLabel + ' · ' + fmt(total) : 'Choose at least one item';
    }
  }
  form.addEventListener('click', function (e) {
    var b = e.target.closest('[data-step]');
    if (!b) return;
    var input = b.parentNode.querySelector('input');
    input.value = Number(input.value || 0) + Number(b.getAttribute('data-step'));
    update();
  });
  form.addEventListener('input', update);
  form.addEventListener('submit', function () { if (payBtn) { payBtn.setAttribute('aria-disabled', 'true'); setTimeout(function () { payBtn.disabled = true; }, 0); } });
  update();
})();
