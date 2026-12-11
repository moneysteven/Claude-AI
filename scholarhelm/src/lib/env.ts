/**
 * Build flags.
 * IS_DEMO: the demo build shows the "Demo" chip and the demo note, and uses
 * invented data only. Stage 0 is always a demo build. Set VITE_DEMO=false for
 * a real build once Stage 1 sign-in and the database exist.
 */
export const IS_DEMO: boolean = import.meta.env.VITE_DEMO !== 'false';
