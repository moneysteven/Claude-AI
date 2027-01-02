// Cards, alerts, badges, list rows, big-number tiles, page headers and
// the confirm dialog.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BackButton } from '../shell/BackButton';
import { prefersReducedMotion } from '../lib/prefs';
import {
  Check, ChevronRight, CircleAlert, CircleCheck, Clock, Info, TriangleAlert, X, type LucideIcon,
} from 'lucide-react';
import { registrationColour, type GradeKind } from '../lib/gradeColour';
import { useGradeColour } from '../lib/cutoffs';

/**
 * A group (V12 brief, rules 3 and 5): one plain surface with a hairline
 * edge. Its title sits above it in small grey text, as in iOS Settings.
 * "flush" is for lists of rows: no padding above and below, so the
 * hairline separators run to the edge.
 */
export function Card({ title, action, children, className = '', as: Tag = 'section', flush = false }:
  { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; as?: 'section' | 'div' | 'article'; flush?: boolean }) {
  const id = useId();
  const box = `sh-card rounded-card border border-transparent bg-white shadow-card ${flush ? 'px-4 py-1' : 'p-4 lg:p-6'}`;
  if (!title && !action) return <Tag className={`${box} ${className}`}>{children}</Tag>;
  return (
    <Tag className={className} aria-labelledby={title ? id : undefined}>
      {/* Stage 2, Checkpoint 2: the one section header (11.5 px uppercase, tracked) with its action on the right. */}
      <div className="sh-section-head" data-section-head="">
        {title && (
          <h2 id={id} className="sh-group-title min-w-0">
            {title}
          </h2>
        )}
        {action && <div className="sh-section-action">{action}</div>}
      </div>
      <div className={box}>{children}</div>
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
    <div className={`sh-card flex gap-4 rounded-card border p-4 ${box}`} role={tone === 'error' ? 'alert' : 'status'}>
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
// Colour means status only (V12 brief, rule 4): a badge is a coloured
// word with a small icon, never a filled pill.
const badgeStyle: Record<BadgeKind, { cls: string; icon: LucideIcon | null }> = {
  present: { cls: 'text-good', icon: Check },
  approved: { cls: 'text-good', icon: Check },
  paid: { cls: 'text-good', icon: Check },
  absent: { cls: 'text-danger', icon: X },
  overdue: { cls: 'text-danger', icon: TriangleAlert },
  late: { cls: 'text-warn', icon: Clock },
  warning: { cls: 'text-warn', icon: TriangleAlert },
  pending: { cls: 'text-ink-600', icon: Clock },
  excused: { cls: 'text-ink-600', icon: Info },
  neutral: { cls: 'text-ink-600', icon: null },
};

/** A status is always an icon and a word, never colour alone. */
export function Badge({ kind, children }: { kind: BadgeKind; children: ReactNode }) {
  const { cls, icon: Icon } = badgeStyle[kind];
  // Registration colours come from the one shared function (Checkpoint 2): Present green, Late orange, Absent red.
  const reg = kind === 'present' || kind === 'late' || kind === 'absent' ? registrationColour(kind) : null;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-caption font-semibold ${reg ? '' : cls}`} style={reg ? { color: reg.ink } : undefined} data-band={reg?.band}>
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
      {/* Stage 2, Checkpoint 2: a 34 x 34 rounded-square icon badge, a 15 px semibold title, a 13 px detail. */}
      {Icon && <span className="sh-icon-badge" data-tone="brand" data-centre="icon" aria-hidden="true"><Icon className="sh-area-icon size-[18px]" strokeWidth={1.9} /></span>}
      <span className="min-w-0 flex-1">
        <span className="sh-row-title block text-ink">{title}</span>
        {detail && <span className="sh-row-detail block text-meta text-ink-600">{detail}</span>}
      </span>
      {trailing}
      {(to || onClick) && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-500" />}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-4 py-2 text-left no-underline hover:no-underline';
  // A row you can tap goes grey while pressed (sh-row) and presses to 0.97 like a button (master fix Checkpoint 3).
  if (to) return <Link to={to} className={`sh-row ${cls}`}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`sh-row ${cls}`}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/** A number on a card. Give `pct` (and `kind`) for a mark or attendance rate: its colour and word then come from the
 *  shared grading function (Checkpoint 2) instead of a tone picked on the screen. */
export function Stat({ label, value, detail, tone, pct, kind = 'grade', reg }:
  { label: string; value: ReactNode; detail?: ReactNode; tone?: 'danger' | 'warn' | 'ok'; pct?: number | null; kind?: GradeKind; reg?: 'present' | 'late' | 'absent' }) {
  // Checkpoint 5: a count of Present, Late or Absent days takes that registration colour (the label is the word).
  const g = useGradeColour(pct, kind) ?? (reg ? registrationColour(reg) : null);
  const colour = g ? '' : tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : tone === 'ok' ? 'text-good' : 'text-ink';
  return (
    <div className="sh-card rounded-card border border-transparent bg-white p-4 shadow-card">
      <p className="text-caption font-medium text-ink-600">{label}</p>
      <p className={`sh-num text-display font-bold ${colour}`} style={g ? { color: g.ink } : undefined} data-band={g?.band}>{value}</p>
      {g && !reg && <p className="text-caption font-semibold" style={{ color: g.ink }}>{g.word}</p>}
      {detail && <p className="text-caption text-ink-600">{detail}</p>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 px-1 pt-2">
      <div>
        <h1 className="sh-large-title" tabIndex={-1} id="page-title">
          {title}
        </h1>
        {subtitle && <p className="sh-subtitle">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** The look of a sheet (dialogs and pop-up panels). */
export const sheetClass = 'sh-card rounded-sheet border border-transparent bg-white p-6 text-ink shadow-dialog';

/**
 * Stage 3, rule 6: on a phone a sheet can be swiped down to close, from its handle or title bar. It
 * follows the finger (transform); let go past a quarter of its height (or 140 px) and it slides away,
 * otherwise it settles back with --ease.
 */
function useSwipeDown(ref: { current: HTMLDialogElement | null }, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    let on = false;
    let id = -1;
    let y0 = 0;
    let dy = 0;
    const phone = () => !!window.matchMedia?.('(max-width: 639.98px)')?.matches;
    const down = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || !phone() || e.button > 0 || !t.closest('.sh-sheet-grab, .sh-sheet-bar') || d.hasAttribute('data-closing')) return;
      on = true; id = e.pointerId; y0 = e.clientY; dy = 0;
    };
    const move = (e: PointerEvent) => {
      if (!on || e.pointerId !== id) return;
      dy = Math.max(0, e.clientY - y0);
      if (dy > 6 || d.hasAttribute('data-dragging')) {
        d.setAttribute('data-dragging', '');
        d.style.transform = `translateY(${dy}px)`;
        e.preventDefault();
      }
    };
    const up = (e: PointerEvent) => {
      if (!on || e.pointerId !== id) return;
      on = false;
      if (!d.hasAttribute('data-dragging')) return;
      d.removeAttribute('data-dragging');
      // A drag is not a tap: the button under the finger must not fire.
      const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 0);
      if (e.type !== 'pointercancel' && dy > Math.min(140, d.offsetHeight * 0.25)) {
        close.current();
        // If the screen keeps the sheet open, it settles back.
        window.setTimeout(() => { if (d.open && !d.hasAttribute('data-closing')) settle(); }, 60);
      } else settle();
    };
    const settle = () => {
      d.setAttribute('data-settling', '');
      requestAnimationFrame(() => { d.style.transform = ''; });
      window.setTimeout(() => d.removeAttribute('data-settling'), 320);
    };
    d.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      d.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [ref]);
}

/** A confirm dialog using the browser's own <dialog> (traps focus, Esc closes). */
export function Dialog({ open, title, children, onClose, actions, back = false, subtitle }:
  { open: boolean; title: string; children: ReactNode; onClose: () => void; actions: ReactNode; back?: boolean;
    /** A small line under the title (Stage 3: Helm AI's "Assistant" or "Agent"). */
    subtitle?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  // The sheet closing itself (after its slide) must not close the next sheet opened in the meantime:
  // only a close the person made (Escape) while this sheet is meant to be open is passed on.
  const openRef = useRef(open);
  openRef.current = open;
  const selfClose = useRef(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      // Opened again while still sliding away (a quick second tap): cancel the slide, or the
      // sheet would stay open but invisible (29 December 2026).
      d.removeAttribute('data-closing');
      d.style.transform = '';
      if (!d.open) d.showModal();
    }
    if (!open && d.open) {
      // Let it slide away before it goes (instant with reduce motion).
      const quick = prefersReducedMotion();
      d.setAttribute('data-closing', '');
      const t = window.setTimeout(() => {
        d.removeAttribute('data-closing');
        d.style.transform = '';
        if (d.open) { selfClose.current = true; d.close(); }
      }, quick ? 0 : 300);
      return () => window.clearTimeout(t);
    }
  }, [open]);
  useSwipeDown(ref, onClose);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      // The browser reports a close a moment after it happens. A close the sheet made itself is never
      // passed on, even if the sheet was opened again in between (29 December 2026).
      onClose={() => { if (selfClose.current) { selfClose.current = false; return; } if (openRef.current) onClose(); }}
      className={`${sheetClass} sh-sheet m-auto w-[calc(100%-2rem)] max-w-md backdrop:bg-black/40`}
    >
      <span className="sh-sheet-grab" aria-hidden="true" />
      {back ? (
        // V20: a sheet that only has "Done" also gets the round back button (it does what Done does).
        <div className="sh-sheet-bar sh-frost sh-sheet-bar-back">
          <BackButton onBack={onClose} className="sh-z-back-sheet" />
          <h2 id={id}>{title}</h2>
        </div>
      ) : subtitle ? (
        <div className="sh-sheet-bar sh-sheet-bar-sub sh-frost">
          <h2 id={id}>{title}</h2>
          <p className="sh-sheet-sub" data-sheet-sub="">{subtitle}</p>
        </div>
      ) : (
        <h2 id={id} className="sh-sheet-bar sh-frost">
          {title}
        </h2>
      )}
      <div className="mb-6">{children}</div>
      <div className="flex flex-col-reverse gap-4 sm:flex-row sm:justify-end">{actions}</div>
    </dialog>
  );
}
