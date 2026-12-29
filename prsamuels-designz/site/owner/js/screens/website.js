/* Every word and setting on the website, one short form per topic. */
import { amount, getSettings, known } from '../../../assets/js/core/settings.js';
import { busy, check, clearAsYouType, field, values } from '../../../assets/js/ui/form.js';
import { bankNow, patchSettings, saveBank } from '../data.js';
import { chips, esc, go, head, icon, toast, toggle, uid } from '../ui.js';

const num = (name, label, v, o = {}) => field(name, label, { type: 'number', value: amount(v) ?? '', attrs: 'min="0" max="1000000" inputmode="numeric"', ...o });
const n = (v) => (v === '' || v === undefined ? null : Number(v));
const TABS = {
  home: ['Home page', (s) => { const h = s.content.hero; return field('title', 'Big heading', { value: h.title, attrs: 'maxlength="60"' }) + field('line', 'Line under it', { value: h.line, attrs: 'maxlength="140"' }) + field('second', 'Second message, as people scroll', { value: h.second, attrs: 'maxlength="110"' }) + field('third', 'Third message', { value: h.third, area: true, attrs: 'maxlength="180"' }); },
    (v) => ({ content: { hero: { title: v.title, line: v.line, second: v.second, third: v.third } } })],
  about: ['About', (s) => field('title', 'Heading', { value: s.content.about.title, attrs: 'maxlength="120"' }) + field('text', 'Introduction', { value: s.content.about.text, area: true, attrs: 'maxlength="900"' }) + field('story', 'Your story', { value: known(s.brand.story) || '', required: false, area: true, hint: 'Leave empty and this part stays off the page.', attrs: 'maxlength="3000"' }),
    (v) => ({ content: { about: { title: v.title, text: v.text } }, brand: { story: v.story || null } })],
  faq: ['Questions', (s) => `<ul class="stack" data-faqs>${s.content.faq.map(faqRow).join('')}</ul><button class="btn clear" type="button" data-more>${icon('plus')}Add a question</button>`,
    (v, form) => ({ content: { faq: [...form.querySelectorAll('[data-faqs] > li')].map((li) => ({ q: li.querySelector('input').value.trim(), a: li.querySelector('textarea').value.trim() })).filter((f) => f.q && f.a) } })],
  contact: ['Contact', (s) => field('phone', 'Phone', { type: 'tel', value: s.contact.phone, attrs: 'maxlength="30"' }) + field('email', 'Email', { type: 'email', value: s.contact.email, attrs: 'maxlength="200"' }) + field('tiktok', 'TikTok name', { value: s.contact.tiktok, attrs: 'maxlength="60"' }) + field('hours', 'Business hours', { value: known(s.contact.hours) || '', required: false, attrs: 'maxlength="120"' }) + toggle('whatsapp', 'This number is on WhatsApp', s.contact.whatsapp === true, 'Adds WhatsApp buttons to the website'),
    (v, form) => ({ contact: { phone: v.phone, email: v.email, tiktok: v.tiktok.replace(/^@/, ''), hours: v.hours || null, whatsapp: form.elements.whatsapp.checked } })],
  delivery: ['Delivery', (s) => `<ul class="stack" data-methods-edit>${s.delivery.methods.map(methodRow).join('')}</ul><button class="btn clear" type="button" data-more>${icon('plus')}Add a delivery method</button>${field('pickup', 'Pickup location', { value: known(s.delivery.pickupLocation) || '', required: false, area: true, attrs: 'maxlength="300"' })}${field('window', 'Delivery time', { value: s.delivery.window, hint: 'Shown as: Delivery within ...', attrs: 'maxlength="100"' })}`,
    (v, form) => ({ delivery: { methods: [...form.querySelectorAll('[data-methods-edit] > li')].map((li) => { const g = (k) => li.querySelector(`[data-m=${k}]`); return { id: li.dataset.id, name: g('name').value.trim(), needs: g('needs').value, fee: n(g('fee').value.trim()), hidden: !g('on').checked }; }).filter((m) => m.name), pickupLocation: v.pickup || null, window: v.window } })],
  payment: ['Prices and bank', (s) => { const b = bankNow(); return `<div class="two">${num('chart', 'Standard chart price (JMD)', s.pricing.chart)}${num('personalization', 'Personalization, each chart (JMD)', s.pricing.personalization, { required: false, hint: 'Empty: you confirm it on each order. 0: free.' })}</div><h2>Bank details</h2><p class="soft">Customers see these only after they order and you have added the delivery fee.</p>${field('paymentName', 'Payment name', { value: b.paymentName, attrs: 'maxlength="120" autocomplete="off"' })}<div class="two">${field('bank', 'Bank', { value: b.bank, attrs: 'maxlength="80" autocomplete="off"' })}${field('accountType', 'Account type', { value: b.accountType, attrs: 'maxlength="40" autocomplete="off"' })}</div>${field('accountNumber', 'Account number', { value: b.accountNumber, required: false, attrs: 'class="code" maxlength="40" inputmode="numeric" autocomplete="off"' })}`; },
    async (v) => { await saveBank({ paymentName: v.paymentName, bank: v.bank, accountType: v.accountType, accountNumber: v.accountNumber }); return { pricing: { chart: Number(v.chart), personalization: n(v.personalization) } }; }],
  orders: ['Pause orders', (s) => toggle('paused', 'Pause new orders', s.orders.paused, 'Customers can still look around, but not check out') + field('message', 'Message for customers', { value: s.orders.message, required: false, area: true, hint: 'For example: We are away until Monday. Orders open again then.', attrs: 'maxlength="200"' }),
    (v, form) => ({ orders: { paused: form.elements.paused.checked, message: v.message } })],
};
function faqRow(f = { q: '', a: '' }) { const i = uid(); return `<li class="sub"><div class="field"><label for="q${i}">Question</label><input id="q${i}" value="${esc(f.q)}" maxlength="160"></div><div class="field"><label for="a${i}">Answer</label><textarea id="a${i}" rows="2" maxlength="900">${esc(f.a)}</textarea></div><button class="strip" type="button" data-off>${icon('trash')}Remove</button></li>`; }
function methodRow(m = { id: `m-${uid()}`, name: '', needs: 'parish', fee: null }) { const i = uid(); return `<li class="sub" data-id="${esc(m.id)}"><div class="two"><div class="field"><label for="n${i}">Name</label><input id="n${i}" data-m="name" value="${esc(m.name)}" maxlength="60"></div><div class="field"><label for="f${i}">Fee (JMD)</label><input id="f${i}" data-m="fee" type="number" min="0" max="1000000" inputmode="numeric" value="${amount(m.fee) ?? ''}" placeholder="0 if free"></div></div><div class="field"><label for="d${i}">Ask the customer for</label><select id="d${i}" data-m="needs">${[['parish', 'Their parish'], ['address', 'Their full address'], ['none', 'Nothing, they collect it']].map(([v, t]) => `<option value="${v}"${v === m.needs ? ' selected' : ''}>${t}</option>`).join('')}</select></div><label class="switch"><input type="checkbox" data-m="on"${m.hidden ? '' : ' checked'}><span class="track"></span><span><strong>Offer this method</strong></span></label></li>`; }

