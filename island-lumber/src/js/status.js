// Live status (3.11): plain mono text with a 6 px dot, America/New_York, rechecked every 30 s and
// when the tab regains focus.
import { getStatus } from './hours.js';
import { $$ } from './util.js';

export function initStatus() {
  const els = $$('[data-status]');
  if (!els.length) return;
  const update = () => {
    const s = getStatus(new Date());
    for (const el of els) {
      el.classList.toggle('is-open', s.open);
      const text = el.querySelector('[data-status-text]');
      if (text && text.textContent !== s.label) text.textContent = s.label;
    }
  };
  update();
  setInterval(update, 30_000);
  addEventListener('focus', update);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
}
