/* The owner's own login. Passwords go straight from the form to Supabase:
   they are never kept in a variable that outlives the save, stored or logged. */
import { showPhone } from '../../../assets/js/core/format.js';
import { busy, check, clearAsYouType, field, flag } from '../../../assets/js/ui/form.js';
import { getSettings, known } from '../../../assets/js/core/settings.js';
import { read, write } from '../../../assets/js/core/storage.js';
import { account, backup, bankNow, changePassword, connected, setSpamCheck, signOutOthers, tell, testEmail } from '../data.js';
import { attempt, esc, group, head, icon, to, toast, toggle } from '../ui.js';

const LEAST = 10;
const box = (name, label, auto, hint = '') => field(name, label, { type: 'password', hint, attrs: `autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false"` });

/* The rules for any new password. Returns the problem as [box, words], or null. */
function trouble(el, current) {
  const next = el.next.value; // as typed: a space can be part of a password
  if (next.length < LEAST) return ['next', `Please use at least ${LEAST} characters.`];
  if (next !== next.trim()) return ['next', 'Please remove the space at the start or end.'];
  if (new TextEncoder().encode(next).length > 72) return ['next', 'That is too long. Please use 72 characters or fewer.'];
  if (current && next === current) return ['next', 'Please choose a password that is different from your current one.'];
  return next === el.again.value ? null : ['again', 'The two new passwords do not match.'];
}
const showing = (form, names) => { const el = form.elements, show = (on) => { el.show.checked = on; names.forEach((n) => { el[n].type = on ? 'text' : 'password'; }); }; el.show.addEventListener('change', () => show(el.show.checked)); return show; };

/* The screen a password email leads to. */
export function newPassword(door, save) {
  const form = door(`<h1>Choose a new password</h1><form class="stack" novalidate><input class="sr-only" type="email" autocomplete="username" value="${esc(account.email)}" readonly tabindex="-1" aria-hidden="true">${box('next', 'New password', 'new-password', `At least ${LEAST} characters`)}${box('again', 'New password again', 'new-password')}<div class="ios-list">${toggle('show', 'Show passwords', false)}</div><p class="error" data-problem role="alert"></p><button class="btn" type="submit">Save password</button></form>`,
    async (f) => { const bad = trouble(f.elements); if (bad) { flag(f, ...bad).focus(); return; } show(false); await save(f.elements.next.value); });
  const show = showing(form, ['next', 'again']);
  clearAsYouType(form);
}

/* ---------- Alerts, spam check and backup ---------- */
function extras() {
  const s = getSettings(), can = 'Notification' in window;
  const row = (sign, title, now, path) => `<a class="ios-link" href="${to(path)}"><i class="disc">${icon(sign)}</i><strong>${title}</strong><small>${now}</small>${icon('chevron')}</a>`;
  const { payments: pay } = s, ways = pay.bank !== false && pay.person !== false ? 'Both on' : pay.bank !== false ? 'Bank transfer only' : 'In person only';
  return group('Your shop', `<div class="ios-list">${row('cash', 'Ways to pay', ways, 'website/payment')}${row('bank', 'Bank details', bankNow().accountNumber ? 'Added' : 'Number needed', 'website/payment')}${row('truck', 'Delivery and pickup', `${s.delivery.methods.filter((m) => !m.hidden).length} on`, 'website/delivery')}${row('phone', 'Contact details', esc(showPhone(s.contact.phone)), 'website/contact')}${row('scale', 'Legal pages', known(s.legal.effective) ? 'Dated' : 'Needs a start date', 'website/legal')}${row('clock', 'Pause orders', s.orders.paused ? 'Paused' : 'Off', 'website/orders')}</div>`)
    + group('Order alerts', `<div class="ios-list">${toggle('notify', 'Pop-up on this device', can && read('notify') === true && Notification.permission === 'granted', can ? 'While the dashboard is open in another tab' : 'This browser does not offer pop-ups')}${connected ? `<div class="ios-row"><span><strong>Order emails</strong><small>${s.alerts.email ? 'Order emails are on, even when the dashboard is closed' : 'Off. Set them up once, then send a test to switch them on'}</small></span><button class="btn clear" type="button" data-test>Send a test</button></div>` : ''}</div><p class="error" data-alert-problem role="alert"></p>`)
    + group('Backup', `<div class="ios-list"><div class="ios-row"><span><strong>Download everything</strong><small>Charts, settings, orders and requests</small></span><button class="btn clear" type="button" data-backup>${icon('download')}Download</button></div></div>`, 'Bank details are left out. The file holds customers\' details, so store it somewhere private.')
    + (connected ? group('Extra spam check', `<form class="card-glass stack" data-spam novalidate><p>${s.security.turnstile ? 'On. Customers pass a quick "I am human" check from Cloudflare.' : 'Off. Turn this on only if spam orders become a problem. It needs a free Cloudflare account and a one-time setup.'}</p>${field('sitekey', 'Turnstile site key', { value: s.security.turnstile, required: false, hint: 'The public site key. Leave empty to switch the check off.', attrs: 'class="code" maxlength="80" autocomplete="off" spellcheck="false"' })}<p class="error" data-problem role="alert"></p><button class="btn clear" type="submit">Save</button></form>`) : '');
}
function wire(root, again) {
  const notify = root.querySelector('[name=notify]');
  notify.disabled = !('Notification' in window);
  notify.addEventListener('change', async () => {
    if (!notify.checked) { write('notify', false); tell('start'); tell('done'); return; }
    const ok = await Notification.requestPermission() === 'granted';
    notify.checked = ok; write('notify', ok); if (ok) { tell('start'); tell('done'); }
    toast(ok ? 'Pop-ups are on' : 'Your browser is blocking pop-ups for this site. Allow notifications in its settings.', { long: !ok, bad: !ok });
  });
  root.querySelector('[data-test]')?.addEventListener('click', (e) => busy(e.currentTarget, root.querySelector('[data-alert-problem]'), async () => { await testEmail(); again(); toast('Test email sent. Check your inbox and spam folder.', { long: true }); }).catch(() => {}));
  root.querySelector('[data-backup]').addEventListener('click', (e) => { const b = e.currentTarget; attempt(async () => {
    b.disabled = true;
    try {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(await backup(), null, 2)], { type: 'application/json' })), download: `prsamuels-backup-${new Date().toISOString().slice(0, 10)}.json` });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Backup downloaded');
    } finally { b.disabled = false; }
  }); });
  const spam = root.querySelector('[data-spam]');
  spam?.addEventListener('submit', (e) => { e.preventDefault(); busy(spam.querySelector('[type=submit]'), spam.querySelector('[data-problem]'), async () => { const k = spam.elements.sitekey.value.trim(); await setSpamCheck(k); again(); toast(k ? 'The spam check is on' : 'The spam check is off'); }).catch(() => {}); });
}

