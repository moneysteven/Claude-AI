// Pieces shared by sign-up steps 2 and 3 and Settings › Business and branding (UI.md §2.2, §2.3, §14): the logo
// chooser (drop area, Choose from photos, Take a photo), the initials logo maker, colour swatches with More colours…,
// and the three live previews (the menu header, the sign-in page, the browser tab).
import { h } from './dom.js';
import { notice } from './form.js';
import { checkFile, fitLogo, canvasToPng, drawInitials, TYPES } from './logo-fit.js';
import { accentFromCanvas } from './accent-pick.js';
import { SWATCHES, fixContrast, textOn, normHex } from '../shared/accent.js';
import { WORDS } from '../shared/plain-words.js';

const L = WORDS.logo;
const ACCEPT = TYPES.join(',');
let uid = 0;

// A file input laid over a button-like label, so the whole label is the tap target (the input itself is invisible).
function fileButton({ text, cls, accept, capture, name }) {
  const id = `file-${name}-${++uid}`;
  const input = h('input', { type: 'file', id, class: 'file-input', accept, dataset: { input: name } });
  if (capture) input.setAttribute('capture', capture);
  const label = h('label', { for: id, class: cls }, text);
  return { el: h('span', { class: 'file-wrap' }, label, input), input };
}

// The logo chooser. onPicked({ canvas, png, url, originalType, originalBytes, accent }) once a file passes the checks.
export function logoChooser({ onPicked, onProblem = () => {} }) {
  const top = notice();
  const status = h('p', { class: 'field-help', role: 'status', 'aria-live': 'polite' });
  const drop = fileButton({ text: [h('span', { class: 'drop-title' }, L.drop), h('span', { class: 'drop-help' }, L.dropHelp)], cls: 'drop-label', accept: ACCEPT, name: 'logo-file' });
  const area = h('div', { class: 'drop-area', dataset: { block: 'logo-drop' } }, drop.el);
  const photos = fileButton({ text: L.fromPhotos, cls: 'btn btn-plain', accept: ACCEPT, name: 'logo-photos' });
  const camera = fileButton({ text: L.takePhoto, cls: 'btn btn-plain', accept: 'image/*', capture: 'environment', name: 'logo-camera' });
  const phone = h('div', { class: 'phone-only file-buttons' }, photos.el, camera.el);

  async function take(file) {
    top.hide();
    status.textContent = '';
    const c = await checkFile(file);
    if (!c.ok) {
      const msg = c.problem === 'too_big' ? L.tooBig(c.mb) : L.wrongType;
      top.show(msg);
      onProblem(msg);
      return;
    }
    status.textContent = L.working;
    try {
      const canvas = await fitLogo(file, c.type);
      const png = await canvasToPng(canvas);
      const accent = accentFromCanvas(canvas);
      status.textContent = '';
      onPicked({ canvas, png, url: URL.createObjectURL(png), originalType: c.type, originalBytes: file.size, accent });
    } catch {
      status.textContent = '';
      top.show(L.damaged);
      onProblem(L.damaged);
    }
  }
  for (const inp of [drop.input, photos.input, camera.input]) {
    inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) take(f); });
  }
  area.addEventListener('dragover', (e) => { e.preventDefault(); area.classList.add('drop-over'); });
  area.addEventListener('dragleave', () => area.classList.remove('drop-over'));
  area.addEventListener('drop', (e) => {
    e.preventDefault();
    area.classList.remove('drop-over');
    const f = e.dataTransfer?.files?.[0];
    if (f) take(f);
  });
  return { el: h('div', { class: 'logo-chooser' }, top.el, area, phone, status), problem: top };
}

// Colour swatches: buttons with aria-pressed, then More colours… (the browser's colour picker).
export function swatches({ colours, selected, onPick, label, names = [] }) {
  let current = normHex(selected) || colours[0];
  const buttons = [];
  const row = h('div', { class: 'swatches', role: 'group', 'aria-label': label });
  function mark() {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.colour === current));
    customWrap.classList.toggle('swatch-custom-on', !buttons.some((b) => b.dataset.colour === current));
  }
  const seen = new Set();
  colours.forEach((c, i) => {
    const hex = normHex(c);
    if (!hex || seen.has(hex)) return;
    seen.add(hex);
    const b = h('button', { type: 'button', class: 'swatch', 'aria-label': names[i] || `${label} ${hex}`, dataset: { colour: hex } });
    b.style.setProperty('background', hex);
    b.addEventListener('click', () => { current = hex; mark(); onPick(hex); });
    buttons.push(b);
    row.append(b);
  });
  const id = `colour-more-${++uid}`;
  const custom = h('input', { type: 'color', id, class: 'file-input', value: current, dataset: { input: 'more-colours' } });
  const customWrap = h('span', { class: 'file-wrap swatch-more' }, h('label', { for: id, class: 'btn btn-plain' }, L.moreColours), custom);
  custom.addEventListener('input', () => { const hex = normHex(custom.value); if (hex) { current = hex; mark(); onPick(hex); } });
  row.append(customWrap);
  mark();
  return { el: row, get: () => current, set(hex) { current = normHex(hex) || current; custom.value = current; mark(); } };
}

