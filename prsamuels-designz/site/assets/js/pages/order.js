/* Order placed, and order tracking. Both show the same card. */
import { ORDER_STATUSES, statusLabel, trackOrder } from '../core/orders.js';
import { connected } from '../core/backend.js';
import { code, dial, esc, money } from '../core/format.js';
import { getSettings, known } from '../core/settings.js';
import { onChange } from '../core/storage.js';
import { busy, check, clearAsYouType, field, values } from '../ui/form.js';
import { icon } from '../ui/icon.js';

const $ = (s) => document.querySelector(s);
const day = (d) => new Intl.DateTimeFormat('en-JM', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(d));

function timeline(o) {
  if (o.status === 'cancelled') return `<p class="notice bad">${icon('ban')}<span>This order was cancelled. Call PRSamuels Designz if that is not what you expected.</span></p>`;
  const steps = ORDER_STATUSES.filter((s) => s.id !== 'cancelled'), now = steps.findIndex((s) => s.id === o.status);
  return `<ol class="timeline">${steps.map((s, i) => {
    const when = s.id === 'paid' && o.paidAt ? o.paidAt : o.history.findLast((h) => h.status === s.id)?.at, done = i <= now || (s.id === 'paid' && o.paidAt);
    return `<li class="${done ? 'done' : ''}"${i === now ? ' aria-current="step"' : ''}><i>${done ? icon('check') : ''}</i><span><strong>${esc(statusLabel(s.id, o.delivery))}</strong><small>${done && when ? day(when) : done ? 'Done' : 'Not yet'}</small></span></li>`;
  }).join('')}</ol>`;
}
function bankCard(o) {
  if (['completed', 'cancelled'].includes(o.status) || o.paidAt) return '';
  if (!o.bank) return `<div class="note-card stack"><h2>How to pay</h2><p>${o.status === 'received' ? 'There is nothing to pay yet. Once PRSamuels Designz confirms your order and the total, the bank details appear here.' : 'PRSamuels Designz will send you the payment details.'}</p></div>`;
  const rows = [['Payment name', o.bank.paymentName], ['Bank', o.bank.bank], ['Account type', o.bank.accountType], ['Account number', o.bank.accountNumber], ['Amount', money(o.total)], ['Transfer description', o.reference]];
  return `<div class="note-card stack bank"><h2>Pay by bank transfer</h2><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${/number|description/.test(k) ? code(v) : esc(v)}</dd><button class="btn clear" type="button" data-copy="${esc(v)}" aria-label="Copy ${k.toLowerCase()}">Copy</button></div>`).join('')}</dl>
    <button class="btn" type="button" data-copy="${esc(rows.map((r) => r.join(': ')).join('\n'))}">Copy all transfer details</button><p class="fee">Put your order reference in the transfer description. This page shows when PRSamuels Designz has received your payment.</p></div>`;
}
function reach(o) {
  const { contact } = getSettings(), tel = dial(contact.phone);
  const text = [`Hello PRSamuels Designz, this is about order ${o.reference}.`, ...o.items.map((i) => `${i.qty} x ${i.title}${i.personalization ? ` (${i.personalization})` : ''}`), `Subtotal: ${money(o.subtotal)}`, `Delivery: ${o.delivery.name}`, `Name: ${o.customer.name}`].join('\n'), q = encodeURIComponent(text);
  return `<div class="btn-row">${contact.whatsapp === true ? `<a class="btn clear" href="https://wa.me/${tel.replace('+', '')}?text=${q}" rel="noopener">${icon('message')}Send on WhatsApp</a>` : ''}
    <a class="btn clear" href="tel:${tel}">${icon('phone')}Call</a><a class="btn clear" href="sms:${tel}?&body=${q}">${icon('message')}Text</a><a class="btn clear" href="mailto:${esc(contact.email)}?subject=${encodeURIComponent(`Order ${o.reference}`)}&body=${q}">${icon('mail')}Email</a></div>`;
}
const view = (o) => `
  <div class="split"><div class="stack">
    <div class="note-card stack"><h2>Order ${code(o.reference)}</h2>${timeline(o)}</div>${bankCard(o)}
  </div><div class="note-card stack"><h2>Summary</h2>
    <ul class="review">${o.items.map((i) => `<li><span><strong>${esc(i.title)}</strong><small>${i.qty} x ${money(i.unit)}${i.inside ? `, ${esc(i.inside.join(', '))}` : ''}${i.personalization ? `<br>Personalization: ${esc(i.personalization)}` : ''}</small></span><data>${money(i.qty * i.unit)}</data></li>`).join('')}</ul>
    <dl class="totals"><div><dt>Subtotal</dt><dd>${money(o.subtotal)}</dd></div>${o.extra !== 0 ? `<div><dt>Personalization</dt><dd>${o.extra === null ? 'To be confirmed' : money(o.extra)}</dd></div>` : ''}
      <div><dt>${esc(o.delivery.name)}</dt><dd>${o.delivery.fee === null ? 'To be confirmed' : o.delivery.fee ? money(o.delivery.fee) : 'Free'}</dd></div>
      <div class="grand"><dt>Total</dt><dd>${o.total === null ? 'To be confirmed' : money(o.total)}</dd></div></dl>
    <div class="btn-row"><button class="btn clear" type="button" data-print>${icon('orders')}Print or save</button></div>${reach(o)}</div></div>`;

/* A plain record of the order for the customer to keep: words only, no chart pictures. */
function record(o) {
  const { contact, legal } = getSettings(), row = (k, v) => (v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : ''), tbc = 'To be confirmed';
  document.querySelector('.print-sheet')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="print-sheet"><h1>PRSamuels Designz</h1><h2>Order summary</h2>
    <table>${row('Order reference', o.reference)}${row('Placed', day(o.createdAt))}${row('Status', statusLabel(o.status, o.delivery))}${row('Name', o.customer.name)}${row('Phone', o.customer.phone)}${row('Email', o.customer.email)}${row('Delivery', o.delivery.name)}${row('Deliver to', [o.delivery.address, o.delivery.parish].filter(Boolean).join(', '))}${row('Note', o.delivery.note)}</table>
    <table class="items"><thead><tr><th>Item</th><th>Quantity</th><th>Each</th><th>Total</th></tr></thead><tbody>${o.items.map((i) => `<tr><td>${esc(i.title)}${i.inside ? `<br>${esc(i.inside.join(', '))}` : ''}${i.personalization ? `<br>Personalization: ${esc(i.personalization)}` : ''}</td><td>${i.qty}</td><td>${money(i.unit)}</td><td>${money(i.qty * i.unit)}</td></tr>`).join('')}</tbody></table>
    <table>${row('Subtotal', money(o.subtotal))}${o.extra === 0 ? '' : row('Personalization', o.extra === null ? tbc : money(o.extra))}${row(`${esc(o.delivery.name)} fee`, o.delivery.fee === null ? tbc : o.delivery.fee ? money(o.delivery.fee) : 'Free')}${row('Total', o.total === null ? tbc : money(o.total))}</table>
    <p>${[known(legal.legalName), known(legal.address), contact.phone, contact.email].filter(Boolean).map(esc).join(', ')}</p><p>Terms of sale: ${esc(new URL('terms.html', location.href).href)}</p></div>`);
  window.print();
}

