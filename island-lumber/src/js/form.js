// Quote request form: progressive enhancement over a plain <form>.
// Inline validation (on blur, then live), an error summary that links to each field,
// aria-invalid + aria-describedby on errors, and a success state with a seal stamp.
// Sends to FORM_ENDPOINT when one is set; until then it opens an email to the lumber desk.
import { animate } from 'motion/mini';
import { spring, waapi } from './motion-tokens.js';
import { validateQuote, quoteEmail } from './form-rules.js';
import { zonedParts } from './hours.js';
import { prefersReducedMotion } from './a11y.js';

const todayNY = () => {
  const p = zonedParts(new Date());
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
};

const LABELS = {
  name: 'Name', phone: 'Phone', email: 'Email', handoff: 'Delivery or pickup',
  site_address: 'Job-site address', needed_by: 'Needed by', materials: 'Materials list', file: 'Attachment',
};

export function initForm(form) {
  if (!form || form.dataset.ready) return;
  form.dataset.ready = '1';
  const endpoint = form.dataset.endpoint;
  const email = form.dataset.email;
  const status = form.querySelector('[data-form-status]');
  const summary = form.querySelector('[data-form-errors]');
  const success = form.querySelector('[data-form-success]');
  const dateInput = form.elements.needed_by;
  if (dateInput) dateInput.min = todayNY();
  const touched = new Set();

  const values = () => {
    const f = form.elements;
    const file = f.attachment?.files?.[0];
    return {
      name: f.name.value, company: f.company.value, phone: f.phone.value, email: f.email.value,
      handoff: f.handoff.value, site_address: f.site_address.value, needed_by: f.needed_by.value,
      materials: f.materials.value, file: file ? { name: file.name, type: file.type, size: file.size } : null,
    };
  };

  const fieldFor = (name) => (name === 'file' ? form.elements.attachment : form.elements[name]);
  // First control of a field (the first radio for the delivery choice).
  const firstInput = (name) => {
    const field = fieldFor(name);
    return field instanceof RadioNodeList ? field[0] : field;
  };
  // Each field names its error message in aria-describedby, so no IDs are hard-coded here and the
  // same form can appear more than once in a document.
  const errorEl = (name) => {
    const ids = (firstInput(name)?.getAttribute('aria-describedby') || '').split(/\s+/);
    const id = ids.find((x) => x.endsWith('-error'));
    return id ? form.querySelector(`[id="${id}"]`) : null;
  };

  function show(name, message) {
    const el = errorEl(name);
    const field = fieldFor(name);
    if (el) el.textContent = message || '';
    const inputs = field instanceof RadioNodeList ? [...field] : [field];
    inputs.forEach((input) => {
      if (!input) return;
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      input.closest('.field')?.classList.toggle('is-invalid', Boolean(message));
    });
  }

  function check(names) {
    const errors = validateQuote(values(), todayNY());
    for (const name of names) show(name, errors[name]);
    return errors;
  }

  // Validate a field when the visitor leaves it, then keep it live while they fix it.
  form.addEventListener('focusout', (e) => {
    const name = nameOf(e.target);
    if (!name) return;
    touched.add(name);
    check([name]);
  });
  form.addEventListener('input', (e) => {
    const name = nameOf(e.target);
    if (name && touched.has(name)) check([name]);
    if (e.target.name === 'handoff' && touched.has('site_address')) check(['site_address']);
    if (e.target.name === 'attachment') { touched.add('file'); check(['file', 'materials']); }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const all = Object.keys(LABELS);
    all.forEach((n) => touched.add(n));
    const errors = check(all);
    const names = all.filter((n) => errors[n]);
    if (names.length) {
      summary.hidden = false;
      summary.innerHTML = `<h4>${names.length === 1 ? 'One thing to fix' : `${names.length} things to fix`} before sending:</h4><ul>${names.map((n) => `<li><a href="#${firstInput(n).id}">${LABELS[n]}: ${errors[n]}</a></li>`).join('')}</ul>`;
      summary.focus();
      return;
    }
    summary.hidden = true;
    summary.innerHTML = '';
    const v = values();

    if (endpoint) {
      form.classList.add('is-sending');
      status.textContent = 'Sending your list…';
      try {
        const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        done('Sent to the lumber desk.', 'Your list is with the lumber desk. If you need it sooner, call 508-228-2600.');
      } catch {
        status.textContent = `That didn’t go through. Please call 508-228-2600 or email ${email}.`;
      } finally {
        form.classList.remove('is-sending');
      }
      return;
    }

    // No endpoint yet: hand the request to the visitor's email app.
    const { subject, body } = quoteEmail(v);
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    done('Almost done.', `Your email app should open with your request to ${email}. ${v.file ? 'Attach your file there, then press send.' : 'Press send to finish.'}`);
  });

  form.querySelector('[data-form-reset]')?.addEventListener('click', () => {
    form.reset();
    touched.clear();
    Object.keys(LABELS).forEach((n) => show(n, ''));
    form.classList.remove('is-done');
    success.hidden = true;
    status.textContent = '';
    form.elements.name.focus();
  });

  function done(title, body) {
    success.querySelector('[data-success-title]').textContent = title;
    success.querySelector('[data-success-body]').textContent = body;
    form.classList.add('is-done');
    success.hidden = false;
    status.textContent = `${title} ${body}`;
    success.focus({ preventScroll: true });
    const stamp = success.querySelector('[data-stamp]');
    if (stamp && !prefersReducedMotion()) {
      animate(stamp, { opacity: [0, 1], transform: ['scale(1.35) rotate(-14deg)', 'scale(1) rotate(-6deg)'] }, waapi(spring.snappy));
    }
  }
}

function nameOf(el) {
  if (!el?.name) return null;
  if (el.name === 'attachment') return 'file';
  return el.name in LABELS ? el.name : null;
}
