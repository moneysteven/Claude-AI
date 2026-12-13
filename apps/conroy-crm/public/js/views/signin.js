// Sign in (UI.md §3.1, §3.2). The neutral page (/sign-in) shows no business and no product name: a plain "Sign in"
// heading, the form, "Your accounts on this device", "Open another account" and the small footer "Secured sign-in".
// The branded page (/s/<link>) uses the same form and sends the link with it, under the business's logo (large), name
// and colour from /api/public/brand/<link>, with its logo as the tab icon. Still no product name: the page belongs to
// the business.
import { h, setTitle, setVar } from '../dom.js';
import { api } from '../api.js';
import { textOn, tint } from '../../shared/accent.js';
import { field, textInput, passwordField, notice, busy, looksLikeEmail, maskEmail, noteSentTo } from '../form.js';
import { listAccounts, clearAccounts, initials, colourMark } from '../accounts.js';
import { WORDS } from '../../shared/plain-words.js';

const W = WORDS.signin;

// The business's look on its own sign-in page. → the brand, or null when the link no longer works.
async function publicBrand(link) {
  try {
    return await api('GET', `/api/public/brand/${encodeURIComponent(link)}`, undefined, { quiet: true, passive: true });
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

let iconSet = false;
function setIcon(href) {
  iconSet = href !== 'data:,';
  let el = document.head.querySelector('link[rel="icon"]');
  if (!el) { el = document.createElement('link'); el.rel = 'icon'; document.head.append(el); }
  el.href = href;
  if (href.startsWith('/')) el.type = 'image/png'; else el.removeAttribute('type');
}

export async function render(root, params, app) {
  const branded = !!params.link;
  setTitle(W.title);
  if (!app.session) { setVar('--accent', '#334155'); setVar('--on-accent', '#ffffff'); }
  let brand = null;
  if (branded) {
    brand = await publicBrand(params.link);
    if (!brand) return app.router.show('not-found');
    setVar('--accent', brand.accentColor);
    setVar('--on-accent', brand.onAccent || textOn(brand.accentColor));
    setVar('--brand-tint', tint(brand.accentColor));
    setTitle(W.title, brand.name);
    setIcon(brand.iconUrl || 'data:,');
  }

  const top = notice();
  const email = field({ label: W.email, name: 'email', input: textInput({ type: 'email', autocomplete: 'username', inputmode: 'email', maxlength: '254' }) });
  const password = passwordField({ label: W.password });
  const button = h('button', { type: 'submit', class: 'btn btn-main btn-wide' }, W.button);
  const form = h('form', { class: 'form', novalidate: true, dataset: { form: 'sign-in' } },
    top.el, email.el, password.el,
    h('div', { class: 'actions' }, button),
    h('p', { class: 'form-link' }, h('a', { href: '/reset' }, W.forgot)));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    top.hide();
    email.setError('');
    password.setError('');
    const em = email.input.value.trim();
    const pw = password.input.value;
    let bad = false;
    if (!looksLikeEmail(em)) { email.setError(WORDS.problems.email); bad = true; }
    if (!pw) { password.setError(WORDS.problems.required); bad = true; }
    if (bad) return;
    await busy(button, W.working, async () => {
      try {
        const body = { email: em, password: pw };
        if (branded) body.link = params.link;
        const r = await api('POST', '/api/auth/sign-in', body, { quiet: true });
        password.input.value = '';
        if (r.next === 'verify_email') noteSentTo(maskEmail(em));
        await app.signedIn(r.next === 'verify_email' ? '/sign-up' : '/home');
      } catch (err) {
        password.input.value = '';
        top.show(err.code === 'offline' ? err.message : err.message || W.wrong);
        password.input.focus();
      }
    });
  });

  const logo = !brand ? null : brand.logoUrl
    ? h('img', { class: 'signin-logo', src: brand.logoUrl, alt: '', width: '128', height: '128', dataset: { block: 'signin-logo' } })
    : colourMark(h('span', { class: 'brand-mark brand-mark-xl', 'aria-hidden': 'true', dataset: { block: 'signin-logo' } }, initials(brand.name)), brand.accentColor);
  const parts = brand
    ? [h('div', { class: 'signin-brand' }, logo, h('h1', { class: 'signin-name', dir: 'auto', dataset: { brandName: '' } }, brand.name)), h('p', { class: 'signin-sub' }, W.heading), form]
    : [h('h1', {}, W.heading), form];

  if (!branded) {
    const accounts = listAccounts();
    if (accounts.length) {
      const list = h('ul', { class: 'accounts' }, accounts.map((a) => h('li', {},
        h('a', { href: `/s/${a.link}`, class: 'account-item' },
          a.logoUrl
            ? h('img', { class: 'brand-logo brand-logo-32', src: a.logoUrl, alt: '', width: '32', height: '32' })
            : colourMark(h('span', { class: 'brand-mark brand-mark-sm', 'aria-hidden': 'true' }, initials(a.name)), a.accent),
          h('span', { dir: 'auto' }, a.name)))));
      const clearBtn = h('button', { type: 'button', class: 'btn btn-plain' }, W.clearAccounts);
      const box = h('section', { class: 'accounts-box', dataset: { block: 'accounts' } },
        h('h2', {}, W.accounts), h('p', { class: 'field-help' }, W.accountsHelp), list, clearBtn);
      clearBtn.addEventListener('click', () => {
        clearAccounts();
        box.replaceChildren(h('p', { role: 'status' }, W.accountsCleared));
      });
      parts.push(box);
    }
    parts.push(h('section', { class: 'another' },
      h('a', { href: '/sign-up', class: 'btn btn-plain btn-wide' }, W.another),
      h('p', { class: 'field-help' }, W.anotherHelp)));
  }

  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' },
      h('div', { class: 'card', dataset: { screen: branded ? 'branded-sign-in' : 'sign-in' } }, parts)),
    h('footer', { class: 'small-print' }, W.footer)));
}

// Leaving the branded page: the neutral icon again (a signed-in page draws its own).
export function dispose() {
  const href = document.head.querySelector('link[rel="icon"]')?.getAttribute('href') || '';
  if (iconSet && href.startsWith('/s/')) setIcon('data:,');
  iconSet = false;
}