export default function order() {
  const head = $('.page-head'), form = $('[data-track]'), out = $('[data-order]'), q = new URLSearchParams(location.search);
  form.innerHTML = `${field('ref', 'Order reference', { value: q.get('ref') || '', hint: 'On your order page or email, starting with <span class="code">PRS-</span>', attrs: 'class="code" spellcheck="false" autocapitalize="characters" autocomplete="off" maxlength="16"' })}${field('contact', 'Phone or email', { hint: 'The one you used for the order', attrs: 'autocomplete="tel" maxlength="200"' })}<p class="error" data-problem role="alert"></p><button class="btn" type="submit">Track my order</button>`;
  clearAsYouType(form);
  let last = null, seen = '', latest = null;
  const show = (o) => { latest = o; const now = JSON.stringify(o); if (now === seen) return; seen = now; out.innerHTML = view(o); };
  const again = async () => { if (!last || document.hidden) return; const o = await trackOrder(...last).catch(() => null); if (o) show(o); };
  onChange('orders', again); onChange('bank', again);
  document.addEventListener('visibilitychange', again);
  if (connected) setInterval(again, 30000);

  let placed = null;
  try { placed = JSON.parse(sessionStorage.getItem('prs:placed')); } catch { /* nothing to show */ }
  if (placed && placed.reference === q.get('placed')) {
    head.querySelector('h1').textContent = 'Thank you. Your order is in.';
    head.querySelector('p').innerHTML = `Your reference is ${code(placed.reference)}. Keep it safe: you need it, with your phone number, to track your order.`;
    form.hidden = true; last = [placed.reference, placed.customer.phone]; show(placed); again();
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!check(form)) return;
    const v = values(form);
    busy(form.querySelector('.btn'), form.querySelector('[data-problem]'), async () => {
      const o = await trackOrder(v.ref, v.contact);
      if (!o) { out.innerHTML = ''; seen = ''; throw new Error('No order matches that reference and contact. Please check both, or call us.'); }
      last = [v.ref, v.contact]; show(o); out.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }).catch(() => {});
  });
  out.addEventListener('click', async (e) => {
    if (e.target.closest('[data-print]')) { record(latest); return; }
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const was = b.dataset.was ??= b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Not copied'; }
    clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = was; }, 2000);
  });
}
