// DEMO_MODE, the one switch between the demo and the live app (Stage 1, Checkpoint 4; 1 January 2027).
//
// Two keys must both be turned for the app to be "live", so it cannot go live by accident:
//   1. this build setting, VITE_DEMO_MODE (default: demo). Only the exact word "false" turns it off.
//   2. the database switch the owner already has, app_settings.live_mode (returned by app_status).
// While either says demo, every screen shows the "Demo data – not real" pill, the sign-in page offers
// the demo test accounts, and About says "Demo mode".
//
// The robot check follows it: in demo mode it runs only when the build has a Turnstile site key
// (none locally, so it is bypassed); a live build (VITE_DEMO_MODE=false) refuses to build without a
// site key (vite.config.ts), and the Turnstile SECRET lives only in the Supabase dashboard.
export const DEMO_MODE: boolean = (import.meta.env.VITE_DEMO_MODE as string | undefined)?.trim() !== 'false';

/** Live only when the build AND the database both say live. */
export function isLive(status: { live_mode?: boolean } | null | undefined, demoBuild = DEMO_MODE): boolean {
  return !demoBuild && status?.live_mode === true;
}

export { liveBuildProblem } from './liveBuild';