// The initials logo maker: the letters and a colour; draws the 512 px rounded square.
export function initialsMaker({ letters, colour = SWATCHES[1], onChange }) {
  const id = `initials-${++uid}`;
  const input = h('input', { class: 'input input-initials', id, type: 'text', maxlength: '3', autocapitalize: 'characters', spellcheck: 'false', autocomplete: 'off', value: letters, 'aria-describedby': `${id}-help ${id}-error` });
  const err = h('p', { class: 'field-error', id: `${id}-error`, hidden: true, role: 'alert' });
  const preview = h('img', { class: 'initials-preview', alt: '', width: '128', height: '128' });
  let col = colour;
  let url = null;
  function draw() {
    const text = input.value.trim().toUpperCase();
    const canvas = drawInitials(text || '?', col, textOn(col));
    canvas.toBlob((b) => { if (!b) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); preview.src = url; onChange?.({ letters: text, colour: col, url }); }, 'image/png');
    return canvas;
  }
  const sw = swatches({ colours: SWATCHES, selected: col, label: L.colours, names: WORDS.colourNames, onPick: (c) => { col = c; draw(); } });
  input.addEventListener('input', () => { err.hidden = true; input.removeAttribute('aria-invalid'); draw(); });
  const el = h('div', { class: 'initials-maker', dataset: { block: 'initials' } },
    h('h2', {}, L.initialsHeading),
    h('div', { class: 'initials-row' }, preview,
      h('div', { class: 'field' }, h('label', { for: id }, L.initialsLabel), input, h('p', { class: 'field-help', id: `${id}-help` }, L.initialsHelp), err)),
    h('p', { class: 'swatch-label' }, L.colours), sw.el);
  draw();
  return {
    el,
    // → { ok, letters, colour, png } (png: the drawn logo as a Blob)
    async value() {
      const text = input.value.trim().toUpperCase();
      if (!/^[\p{L}\p{N}]{1,3}$/u.test(text)) {
        err.textContent = L.initialsProblem; err.hidden = false; input.setAttribute('aria-invalid', 'true'); input.focus();
        return { ok: false };
      }
      const canvas = drawInitials(text, col, textOn(col));
      return { ok: true, letters: text, colour: col, png: await canvasToPng(canvas), accent: fixContrast(col).color, url };
    },
  };
}

// The three live previews. update({ logo: url | null, initials, name, accent }).
export function previews() {
  const mk = (cls, size) => h('span', { class: `preview-logo ${cls}`, dataset: { previewLogo: String(size) } });
  const headerLogo = mk('preview-logo-32', 32), signinLogo = mk('preview-logo-64', 64), tabLogo = mk('preview-logo-16', 16);
  // dir=auto: a right-to-left name (Arabic, Hebrew) runs and is shortened from its own end (finding S5).
  const headerName = h('span', { class: 'preview-name', dir: 'auto' });
  const signinName = h('span', { class: 'preview-signin-name', dir: 'auto' });
  const tabTitle = h('span', { class: 'preview-tab-title' });
  const signinBtn = h('span', { class: 'preview-btn', 'aria-hidden': 'true' }, WORDS.signin.button);
  const el = h('div', { class: 'previews', dataset: { block: 'previews' } },
    h('figure', { class: 'preview', dataset: { preview: 'menu' } }, h('div', { class: 'preview-header' }, headerLogo, headerName), h('figcaption', {}, L.previewMenu)),
    h('figure', { class: 'preview', dataset: { preview: 'signin' } }, h('div', { class: 'preview-signin' }, signinLogo, signinName, signinBtn), h('figcaption', {}, L.previewSignin)),
    h('figure', { class: 'preview', dataset: { preview: 'tab' } }, h('div', { class: 'preview-tab' }, tabLogo, tabTitle), h('figcaption', {}, L.previewTab)));
  function fill(slot, logo, initials, accent) {
    slot.replaceChildren();
    if (logo) {
      const img = h('img', { alt: '' });
      img.src = logo;   // a blob: or /api address (set directly: the builder only takes site paths)
      slot.append(img);
    } else {
      const m = h('span', { class: 'preview-initials' }, initials || '?');
      m.style.setProperty('background', accent);
      m.style.setProperty('color', textOn(accent));
      slot.append(m);
    }
  }
  return {
    el,
    update({ logo = null, initials = '', name = '', accent = SWATCHES[0] }) {
      for (const s of [headerLogo, signinLogo, tabLogo]) fill(s, logo, initials, accent);
      headerName.textContent = name;
      signinName.textContent = name;
      tabTitle.replaceChildren(`${WORDS.shell.home} · `, h('bdi', {}, name));
      signinBtn.style.setProperty('background', accent);
      signinBtn.style.setProperty('color', textOn(accent));
    },
  };
}
