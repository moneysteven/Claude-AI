// "We couldn't find that" inside the app (UI.md §18): a screen that does not exist, or a record that is missing or
// not yours (the server answers both the same way).
import { h, setTitle } from '../dom.js';

export function render(root, params, app) {
  const signedIn = !!app?.session;
  setTitle('Not found', app?.session?.business?.name);
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' },
      h('div', { class: 'card message', dataset: { screen: 'not-found' } },
        h('div', { class: 'message-icon', 'aria-hidden': 'true' }, '?'),
        h('h1', {}, "We couldn't find that"),
        h('p', {}, "We couldn't find that. It may have been deleted."),
        h('div', { class: 'actions' },
          h('a', { class: 'btn btn-main', href: signedIn ? '/home' : '/sign-in' }, signedIn ? 'Go to Home' : 'Go to the sign-in page'))))));
}

export function dispose() {}
