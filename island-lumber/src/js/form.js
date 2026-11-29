// Pro Desk form (4.6). Errors show the browser's own validation message beside each field (no
// invented copy). With FORM_ENDPOINT set, it posts there (with the file) and says
// "Sent to the lumber desk." or "That didn't send. Call the yard at 508-228-2600."; while the
// endpoint is empty, it opens an email to the lumber desk with the fields in the body.
const ALLOWED = /\.(pdf|jpe?g)$/i;

export function initForm(form) {
  if (!form || form.dataset.ready) return;
  form.dataset.ready = '1';
  form.noValidate = true;
  const status = form.querySelector('[data-form-status]');
  const endpoint = form.dataset.endpoint;
  const fields = [...form.elements].filter((el) => el.name && !['submit', 'button', 'fieldset'].includes(el.type));
  const labelOf = (el) => (el.type === 'radio' ? el.closest('fieldset')?.querySelector('legend') : form.querySelector(`label[for="${el.id}"]`))?.textContent.trim() || el.name;
  const errorOf = (el) => {
    const id = (el.getAttribute('aria-describedby') || '').split(/\s+/).find((x) => x.endsWith('-error'));
    return id ? document.getElementById(id) : null;
  };
  const check = (el) => {
    if (el.type === 'file') {
      const f = el.files?.[0];
      const label = labelOf(el);
      const hint = (/\(([^)]+)\)/.exec(label) || [])[1] || label;
      el.setCustomValidity(f && (f.size > Number(el.dataset.maxBytes || 1e7) || !ALLOWED.test(f.name)) ? hint : '');
    }
    const ok = el.checkValidity();
    if (ok) el.removeAttribute('aria-invalid');
    else el.setAttribute('aria-invalid', 'true');
    const err = errorOf(el);
    if (err) err.textContent = ok ? '' : el.validationMessage;
    return ok;
  };
  for (const el of fields) {
    el.addEventListener('blur', () => { if (el.value || el.getAttribute('aria-invalid')) check(el); });
    el.addEventListener('change', () => check(el));
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.classList.remove('is-error');
    const bad = fields.filter((el) => !check(el));
    if (bad.length) { bad[0].focus(); return; }
    const data = new FormData(form);
    if (endpoint) {
      try {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        status.textContent = status.dataset.success;
        form.reset();
      } catch {
        status.textContent = status.dataset.fail;
        status.classList.add('is-error');
      }
      return;
    }
    // No endpoint yet: an email to the lumber desk with every field (attach the file there).
    const lines = [];
    for (const el of fields) {
      if (el.type === 'radio' && !el.checked) continue;
      const value = el.type === 'file' ? (el.files?.[0]?.name || '') : el.value.trim();
      if (value) lines.push(`${labelOf(el)}: ${value}`);
    }
    const subject = form.querySelector('button[type="submit"]')?.textContent.trim() || '';
    location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
  });
}
