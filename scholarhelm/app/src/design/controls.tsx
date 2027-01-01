// Buttons, text fields, password field and on/off switch. Every screen
// uses these; no screen makes its own.
import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Eye, EyeOff, TriangleAlert, type LucideIcon } from 'lucide-react';
import { formatDay } from '../lib/format';
import { t } from '../lib/i18n';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'normal';

const base =
  'sh-control relative inline-flex items-center justify-center gap-2 rounded-2xl font-semibold select-none text-center ' +
  'disabled:cursor-not-allowed disabled:opacity-60 overflow-hidden';
const variants: Record<Variant, string> = {
  // The one accent (owner, 14 December 2026): main call-to-action buttons only.
  // Step 2b: the green button has a darker bottom edge and presses down (direction C).
  primary: 'sh-btn-chunky bg-accent text-on-accent hover:bg-accent-hover border border-accent',
  secondary: 'sh-btn-quiet bg-white text-ink border-[1.5px] border-line hover:bg-fill',
  danger: 'bg-danger text-white border border-danger hover:brightness-95',
  ghost: 'bg-transparent text-helm hover:bg-ok-50 border border-transparent',
};
const sizes: Record<Size, string> = {
  normal: 'min-h-12 px-6 py-2 text-body',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'normal', full = false): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''}`;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  full?: boolean;
  icon?: LucideIcon;
  busy?: boolean;
}

/** A loading button keeps its label and shows a thin bar underneath (never a spinner). */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'normal', full, icon: Icon, busy, children, className = '', disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`${buttonClass(variant, size, full)} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {Icon && <Icon aria-hidden="true" className={`shrink-0 size-5`} />}
      <span>{children}</span>
      {busy && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/40">
          <span className="sh-progress block h-full w-1/2 bg-current" />
        </span>
      )}
    </button>
  );
});

export function ButtonLink({ variant = 'primary', size = 'normal', full, icon: Icon, children, className = '', ...rest }:
  LinkProps & { variant?: Variant; size?: Size; full?: boolean; icon?: LucideIcon }) {
  return (
    <Link className={`${buttonClass(variant, size, full)} no-underline hover:no-underline ${className}`} {...rest}>
      {Icon && <Icon aria-hidden="true" className={`shrink-0 size-5`} />}
      <span>{children}</span>
    </Link>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  help?: ReactNode;
  error?: string | null;
}

/** The label is always above the field; help below; the error says how to fix it. */
export const TextField = forwardRef<HTMLInputElement, FieldProps>(function TextField({ label, help, error, id, className = '', ...rest }, ref) {
  const auto = useId();
  const fieldId = id ?? auto;
  const helpId = `${fieldId}-help`;
  const errId = `${fieldId}-error`;
  return (
    <div className={`space-y-1 ${className}`}>
      <label htmlFor={fieldId} className="block px-1 text-caption font-semibold text-ink-600">
        {label}
      </label>
      <input
        ref={ref}
        id={fieldId}
        className={`sh-control block min-h-12 w-full rounded-control border bg-white px-4 text-body text-ink placeholder:text-ink-600 ${
          error ? 'border-2 border-danger' : 'border-ink-500 focus:border-2 focus:border-helm'
        }`}
        aria-invalid={error ? true : undefined}
        aria-describedby={[help ? helpId : '', error ? errId : ''].filter(Boolean).join(' ') || undefined}
        {...rest}
      />
      {help && !error && (
        <p id={helpId} className="text-caption text-ink-600">
          {help}
        </p>
      )}
      {error && (
        <p id={errId} className="flex items-start gap-1 text-caption font-medium text-danger" role="alert">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
});

/**
 * A date field. The phone shows its own date picker, which may write the
 * date month-first; the chosen date is always repeated underneath in words
 * ("Tuesday 8 December 2026"), so there is no doubt.
 */
export const DateField = forwardRef<HTMLInputElement, Omit<FieldProps, 'type'> & { value: string }>(function DateField({ value, help, ...rest }, ref) {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return <TextField ref={ref} type="date" value={value} help={valid ? <>{formatDay(value)}{help ? <> · {help}</> : null}</> : help} {...rest} />;
});

/**
 * A password field with a Show/Hide button and a Caps Lock warning
 * (docs/PHASES.md, step 3). The warning shows while the field has focus and
 * the keyboard reports Caps Lock on.
 */
export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, 'type'>>(function PasswordField(
  { onKeyDown, onKeyUp, onBlur, ...props }, ref,
) {
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const watchCaps = (e: KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') setCaps(e.getModifierState('CapsLock'));
  };
  return (
    <div className="relative">
      <TextField ref={ref} type={shown ? 'text' : 'password'} className="[&_input]:pr-24" {...props}
        onKeyDown={(e) => { watchCaps(e); onKeyDown?.(e); }}
        onKeyUp={(e) => { watchCaps(e); onKeyUp?.(e); }}
        onBlur={(e) => { setCaps(false); onBlur?.(e); }} />
      <button
        type="button"
        className="absolute right-1 top-[26px] inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-2 text-caption font-semibold text-ink-600 hover:text-ink"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? t('password.hideLabel') : t('password.showLabel')}
        aria-pressed={shown}
      >
        {shown ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
        <span aria-hidden="true">{shown ? t('password.hide') : t('password.show')}</span>
      </button>
      {caps && (
        <p role="status" data-caps-lock="" className="mt-1 flex items-center gap-1 px-1 text-caption font-semibold text-warn">
          <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
          {t('password.capsLock')}
        </p>
      )}
    </div>
  );
});

/** An on/off switch with a visible label and state word. */
export function Toggle({ label, help, checked, onChange, icon: Icon, disabled }:
  { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void; icon?: LucideIcon; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 py-2">
      {/* Stage 2, Checkpoint 2: an optional 34 x 34 icon badge, a 15 px title and a one-line helper. */}
      {Icon && <span className="sh-icon-badge" data-tone="brand" data-centre="icon" aria-hidden="true"><Icon className="size-[18px]" strokeWidth={1.9} /></span>}
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className={`block font-semibold ${Icon ? 'sh-row-title' : ''}`}>
          {label}
        </label>
        {help && <p className="sh-row-detail text-caption text-ink-600">{help}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="inline-flex min-h-11 min-w-[51px] shrink-0 items-center justify-center rounded-full"
      >
        {/* An iOS switch (V14): green track and a white knob when on. */}
        <span aria-hidden="true" className="sh-switch-track relative block h-[31px] w-[51px] rounded-full p-[2px]">
          <span className="sh-switch-knob block size-[27px] rounded-full" />
        </span>
      </button>
    </div>
  );
}

/** A filter chip: a rounded pill that is on or off. */
export function Chip({ selected, children, onClick, ...rest }:
  { selected: boolean; children: ReactNode; onClick: () => void } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children'>) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`sh-control inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-subhead font-semibold ${
        selected ? 'border-helm bg-helm text-white' : 'border-transparent bg-white text-ink shadow-card hover:bg-ok-50'
      }`}
      {...rest}
    >
      <span>{children}</span>
    </button>
  );
}

/** A row of chips. If they don't fit, the row scrolls sideways and fades at the edge, so people can see there is more. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState<'none' | 'start' | 'end' | 'both'>('none');
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const start = el.scrollLeft > 2;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      setMore(start && end ? 'both' : start ? 'start' : end ? 'end' : 'none');
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      el.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);
  return (
    <div ref={ref} role="group" aria-label={label} data-more={more}
      className="sh-chips -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {children}
    </div>
  );
}
