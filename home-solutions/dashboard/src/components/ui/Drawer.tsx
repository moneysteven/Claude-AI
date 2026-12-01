import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";
import { useFocusTrap } from "./useFocusTrap";
import { EASE, DUR, useReducedMotion } from "@/lib/motion";

/** Side panel (right on desktop, bottom sheet when side="bottom", e.g. the phone "More" sheet). */
export function Drawer({ open, onClose, title, children, footer, side = "right", width = 440 }: {
  open: boolean; onClose: () => void; title: string; children?: ReactNode; footer?: ReactNode; side?: "right" | "bottom"; width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  useFocusTrap(ref, open, onClose);
  const from = reduced ? { opacity: 0 } : side === "right" ? { x: "100%" } : { y: "100%" };
  const to = reduced ? { opacity: 1 } : side === "right" ? { x: 0 } : { y: 0 };
  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[70]">
          <motion.div className="absolute inset-0 bg-navy/45" onClick={onClose} aria-hidden
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? DUR.reduced : DUR.ui }} />
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} tabIndex={-1}
            className={side === "right"
              ? "absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-surface shadow-pop outline-none"
              : "absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-[16px] border-t border-line bg-surface shadow-pop outline-none pb-[env(safe-area-inset-bottom)]"}
            style={side === "right" ? { maxWidth: width } : undefined}
            initial={from} animate={to} exit={from} transition={{ duration: reduced ? DUR.reduced : DUR.slow, ease: EASE }}>
            {side === "bottom" ? <span className="mx-auto mt-2 h-1 w-10 rounded-pill bg-line-strong" aria-hidden /> : null}
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
              <h2 id={`${id}-t`} className="text-[17px] font-bold">{title}</h2>
              <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2" />
            </div>
            <div className="flex-1 overflow-auto px-5 py-4 scroll-thin">{children}</div>
            {footer ? <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
