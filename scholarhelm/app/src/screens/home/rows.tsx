// Plain rows for the home screens (V12 brief: rows, not boxes; colour
// means status only). A row is one line of text, grey meta underneath,
// an optional status dot and a quiet chevron when it opens something.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { t } from '../../lib/i18n';

export type Status = 'red' | 'orange' | 'green' | null;
const DOT: Record<Exclude<Status, null>, string> = { red: 'bg-dot-red', orange: 'bg-dot-orange', green: 'bg-dot-green' };

export function Row({ to, status = null, title, detail, trailing }:
  { to?: string; status?: Status; title: ReactNode; detail?: ReactNode; trailing?: ReactNode }) {
  const inner = (
    <>
      {status && <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${DOT[status]}`} />}
      <span className="min-w-0 flex-1">
        <span className="block text-row font-medium text-ink">{title}</span>
        {detail && <span className="block text-meta text-ink-600">{detail}</span>}
      </span>
      {trailing}
      {to && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-500" />}
    </>
  );
  const cls = 'flex min-h-14 items-center gap-3 py-2.5';
  if (to) return <Link to={to} className={`${cls} text-ink no-underline hover:no-underline`}>{inner}</Link>;
  return <div className={cls}>{inner}</div>;
}

/** A lesson in an agenda list: time on the left, subject with its small dot, meta underneath. */
export function LessonRow({ time, subject, meta, now, hue }:
  { time: string; subject: string; meta?: string; now?: boolean; hue: number }) {
  return (
    <div className="flex min-h-14 items-center gap-4 py-2.5" aria-current={now ? 'time' : undefined}>
      <span className="sh-mono w-[4.75rem] shrink-0 text-caption text-ink-600">{time}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-row font-medium">
          <span aria-hidden="true" className="sh-dot size-2 shrink-0 rounded-full" style={{ ['--hue' as string]: String(hue) }} />
          <span className="truncate">{subject}</span>
        </span>
        {meta && <span className="block pl-4 text-meta text-ink-600">{meta}</span>}
      </span>
      {now && <span className="shrink-0 text-caption font-semibold text-ink">{t('timetable.now')}</span>}
    </div>
  );
}

/** A grey line inside a group when there is nothing to list. */
export function EmptyRow({ children }: { children: ReactNode }) {
  return <p className="flex min-h-14 items-center py-2.5 text-meta text-ink-600">{children}</p>;
}

/** A steady hue per subject, so the same subject has the same dot everywhere. */
export function subjectHue(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

/** Is a lesson on now (times "HH:MM:SS" in Jamaica)? */
export function isNowJm(starts: string, ends: string, now = new Date()): boolean {
  const hm = now.toLocaleTimeString('en-GB', { timeZone: 'America/Jamaica', hour: '2-digit', minute: '2-digit', hour12: false });
  return starts.slice(0, 5) <= hm && hm < ends.slice(0, 5);
}
