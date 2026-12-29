import { dial, esc } from '../core/format.js';
import { getSettings, known } from '../core/settings.js';
import { icon } from './icon.js';

/* Every word and detail the owner can edit is filled in here, so a change in the
   her own side shows on the next visit without rebuilding anything. */
export function fillSite(root = document) {
  const { contact, brand, content, delivery } = getSettings();
  const tel = dial(contact.phone);
  const links = { tel: `tel:${tel}`, sms: `sms:${tel}`, mail: `mailto:${contact.email}`, tiktok: `https://www.tiktok.com/@${contact.tiktok}`, whatsapp: contact.whatsapp === true ? `https://wa.me/${tel.replace('+', '')}` : '' };
  root.querySelectorAll('[data-link]').forEach((a) => { const to = links[a.dataset.link]; if (to) { a.href = to; a.closest('[data-optional]')?.removeAttribute('hidden'); } });
  const text = { phone: contact.phone, email: contact.email, tiktok: contact.tiktok, 'tiktok-label': `TikTok: ${contact.tiktok}`, 'size-line': content.hero.size, story: known(brand.story), hours: known(contact.hours), window: delivery.window, pickup: known(delivery.pickupLocation), 'about-title': content.about.title, 'about-text': content.about.text };
  root.querySelectorAll('[data-text]').forEach((el) => {
    const v = text[el.dataset.text];
    if (v) { if (el.textContent !== v) el.textContent = v; if (!el.closest('[data-link]')) el.closest('[data-optional]')?.removeAttribute('hidden'); }
  });
  root.querySelectorAll('[data-methods]').forEach((ul) => { ul.innerHTML = delivery.methods.filter((m) => !m.hidden).map((m) => `<li>${esc(m.name)}</li>`).join('') + (ul.dataset.methods || ''); });
  root.querySelectorAll('[data-makes]').forEach((ul) => { ul.innerHTML = content.about.list.map((t) => `<li>${esc(t)}</li>`).join(''); });
  // The details search engines read, kept in step with the settings.
  const facts = root.querySelector('script[type="application/ld+json"]');
  if (facts) facts.textContent = JSON.stringify({ ...JSON.parse(facts.textContent), telephone: tel, email: contact.email, sameAs: [links.tiktok] });
  // Wording that depends on which ways to pay are switched on.
  const { payments } = getSettings(), pay = payments.bank === false ? 'person' : payments.person === false ? 'bank' : 'both';
  root.querySelectorAll('[data-pay]').forEach((el) => { el.hidden = !el.dataset.pay.split(' ').includes(pay); });
  const faq = root.querySelector('[data-faq]');
  if (faq) faq.innerHTML = content.faq.filter((f) => f.q && f.a).map((f, i) => `<details class="fold"${i ? '' : ' open'}><summary>${esc(f.q)}${icon('down')}</summary><p>${esc(f.a)}</p></details>`).join('');
}
