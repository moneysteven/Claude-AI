import { motion } from "motion/react";
import { EASE, useReducedMotion } from "@/lib/motion";

/** Payment-success checkmark: the circle and tick draw themselves (SVG stroke, 400ms). */
export function CheckmarkDraw({ size = 72, label = "Payment recorded", className }: { size?: number; label?: string; className?: string }) {
  const reduced = useReducedMotion();
  // Whole draw ends at 400ms: circle 0 to 260ms, tick 180 to 400ms.
  const draw = (delay: number, duration: number) => (reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.12 } }
    : { initial: { pathLength: 0, opacity: 1 }, animate: { pathLength: 1, opacity: 1 }, transition: { duration, ease: EASE, delay } });
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" role="img" aria-label={label} className={className}>
      <motion.circle cx="36" cy="36" r="32" fill="none" stroke="#1F8A4C" strokeWidth="3" strokeLinecap="round" {...draw(0, 0.26)} style={{ rotate: -90, transformOrigin: "center" }} />
      <motion.path d="M22 37.5 31.5 47 50 27" fill="none" stroke="#1F8A4C" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" {...draw(0.18, 0.22)} />
    </svg>
  );
}
