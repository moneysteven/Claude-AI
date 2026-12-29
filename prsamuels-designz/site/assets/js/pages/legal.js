/* The policy pages, also shown in a sheet at checkout (ui/papers.js). Each line that needs something from the owner stays hidden
   until it is filled in under Website > Legal in the dashboard. */
import { esc, money, plural } from '../core/format.js';
import { amount, getSettings, known } from '../core/settings.js';
import { read, remove } from '../core/storage.js';
import { icon } from '../ui/icon.js';
import { calm } from '../ui/motion.js';
import { fold } from '../ui/accordion.js';

export function fillLegal(root = document) {
  const s = getSettings(), l = s.legal, on = (n) => amount(n) > 0;
  const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00`).toLocaleDateString('en-JM', { day: 'numeric', month: 'long', year: 'numeric' }) : d);
  const text = {
    legalName: known(l.legalName), address: known(l.address), cancellation: known(l.cancellation), refunds: known(l.refunds), host: known(l.host),
    effective: known(l.effective) && day(l.effective), updated: day(String(l.version).slice(0, 10)), unpaidDays: on(l.unpaidDays) && plural(Number(l.unpaidDays), 'day'), keepMonths: on(l.keepMonths) && plural(Number(l.keepMonths), 'month'),
  };
  root.querySelectorAll('[data-legal]').forEach((el) => { const v = text[el.dataset.legal]; if (v) { el.textContent = v; const o = el.closest('[data-optional]'); if (o) o.hidden = false; } });
  const when = { whatsapp: s.contact.whatsapp === true, email: s.alerts.email === true, turnstile: !!s.security.turnstile, registered: l.registered === true, 'gct-included': l.gct === 'included', 'gct-extra': l.gct === 'extra', 'gct-none': l.gct === 'none' };
  root.querySelectorAll('[data-when]').forEach((el) => { el.hidden = !when[el.dataset.when]; });
  const fees = root.querySelector('[data-fees]');
  if (fees) fees.innerHTML = s.delivery.methods.filter((m) => !m.hidden).map((m) => { const f = amount(m.fee); return `<div><dt>${icon((m.needs || 'none') === 'none' ? 'pin' : 'truck')}${esc(m.name)}</dt><dd>${f === null ? 'Fee confirmed before you pay' : f ? money(f) : 'Free'}</dd></div>`; }).join('');
  const device = root.querySelector('[data-device]');
  if (device && read('me')) {
    device.innerHTML = '<button class="btn clear" type="button">Forget my details on this device</button>';
    device.firstElementChild.addEventListener('click', () => { remove('me'); device.innerHTML = '<span role="status">Your details were removed from this device.</span>'; });
  }
}

/* The page itself: sections fold on phones, and the contents menu follows along. */
export default function legal() {
  fillLegal();
  const box = document.querySelector('.legal'), all = [...box.querySelectorAll('details.fold')], toc = box.querySelector('.toc'), glow = toc.querySelector('.toc-glow'), links = [...toc.querySelectorAll('a')];
  const wide = matchMedia('(min-width: 1024px)');
  if (!wide.matches) all.slice(1).forEach((d) => { d.open = false; });
  box.classList.add('ready');
  const open = (id, jump) => {
    const d = document.getElementById(id); if (!d) return;
    fold(d, true, jump); d.scrollIntoView({ block: 'start', behavior: jump || calm() ? 'auto' : 'smooth' });
  };
  let now = null, held = 0;
  const mark = (a) => {
    if (!a || a === now) return;
    now = a; links.forEach((x) => { if (x === a) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    glow.style.transform = `translateY(${a.offsetTop}px)`; glow.style.height = `${a.offsetHeight}px`; glow.style.opacity = 1;
  };
  const spy = () => {
    if (!wide.matches || Date.now() < held) return;
    const end = scrollY + innerHeight > document.documentElement.scrollHeight - 4;
    const d = end ? all.at(-1) : all.findLast((x) => x.getBoundingClientRect().top < 190) || all[0];
    mark(links.find((a) => a.hash === `#${d.id}`));
  };
  toc.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); held = Date.now() + 900; mark(a); open(a.hash.slice(1)); history.replaceState(null, '', a.hash); });
  addEventListener('scroll', spy, { passive: true }); addEventListener('resize', () => { now = null; spy(); });
  if (location.hash) open(location.hash.slice(1), true);
  document.fonts.ready.then(() => { now = null; spy(); });
}
