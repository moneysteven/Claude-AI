// Sign-up steps 2 to 4 (UI.md §2.2–§2.4; PHASE-1-BRIEF.md §6), for the full session the email code gave:
//   2 "Add your logo"   choose a PNG, JPG or SVG (or make one from the initials); three live previews; Save logo
//   3 "Your colour"     the colour picked from the logo first, other colours from it, 12 standards, More colours…
//   4 "You're all set"  inside the CRM's own frame, already showing the logo and name; the sign-in link with Copy
// Each step is saved on the server before the next, and the step reached is kept for this tab (sessionStorage), so a
// reload comes back to it. The code from step 1b opens 10 minutes of branding changes; after that, Save logo and Use
// this colour show the code panel first (api.js → codepanel.js) and then carry on.
import { h } from '../dom.js';
import { api, uploadLogo } from '../api.js';
import { notice, busy } from '../form.js';
import { renderShell } from '../shell.js';
import { setPageTitle, refreshBrand, currentBrand } from '../brand.js';
import { logoChooser, swatches, initialsMaker, previews } from '../brand-parts.js';
import { initials as initialsOf } from '../accounts.js';
import { SWATCHES, fixContrast, normHex, textOn, tint } from '../../shared/accent.js';
import { WORDS } from '../../shared/plain-words.js';

const S = WORDS.signup;
const L = WORDS.logo;
const K = WORDS.colour;
const D = WORDS.done;
const KEY = 'crm.signup.brand';

export function savedStep() {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (v && ['logo', 'colour', 'done'].includes(v.step)) return v;
  } catch { /* nothing saved */ }
  return null;
}
export function saveStep(v) { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* the steps still work */ } }
function forgetStep() { try { sessionStorage.removeItem(KEY); } catch { /* nothing saved */ } }

function productName() {
  const m = document.querySelector('meta[name="crm-product"]');
  return m ? m.getAttribute('content') : null;
}

function frame(root, parts, screen) {
  const product = productName();
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' }, h('div', { class: 'card card-wide', dataset: { screen } }, parts)),
    product ? h('footer', { class: 'small-print' }, S.madeWith(product)) : null));
}

