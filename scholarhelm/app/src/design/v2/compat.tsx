// Design v2 versions of the component names the screens already use (Card,
// Alert, Badge, ListRow, PageHeader, Skeleton, EmptyState, ErrorState,
// Loadable). Same props as before, new look: hairlines, 8 px corners, no
// shadows, no pills, no large icons. A screen moves to v2 by importing from
// design/v2 instead of design.
import { useId, type ReactNode } from 'react';
import { WifiOff, type LucideIcon } from 'lucide-react';
import { Button } from './controls';
import { Notice, PageTitle, Row, StatusBadge, type StatusKind, type Tone } from './surfaces';
import { Empty, LoadError, SkeletonRows } from './feedback';
import { formatDate, formatTime } from '../../lib/format';

/** A panel that groups real content, with an optional section title (20/28) and action. */
export function Card({ title, action, children, className = '', as: Tag = 'section' }:
  { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  const id = useId();
  return (
    <Tag className={`sh-card rounded-box border border-rule bg-surface p-4 sm:p-6 ${className}`} aria-labelledby={title ? id : undefined}>
      {(title || action) && (
        <div className="mb-4 flex min-h-8 items-center justify-between gap-4">
          {title && <h2 id={id} className="text-section font-semibold text-ink-900">{title}</h2>}
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function Alert({ tone = 'info', title, children, action }: { tone?: Tone; title: string; children?: ReactNode; action?: ReactNode }) {
  return <Notice tone={tone} title={title} action={action}>{children}</Notice>;
}

export type BadgeKind = 'present' | 'absent' | 'late' | 'excused' | 'pending' | 'approved' | 'paid' | 'overdue' | 'neutral' | 'warning';
const badgeMap: Record<BadgeKind, StatusKind> = {
  present: 'present', absent: 'absent', late: 'late', excused: 'excused', pending: 'pending',
  approved: 'approved', paid: 'paid', overdue: 'overdue', neutral: 'neutral', warning: 'pending',
};

/** A status: icon, word and tint, 6 px corners. Never colour alone. */
export function Badge({ kind, children }: { kind: BadgeKind; children: ReactNode }) {
  return <StatusBadge kind={badgeMap[kind]}>{children}</StatusBadge>;
}

/** A whole-row link or button with a 20 px icon. Inside a Card, rows sit flush with the card's padding. */
export function ListRow(props: { to?: string; onClick?: () => void; icon?: LucideIcon; title: ReactNode; detail?: ReactNode; trailing?: ReactNode }) {
  return <div className="-mx-2 [&>*]:px-2"><Row {...props} /></div>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return <PageTitle title={title} subtitle={subtitle} action={action} />;
}

export function Skeleton({ lines = 3, label = 'Loading' }: { lines?: number; label?: string }) {
  return <SkeletonRows rows={lines} label={label} />;
}

/** One plain sentence (the title), an optional second line and an optional action. No large icon. */
export function EmptyState({ title, children, action }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Empty action={action}>
      <span className="block font-semibold text-fg">{title}</span>
      {children && <span className="mt-1 block">{children}</span>}
    </Empty>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <LoadError message={message} onRetry={onRetry} />;
}

/** Shows the loading rows, the error, or the content. */
export function Loadable<T>({ state, lines = 3, children }:
  { state: { data: T | null; error: string | null; loading: boolean; reload: () => void; savedAt?: number | null }; lines?: number; children: (data: T) => ReactNode }) {
  if (state.loading && !state.data) return <Skeleton lines={lines} />;
  if (state.error && !state.data) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (!state.data) return <Skeleton lines={lines} />;
  return (
    <>
      {state.savedAt ? <SavedCopyNote at={state.savedAt} onRetry={state.reload} /> : null}
      {children(state.data)}
    </>
  );
}

/** "Saved copy from 9:14 am. It may be out of date." On another day: "Saved copy from 7 December 2026, 9:14 am. ..." */
export function savedCopyText(at: number, now: number = Date.now()): string {
  const day = formatDate(new Date(at)) === formatDate(new Date(now)) ? '' : `${formatDate(new Date(at))}, `;
  return `Saved copy from ${day}${formatTime(new Date(at))}. It may be out of date.`;
}

function SavedCopyNote({ at, onRetry }: { at: number; onRetry: () => void }) {
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-ctl bg-warning-bg py-1 pl-4 pr-1 text-sec text-warning">
      <span className="flex items-center gap-2 font-semibold"><WifiOff aria-hidden="true" className="size-4 shrink-0" />{savedCopyText(at)}</span>
      <Button variant="text" onClick={onRetry}>Try again</Button>
    </div>
  );
}

/**
 * The name, with a plain square slot where the school crest goes.
 * [Owner to fill in: crest or logo file, and official colours, if any.]
 */
export function BrandMark({ school, size = 'normal' }: { school?: string | null; size?: 'normal' | 'large' }) {
  const box = size === 'large' ? 'size-12' : 'size-9';
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <svg viewBox="0 0 36 36" className={`${box} shrink-0`} aria-hidden="true">
        <rect x="0.5" y="0.5" width="35" height="35" rx="6" fill="#FFFFFF" stroke="#8C8675" />
        <path d="M18 7 L27 11 V18 C27 23.5 23 27.5 18 29 C13 27.5 9 23.5 9 18 V11 Z" fill="none" stroke="#0F2A43" strokeWidth="1.75" strokeLinejoin="round" />
        <path d="M13 18 H23" stroke="#C9A227" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
      <span className="min-w-0">
        <span className={`block font-semibold leading-tight text-ink-900 ${size === 'large' ? 'text-section' : 'text-body'}`}>ScholarHelm JA</span>
        {school && <span className="block truncate text-sec leading-tight text-fg-2">{school}</span>}
      </span>
    </span>
  );
}
