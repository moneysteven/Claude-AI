// Loading skeletons, empty states and error states. Every screen that
// loads data shows one of these; never a blank screen or a lone spinner.
import type { ReactNode } from 'react';
import {
  Bell, BookOpen, BookOpenCheck, CalendarCheck, CalendarX, ClipboardList, FileText, Megaphone, MessageSquare,
  RotateCw, WifiOff, CircleAlert, type LucideIcon,
} from 'lucide-react';
import { Button } from './controls';
import { Illustration, type IlloKind } from './bold';
import { t } from '../lib/i18n';

/** Which hand-drawn picture an empty screen shows (step 2b), from the icon it was given. */
function kindFor(icon: LucideIcon): IlloKind {
  if ([BookOpen, BookOpenCheck, ClipboardList, FileText].includes(icon)) return 'no-homework';
  if ([Bell, Megaphone, MessageSquare].includes(icon)) return 'no-messages';
  if ([CalendarCheck, CalendarX].includes(icon)) return 'no-lessons';
  return 'caught-up';
}

export function Skeleton({ lines = 3, label = 'Loading' }: { lines?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} aria-hidden="true" className="sh-skeleton rounded-card bg-white p-4">
          <div className="mb-4 h-5 w-2/5 rounded bg-page" />
          <div className="h-4 w-4/5 rounded bg-page" />
        </div>
      ))}
    </div>
  );
}

/** An empty screen or list: a hand-drawn line picture (step 2b), a rounded title and one calm line. */
export function EmptyState({ icon, title, children, action, kind }:
  { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; kind?: IlloKind }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 pb-8 pt-6 text-center" data-empty="">
      <Illustration kind={kind ?? kindFor(icon)} />
      <p className="sh-display text-title-sm">{title}</p>
      {children && <p className="max-w-sm text-subhead text-ink-600">{children}</p>}
      {action && <div className="pt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const Icon = offline ? WifiOff : CircleAlert;
  return (
    <div role="alert" className="sh-card flex flex-col items-center gap-4 rounded-card border border-transparent bg-danger-50 px-4 py-6 text-center">
      <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-white text-danger">
        <Icon className="size-6" />
      </span>
      <p className="font-semibold text-ink">{offline ? "You're offline." : "Couldn't load."}</p>
      <p className="max-w-sm text-ink">{message}</p>
      {onRetry && (
        <Button variant="secondary" icon={RotateCw} onClick={onRetry}>
          {t('sStates.tryAgain')}
        </Button>
      )}
    </div>
  );
}

/** Shows the skeleton, the error, or the content. A screen whose title comes from its data (the Home
 *  screens) passes `heading`, so a load that fails still has the page title screen readers and focus use. */
export function Loadable<T>({ state, lines = 3, heading, children }:
  { state: { data: T | null; error: string | null; loading: boolean; reload: () => void; savedAt?: number | null }; lines?: number; heading?: string; children: (data: T) => ReactNode }) {
  if (state.loading && !state.data) return <Skeleton lines={lines} />;
  if (state.error && !state.data) return (
    <>
      {heading ? <h1 id="page-title" tabIndex={-1} className="sr-only">{heading}</h1> : null}
      <ErrorState message={state.error} onRetry={state.reload} />
    </>
  );
  if (!state.data) return <Skeleton lines={lines} />;
  return (
    <>
      {state.savedAt ? <SavedCopyNote at={state.savedAt} onRetry={state.reload} /> : null}
      {children(state.data)}
    </>
  );
}

/** "Saved copy from 9:14 am. It may be out of date." */
export function savedCopyText(at: number, now: number = Date.now()): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString('en-JM', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Jamaica' }).toLowerCase();
  const sameDay = new Date(now).toDateString() === d.toDateString();
  const day = sameDay ? '' : `${d.toLocaleDateString('en-JM', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Jamaica' })}, `;
  return `Saved copy from ${day}${time}. It may be out of date.`;
}

export function SavedCopyNote({ at, onRetry }: { at: number; onRetry: () => void }) {
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-warn-50 px-4 py-2 text-caption font-semibold text-ink">
      <span className="flex items-center gap-2"><WifiOff aria-hidden="true" className="size-4" />{savedCopyText(at)}</span>
      <Button variant="ghost" onClick={onRetry}>{t('sStates.tryAgain')}</Button>
    </div>
  );
}
