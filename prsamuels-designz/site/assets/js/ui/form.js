/* Small helpers every form shares: fields, friendly checks, clear errors. */
import { esc, goodPhone, savePhone, showPhone } from '../core/format.js';
import { getSettings, termsVersion } from '../core/settings.js';
import { read, remove, write } from '../core/storage.js';
import { forgetMe, hasOrders } from '../core/orders.js';
import { icon } from './icon.js';
import { phoneAttrs } from './phone.js';

export const field = (name, label, { type = 'text', value = '', hint = '', required = true, area = false, options, attrs = '' } = {}) => {
  const a = `id="f-${name}" name="${name}"${required ? ' required' : ''} aria-describedby="e-${name}${hint ? ` h-${name}` : ''}"${attrs.includes('placeholder') ? '' : ' placeholder=" "'} ${attrs}`;
  const input = options ? `<select ${a}><option value="">Choose</option>${options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`
    : area ? `<textarea ${a} rows="4">${esc(value)}</textarea>` : `<input type="${type}" value="${esc(value)}" ${a}>`;
  return `<div class="field float" data-field="${name}"><label for="f-${name}">${label}${required ? '' : ' <small>(optional)</small>'}</label>${input}${hint ? `<small id="h-${name}">${hint}</small>` : ''}<p class="error" id="e-${name}" role="alert"></p></div>`;
};
export const contactFields = (v = {}) => (v.name ? forgetLine('Welcome back. We filled this in from this device.') : '') + field('name', 'Your name', { value: v.name, attrs: 'autocomplete="name" maxlength="100"' })
  + field('phone', 'Phone number', { type: 'tel', value: showPhone(v.phone), attrs: phoneAttrs, hint: 'With area code' })
  + field('email', 'Email', { type: 'email', value: v.email, required: false, attrs: 'autocomplete="email" maxlength="200"' });

const wrong = (el) => {
  const v = el.value.trim();
  if (el.type === 'checkbox') return el.required && !el.checked ? 'Please tick this box to continue.' : '';
  if (el.required && !v) return el.tagName === 'SELECT' ? 'Please choose one.' : 'Please fill this in.';
  if (!v) return '';
  if (el.type === 'tel' && !goodPhone(v)) return 'Please enter the full number with area code, for example 876-555-0142.';
  if (el.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'Please check this email address.';
  if (el.name === 'name' && v.length < 2) return 'Please enter your name.';
  if (el.type === 'number' && (!/^\d+$/.test(v) || +v < +(el.min || 0) || +v > +(el.max || 1e9))) return `Please enter a number${el.max ? ` from ${el.min || 0} to ${el.max}` : ''}.`;
  return '';
};
export function flag(root, name, text) {
  const el = root.querySelector(`[name="${name}"]`), out = root.querySelector(`#e-${name}`);
  el?.setAttribute('aria-invalid', String(!!text)); if (out) out.textContent = text;
  const live = text && el?.closest('[data-live]'); if (live) { live.dataset.live = 'idle'; live.querySelector('.nudge').textContent = ''; } // the error says it better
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
export const values = (root) => Object.fromEntries([...root.querySelectorAll('[name]')].filter((el) => (el.type !== 'checkbox' && el.type !== 'radio') || el.checked).map((el) => [el.name, el.type === 'tel' ? savePhone(el.value.trim()) : el.value.trim()]));

/* ---------- What every order and request ends with ---------- */
const page = (href, text) => `<a href="${href}" target="_blank" rel="noopener" data-paper aria-haspopup="dialog">${text}</a>`; // opens in a sheet, see ui/papers.js
/* An iOS-style switch, for a setting that is on or off. */
export const toggle = (name, label, on, hint = '') => `<label class="switch"><span><strong>${esc(label)}</strong>${hint ? `<small>${esc(hint)}</small>` : ''}</span><input type="checkbox" name="${name}" role="switch"${on ? ' checked' : ''}><span class="track" aria-hidden="true"></span></label>`;
/* The last box is a trap: people never see it, but simple spam programs fill it in. */
export const agreement = () => `<div class="agree"><div class="field" data-field="agree"><label class="agree-row"><input type="checkbox" name="agree" required aria-describedby="e-agree"><span class="round-tick" aria-hidden="true">${icon('check')}</span><span>I am 18 or older and I agree to the ${page('terms.html', 'terms of sale')}. I have read the ${page('privacy.html', 'privacy policy')}.</span></label><p class="error" id="e-agree" role="alert"></p></div>
  <div data-human></div>
  <div class="trap" aria-hidden="true"><label>Leave this empty<input type="text" name="more_info" tabindex="-1" autocomplete="off"></label></div></div>`;
/* Remembering is on unless this device was switched off before. Never bank details. */
export const rememberMe = () => `<div class="ios-list">${toggle('remember', 'Remember me on this device', read('remember', true) !== false, 'For next time, and to list My orders. Turn it off on a shared computer.')}</div>`;
export const saved = () => read('me', {}) || {};
/* True when this device may remember. Switched off, it forgets everything it had. */
export function keepDetails(form, me) {
  if (!form.elements.remember.checked) { forgetMe(); write('remember', false); return false; }
  remove('remember'); write('me', { ...saved(), ...me });
  return true;
}
/* "Forget me" asks once, then clears this device. Orders already sent stay with the shop. */
export const canBeForgotten = () => !!saved().name || hasOrders();
export function forgetLine(text) { return `<div class="remembered" data-forget-box><span>${text}</span> <button type="button" class="strip" data-forget>Forget me</button></div>`; }
export function canForget(root, after) {
  let was = '';
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-forget], [data-forget-no], [data-forget-yes]'), box = b?.closest('[data-forget-box]');
    if (!box) return;
    if (b.matches('[data-forget]')) {
      was = box.innerHTML;
      box.innerHTML = '<span role="status">Remove your details and your order list from this device? Orders you have sent are not cancelled.</span> <button type="button" class="strip" data-forget-yes>Yes, forget me</button> <button type="button" class="strip" data-forget-no>Keep</button>';
      box.querySelector('[data-forget-no]').focus(); return;
    }
    if (b.matches('[data-forget-no]')) { box.innerHTML = was; box.querySelector('[data-forget]').focus(); return; }
    forgetMe();
    box.innerHTML = '<span role="status" tabindex="-1">Done. This device has forgotten you.</span>'; box.firstElementChild.focus();
    after?.();
  });
}
/* On a form, the boxes are emptied and the switch goes off as well. */
export const forgetForm = (form) => canForget(form, () => {
  ['name', 'phone', 'email', 'parish', 'address'].forEach((n) => { if (form.elements[n]) form.elements[n].value = ''; });
  form.elements.remember.checked = false;
  form.dispatchEvent(new Event('refill'));
});

