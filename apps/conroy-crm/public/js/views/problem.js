// "Something went wrong" and "You're offline" (UI.md §18). Offline tries again by itself when the connection is back.
import { h, setTitle } from '../dom.js';
import { supportCode, OFFLINE_MESSAGE } from '../api.js';

let onOnline = null;

export function render(root, params = {}, app) {
  const offline = params.kind === 'offline';
  const retry = () => (app?.restart ? app.restart() : location.reload());
  const code = supportCode(params.requestId);
  setTitle(offline ? "You're offline" : 'Something went wrong');
  root.append(h('main', { class: 'page' },
    h('div', { class: 'center' },
      h('div', { class: 'card message', dataset: { screen: offline ? 'offline' : 'problem' } },
        h('div', { class: 'message-icon', 'aria-hidden': 'true' }, offline ? '!' : '?'),
        h('h1', {}, offline ? "You're offline" : 'Something went wrong'),
        h('p', { role: 'status' }, offline ? OFFLINE_MESSAGE : 'Something went wrong on our side. Please try again.'),
        !offline && code ? h('p', {}, 'If it keeps happening, tell your owner this code: ', h('span', { class: 'code' }, code), '.') : null,
        h('div', { class: 'actions' }, h('button', { class: 'btn btn-main', type: 'button', onClick: retry }, 'Try again'))))));
  if (offline) {
    onOnline = () => retry();
    window.addEventListener('online', onOnline, { once: true });
  }
}

export function dispose() {
  if (onOnline) window.removeEventListener('online', onOnline);
  onOnline = null;
}
