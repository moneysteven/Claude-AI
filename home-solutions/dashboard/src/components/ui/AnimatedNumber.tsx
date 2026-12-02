import { useEffect, useRef, useState } from "react";
import { animate } from "motion/react";
import { EASE, DUR_MS, prefersReducedMotion } from "@/lib/motion";

/** Rolls from the previous value to the new one over 600ms (instant under reduced motion). */
export function AnimatedNumber({ value, format, className, "aria-hidden": ariaHidden }: { value: number; format: (n: number) => string; className?: string; "aria-hidden"?: boolean }) {
  const prev = useRef(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (from === value) return;
    if (prefersReducedMotion()) { setShown(value); return; }
    const ctl = animate(from, value, { duration: DUR_MS.numberRoll / 1000, ease: EASE, onUpdate: setShown });
    return () => ctl.stop();
  }, [value]);
  return <span className={className} aria-hidden={ariaHidden || undefined}>{format(shown)}</span>;
}
