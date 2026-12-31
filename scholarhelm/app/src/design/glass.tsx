// The sign-in look (owner, Thursday 31 December 2026): the pieces of the sign-in, Forgot password and
// Set up your account screens. A field whose label sits inside it and glides up when you type, a
// password field with an eye that morphs to an eye with a slash, the full-width emerald pill with a
// spinner and a tick, the iOS switch for "Shared computer", the calm lockout banner with a countdown
// ring, and the slow ambient light behind the glass card. Every screen uses these; none makes its own.
// Styles: "The sign-in look" in styles.css.
import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { CircleAlert, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { t } from '../lib/i18n';
import { prefersReducedMotion } from '../lib/prefs';

interface FloatProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: LucideIcon;
  help?: ReactNode;
  error?: string | null;
  /** Something inside the field on the right (the password eye). */
  trailing?: ReactNode;
  /** Called once when the browser fills the field in by itself (autofill). */
  onAutofill?: () => void;
}

/**
 * A 56 pt field with the label inside it: the label sits where the placeholder would be and glides up
 * and shrinks when the field has focus or words. The input keeps its own label element (the accessible
 * name is exactly the label). An error shows right under the field with a small alert icon, the border
 * turns red and the field shakes gently three times (not with Reduce Motion).
 */
export const FloatField = forwardRef<HTMLInputElement, FloatProps>(function FloatField(
  { label, icon: Icon, help, error, trailing, onAutofill, id, className = '', placeholder, onAnimationStart, ...rest }, ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  const helpId = `${fieldId}-help`;
  const errId = `${fieldId}-error`;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!error || !el || prefersReducedMotion()) return;
    el.classList.remove('sh-shake');
    void el.offsetWidth; // start the shake again for a new error
    el.classList.add('sh-shake');
  }, [error]);
  return (
    <div className={`sh-float ${className}`} data-float="">
      <div ref={box} className={`sh-float-box${Icon ? ' has-icon' : ''}${trailing ? ' has-trailing' : ''}${error ? ' is-error' : ''}`}
        onAnimationEnd={(e) => { if (e.animationName === 'sh-shake') e.currentTarget.classList.remove('sh-shake'); }}>
        {Icon && <Icon aria-hidden="true" className="sh-float-icon" />}
        <input
          ref={ref}
          id={fieldId}
          className="sh-float-input"
          placeholder={placeholder ?? ' '}
          aria-invalid={error ? true : undefined}
          aria-describedby={[help && !error ? helpId : '', error ? errId : ''].filter(Boolean).join(' ') || undefined}
          onAnimationStart={(e) => {
            if (e.animationName === 'sh-autofill-start') onAutofill?.();
            onAnimationStart?.(e);
          }}
          {...rest}
        />
        <label htmlFor={fieldId} className="sh-float-label">{label}</label>
        {trailing}
      </div>
      {help && !error && <p id={helpId} className="sh-float-help">{help}</p>}
      {error && (
        <p id={errId} className="sh-float-error" role="alert" data-field-error="">
          <CircleAlert aria-hidden="true" className="sh-float-error-icon" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
});

/** The eye that morphs into an eye with a slash: the slash draws itself in when the password shows. */
function EyeMorph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="sh-eye" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
      <circle cx="12" cy="12" r="3" />
      <path className="sh-eye-gap" d="m3 3 18 18" />
      <path className="sh-eye-slash" d="m3 3 18 18" />
    </svg>
  );
}

/**
 * A password field in the sign-in look: the lock icon, the eye button (its name stays "Show password"
 * or "Hide password", and the word is still in the button for screen readers) and the Caps Lock hint
 * while the field has focus and the keyboard reports Caps Lock on.
 */
export const FloatPasswordField = forwardRef<HTMLInputElement, Omit<FloatProps, 'type' | 'trailing'>>(function FloatPasswordField(
  { onKeyDown, onKeyUp, onBlur, ...props }, ref,
) {
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const watchCaps = (e: KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') setCaps(e.getModifierState('CapsLock'));
  };
  return (
    <div>
      <FloatField ref={ref} type={shown ? 'text' : 'password'} {...props}
        onKeyDown={(e) => { watchCaps(e); onKeyDown?.(e); }}
        onKeyUp={(e) => { watchCaps(e); onKeyUp?.(e); }}
        onBlur={(e) => { setCaps(false); onBlur?.(e); }}
        trailing={(
          <button type="button" className="sh-eye-btn" onClick={() => setShown((s) => !s)}
            aria-label={shown ? t('password.hideLabel') : t('password.showLabel')} aria-pressed={shown}>
            <EyeMorph />
            <span aria-hidden="true" className="sr-only">{shown ? t('password.hide') : t('password.show')}</span>
          </button>
        )} />
      {caps && (
        <p role="status" data-caps-lock="" className="sh-caps">
          <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
          {t('password.capsLock')}
        </p>
      )}
    </div>
  );
});

