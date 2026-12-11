import { render } from 'preact';
import 'virtual:tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import { App } from './app';
import { colours } from './design/tokens';

// Browser chrome colour follows the page colour from the tokens (no hex values in index.html).
for (const [scheme, set] of [
  ['light', colours.light],
  ['dark', colours.dark],
] as const) {
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = set.page;
  meta.media = `(prefers-color-scheme: ${scheme})`;
  document.head.appendChild(meta);
}

// Apply a forced theme (#/…?theme=dark) before the first paint, so nothing flashes or animates from the other theme.
const forced = new URLSearchParams(location.hash.split('?')[1] ?? '').get('theme');
if (forced === 'light' || forced === 'dark') document.documentElement.dataset.theme = forced;

render(<App />, document.getElementById('app')!);