// ---- Step 2: Add your logo -------------------------------------------------------------------------------------------
function logoStep(root, app) {
  setPageTitle(L.title);
  const name = app.session.business.name;
  const top = notice();
  const pv = previews();
  let picked = null;        // from the chooser
  let mode = 'picture';     // or 'initials'
  const showPreview = (p) => {
    if (p) pv.update({ logo: p.url, name, accent: p.accent?.color || SWATCHES[0] });
    else pv.update({ logo: null, initials: initialsOf(name), name, accent: SWATCHES[0] });
  };

  const fitted = h('img', { class: 'logo-fitted', alt: '', hidden: true, width: '160', height: '160', dataset: { block: 'logo-fitted' } });
  const chooser = logoChooser({
    onPicked(p) {
      if (picked?.url) URL.revokeObjectURL(picked.url);
      picked = p;
      fitted.src = p.url;
      fitted.hidden = false;
      showPreview(p);
      previewBox.hidden = false;
      back.hidden = false;
    },
    onProblem() { /* the chooser shows the message */ },
  });
  const maker = initialsMaker({
    letters: initialsOf(name),
    colour: SWATCHES[1],
    onChange: ({ url, colour, letters }) => { if (mode === 'initials') pv.update({ logo: url, initials: letters, name, accent: fixContrast(colour).color }); },
  });
  maker.el.hidden = true;

  const previewBox = h('section', { class: 'preview-box', hidden: true },
    h('div', { class: 'fitted-wrap' }, fitted),
    h('h2', { class: 'previews-title' }, L.previews), pv.el);
  const skip = h('button', { type: 'button', class: 'btn-link', dataset: { action: 'initials' } }, L.skip);
  const save = h('button', { type: 'button', class: 'btn btn-main btn-wide', dataset: { action: 'save-logo' } }, L.save);
  const back = h('button', { type: 'button', class: 'btn btn-plain btn-wide', hidden: true, dataset: { action: 'back' } }, L.back);
  const pictureParts = h('div', { class: 'picture-parts' }, chooser.el);

  function toInitials() {
    mode = 'initials';
    pictureParts.hidden = true;
    skip.hidden = true;
    maker.el.hidden = false;
    previewBox.hidden = false;
    fitted.hidden = true;
    back.hidden = false;
    top.hide();
    maker.value().then((v) => { if (v.ok) pv.update({ logo: v.url, initials: v.letters, name, accent: v.accent }); });
  }
  function toPicture() {
    mode = 'picture';
    pictureParts.hidden = false;
    skip.hidden = false;
    maker.el.hidden = true;
    if (picked) { fitted.hidden = false; showPreview(picked); } else { previewBox.hidden = true; back.hidden = true; }
  }
  skip.addEventListener('click', toInitials);
  back.addEventListener('click', () => {
    if (mode === 'initials') return toPicture();
    if (picked?.url) URL.revokeObjectURL(picked.url);
    picked = null;
    fitted.hidden = true;
    previewBox.hidden = true;
    back.hidden = true;
  });

  save.addEventListener('click', async () => {
    top.hide();
    let meta, png, suggestion;
    if (mode === 'initials') {
      const v = await maker.value();
      if (!v.ok) return;
      png = v.png;
      meta = { originalType: 'image/png', originalBytes: v.png.size, kind: 'initials', initials: v.letters, initialsColor: v.colour };
      const f = fixContrast(v.colour);
      suggestion = { color: v.accent, raw: f.adjusted ? v.colour : null, others: [] };
    } else {
      if (!picked) { top.show(L.chooseFirst); return; }
      png = picked.png;
      meta = { originalType: picked.originalType, originalBytes: picked.originalBytes, kind: 'upload' };
      suggestion = picked.accent;
    }
    await busy(save, L.saving, async () => {
      try {
        const r = await uploadLogo(png, meta);
        const others = (suggestion.others || []).filter((c) => c !== r.suggestedAccent);
        const raw = suggestion.raw && suggestion.raw !== r.suggestedAccent ? suggestion.raw : null;
        const next = { step: 'colour', suggested: r.suggestedAccent, raw, others, kind: meta.kind };
        saveStep(next);
        await refreshBrand(app);
        root.replaceChildren();
        colourStep(root, app, next);
      } catch (err) {
        if (err.status === 401 || err.status === 423) return;
        if (err.code === 'step_up_required') return;   // the code panel was closed: nothing saved yet
        top.show(err.status === 413 ? L.tooBig('2.1') : err.status === 429 ? WORDS.problems.tooMany : err.message);
      }
    });
  });

  showPreview(null);
  frame(root, [
    h('p', { class: 'step' }, S.step(2)),
    h('h1', {}, L.heading),
    top.el,
    pictureParts,
    maker.el,
    previewBox,
    h('p', { class: 'form-link' }, skip),
    h('div', { class: 'actions' }, save, back),
  ], 'logo');
}