/**
 * The full-width emerald pill (56 pt). A sheen sweeps across it once when the screen opens; it gives to
 * 0.97 when pressed; while checking, the words fade out to a spinner inside it (the button keeps its
 * size and its name); on success the spinner becomes a white tick.
 */
export function PillSubmit({ busy, done, children, className = '', disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; done?: boolean }) {
  const state = done ? 'done' : busy ? 'busy' : 'idle';
  return (
    <button type="submit" className={`sh-pill ${className}`} data-state={state} disabled={disabled || busy || done}
      aria-busy={busy || undefined} {...rest}>
      <span className="sh-pill-label">{children}</span>
      <span aria-hidden="true" className="sh-pill-spin" />
      <svg aria-hidden="true" viewBox="0 0 24 24" className="sh-pill-tick" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5 10 17.5 19 7" />
      </svg>
    </button>
  );
}

/**
 * The iOS switch for "Shared computer": a real checkbox (role switch) with its label, and a small "i"
 * that shows a one-line explanation. `srName` is added to the label for screen readers only.
 */
export function GlassSwitchRow({ id, label, srName, info, infoLabel, checked, onChange }:
  { id: string; label: string; srName?: string; info: string; infoLabel: string; checked: boolean; onChange: (v: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const infoId = `${id}-help`;
  return (
    <div className="sh-switch-row">
      <div className="flex items-center gap-1">
        <label htmlFor={id} className="sh-switch-label">
          <span>{label}</span>
          {srName && <span className="sr-only">{`. ${srName}`}</span>}
        </label>
        <button type="button" className="sh-info-btn" aria-label={infoLabel} aria-expanded={open} aria-controls={infoId}
          onClick={() => setOpen((o) => !o)}>
          <Info aria-hidden="true" className="size-[18px]" />
        </button>
        <input id={id} type="checkbox" role="switch" className="sh-glass-switch" checked={checked}
          aria-describedby={infoId} onChange={(e) => onChange(e.currentTarget.checked)} />
      </div>
      <p id={infoId} className="sh-switch-info" hidden={!open}>{info}</p>
    </div>
  );
}

/** "Try again in 14:32" with a ring that empties as the lock runs out. */
export function LockCountdown({ until, total = 15 * 60_000 }: { until: number; total?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  const left = Math.max(0, until - now);
  if (left <= 0) return null;
  const secs = Math.ceil(left / 1000);
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const r = 15;
  const c = 2 * Math.PI * r;
  const part = Math.min(1, left / total);
  return (
    <div className="sh-lock-count" data-lock-countdown="">
      <svg aria-hidden="true" viewBox="0 0 36 36" className="sh-lock-ring">
        <circle cx="18" cy="18" r={r} className="sh-lock-ring-track" />
        <circle cx="18" cy="18" r={r} className="sh-lock-ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - part)} />
      </svg>
      <span role="timer" className="sh-lock-time">{t('auth.tryAgainIn', { time })}</span>
    </div>
  );
}

/**
 * The slow living light behind the sign-in screens: soft emerald and champagne blobs that drift
 * (transform and opacity only) and lean a little toward the pointer, or the phone's tilt where the
 * browser gives it without asking (never on an iPhone, which would ask). Nothing moves with Reduce
 * Motion, Data saver or a low-power phone.
 */
export function AmbientBlobs() {
  const lean = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = lean.current;
    if (!el) return;
    const html = document.documentElement;
    const still = () => prefersReducedMotion() || html.dataset.lite === 'on' || html.dataset.power === 'low';
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      el.style.transform = still() ? '' : `translate3d(${(x * 24).toFixed(1)}px, ${(y * 24).toFixed(1)}px, 0)`;
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(apply); };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX / window.innerWidth - 0.5;
      y = e.clientY / window.innerHeight - 0.5;
      queue();
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      x = Math.max(-1, Math.min(1, e.gamma / 45)) * 0.5;
      y = Math.max(-1, Math.min(1, (e.beta - 45) / 45)) * 0.5;
      queue();
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    // An iPhone asks before it gives the tilt: never ask here, just leave the tilt out.
    const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent;
    const tilt = !!DOE && typeof DOE.requestPermission !== 'function' && window.matchMedia?.('(pointer: coarse)').matches;
    if (tilt) window.addEventListener('deviceorientation', onTilt, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointer);
      if (tilt) window.removeEventListener('deviceorientation', onTilt);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="sh-si-ambient" aria-hidden="true" data-si-ambient="">
      <div ref={lean} className="sh-si-lean">
        <span className="sh-si-blob sh-si-blob-a" />
        <span className="sh-si-blob sh-si-blob-b" />
        <span className="sh-si-blob sh-si-blob-c" />
      </div>
    </div>
  );
}
