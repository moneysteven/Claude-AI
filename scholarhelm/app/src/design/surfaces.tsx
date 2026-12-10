// Cards, alerts, badges, list rows, big-number tiles, page headers and
// the confirm dialog.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Check, ChevronRight, CircleAlert, CircleCheck, Clock, Info, TriangleAlert, X, type LucideIcon,
} from 'lucide-react';

export function Card({ title, action, children, className = '', as: Tag = 'section' }:
  { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' }) {
  const id = useId();
  return (
    <Tag className={`sh-card rounded-card border border-transparent bg-white p-4 shadow-card lg:p-5 ${className}`} aria-labelledby={title ? id : undefined}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && (
            <h2 id={id} className="min-w-0 text-title-sm font-bold">
              {title}
            </h2>
          )}
          {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}

type Tone = 'info' | 'success' | 'warning' | 'error';
const toneStyle: Record<Tone, { box: string; icon: LucideIcon }> = {
  info: { box: 'bg-white text-ink border-transparent', icon: Info },
  success: { box: 'bg-good-50 text-good border-transparent', icon: CircleCheck },
  warning: { box: 'bg-warn-50 text-warn border-transparent', icon: TriangleAlert },
  error: { box: 'bg-danger-50 text-danger border-transparent', icon: CircleAlert },
};

export function Alert({ tone = 'info', title, children, action }: { tone?: Tone; title: string; children?: ReactNode; action?: ReactNode }) {
  const { box, icon: Icon } = toneStyle[tone];
  return (
    <div className={`sh-card flex gap-3 rounded-card border p-4 ${box}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold">{title}</p>
        {children && <div className="text-ink">{children}</div>}
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
}

export type BadgeKind = 'present' | 'absent' | 'late' | 'excused' | 'pending' | 'approved' | 'paid' | 'overdue' | 'neutral' | 'warning';
const badgeStyle: Record<BadgeKind, { cls: string; icon: LucideIcon | null }> = {
  present: { cls: 'bg-good-50 text-good', icon: Check },
  approved: { cls: 'bg-good-50 text-good', icon: Check },
  paid: { cls: 'bg-good-50 text-good', icon: Check },
  absent: { cls: 'bg-danger-50 text-danger', icon: X },
  overdue: { cls: 'bg-danger-50 text-danger', icon: TriangleAlert },
  late: { cls: 'bg-warn-50 text-warn', icon: Clock },
  warning: { cls: 'bg-warn-50 text-warn', icon: TriangleAlert },
  pending: { cls: 'bg-gold-50 text-gold-ink', icon: Clock },
  excused: { cls: 'bg-fill text-ink', icon: Info },
  neutral: { cls: 'bg-fill text-ink', icon: null },
};

/** A status is always an icon and a word, never colour alone. */
export function Badge({ kind, children }: { kind: BadgeKind; children: ReactNode }) {
  const { cls, icon: Icon } = badgeStyle[kind];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-semibold ${cls}`}>
      {Icon && <Icon aria-hidden="true" className="size-4" />}
      {children}
    </span>
  );
}

/** A whole-row link, at least 56 px tall, with a chevron. */
export function ListRow({ to, onClick, icon: Icon, title, detail, trailing }:
  { to?: string; onClick?: () => void; icon?: LucideIcon; title: ReactNode; detail?: ReactNode; trailing?: ReactNode }) {
  const inner = (
    <>
      {Icon && <Icon aria-hidden="true" className="size-5 shrink-0 text-helm" />}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{title}</span>
        {detail && <span className="block text-caption text-ink-600">{detail}</span>}
      </span>
      {trailing}
      {(to || onClick) && <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-600" />}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-3 px-1 py-2 text-left no-underline hover:no-underline hover:bg-page rounded-chip';
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

export function Stat({ label, value, detail, tone }: { label: string; value: ReactNode; detail?: ReactNode; tone?: 'danger' | 'warn' | 'ok' }) {
  const colour = tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : tone === 'ok' ? 'text-good' : 'text-ink';
  return (
    <div className="sh-card rounded-card border border-transparent bg-white p-4 shadow-card">
      <p className="text-caption font-medium text-ink-600">{label}</p>
      <p className={`text-display font-bold ${colour}`}>{value}</p>
      {detail && <p className="text-caption text-ink-600">{detail}</p>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 pt-1">
      <div>
        <h1 className="text-large font-bold tracking-tight" tabIndex={-1} id="page-title">
          {title}
        </h1>
        {subtitle && <p className="text-ink-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** The look of a sheet (dialogs and pop-up panels). */
export const sheetClass = 'sh-card rounded-sheet border border-transparent bg-white p-6 text-ink shadow-dialog';

/** A confirm dialog using the browser's own <dialog> (traps focus, Esc closes). */
export function Dialog({ open, title, children, onClose, actions }:
  { open: boolean; title: string; children: ReactNode; onClose: () => void; actions: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.removeAttribute('data-closing');
      d.showModal();
    }
    if (!open && d.open) {
      // Let it slide away before it goes (instant with reduce motion).
      const quick = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      d.setAttribute('data-closing', '');
      const t = window.setTimeout(() => {
        d.removeAttribute('data-closing');
        d.close();
      }, quick ? 0 : 200);
      return () => window.clearTimeout(t);
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      className={`${sheetClass} m-auto w-[calc(100%-2rem)] max-w-md backdrop:bg-black/40`}
    >
      <h2 id={id} className="mb-2 text-title-sm font-bold">
        {title}
      </h2>
      <div className="mb-6">{children}</div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{actions}</div>
    </dialog>
  );
}
