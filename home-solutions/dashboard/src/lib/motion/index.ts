// Motion system (DASHBOARD-BRIEF §6). One place for every timing, easing and preset.
// Rules: transform + opacity only; 150–320ms for UI, max 600ms for hero moments;
// no bounce on text, no glassmorphism, no confetti, no shimmer everywhere;
// prefers-reduced-motion ⇒ opacity-only fades at 120ms (use the helpers below, they handle it).
import { useReducedMotion, type Transition, type Variants } from "motion/react";

/** cubic-bezier(.22,1,.36,1) — the website's ease-out. */
export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_CSS = "cubic-bezier(.22,1,.36,1)";

/** Durations in seconds (motion) — use ms versions for WAAPI/CSS. */
export const DUR = { fast: 0.15, ui: 0.22, slow: 0.32, hero: 0.6, door: 0.5, reduced: 0.12 } as const;
export const DUR_MS = { fast: 150, ui: 220, slow: 320, hero: 600, door: 500, reduced: 120, numberRoll: 600, checkmark: 400 } as const;

/** Spring for live-feed items and kanban settle. */
export const SPRING: Transition = { type: "spring", stiffness: 300, damping: 30 };

/** How long a fresh live-feed row keeps its sky-tint highlight. */
export const HIGHLIGHT_MS = 2000;

/** Tile entrance stagger: 40ms apart, at most 6 staggered (the rest share the 6th slot). */
export const STAGGER = 0.04;
export const STAGGER_MAX = 6;
export const staggerDelay = (i: number, base = 0) => base + Math.min(i, STAGGER_MAX - 1) * STAGGER;

export const uiTransition = (reduced: boolean | null, d: number = DUR.ui): Transition =>
  reduced ? { duration: DUR.reduced, ease: "linear" } : { duration: d, ease: EASE };

/**
 * Rise 8px + fade. Use with custom={index}:
 *   <motion.div variants={riseIn(reduced)} initial="hidden" animate="show" custom={i} />
 */
export function riseIn(reduced: boolean | null, baseDelay = 0): Variants {
  if (reduced) {
    return { hidden: { opacity: 0 }, show: (i: number = 0) => ({ opacity: 1, transition: { duration: DUR.reduced, delay: staggerDelay(i, baseDelay) / 2 } }) };
  }
  return {
    hidden: { opacity: 0, y: 8 },
    show: (i: number = 0) => ({ opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE, delay: staggerDelay(i, baseDelay) } })
  };
}

/** Fade only (overlays, page content). */
export function fade(reduced: boolean | null): Variants {
  return {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: uiTransition(reduced) },
    exit: { opacity: 0, transition: uiTransition(reduced, DUR.fast) }
  };
}

/** Live-feed item: slides in from above with the spring. */
export function feedItem(reduced: boolean | null): Variants {
  if (reduced) return { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: DUR.reduced } } };
  return { hidden: { opacity: 0, y: -12 }, show: { opacity: 1, y: 0, transition: SPRING } };
}

/** Kanban drag lift: scale 1.02 + shadow (shadow via class), settle with SPRING. */
export const DRAG_LIFT = { scale: 1.02 } as const;

export { useReducedMotion };

/** Non-hook check for WAAPI code paths. */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
