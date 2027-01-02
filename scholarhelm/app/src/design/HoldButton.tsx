// Hold to confirm (master fix Checkpoint 3, Saturday 2 January 2027).
//
// Actions that cannot be undone or that reach the whole school (delete my account, unlink a child, a notice to
// everyone) need a 900 ms press: a ring round the icon fills while the finger (or Space or Enter) is held, and
// the action runs when it is full. Letting go early empties the ring and nothing happens. "Press and hold to
// confirm." sits under the button and is read out with it; after a quick tap it shows in the accent colour.
// The ring is two half rings turned with transform only.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { buttonClass } from './controls';
import { t } from '../lib/i18n';
import { tap } from '../lib/haptics';

export const HOLD_MS = 900;

export interface HoldButtonProps {
  children: ReactNode;
  onConfirm: () => void;
  variant?: 'danger' | 'primary';
  busy?: boolean;
  disabled?: boolean;
  full?: boolean;
  className?: string;
  [data: `data-${string}`]: string | undefined;
}

export function HoldButton({ children, onConfirm, variant = 'danger', busy, disabled, full, className = '', ...data }: HoldButtonProps) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef(0);
  const hintTimer = useRef(0);
  const started = useRef(0);
  const hintId = useId();
  const off = disabled || busy;

  const stop = (early: boolean) => {
    if (!timer.current) return;
    window.clearTimeout(timer.current);
    timer.current = 0;
    setHolding(false);
    if (early && Date.now() - started.current < HOLD_MS) {
      setHint(true);
      window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setHint(false), 2500);
    }
  };
  const start = () => {
    if (off || timer.current) return;
    started.current = Date.now();
    setHint(false);
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      setHolding(false);
      void tap('send');
      onConfirm();
    }, HOLD_MS);
  };
  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(hintTimer.current); }, []);

  return (
    <span className={`sh-hold-wrap ${full ? 'w-full' : ''}`}>
      <button type="button" className={`${buttonClass(variant, 'normal', full)} sh-hold ${className}`}
        disabled={off} aria-busy={busy || undefined} aria-describedby={hintId}
        data-holding={holding ? '' : undefined} data-hold-button=""
        onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture?.(e.pointerId); start(); } }}
        onPointerUp={() => stop(true)} onPointerCancel={() => stop(false)} onLostPointerCapture={() => stop(true)}
        onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }}
        onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop(true); }}
        onBlur={() => stop(false)} onContextMenu={(e) => e.preventDefault()}
        {...data}>
        <span className="sh-hold-ring" aria-hidden="true">
          <span className="sh-hold-half sh-hold-r"><span className="sh-hold-arc" /></span>
          <span className="sh-hold-half sh-hold-l"><span className="sh-hold-arc" /></span>
        </span>
        <span>{children}</span>
        {busy && (
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/40">
            <span className="sh-progress block h-full w-1/2 bg-current" />
          </span>
        )}
      </button>
      <span id={hintId} className="sh-hold-hint" data-nudge={hint ? '' : undefined} data-hold-hint="">
        {t('hold.hint')}
      </span>
    </span>
  );
}
