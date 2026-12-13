// Settings › Business and branding (UI.md §14; PHASE-1-BRIEF.md §6): the business name, the logo (change, make from
// initials, remove), the colour (swatches, More colours…, the contrast note), live previews, and the sign-in link
// with Copy and Make a new link. Each change asks for the emailed code first when the 10-minute window has ended (the
// code panel, through api.js), then says "Saved. Everyone in <business> sees this now." Everyone else's open pages
// change at once through the live stream. Country, currency and time zone (build step 7) are saved together with
// "Save country, currency and time zone" (PUT /api/settings/business) and announced live the same way.
import { h } from '../dom.js';
import { api, uploadLogo } from '../api.js';
import { field, textInput, notice, busy, reasonWords, nameProblem } from '../form.js';
import { renderShell, helpLink } from '../shell.js';
import { placeFields } from '../place-fields.js';
import { currentBrand, refreshBrand, logoMark, setPageTitle } from '../brand.js';
import { logoChooser, swatches, initialsMaker, previews } from '../brand-parts.js';
import { signinLinkCard } from './signup-brand.js';
import { SWATCHES, fixContrast, textOn, tint } from '../../shared/accent.js';
import { WORDS } from '../../shared/plain-words.js';

const B = WORDS.branding;
const L = WORDS.logo;
const K = WORDS.colour;

let stopBrand = null;

