/* Checkout: three calm steps, then the order is placed. No online payment. */
import { sizeOf } from '../core/catalog.js';
import { clearCart, getCart } from '../core/cart.js';
import { placeOrder } from '../core/orders.js';
import { esc, money, plural } from '../core/format.js';
import { amount, getSettings, known, paused } from '../core/settings.js';
import { read, write } from '../core/storage.js';
import { busy, check, clearAsYouType, contactFields, field, values } from '../ui/form.js';
import { calm, curve } from '../ui/motion.js';

const PARISHES = ['Kingston', 'St. Andrew', 'St. Catherine', 'Clarendon', 'Manchester', 'St. Elizabeth', 'Westmoreland', 'Hanover', 'St. James', 'Trelawny', 'St. Ann', 'St. Mary', 'Portland', 'St. Thomas'];
const STEPS = ['Your details', 'Delivery', 'Review'];

export default function checkout() {
  const root = document.querySelector('[data-checkout-form]'), cart = getCart(), stop = paused();
  if (!cart.lines.length || stop) {
    root.innerHTML = `<div class="note-card stack"><p>${esc(stop || 'Your cart is empty.')}</p><div class="btn-row"><a class="btn" href="shop.html">Shop charts</a></div></div>`;
    return;
  }
  const me = read('me', {}), { delivery } = getSettings(), methods = delivery.methods.filter((m) => !m.hidden);
  root.innerHTML = `
    <ol class="steps">${STEPS.map((s, i) => `<li><span>${i + 1}</span>${s}</li>`).join('')}</ol>
    <form class="note-card" novalidate>
      <section class="stack"><h2 tabindex="-1">Your details</h2>${contactFields(me)}</section>
      <section class="stack" hidden><h2 tabindex="-1">Delivery</h2>
        <fieldset class="choices"><legend class="sr-only">Delivery method</legend>${methods.map((m, i) => `<label class="choice"><input type="radio" name="method" value="${esc(m.id)}"${i ? '' : ' checked'}><span><strong>${esc(m.name)}</strong><small>${amount(m.fee) === null ? 'Fee confirmed by PRSamuels Designz' : amount(m.fee) ? money(m.fee) : 'No delivery fee'}</small></span></label>`).join('')}</fieldset>
        <div data-for="parish address">${field('parish', 'Parish', { options: PARISHES, value: me.parish })}</div>
        <div data-for="address">${field('address', 'Address', { area: true, value: me.address, attrs: 'autocomplete="street-address" maxlength="300"' })}</div>
        <p data-for="none">${known(delivery.pickupLocation) ? `Pick up at: <strong>${esc(delivery.pickupLocation)}</strong>` : 'Pickup details confirmed by PRSamuels Designz.'}</p>
        ${field('note', 'Anything we should know?', { required: false, area: true, attrs: 'maxlength="500"' })}
      </section>
      <section class="stack" hidden><h2 tabindex="-1">Review your order</h2><div data-review></div></section>
      <p class="error" data-problem role="alert"></p>
      <div class="btn-row form-foot"><button class="btn clear" type="button" data-back>Back</button><button class="btn" type="submit"></button></div>
    </form>`;
  const form = root.querySelector('form'), panels = [...form.querySelectorAll('section')], next = form.querySelector('[type=submit]'), back = form.querySelector('[data-back]'), problem = form.querySelector('[data-problem]');
  let at = 0;
  clearAsYouType(form);
  const method = () => methods.find((m) => m.id === form.elements.method.value);
  const fit = () => form.querySelectorAll('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(method().needs || 'none'); });

  function review() {
    const c = getCart(), v = values(form), m = method(), each = amount(getSettings().pricing.personalization), fee = amount(m.fee);
    const marked = c.lines.filter((l) => l.personalization).reduce((n, l) => n + l.qty, 0), extra = marked ? (each === null ? null : each * marked) : 0;
    form.querySelector('[data-review]').innerHTML = `
      <ul class="review">${c.lines.map((l) => `<li><span><strong>${esc(l.product.title)}</strong><small>${l.qty} x ${money(l.unit)}, ${esc(l.product.inside ? l.product.inside.join(', ') : sizeOf(l.product))}${l.personalization ? `<br>Personalization: ${esc(l.personalization)}` : ''}</small></span><data>${money(l.total)}</data></li>`).join('')}</ul>
      <dl class="totals"><div><dt>Subtotal</dt><dd>${money(c.subtotal)}</dd></div>
        ${marked ? `<div><dt>Personalization</dt><dd>${extra === null ? 'To be confirmed' : money(extra)}</dd></div>` : ''}
        <div><dt>${esc(m.name)}</dt><dd>${fee === null ? 'To be confirmed' : fee ? money(fee) : 'Free'}</dd></div>
        <div class="grand"><dt>Total</dt><dd>${fee === null || extra === null ? 'Confirmed by PRSamuels Designz' : money(c.subtotal + fee + extra)}</dd></div></dl>
      <dl class="who"><div><dt>Name</dt><dd>${esc(v.name)}</dd></div><div><dt>Phone</dt><dd>${esc(v.phone)}</dd></div>${v.email ? `<div><dt>Email</dt><dd>${esc(v.email)}</dd></div>` : ''}
        ${m.needs !== 'none' ? `<div><dt>Deliver to</dt><dd>${esc([m.needs === 'address' && v.address, v.parish].filter(Boolean).join(', '))}</dd></div>` : ''}</dl>
      <p class="fee">No payment is taken here. You pay by bank transfer once PRSamuels Designz has confirmed your order.</p>`;
    return c;
  }
  function show(n, first) {
    const way = n >= at ? 1 : -1;
    at = n; problem.textContent = '';
    panels.forEach((p, i) => { p.hidden = i !== n; });
    root.querySelectorAll('.steps li').forEach((li, i) => { li.classList.toggle('done', i < n); if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    back.hidden = n === 0; next.textContent = n === 2 ? 'Place order' : 'Continue';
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
    const v = values(form), c = getCart(), m = method();
    try {
      const order = await busy(next, problem, () => placeOrder({
        customer: { name: v.name, phone: v.phone, email: v.email },
        delivery: { method: m.id, parish: m.needs === 'none' ? '' : v.parish, address: m.needs === 'address' ? v.address : '', note: v.note },
        items: c.lines.map((l) => ({ id: l.id, qty: l.qty, personalization: l.personalization })), seen: c.subtotal,
      }));
      write('me', { name: v.name, phone: v.phone, email: v.email, parish: v.parish, address: v.address });
      sessionStorage.setItem('prs:placed', JSON.stringify(order));
      clearCart();
      location.href = `order.html?placed=${order.reference}`;
    } catch (err) {
      if (err.hint === 'price') { const { reloadCatalog } = await import('../core/catalog.js'); await reloadCatalog(); review(); }
    }
  });
  document.querySelector('[data-count]').textContent = `${plural(cart.lines.reduce((n, l) => n + l.qty, 0), 'item')}.`;
  fit(); show(0, true);
}
