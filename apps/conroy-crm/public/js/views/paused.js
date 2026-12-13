// The paused page (UI.md §3.7): "Your account has been paused. Please contact Ocean Grill's owner." No details.
import { h, setTitle, setVar } from '../dom.js';
import { WORDS } from '../../shared/plain-words.js';

const W = WORDS.paused;

export function render(root, params = {}) {
  setTitle(W.title);
  setVar('--accent', '#334155');
  setVar('--on-accent', '#ffffff');
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' },
      h('div', { class: 'card message', dataset: { screen: 'paused' } },
        h('div', { class: 'message-icon', 'aria-hidden': 'true' }, '!'),
        h('h1', {}, W.heading),
        h('p', { role: 'status' }, W.text(params.business)),
        h('div', { class: 'actions' }, h('a', { class: 'btn btn-plain', href: '/sign-in' }, WORDS.signin.title)))),
    h('footer', { class: 'small-print' }, WORDS.signin.footer)));
}

export function dispose() {}
