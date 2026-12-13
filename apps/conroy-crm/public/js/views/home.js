// Home, phase 1 (PHASE-1-BRIEF.md §6): a welcome line with the business name, "Your sign-in page" with Copy link (Full
// access only: the session carries the link only for them), and a "Getting started" card that opens the guide. Inside
// the plain shell.
import { h } from '../dom.js';
import { renderShell, helpLink } from '../shell.js';
import { WORDS } from '../../shared/plain-words.js';

const W = WORDS.shell;

export function render(root, params, app) {
  const s = app.session;
  const main = renderShell(root, app, { page: W.home, active: '/home' });
  const first = String(s.person.fullName).trim().split(/\s+/)[0] || s.person.fullName;
  const cards = [];
  if (s.business.signinLink) {
    const url = `${location.origin}/s/${s.business.signinLink}`;
    const status = h('p', { class: 'field-help', role: 'status' });
    const copy = h('button', { type: 'button', class: 'btn btn-plain' }, W.copy);
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = W.copied;
      } catch {
        // No clipboard (an older browser, or permission refused): select the text so it can be copied by hand.
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(linkText);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    });
    const linkText = h('span', { class: 'link-text' }, url);
    cards.push(h('section', { class: 'card home-card', dataset: { card: 'signin-link' } },
      h('h2', {}, W.signinPage),
      h('p', {}, linkText),
      h('p', { class: 'field-help' }, W.signinPageHelp),
      h('div', { class: 'actions' }, copy),
      status));
  }
  cards.push(h('section', { class: 'card home-card', dataset: { card: 'getting-started' } },
    h('h2', {}, W.gettingStarted),
    h('p', {}, W.gettingStartedText),
    h('div', { class: 'actions' }, h('a', { href: '/help#getting-started', class: 'btn btn-plain' }, W.openHelp))));
  main.append(
    h('div', { class: 'page-head' }, h('h1', { class: 'home-welcome' }, W.welcome(first, s.business.name)), helpLink('getting-started', WORDS.help.link(W.gettingStarted))),
    h('div', { class: 'home-grid' }, cards));
}

export function dispose() {}
