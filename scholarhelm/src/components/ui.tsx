/**
 * The building blocks (Part 2.8): buttons, chips, avatars, lists, the
 * segmented and P / L / A controls, the switch, stat cards, progress bars,
 * fields and the states every list and card can be in.
 */
import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { Icon, type IconName } from './Icon';
import { haptic } from '../lib/haptics';
import { icon as iconTokens } from '../design/tokens';
import type { Tone } from '../lib/views';

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ */
/* Buttons                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'text' | 'apple' | 'google';

export function Button({
  variant = 'primary',
  block,
  inCard,
  pill,
  small,
  driver,
  icon,
  children,
  class: className,
  ...rest
}: {
  variant?: ButtonVariant;
  block?: boolean;
  inCard?: boolean;
  pill?: boolean;
  /** Sub-size text and a row-size icon (header pills such as "Send a Notice"). */
  small?: boolean;
  driver?: boolean;
  icon?: IconName | 'apple' | 'google';
  children: ComponentChildren;
  class?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'icon' | 'class'>) {
  return (
    <button
      type="button"
      class={cx(
        'sh-btn',
        `sh-btn--${variant}`,
        block && 'sh-btn--block',
        inCard && 'sh-btn--in-card',
        pill && 'sh-btn--pill',
        small && 'sh-btn--small',
        driver && 'sh-btn--driver',
        className,
      )}
      {...rest}
    >
      {icon === 'apple' ? <AppleMark /> : icon === 'google' ? <GoogleMark /> : icon ? <Icon name={icon} size={small ? 'row' : 'button'} class="sh-btn__icon" /> : null}
      <span>{children}</span>
    </button>
  );
}

/** Apple logo glyph for "Continue with Apple" (drawn with currentColor, as Apple's button requires). */
function AppleMark() {
  return (
    <svg class="sh-btn__icon" width={iconTokens.button} height={iconTokens.button} viewBox="0 0 17 20" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M14.06 10.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.84.86-3.6 2.18-1.54 2.67-.39 6.62 1.1 8.79.73 1.06 1.6 2.25 2.74 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.08 2.65-2.15.84-1.23 1.18-2.42 1.2-2.48-.03-.01-2.3-.88-2.3-3.52ZM11.88 4.14c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.68-.92 2.68.97.07 1.96-.49 2.56-1.23Z"
      />
    </svg>
  );
}

