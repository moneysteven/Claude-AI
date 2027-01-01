/* Checks a field shortly after the typing stops: a small spinner, then a tick or
   a short friendly hint underneath. It only ever advises. Typing is never held
   up, and "Continue" still does the real check. */
import { esc, goodPhone, jamaican, phoneKey } from '../core/format.js';
import { flag } from './form.js';
import { icon } from './icon.js';

const PAUSE = 450; // long enough not to comment on every key

/* Everyday slips in the best-known addresses. */
const MAIL = { gmail: 'gmial gmai gamil gmal gmil gnail gmaill gimail gmsil', yahoo: 'yaho yahooo yhoo yahho yaoo', hotmail: 'hotmial hotmal hotmai homail hotmil', outlook: 'outlok outloook otlook', icloud: 'iclod icoud iclould' };
const WELL_KNOWN = Object.keys(MAIL);
export function betterEmail(v) {
  const [, name, host, end] = /^([^@\s]+)@([a-z0-9-]+)\.([a-z.]+)$/i.exec(v) || [];
  if (!host) return '';
  const h = host.toLowerCase(), right = WELL_KNOWN.includes(h) ? h : WELL_KNOWN.find((k) => MAIL[k].split(' ').includes(h));
  const tail = /^(con|cmo|ocm|comm|cm|vom|xom|om)$/i.test(end) ? 'com' : end;
  const next = `${name}@${right || h}.${tail}`;
  return (right && right !== h) || tail !== end ? next : '';
}

/* Returns '' when all is well, or the hint. */
const LOOK = {
  name: (v) => (v.length < 2 ? 'Add your first and last name.' : ''),
  phone: (v) => {
    const d = phoneKey(v);
    if (jamaican(v)) return '';
    if (/^[2-9]\d{6}$/.test(d) && !/^(876|658)/.test(d)) return { area: true };
    if (goodPhone(v)) return 'Please check it: Jamaican numbers start with 876 or 658.'; // allowed, but not ticked
    return d.length < 10 ? 'Keep going: 876-xxx-xxxx' : 'Check the number: 876-xxx-xxxx';
  },
  email: (v) => {
    const better = betterEmail(v);
    if (better) return { better };
    return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v) ? '' : 'Add the full address, like name@example.com';
  },
  address: (v) => (v.length < 8 ? 'Add the street and town too, so it is easy to find.' : ''),
  parish: () => '',
};

const words = (hint) => (hint.area ? '<span>Add your area code</span><button class="chip-add" type="button" data-area="876">Add 876</button>'
  : hint.better ? `<button type="button" data-better="${esc(hint.better)}">Did you mean <b>${esc(hint.better)}</b>?</button>` : hint);

export function liveFields(form, names = Object.keys(LOOK)) {
  const all = names.filter((n) => form.elements[n]).map((n) => {
    const el = form.elements[n], box = el.closest('.field');
    let timer;
    box.insertAdjacentHTML('beforeend', `<span class="live-mark" aria-hidden="true"><i class="spin"></i>${icon('check')}</span><p class="nudge" id="n-${n}" role="status"></p>`);
    el.setAttribute('aria-describedby', `${el.getAttribute('aria-describedby') || ''} n-${n}`.trim());
    const out = box.querySelector('.nudge'), set = (state, html = '') => { box.dataset.live = state; if (out.innerHTML !== html) out.innerHTML = html; };
    const look = (quiet) => {
      const v = el.value.trim();
      if (!v) { set('idle'); return; }
      const hint = LOOK[n](v);
      if (!hint) set('ok', quiet ? '' : '<span class="sr-only">Looks good</span>');
      else set('hint', words(hint));
    };
    const check = () => { clearTimeout(timer); flag(form, n, ''); if (!el.value.trim()) { set('idle'); return; } set('busy'); timer = setTimeout(look, el.tagName === 'SELECT' ? 220 : PAUSE); };
    el.addEventListener('input', check);
    out.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; el.value = b.dataset.better || b.dataset.area + el.value; el.focus(); el.dispatchEvent(new Event('input', { bubbles: true })); });
    el.addEventListener('toolong', () => { clearTimeout(timer); setTimeout(() => { clearTimeout(timer); set('hint', 'That number is too long. Use 10 digits: 876-xxx-xxxx'); }); });
    look(true);
    return () => { clearTimeout(timer); look(true); };
  });
  form.addEventListener('refill', () => all.forEach((fn) => fn()));
}
