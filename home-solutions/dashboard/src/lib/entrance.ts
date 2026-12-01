// Sign-in → dashboard hand-off (DASHBOARD-BRIEF §6: "doors slide apart to reveal the dashboard, tiles then rise").
// SignIn calls armDoors() after a successful sign-in. The app shell renders <SlidingDoors mode="open"> closed and
// the doors HOLD until the first lazy route has resolved (no route Suspense fallback is mounted), so the doors reveal
// the real screen, never a loading skeleton. Then the doors wait 180ms and part over 500ms (they finish at 0.68s).
// Screens delay their tile entrance (rise 8px + fade, 40ms stagger, max 6) until the doors have finished:
// use entranceDelay() as riseIn()'s baseDelay.
import { useLayoutEffect } from "react";

const KEY = "hs:doors";
/** Door-open timing in seconds: 180ms delay + 500ms slide. Mirrors SlidingDoors (DUR_MS.door). */
export const DOORS_DELAY_S = 0.18;
export const DOORS_SLIDE_S = 0.5;
export const DOORS_END_S = DOORS_DELAY_S + DOORS_SLIDE_S; // 0.68

let pending = false; // doors consumed, still held closed while the first route loads
let startedAt = 0;   // performance.now() when the door-open animation was started

export function armDoors() {
  try { sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
}
/** Returns true once per sign-in (consumes the flag). */
export function consumeDoors(): boolean {
  let v = false;
  try { v = sessionStorage.getItem(KEY) === "1"; sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  if (v) { pending = true; startedAt = 0; }
  return v;
}
/** Called by SlidingDoors when the open animation actually starts. */
export function markDoorsStarted() { pending = false; startedAt = performance.now(); }
/** Called if the doors are dropped without playing (e.g. unmounted). */
export function cancelDoors() { pending = false; }

/** Seconds a screen's entrance should wait so tiles rise only once the doors have finished parting (0.68s after start). */
export function entranceDelay(): number {
  if (pending) return DOORS_END_S + 0.02; // doors still closed: they start on the next frame after this screen mounts
  if (!startedAt) return 0;
  const left = DOORS_END_S - (performance.now() - startedAt) / 1000;
  return left > 0 ? left : 0;
}

// ── Route-loading tracker: route Suspense fallbacks call useRouteLoadingMarker(); SlidingDoors polls isRouteLoading().
let loading = 0;
/** True while a route Suspense fallback is mounted (a screen's code is still loading). */
export const isRouteLoading = () => loading > 0;

export function useRouteLoadingMarker() {
  useLayoutEffect(() => {
    loading++;
    return () => { loading--; };
  }, []);
}
