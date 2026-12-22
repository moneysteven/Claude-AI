// Meet Conroy · shared UI behaviours. Import what you need:
//   import { openSheet, openDownloadSheet, toast, countUp, reveal, wireTabs, bindDownload, dlButton } from '../ui.js';
import { icon } from './icons.js';
import * as dl from './downloads.js';
import { themeColor } from './ground.js';
import { brainArtHTML, joinBeat } from './thinking.js';   // the Thinking Brain in Download buttons (no spinning ring)

/* ------------------------------------------------------------------ basics */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const reduceMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
export const isDesktop = () => !!(window.matchMedia && matchMedia('(min-width: 1024px)').matches);
export const isPhone = () => !!(window.matchMedia && matchMedia('(max-width: 767px)').matches);
export const wait = ms => new Promise(r => setTimeout(r, ms));
/** Escape text before it joins an HTML string. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export { icon };

/** localStorage / sessionStorage, JSON values, never throws. Keys are prefixed "mc-". */
function makeStore(kind) {
  const S = () => { try { return window[kind]; } catch (e) { return null; } };
  return {
    get(k, fallback = null) { try { const v = S()?.getItem('mc-' + k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(k, v) { try { S()?.setItem('mc-' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    remove(k) { try { S()?.removeItem('mc-' + k); } catch (e) {} },
  };
}
export const store = makeStore('localStorage');
export const session = makeStore('sessionStorage');

/** Light haptic tick on phones that support it (guarded; silently does nothing elsewhere). */
export function haptic(pattern = 10) {
  try { if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(pattern); } catch (e) {}
}

/** Screen-reader announcement (polite), separate from visible toasts. */
let srLive;
export function announce(msg) {
  if (!srLive) { srLive = document.createElement('p'); srLive.className = 'sr-only'; srLive.setAttribute('aria-live', 'polite'); document.body.appendChild(srLive); }
  srLive.textContent = ''; setTimeout(() => { srLive.textContent = msg; }, 60);
}

/* ------------------------------------------------------------------ theme (Night default, Day in Account) */
export const getTheme = () => (store.get('theme') === 'day' ? 'day' : 'night');
export function setTheme(t) {
  const day = t === 'day';
  document.body.classList.toggle('day', day);
  document.documentElement.classList.toggle('theme-day', day);
  store.set('theme', day ? 'day' : 'night');
  themeColor();                                  // the browser bar follows the ground (ground.js), Night or Day
  document.dispatchEvent(new CustomEvent('mc:theme', { detail: { theme: day ? 'day' : 'night' } }));
}

/* ------------------------------------------------------------------ shell helpers (views never style shell elements) */
/**
 * setShell({ fab: false, toastLift: 96 }) — hide the floating mic for a moment (e.g. a view's own bottom bar is up)
 * and/or lift the toasts above a view's own bottom bar (px number or any CSS length; 0 resets).
 * The router resets both on every route change.
 */
export function setShell({ fab, toastLift } = {}) {
  const R = document.documentElement;
  if (fab != null) R.classList.toggle('fab-off', !fab);
  if (toastLift != null) {
    if (toastLift) R.style.setProperty('--toast-lift', typeof toastLift === 'number' ? `${Math.round(toastLift)}px` : toastLift);
    else R.style.removeProperty('--toast-lift');
  }
}
/** setFab(false) hides the floating Talk-to-Conroy mic on this route until setFab(true) or the next route. */
export const setFab = on => setShell({ fab: !!on });

/* ------------------------------------------------------------------ toast */
/**
 * toast('Saved to this device', { tone: 'success'|'neural'|'warn'|'default', icon: 'check', duration: 3200, action: { label, onClick }, quiet: false })
 * quiet: true when announce() already says the same thing more fully, so screen readers hear it once (no action button then).
 */
export function toast(message, { tone = 'default', icon: ic, duration = 3400, action, quiet = false, keep = [] } = {}) {
  const host = document.getElementById('toasts'); if (!host) return;
  const el = document.createElement('div');
  el.className = `toast toast--${tone}`;
  const name = ic || { success: 'check', neural: 'sparkle', warn: 'wifi-off' }[tone] || 'info';
  el.innerHTML = `<span class="toast__icon">${icon(name, { size: 18, stroke: 2.4 })}</span><span class="toast__text"></span>`;
  const textEl = el.querySelector('.toast__text');
  if (message instanceof Node) textEl.appendChild(message);
  else textEl.innerHTML = keepAsWritten(String(message ?? ''), keep);
  if (quiet && !action) el.setAttribute('aria-hidden', 'true');
  if (action) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--quiet btn--sm'; b.textContent = action.label;
    b.addEventListener('click', () => { action.onClick?.(); close(); }); el.appendChild(b);
  }
  host.appendChild(el);
  while (host.children.length > 3) host.firstElementChild.remove();
  let t = setTimeout(close, duration);
  el.addEventListener('pointerenter', () => clearTimeout(t));
  el.addEventListener('pointerleave', () => { t = setTimeout(close, 1500); });
  function close() { if (!el.isConnected) return; el.classList.add('is-out'); setTimeout(() => el.remove(), reduceMotion() ? 0 : 260); }
  return close;
}

/**
 * HTML for a sentence with some parts kept as written (CHANGES 0.3): every occurrence of each string in `keep`
 * (a business name, a file name, what the person typed) is wrapped in <span translate="no">, the rest is escaped.
 * keepAsWritten('Removed Island Glow', ['Island Glow']) → 'Removed <span translate="no">Island Glow</span>'
 */
export function keepAsWritten(text, keep = []) {
  const parts = [...new Set((keep || []).filter(k => k && String(k).trim()).map(String))].sort((a, b) => b.length - a.length);
  if (!parts.length) return esc(text);
  const rx = new RegExp(parts.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  let out = '', last = 0;
  for (const m of text.matchAll(rx)) { out += esc(text.slice(last, m.index)) + `<span translate="no">${esc(m[0])}</span>`; last = m.index + m[0].length; }
  return out + esc(text.slice(last));
}

/* ------------------------------------------------------------------ focus trap */
const FOCUSABLE = 'a[href],area[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),audio[controls],video[controls],[contenteditable="true"]';
// a control taken out of the Tab order on purpose (tabindex="-1": a read-only username line kept for password managers,
// the other radios of a roving group) is never where Tab wraps to, nor what a sheet focuses first
export const focusables = root => $$(FOCUSABLE, root).filter(el => el.getAttribute('tabindex') !== '-1' && (el.offsetParent !== null || el.getClientRects().length));
/** Keep Tab inside `root`. Returns release(). */
export function trapFocus(root, { initial } = {}) {
  const onKey = e => {
    if (e.key !== 'Tab') return;
    const f = focusables(root); if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  root.addEventListener('keydown', onKey);
  const target = initial === false ? null : (initial || focusables(root)[0] || root);
  if (target) requestAnimationFrame(() => target.focus({ preventScroll: true }));
  return () => root.removeEventListener('keydown', onKey);
}

/* ------------------------------------------------------------------ sheet (bottom sheet on phones, dialog on computers) */
const SHELL_IDS = ['app', 'tabbar', 'fab-mic'];
let sheetCount = 0;
/**
 * openSheet({ title, eyebrow, body: Node|string(HTML), foot: Node|string(HTML), size: 'sm'|'md'|'lg', onClose, initialFocus, dismissible })
 * → { layer, sheet, body, foot, close(), closed: Promise }
 */
export function openSheet({ title = '', eyebrow = '', body = '', foot = '', size = 'md', onClose, initialFocus, dismissible = true, className = '' } = {}) {
  const root = document.getElementById('sheet-root') || document.body;
  const opener = document.activeElement;
  const id = `sheet-${++sheetCount}`;
  const layer = document.createElement('div');
  layer.className = 'sheet-layer';
  layer.innerHTML = `<div class="scrim" data-sheet-close></div>
    <div class="sheet sheet--${size} ${className}" role="dialog" aria-modal="true" aria-labelledby="${id}-t" tabindex="-1">
      <div class="sheet__grab" aria-hidden="true"></div>
      <header class="sheet__head">
        <div>${eyebrow ? `<p class="eyebrow eyebrow--gold">${esc(eyebrow)}</p>` : ''}<h2 class="sheet__title" id="${id}-t">${esc(title)}</h2></div>
        <button type="button" class="btn btn--icon btn--quiet sheet__close" data-sheet-close aria-label="Close">${icon('close')}</button>
      </header>
      <div class="sheet__body"></div>
      <footer class="sheet__foot"></footer>
    </div>`;
  const sheet = layer.querySelector('.sheet'), bodyEl = layer.querySelector('.sheet__body'), footEl = layer.querySelector('.sheet__foot');
  const put = (el, c) => { if (c instanceof Node) el.appendChild(c); else el.innerHTML = c || ''; };
  put(bodyEl, body); put(footEl, foot);
  if (!footEl.childNodes.length) footEl.remove();
  root.appendChild(layer);

  // the rest of the app goes inert while the sheet is open
  const inerted = SHELL_IDS.map(i => document.getElementById(i)).filter(el => el && !el.inert);
  inerted.forEach(el => { el.inert = true; });
  document.documentElement.classList.add('sheet-open');
  const release = trapFocus(sheet, { initial: initialFocus ? false : undefined });
  if (initialFocus) requestAnimationFrame(() => (sheet.querySelector(initialFocus) || sheet).focus({ preventScroll: true }));
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('is-open')));

  let resolveClosed; const closed = new Promise(r => { resolveClosed = r; });
  let isClosed = false;
  function close(reason = 'close') {
    if (isClosed) return; isClosed = true;
    layer.classList.remove('is-open'); layer.classList.add('is-closing');
    document.removeEventListener('keydown', onKey, true);
    release();
    setTimeout(() => {
      layer.remove();
      inerted.forEach(el => { el.inert = false; });
      if (!document.querySelector('.sheet-layer')) document.documentElement.classList.remove('sheet-open');
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
      onClose?.(reason); resolveClosed(reason);
    }, reduceMotion() ? 0 : 330);
  }
  // Esc closes only the top sheet: each open sheet listens on document, so the one underneath must not act too
  const onKey = e => {
    if (e.key !== 'Escape') return;
    const layers = root.querySelectorAll('.sheet-layer:not(.is-closing)');
    if (layers[layers.length - 1] !== layer) return;
    e.stopImmediatePropagation(); e.stopPropagation();
    if (dismissible) close('escape');
  };
  document.addEventListener('keydown', onKey, true);
  layer.addEventListener('click', e => { if (e.target.closest('[data-sheet-close]') && (dismissible || e.target.closest('.sheet__close'))) close('dismiss'); });

  // swipe down to close (grabber + header), phones only
  const handle = [layer.querySelector('.sheet__grab'), layer.querySelector('.sheet__head')];
  let startY = null, dy = 0, t0 = 0;
  const down = e => { if (!isPhone() || e.target.closest('button')) return; startY = e.clientY; dy = 0; t0 = performance.now(); layer.classList.add('is-dragging'); e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = e => { if (startY == null) return; dy = Math.max(0, e.clientY - startY); sheet.style.setProperty('--drag', dy + 'px'); };
  const up = () => {
    if (startY == null) return; layer.classList.remove('is-dragging');
    const v = dy / Math.max(1, performance.now() - t0);
    startY = null; sheet.style.removeProperty('--drag');
    if (dismissible && (dy > 110 || v > .6)) close('swipe');
  };
  handle.forEach(h => { if (!h) return; h.addEventListener('pointerdown', down); h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up); });

  return { layer, sheet, body: bodyEl, foot: footEl, close, closed };
}

/* ------------------------------------------------------------------ the Download button (.dl) */
// preparing: a small Thinking Brain in place of the arrow (A35), shown only once it has taken longer than .3 s (CSS)
let dlIcons = '';
const DL_ICONS_HTML = () => (dlIcons ||= `<span class="dl__icon" aria-hidden="true">${icon('download', { cls: 'dl__i-idle' })}<span class="dl__i-busy tb tb--small tb--in-btn" data-phase="on">`
  + `<span class="tb__art">${brainArtHTML({ size: 'small', px: 22 })}</span></span>${icon('check', { cls: 'dl__i-done', stroke: 2.6 })}</span>`);
/**
 * HTML for a Download button. variant: 'gold' (main action) | 'ghost' | 'solid' | 'icon'.
 * dlButton({ label: 'Download PDF', format: 'PDF', variant: 'ghost', name: 'Invoice INV-0042' })
 */
export function dlButton({ label = 'Download', format = '', variant = 'gold', size = '', block = false, name = '', attrs = '' } = {}) {
  const cls = ['btn', variant === 'icon' ? 'btn--icon' : `btn--${variant}`, size && `btn--${size}`, block && 'btn--block', 'dl'].filter(Boolean).join(' ');
  const aria = variant === 'icon' ? ` aria-label="${esc(`Download ${name || ''}${format ? ', ' + format : ''}`.replace(/\s+,/, ','))}"` : '';
  const text = variant === 'icon' ? '' : `<span class="dl__label">${esc(label)}</span>${format && !label.includes(format) ? `<span class="dl__tag">${esc(format)}</span>` : ''}`;
  return `<button type="button" class="${cls}" data-state="idle"${aria} ${attrs}>${DL_ICONS_HTML()}${text}<span class="dl__progress" aria-hidden="true"></span></button>`;
}
/** Set a .dl button's state: 'idle' | 'preparing' | 'saved' | 'settled'. Optional label + progress (0..1). */
export function setDlState(btn, state, { label, progress } = {}) {
  if (state === 'preparing' && btn.dataset.state !== 'preparing') joinBeat(btn.querySelector('.dl__i-busy') || btn);   // its small brain joins the page's beat
  btn.dataset.state = state;
  btn.setAttribute('aria-busy', state === 'preparing' ? 'true' : 'false');
  if (progress != null) btn.style.setProperty('--p', Math.max(0, Math.min(1, progress)));
  const l = btn.querySelector('.dl__label'); if (l && label) l.textContent = label;
  if (btn.classList.contains('btn--icon') && label) btn.setAttribute('aria-label', label);
}
function fakeProgress(btn, isReal = () => false) {
  let p = 0, alive = true;
  const step = () => { if (!alive) return; if (!isReal()) { p += (0.9 - p) * 0.12; btn.style.setProperty('--p', p); } setTimeout(step, 90); };
  step(); return () => { alive = false; btn.style.setProperty('--p', 1); };
}
/**
 * Make any .dl button download on click, with idle → preparing → saved → settled states.
 * bindDownload(btn, async () => ({ filename, mime, data }), { name: 'Invoice INV-0042', savedLabel: 'Saved' })
 * Returns an unbind function. If the platform can only preview, it opens the Download sheet's preview.
 */
export function bindDownload(btn, getFile, { name = '', idleLabel, onSaved } = {}) {
  let timer = { id: 0 };
  const run = () => runDownload(btn, getFile, { name, idleLabel, onSaved, timer });
  btn.addEventListener('click', run);
  return () => { btn.removeEventListener('click', run); clearTimeout(timer.id); };
}
/**
 * Run one download on a .dl button right now: idle → preparing → saved → settled (or the preview fallback).
 * getFile may report real progress: runDownload(btn, async (progress) => { …; progress(.5, 'Packing 2 of 3…'); return file }, { name })
 * or pass { onProgress } to be told when the button's own progress moves. Resolves to the save() result (or null on error).
 */
export async function runDownload(btn, getFile, { name = '', idleLabel, onSaved, timer = { id: 0 } } = {}) {
  const labelEl = btn.querySelector('.dl__label');
  const idle = idleLabel || btn.dataset.idleLabel || (labelEl ? labelEl.textContent : btn.getAttribute('aria-label') || 'Download');
  btn.dataset.idleLabel = idle;
  if (btn.dataset.state === 'preparing') return null;
  clearTimeout(timer.id);
  setDlState(btn, 'preparing', { label: 'Getting it ready…', progress: 0 });
  announce(`Getting ${name || 'your file'} ready`);
  let real = false;
  const stop = fakeProgress(btn, () => real);
  const progress = (p, label) => { real = true; setDlState(btn, 'preparing', { progress: p, label }); };
  try {
    const f = await getFile(progress);
    const r = await dl.save(f);
    stop();
    if (r.ok) {
      const done = r.method === 'share' ? 'Shared' : 'Saved';
      setDlState(btn, 'saved', { label: done }); haptic([10, 40, 16]);
      announce(`${done} ${name || f.filename}. ${r.where}`);
      toast(`${r.method === 'share' ? 'Shared' : 'Saved'} ${name || f.filename}`, { tone: 'success', icon: 'check', quiet: true });
      onSaved?.(r);
      timer.id = setTimeout(() => setDlState(btn, 'settled', { label: 'Saved · Download again' }), 4000);
    } else if (r.method === 'preview') {
      setDlState(btn, 'idle', { label: idle });
      showPreview({ title: name || f.filename, result: r });
    } else {
      setDlState(btn, 'idle', { label: idle });
      if (!r.cancelled) toast(r.where || "Couldn't save that. Try again.", { tone: 'warn', icon: 'alert' });
    }
    return r;
  } catch (e) {
    stop(); if (!e?.userMessage) console.error(e); setDlState(btn, 'idle', { label: idle });
    toast(e?.userMessage || "Couldn't make that file. Try again.", { tone: 'warn', icon: 'alert' });
    return null;
  }
}
/** The "copy instead" sheet for platforms that can only preview a file (save() returned method 'preview'). */
export function showPreview({ title, result }) {
  const body = document.createElement('div'); body.className = 'dls__fallback';
  fillPreview(body, result);
  openSheet({ title, eyebrow: 'Copy instead', body });
}
export function fillPreview(el, r) {
  el.innerHTML = `<p class="small muted">${esc(r.where)}</p>`;
  if (r.text != null) {
    const ta = document.createElement('textarea'); ta.className = 'textarea'; ta.readOnly = true; ta.value = r.text.replace(/^﻿/, '');
    ta.setAttribute('aria-label', 'File contents');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--solid'; b.innerHTML = `${icon('copy')}<span>Copy</span>`;
    b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(ta.value); toast('Copied', { tone: 'success' }); } catch (e) { ta.select(); } });
    el.append(ta, b);
  } else if (r.url) {
    if ((r.blob.type || '').startsWith('image/')) { const img = new Image(); img.src = r.url; img.alt = 'Preview of the file'; el.appendChild(img); el.insertAdjacentHTML('beforeend', '<p class="small muted">Press and hold the image to save it.</p>'); }
    else el.insertAdjacentHTML('beforeend', `<a class="btn btn--solid" href="${r.url}" target="_blank" rel="noopener">${icon('eye')}<span>Open the file</span></a>`);
  }
}

/* ------------------------------------------------------------------ the Download sheet (item 140) */
/**
 * openDownloadSheet({
 *   title: 'Silk Press Sunday promo', subtitle?: 'Made yesterday',
 *   thumb?: 'assets/img/x-480.webp' | { src, alt, fit?: 'cover'|'contain' } | { icon: 'pdf' },
 *   formats: [{ id:'png', label:'PNG', ext:'png', mime:'image/png', sizeHint?: 2027716 | 'about 40 KB',
 *               url?: 'assets/img/x.png',                       // a real file: size is read from it
 *               make?: async () => Blob|string,                  // or a generator (PDF, CSV, ZIP …)
 *               filename?: 'custom-name.png' }],
 *   defaultFormat?: 'png', note?: 'extra line', eyebrow?: 'Download'
 * }) → Promise<{ saved: boolean, format: string, method?: string }>
 */
export function openDownloadSheet({ title, subtitle = '', thumb, formats = [], defaultFormat, note = '', eyebrow = 'Download' } = {}) {
  if (!formats.length) throw new Error('openDownloadSheet needs at least one format');
  let fmt = formats.find(f => f.id === defaultFormat) || formats[0];
  let outcome = { saved: false, format: fmt.id };
  const sizes = new Map();
  const canShare = !dl.inArtifact() && dl.platform() !== 'desktop' && dl.canShareFiles();

  const thumbHTML = !thumb ? `<span class="dls__thumb">${icon('file')}</span>`
    : typeof thumb === 'string' ? `<span class="dls__thumb"><img src="${esc(thumb)}" alt="" width="92" height="92"></span>`
    : thumb.icon ? `<span class="dls__thumb">${icon(thumb.icon)}</span>`
    : `<span class="dls__thumb${thumb.fit === 'contain' ? ' dls__thumb--contain' : ''}"><img src="${esc(thumb.src)}" alt="${esc(thumb.alt || '')}" width="92" height="92"></span>`;
  const body = document.createElement('div');
  body.className = 'dls';
  body.innerHTML = `
    <div class="dls__hero">${thumbHTML}<div><p class="dls__name">${esc(title)}</p><p class="dls__size" data-size></p>${subtitle ? `<p class="dls__size">${String(subtitle).split(' · ').map(x => `<span>${esc(x)}</span>`).join(' · ')}</p>` : ''}</div></div>
    ${formats.length > 1 ? `<div><p class="label" id="dls-fmt-l" style="margin-bottom:10px">Format</p><div class="chips" role="radiogroup" aria-labelledby="dls-fmt-l">${formats.map(f =>
      `<button type="button" class="chip" role="radio" data-fmt="${esc(f.id)}" aria-checked="${f === fmt}" tabindex="${f === fmt ? 0 : -1}">${esc(f.label)}</button>`).join('')}</div></div>` : ''}
    <ul class="dls__facts">
      <li>${icon('sparkle')}<span>Original quality</span></li>
      <li>${icon('shield')}<span>Included · doesn't use your plan</span></li>
      <li>${icon('cloud')}<span>Works offline for things saved on this ${dl.platform() === 'desktop' ? 'computer' : 'phone'}</span></li>
    </ul>
    ${note ? `<p class="small muted">${esc(note)}</p>` : ''}
    <div class="dls__fallback" hidden></div>`;
  const foot = document.createElement('div');
  foot.style.display = 'contents';
  foot.innerHTML = `${dlButton({ label: 'Save to this device', format: fmt.label, variant: 'gold', size: 'lg', block: true })}
    ${canShare ? `<button type="button" class="btn btn--ghost btn--block" data-share>${icon('share')}<span>Share…</span></button>` : ''}
    <div class="dls__status" role="status" aria-live="polite"></div>`;

  const s = openSheet({ title: 'Save a copy', eyebrow, body, foot, size: 'md', onClose: () => {} });
  const btn = s.foot.querySelector('.dl'), status = s.foot.querySelector('.dls__status'), sizeEl = body.querySelector('[data-size]'), fb = body.querySelector('.dls__fallback');

  const showSize = async () => {
    const f = fmt; let n = sizes.get(f.id);
    if (n == null && typeof f.sizeHint === 'number') n = f.sizeHint;
    sizeEl.textContent = `${f.label}${n != null ? ' · ' + dl.fmtBytes(n) : typeof f.sizeHint === 'string' ? ' · ' + f.sizeHint : ''}`;
    if (!sizes.has(f.id) && f.url && !f.make) { const real = await dl.fetchSize(f.url); if (real) { sizes.set(f.id, real); if (fmt === f) sizeEl.textContent = `${f.label} · ${dl.fmtBytes(real)}`; } }
  };
  showSize();

  // format radio group (arrow keys move + select)
  const radios = $$('[role="radio"]', body);
  const pick = r => {
    fmt = formats.find(f => f.id === r.dataset.fmt) || fmt; outcome.format = fmt.id;
    radios.forEach(x => { const on = x === r; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
    const tag = btn.querySelector('.dl__tag'); if (tag) tag.textContent = fmt.label;
    if (btn.dataset.state !== 'preparing') setDlState(btn, 'idle', { label: 'Save to this device' });
    status.textContent = ''; fb.hidden = true; showSize();
  };
  radios.forEach((r, i) => {
    r.addEventListener('click', () => pick(r));
    r.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const n = radios[(i + d + radios.length) % radios.length]; n.focus(); pick(n);
    });
  });

  const make = async () => {
    const f = fmt;
    const data = f.make ? await f.make() : await dl.fetchBlob(f.url);
    const blob = dl.toBlob(data, f.mime || dl.MIME[f.ext]);
    sizes.set(f.id, blob.size); sizeEl.textContent = `${f.label} · ${dl.fmtBytes(blob.size)}`;
    return { filename: f.filename || `${dl.slug(title)}.${f.ext}`, mime: f.mime || dl.MIME[f.ext], data: blob, title };
  };
  let settleTimer;
  const run = async (prefer) => {
    if (btn.dataset.state === 'preparing') return;
    clearTimeout(settleTimer); fb.hidden = true;
    setDlState(btn, 'preparing', { label: 'Getting it ready…', progress: 0 });
    // the status line: a small brain beside the words (A36), only if it takes longer than .3 s
    status.innerHTML = `<conroy-thinking class="dls__where" size="small" label="Getting it ready…" announce="off" slow-after="off"></conroy-thinking>`;
    const stop = fakeProgress(btn);
    try {
      const file = await make();
      const r = await dl.save({ ...file, prefer });
      stop();
      if (r.ok) {
        const done = r.method === 'share' ? 'Shared' : 'Saved';
        setDlState(btn, 'saved', { label: done }); haptic([10, 40, 16]);
        status.innerHTML = `<span class="sr-only">${done}. </span><span class="dls__where">${esc(r.where)}</span>`;
        outcome = { saved: true, format: fmt.id, method: r.method };
        settleTimer = setTimeout(() => setDlState(btn, 'settled', { label: 'Saved · Download again' }), 4000);
      } else if (r.method === 'preview') {
        setDlState(btn, 'idle', { label: 'Save to this device' });
        status.textContent = ''; fb.hidden = false; fillPreview(fb, r);
      } else {
        setDlState(btn, 'idle', { label: 'Save to this device' });
        status.innerHTML = `<span class="dls__where">${esc(r.where || "Couldn't save that. Try again.")}</span>`;
      }
    } catch (e) {
      stop(); if (!e?.userMessage) console.error(e);
      setDlState(btn, 'idle', { label: 'Save to this device' });
      // a maker can say what went wrong in words (e.g. the QR check: "This design does not scan well yet…")
      status.innerHTML = `<span class="dls__where" role="alert">${esc(e?.userMessage || "Couldn't make that file. Check your connection and try again.")}</span>`;
    }
  };
  btn.addEventListener('click', () => run('auto'));
  s.foot.querySelector('[data-share]')?.addEventListener('click', () => run('share'));
  return s.closed.then(() => outcome);
}

/* ------------------------------------------------------------------ count-up (once), reveals, press */
/** countUp(el, 17500, { format: n => jmd(n), duration: 1200, from: 0 }) — instant under reduced motion. */
export function countUp(el, to, { from = 0, duration = 1300, format = n => Math.round(n).toLocaleString('en-JM'), whenVisible = true } = {}) {
  if (!el) return;
  const paint = v => { el.textContent = format(v); };
  if (reduceMotion()) { paint(to); return; }
  paint(from);
  const start = () => {
    const t0 = performance.now();
    const tick = now => { const t = Math.min(1, (now - t0) / duration), e = 1 - Math.pow(1 - t, 3); paint(from + (to - from) * e); if (t < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  if (!whenVisible || !('IntersectionObserver' in window)) return start();
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { threshold: .4 });
  io.observe(el);
}
/** Reveal [data-reveal] elements as they scroll in (adds .is-in). Children of [data-stagger] get --i. Returns cleanup. */
export function reveal(root = document) {
  $$('[data-stagger]', root).forEach(p => [...p.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 5))));
  const els = $$('[data-reveal]', root);
  if (reduceMotion() || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('is-in')); return () => {}; }
  // above the fold never waits for the observer: those start on the very next frame (CHANGES 0.2)
  const fold = window.innerHeight || 800, now = [], later = [];
  els.forEach(e => { const r = e.getBoundingClientRect(); ((r.top < fold && r.bottom > 0) ? now : later).push(e); });
  if (now.length) requestAnimationFrame(() => now.forEach(e => e.classList.add('is-in')));
  if (!later.length) return () => {};
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -4% 0px' });
  later.forEach(e => io.observe(e));
  return () => io.disconnect();
}
/** Press feedback for touch (iOS needs it): adds .is-pressed + a light haptic on the gold button. Installed once by app.js. */
export function installPress(root = document) {
  // view tiles too (QR, Card, Account, Create, Welcome, Store, Tools, Invoice, the colour circle): iOS Safari shows no :active
  const SEL = '.btn,.chip,.card--interactive,.list-row,.tabbar__item,[data-press],.qr-type,.qr-look,.qr-tile,.bs-layout,.acc-add,.cr-mine__it,'
    + '.wl-lang,.cw__btn,.st-idea,.st-prod--add,.tl__link,.iv-qty__b,.ask-bar,.fab-mic,.cx-brain,.lib-slot__a,.nt-tab';
  let cur = null;
  const off = () => { cur?.classList.remove('is-pressed'); cur = null; };
  root.addEventListener('pointerdown', e => { const el = e.target.closest(SEL); if (!el) return; cur = el; el.classList.add('is-pressed'); if (el.classList.contains('btn--gold')) haptic(8); }, { passive: true });
  ['pointerup', 'pointercancel', 'pointerleave', 'dragstart'].forEach(t => root.addEventListener(t, off, { passive: true }));
}

/* ------------------------------------------------------------------ ARIA tabs */
/**
 * wireTabs(tablistEl, { onChange(tabEl, panelEl, index) })
 * Markup: <div class="tabs" role="tablist" aria-label="…"><button class="tab" role="tab" id="t1" aria-controls="p1" aria-selected="true">…</button>…</div>
 *         <div class="tab-panel" role="tabpanel" id="p1" aria-labelledby="t1" tabindex="0">…</div>
 * Arrow keys / Home / End move AND select (automatic activation). Returns select(index).
 */
export function wireTabs(list, { onChange } = {}) {
  const tabs = $$('[role="tab"]', list);
  const select = (i, focus = false) => {
    tabs.forEach((t, j) => {
      const on = i === j, panel = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      if (panel) { panel.hidden = !on; if (on && !reduceMotion()) { panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering'); } }
    });
    if (focus) tabs[i].focus();
    onChange?.(tabs[i], document.getElementById(tabs[i].getAttribute('aria-controls')), i);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      const k = e.key, n = tabs.length;
      const to = k === 'ArrowRight' || k === 'ArrowDown' ? (i + 1) % n : k === 'ArrowLeft' || k === 'ArrowUp' ? (i - 1 + n) % n : k === 'Home' ? 0 : k === 'End' ? n - 1 : null;
      if (to == null) return; e.preventDefault(); select(to, true);
    });
  });
  return select;
}

