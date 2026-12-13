// My account (UI.md §17; PHASE-1-BRIEF.md §1.5, §6): your own details, nobody else's.
//   Your details        name and phone (no code needed: they are yours)
//   Email               "Change email": a code first (the code panel), then a link to the new address
//   Password            "Change password": a code first, the current password and a new one; other devices sign out
//   Signed-in devices   this device and the others, "Sign out" for each, "Sign out all other devices"
//   Open another account  for another business or email: signs out here, keeps "Your accounts on this device"
// Two-step sign-in and the daily reminder join this page in later phases.
import { h } from '../dom.js';
import { api } from '../api.js';
import { renderShell, helpLink } from '../shell.js';
import { field, textInput, passwordField, notice, busy, looksLikeEmail, reasonWords, nameProblem } from '../form.js';
import { passwordProblems } from '../../shared/password-rules.js';
import { WORDS, PASSWORD_HINT, PASSWORD_PROBLEMS } from '../../shared/plain-words.js';

const W = WORDS.account;
let live = null;

// A moment in the business's time zone: "3 Dec 2026, 14:05".
function at(iso, timeZone) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso));
  } catch { return new Date(iso).toLocaleString(); }
}

const quietFail = (err) => err.status === 401 || err.status === 423 || err.code === 'step_up_required';

