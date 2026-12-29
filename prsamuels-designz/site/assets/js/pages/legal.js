/* The policy pages. Each line that needs something from the owner stays hidden
   until it is filled in under Website > Legal in the dashboard. */
import { esc, money, plural } from '../core/format.js';
import { amount, getSettings, known } from '../core/settings.js';
import { read, remove } from '../core/storage.js';

export default function legal() {
  const s = getSettings(), l = s.legal, on = (n) => amount(n) > 0;
  const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00`).toLocaleDateString('en-JM', { day: 'numeric', month: 'long', year: 'numeric' }) : d);
  const text = {
    legalName: known(l.legalName), address: known(l.address), cancellation: known(l.cancellation), refunds: known(l.refunds), host: known(l.host),
    effective: known(l.effective) && day(l.effective), unpaidDays: on(l.unpaidDays) && plural(Number(l.unpaidDays), 'day'), keepMonths: on(l.keepMonths) && plural(Number(l.keepMonths), 'month'),
  };
  document.querySelectorAll('[data-legal]').forEach((el) => { const v = text[el.dataset.legal]; if (v) { el.textContent = v; el.closest('[data-optional]').hidden = false; } });
  const when = { whatsapp: s.contact.whatsapp === true, email: s.alerts.email === true, turnstile: !!s.security.turnstile, registered: l.registered === true, 'gct-included': l.gct === 'included', 'gct-extra': l.gct === 'extra', 'gct-none': l.gct === 'none' };
  document.querySelectorAll('[data-when]').forEach((el) => { el.hidden = !when[el.dataset.when]; });
  const fees = document.querySelector('[data-fees]');
  if (fees) fees.innerHTML = s.delivery.methods.filter((m) => !m.hidden).map((m) => { const f = amount(m.fee); return `<div><dt>${esc(m.name)}</dt><dd>${f === null ? 'Fee confirmed before you pay' : f ? money(f) : 'Free'}</dd></div>`; }).join('');
  const device = document.querySelector('[data-device]');
  if (device && read('me')) {
    device.innerHTML = '<button class="btn clear" type="button">Forget my details on this device</button>';
    device.firstElementChild.addEventListener('click', () => { remove('me'); device.innerHTML = '<span role="status">Your details were removed from this device.</span>'; });
  }
}