/* ------------------------------------------------------------------ fit a Cinzel caps headline */
/**
 * fitDisplay(h1): measures each line (.mask > span) of a caps headline and sets --em (the longest line in em), so
 * CSS like `font-size:min(var(--hmax), calc(100cqi / var(--em)))` keeps the longest line on one row at any width.
 */
export function fitDisplay(h) {
  if (!h) return;
  const spans = [...h.querySelectorAll('.mask > span')];
  if (!spans.length) return;
  const run = () => {
    const cv = document.createElement('canvas').getContext('2d');
    const cs = getComputedStyle(h);
    // measure the text as it shows: a caps headline (text-transform: uppercase) is measured in capitals
    const lines = spans.map(s => {
      const t = s.textContent.trim(), tt = getComputedStyle(s).textTransform;
      return tt === 'uppercase' ? t.toLocaleUpperCase() : tt === 'lowercase' ? t.toLocaleLowerCase() : t;
    });
    cv.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const track = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) || 0;
    const em = Math.max(...lines.map(t => cv.measureText(t).width / 100 + track * t.length));
    if (em > 1) h.style.setProperty('--em', (em * 1.04).toFixed(3));
  };
  run();
  document.fonts?.load('800 40px Cinzel').then(run).catch(() => {});
}

/* ------------------------------------------------------------------ small HTML helpers */
/** Skeleton placeholder HTML: skeleton('card', 2) | skeleton('text', 3) */
export function skeleton(kind = 'text', n = 1) {
  return Array.from({ length: n }, (_, i) => `<div class="skel skel--${kind}" style="--w:${kind === 'text' ? 100 - (i % 3) * 18 : 100}%"></div>`).join('');
}
/** Progress ring SVG (value 0..1): ring({ value: .7, size: 140, stroke: 10, label: '<span class="num">70%</span>' }) */
export function ring({ value = 0, size = 140, stroke = 10, label = '', neural = false, title = '' } = {}) {
  const r = 50 - stroke / 2;
  return `<div class="ring${neural ? ' ring--neural' : ''}" style="--ring:${size}px;--ring-w:${stroke};--v:${Math.max(0, Math.min(1, value))}" ${title ? `role="img" aria-label="${esc(title)}"` : ''}>
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ring__track" cx="50" cy="50" r="${r}"/><circle class="ring__value" cx="50" cy="50" r="${r}" pathLength="100"/></svg>
    <div class="ring__label">${label}</div></div>`;
}
/** Marquee HTML from a list of words (the second copy is aria-hidden). */
export function marquee(words, { band = false, speed = 38 } = {}) {
  const li = words.map(w => `<li class="marquee__item">${esc(w)}</li>`).join('');
  return `<div class="marquee${band ? ' marquee--band' : ''}" style="--mq-speed:${speed}s"><div class="marquee__track"><ul class="marquee__list" role="list">${li}</ul><ul class="marquee__list" aria-hidden="true">${li}</ul></div></div>`;
}
export const fmtBytes = dl.fmtBytes;
