// View Transitions API helpers with graceful fallback (DASHBOARD-BRIEF §6:
// "a quote card expands into the quote editor"). Browsers without the API just navigate.
//
// Shared-element morph, two steps:
//  1. Give the source element and the destination element the SAME name:
//       <article style={vtName("quote", q.id)}> … (on the board card)
//       <section style={vtName("quote", id)}> …  (on the editor)
//  2. Navigate with a transition:
//       <Link to={`/quotes/${q.id}`} viewTransition>   (react-router built-in), or
//       const go = useTransitionNavigate(); go(`/quotes/${q.id}`)
// Names must be unique on the page at any moment, so only name the clicked card.
import type { CSSProperties } from "react";
import { flushSync } from "react-dom";
import { useNavigate, type NavigateOptions, type To } from "react-router-dom";
import { prefersReducedMotion } from "./index";

export const supportsViewTransitions = () =>
  typeof document !== "undefined" && typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === "function";

/** style={{ viewTransitionName }} for a shared element. kind = "quote" | "job" | "customer" … */
export function vtName(kind: string, id: string | number): CSSProperties {
  return { viewTransitionName: `${kind}-${String(id).replace(/[^a-zA-Z0-9_-]/g, "")}` } as CSSProperties;
}

/** Run a DOM update inside a view transition when available (and motion allowed). */
export function withViewTransition(update: () => void): void {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!supportsViewTransitions() || prefersReducedMotion()) { update(); return; }
  doc.startViewTransition!(() => { flushSync(update); });
}

/** navigate() that uses a view transition when supported (react-router's viewTransition flag). */
export function useTransitionNavigate() {
  const navigate = useNavigate();
  return (to: To, opts?: NavigateOptions) => navigate(to, { ...opts, viewTransition: supportsViewTransitions() && !prefersReducedMotion() });
}
