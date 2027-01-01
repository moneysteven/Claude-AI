// The build check for a live build (Stage 1, Checkpoint 4), used by vite.config.ts and src/lib/demoMode.ts.
// Kept apart from demoMode.ts so the build settings can load it without the browser-only import.meta.env.
/** A live build (VITE_DEMO_MODE=false) must have a Turnstile site key: the robot check is on in live mode. */
export function liveBuildProblem(env: Record<string, string | undefined>): string | null {
  const demo = env.VITE_DEMO_MODE?.trim() !== 'false';
  if (demo) return null;
  if (!env.VITE_TURNSTILE_SITE_KEY?.trim()) return 'VITE_DEMO_MODE=false needs VITE_TURNSTILE_SITE_KEY (the public Turnstile site key). The robot check must be on in live mode.';
  return null;
}