export function render(root, params, app) {
  const s = app.session;
  const main = renderShell(root, app, { page: B.title, active: '/settings/business' });
  const can = (p) => (s.permissions || []).includes(p);
  if (!can('settings.business')) {
    main.append(h('h1', {}, B.heading), h('p', { class: 'notice notice-bad', role: 'alert' }, B.notAllowed));
    return;
  }
  setPageTitle(B.title);
  const top = notice();
  const saved = () => top.show(B.saved(currentBrand()?.name || s.business.name), 'ok');
  const failed = (err) => {
    if (err.status === 401 || err.status === 423 || err.code === 'step_up_required') return;
    top.show(err.status === 429 ? WORDS.problems.tooMany : err.message);
  };
  const pv = previews();
  const b0 = currentBrand();
  let pending = null;   // a chosen logo not saved yet: { png, url, meta, accent }

  const drawPreviews = () => {
    const b = currentBrand() || b0;
    const logo = pending ? pending.url : b.logoHash ? `/api/brand/logo-${b.logoHash}-192.png` : null;
    pv.update({ logo, initials: b.initials, name: nameBox.input.value.trim() || b.name, accent: colourNow() });
  };

  // ---- Name ----
  const nameBox = field({ label: B.name, help: B.nameHelp, name: 'businessName', input: textInput({ autocomplete: 'organization', autocapitalize: 'words', dir: 'auto', value: b0.name }) });
  const saveName = h('button', { type: 'button', class: 'btn btn-main', dataset: { action: 'save-name' } }, B.saveName);
  nameBox.input.addEventListener('input', drawPreviews);
  saveName.addEventListener('click', async () => {
    top.hide();
    nameBox.setError('');
    const name = nameBox.input.value.trim();
    const why = nameProblem(name);
    if (why) { nameBox.setError(why); nameBox.input.focus(); return; }
    await busy(saveName, K.saving, async () => {
      try { await api('PUT', '/api/brand', { name }); await refreshBrand(app); saved(); } catch (err) {
        if (err.fields?.name) nameBox.setError(reasonWords(err.fields.name, WORDS.problems.required, 'name'));
        failed(err);
      }
    });
  });

  // ---- Logo ----
  const logoNow = h('div', { class: 'logo-now' }, logoMark(64));
  const logoTop = notice();
  const chooser = logoChooser({
    onPicked(p) {
      if (pending?.url) URL.revokeObjectURL(pending.url);
      pending = { png: p.png, url: p.url, meta: { originalType: p.originalType, originalBytes: p.originalBytes, kind: 'upload' } };
      saveLogo.hidden = false;
      drawPreviews();
    },
  });
  chooser.el.hidden = true;
  const maker = initialsMaker({
    letters: b0.initials,
    colour: SWATCHES[1],
    onChange: ({ url }) => { if (!maker.el.hidden) { pending = { url, initials: true }; drawPreviews(); } },
  });
  maker.el.hidden = true;
  const change = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'change-logo' } }, B.changeLogo);
  const fromInitials = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'initials-logo' } }, B.initialsLogo);
  const remove = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'remove-logo' }, hidden: !b0.logoHash }, B.removeLogo);
  // Removing asks once more (like "Make a new link"), and can be undone: the logo's largest file is kept in this page
  // first, and "Put the logo back" uploads it again (the same picture gives the same logo).
  const removeWarn = h('p', { class: 'field-help', hidden: true, dataset: { block: 'remove-logo-warning' } }, B.removeLogoWarning);
  const removeYes = h('button', { type: 'button', class: 'btn btn-main', hidden: true, dataset: { action: 'remove-logo-confirm' } }, B.removeLogoConfirm);
  const putBack = h('button', { type: 'button', class: 'btn btn-plain', hidden: true, dataset: { action: 'put-logo-back' } }, B.putLogoBack);
  let removedLogo = null;   // { png, meta } of the logo just removed
  const resetRemove = () => { removeYes.hidden = true; removeWarn.hidden = true; removeWarn.classList.remove('warn-strong'); };
  const saveLogo = h('button', { type: 'button', class: 'btn btn-main', hidden: true, dataset: { action: 'save-logo' } }, L.save);
  change.addEventListener('click', () => { resetRemove(); chooser.el.hidden = false; maker.el.hidden = true; pending = null; saveLogo.hidden = true; drawPreviews(); });
  fromInitials.addEventListener('click', async () => {
    chooser.el.hidden = true; maker.el.hidden = false; saveLogo.hidden = false;
    const v = await maker.value();
    if (v.ok) { pending = { url: v.url, initials: true }; drawPreviews(); }
  });
  remove.addEventListener('click', () => {
    top.hide();
    remove.hidden = true;
    removeYes.hidden = false;
    removeWarn.hidden = false;
    removeWarn.classList.add('warn-strong');
    removeYes.focus();
  });
  removeYes.addEventListener('click', async () => {
    top.hide();
    const b = currentBrand() || b0;
    await busy(removeYes, K.saving, async () => {
      try {
        let kept = null;
        try {
          const res = await fetch(`/api/brand/logo-${b.logoHash}-512.png`, { credentials: 'same-origin' });
          if (res.ok) {
            const png = await res.blob();
            kept = b.logoKind === 'initials' && b.initials && b.initialsColor
              ? { png, meta: { originalType: 'image/png', originalBytes: png.size, kind: 'initials', initials: b.initials, initialsColor: b.initialsColor } }
              : { png, meta: { originalType: 'image/png', originalBytes: png.size, kind: 'upload' } };
          }
        } catch { kept = null; }
        await api('DELETE', '/api/brand/logo', {});
        removedLogo = kept;
        resetRemove();
        await refreshBrand(app);
        top.show(B.removed, 'ok');
        putBack.hidden = !removedLogo;
        if (removedLogo) putBack.focus();
      } catch (err) { failed(err); }
    });
  });
  putBack.addEventListener('click', async () => {
    top.hide();
    if (!removedLogo) return;
    await busy(putBack, L.saving, async () => {
      try {
        await uploadLogo(removedLogo.png, removedLogo.meta);
        removedLogo = null;
        putBack.hidden = true;
        await refreshBrand(app);
        top.show(B.logoBack, 'ok');
      } catch (err) { failed(err); }
    });
  });
  saveLogo.addEventListener('click', async () => {
    top.hide();
    logoTop.hide();
    let png, meta;
    if (!maker.el.hidden) {
      const v = await maker.value();
      if (!v.ok) return;
      png = v.png;
      meta = { originalType: 'image/png', originalBytes: v.png.size, kind: 'initials', initials: v.letters, initialsColor: v.colour };
    } else if (pending?.png) {
      ({ png, meta } = pending);
    } else { logoTop.show(L.chooseFirst); return; }
    await busy(saveLogo, L.saving, async () => {
      try {
        await uploadLogo(png, meta);
        pending = null;
        removedLogo = null;
        putBack.hidden = true;
        chooser.el.hidden = true; maker.el.hidden = true; saveLogo.hidden = true;
        await refreshBrand(app);
        saved();
      } catch (err) { failed(err); }
    });
  });

  // ---- Colour ----
  let colour = b0.accentColor;
  let raw = null;
  const colourNow = () => colour;
  const sample = h('span', { class: 'sample-btn', dataset: { sample: 'button' } }, K.sampleButton);
  const note = h('p', { class: 'contrast-note', hidden: true, dataset: { block: 'darkened' } }, K.darkened);
  const showColour = () => {
    sample.style.setProperty('background', colour);
    sample.style.setProperty('color', textOn(colour));
    sample.style.setProperty('box-shadow', `0 0 0 6px ${tint(colour)}`);
    note.hidden = !raw;
    drawPreviews();
  };
  const sw = swatches({
    colours: [b0.accentColor, ...SWATCHES], selected: b0.accentColor, label: B.colour,
    names: [K.title, ...WORDS.colourNames],
    onPick(c) { const f = fixContrast(c); colour = f.color; raw = f.adjusted ? c : null; showColour(); },
  });
  const saveColour = h('button', { type: 'button', class: 'btn btn-main', dataset: { action: 'save-colour' } }, B.saveColour);
  saveColour.addEventListener('click', async () => {
    top.hide();
    await busy(saveColour, K.saving, async () => {
      try { await api('PUT', '/api/brand', { accentColor: colour, accentSource: 'chosen' }); await refreshBrand(app); saved(); } catch (err) { failed(err); }
    });
  });

  // ---- The sign-in link ----
  const linkPart = h('div', { class: 'link-part' });
  function drawLink(link, message) {
    linkPart.replaceChildren();
    if (!link) return;
    const card = signinLinkCard(link);
    linkPart.append(card);
    if (!can('security.manage')) return;
    const warn = h('p', { class: 'field-help' }, B.newLinkWarning);
    const make = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'new-link' } }, B.newLink);
    const yes = h('button', { type: 'button', class: 'btn btn-main', hidden: true, dataset: { action: 'new-link-confirm' } }, B.newLinkConfirm);
    const done = h('p', { class: 'notice notice-ok', role: 'status', hidden: !message }, message || '');
    make.addEventListener('click', () => { yes.hidden = false; make.hidden = true; warn.classList.add('warn-strong'); yes.focus(); });
    yes.addEventListener('click', async () => {
      top.hide();
      await busy(yes, K.saving, async () => {
        try {
          const r = await api('POST', '/api/brand/signin-link/rotate', {});
          s.business.signinLink = r.signinLink;
          drawLink(r.signinLink, B.newLinkDone);
        } catch (err) { failed(err); }
      });
    });
    card.querySelector('.actions').append(make, yes);
    card.append(warn, done);
  }
  drawLink(s.business.signinLink);

  // ---- Country, currency and time zone ----
  const place = placeFields({ country: s.business.country, currency: s.business.currency, timeZone: s.business.timeZone });
  const placeTop = notice();
  const savePlace = h('button', { type: 'button', class: 'btn btn-main', dataset: { action: 'save-place' } }, B.savePlace);
  const placeCard = h('section', { class: 'card settings-card', dataset: { section: 'place' } },
    h('h2', {}, B.place), h('p', { class: 'field-help' }, B.placeHelp), placeTop.el,
    place.country.el, place.currency.el, place.zone.el, h('div', { class: 'actions actions-row' }, savePlace));
  savePlace.addEventListener('click', async () => {
    top.hide();
    placeTop.hide();
    const v = place.value();
    if (!v.country) { place.country.setError(WORDS.signup.countryMissing); place.country.input.focus(); return; }
    place.country.setError('');
    const b = app.session.business;
    if (v.country === b.country && v.currency === b.currency && v.timeZone === b.timeZone) { placeTop.show(B.noChange, 'ok'); return; }
    await busy(savePlace, K.saving, async () => {
      try {
        const r = await api('PUT', '/api/settings/business', v);
        Object.assign(app.session.business, { country: r.settings.country, currency: r.settings.currency, timeZone: r.settings.timeZone });
        place.set(r.settings);
        placeTop.show(B.saved(currentBrand()?.name || s.business.name), 'ok');
      } catch (err) {
        if (err.fields) {
          for (const [k, f] of [['country', place.country], ['currency', place.currency], ['timeZone', place.zone]]) if (err.fields[k]) f.setError(reasonWords(err.fields[k], WORDS.problems.required, k));
        }
        failed(err);
      }
    });
  });
  // Someone else changed them: show the new ones here too (unless this person is choosing right now).
  app.onSettings = (session) => {
    if (session?.business && !placeCard.contains(document.activeElement)) place.set(session.business);
  };

  // Another person's change (or this page's own) arrives through the live stream: show it here too.
  stopBrand = () => { app.onBrand = null; app.onSettings = null; };
  app.onBrand = (b) => {
    logoNow.replaceChildren(logoMark(64, b));
    remove.hidden = !b.logoHash || !removeYes.hidden;
    if (!b.logoHash) resetRemove();
    if (b.logoHash) putBack.hidden = true;
    if (document.activeElement !== nameBox.input) nameBox.input.value = b.name;
    drawPreviews();
  };

  showColour();
  main.append(
    h('div', { class: 'page-head' }, h('h1', {}, B.heading), helpLink('changing-your-name-logo-and-colour', WORDS.help.link(B.title))),
    top.el,
    h('section', { class: 'card settings-card', dataset: { section: 'name' } }, nameBox.el, h('div', { class: 'actions actions-row' }, saveName)),
    h('section', { class: 'card settings-card', dataset: { section: 'logo' } },
      h('h2', {}, B.logo), logoNow, logoTop.el,
      h('div', { class: 'actions actions-row' }, change, fromInitials, remove, removeYes, putBack), removeWarn,
      chooser.el, maker.el, h('div', { class: 'actions actions-row' }, saveLogo)),
    h('section', { class: 'card settings-card', dataset: { section: 'colour' } },
      h('h2', {}, B.colour), h('div', { class: 'samples' }, sample), note, sw.el, h('div', { class: 'actions actions-row' }, saveColour)),
    h('section', { class: 'card settings-card', dataset: { section: 'previews' } }, h('h2', {}, B.previews), pv.el),
    s.business.signinLink ? h('section', { class: 'card settings-card', dataset: { section: 'link' } }, linkPart) : null,
    placeCard);
}

export function dispose() { stopBrand?.(); stopBrand = null; }
