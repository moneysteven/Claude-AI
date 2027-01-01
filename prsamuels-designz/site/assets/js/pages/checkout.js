/* Checkout: three calm steps, then the order request is sent. No online payment. */
import { liveFields } from '../ui/live.js';
import { clearCart, getCart } from '../core/cart.js';
import { bankReady, collects, keepOrder, PAYMENTS, placeOrder, waysToPay } from '../core/orders.js';
import { esc, money, plural, showPhone } from '../core/format.js';
import { amount, gctNote, getSettings, known, paused } from '../core/settings.js';
import { agreement, busy, forgetForm, check, clearAsYouType, contactFields, field, flag, human, keepDetails, rememberMe, saved, sentOnce, signed, values } from '../ui/form.js';
import { arrive } from '../ui/arrive.js';
import { icon } from '../ui/icon.js';
import { calm, curve } from '../ui/motion.js';
import { chartRows, peek } from '../ui/summary.js';

const PARISHES = ['Kingston', 'St. Andrew', 'St. Catherine', 'Clarendon', 'Manchester', 'St. Elizabeth', 'Westmoreland', 'Hanover', 'St. James', 'Trelawny', 'St. Ann', 'St. Mary', 'Portland', 'St. Thomas'];
const STEPS = [['Details', 'user'], ['Delivery', 'truck'], ['Review', 'clip']];
const rows = (cart) => cart.lines.map((l) => ({ id: l.id, title: l.product.title, qty: l.qty, unit: l.unit, note: l.personalization, inside: l.product.inside }));

