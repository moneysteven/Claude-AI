// Live open/closed pill and today's row in the hours table, computed in America/New_York.
// Re-checks on every minute boundary; when the state flips, the dot cross-fades (CSS).
import { getStatus, zonedParts, msUntilNextMinute } from './hours.js';

export function initStatus() {
  const pills = [...document.querySelectorAll('[data-status]')];
  const table = document.querySelector('[data-hours]');
  if (!pills.length && !table) return;

  const update = () => {
    const now = new Date();
    const status = getStatus(now);
    for (const pill of pills) {
      const text = pill.querySelector('[data-status-text]');
      if (text.textContent !== status.label) text.textContent = status.label;
      pill.classList.add('is-known');
      pill.classList.toggle('is-open', status.open);
    }
    if (table) {
      const weekday = zonedParts(now).weekday;
      for (const row of table.querySelectorAll('tr[data-days]')) {
        const today = row.dataset.days.split(',').map(Number).includes(weekday);
        row.classList.toggle('is-today', today);
        if (today) row.setAttribute('aria-current', 'date');
        else row.removeAttribute('aria-current');
      }
    }
    setTimeout(update, msUntilNextMinute(new Date()));
  };

  update();
  // Announce later changes (open -> closed), not the first fill on page load.
  for (const pill of pills) pill.setAttribute('aria-live', 'polite');
}
