// Stage 2, Checkpoint 2 (owner's all-in-one prompt, Friday 1 January 2027): the readability and section
// system. No more single-line walls of text:
//  * a section header is small, uppercase and tracked (11.5 px, 0.08em, ink-2) with an optional count or
//    action on the right ("SUBJECTS ... Tap for SBA & tests");
//  * a list lives in one grouped frosted card, with 0.5 px inset hairlines and 34 x 34 rounded-square
//    icon badges (line icons only);
//  * a long helper paragraph becomes one short sentence and an iOS accordion ("How this works");
//  * two numbers side by side are stat pills ("Attendance: 100%" | "Term trend: -3%");
//  * a short choice is a pill segmented control (radio buttons underneath, so keyboards and screen
//    readers work as usual).
import { useId, type ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { t } from '../lib/i18n';

/** The small uppercase header above a group, with a count or an action on the right. */
export function SectionHeader({ id, title, count, action }: { id?: string; title: ReactNode; count?: number | string | null; action?: ReactNode }) {
  return (
    <div className="sh-section-head" data-section-head="">
      <h2 id={id} className="sh-group-title min-w-0">{title}</h2>
      {action != null ? <div className="sh-section-action">{action}</div>
        : count != null ? <span className="sh-section-count sh-num" data-section-count="">{count}</span> : null}
    </div>
  );
}

/** A grouped frosted card with its header: the one way a list is shown. */
export function Group({ title, count, action, children, className = '', flush = true, testid }:
  { title?: ReactNode; count?: number | string | null; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean; testid?: string }) {
  const id = useId();
  return (
    <section className={`sh-group-block ${className}`} aria-labelledby={title ? id : undefined} data-group-card={testid ?? ''}>
      {title && <SectionHeader id={id} title={title} count={count} action={action} />}
      <div className={`sh-card sh-group-card rounded-card border border-transparent bg-white shadow-card ${flush ? 'px-4 py-1' : 'p-4 lg:p-6'}`}>{children}</div>
    </section>
  );
}

/** A 34 x 34 rounded-square badge holding one line icon. */
export function IconBadge({ icon: Icon, tone = 'brand' }: { icon: LucideIcon; tone?: 'brand' | 'gold' | 'neutral' | 'urgent' }) {
  return (
    <span className="sh-icon-badge" data-tone={tone} data-centre="icon" aria-hidden="true">
      <Icon className="size-[18px]" strokeWidth={1.9} />
    </span>
  );
}

/** One short sentence, then the longer story folded away under "How this works". */
export function HowItWorks({ summary, children, title, id }: { summary?: ReactNode; children: ReactNode; title?: string; id?: string }) {
  return (
    <div className="sh-how" data-how="">
      {summary && <p className="sh-summary sh-readable">{summary}</p>}
      <details className="sh-accordion" id={id}>
        <summary className="sh-accordion-head">
          <span>{title ?? t('s2.howThisWorks')}</span>
          <ChevronDown aria-hidden="true" className="sh-accordion-chev size-4" />
        </summary>
        <div className="sh-accordion-body sh-readable">{children}</div>
      </details>
    </div>
  );
}

/** A label and a value in one soft pill ("Attendance: 100%"). */
export function StatPill({ label, value, colour, testid }: { label: string; value: ReactNode; colour?: string; testid?: string }) {
  return (
    <span className="sh-stat-pill" data-stat-pill={testid ?? ''}>
      <span className="sh-stat-label">{label}</span>
      <span className="sh-stat-value sh-num" style={colour ? { color: colour } : undefined}>{value}</span>
    </span>
  );
}

/** A pill segmented control: one choice from two to five, real radio buttons underneath. */
export function Segmented<T extends string>({ label, value, options, onChange, name }:
  { label: string; value: T; options: { value: T; text: string }[]; onChange: (v: T) => void; name?: string }) {
  // Each option is a visible button with the radio role (a hidden radio cannot show where keyboard focus is).
  // Every option is in the Tab order (the audit checks each button is reachable); the arrow keys also move between options.
  const move = (e: { key: string; preventDefault: () => void; currentTarget: EventTarget }, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = options[(i + step + options.length) % options.length]!;
    onChange(next.value);
    const group = (e.currentTarget as HTMLElement).parentElement;
    requestAnimationFrame(() => group?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus());
  };
  return (
    <div role="radiogroup" aria-label={label} className="sh-seg" data-segmented="" data-name={name}>
      {options.map((o, i) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value}
          className="sh-seg-opt" data-on={o.value === value ? '' : undefined} data-value={o.value}
          onClick={() => onChange(o.value)} onKeyDown={(e) => move(e, i)}>
          {o.text}
        </button>
      ))}
    </div>
  );
}
