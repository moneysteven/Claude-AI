/* Small helpers every form shares: fields, friendly checks, clear errors. */
import { esc } from '../core/format.js';

export const field = (name, label, { type = 'text', value = '', hint = '', required = true, area = false, options, attrs = '' } = {}) => {
  const a = `id="f-${name}" name="${name}"${required ? ' required' : ''} aria-describedby="e-${name}${hint ? ` h-${name}` : ''}" ${attrs}`;
  const input = options ? `<select ${a}><option value="">Choose</option>${options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`
    : area ? `<textarea ${a} rows="4">${esc(value)}</textarea>` : `<input type="${type}" value="${esc(value)}" ${a}>`;
  return `<div class="field" data-field="${name}"><label for="f-${name}">${label}${required ? '' : ' <small>(optional)</small>'}</label>${input}${hint ? `<small id="h-${name}">${hint}</small>` : ''}<p class="error" id="e-${name}" role="alert"></p></div>`;
};
export const contactFields = (v = {}) => field('name', 'Your name', { value: v.name, attrs: 'autocomplete="name" maxlength="100"' })
  + field('phone', 'Phone number', { type: 'tel', value: v.phone, attrs: 'autocomplete="tel" maxlength="30" inputmode="tel"' })
  + field('email', 'Email', { type: 'email', value: v.email, required: false, attrs: 'autocomplete="email" maxlength="200"' });

const wrong = (el) => {
  const v = el.value.trim();
  if (el.required && !v) return el.tagName === 'SELECT' ? 'Please choose one.' : 'Please fill this in.';
  if (!v) return '';
  if (el.type === 'tel' && (v.replace(/\D/g, '').length < 7 || v.replace(/\D/g, '').length > 15)) return 'Please enter a phone number we can call.';
  if (el.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'Please check this email address.';
  if (el.name === 'name' && v.length < 2) return 'Please enter your name.';
  if (el.type === 'number' && (!/^\d+$/.test(v) || +v < +(el.min || 0) || +v > +(el.max || 1e9))) return `Please enter a number${el.max ? ` from ${el.min || 0} to ${el.max}` : ''}.`;
  return '';
};
export function flag(root, name, text) {
  const el = root.querySelector(`[name="${name}"]`), out = root.querySelector(`#e-${name}`);
  el?.setAttribute('aria-invalid', String(!!text)); if (out) out.textContent = text;
  return el;
}
/* True when all is well. Otherwise explains, and moves to the first problem. */
export function check(root) {
  let first = null;
  root.querySelectorAll('[data-field] :is(input, select, textarea)').forEach((el) => {
    if (el.closest('[hidden]')) return;
    const text = wrong(el); flag(root, el.name, text); if (text) first ??= el;
  });
  first?.focus();
  return !first;
}
export const clearAsYouType = (root) => root.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid') === 'true') flag(root, e.target.name, wrong(e.target)); });
export const values = (root) => Object.fromEntries([...root.querySelectorAll('[name]')].filter((el) => (el.type !== 'checkbox' && el.type !== 'radio') || el.checked).map((el) => [el.name, el.value.trim()]));
/* Runs a task from a button: no double taps, and errors shown beside it. */
export async function busy(button, out, task) {
  if (button.disabled) return;
  button.disabled = true; button.classList.add('busy'); out.textContent = '';
  try { return await task(); } catch (err) { out.textContent = err.message; throw err; } finally { button.disabled = false; button.classList.remove('busy'); }
}
