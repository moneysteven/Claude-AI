// Design v2 surfaces: page title, sections, panels, notices, status badges,
// key figures, data tables, list rows, dialogs and the demo strip.
// Hairlines instead of shadows; 8 px corners on panels; no card in a card.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronRight, CircleAlert, CircleCheck, Clock, FileText, Info, Send,
  TriangleAlert, X, type LucideIcon,
} from 'lucide-react';

/* ---------- Page title ---------- */

/** The page title (24/32, weight 600) with the 2 px gold rule beneath. One per screen. */
export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 id="page-title" tabIndex={-1}
          className="inline-block border-b-2 border-gold-500 pb-2 text-heading font-semibold text-ink-900">
          {title}
        </h1>
        {subtitle && <p className="mt-2 text-fg-2">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

/* ---------- Sections and panels ---------- */

/** A titled section. Sections are separated by space and hairlines, not boxes. */
export function Section({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={`mb-8 ${className}`}>
      {(title || action) && (
        <div className="mb-2 flex min-h-12 items-center justify-between gap-4">
          {title && <h2 id={id} className="text-section font-semibold text-ink-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A white panel with a hairline and 8 px corners. Only where it groups real content. */
export function Panel({ children, className = '', as: Tag = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'article' }) {
  return <Tag className={`sh-card rounded-box border border-rule bg-surface p-4 sm:p-6 ${className}`}>{children}</Tag>;
}

/* ---------- Notices (meaning colours) ---------- */

export type Tone = 'info' | 'success' | 'warning' | 'error';
const toneStyle: Record<Tone, { cls: string; icon: LucideIcon }> = {
  info: { cls: 'bg-info-bg text-info', icon: Info },
  success: { cls: 'bg-success-bg text-success', icon: CircleCheck },
  warning: { cls: 'bg-warning-bg text-warning', icon: TriangleAlert },
  error: { cls: 'bg-error-bg text-error', icon: CircleAlert },
};

/** A notice: icon, a short title in the meaning colour, and plain body text. */
export function Notice({ tone = 'info', title, children, action }: { tone?: Tone; title: string; children?: ReactNode; action?: ReactNode }) {
  const { cls, icon: Icon } = toneStyle[tone];
  return (
    <div className={`flex gap-2 rounded-ctl p-4 ${cls}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-1 text-fg">{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

/**
 * The demo label shown on every screen until the "Before real data" gate is
 * passed and the owner switches live mode on. `text` is the owner's own
 * wording from the database, if they changed the default.
 */
export function DemoStrip({ text }: { text?: string | null }) {
  const own = text && text !== 'Demo data - not real' ? text : null;
  return (
    <p role="note" className="flex min-h-8 items-center justify-center gap-2 border-b border-rule bg-info-bg px-4 py-1 text-center text-sec text-info">
      <Info aria-hidden="true" className="size-4 shrink-0" />
      {own ? <span>{own}</span> : <span><span className="font-semibold">Demo.</span> Invented data only.</span>}
    </p>
  );
}

/* ---------- Status badges ---------- */

export type StatusKind =
  | 'present' | 'late' | 'absent' | 'excused' | 'released' | 'draft' | 'sent'
  | 'paid' | 'overdue' | 'pending' | 'approved' | 'neutral';
const statusStyle: Record<StatusKind, { cls: string; icon: LucideIcon | null }> = {
  present: { cls: 'bg-success-bg text-success', icon: Check },
  approved: { cls: 'bg-success-bg text-success', icon: Check },
  paid: { cls: 'bg-success-bg text-success', icon: Check },
  released: { cls: 'bg-success-bg text-success', icon: CircleCheck },
  late: { cls: 'bg-warning-bg text-warning', icon: Clock },
  pending: { cls: 'bg-warning-bg text-warning', icon: Clock },
  absent: { cls: 'bg-error-bg text-error', icon: X },
  overdue: { cls: 'bg-error-bg text-error', icon: TriangleAlert },
  excused: { cls: 'bg-info-bg text-info', icon: Info },
  sent: { cls: 'bg-info-bg text-info', icon: Send },
  draft: { cls: 'bg-surface-2 text-fg-2', icon: FileText },
  neutral: { cls: 'bg-surface-2 text-fg-2', icon: null },
};

/** A status is always an icon and a word on a tint, with 6 px corners. Never colour alone. */
export function StatusBadge({ kind, children }: { kind: StatusKind; children: ReactNode }) {
  const { cls, icon: Icon } = statusStyle[kind];
  return (
    <span className={`inline-flex items-center gap-1 rounded-ctl px-2 py-0.5 text-sec font-semibold whitespace-nowrap ${cls}`}>
      {Icon && <Icon aria-hidden="true" className="size-4" />}
      {children}
    </span>
  );
}

/* ---------- Figures ---------- */

export interface Figure { label: ReactNode; value: ReactNode; note?: ReactNode }

/** Key figures as a ruled list: label left, plain tabular figure right. Replaces tiles. */
export function FigureList({ figures, label }: { figures: Figure[]; label?: string }) {
  return (
    <dl aria-label={label} className="divide-y divide-rule rounded-box border border-rule bg-surface px-4 [.sh-card_&]:border-0 [.sh-card_&]:px-0">
      {figures.map((f, i) => (
        <div key={i} className="flex min-h-12 items-baseline justify-between gap-4 py-2">
          <dt className="text-fg">
            {f.label}
            {f.note && <span className="block text-sec text-fg-2">{f.note}</span>}
          </dt>
          <dd className="shrink-0 text-right font-semibold text-ink-900 tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One key figure, 32/40. Use at most once per screen. */
export function KeyFigure({ label, value, note }: Figure) {
  return (
    <div>
      <p className="text-sec text-fg-2">{label}</p>
      <p className="text-figure font-semibold text-ink-900 tabular-nums">{value}</p>
      {note && <p className="text-sec text-fg-2">{note}</p>}
    </div>
  );
}

/* ---------- Data table ---------- */

export interface Column<T> {
  key: string;
  label: string;
  /** Right-aligned and tabular. */
  numeric?: boolean;
  render: (row: T) => ReactNode;
  /** Give a value to make the column sortable. */
  sortValue?: (row: T) => string | number;
}

/**
 * A table on larger screens (sticky header on surface-2, hairline rows, 48 px
 * rows, numbers right-aligned); on phones each row becomes a compact stacked
 * entry, so there is never sideways scrolling.
 */
export function DataTable<T>({ caption, columns, rows, rowKey, empty }:
  { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; empty?: ReactNode }) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const v = col.sortValue;
    return [...rows].sort((a, b) => {
      const x = v(a);
      const y = v(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [rows, columns, sort]);

  if (rows.length === 0 && empty) return <>{empty}</>;
  const [first, ...rest] = columns;
  if (!first) return null;

  return (
    <div>
      <table className="hidden w-full border-collapse rounded-box border border-rule bg-surface text-left sm:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              const ariaSort = active ? (sort!.dir === 1 ? 'ascending' : 'descending') : undefined;
              const SortIcon = active ? (sort!.dir === 1 ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th key={c.key} scope="col" aria-sort={ariaSort}
                  className={`sticky top-0 z-10 border-b border-rule bg-surface-2 px-4 py-2 text-sec font-semibold text-fg-2 ${c.numeric ? 'text-right' : ''}`}>
                  {c.sortValue ? (
                    <button type="button" className={`inline-flex min-h-8 items-center gap-1 ${c.numeric ? 'flex-row-reverse' : ''}`}
                      onClick={() => setSort(active ? { key: c.key, dir: sort!.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 })}>
                      {c.label}
                      <SortIcon aria-hidden="true" className="size-4" />
                    </button>
                  ) : c.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={rowKey(r)} className="border-b border-rule last:border-b-0">
              {columns.map((c, i) => {
                const Cell = i === 0 ? 'th' : 'td';
                return (
                  <Cell key={c.key} scope={i === 0 ? 'row' : undefined}
                    className={`h-12 px-4 py-2 align-middle ${i === 0 ? 'font-semibold text-fg' : 'text-fg'} ${c.numeric ? 'text-right tabular-nums' : ''}`}>
                    {c.render(r)}
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={caption} className="divide-y divide-rule rounded-box border border-rule bg-surface sm:hidden">
        {sorted.map((r) => (
          <li key={rowKey(r)} className="px-4 py-2">
            <p className="font-semibold text-fg">{first.render(r)}</p>
            <dl className="mt-1 space-y-1">
              {rest.map((c) => (
                <div key={c.key} className="flex items-baseline justify-between gap-4">
                  <dt className="text-sec text-fg-2">{c.label}</dt>
                  <dd className={`text-fg ${c.numeric ? 'tabular-nums' : ''} text-right`}>{c.render(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- List rows ---------- */

/** A whole-row link or button, at least 56 px tall, 20 px icon, chevron when it goes somewhere. */
export function Row({ to, onClick, icon: Icon, title, detail, trailing }:
  { to?: string; onClick?: () => void; icon?: LucideIcon; title: ReactNode; detail?: ReactNode; trailing?: ReactNode }) {
  const inner = (
    <>
      {Icon && <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-2" />}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-fg">{title}</span>
        {detail && <span className="block text-sec text-fg-2">{detail}</span>}
      </span>
      {trailing}
      {(to || onClick) && <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-fg-3" />}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-4 px-4 py-2 text-left no-underline hover:no-underline hover:bg-surface-2 transition-colors duration-150 ease-out';
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/** Rows grouped in one hairline panel, divided by hairlines. */
export function RowList({ children, label }: { children: ReactNode; label?: string }) {
  return <div aria-label={label} role={label ? "group" : undefined} className="divide-y divide-rule overflow-hidden rounded-box border border-rule bg-surface">{children}</div>;
}

/* ---------- Dialog ---------- */

/**
 * A confirm dialog: short title, one plain sentence, two buttons with the
 * safe choice on the left. Uses the browser's own <dialog> (focus trap, Esc).
 * Pass `safe` and `confirm`, or `actions` with the safe button first.
 */
export function Dialog({ open, title, children, onClose, safe, confirm, actions }:
  { open: boolean; title: string; children: ReactNode; onClose: () => void; safe?: ReactNode; confirm?: ReactNode; actions?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-box border border-rule bg-surface p-6 text-fg shadow-float backdrop:bg-ink-900/40">
      <h2 id={id} className="mb-2 text-section font-semibold text-ink-900">{title}</h2>
      <div className="mb-6 text-fg">{children}</div>
      <div className="flex flex-wrap gap-2 [&>*]:flex-1">{actions ?? <>{safe}{confirm}</>}</div>
    </dialog>
  );
}
