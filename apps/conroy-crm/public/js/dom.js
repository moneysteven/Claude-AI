// Element builders (UI.md §20). Text goes in with textContent only, never as HTML, so a business name or a person's
// name can never become code. With Trusted Types on ('none'), any HTML sink would throw anyway.
const SAFE_URL = /^(\/(?!\/)|#|mailto:|tel:)/;
const BOOLEAN = new Set(['hidden', 'disabled', 'required', 'checked', 'readonly', 'autofocus', 'multiple', 'open']);

// h('button', { class: 'btn btn-main', type: 'button', onClick: fn }, 'Save customer')
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') { el.addEventListener(k.slice(2).toLowerCase(), v); continue; }
    if (k.startsWith('on')) throw new Error('event handlers must be functions');
    if (k === 'class') { el.className = String(v); continue; }
    if (k === 'dataset') { for (const [dk, dv] of Object.entries(v)) el.dataset[dk] = String(dv); continue; }
    if ((k === 'href' || k === 'src' || k === 'action') && !SAFE_URL.test(String(v))) throw new Error(`unsafe ${k}`);
    if (k === 'style' || k === 'srcdoc' || k === 'innerHTML') throw new Error(`${k} is not allowed`);
    if (BOOLEAN.has(k)) { if (v) el.setAttribute(k, ''); continue; }
    el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

// Sets a CSS custom property (the brand colours); CSSOM writes are allowed under style-src 'self'.
export function setVar(name, value) {
  document.documentElement.style.setProperty(name, value);
}

export function setTitle(...parts) {
  document.title = parts.filter(Boolean).join(' · ');
}
