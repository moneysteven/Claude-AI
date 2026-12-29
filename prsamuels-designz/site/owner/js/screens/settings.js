/* The owner's own login. Passwords go straight from the form to Supabase:
   they are never kept in a variable that outlives the save, stored or logged. */
import { busy, check, clearAsYouType, field, flag } from '../../../assets/js/ui/form.js';
import { account, changePassword, connected, signOutOthers } from '../data.js';
import { esc, head, icon, to, toggle } from '../ui.js';

const LEAST = 10;
const box = (name, label, auto, hint = '') => field(name, label, { type: 'password', hint, attrs: `autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false"` });

export default function settings() {
  const form = `<form class="card-glass stack" novalidate><h2>Change password</h2>${account.email ? `<p class="soft">Signed in as ${esc(account.email)}</p>` : ''}
    <input class="sr-only" type="email" autocomplete="username" value="${esc(account.email)}" readonly tabindex="-1" aria-hidden="true">
    ${box('current', 'Current password', 'current-password')}${box('next', 'New password', 'new-password', `At least ${LEAST} characters`)}${box('again', 'New password again', 'new-password')}
    ${toggle('show', 'Show passwords', false)}
    <p class="error" data-problem role="alert"></p><button class="btn" type="submit">Change password</button></form>`;
  const demo = `<section class="card-glass stack"><h2>Change password</h2><p class="notice"><strong>Demo mode.</strong> There is no password yet. You can change it here once the shop is live. <a href="${to('connect')}">How to connect Supabase</a></p></section>`;
  return {
    html: `${head('Settings')}<div class="editor one">${connected ? form : demo}</div>`,
    mount(root) {
      const f = root.querySelector('form');
      if (!f) return;
      const el = f.elements, boxes = [el.current, el.next, el.again], show = (on) => { el.show.checked = on; boxes.forEach((b) => { b.type = on ? 'text' : 'password'; }); };
      clearAsYouType(f);
      el.show.addEventListener('change', () => show(el.show.checked));
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const wrong = (name, text) => flag(f, name, text).focus();
        f.querySelector('[data-problem]').textContent = '';
        if (!check(f)) return;
        // Read as typed: a space can be part of a password.
        const next = el.next.value;
        if (next.length < LEAST) return wrong('next', `Please use at least ${LEAST} characters.`);
        if (next !== next.trim()) return wrong('next', 'Please remove the space at the start or end.');
        if (new TextEncoder().encode(next).length > 72) return wrong('next', 'That is too long. Please use 72 characters or fewer.');
        if (next === el.current.value) return wrong('next', 'Please choose a password that is different from your current one.');
        if (next !== el.again.value) return wrong('again', 'The two new passwords do not match.');
        busy(f.querySelector('[type=submit]'), f.querySelector('[data-problem]'), async () => {
          show(false); // hidden while it is sent, so the browser can offer to save it
          let others;
          try { others = await changePassword(el.current.value, next); } catch (err) { if (err.field) { wrong(err.field, err.message); return; } throw err; }
          f.reset();
          done(root.querySelector('.editor'), others);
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
