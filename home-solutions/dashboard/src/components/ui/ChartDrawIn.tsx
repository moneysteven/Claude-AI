import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE_CSS, prefersReducedMotion } from "@/lib/motion";

/**
 * Wrap any chart (Recharts/ECharts/SVG): it draws in ONCE, left to right, the first time it
 * scrolls into view (clip-path reveal, 600ms). Reduced motion: 120ms fade.
 * Turn the chart library's own animation off to avoid double animation.
 */
export function ChartDrawIn({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  // Observe the unclipped outer box and animate the inner one: a fully clipped element never
  // reports as intersecting in Chromium, so observing it directly left charts hidden forever.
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
