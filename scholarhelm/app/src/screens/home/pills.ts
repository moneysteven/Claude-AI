// The status pill for something due on a date: Done, Overdue, Today,
// Tomorrow, or the short date ("Fri 18 Dec").
import type { PillTone } from '../../design/bold';
import { t } from '../../lib/i18n';

export function duePill(due: string, today: string, done: boolean): { tone: PillTone; text: string } {
  if (done) return { tone: 'done', text: t('pill.done') };
  if (due < today) return { tone: 'overdue', text: t('pill.overdue') };
  if (due === today) return { tone: 'tomorrow', text: t('pill.today') };
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (due === tomorrow.toISOString().slice(0, 10)) return { tone: 'tomorrow', text: t('pill.tomorrow') };
  const d = new Date(`${due.slice(0, 10)}T12:00:00Z`);
  return { tone: 'date', text: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) };
}
