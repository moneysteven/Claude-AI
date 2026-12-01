import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE_CSS, prefersReducedMotion } from "@/lib/motion";

/**
 * Wrap any chart (Recharts/ECharts/SVG): it draws in ONCE, left to right, the first time it
 * scrolls into view (clip-path reveal, 600ms). Reduced motion: 120ms fade.
 * Turn the chart library's own animation off to avoid double animation.
 */
export function ChartDrawIn({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || done) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const anim = prefersReducedMotion()
        ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: "both" })
        : el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], { duration: 600, easing: EASE_CSS, fill: "both" });
      anim.onfinish = () => setDone(true);
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [done]);
  return <div ref={ref} className={className} role={label ? "img" : undefined} aria-label={label} style={done ? undefined : { clipPath: "inset(0 100% 0 0)" }}>{children}</div>;
}
