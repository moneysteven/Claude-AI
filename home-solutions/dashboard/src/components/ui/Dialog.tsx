import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { useFocusTrap } from "./useFocusTrap";
import { EASE, DUR, useReducedMotion } from "@/lib/motion";

/**
 * Modal dialog. Per the brief, use a REAL confirmation only for void / refund / delete;
 * everything reversible uses an Undo toast instead (see useToast).
 */
export function Dialog({ open, onClose, title, description, children, footer, size = "md" }: {
  open: boolean; onClose: () => void; title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  useFocusTrap(ref, open, onClose);
  const w = size === "sm" ? "max-w-[420px]" : size === "lg" ? "max-w-[760px]" : "max-w-[560px]";
  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-navy/50" onClick={onClose} aria-hidden
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? DUR.reduced : DUR.ui }} />
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={description ? `${id}-d` : undefined} tabIndex={-1}
            className={`card relative w-full ${w} max-h-[calc(100dvh-32px)] overflow-auto p-0 shadow-pop outline-none`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }} transition={{ duration: reduced ? DUR.reduced : DUR.ui, ease: EASE }}>
            <div className="flex items-start justify-between gap-4 px-6 pt-5">
              <div>
                <h2 id={`${id}-t`} className="text-[19px] font-bold">{title}</h2>
                {description ? <div id={`${id}-d`} className="mt-1 text-[14.5px] text-muted">{description}</div> : null}
              </div>
              <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2 -mt-1" />
            </div>
            {children ? <div className="px-6 pt-4">{children}</div> : null}
            <div className="flex flex-wrap justify-end gap-2 px-6 pb-5 pt-5">{footer}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}

/** Destructive confirmation (void / refund / delete only). The confirm button says exactly what happens. */
export function ConfirmDialog({ open, onCancel, onConfirm, title, description, confirmLabel, busy }: {
  open: boolean; onCancel: () => void; onConfirm: () => void; title: string; description: ReactNode; confirmLabel: string; busy?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={title} description={description} size="sm"
      footer={<>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
      </>} />
  );
}
