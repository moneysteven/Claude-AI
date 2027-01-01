/* Every word and setting on the website, one short form per topic. */
import { showPhone } from '../../../assets/js/core/format.js';
import { liveFields } from '../../../assets/js/ui/live.js';
import { phoneAttrs } from '../../../assets/js/ui/phone.js';
import { amount, getSettings, known } from '../../../assets/js/core/settings.js';
import { busy, check, clearAsYouType, field, values } from '../../../assets/js/ui/form.js';
import { collects } from '../../../assets/js/core/orders.js';
import { bankNow, patchSettings, saveBank } from '../data.js';
import { chips, esc, go, group, head, icon, toast, toggle, uid } from '../ui.js';

const num = (name, label, v, o = {}) => field(name, label, { type: 'number', value: amount(v) ?? '', attrs: 'min="0" max="1000000" inputmode="numeric"', ...o });
const opt = (name, label, v, attrs, area = false, hint = '') => field(name, label, { value: known(v) || '', required: false, area, hint, attrs });
const n = (v) => (v === '' || v === undefined ? null : Number(v));
const list = (rows) => `<div class="ios-list">${rows}</div>`;
const someCollect = (methods) => methods.some((m) => !m.hidden && collects(m));
const TABS = {
  home: ['Home page', (s) => { const h = s.content.hero; return field('title', 'Big heading', { value: h.title, attrs: 'maxlength="60"' }) + field('line', 'Line under it', { value: h.line, attrs: 'maxlength="140"' }) + field('second', 'Second message, as people scroll', { value: h.second, attrs: 'maxlength="110"' }) + field('third', 'Third message', { value: h.third, area: true, attrs: 'maxlength="180"' }) + field('endTitle', 'Last message', { value: h.endTitle, attrs: 'maxlength="60"' }) + field('endLine', 'Line under it, before the price', { value: h.endLine, attrs: 'maxlength="90"' }); },
    (v) => ({ content: { hero: { title: v.title, line: v.line, second: v.second, third: v.third, endTitle: v.endTitle, endLine: v.endLine } } })],
  about: ['About', (s) => field('title', 'Heading', { value: s.content.about.title, attrs: 'maxlength="120"' }) + field('text', 'Introduction', { value: s.content.about.text, area: true, attrs: 'maxlength="900"' }) + field('makes', 'What we make', { value: s.content.about.list.join('\n'), area: true, hint: 'One on each line. Say "aligned with PEP and NSC topics", so it never sounds like official Ministry material.', attrs: 'maxlength="600"' }) + field('story', 'Your story', { value: known(s.brand.story) || '', required: false, area: true, hint: 'Leave empty and this part stays off the page.', attrs: 'maxlength="3000"' }),
    (v) => ({ content: { about: { title: v.title, text: v.text, list: v.makes.split('\n').map((t) => t.trim()).filter(Boolean) } }, brand: { story: v.story || null } })],
  faq: ['Questions', (s) => `<ul class="stack" data-faqs>${s.content.faq.map(faqRow).join('')}</ul><button class="btn clear" type="button" data-more>${icon('plus')}Add a question</button>`,
    (v, form) => ({ content: { faq: [...form.querySelectorAll('[data-faqs] > li')].map((li) => ({ q: li.querySelector('input').value.trim(), a: li.querySelector('textarea').value.trim() })).filter((f) => f.q && f.a) } })],
  contact: ['Contact', (s) => field('phone', 'Phone', { type: 'tel', value: showPhone(s.contact.phone), attrs: phoneAttrs }) + field('email', 'Email', { type: 'email', value: s.contact.email, attrs: 'maxlength="200"' }) + field('tiktok', 'TikTok name', { value: s.contact.tiktok, attrs: 'maxlength="60"' }) + field('hours', 'Business hours', { value: known(s.contact.hours) || '', required: false, attrs: 'maxlength="120"' }) + list(toggle('whatsapp', 'This number is on WhatsApp', s.contact.whatsapp === true, 'Adds WhatsApp buttons to the website')),
    (v, form) => ({ contact: { phone: v.phone, email: v.email, tiktok: v.tiktok.replace(/^@/, ''), hours: v.hours || null, whatsapp: form.elements.whatsapp.checked } })],
  delivery: ['Delivery', (s) => `<ul class="stack" data-methods-edit>${s.delivery.methods.map(methodRow).join('')}</ul><button class="btn clear" type="button" data-more>${icon('plus')}Add a delivery method</button>${field('pickup', 'Pickup location', { value: known(s.delivery.pickupLocation) || '', required: false, area: true, attrs: 'maxlength="300"' })}${field('window', 'Delivery time', { value: s.delivery.window, hint: 'Shown as: Delivery within ...', attrs: 'maxlength="100"' })}`,
    (v, form) => ({ delivery: { methods: [...form.querySelectorAll('[data-methods-edit] > li')].map((li) => { const g = (k) => li.querySelector(`[data-m=${k}]`); return { id: li.dataset.id, name: g('name').value.trim(), needs: g('needs').value, fee: n(g('fee').value.trim()), hidden: !g('on').checked }; }).filter((m) => m.name), pickupLocation: v.pickup || null, window: v.window } })],
  payment: ['Payment', (s) => { const b = bankNow(); return group('Ways to pay', list(toggle('payBank', 'Bank transfer', s.payments.bank !== false, 'Customers get your bank details after you confirm the order') + toggle('payPerson', 'Pay in person', s.payments.person !== false, 'Only with a delivery method the customer collects')), 'There is no online payment on the website.')
    + group('Bank details', `<div class="card-glass stack">${b.accountNumber ? '' : `<p class="notice">${icon('info')}<span>Add your account number. Until then, customers are told that you will send the payment details when confirming.</span></p>`}${field('paymentName', 'Payment name', { value: b.paymentName, attrs: 'maxlength="120" autocomplete="off"' })}<div class="two">${field('bank', 'Bank', { value: b.bank, attrs: 'maxlength="80" autocomplete="off"' })}${field('accountType', 'Account type', { value: b.accountType, attrs: 'maxlength="40" autocomplete="off"' })}</div>${field('accountNumber', 'Account number', { value: b.accountNumber, required: false, attrs: 'class="code" maxlength="40" inputmode="numeric" autocomplete="off"' })}</div>`, 'Shown only to a customer paying by bank transfer, on their own order, after you confirm it and the full total is known. They disappear once you mark it paid.')
    + group('Prices', `<div class="card-glass stack"><div class="two">${num('chart', 'Standard chart (JMD)', s.pricing.chart)}${num('personalization', 'Personalization (JMD)', s.pricing.personalization, { required: false, hint: 'For each chart. Empty: you confirm it on each order. 0: free.' })}</div></div>`); },
    async (v, form) => {
      const payments = { bank: form.elements.payBank.checked, person: form.elements.payPerson.checked };
      if (!payments.bank && !payments.person) throw new Error('Keep at least one way to pay on.');
      if (!payments.bank && !someCollect(getSettings().delivery.methods)) throw new Error('Paying in person needs a pickup method. Switch one on under Delivery first.');
      await saveBank({ paymentName: v.paymentName, bank: v.bank, accountType: v.accountType, accountNumber: v.accountNumber });
      return { payments, pricing: { chart: Number(v.chart), personalization: n(v.personalization) } };
    }],
  legal: ['Legal', (s) => { const l = s.legal, yes = l.registered === true ? 'yes' : l.registered === false ? 'no' : ''; return `<p class="soft">Your legal pages use these. Anything left empty stays off the page. Ask a Jamaican attorney to read the pages before you open.</p>`
    + opt('legalName', 'Your legal name', l.legalName, 'maxlength="140"') + opt('address', 'Business address', l.address, 'maxlength="300"') + `<div class="two">${field('registered', 'Is the business name registered?', { options: [['yes', 'Yes'], ['no', 'No']], value: yes, required: false })}${field('effective', 'Policies start on', { type: 'date', value: known(l.effective) || '', required: false })}</div>`
    + opt('cancellation', 'Cancellation rules', l.cancellation, 'maxlength="1500"', true, 'For example, until when a customer can cancel and what happens to money already paid.') + opt('refunds', 'Returns and refunds for standard charts', l.refunds, 'maxlength="1500"', true, 'Only for a change of mind. Faulty charts can always be repaired, replaced or refunded: that is the law, and the page already says so.')
    + `<div class="two">${num('unpaidDays', 'Hold unpaid orders for (days)', l.unpaidDays, { required: false })}${num('keepMonths', 'Keep finished orders for (months)', l.keepMonths, { required: false })}</div>` + list(toggle('autoErase', 'Remove old personal details for me', l.autoErase === true, 'After that many months, names, contacts and addresses are removed when you open the dashboard'))
    + `<div class="two">${field('gct', 'Do your prices include GCT?', { options: [['included', 'Yes, included'], ['extra', 'No, it is added'], ['none', 'I do not charge GCT']], value: known(l.gct) || '', required: false })}${opt('host', 'Company that hosts the website', l.host, 'maxlength="80"')}</div>`; },
    (v, form) => {
      const months = n(v.keepMonths);
      if (form.elements.autoErase.checked && !months) throw new Error('Say how many months to keep finished orders first.');
      return { legal: { legalName: v.legalName || null, address: v.address || null, registered: v.registered ? v.registered === 'yes' : null, effective: v.effective || null, cancellation: v.cancellation || null, refunds: v.refunds || null, unpaidDays: n(v.unpaidDays) || null, keepMonths: months || null, gct: v.gct || null, host: v.host || null, autoErase: form.elements.autoErase.checked, version: new Date().toISOString().slice(0, 16) } };
    }],
  orders: ['Pause orders', (s) => list(toggle('paused', 'Pause new orders and requests', s.orders.paused, 'Customers can still look around, but not order or send requests')) + field('message', 'Message for customers', { value: s.orders.message, required: false, area: true, hint: 'For example: We are away until Monday. Orders open again then.', attrs: 'maxlength="200"' }),
    (v, form) => ({ orders: { paused: form.elements.paused.checked, message: v.message } })],
};
function faqRow(f = { q: '', a: '' }) { const i = uid(); return `<li class="sub"><div class="field float"><label for="q${i}">Question</label><input id="q${i}" placeholder=" " value="${esc(f.q)}" maxlength="160"></div><div class="field float"><label for="a${i}">Answer</label><textarea id="a${i}" placeholder=" " rows="2" maxlength="900">${esc(f.a)}</textarea></div><button class="strip" type="button" data-off>${icon('trash')}Remove</button></li>`; }
function methodRow(m = { id: `m-${uid()}`, name: '', needs: 'parish', fee: null }) { const i = uid(); return `<li class="sub" data-id="${esc(m.id)}"><div class="two"><div class="field float"><label for="n${i}">Name</label><input id="n${i}" data-m="name" placeholder=" " value="${esc(m.name)}" maxlength="60"></div><div class="field float"><label for="f${i}">Fee (JMD)</label><input id="f${i}" data-m="fee" type="number" min="0" max="1000000" inputmode="numeric" value="${amount(m.fee) ?? ''}" placeholder="0 if free"></div></div><div class="field float"><label for="d${i}">Ask the customer for</label><select id="d${i}" data-m="needs">${[['parish', 'Their parish'], ['address', 'Their full address'], ['none', 'Nothing, they collect it']].map(([v, t]) => `<option value="${v}"${v === m.needs ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="ios-list"><label class="switch"><span><strong>Offer this method</strong></span><input type="checkbox" role="switch" data-m="on"${m.hidden ? '' : ' checked'}><span class="track" aria-hidden="true"></span></label></div></li>`; }

export default function website(tab = 'home') {
  const [title, fields, collect] = TABS[tab] || TABS.home;
  let changed = false;
  const inside = fields(getSettings());
  return {
    html: `${head('Website')}<div class="scroller">${chips('tab', Object.entries(TABS).map(([k, t]) => [k, t[0]]), tab)}</div><form class="editor one" novalidate>${inside.startsWith('<section') ? inside : group(title, `<div class="card-glass stack">${inside}</div>`)}<div class="savebar"><p class="error" data-problem role="alert"></p><button class="btn" type="submit">Save changes</button></div></form>`,
    dirty: () => changed,
    mount(root, again) {
      const form = root.querySelector('form');
      clearAsYouType(form);
      if (tab === 'contact') liveFields(form, ['phone']);
      root.querySelector('.scroller :checked')?.closest('label').scrollIntoView({ inline: 'center', block: 'nearest' });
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
          if (next.delivery && getSettings().payments.bank === false && !someCollect(next.delivery.methods)) throw new Error('Bank transfer is switched off, so keep a pickup method on, or customers cannot order.');
          await patchSettings(next); changed = false; again(); toast('Saved. The website is up to date.');
        }).catch(() => {});
      });
    },
  };
}