export default function settings() {
  const form = `<form class="card-glass stack" novalidate>${account.email ? `<p class="soft">Signed in as ${esc(account.email)}</p>` : ''}
    <input class="sr-only" type="email" autocomplete="username" value="${esc(account.email)}" readonly tabindex="-1" aria-hidden="true">
    ${box('current', 'Current password', 'current-password')}${box('next', 'New password', 'new-password', `At least ${LEAST} characters`)}${box('again', 'New password again', 'new-password')}
    <div class="ios-list">${toggle('show', 'Show passwords', false)}</div>
    <p class="error" data-problem role="alert"></p><button class="btn" type="submit">Change password</button></form>`;
  const demo = `<section class="card-glass stack"><p class="notice"><strong>Demo mode.</strong> There is no password yet.</p></section>`;
  return {
    html: `${head('Settings')}<div class="editor one">${extras()}${group('Password', `<div data-password>${connected ? form : demo}</div>`)}</div>`,
    mount(root, again) {
      wire(root, again);
      const f = root.querySelector('[data-password] form');
      if (!f) return;
      const el = f.elements, show = showing(f, ['current', 'next', 'again']);
      clearAsYouType(f);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const wrong = (name, text) => flag(f, name, text).focus();
        f.querySelector('[data-problem]').textContent = '';
        if (!check(f)) return;
        const bad = trouble(el, el.current.value), next = el.next.value;
        if (bad) return wrong(...bad);
        busy(f.querySelector('[type=submit]'), f.querySelector('[data-problem]'), async () => {
          show(false); // hidden while it is sent, so the browser can offer to save it
          let others;
          try { others = await changePassword(el.current.value, next); } catch (err) { if (err.field) { wrong(err.field, err.message); return; } throw err; }
          f.reset();
          done(root.querySelector('[data-password]'), others);
        }).catch(() => {});
      });
    },
  };
}

function done(place, others) {
  place.innerHTML = `<section class="card-glass stack changed"><h2 tabindex="-1">${icon('check')}Password changed</h2><p>Use your new password the next time you sign in.</p><p data-others role="status"></p><button class="btn clear" type="button" hidden>Sign out other devices</button></section>`;
  const text = place.querySelector('[data-others]'), again = place.querySelector('button');
  const paint = (ok) => { again.hidden = ok; text.textContent = ok ? 'Your other devices have been signed out. You are still signed in here.' : 'Your other devices could not be signed out just now. Check your connection and try again.'; };
  paint(others);
  again.addEventListener('click', async () => { again.disabled = true; paint(await signOutOthers()); again.disabled = false; });
  place.querySelector('h2').focus();
}