/* The optional Cloudflare Turnstile check. Nothing loads from Cloudflare unless
   the shop has switched it on. */
let widget;
export function human(form) {
  const key = getSettings().security.turnstile, box = form.querySelector('[data-human]');
  if (!key) return;
  const draw = () => { widget = window.turnstile.render(box, { sitekey: key, theme: 'light', size: 'flexible' }); };
  if (window.turnstile) { draw(); return; }
  const s = Object.assign(document.createElement('script'), { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true, onload: draw });
  s.onerror = () => { box.innerHTML = '<p class="error">The "I am human" check could not load. Please check your connection and reload the page.</p>'; };
  document.head.append(s);
}
/* Everything the database asks for besides the order itself. The same id goes
   with the same content, so sending it twice can never make two orders. */
export async function signed(form, content) {
  const print = JSON.stringify(content);
  let once = null;
  try { once = JSON.parse(sessionStorage.getItem('prs:once')); } catch { /* a new one follows */ }
  const mark = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(print)).then((b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('')).catch(() => String(print.length));
  if (once?.mark !== mark) { once = { mark, id: crypto.randomUUID() }; try { sessionStorage.setItem('prs:once', JSON.stringify(once)); } catch { /* works without */ } }
  let pass = null;
  if (getSettings().security.turnstile) {
    const token = window.turnstile?.getResponse(widget);
    if (!token) throw new Error('Please complete the "I am human" check first.');
    const { humanPass } = await import('../core/backend.js');
    try { pass = await humanPass(token); } finally { window.turnstile.reset(widget); }
  }
  return { key: once.id, agreed: { version: termsVersion(), adult: form.elements.agree.checked }, trap: form.elements.more_info.value, pass };
}
export const sentOnce = () => { try { sessionStorage.removeItem('prs:once'); } catch { /* nothing kept */ } };

/* Runs a task from a button: no double taps, and errors shown beside it. */
export async function busy(button, out, task) {
  if (button.disabled) return;
  button.disabled = true; button.classList.add('busy'); button.setAttribute('aria-busy', 'true'); out.textContent = '';
  const spin = Object.assign(document.createElement('i'), { className: 'spin' }); button.append(spin);
  try { return await task(); } catch (err) { out.textContent = err.message; throw err; } finally { spin.remove(); button.disabled = false; button.classList.remove('busy'); button.removeAttribute('aria-busy'); }
}
