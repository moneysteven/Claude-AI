/* Custom chart requests and school orders: one form each, sent to the owner. */
import { getGrades, getSubjects } from '../core/catalog.js';
import { placeRequest } from '../core/orders.js';
import { esc } from '../core/format.js';
import { getSettings } from '../core/settings.js';
import { read, write } from '../core/storage.js';
import { busy, check, clearAsYouType, contactFields, field, values } from '../ui/form.js';
import { icon } from '../ui/icon.js';
import { readPhoto, toBlob } from '../ui/photo.js';

export default function request() {
  const form = document.querySelector('[data-request]'), kind = form.dataset.request, me = read('me', {}), q = new URLSearchParams(location.search);
  const grades = getGrades().map((g) => g.name), subjects = [...new Set(getSubjects().map((s) => s.name))];
  form.innerHTML = (kind === 'custom' ? `
    <h2>The chart you need</h2>
    ${field('topic', 'Topic', { value: q.get('topic') || '', attrs: 'maxlength="200"' })}
    <div class="two">${field('grade', 'Grade', { options: grades, required: false })}${field('subject', 'Subject', { options: subjects, required: false })}</div>
    <div class="two">${field('quantity', 'How many?', { type: 'number', value: 1, attrs: 'min="1" max="500" inputmode="numeric"' })}${field('personalization', 'Personalization', { required: false, attrs: 'maxlength="200"', hint: 'A class or teacher\'s name, for example' })}</div>
    ${field('notes', 'Notes', { required: false, area: true, attrs: 'maxlength="1500"' })}
    <div class="field"><label for="f-photo">Reference picture <small>(optional)</small></label><label class="pick glass" for="f-photo">${icon('camera')}<span data-picked>Add a photo or drawing</span></label><input class="sr-only" id="f-photo" type="file" accept="image/*"><small>Only PRSamuels Designz can see it.</small></div>` : `
    <h2>Your school</h2>
    ${field('school', 'School name', { attrs: 'maxlength="160" autocomplete="organization"' })}
    <fieldset class="checks"><legend>Grades</legend>${grades.map((g) => `<label class="chip"><input type="checkbox" data-grade value="${esc(g)}">${esc(g)}</label>`).join('')}</fieldset>
    <div class="two">${field('quantity', 'About how many charts?', { type: 'number', attrs: 'min="1" max="5000" inputmode="numeric"' })}${field('delivery', 'Delivery method', { options: getSettings().delivery.methods.filter((m) => !m.hidden).map((m) => m.name), required: false })}</div>
    ${field('notes', 'Notes', { required: false, area: true, attrs: 'maxlength="1500"' })}`)
    + `<h2>${kind === 'custom' ? 'Your details' : 'Contact person'}</h2>${contactFields(me)}<p class="error" data-problem role="alert"></p><button class="btn" type="submit">Send request</button>`;
  clearAsYouType(form);
  let picture = null;
  form.querySelector('#f-photo')?.addEventListener('change', async (e) => {
    const file = e.target.files[0], says = form.querySelector('[data-picked]'), out = form.querySelector('[data-problem]');
    if (!file) return;
    out.textContent = '';
    try { picture = await toBlob(await readPhoto(file, 1400), 'image/jpeg', .82); says.textContent = `${file.name} added`; } catch (err) { picture = null; out.textContent = err.message; }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!check(form)) return;
    const { name, phone, email, ...details } = values(form);
    if (kind === 'school') details.grades = [...form.querySelectorAll('[data-grade]:checked')].map((x) => x.value).join(', ');
    busy(form.querySelector('[type=submit]'), form.querySelector('[data-problem]'), async () => {
      const r = await placeRequest(kind, { customer: { name, phone, email }, details, picture });
      write('me', { ...me, name, phone, email });
      form.outerHTML = `<div class="note-card stack" data-sent tabindex="-1"><h2>Request received</h2><p>Your reference is <strong>${esc(r.reference)}</strong>. PRSamuels Designz will contact you on ${esc(phone)} ${kind === 'custom' ? 'about your chart and its price' : 'to talk about your order'}.</p><div class="btn-row"><a class="btn" href="shop.html">Shop charts</a></div></div>`;
      document.querySelector('[data-sent]').focus();
    }).catch(() => {});
  });
}