/** Google's multi-colour "G" mark, colours kept exactly (tokens.brand). */
function GoogleMark() {
  return (
    <svg class="sh-btn__icon" width={iconTokens.row + 2} height={iconTokens.row + 2} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="var(--brand-google-red)" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="var(--brand-google-blue)" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="var(--brand-google-yellow)" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="var(--brand-google-green)" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Chips, badges, avatars                                               */
/* ------------------------------------------------------------------ */

/** Status always pairs colour with a word. */
export function Chip({ tone, children, icon, small }: { tone: Tone; children: ComponentChildren; icon?: IconName; small?: boolean }) {
  return (
    <span class={cx('sh-chip', `sh-chip--${tone}`, small && 'sh-chip--small')}>
      {icon && <Icon name={icon} size="row" />}
      {children}
    </span>
  );
}

export function Badge({ tone, count, label }: { tone: Tone; count: number; label: string }) {
  return (
    <span class={cx('sh-badge', `sh-chip--${tone}`)}>
      <span aria-hidden="true">{count}</span>
      <span class="sr-only">{label}</span>
    </span>
  );
}

export function Avatar({ initials, small, label }: { initials: string; small?: boolean; label?: string }) {
  return (
    <span class={cx('sh-avatar', small && 'sh-avatar--small')} aria-hidden={label ? undefined : 'true'} aria-label={label} role={label ? 'img' : undefined}>
      {initials}
    </span>
  );
}

/** The signed-in user's own avatar: the only green avatar. Opens Settings. */
export function MyAvatar({ initials, name, onClick }: { initials: string; name: string; onClick?: () => void }) {
  return (
    <button type="button" class="sh-avatar sh-avatar--me sh-hit" aria-label={`${initials}, ${name}: account and settings`} onClick={onClick}>
      {initials}
    </button>
  );
}

export function IconTile({ name, tone }: { name: IconName; tone?: Tone }) {
  return (
    <span class={cx('sh-icon-tile', tone === 'warn' && 'sh-icon-tile--warn')} aria-hidden="true">
      <Icon name={name} size="row" />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Lists                                                                */
/* ------------------------------------------------------------------ */

/** A grouped list card. `head` (a title, a badge) sits above the rows, outside the list itself. */
export function List({ children, kind, label, head }: { children: ComponentChildren; kind?: 'icons' | 'people'; label?: string; head?: ComponentChildren }) {
  return (
    <div class={cx('sh-list', kind && `sh-list--${kind}`)}>
      {head}
      <div class="sh-list__items" role="list" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

export function Row({
  lead,
  title,
  sub,
  trail,
  chevron,
  onClick,
  href,
  people,
  action,
  label,
}: {
  lead?: ComponentChildren;
  title: ComponentChildren;
  sub?: ComponentChildren;
  trail?: ComponentChildren;
  chevron?: boolean;
  onClick?: () => void;
  href?: string;
  people?: boolean;
  action?: boolean;
  label?: string;
}) {
  const body = (
    <>
      {lead}
      <span class="sh-row__main">
        <span class="sh-row__title">{title}</span>
        {sub && <span class="sh-row__sub sh-row__sub--cap">{sub}</span>}
      </span>
      {(trail || chevron) && (
        <span class="sh-row__trail">
          {trail}
          {chevron && <Icon name="forward" size="button" class="sh-chevron" />}
        </span>
      )}
    </>
  );
  const cls = cx('sh-row', people && 'sh-row--people', action && 'sh-row--action');
  if (href) {
    return (
      <div role="listitem" class="sh-row-wrap">
        <a class={cls} href={href} aria-label={label}>
          {body}
        </a>
      </div>
    );
  }
  if (onClick) {
    return (
      <div role="listitem" class="sh-row-wrap">
        <button type="button" class={cls} onClick={onClick} aria-label={label}>
          {body}
        </button>
      </div>
    );
  }
  return (
    <div role="listitem" class={cls}>
      {body}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control and the register's P / L / A                       */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div class="sh-seg" role="radiogroup" aria-label={label} onKeyDown={(e) => arrowKeys(e, options.map((o) => o.value), value, onChange)}>
      {options.map((o) => (
        <button
          type="button"
          role="radio"
          class="sh-seg__item"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => {
            haptic('light');
            onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export type Mark = 'P' | 'L' | 'A';
const MARK_WORD: Record<Mark, string> = { P: 'Present', L: 'Late', A: 'Absent' };

export function RegisterControl({ name, value, onChange }: { name: string; value: Mark; onChange: (m: Mark) => void }) {
  const marks: Mark[] = ['P', 'L', 'A'];
  return (
    <div class="sh-seg sh-pla" role="radiogroup" aria-label={`Attendance for ${name}`} onKeyDown={(e) => arrowKeys(e, marks, value, onChange)}>
      {marks.map((m) => (
        <button
          type="button"
          role="radio"
          class="sh-seg__item"
          data-mark={m}
          aria-checked={m === value}
          aria-label={MARK_WORD[m]}
          tabIndex={m === value ? 0 : -1}
          onClick={() => {
            haptic('light');
            onChange(m);
          }}
        >
          <span aria-hidden="true">{m}</span>
        </button>
      ))}
    </div>
  );
}

function arrowKeys<T>(e: KeyboardEvent, values: T[], current: T, set: (v: T) => void) {
  const i = values.indexOf(current);
  let next = -1;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % values.length;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + values.length) % values.length;
  if (e.key === 'Home') next = 0;
  if (e.key === 'End') next = values.length - 1;
  if (next < 0) return;
  e.preventDefault();
  set(values[next]!);
  const group = e.currentTarget as HTMLElement;
  requestAnimationFrame(() => (group.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next] as HTMLButtonElement | undefined)?.focus());
}

/* ------------------------------------------------------------------ */
/* Switch                                                               */
/* ------------------------------------------------------------------ */

export function Switch({ checked, onChange, label, describedBy }: { checked: boolean; onChange: (v: boolean) => void; label: string; describedBy?: string }) {
  return (
    <button
      type="button"
      role="switch"
      class="sh-switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => {
        haptic('light');
        onChange(!checked);
      }}
    />
  );
}

/** A labelled row with a switch on the right (mockup 04, "Alert me 5 minutes before"). */
export function SwitchRow({ title, sub, checked, onChange, listItem }: { title: string; sub?: string; checked: boolean; onChange: (v: boolean) => void; listItem?: boolean }) {
  const id = useId();
  return (
    <div class="sh-row" role={listItem ? 'listitem' : undefined}>
      <span class="sh-row__main">
        <span class="sh-row__title" id={`${id}-t`}>
          {title}
        </span>
        {sub && (
          <span class="sh-row__sub sh-row__sub--cap" id={`${id}-s`}>
            {sub}
          </span>
        )}
      </span>
      <Switch checked={checked} onChange={onChange} label={title} describedBy={sub ? `${id}-s` : undefined} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Progress, fields                                                     */
/* ------------------------------------------------------------------ */

export function Progress({ value, warn, label }: { value: number; warn?: boolean; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      class={cx('sh-progress', warn && 'sh-progress--warn')}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
    >
      <span class="sh-progress__bar" style={{ width: `${v}%` }} />
    </div>
  );
}

export function PhoneField({ value, onInput, id, describedBy }: { value: string; onInput: (v: string) => void; id: string; describedBy?: string }) {
  return (
    <div class="sh-field">
      <span class="sh-field__prefix" aria-hidden="true">
        +1 876
      </span>
      <input
        id={id}
        class="sh-field__input"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="555 0142"
        aria-label="Phone number, after +1 876"
        aria-describedby={describedBy}
        aria-invalid={describedBy ? true : undefined}
        value={value}
        onInput={(e) => onInput((e.currentTarget as HTMLInputElement).value)}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* States: loading, empty, error, offline, success                      */
/* ------------------------------------------------------------------ */

/** Skeleton rows while loading. Never a bare "–" or "0". */
export function SkeletonList({ rows = 3, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div class="sh-list sh-list--people" aria-busy="true" aria-label={label} role="status">
      {Array.from({ length: rows }, (_, i) => (
        <div class="sh-row sh-row--people" key={i} aria-hidden="true">
          <span class="sh-skeleton sh-avatar sh-avatar--small" />
          <span class="sh-row__main">
            <span class="sh-skeleton sh-skel-line" style={{ width: `${70 - i * 12}%` }} />
            <span class="sh-skeleton sh-skel-line" style={{ width: `${45 - i * 6}%`, marginTop: 'var(--s-2)' }} />
          </span>
        </div>
      ))}
      <span class="sr-only">{label}</span>
    </div>
  );
}

/** One icon, one line, one action. */
export function EmptyState({ icon = 'empty', line, action, onAction }: { icon?: IconName; line: string; action?: string; onAction?: () => void }) {
  return (
    <div class="sh-empty">
      <Icon name={icon} size="tab" />
      <p class="t-sub">{line}</p>
      {action && (
        <Button variant="soft" inCard onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  );
}

/** A plain reason and "Try Again". */
export function ErrorState({ reason, onRetry }: { reason: string; onRetry?: () => void }) {
  return (
    <div class="sh-empty" role="alert">
      <Icon name="error" size="tab" class="c-danger" />
      <p class="t-sub">{reason}</p>
      <Button variant="secondary" inCard icon="retry" onClick={onRetry}>
        Try Again
      </Button>
    </div>
  );
}

export function OfflineBanner({ savedAt }: { savedAt: string }) {
  return (
    <div class="sh-offline" role="status">
      <Icon name="offline" size="row" />
      <span>You’re offline. Showing what was saved at {savedAt}.</span>
    </div>
  );
}

export function Toast({ children, inline, icon = 'done' }: { children: ComponentChildren; inline?: boolean; icon?: IconName }) {
  return (
    <div class={cx('sh-toast', inline && 'sh-toast--static')} role="status" aria-live="polite">
      <Icon name={icon} size="row" />
      <span>{children}</span>
    </div>
  );
}

/** Eyebrow + display title + one sub line: the top of every screen. */
export function ScreenTitle({ eyebrow, title, sub, aside, titleId }: { eyebrow?: ComponentChildren; title: string; sub?: string; aside?: ComponentChildren; titleId?: string }) {
  return (
    <header>
      {(eyebrow || aside) && (
        <div class="sh-header">
          <p class="t-eyebrow">{eyebrow}</p>
          {aside && <div class="sh-header__aside">{aside}</div>}
        </div>
      )}
      <h1 class="t-display sh-header__title" id={titleId}>
        {title}
      </h1>
      {sub && <p class="t-sub sh-header__sub">{sub}</p>}
    </header>
  );
}

export { cx };
