import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from "lucide-react";
import { EASE, DUR, SPRING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";

export type ToastTone = "success" | "info" | "warning" | "error";
export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** ms; default 5000, 8000 when there is an Undo action. 0 = sticky. */
  duration?: number;
  /** e.g. { label: "Undo", onClick: restore } — use for every reversible action instead of a confirm dialog. */
  action?: { label: string; onClick: () => void };
}
interface ToastItem extends ToastOptions { id: number }

const Ctx = createContext<{ show: (t: ToastOptions) => number; dismiss: (id: number) => void } | null>(null);
const ICON = { success: CheckCircle2, info: Info, warning: AlertTriangle, error: XCircle };
const ICON_CLS = { success: "text-success", info: "text-sky-ink dark:text-sky-hover", warning: "text-warning dark:text-[#F0B44C]", error: "text-error dark:text-[#F2877E]" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const reduced = useReducedMotion();
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const show = useCallback((t: ToastOptions) => {
    const id = ++seq.current;
    setItems((l) => [...l.slice(-3), { ...t, id }]);
    const ms = t.duration ?? (t.action ? 8000 : 5000);
    if (ms > 0) window.setTimeout(() => dismiss(id), ms);
    return id;
  }, [dismiss]);
  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+12px+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6"
        role="region" aria-label="Notifications">
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const tone = t.tone ?? "success";
            const Icon = ICON[tone];
            return (
              <motion.div key={t.id} layout={!reduced} role={tone === "error" ? "alert" : "status"}
                className="pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-card border border-line bg-surface p-3.5 pr-2 shadow-pop"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: reduced ? { duration: DUR.reduced } : SPRING }}
                exit={{ opacity: 0, transition: { duration: DUR.fast, ease: EASE } }}>
                <Icon className={cn("mt-0.5 size-5 shrink-0", ICON_CLS[tone])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{t.title}</p>
                  {t.description ? <p className="text-[14px] text-muted">{t.description}</p> : null}
                </div>
                {t.action ? (
                  <button type="button" className="min-h-touch rounded-pill px-3 font-semibold text-sky-ink hover:bg-accent-tint dark:text-sky-hover"
                    onClick={() => { t.action!.onClick(); dismiss(t.id); }}>{t.action.label}</button>
                ) : null}
                <button type="button" aria-label="Dismiss" className="grid size-touch shrink-0 place-items-center rounded-pill text-muted hover:bg-surface-2" onClick={() => dismiss(t.id)}>
                  <X className="size-4" aria-hidden />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

/** const toast = useToast(); toast.show({ title: "Quote archived", action: { label: "Undo", onClick: restore } }) */
export function useToast() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useToast must be used inside <ToastProvider>");
  return v;
}
