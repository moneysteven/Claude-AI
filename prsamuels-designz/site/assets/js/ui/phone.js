/* Every phone box writes its own dashes: 876-555-0142. Listens once on the page,
   so boxes drawn later are covered too. The box holds ten digits at most; what is
   saved is the digits alone (values() in form.js). */
import { phoneKey, showPhone, typedPhone } from '../core/format.js';

const before = new WeakMap(); // what the box held, and where the cursor was, just before a change
const digits = (s) => s.replace(/\D/g, '');

/* The place in `text` that has `n` digits in front of it. */
function spot(text, n) {
  let i = 0;
  for (let left = n; left > 0 && i < text.length; i += 1) if (/\d/.test(text[i])) left -= 1;
  return i;
}
/* Overseas numbers saved earlier stay as they are until someone edits them. */
function tidy(e) {
  const el = e.target;
  if (!el.matches?.('input[type=tel]')) return;
  const was = before.get(el) || { value: '', at: 0, end: 0 };
  before.delete(el);
  let raw = el.value, at = el.selectionStart ?? raw.length;
  // A dash was deleted, not a digit: take the digit beside it.
  if (/^deleteContent(Backward|Forward)$/.test(e.inputType) && was.at === was.end && digits(raw) === digits(was.value) && raw.length < was.value.length) {
    const back = e.inputType === 'deleteContentBackward', d = digits(raw), n = digits(raw.slice(0, at)).length, cut = back ? n - 1 : n;
    if (cut >= 0) { raw = d.slice(0, cut) + d.slice(cut + 1); at = back ? cut : n; }
  }
  let key = phoneKey(raw, true), n = digits(raw.slice(0, at)).length - (digits(raw).length - key.length); // a leading 1 does not count
  if (key.length > 10) { // full: nothing is pushed out or cut short
    key = phoneKey(was.value, true); n = digits(was.value.slice(0, was.at)).length;
    if (digits(raw).length - digits(was.value).length > 1 || !was.value) el.dispatchEvent(new CustomEvent('toolong', { bubbles: true }));
  }
  const text = typedPhone(key);
  if (el.value !== text) el.value = text;
  const to = spot(text, Math.max(0, n));
  if (document.activeElement === el && el.selectionStart !== to) el.setSelectionRange(to, to);
}
export function initPhones() {
  document.addEventListener('beforeinput', (e) => { const el = e.target; if (el.matches?.('input[type=tel]')) before.set(el, { value: el.value, at: el.selectionStart, end: el.selectionEnd }); }, true);
  document.addEventListener('input', tidy, true); // ahead of everything else that reads the box
}
export const phoneAttrs = 'inputmode="numeric" autocomplete="tel-national" maxlength="30"';
export { showPhone };