export async function render(root, params, app) {
  const main = renderShell(root, app, { page: W.title, active: '/account' });
  const me = await api('GET', '/api/me');
  const s = app.session;

  // ---- Your details ----
  const detailsTop = notice();
  const name = field({ label: W.name, name: 'fullName', input: textInput({ autocomplete: 'name', autocapitalize: 'words', spellcheck: 'true', dir: 'auto', value: me.fullName }) });
  const phone = field({ label: W.phone, help: W.phoneHelp, name: 'phone', input: textInput({ type: 'tel', autocomplete: 'tel', inputmode: 'tel', maxlength: '32', value: me.phone || '' }) });
  const saveDetails = h('button', { type: 'submit', class: 'btn btn-main' }, W.saveDetails);
  const detailsForm = h('form', { class: 'form', novalidate: true, dataset: { form: 'details' } },
    detailsTop.el, name.el, phone.el, h('div', { class: 'actions actions-row' }, saveDetails));
  detailsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    detailsTop.hide(); name.setError(''); phone.setError('');
    const fullName = name.input.value.trim();
    const why = nameProblem(fullName);
    if (why) { name.setError(why); name.input.focus(); return; }
    await busy(saveDetails, W.saving, async () => {
      try {
        const r = await api('PATCH', '/api/me', { fullName, phone: phone.input.value.trim() });
        name.input.value = r.me.fullName;
        phone.input.value = r.me.phone || '';
        app.session.person.fullName = r.me.fullName;
        for (const el of document.querySelectorAll('[data-person-name]')) el.textContent = r.me.fullName;
        detailsTop.show(W.detailsSaved, 'ok');
      } catch (err) {
        if (quietFail(err)) return;
        if (err.fields?.phone) phone.setError(reasonWords(err.fields.phone, W.phoneProblem));
        if (err.fields?.fullName) name.setError(reasonWords(err.fields.fullName));
        if (!err.fields) detailsTop.show(err.message);
      }
    });
  });

  // ---- Email ----
  const emailTop = notice();
  const emailNow = h('p', { dataset: { block: 'email-now' } }, W.emailNow(me.email));
  const newEmail = field({ label: W.newEmail, help: W.newEmailHelp, name: 'newEmail', input: textInput({ type: 'email', autocomplete: 'email', inputmode: 'email', maxlength: '254' }) });
  const sendLink = h('button', { type: 'submit', class: 'btn btn-main' }, W.sendLink);
  const emailCancel = h('button', { type: 'button', class: 'btn btn-plain' }, W.cancel);
  const emailForm = h('form', { class: 'form', novalidate: true, hidden: true, dataset: { form: 'email' } },
    newEmail.el, h('div', { class: 'actions actions-row' }, sendLink, emailCancel));
  const changeEmail = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'change-email' } }, W.changeEmail);
  changeEmail.addEventListener('click', () => { emailForm.hidden = false; changeEmail.hidden = true; emailTop.hide(); newEmail.input.focus(); });
  emailCancel.addEventListener('click', () => { emailForm.hidden = true; changeEmail.hidden = false; newEmail.setError(''); newEmail.input.value = ''; changeEmail.focus(); });
  emailForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    emailTop.hide(); newEmail.setError('');
    const em = newEmail.input.value.trim();
    if (!looksLikeEmail(em)) { newEmail.setError(WORDS.problems.email); newEmail.input.focus(); return; }
    if (em.toLowerCase() === String(me.email).toLowerCase()) { newEmail.setError(W.sameEmail); return; }
    await busy(sendLink, W.sending, async () => {
      try {
        const r = await api('POST', '/api/me/email', { newEmail: em });
        newEmail.input.value = '';
        emailForm.hidden = true;
        changeEmail.hidden = false;
        emailTop.show(W.linkSent(r.sentTo), 'ok');
      } catch (err) {
        if (quietFail(err)) return;
        if (err.fields?.newEmail) newEmail.setError(reasonWords(err.fields.newEmail, WORDS.problems.email, 'newEmail'));
        else emailTop.show(err.status === 429 ? WORDS.problems.tooMany : err.message);
      }
    });
  });

  // ---- Password ----
  const pwTop = notice();
  const current = passwordField({ label: W.currentPassword, name: 'currentPassword', autocomplete: 'current-password' });
  const next = passwordField({ label: W.newPassword, name: 'newPassword', autocomplete: 'new-password', help: PASSWORD_HINT });
  next.input.addEventListener('input', () => {
    const p = passwordProblems(next.input.value, { names: [app.session.person.fullName, app.session.business.name] });
    next.help.textContent = next.input.value && p.length && p[0] !== 'too_short' ? PASSWORD_PROBLEMS[p[0]] : PASSWORD_HINT;
  });
  const savePw = h('button', { type: 'submit', class: 'btn btn-main' }, W.savePassword);
  const pwCancel = h('button', { type: 'button', class: 'btn btn-plain' }, W.cancel);
  const pwForm = h('form', { class: 'form', novalidate: true, hidden: true, dataset: { form: 'password' } },
    current.el, next.el, h('div', { class: 'actions actions-row' }, savePw, pwCancel));
  const changePw = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'change-password' } }, W.changePassword);
  const closePw = () => {
    pwForm.hidden = true; changePw.hidden = false;
    current.input.value = ''; next.input.value = ''; current.setError(''); next.setError('');
    next.help.textContent = PASSWORD_HINT;
  };
  changePw.addEventListener('click', () => { pwForm.hidden = false; changePw.hidden = true; pwTop.hide(); current.input.focus(); });
  pwCancel.addEventListener('click', () => { closePw(); changePw.focus(); });
  pwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    pwTop.hide(); current.setError(''); next.setError('');
    if (!current.input.value) { current.setError(WORDS.problems.required); current.input.focus(); return; }
    const local = passwordProblems(next.input.value, { names: [app.session.person.fullName, app.session.business.name] });
    if (local.length) { next.setError(PASSWORD_PROBLEMS[local[0]]); next.input.focus(); return; }
    await busy(savePw, W.saving, async () => {
      // The old session ends with the change (this device gets a new one): its live stream must not answer for it.
      app.pauseEvents();
      try {
        await api('POST', '/api/me/password', { currentPassword: current.input.value, newPassword: next.input.value });
        closePw();
        pwTop.show(W.passwordSaved, 'ok');
        await app.afterNewCookie();
        drawDevices();
      } catch (err) {
        app.resumeEvents();
        if (quietFail(err)) return;
        if (err.fields?.currentPassword) { current.setError(reasonWords(err.fields.currentPassword)); current.input.value = ''; current.input.focus(); }
        else if (err.fields?.newPassword) { next.setError(reasonWords(err.fields.newPassword)); next.input.focus(); }
        else pwTop.show(err.status === 429 ? WORDS.problems.tooMany : err.message);
      }
    });
  });

  // ---- Signed-in devices ----
  const devTop = notice();
  const devList = h('ul', { class: 'devices', dataset: { block: 'devices' } });
  const othersBtn = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'sign-out-others' } }, W.signOutOthers);
  const othersWarn = h('p', { class: 'field-help warn-strong', hidden: true }, W.othersConfirm);
  const othersYes = h('button', { type: 'button', class: 'btn btn-main', hidden: true, dataset: { action: 'sign-out-others-confirm' } }, W.othersYes);
  const othersNo = h('button', { type: 'button', class: 'btn btn-plain', hidden: true }, W.cancel);
  const showConfirm = (on) => { othersWarn.hidden = !on; othersYes.hidden = !on; othersNo.hidden = !on; othersBtn.hidden = on; };
  othersBtn.addEventListener('click', () => { showConfirm(true); othersYes.focus(); });
  othersNo.addEventListener('click', () => { showConfirm(false); othersBtn.focus(); });
  othersYes.addEventListener('click', async () => {
    devTop.hide();
    await busy(othersYes, W.saving, async () => {
      try {
        await api('DELETE', '/api/me/sessions', {});
        showConfirm(false);
        devTop.show(W.othersDone, 'ok');
        await drawDevices();
      } catch (err) { if (!quietFail(err)) devTop.show(err.message); }
    });
  });

  async function drawDevices() {
    let items;
    try { items = (await api('GET', '/api/me/sessions')).items; } catch (err) { if (!quietFail(err)) devTop.show(err.message); return; }
    const zone = app.session?.business?.timeZone;
    devList.replaceChildren(...items.map((d) => {
      const row = h('li', { class: 'device', dataset: { device: d.current ? 'this' : 'other' } },
        h('span', { class: 'device-text' },
          h('span', { class: 'device-name' }, d.device || '—'),
          h('span', { class: 'device-when' }, d.current ? W.thisDeviceTag : W.lastUsed(at(d.lastActive, zone)))));
      if (!d.current) {
        const out = h('button', { type: 'button', class: 'btn btn-plain', 'aria-label': W.signOutDeviceLabel(d.device || ''), dataset: { action: 'sign-out-device' } }, W.signOutDevice);
        out.addEventListener('click', async () => {
          devTop.hide();
          await busy(out, W.saving, async () => {
            try {
              await api('DELETE', `/api/me/sessions/${encodeURIComponent(d.id)}`, {});
              devTop.show(W.deviceDone, 'ok');
              await drawDevices();
            } catch (err) { if (!quietFail(err)) { devTop.show(err.message); await drawDevices(); } }
          });
        });
        row.append(out);
      }
      return row;
    }));
    const others = items.some((d) => !d.current);
    othersBtn.hidden = !others || !othersYes.hidden;
    if (!others) { showConfirm(false); othersBtn.hidden = true; devList.append(h('li', { class: 'device-none' }, W.noOthers)); }
  }

  // ---- Open another account ----
  const anotherTop = notice();
  const anotherBtn = h('button', { type: 'button', class: 'btn btn-plain', dataset: { action: 'open-another' } }, W.another);
  const anotherWarn = h('p', { class: 'field-help warn-strong', hidden: true }, W.anotherConfirm(s.business.name));
  const anotherYes = h('button', { type: 'button', class: 'btn btn-main', hidden: true, dataset: { action: 'open-another-confirm' } }, W.anotherYes);
  const anotherNo = h('button', { type: 'button', class: 'btn btn-plain', hidden: true }, W.cancel);
  const showAnother = (on) => { anotherWarn.hidden = !on; anotherYes.hidden = !on; anotherNo.hidden = !on; anotherBtn.hidden = on; };
  anotherBtn.addEventListener('click', () => { showAnother(true); anotherYes.focus(); });
  anotherNo.addEventListener('click', () => { showAnother(false); anotherBtn.focus(); });
  anotherYes.addEventListener('click', async () => {
    anotherTop.hide();
    await busy(anotherYes, W.openingAnother, async () => {
      try { await app.openAnotherAccount(); } catch (err) { anotherTop.show(err.message); }
    });
  });

  // A change of time zone (live, from the owner): the times again.
  live = () => { app.onSettings = null; };
  app.onSettings = () => drawDevices();

  main.append(
    h('div', { class: 'page-head' }, h('h1', {}, W.heading), helpLink('your-account-and-password', WORDS.help.link(W.title))),
    h('section', { class: 'card settings-card', dataset: { section: 'details' } }, h('h2', {}, W.details), detailsForm),
    h('section', { class: 'card settings-card', dataset: { section: 'email' } },
      h('h2', {}, W.email), emailNow, emailTop.el, h('div', { class: 'actions actions-row' }, changeEmail), emailForm),
    h('section', { class: 'card settings-card', dataset: { section: 'password' } },
      h('h2', {}, W.password), h('p', {}, W.passwordNow), pwTop.el, h('div', { class: 'actions actions-row' }, changePw), pwForm),
    h('section', { class: 'card settings-card', dataset: { section: 'devices' } },
      h('h2', {}, W.devices), h('p', { class: 'field-help' }, W.devicesHelp), devTop.el, devList,
      othersWarn, h('div', { class: 'actions actions-row' }, othersBtn, othersYes, othersNo)),
    h('section', { class: 'card settings-card', dataset: { section: 'another' } },
      h('h2', {}, W.another), h('p', {}, W.anotherText), anotherTop.el, anotherWarn,
      h('div', { class: 'actions actions-row' }, anotherBtn, anotherYes, anotherNo)));
  await drawDevices();
}

export function dispose() { live?.(); live = null; }