export default function website(tab = 'home') {
  const [title, fields, collect] = TABS[tab] || TABS.home;
  let changed = false;
  return {
    html: `${head('Website')}<div class="scroller">${chips('tab', Object.entries(TABS).map(([k, t]) => [k, t[0]]), tab)}</div><form class="editor one" novalidate><section class="card-glass stack"><h2>${title}</h2>${fields(getSettings())}</section><div class="savebar"><p class="error" data-problem role="alert"></p><button class="btn" type="submit">Save changes</button></div></form>`,
    dirty: () => changed,
    mount(root, again) {
      const form = root.querySelector('form');
      clearAsYouType(form);
      root.querySelector('.scroller :checked').closest('label').scrollIntoView({ inline: 'center', block: 'nearest' });
      root.querySelector('.scroller').addEventListener('change', (e) => { const was = e.currentTarget.querySelector(`[value=${tab}]`); go(`website/${e.target.value}`); if (changed) was.checked = true; });
      form.addEventListener('input', () => { changed = true; });
      form.addEventListener('click', (e) => {
        if (e.target.closest('[data-more]')) { const ul = form.querySelector('[data-faqs], [data-methods-edit]'); ul.insertAdjacentHTML('beforeend', ul.matches('[data-faqs]') ? faqRow() : methodRow()); ul.lastElementChild.querySelector('input').focus(); changed = true; }
        if (e.target.closest('[data-off]')) { const li = e.target.closest('li'); li.remove(); changed = true; }
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault(); if (!check(form)) return;
        busy(form.querySelector('[type=submit]'), form.querySelector('[data-problem]'), async () => {
          const bad = [...form.querySelectorAll('[data-m=fee]')].find((x) => x.value && !/^\d+$/.test(x.value));
          if (bad) { bad.focus(); throw new Error('Use whole dollars for fees, for example 500.'); }
          const next = await collect(values(form), form);
          if (next.delivery && !next.delivery.methods.some((m) => !m.hidden)) throw new Error('Keep at least one delivery method on.');
          await patchSettings(next); changed = false; again(); toast('Saved. The website is up to date.');
        }).catch(() => {});
      });
    },
  };
}
