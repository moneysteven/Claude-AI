import { waitingDetail, waitingRows } from '../waiting.js';
import { isPickup, ORDER_STATUSES, PAYMENTS, payOf, statusLabel, stepsOf, totalOf } from '../../../assets/js/core/orders.js';
import { money, plural, showPhone } from '../../../assets/js/core/format.js';
import { amount, getSettings, known } from '../../../assets/js/core/settings.js';
import { eraseDetails, findOne, loadEvery, older, removeRecord, S, update } from '../data.js';
import { field, values } from '../../../assets/js/ui/form.js';
import { ask, attempt, chips, code, empty, esc, go, head, icon, personal, reach, tag, to, toast, when } from '../ui.js';

const filter = { q: '', show: 'open', pay: '' };
const isOpen = (o) => !['completed', 'cancelled'].includes(o.status);
const short = (id) => ORDER_STATUSES.find((s) => s.id === id).short;
const count = (o) => o.items.reduce((n, i) => n + i.qty, 0);
const cost = (o) => { const t = totalOf(o); return t === null ? `${money(o.subtotal)} +` : money(t); };

export const orderRow = (o) => `<li><a class="who" href="${to(`orders/${o.reference}`)}"><span><strong>${esc(o.customer.name)}</strong><small>${code(o.reference)}, ${plural(count(o), 'item')}, ${when(o.createdAt)}</small><small class="pay-mark">${icon(PAYMENTS[payOf(o)].icon)}${PAYMENTS[payOf(o)].name}</small></span></a><span class="cost">${cost(o)}</span>${tag(o.status, o.status === 'received' ? 'Needs your confirmation' : o.status === 'completed' && payOf(o) === 'person' ? 'Collected and paid' : short(o.status))}</li>`;