// ---- Step 3: Your colour ---------------------------------------------------------------------------------------------
function colourStep(root, app, state) {
  setPageTitle(K.title);
  const top = notice();
  const suggested = normHex(state.suggested) || currentBrand()?.accentColor || SWATCHES[0];
  let chosen = suggested;
  let chosenRaw = state.raw || null;     // the colour before darkening, when the suggestion needed it

  const sampleBtn = h('span', { class: 'sample-btn', dataset: { sample: 'button' } }, K.sampleButton);
  const sampleItem = h('span', { class: 'sample-item', dataset: { sample: 'item' } }, K.sampleItem);
  const note = h('div', { class: 'contrast-note', hidden: true, dataset: { block: 'darkened' } },
    h('p', {}, K.darkened),
    h('div', { class: 'before-after' },
      h('span', { class: 'chip-colour', dataset: { chip: 'before' } }), h('span', {}, K.before),
      h('span', { class: 'chip-colour', dataset: { chip: 'after' } }), h('span', {}, K.after)));

  function show() {
    sampleBtn.style.setProperty('background', chosen);
    sampleBtn.style.setProperty('color', textOn(chosen));
    sampleItem.style.setProperty('background', tint(chosen));
    sampleItem.style.setProperty('border-left-color', chosen);
    note.hidden = !chosenRaw;
    if (chosenRaw) {
      note.querySelector('[data-chip="before"]').style.setProperty('background', chosenRaw);
      note.querySelector('[data-chip="after"]').style.setProperty('background', chosen);
    }
  }
  const list = [suggested, ...(state.others || []).slice(0, 3), ...SWATCHES];
  const names = [K.title, ...(state.others || []).slice(0, 3).map((c, i) => `${K.swatches} ${i + 1}`), ...WORDS.colourNames];
  const sw = swatches({
    colours: list, selected: suggested, label: K.swatches, names,
    onPick(c) {
      const f = fixContrast(c);
      chosen = f.color;
      chosenRaw = f.adjusted ? c : null;
      show();
    },
  });

  const use = h('button', { type: 'button', class: 'btn btn-main btn-wide', dataset: { action: 'use-colour' } }, K.use);
  const back = h('button', { type: 'button', class: 'btn btn-plain btn-wide', dataset: { action: 'back' } }, L.back);
  use.addEventListener('click', async () => {
    top.hide();
    await busy(use, K.saving, async () => {
      try {
        const source = chosen === suggested ? (state.kind === 'initials' ? 'initials' : 'logo') : 'chosen';
        await api('PUT', '/api/brand', { accentColor: chosen, accentSource: source });
        saveStep({ step: 'done' });
        await refreshBrand(app);
        root.replaceChildren();
        doneStep(root, app);
      } catch (err) {
        if (err.status === 401 || err.status === 423 || err.code === 'step_up_required') return;
        top.show(err.status === 429 ? WORDS.problems.tooMany : err.message);
      }
    });
  });
  back.addEventListener('click', () => { saveStep({ step: 'logo' }); root.replaceChildren(); logoStep(root, app); });

  show();
  frame(root, [
    h('p', { class: 'step' }, S.step(3)),
    h('h1', {}, K.heading),
    top.el,
    h('p', {}, state.kind === 'initials' ? K.pickedInitials : K.picked),
    h('div', { class: 'samples' }, sampleBtn, sampleItem),
    note,
    h('p', { class: 'swatch-label' }, K.swatches),
    sw.el,
    h('div', { class: 'actions' }, use, back),
    h('p', { class: 'field-help' }, K.later),
  ], 'colour');
}

// ---- Step 4: You're all set ------------------------------------------------------------------------------------------
function doneStep(root, app) {
  const s = app.session;
  const main = renderShell(root, app, { page: D.title, active: '/home' });
  const start = h('button', { type: 'button', class: 'btn btn-main btn-wide', dataset: { action: 'start' } }, D.start);
  start.addEventListener('click', () => { forgetStep(); app.go('/home', { replace: true }); });
  const parts = [
    h('p', { class: 'step' }, S.step(4)),
    h('h1', {}, D.heading),
    h('p', {}, D.intro(s.business.name)),
    h('div', { class: 'actions' }, start),
  ];
  if (s.business.signinLink) parts.push(signinLinkCard(s.business.signinLink));
  main.append(h('div', { class: 'card card-wide done-card', dataset: { screen: 'all-set' } }, parts));
}

export function signinLinkCard(link) {
  const W = WORDS.shell;
  const url = `${location.origin}/s/${link}`;
  const status = h('p', { class: 'field-help', role: 'status' });
  const linkText = h('span', { class: 'link-text', dataset: { signinLink: link } }, url);
  const copy = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'copy-link' } }, W.copy);
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = W.copied;
    } catch {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(linkText);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  });
  return h('section', { class: 'signin-link-box', dataset: { card: 'signin-link' } },
    h('h2', {}, W.signinPage), h('p', {}, linkText), h('p', { class: 'field-help' }, W.signinPageHelp),
    h('div', { class: 'actions' }, copy), status);
}

// The step for this full session: the one saved for this tab, else the logo step while there is no logo yet.
export function renderBrandSteps(root, app) {
  const saved = savedStep();
  const step = saved?.step || (app.session.business.logoHash ? null : 'logo');
  if (!step || !(app.session.permissions || []).includes('settings.business')) { forgetStep(); return app.go('/home', { replace: true }); }
  if (step === 'colour') return colourStep(root, app, saved);
  if (step === 'done') return doneStep(root, app);
  return logoStep(root, app);
}
