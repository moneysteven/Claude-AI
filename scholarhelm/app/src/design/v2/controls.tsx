// Design v2 controls: buttons, text fields, select, text area, on/off switch.
// Built once, reused by every screen. Sizes follow the brief: 48 px touch
// targets, 6 px corners, a 2 px ink focus ring (set in tokens.css), and the
// drivers' main actions at 72 px (the brief asks for at least 64 px).
import {
  forwardRef, useId, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { Link, type LinkProps } from 'react-router';
import { CircleAlert, Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { formatDateLong, formatDateTime } from '../../lib/format';

/** 'ghost' is the older name for 'text'. */
export type Variant = 'primary' | 'secondary' | 'danger' | 'text' | 'ghost';
export type Size = 'normal' | 'driver';

const base =
  'sh-control relative inline-flex items-center justify-center gap-2 rounded-ctl border font-semibold select-none ' +
  'transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-60 overflow-hidden no-underline hover:no-underline';
const variants: Record<Variant, string> = {
  primary: 'bg-green-700 border-green-700 text-white hover:bg-green-800 active:bg-green-800',
  secondary: 'bg-surface border-rule-strong text-ink-900 hover:bg-surface-2',
  danger: 'bg-error border-error text-white hover:brightness-95',
  text: 'bg-transparent border-transparent text-green-700 hover:bg-green-050 underline-offset-2',
  ghost: 'bg-transparent border-transparent text-green-700 hover:bg-green-050 underline-offset-2',
};
const sizes: Record<Size, string> = {
  normal: 'min-h-12 px-4 py-2 text-body',
  driver: 'min-h-18 px-4 py-4 text-section',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'normal', full = false): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''}`;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  full?: boolean;
  icon?: LucideIcon;
  /** Shows a thin bar under the label while saving; never a spinner. */
  busy?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'normal', full, icon: Icon, busy, children, className = '', disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={`${buttonClass(variant, size, full)} ${className}`}
      disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {Icon && <Icon aria-hidden="true" className={size === 'driver' ? 'size-6' : 'size-5'} />}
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
    <Link className={`${buttonClass(variant, size, full)} ${className}`} {...rest}>
      {Icon && <Icon aria-hidden="true" className={size === 'driver' ? 'size-6' : 'size-5'} />}
      <span>{children}</span>
    </Link>
  );
}

/* ---------- Fields ---------- */

interface FieldFrameProps {
  label: string;
  help?: ReactNode;
  error?: string | null;
  required?: boolean;
  id: string;
  children: ReactNode;
  className?: string;
}

/** Label above, help text below, error beside the field in words with an icon. */
function FieldFrame({ label, help, error, required, id, children, className = '' }: FieldFrameProps) {
  return (
    <div className={`space-y-1 ${className}`}>
      <label htmlFor={id} className="block text-body font-semibold text-fg">
        {label}
        {required && <span className="ml-2 text-sec font-normal text-fg-2">Required</span>}
      </label>
      {children}
      {help && !error && <p id={`${id}-help`} className="text-sec text-fg-2">{help}</p>}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1 text-sec font-semibold text-error">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

const inputBase =
  'sh-control block min-h-12 w-full rounded-ctl border bg-surface px-4 text-body text-fg placeholder:text-fg-3 ' +
  'transition-colors duration-150 ease-out';
const inputBorder = (error?: string | null) => (error ? 'border-2 border-error' : 'border-rule-strong');

function describedBy(id: string, help?: ReactNode, error?: string | null) {
  return [help && !error ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
}

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  help?: ReactNode;
  error?: string | null;
  /** Called when the person leaves the field: run validation here, not on each key. */
  onLeave?: (value: string) => void;
}

/** Use type="tel", "email" or inputMode="numeric" so phones show the right keyboard. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, help, error, id, className = '', required, onLeave, onBlur, ...rest }, ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldFrame label={label} help={help} error={error} required={required} id={fieldId} className={className}>
      <input ref={ref} id={fieldId} required={required} className={`${inputBase} ${inputBorder(error)}`}
        aria-invalid={error ? true : undefined} aria-describedby={describedBy(fieldId, help, error)}
        onBlur={(e) => { onBlur?.(e); onLeave?.(e.currentTarget.value); }} {...rest} />
    </FieldFrame>
  );
});

export const PasswordField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'type'>>(function PasswordField(props, ref) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <TextField ref={ref} type={shown ? 'text' : 'password'} {...props} />
      <button type="button"
        className="absolute right-0 top-7 inline-flex min-h-12 min-w-12 items-center justify-center rounded-ctl text-fg-2 hover:text-fg"
        onClick={() => setShown((s) => !s)} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}>
        {shown ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
      </button>
    </div>
  );
});

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  help?: ReactNode;
  error?: string | null;
  children: ReactNode;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, help, error, id, className = '', required, children, ...rest }, ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldFrame label={label} help={help} error={error} required={required} id={fieldId} className={className}>
      <select ref={ref} id={fieldId} required={required} className={`${inputBase} ${inputBorder(error)} pr-8`}
        aria-invalid={error ? true : undefined} aria-describedby={describedBy(fieldId, help, error)} {...rest}>
        {children}
      </select>
    </FieldFrame>
  );
});

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  help?: ReactNode;
  error?: string | null;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, help, error, id, className = '', required, rows = 4, ...rest }, ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <FieldFrame label={label} help={help} error={error} required={required} id={fieldId} className={className}>
      <textarea ref={ref} id={fieldId} rows={rows} required={required} className={`${inputBase} ${inputBorder(error)} py-2`}
        aria-invalid={error ? true : undefined} aria-describedby={describedBy(fieldId, help, error)} {...rest} />
    </FieldFrame>
  );
});

/** An on/off switch: a 6 px-cornered button that always shows the word On or Off. */
export function Toggle({ label, help, checked, onChange }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 py-2">
      <div>
        <label htmlFor={id} className="block font-semibold text-fg">{label}</label>
        {help && <p className="text-sec text-fg-2">{help}</p>}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`sh-control inline-flex min-h-12 min-w-20 items-center justify-center rounded-ctl border px-4 text-sec font-semibold transition-colors duration-150 ease-out ${
          checked ? 'border-green-700 bg-green-700 text-white' : 'border-rule-strong bg-surface text-fg'
        }`}>
        {checked ? 'On' : 'Off'}
      </button>
    </div>
  );
}

/**
 * A date field. The phone shows its own date picker (its format depends on the
 * phone's settings), so the chosen day is also written out underneath in the
 * house style: "Tuesday 8 December 2026".
 */
export const DateField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'type'>>(function DateField({ help, value, ...rest }, ref) {
  const v = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  return <TextField ref={ref} type="date" value={value} help={v ? <>{formatDateLong(v)}{help ? <>. {help}</> : null}</> : help} {...rest} />;
});

/**
 * A date-and-time field, in the phone's own time (Jamaica). The chosen moment
 * is written out underneath: "8 December 2026, 3:23 pm".
 */
export const DateTimeField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'type'>>(function DateTimeField({ help, value, ...rest }, ref) {
  // Repeat the clock time exactly as typed, in words. Jamaica is UTC-5 all
  // year (no daylight saving), so the typed time + 5 h, shown in Jamaica
  // time, is the same wall-clock time whatever zone the phone is set to.
  const m = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value) : null;
  const d = m ? new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]! + 5, +m[5]!)) : null;
  const words = d && !Number.isNaN(d.getTime()) ? formatDateTime(d) : null;
  return <TextField ref={ref} type="datetime-local" value={value} help={words ? <>{words}{help ? <>. {help}</> : null}</> : help} {...rest} />;
});
