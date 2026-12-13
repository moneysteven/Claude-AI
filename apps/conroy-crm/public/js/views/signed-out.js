// The signed-out page (UI.md §3.7): after the idle limit ("You were signed out after 30 minutes without activity, to
// keep Ocean Grill's data safe."), after Sign out, or when the server ended the session. The page content was already
// removed (main.js); "Sign in again" goes to the business's own sign-in page when this page knew it.
import { h, setTitle, setVar } from '../dom.js';
import { WORDS } from '../../shared/plain-words.js';

const W = WORDS.signedOut;

export function render(root, params = {}) {
  setTitle(W.title);
  setVar('--accent', '#334155');
  setVar('--on-accent', '#ffffff');
  const text = params.reason === 'idle' ? W.idle(params.minutes || 30, params.business)
    : params.reason === 'you' ? W.byYou : W.other;
  const target = params.link ? `/s/${params.link}` : '/sign-in';
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' },
      h('div', { class: 'card message', dataset: { screen: 'signed-out', reason: params.reason || 'other' } },
        h('div', { class: 'message-icon', 'aria-hidden': 'true' }, '✓'),
        h('h1', {}, W.heading),
        h('p', { role: 'status' }, text),
        h('div', { class: 'actions' }, h('a', { class: 'btn btn-main', href: target }, W.signIn)))),
    h('footer', { class: 'small-print' }, WORDS.signin.footer)));
}

export function dispose() {}
