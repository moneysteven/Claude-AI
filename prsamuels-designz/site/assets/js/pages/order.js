/* Order placed, and order tracking. Both show the same card. */
import { bankReady, hasOrders, orderCount, isMine, isPickup, myOrder, myOrders, PAYMENTS, payOf, statusLabel, stepsOf, trackOrder } from '../core/orders.js';
import { connected } from '../core/backend.js';
import { addToCart } from '../core/cart.js';
import { canOrder, getItem } from '../core/catalog.js';
import { code, dial, esc, money, plural, showPhone } from '../core/format.js';
import { gctNote, getSettings, known } from '../core/settings.js';
import { onChange } from '../core/storage.js';
import { busy, canForget, check, clearAsYouType, field, forgetLine, values } from '../ui/form.js';
import { arrive } from '../ui/arrive.js';
import { icon } from '../ui/icon.js';
import { liveFields } from '../ui/live.js';
import { phoneAttrs } from '../ui/phone.js';
import { calm } from '../ui/motion.js';
import { chartRows, mini } from '../ui/summary.js';

const $ = (s) => document.querySelector(s);
const day = (d) => new Intl.DateTimeFormat('en-JM', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(d));

const SIGN = { received: 'send', confirmed: 'check', paid: 'bank', preparing: 'frame', sent: 'truck', completed: 'home' };
const sign = (id, o) => (id === 'sent' && isPickup(o) ? 'pin' : id === 'completed' && payOf(o) === 'person' ? 'cash' : id === 'completed' && isPickup(o) ? 'cart' : SIGN[id]);
/* What is happening at this step, in one line. */
const nowLine = (o) => {
  const person = payOf(o) === 'person';
  return ({
    received: 'PRSamuels Designz is looking at your request.',
    confirmed: person ? 'Your charts are next to be prepared.' : o.paidAt ? 'Your payment is in.' : 'Waiting for your bank transfer.',
    paid: 'Your charts are next to be prepared.', preparing: 'Your charts are being made.',
    sent: isPickup(o) ? (person ? 'Collect your charts and pay when you meet.' : 'Your charts are ready to collect.') : 'Your charts are on the way.', completed: 'Thank you for ordering.',
  })[o.status];
};
/* GCT that is still to be added. Once an order is paid or cancelled there is nothing to add. */
const gctDue = (o) => (o.paidAt || o.status === 'cancelled' ? '' : gctNote());
/* `was`: how many steps were filled the last time, so only new ones animate. */
function timeline(o, was) {
  if (o.status === 'cancelled') return `<p class="notice bad">${icon('ban')}<span>This order was cancelled. Call PRSamuels Designz if that is not what you expected.</span></p>`;
  const steps = stepsOf(o), now = steps.findIndex((s) => s.id === o.status), end = o.status === 'completed';
  return `<ol class="timeline">${steps.map((s, i) => {
    const when = s.id === 'paid' && o.paidAt ? o.paidAt : o.history.findLast((h) => h.status === s.id)?.at, done = i <= now || (s.id === 'paid' && !!o.paidAt), here = i === now;
    return `<li class="${done ? 'done' : ''}${i < now ? ' past' : ''}${i < now && i >= was ? ' fill' : ''}${here && !end ? ' here' : ''}"${here ? ' aria-current="step"' : ''}><i>${icon(sign(s.id, o))}</i><span><strong>${esc(statusLabel(s.id, o))}</strong><small>${done && when ? day(when) : done ? 'Done' : 'Not yet'}</small>${here ? `<small class="now-line">${nowLine(o)}</small>` : ''}</span></li>`;
  }).join('')}</ol>`;
}
/* The meeting the shop has agreed, or the time the customer suggested. */
const meetWords = (m) => [m.date && new Intl.DateTimeFormat('en-JM', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${m.date}T12:00`)), m.time && new Intl.DateTimeFormat('en-JM', { hour: 'numeric', minute: '2-digit' }).format(new Date(`2000-01-01T${m.time}`))].filter(Boolean).join(', ');
function meetCard(o) {
  if (!isPickup(o) || ['completed', 'cancelled'].includes(o.status)) return '';
  const m = o.meeting, set = m && (m.date || m.time || m.place);
  if (!set && payOf(o) !== 'person') return '';
  return `<div class="note-card stack meet"><h2>${set ? 'Your meeting' : 'Meet and pay'}</h2>${set ? `<ul class="points">${meetWords(m) ? `<li>${icon('calendar')}<span><small>When</small><strong>${esc(meetWords(m))}</strong></span></li>` : ''}${m.place ? `<li>${icon('pin')}<span><small>Where</small><strong>${esc(m.place)}</strong></span></li>` : ''}</ul>` : `<p>PRSamuels Designz will agree a time and place with you. It appears here.${o.delivery.meet ? ` You suggested: <strong>${esc(o.delivery.meet)}</strong>` : ''}</p>`}
    ${payOf(o) === 'person' ? `<p class="aside-line">${icon('cash')}<span>${o.total === null ? 'You pay when you collect. The total is confirmed first.' : `Pay <strong>${money(o.total)}</strong> when you collect.`}</span></p>` : ''}</div>`;
}
function bankCard(o) {
  if (payOf(o) === 'person' || ['completed', 'cancelled'].includes(o.status) || o.paidAt) return '';
  if (!o.bank) return `<div class="note-card stack"><h2>How to pay</h2><p>${o.status !== 'received' ? (o.total === null ? 'There is nothing to pay yet. PRSamuels Designz still has to confirm the total.' : 'PRSamuels Designz will send you the payment details.') : bankReady() ? 'There is nothing to pay yet. Once PRSamuels Designz confirms your order and the total, the bank details appear here.' : 'There is nothing to pay yet. PRSamuels Designz will send you the payment details when confirming your order.'}</p></div>`;
  const rows = [['Payment name', o.bank.paymentName], ['Bank', o.bank.bank], ['Account type', o.bank.accountType], ['Account number', o.bank.accountNumber], [gctDue(o) ? 'Amount before GCT' : 'Amount', money(o.total)], ['Transfer description', o.reference]];
  return `<div class="note-card stack bank"><h2>Pay by bank transfer</h2><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${/number|description/.test(k) ? code(v) : esc(v)}</dd><button class="btn clear" type="button" data-copy="${esc(v)}" aria-label="Copy ${k.toLowerCase()}">Copy</button></div>`).join('')}</dl>
    <button class="btn" type="button" data-copy="${esc(rows.map((r) => r.join(': ')).join('\n'))}">Copy all transfer details</button><p class="fee">${gctDue(o) ? `${gctDue(o)} ` : ''}Put your order reference in the transfer description. This page shows when PRSamuels Designz has received your payment.</p></div>`;
}
function reach(o) {
  const { contact } = getSettings(), tel = dial(contact.phone);
  const text = [`Hello PRSamuels Designz, this is about order ${o.reference}.`, ...o.items.map((i) => `${i.qty} x ${i.title}${i.personalization ? ` (${i.personalization})` : ''}`), `Subtotal: ${money(o.subtotal)}`, `Delivery: ${o.delivery.name}`, `Payment: ${PAYMENTS[payOf(o)].name}`, `Name: ${o.customer.name}`].join('\n'), q = encodeURIComponent(text);
  return `<div class="btn-row">${contact.whatsapp === true ? `<a class="btn clear" href="https://wa.me/${tel.replace('+', '')}?text=${q}" rel="noopener">${icon('message')}Send on WhatsApp</a>` : ''}
    <a class="btn clear" href="tel:${tel}">${icon('phone')}Call</a><a class="btn clear" href="sms:${tel}?&body=${q}">${icon('message')}Text</a><a class="btn clear" href="mailto:${esc(contact.email)}?subject=${encodeURIComponent(`Order ${o.reference}`)}&body=${q}">${icon('mail')}Email</a></div>`;
}
const pillCode = (o) => `<button class="ref-pill glass" type="button" data-copy="${esc(o.reference)}" aria-label="Copy your order reference, ${esc(o.reference)}"><small>Reference</small>${code(o.reference)}<span class="copy-sign">${icon('copy')}${icon('check')}</span></button>`;
/* Shown once, straight after the request is sent. */
const nextSteps = (o) => {
  const steps = payOf(o) === 'person' ? [
    ['message', 'We confirm your order', 'PRSamuels Designz checks your request and confirms the total.'],
    ['frame', 'We prepare your charts', 'We agree a time and place to meet, and it appears on this page.'],
    ['cash', 'Meet, collect and pay', 'Pay in person when you collect. There is nothing to pay before then.'],
  ] : [
    ['message', 'We confirm your order', 'PRSamuels Designz checks your request and confirms the total.'],
    ['bank', 'You pay by bank transfer', bankReady() ? `The bank details appear on this page. Use ${o.reference} as the description.` : 'PRSamuels Designz sends you the payment details when confirming.'],
    ['truck', isPickup(o) ? 'We prepare your charts for pickup' : 'We prepare and send your charts', 'We start once your payment is received.'],
  ];
  return `<section class="note-card stack next-card"><h2>What happens next</h2><ol>${steps.map(([ic, t, x]) => `<li><i class="disc">${icon(ic)}</i><span><strong>${t}</strong><small>${esc(x)}</small></span></li>`).join('')}</ol></section>`;
};
const view = (o, was, fresh) => `${fresh ? nextSteps(o) : ''}
  <div class="split order-cards"><div class="stack">
    <div class="note-card stack"><div class="card-top"><h2>${fresh ? 'Progress' : 'Your order'}</h2>${fresh ? '' : pillCode(o)}</div>${timeline(o, was)}</div>${meetCard(o)}${fresh && o.status === 'received' ? '' : bankCard(o)}
  </div><div class="note-card stack"><h2>Summary</h2>
    ${chartRows(o.items.map((i) => ({ ...i, note: i.personalization })))}
    <dl class="totals"><div><dt>Subtotal</dt><dd>${money(o.subtotal)}</dd></div>${o.extra !== 0 ? `<div><dt>Personalization</dt><dd>${o.extra === null ? 'To be confirmed' : money(o.extra)}</dd></div>` : ''}
      <div><dt>${esc(o.delivery.name)}</dt><dd>${o.delivery.fee === null ? 'To be confirmed' : o.delivery.fee ? money(o.delivery.fee) : 'Free'}</dd></div>
      <div class="grand"><dt>${gctDue(o) ? 'Total before GCT' : 'Total'}</dt><dd>${o.total === null ? 'To be confirmed' : money(o.total)}</dd></div>
      <div><dt>Payment</dt><dd>${PAYMENTS[payOf(o)].name}</dd></div></dl>
    ${gctDue(o) ? `<p class="notice">${icon('info')}<span>${gctDue(o)}</span></p>` : ''}
    <div class="btn-row"><button class="btn clear" type="button" data-print>${icon('orders')}Print or save</button>${fresh ? '' : `<button class="btn clear" type="button" data-reorder>${icon('rotate')}Reorder</button>`}</div><p class="notice" data-says role="status" hidden></p>${reach(o)}</div></div>`;

/* A plain record of the order for the customer to keep: words only, no chart pictures. */
function record(o) {
  const { contact, legal } = getSettings(), row = (k, v) => (v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : ''), tbc = 'To be confirmed';
  document.querySelector('.print-sheet')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="print-sheet"><h1>PRSamuels Designz</h1><h2>Order summary</h2>
    <table>${row('Order reference', o.reference)}${row('Placed', day(o.createdAt))}${row('Status', statusLabel(o.status, o))}${row('Name', o.customer.name)}${row('Phone', showPhone(o.customer.phone))}${row('Email', o.customer.email)}${row('Delivery', o.delivery.name)}${row('Deliver to', [o.delivery.address, o.delivery.parish].filter(Boolean).join(', '))}${row('Payment', PAYMENTS[payOf(o)].name)}${row('Meeting', o.meeting && [meetWords(o.meeting), o.meeting.place].filter(Boolean).join(', '))}${row('Note', o.delivery.note)}</table>
    <table class="items"><thead><tr><th>Item</th><th>Quantity</th><th>Each</th><th>Total</th></tr></thead><tbody>${o.items.map((i) => `<tr><td>${esc(i.title)}${i.inside ? `<br>${esc(i.inside.join(', '))}` : ''}${i.personalization ? `<br>Personalization: ${esc(i.personalization)}` : ''}</td><td>${i.qty}</td><td>${money(i.unit)}</td><td>${money(i.qty * i.unit)}</td></tr>`).join('')}</tbody></table>
    <table>${row('Subtotal', money(o.subtotal))}${o.extra === 0 ? '' : row('Personalization', o.extra === null ? tbc : money(o.extra))}${row(`${esc(o.delivery.name)} fee`, o.delivery.fee === null ? tbc : o.delivery.fee ? money(o.delivery.fee) : 'Free')}${row(gctDue(o) ? 'Total before GCT' : 'Total', o.total === null ? tbc : money(o.total))}</table>
    ${gctDue(o) ? `<p>${gctDue(o)}</p>` : ''}
    <p>${[known(legal.legalName), known(legal.address), showPhone(contact.phone), contact.email].filter(Boolean).map(esc).join(', ')}</p><p>Terms of sale: ${esc(new URL('terms.html', location.href).href)}</p></div>`);
  const root = document.documentElement, sheet = document.querySelector('.print-sheet');
  root.classList.add('print-order');
  addEventListener('afterprint', () => { root.classList.remove('print-order'); sheet.remove(); }, { once: true });
  window.print();
}

/* ---------- My orders: every order this device holds a token for ---------- */
const mark = (o) => (o.status === 'cancelled' ? 'ban' : sign(o.status, o));
function card(o) {
  const n = o.items.reduce((t, i) => t + i.qty, 0), steps = stepsOf(o), at = steps.findIndex((s) => s.id === o.status), off = o.status === 'cancelled', link = `order.html?ref=${encodeURIComponent(o.reference)}`;
  return `<li class="note-card mine" data-ref="${esc(o.reference)}"><div class="card-top"><span class="mine-id">${code(o.reference)}<small>${day(o.createdAt)}</small></span><span class="state${off ? ' off' : o.status === 'completed' ? ' end' : ''}">${icon(mark(o))}${esc(statusLabel(o.status, o))}</span></div>
    ${off ? '' : `<div class="meter" aria-hidden="true"><i data-part="${(at + 1) / steps.length}"></i></div>`}
    <div class="mine-body"><span class="stacked">${o.items.slice(0, 3).map((i) => mini(i.id)).join('')}</span><span><strong>${esc(o.items[0]?.title || '')}${o.items.length > 1 ? ` and ${o.items.length - 1} more` : ''}</strong><small>${plural(n, 'item')}, ${PAYMENTS[payOf(o)].name.toLowerCase()}</small></span><data>${o.total === null ? `${money(o.subtotal)}<small>before delivery</small>` : `${money(o.total)}${gctDue(o) ? '<small>before GCT</small>' : ''}`}</data></div>
    <div class="btn-row"><a class="btn clear" href="${link}" aria-label="View order ${esc(o.reference)}">View order</a><button class="btn" type="button" data-again="${esc(o.reference)}" aria-label="Reorder ${esc(o.reference)}">${icon('rotate')}Reorder</button></div><p class="notice" data-says role="status" hidden></p></li>`;
}
/* Puts the same charts back in the cart, at today's prices. */
function reorder(o, says) {
  const gone = [];
  let kept = true;
  o.items.forEach((i) => { const p = getItem(i.id); if (!p || !canOrder(p)) { gone.push(i.title); return; } kept = addToCart(i.id, i.qty, p.personalizable ? i.personalization || '' : '') && kept; });
  if (!gone.length && kept) { location.href = 'cart.html'; return; }
  says.hidden = false;
  says.innerHTML = gone.length === o.items.length ? 'These charts are not available right now. <a href="shop.html">See all charts</a>' : `${gone.length ? `Not available right now: ${esc(gone.join(', '))}. ` : ''}The rest is in your cart. <a href="cart.html">Go to my cart</a>`;
}

export default function order() {
  const head = $('.page-head'), form = $('[data-track]'), out = $('[data-order]'), box = $('[data-mine]'), q = new URLSearchParams(location.search), ref = q.get('ref') || '';
  form.innerHTML = `<h2>Track an order</h2>${field('ref', 'Order reference', { value: ref, hint: 'On your order page or email, starting with <span class="code">PRS-</span>', attrs: 'class="code" spellcheck="false" autocapitalize="characters" autocomplete="off" maxlength="16"' })}${field('phone', 'Phone number', { type: 'tel', hint: 'The one you used for the order', attrs: phoneAttrs })}${field('email', 'Email', { type: 'email', hint: 'The one you used for the order', attrs: 'autocomplete="email" maxlength="200"' })}<button class="swap-link" type="button" data-swap>Use my email instead</button><p class="error" data-problem role="alert"></p><button class="btn" type="submit">Track my order</button>`;
  clearAsYouType(form);
  /* Phone first, with the number pad. An email works just as well. */
  const way = (mail) => { form.querySelector('[data-field=phone]').hidden = mail; form.querySelector('[data-field=email]').hidden = !mail; form.querySelector('[data-swap]').textContent = mail ? 'Use my phone number instead' : 'Use my email instead'; };
  liveFields(form, ['phone', 'email']); way(false);
  form.querySelector('[data-swap]').addEventListener('click', () => { const mail = form.querySelector('[data-field=email]').hidden; way(mail); form.elements[mail ? 'email' : 'phone'].focus(); });
  let look = null, seen = '', latest = null, fresh = false, filled = 0;
  const show = (o) => { latest = o; const now = JSON.stringify(o); if (now === seen) return; const first = !out.querySelector('.order-cards:not([aria-hidden])'); seen = now; out.innerHTML = view(o, calm() ? 99 : filled, fresh); if (first) arrive(out.querySelectorAll('.note-card')); filled = Math.max(0, stepsOf(o).findIndex((s) => s.id === o.status)); };

  /* The list. It asks the shop each time; only references and tokens are on the device. */
  let list = [], drawn = '';
  async function fill() {
    if (!hasOrders()) { box.innerHTML = ''; drawn = ''; return; }
    if (!drawn && !box.querySelector('.sk')) box.innerHTML = window.prsHold.orders(orderCount());
    try { list = await myOrders(); } catch (err) {
      if (!drawn) { box.innerHTML = `<div class="note-card stack"><p>${esc(err.message)}</p><div class="btn-row"><button class="btn clear" type="button" data-retry>Try again</button></div></div>`; }
      return;
    }
    const now = JSON.stringify(list) || '[]';
    if (now === drawn) return;
    const first = !drawn;
    drawn = now;
    box.innerHTML = `${list.length ? `<ul class="mine-list">${list.map(card).join('')}</ul>` : '<p class="soft">The orders from this device are no longer kept by the shop.</p>'}${forgetLine('Your order list is kept on this device only.')}`;
    box.querySelectorAll('[data-part]').forEach((i) => { i.style.transform = `scaleX(${i.dataset.part})`; });
    if (first) arrive(box.querySelectorAll('.mine, .soft, .forget'));
  }
  canForget(box, () => { list = []; drawn = ''; box.querySelector('.mine-list')?.remove(); });
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-retry]')) { fill(); return; }
    const b = e.target.closest('[data-again]'), o = b && list.find((x) => x.reference === b.dataset.again);
    if (o) reorder(o, b.closest('li').querySelector('[data-says]'));
  });
  const again = async () => {
    if (document.hidden) return;
    if (!look) { if (!box.hidden) fill(); return; }
    const o = await look().catch(() => null); if (o) show(o);
  };
  onChange('orders', again); onChange('bank', again); onChange('mine', () => { if (!look && hasOrders()) fill(); });
  document.addEventListener('visibilitychange', again);
  if (connected) setInterval(again, 30000);

  let placed = null;
  try { placed = JSON.parse(sessionStorage.getItem('prs:placed')); } catch { /* nothing to show */ }
  if (placed && placed.reference === q.get('placed')) {
    const mine = isMine(placed.reference);
    head.classList.add('sent-head');
    head.innerHTML = `<div class="tada" aria-hidden="true"><svg viewBox="0 0 96 96"><circle class="tada-ring" cx="48" cy="48" r="40" pathLength="1"/><path class="tada-tick" d="m31 49.500 11.500 11.500L66 37" pathLength="1"/></svg></div><h1>Thank you. Your order request is in.</h1><p class="lede">${mine ? 'Find it any time under <a href="order.html">My orders</a> on this device. Anywhere else, use your reference with your phone number or email.' : 'Keep your reference safe. You need it, with your phone number or email, to track your order.'}</p>${pillCode(placed)}`;
    document.title = 'Order request sent | PRSamuels Designz'; fresh = true;
    form.hidden = true; box.hidden = true; look = mine ? () => myOrder(placed.reference) : () => trackOrder(placed.reference, placed.customer.phone); show(placed); again();
  } else if (ref && isMine(ref)) {
    head.innerHTML = '<a class="back-link" href="order.html">All my orders</a><h1>Your order</h1>';
    form.hidden = true; box.hidden = true;
    if (!out.querySelector('.sk')) out.innerHTML = window.prsHold.order;
    look = () => myOrder(ref);
    look().then((o) => { if (o) show(o); else { out.innerHTML = '<p class="notice">The shop no longer keeps this order.</p>'; look = null; } }, (err) => { out.innerHTML = `<p class="notice">${esc(err.message)}</p>`; });
  } else { if (hasOrders()) { $('[data-lede]').textContent = 'Where each order has reached, straight from the shop.'; form.querySelector('h2').textContent = 'Track another order'; } if (!ref) fill(); }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!check(form)) return;
    const v = values(form); v.contact = form.querySelector('[data-field=email]').hidden ? v.phone : v.email;
    busy(form.querySelector('.btn'), form.querySelector('[data-problem]'), async () => {
      look = null; seen = ''; out.innerHTML = window.prsHold.order;
      const o = await trackOrder(v.ref, v.contact).catch((err) => { out.innerHTML = ''; throw err; });
      if (!o) { out.innerHTML = ''; seen = ''; throw new Error('No order matches that reference and phone number or email. Please check both, or call us.'); }
      look = () => trackOrder(v.ref, v.contact); filled = 0; show(o); out.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }).catch(() => {});
  });
  document.querySelector('#main').addEventListener('click', async (e) => {
    if (e.target.closest('[data-print]')) { record(latest); return; }
    if (e.target.closest('[data-reorder]')) { reorder(latest, out.querySelector('[data-says]')); return; }
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const pill = b.matches('.ref-pill'), text = pill ? b.querySelector('small') : b, was = b.dataset.was ??= text.textContent;
    try { await navigator.clipboard.writeText(b.dataset.copy); text.textContent = 'Copied'; b.classList.add('copied'); } catch { text.textContent = 'Not copied'; }
    clearTimeout(b.timer); b.timer = setTimeout(() => { text.textContent = was; b.classList.remove('copied'); }, 2000);
  });
}
