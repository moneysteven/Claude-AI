/* Custom chart requests and school orders: one form each, sent to the shop. */
import { liveFields } from '../ui/live.js';
import { getGrades, getSubjects, reloadCatalog } from '../core/catalog.js';
import { placeRequest } from '../core/orders.js';
import { code, esc, showPhone } from '../core/format.js';
import { getSettings, paused } from '../core/settings.js';
import { agreement, busy, forgetForm, check, clearAsYouType, contactFields, field, flag, human, keepDetails, rememberMe, saved, sentOnce, signed, values } from '../ui/form.js';
import { icon } from '../ui/icon.js';
import { readPhoto, toBlob } from '../ui/photo.js';

export default function request() {
  const form = document.querySelector('[data-request]'), kind = form.dataset.request, me = saved(), q = new URLSearchParams(location.search), stop = paused();
  if (stop) { form.outerHTML = `<div class="note-card stack"><p>${esc(stop)}</p><div class="btn-row"><a class="btn" href="shop.html">Shop charts</a></div></div>`; return; }
  const grades = getGrades().map((g) => g.name), subjects = [...new Set(getSubjects().map((s) => s.name))];
  form.innerHTML = (kind === 'custom' ? `
    <h2>The chart you need</h2>
    ${field('topic', 'Topic', { value: q.get('topic') || '', attrs: 'maxlength="200"' })}
    <div class="two">${field('grade', 'Grade', { options: grades, required: false })}${field('subject', 'Subject', { options: subjects, required: false })}</div>
    <div class="two">${field('quantity', 'How many?', { type: 'number', value: 1, attrs: 'min="1" max="500" inputmode="numeric"' })}${field('personalization', 'Personalization', { required: false, attrs: 'maxlength="200"', hint: 'A class or teacher\'s name, for example' })}</div>
    ${field('notes', 'Notes', { required: false, area: true, attrs: 'maxlength="1500"' })}
    <div class="field"><label for="f-photo">Reference picture <small>(optional)</small></label><label class="pick glass" for="f-photo">${icon('camera')}<span data-picked>Add a photo or drawing</span></label><input class="sr-only" id="f-photo" type="file" accept="image/*"><small>Only PRSamuels Designz can see it. Send a picture you have the right to use, and please no photos of children.</small></div>` : `
    <h2>Your school</h2>
    ${field('school', 'School name', { attrs: 'maxlength="160" autocomplete="organization"' })}
    <fieldset class="checks"><legend>Grades</legend>${grades.map((g) => `<label class="chip"><input type="checkbox" data-grade value="${esc(g)}">${esc(g)}</label>`).join('')}</fieldset>
    <div class="two">${field('quantity', 'About how many charts?', { type: 'number', attrs: 'min="1" max="5000" inputmode="numeric"' })}${field('delivery', 'Delivery method', { options: getSettings().delivery.methods.filter((m) => !m.hidden).map((m) => m.name), required: false })}</div>
    ${field('notes', 'Notes', { required: false, area: true, attrs: 'maxlength="1500"' })}`)
    + `<h2>${kind === 'custom' ? 'Your details' : 'Contact person'}</h2>${contactFields(me)}${rememberMe()}${agreement()}<p class="error" data-problem role="alert"></p><button class="btn" type="submit">Send request</button>`;
  clearAsYouType(form); forgetForm(form); human(form); liveFields(form);
  let picture = null;
  form.querySelector('#f-photo')?.addEventListener('change', async (e) => {
    const file = e.target.files[0], says = form.querySelector('[data-picked]'), out = form.querySelector('[data-problem]');
    if (!file) return;
    out.textContent = '';
    try { const photo = await readPhoto(file, 1400); picture = null; for (const q of [.82, .6, .4]) { picture = await toBlob(photo, 'image/jpeg', q); if (picture.size < 19e5) break; } says.textContent = `${file.name} added`; } catch (err) { picture = null; out.textContent = err.message; }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!check(form)) return;
    const { name, phone, email, agree, remember, more_info: _, ...details } = values(form);
    if (kind === 'school') details.grades = [...form.querySelectorAll('[data-grade]:checked')].map((x) => x.value).join(', ');
    busy(form.querySelector('[type=submit]'), form.querySelector('[data-problem]'), async () => {
      const content = { customer: { name, phone, email }, details };
      const r = await placeRequest(kind, { ...content, picture }, await signed(form, { kind, ...content, size: picture?.size || 0 }));
      keepDetails(form, { name, phone, email }); sentOnce();
      form.outerHTML = `<div class="note-card stack" data-sent tabindex="-1"><h2>Request received</h2><p>Your reference is ${code(r.reference)}. PRSamuels Designz will contact you on ${esc(showPhone(phone))} ${kind === 'custom' ? 'about your chart and its price' : 'to talk about your order'}.</p>${r.lost ? `<p class="notice">Your picture did not come through. Please text or email it to PRSamuels Designz with your reference.</p>` : ''}<div class="btn-row"><a class="btn" href="shop.html">Shop charts</a></div></div>`;
      document.querySelector('[data-sent]').focus();
    }).catch(async (err) => { if (err.hint === 'terms') { await reloadCatalog(); form.elements.agree.checked = false; flag(form, 'agree', '').focus(); } });
  });
}