export default function checkout() {
  const root = document.querySelector('[data-checkout-form]'), cart = getCart(), stop = paused();
  if (!cart.lines.length || stop) {
    root.innerHTML = `<div class="note-card stack"><p>${esc(stop || 'Your cart is empty.')}</p><div class="btn-row"><a class="btn" href="shop.html">Shop charts</a></div></div>`;
    return;
  }
  const off = cart.lines.filter((l) => !l.ok);
  if (off.length) {
    root.innerHTML = `<div class="note-card stack"><p class="gone">${off.length === 1 ? `${esc(off[0].product.title)} can't be ordered right now.` : 'These can\'t be ordered right now:'}</p>${off.length > 1 ? `<ul class="dots">${off.map((l) => `<li>${esc(l.product.title)}</li>`).join('')}</ul>` : ''}<p>Please take ${off.length === 1 ? 'it' : 'them'} out of your cart to continue.</p><div class="btn-row"><a class="btn" href="cart.html">Go to my cart</a></div></div>`;
    return;
  }
  const me = saved(), { delivery } = getSettings(), methods = delivery.methods.filter((m) => !m.hidden && waysToPay(m).length), usual = Math.max(0, methods.findIndex((m) => m.id === me.method));
  if (!methods.length) { root.innerHTML = '<div class="note-card stack"><p>Orders cannot be sent from the website just now. Please call or text PRSamuels Designz.</p><div class="btn-row"><a class="btn" href="contact.html">Contact</a></div></div>'; return; }
  root.innerHTML = `
    <ol class="steps">${STEPS.map(([s, ic]) => `<li><span>${icon(ic)}${icon('check')}</span>${s}</li>`).join('')}</ol>
    ${peek(rows(cart), cart.subtotal)}
    <form class="note-card" novalidate>
      <section class="stack"><h2 tabindex="-1">Your details</h2>${contactFields(me)}${rememberMe()}</section>
      <section class="stack" hidden><h2 tabindex="-1">Delivery and payment</h2>
        <fieldset class="choices"><legend class="sr-only">Delivery method</legend>${methods.map((m, i) => `<label class="choice"><input type="radio" name="method" value="${esc(m.id)}"${i === usual ? ' checked' : ''}><span><strong>${esc(m.name)}</strong><small>${amount(m.fee) === null ? 'Fee confirmed by PRSamuels Designz' : amount(m.fee) ? money(m.fee) : collects(m) ? 'No fee' : 'No delivery fee'}</small></span></label>`).join('')}</fieldset>
        <div data-for="parish address">${field('parish', 'Parish', { options: PARISHES, value: me.parish })}</div>
        <div data-for="address">${field('address', 'Address', { area: true, value: me.address, attrs: 'autocomplete="street-address" maxlength="300"' })}</div>
        <p class="aside-line" data-for="none">${icon('pin')}<span>${known(delivery.pickupLocation) ? `Pick up at: <strong>${esc(delivery.pickupLocation)}</strong>` : 'PRSamuels Designz agrees the time and place with you.'}</span></p>
        <div data-for="none">${field('meet', 'A good time to meet', { required: false, hint: 'For example: weekday afternoons after 3 pm', attrs: 'maxlength="200" autocomplete="off"' })}</div>
        <fieldset class="pay-ways"><legend>How would you like to pay?</legend>${Object.entries(PAYMENTS).map(([id, p]) => `<label class="pay-card" data-way="${id}"><input type="radio" name="payment" value="${id}" aria-describedby="way-${id}"><span class="glass"><i class="disc">${icon(p.icon)}</i><strong>${p.name}</strong><small id="way-${id}"></small><i class="round-tick" aria-hidden="true">${icon('check')}</i></span></label>`).join('')}</fieldset>
        ${field('note', 'Anything we should know?', { required: false, area: true, attrs: 'maxlength="500"' })}
      </section>
      <section class="stack" hidden><h2 tabindex="-1">Review your order</h2><div data-review></div>${agreement()}</section>
      <p class="error" data-problem role="alert"></p>
      <div class="btn-row form-foot"><button class="btn clear" type="button" data-back>Back</button><button class="btn" type="submit"></button></div>
    </form>`;
  const form = root.querySelector('form'), panels = [...form.querySelectorAll('section')], next = form.querySelector('[type=submit]'), back = form.querySelector('[data-back]'), problem = form.querySelector('[data-problem]');
  let at = 0;
  clearAsYouType(form); forgetForm(form); human(form); liveFields(form);
  const method = () => methods.find((m) => m.id === form.elements.method.value);
  const showFor = () => form.querySelectorAll('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(method().needs || 'none'); });
  /* Paying in person goes only with a pickup. A card that does not apply says why;
     one the shop has switched off is not shown at all. */
  function fit() {
    showFor();
    const ways = waysToPay(method()), on = getSettings().payments, person = methods.find((m) => waysToPay(m).includes('person'));
    form.querySelectorAll('[data-way]').forEach((card) => {
      const id = card.dataset.way, ok = ways.includes(id), input = card.querySelector('input');
      card.hidden = on[id] === false || (id === 'person' && !person);
      input.disabled = !ok;
      card.querySelector('small').textContent = id === 'person' ? (ok ? PAYMENTS.person.line : `Choose ${person?.name || 'in-person pickup'} above to pay this way.`) : bankReady() ? PAYMENTS.bank.line : 'PRSamuels Designz sends you the payment details when confirming your order.';
    });
    if (!ways.includes(form.elements.payment.value)) form.elements.payment.value = ways[0];
  }

  function review() {
    const c = getCart(), v = values(form), m = method(), pay = PAYMENTS[v.payment], each = amount(getSettings().pricing.personalization), fee = amount(m.fee);
    const marked = c.lines.filter((l) => l.personalization).reduce((n, l) => n + l.qty, 0), extra = marked ? (each === null ? null : each * marked) : 0;
    form.querySelector('[data-review]').innerHTML = `
      ${chartRows(rows(c))}
      <dl class="totals"><div><dt>Subtotal</dt><dd>${money(c.subtotal)}</dd></div>
        ${marked ? `<div><dt>Personalization</dt><dd>${extra === null ? 'To be confirmed' : money(extra)}</dd></div>` : ''}
        <div><dt>${esc(m.name)}</dt><dd>${fee === null ? 'To be confirmed' : fee ? money(fee) : 'Free'}</dd></div>
        <div class="grand"><dt>${gctNote() ? 'Total before GCT' : 'Total'}</dt><dd>${fee === null || extra === null ? 'Confirmed by PRSamuels Designz' : money(c.subtotal + fee + extra)}</dd></div></dl>
      ${gctNote() ? `<p class="notice">${icon('info')}<span>${gctNote()}</span></p>` : ''}
      <dl class="who"><div><dt>Name</dt><dd>${esc(v.name)}</dd></div><div><dt>Phone</dt><dd>${esc(showPhone(v.phone))}</dd></div>${v.email ? `<div><dt>Email</dt><dd>${esc(v.email)}</dd></div>` : ''}
        ${!collects(m) ? `<div><dt>Deliver to</dt><dd>${esc([m.needs === 'address' && v.address, v.parish].filter(Boolean).join(', '))}</dd></div>` : v.meet ? `<div><dt>Good time to meet</dt><dd>${esc(v.meet)}</dd></div>` : ''}<div><dt>Payment</dt><dd>${pay.name}</dd></div></dl>
      <p class="aside-line">${icon(pay.icon)}<span>${v.payment === 'person' ? 'There is nothing to pay now. PRSamuels Designz confirms your order, prepares it and agrees a time and place to meet. You pay when you collect.' : bankReady() ? 'There is nothing to pay now. Once PRSamuels Designz confirms your order, the bank details appear on your order page. Your charts are prepared after your payment is received.' : 'There is nothing to pay now. PRSamuels Designz will send you the payment details when confirming your order. Your charts are prepared after your payment is received.'}</span></p>`;
    return c;
  }
  function show(n, first) {
    const way = n >= at ? 1 : -1;
    at = n; problem.textContent = '';
    panels.forEach((p, i) => { p.hidden = i !== n; });
    root.querySelector('.steps').style.setProperty('--at', n / (STEPS.length - 1)); root.querySelector('.peek').hidden = n === 2;
    root.querySelectorAll('.steps li').forEach((li, i) => { li.classList.toggle('done', i < n); if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    back.hidden = n === 0; next.textContent = n === 2 ? 'Send order request' : 'Continue';
    if (n === 2) review();
    if (first) return;
    if (!calm()) panels[n].animate([{ opacity: 0, transform: `translateX(${28 * way}px)` }, { opacity: 1, transform: 'none' }], { duration: 480, easing: curve.out });
    panels[n].querySelector('h2').focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'method') fit(); });
  back.addEventListener('click', () => show(at - 1));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (at < 2) { if (check(panels[at])) show(at + 1); return; }
    if (!check(panels[2])) return;
    const v = values(form), c = getCart(), m = method();
    try {
      const order = await busy(next, problem, async () => {
        const content = {
          customer: { name: v.name, phone: v.phone, email: v.email },
          delivery: { method: m.id, payment: v.payment, parish: collects(m) ? '' : v.parish, address: m.needs === 'address' ? v.address : '', meet: collects(m) ? v.meet : '', note: v.note },
          items: c.lines.map((l) => ({ id: l.id, qty: l.qty, personalization: l.personalization })), seen: c.subtotal,
        };
        return placeOrder(content, await signed(form, content));
      });
      if (keepDetails(form, { name: v.name, phone: v.phone, email: v.email, method: m.id, payment: v.payment, parish: v.parish || me.parish, address: v.address || me.address })) keepOrder(order);
      sentOnce();
      const { bank, token, ...summary } = order; // bank details are never kept on the device
      try { sessionStorage.setItem('prs:placed', JSON.stringify(summary)); } catch { /* the tracking form still finds it */ }
      clearCart();
      location.href = `order.html?placed=${order.reference}`;
    } catch (err) {
      if (err.hint === 'price') { const { reloadCatalog } = await import('../core/catalog.js'); await reloadCatalog(); review(); }
      if (err.hint === 'terms') { const { reloadCatalog } = await import('../core/catalog.js'); await reloadCatalog(); form.elements.agree.checked = false; flag(form, 'agree', '').focus(); }
    }
  });
  document.querySelector('[data-count]').textContent = `${plural(cart.lines.reduce((n, l) => n + l.qty, 0), 'item')}.`;
  if (PAYMENTS[me.payment]) form.elements.payment.value = me.payment; // the usual way, when it still applies
  fit(); show(0, true);
  arrive(root.children);
}
