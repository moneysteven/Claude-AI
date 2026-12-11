/**
 * Haptics (Part 2.10).
 *  - Native apps (Stage 6): the free @capacitor/haptics plugin. Not installed yet.
 *  - Android web: navigator.vibrate.
 *  - iPhone Safari: there is no web API, so nothing happens. This is a real limit, not a bug.
 */
export type HapticKind = 'light' | 'success' | 'warning';

const PATTERN: Record<HapticKind, number | number[]> = { light: 8, success: [10, 40, 14], warning: [24, 60, 24] };

export function haptic(kind: HapticKind): void {
  if (typeof navigator === 'undefined') return;
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  if (typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(PATTERN[kind]);
    } catch {
      /* Some browsers throw when vibration is blocked; haptics are optional. */
    }
  }
}