const matches = (o) => {
  const text = `${o.reference} ${o.customer.name} ${showPhone(o.customer.phone)} ${o.customer.phone.replace(/\D/g, '')} ${o.customer.email} ${o.items.map((i) => i.title).join(' ')}`.toLowerCase();
  if (filter.pay && payOf(o) !== filter.pay) return false;
  return filter.q.toLowerCase().split(/\s+/).every((w) => text.includes(w)) && (filter.show === 'all' || (filter.show === 'open' ? isOpen(o) : o.status === filter.show));
};
/* A cell that starts like a formula is made plain text, so a spreadsheet never runs it. */
const cell = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
function csv(list) {
  const rows = [['Reference', 'Placed', 'Status', 'Payment', 'Paid', 'Name', 'Phone', 'Email', 'Delivery', 'Parish', 'Address', 'Suggested time', 'Meeting', 'Charts', 'Subtotal (JMD)', 'Personalization (JMD)', 'Delivery fee (JMD)', 'Total (JMD)', 'Customer note', 'Private note'],
    ...list.map((o) => [o.reference, new Date(o.createdAt).toLocaleString('en-JM'), statusLabel(o.status, o), PAYMENTS[payOf(o)].name, o.paidAt ? new Date(o.paidAt).toLocaleString('en-JM') : '', o.customer.name, showPhone(o.customer.phone), o.customer.email, o.delivery.name, o.delivery.parish, o.delivery.address, o.delivery.meet, o.meeting && [o.meeting.date, o.meeting.time, o.meeting.place].filter(Boolean).join(' '), o.items.map((i) => `${i.qty} x ${i.title}${i.personalization ? ` (${i.personalization})` : ''}`).join('; '), o.subtotal, o.extra, o.delivery.fee, totalOf(o), o.delivery.note, o.ownerNote])];
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv' })), download: `orders-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export default function orders(show) {
  if (show) filter.show = show;
  return {
    live: true,
    html: `${head('Orders', { action: S.orders.length ? `<button class="btn clear" type="button" data-csv>${icon('download')}Export CSV</button>` : '' })}
      ${S.orders.length ? `<div class="finder always"><label class="find">${icon('search')}<input type="search" placeholder="Name, phone, reference or chart" aria-label="Search orders" value="${esc(filter.q)}"></label><select aria-label="Payment method" data-pay>${[['', 'Any payment'], ...Object.entries(PAYMENTS).map(([k, x]) => [k, x.name])].map(([v, t]) => `<option value="${v}"${v === filter.pay ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="scroller" data-tabs></div><ul class="rows card-glass" data-list></ul><p class="none-found soft" hidden>No orders here.</p><p class="foot-act"><button class="btn clear" type="button" data-older hidden>Show older orders</button></p>` : empty('No orders yet', 'When someone orders on the website, it appears here straight away.')}`,
    mount(root) {
      const box = root.querySelector('[data-list]'); if (!box) return;
      const paint = () => { const l = S.orders.filter(matches); box.innerHTML = l.map(orderRow).join(''); box.hidden = !l.length; root.querySelector('.none-found').hidden = !!l.length; };
      const n = (f) => S.orders.filter((o) => (!filter.pay || payOf(o) === filter.pay) && f(o)).length;
      // Finished ones come a page at a time, so they get a number only once all are here.
      const tabs = () => { root.querySelector('[data-tabs]').innerHTML = chips('show', [['open', 'Open', n(isOpen)], ...ORDER_STATUSES.map((s) => [s.id, s.short, S.more.orders && !isOpen({ status: s.id }) ? 0 : n((o) => o.status === s.id)]), ['all', 'All']], filter.show); };
      const more = root.querySelector('[data-older]'), showMore = () => { more.hidden = !S.more.orders; };
      tabs(); showMore();
      more.addEventListener('click', () => attempt(async () => { more.disabled = true; box.insertAdjacentHTML('beforeend', waitingRows()); try { await older('orders'); } finally { more.disabled = false; box.querySelectorAll('.sk').forEach((x) => x.remove()); } if (filter.show === 'open') filter.show = 'all'; tabs(); paint(); showMore(); }));
      root.querySelector('[data-tabs]').addEventListener('change', (e) => { filter.show = e.target.value; paint(); });
      root.querySelector('[data-pay]').addEventListener('change', (e) => { filter.pay = e.target.value; if (filter.pay === 'person' && filter.show === 'paid') filter.show = 'open'; tabs(); paint(); });
      root.querySelector('.find input').addEventListener('input', (e) => { filter.q = e.target.value; paint(); });
      root.querySelector('[data-csv]').addEventListener('click', () => attempt(async () => { if (filter.show !== 'open') await loadEvery('orders'); const l = S.orders.filter(matches); if (l.length) { csv(l); toast(`${plural(l.length, 'order')} exported`); } else toast('No orders to export here'); paint(); tabs(); showMore(); }));
      paint();
    },
  };
}

/* The one main button moves an order to its next step. */
const nextOf = (o) => {
  const steps = stepsOf(o).map((s) => s.id), id = o.status === 'cancelled' ? '' : steps[steps.indexOf(o.status) + 1];
  if (!id) return [];
  return [id, { confirmed: 'Confirm order', paid: 'Mark payment received', preparing: 'Start preparing', sent: isPickup(o) ? 'Mark ready for pickup' : 'Mark as sent', completed: `Mark ${statusLabel('completed', o).toLowerCase()}` }[id]];
};
const TIMES = Array.from({ length: 31 }, (_, i) => { const m = 360 + i * 30, h = Math.floor(m / 60); return [`${String(h).padStart(2, '0')}:${m % 60 ? '30' : '00'}`, `${h % 12 || 12}:${m % 60 ? '30' : '00'} ${h < 12 ? 'am' : 'pm'}`]; });
export function order(ref) {
  const o = S.orders.find((x) => x.reference === ref);
  if (!o) return { html: waitingDetail(ref), mount: (root, again) => findOne('orders', ref).catch(() => false).then((ok) => { if (ok) again(); else { root.innerHTML = head('Order not found', { back: ['orders', 'Orders'] }); root.querySelector('h1').focus({ preventScroll: true }); } }) };
  const [to_, nextLabel] = nextOf(o), person = payOf(o) === 'person', pickup = isPickup(o), total = totalOf(o), marked = o.items.some((i) => i.personalization);
  const each = amount(getSettings().pricing.personalization), guess = each === null ? '' : each * o.items.filter((i) => i.personalization).reduce((n, i) => n + i.qty, 0);
  const plusGct = getSettings().legal.gct === 'extra' && !o.paidAt && isOpen(o); // your prices do not include it
  const hello = `Hello ${o.customer.name.split(' ')[0]}, this is PRSamuels Designz about your order ${o.reference}. ${o.status === 'received' ? '' : `Status: ${statusLabel(o.status, o)}. `}${total === null || o.paidAt ? '' : `Total: ${money(total)}${plusGct ? ', plus GCT' : ''}.`}`.trim();
  return {
    live: true,
    html: `${head(o.reference, { back: ['orders', 'Orders'], sub: `${when(o.createdAt)}`, isCode: true })}
      <section class="card-glass now"><div><small>Status</small><strong>${esc(statusLabel(o.status, o))}</strong><span class="pay-mark">${icon(PAYMENTS[payOf(o)].icon)}${PAYMENTS[payOf(o)].name}</span></div>${to_ ? `<button class="btn" type="button" data-next>${esc(nextLabel)}</button>` : ''}
        <label class="field"><span class="soft">Or move it to</span><select data-status>${[...stepsOf(o), ORDER_STATUSES.at(-1)].map((s) => `<option value="${s.id}"${s.id === o.status ? ' selected' : ''}>${esc(statusLabel(s.id, o))}</option>`).join('')}</select></label></section>
      ${total === null && isOpen(o) ? `<p class="notice">${person ? 'Add the pickup fee (0 if free), then confirm the order, so the customer knows what to pay when you meet.' : 'Add the delivery fee, then confirm the order. The customer sees your bank details only after both.'}</p>` : o.status === 'received' ? `<p class="notice">${person ? 'This customer pays in person. Confirm the order, then agree a time and place to meet.' : 'The customer sees your bank details once you confirm this order.'}</p>` : ''}
      ${plusGct ? `<p class="notice">${icon('info')}<span>Your prices don't include GCT, and neither does this total. Work out the GCT and tell the customer the full amount before they pay.</span></p>` : ''}
      <div class="cols"><div class="stack"><section class="card-glass"><h2>Charts</h2><ul class="review">${o.items.map((i) => `<li><span><strong>${esc(i.title)}</strong><small>${i.qty} x ${money(i.unit)}${i.inside ? `<br>${esc(i.inside.join(', '))}` : ''}${i.personalization ? `<br><b>Personalization: ${esc(i.personalization)}</b>` : ''}</small></span><data>${money(i.qty * i.unit)}</data></li>`).join('')}</ul>
          <form class="money" novalidate><div class="line"><span>Subtotal</span><b>${money(o.subtotal)}</b></div>
          ${marked || o.extra ? `<label class="line"><span>Personalization</span><span class="jmd">JMD $<input name="extra" type="number" min="0" max="1000000" inputmode="numeric" value="${o.extra ?? guess}"></span></label>` : ''}
          <label class="line"><span>${esc(o.delivery.name)} fee</span><span class="jmd">JMD $<input name="fee" type="number" min="0" max="1000000" inputmode="numeric" value="${o.delivery.fee ?? ''}" placeholder="0 if free"></span></label>
          <div class="line grand"><span>${plusGct ? 'Total before GCT' : 'Total'}</span><b data-total>${total === null ? 'Needs the fee' : money(total)}</b></div><p class="error" role="alert"></p><button class="btn clear" type="submit" hidden>Save amounts</button></form></section>
        <section class="card-glass paid"><div><h2>${PAYMENTS[payOf(o)].name}</h2><p class="soft">${o.paidAt ? `Received ${when(o.paidAt)}` : person ? 'The customer pays when you meet.' : 'Not received yet'}</p></div>${person ? '' : `<button class="btn clear" type="button" data-paid>${o.paidAt ? 'Mark as not paid' : 'Mark payment received'}</button>`}</section>
        ${pickup ? `<section class="card-glass"><form class="stack" data-meeting novalidate><h2>Meeting</h2>${o.delivery.meet ? `<p class="aside-line">${icon('clock')}<span>Customer suggested: <strong>${esc(o.delivery.meet)}</strong></span></p>` : ''}<div class="two">${field('mdate', 'Date', { type: 'date', value: o.meeting?.date, required: false })}${field('mtime', 'Time', { options: TIMES, value: o.meeting?.time, required: false })}</div>${field('mplace', 'Place', { value: o.meeting?.place ?? known(getSettings().delivery.pickupLocation) ?? '', required: false, attrs: 'maxlength="300" autocomplete="off"' })}<p class="soft">The customer sees this on their order page.</p><button class="btn clear" type="submit">Save meeting</button></form></section>` : ''}</div>
      <div class="stack"><section class="card-glass stack"><h2>Customer</h2><p><strong>${esc(o.customer.name)}</strong><br>${esc(showPhone(o.customer.phone))}${o.customer.email ? `<br>${esc(o.customer.email)}` : ''}</p>${reach(o.customer, hello)}</section>
        <section class="card-glass stack"><h2>${esc(o.delivery.name)}</h2>${[o.delivery.address, o.delivery.parish].filter(Boolean).length ? `<p>${esc([o.delivery.address, o.delivery.parish].filter(Boolean).join(', '))}</p>` : '<p class="soft">Customer collects in person.</p>'}${o.delivery.note ? `<p><small class="soft">Customer note</small><br>${esc(o.delivery.note)}</p>` : ''}</section>
        <section class="card-glass"><form class="stack" data-note><div class="field float"><label for="note">Private note</label><textarea id="note" rows="3" maxlength="2000" placeholder=" ">${esc(o.ownerNote)}</textarea><small>Only you can see this.</small></div><button class="btn clear" type="submit">Save note</button></form></section>
        <section class="card-glass"><h2>History</h2><ul class="past">${o.history.toReversed().map((h) => `<li><span>${esc(statusLabel(h.status, o))}</span><small>${when(h.at)}</small></li>`).join('')}</ul></section>${personal(o, 'order')}</div></div>`,
    dirty: () => { const n = document.querySelector('#note'); return !!n && (n.value.trim() !== o.ownerNote || document.querySelector('[data-meeting]')?.dataset.changed === '1'); },
    mount(root, again) {
      root.querySelector('[data-erase]')?.addEventListener('click', async () => { if (await ask('Remove personal details?', 'The name, phone, email, address, personalization and notes are removed for good. The charts and amounts stay. This cannot be undone, and the customer can no longer track this order.', 'Remove details')) attempt(async () => { await eraseDetails('orders', ref); again(); toast('Personal details removed'); }); });
      root.querySelector('[data-destroy]').addEventListener('click', async () => { if (await ask(`Delete order ${ref}?`, 'The whole order is removed for good, including the amounts. This cannot be undone.', 'Delete order')) attempt(async () => { await removeRecord('orders', ref); go('orders'); toast('Order deleted'); }); });
      const was = { status: o.status, paidAt: o.paidAt, history: o.history };
      const move = (status) => attempt(async () => {
        if (status === 'cancelled' && !await ask('Cancel this order?', 'The customer will see it as cancelled on the tracking page.', 'Cancel order')) { again(); return; }
        await update('orders', ref, { status, ...(person ? { paidAt: status === 'completed' ? new Date().toISOString() : null } : status === 'paid' && !o.paidAt ? { paidAt: new Date().toISOString() } : {}) });
        again(); toast(`Customer now sees: ${statusLabel(status, o)}`, { undo: async () => { await update('orders', ref, { paidAt: was.paidAt }); const i = S.orders.findIndex((x) => x.reference === ref); S.orders[i] = { ...S.orders[i], history: was.history.slice(0, -1) }; await update('orders', ref, { status: was.status }); again(); } });
      });
      root.querySelector('[data-next]')?.addEventListener('click', () => move(to_));
      root.querySelector('[data-status]').addEventListener('change', (e) => move(e.target.value));
      root.querySelector('[data-paid]')?.addEventListener('click', () => attempt(async () => {
        const early = ['received', 'confirmed'].includes(o.status);
        await update('orders', ref, o.paidAt ? { paidAt: null, ...(o.status === 'paid' ? { status: 'confirmed' } : {}) } : { paidAt: new Date().toISOString(), ...(early ? { status: 'paid' } : {}) });
        again(); toast(o.paidAt ? 'Marked as not paid' : 'Payment marked as received');
      }));
      const meet = root.querySelector('[data-meeting]');
      meet?.addEventListener('input', () => { meet.dataset.changed = '1'; });
      meet?.addEventListener('submit', (e) => {
        e.preventDefault(); const v = values(meet), next = { ...(v.mdate && { date: v.mdate }), ...(v.mtime && { time: v.mtime }), ...(v.mplace && { place: v.mplace }) };
        attempt(async () => { await update('orders', ref, { meeting: Object.keys(next).length ? next : null }); meet.dataset.changed = ''; again(); toast(Object.keys(next).length ? 'Meeting saved. The customer can see it.' : 'Meeting removed'); });
      });
      const cash = root.querySelector('.money'), read = (n) => { const el = cash.elements[n]; return !el ? (n === 'extra' ? o.extra : null) : el.value === '' ? null : Number(el.value); };
      const sum = () => { const f = read('fee'), x = read('extra'); return f === null || x === null ? null : o.subtotal + f + x; };
      if (o.extra === null && guess !== '') cash.querySelector('button').hidden = false;
      cash.addEventListener('input', () => { cash.querySelector('button').hidden = false; cash.querySelector('[data-total]').textContent = sum() === null ? 'Needs the fee' : money(sum()); });
      cash.addEventListener('submit', (e) => {
        e.preventDefault(); const f = read('fee'), x = read('extra');
        if ([f, x].some((v) => v !== null && (!Number.isInteger(v) || v < 0 || v > 1000000))) { cash.querySelector('.error').textContent = 'Use whole dollars, for example 500.'; return; }
        attempt(async () => { await update('orders', ref, { delivery: { ...o.delivery, fee: f }, extra: x }); again(); toast(sum() === null ? 'Saved' : `Saved. Total is ${money(o.subtotal + f + x)}`); });
      });
      root.querySelector('[data-note]').addEventListener('submit', (e) => { e.preventDefault(); attempt(async () => { await update('orders', ref, { ownerNote: root.querySelector('#note').value.trim() }); again(); toast('Note saved'); }); });
    },
  };
}
