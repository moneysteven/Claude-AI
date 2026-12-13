// Form pieces shared by the sign-up, sign-in and password screens (UI.md §0): labels above boxes, help in grey under
// them, the reason a box was refused in plain words right under it, 16px text, 48px tap targets.
import { h } from './dom.js';
import { WORDS, formatProblem } from '../shared/plain-words.js';
import { hasLetters } from '../shared/validate.js';

let uid = 0;
const nextId = (name) => `f-${name}-${++uid}`;

// A labelled box. input: an <input>/<select> element (its id is set here). Returns { el, input, setError(msg) }.
export function field({ label, input, help = null, name }) {
  const id = nextId(name || 'box');
  input.id = id;
  if (name) input.name = name;
  const helpEl = help ? h('p', { class: 'field-help', id: `${id}-help` }, help) : null;
  const errEl = h('p', { class: 'field-error', id: `${id}-error`, hidden: true, role: 'alert' });
  const describe = [helpEl ? `${id}-help` : null, `${id}-error`].filter(Boolean).join(' ');
  input.setAttribute('aria-describedby', describe);
  const el = h('div', { class: 'field' }, h('label', { for: id }, label), input, helpEl, errEl);
  return {
    el, input, help: helpEl,
    setError(msg) {
      errEl.textContent = msg || '';
      errEl.hidden = !msg;
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    },
  };
}

export function textInput(attrs = {}) {
  return h('input', { class: 'input', type: 'text', autocapitalize: 'off', spellcheck: 'false', ...attrs });
}

// A password box with a Show / Hide button beside it.
export function passwordField({ label, name = 'password', autocomplete = 'current-password', help = null }) {
  const input = textInput({ type: 'password', autocomplete, maxlength: '512' });
  const toggle = h('button', { type: 'button', class: 'btn btn-plain btn-show', 'aria-pressed': 'false' }, WORDS.signin.show);
  toggle.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.textContent = show ? WORDS.signin.hide : WORDS.signin.show;
    toggle.setAttribute('aria-pressed', String(show));
    input.focus();
  });
  const f = field({ label, input, help, name });
  // Put the button next to the box.
  const row = h('div', { class: 'input-row' });
  input.replaceWith(row);
  row.append(input, toggle);
  return { ...f, toggle };
}

// The 6-digit code box: numeric keypad, the phone's one-time-code suggestion, pasted codes with spaces or dashes.
export function codeField({ label }) {
  const input = textInput({ inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]*', maxlength: '12', class: 'input input-code' });
  input.addEventListener('input', () => {
    const digits = input.value.replace(/\D/g, '').slice(0, 6);
    if (digits !== input.value) input.value = digits;
  });
  return field({ label, input, name: 'code' });
}

// A message box at the top of a form (role=alert, so screen readers say it at once).
export function notice() {
  const el = h('div', { class: 'notice', role: 'alert', hidden: true });
  return {
    el,
    show(msg, kind = 'bad') { el.textContent = msg; el.className = `notice notice-${kind}`; el.hidden = !msg; },
    hide() { el.hidden = true; el.textContent = ''; },
  };
}

// While a request runs: the button says what is happening and cannot be pressed twice.
export async function busy(button, words, fn) {
  const before = button.textContent;
  button.disabled = true;
  button.textContent = words;
  button.setAttribute('aria-busy', 'true');
  try { return await fn(); } finally {
    button.disabled = false;
    button.textContent = before;
    button.removeAttribute('aria-busy');
  }
}

// Plain words for the reasons the server's input check gives (shared/validate.js reasons). "format" means the value
// is not one the server accepts; the words for it depend on the box (an email, a country, a time zone…).
const REASONS = {
  required: WORDS.problems.required,
  too_short: WORDS.problems.required,
  too_long: WORDS.problems.tooLong,
  no_letters: WORDS.problems.letters,
  type: WORDS.problems.required,
  enum: 'Please choose one of the options.',
  control_chars: 'Please remove the unusual characters.',
};
// A business's or a person's name as typed (trimmed): what is wrong with it, in plain words, or null. The same rules
// as the server's (shared/validate.js s.name): filled in, a letter or number in it, at most 80 characters. The boxes
// have no maxlength, so a long pasted name is never cut short without a word (finding N3).
export function nameProblem(v, max = 80) {
  if (!v) return WORDS.problems.required;
  if (!hasLetters(v)) return WORDS.problems.letters;
  if ([...v].length > max) return WORDS.problems.tooLong;
  return null;
}

// reason: the server's reason for one box; field: that box's name (as the server named it).
export function reasonWords(reason, fallback = WORDS.problems.required, field = null) {
  if (typeof reason !== 'string') return fallback;
  if (reason === 'format') return formatProblem(field);
  return REASONS[reason] || (reason.length > 20 ? reason : fallback);
}

// "a•••@example.com": how the code step names the address it sent to (the server masks it the same way).
export const maskEmail = (email) => {
  const v = String(email || '');
  const at = v.lastIndexOf('@');
  return at < 1 ? v : `${v[0]}•••${v.slice(at)}`;
};

// Where the sign-up page's code step learns the address when sign-in (not sign-up) led to it: the server's session
// reply names no one before the code (findings T1 and WEB-04), so the sign-in page notes the masked address it typed.
const SENT_TO_KEY = 'crm.signup.to';
export function noteSentTo(masked) { try { sessionStorage.setItem(SENT_TO_KEY, masked); } catch { /* the step still works */ } }
export function sentToNoted() { try { return sessionStorage.getItem(SENT_TO_KEY) || null; } catch { return null; } }

export const looksLikeEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());
