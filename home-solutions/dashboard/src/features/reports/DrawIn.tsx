import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE_CSS, prefersReducedMotion } from "@/lib/motion";

/**
 * Same behaviour as the shared <ChartDrawIn> (draws in ONCE, left to right, 600ms; reduced motion:
 * 120ms fade), but it observes an UNCLIPPED outer box. The shared component observes the element it
 * clips with `inset(0 100% 0 0)`; Chromium measures that as zero visible area, so its 0.25 threshold
 * is never reached and the chart stays hidden (reported under SHARED CHANGES NEEDED).
 */
export function DrawIn({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const el = outer.current, target = inner.current;
    if (!el || !target || done) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const anim = prefersReducedMotion()
        ? target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: "both" })
        : target.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], { duration: 600, easing: EASE_CSS, fill: "both" });
      anim.onfinish = () => { setDone(true); anim.cancel(); };
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [done]);
  return (
    <div ref={outer} className={className} role={label ? "img" : undefined} aria-label={label}>
      <div ref={inner} style={done ? undefined : prefersReducedMotion() ? { opacity: 0 } : { clipPath: "inset(0 100% 0 0)" }}>{children}</div>
    </div>
  );
}
