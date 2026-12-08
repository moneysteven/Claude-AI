// Design v2 feedback: skeleton loaders, empty states, error states and toasts.
// Empty states are one plain sentence and, where useful, one action. Errors say
// what happened and what to do next; they never blame the person or show codes.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, RotateCw, WifiOff, X } from 'lucide-react';
import { Button } from './controls';

/** Rows of quiet grey bars in place of a list or table while it loads. */
export function SkeletonRows({ rows = 3, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="divide-y divide-rule rounded-box border border-rule bg-surface">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} aria-hidden="true" className="sh-skeleton flex min-h-14 flex-col justify-center gap-2 px-4 py-2">
          <div className="h-4 w-2/5 rounded-ctl bg-surface-2" />
          <div className="h-3 w-3/5 rounded-ctl bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

/** "No notices yet. Notices from the school will appear here." Left aligned, no illustration. */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="sh-empty rounded-box border border-rule bg-surface px-4 py-6 [.sh-card_&]:border-0 [.sh-card_&]:p-0">
      <p className="text-fg-2">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** "We could not load this. Check your connection and try again." */
export function LoadError({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const Icon = offline ? WifiOff : CircleAlert;
  return (
    <div role="alert" className="flex gap-2 rounded-box border border-rule bg-error-bg p-4">
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-error" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-error">{offline ? "You're offline." : 'We could not load this.'}</p>
        <p className="mt-1 text-fg">{message ?? (offline ? 'Connect to the internet and try again.' : 'Check your connection and try again.')}</p>
        {onRetry && <div className="mt-4"><Button variant="secondary" icon={RotateCw} onClick={onRetry}>Try again</Button></div>}
      </div>
    </div>
  );
}

/* ---------- Toasts ---------- */

type ToastTone = 'success' | 'info' | 'error';
interface ToastItem { id: number; tone: ToastTone; text: string }
const ToastContext = createContext<(text: string, tone?: ToastTone) => void>(() => {});

/** Minimum time a toast stays up. The brief asks for at least 6 seconds. */
export const TOAST_MS = 7000;

/** Quiet messages at the bottom of the screen, read out by screen readers. */
export function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);
  const show = useCallback((text: string, tone: ToastTone = 'success') => {
    const id = next.current++;
    setItems((list) => [...list.slice(-2), { id, tone, text }]);
  }, []);
  const dismiss = (id: number) => setItems((list) => list.filter((t) => t.id !== id));
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => <Toast key={t.id} item={t} onDone={() => dismiss(t.id)} />)}
      </div>
    </ToastContext.Provider>
  );
}

function Toast({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  useEffect(() => {
    const h = setTimeout(onDone, TOAST_MS);
    return () => clearTimeout(h);
  }, [onDone]);
  const Icon = item.tone === 'error' ? CircleAlert : item.tone === 'info' ? Info : CircleCheck;
  const colour = item.tone === 'error' ? 'text-error' : item.tone === 'info' ? 'text-info' : 'text-success';
  return (
    <div className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-box border border-rule bg-surface py-2 pl-4 pr-2 shadow-float">
      <Icon aria-hidden="true" className={`size-5 shrink-0 ${colour}`} />
      <p className="flex-1 text-fg">{item.text}</p>
      <button type="button" onClick={onDone} aria-label="Dismiss"
        className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-ctl text-fg-2 hover:bg-surface-2">
        <X aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

/** const toast = useToast(); toast('Register saved.'); */
export function useToast() {
  return useContext(ToastContext);
}
