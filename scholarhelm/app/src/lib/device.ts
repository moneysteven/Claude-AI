// Is this a computer or a phone? Step 3: on a computer the sign-in screen
// shows the password first, and there is no PIN or 5-minute lock; on a
// phone (or tablet) Face ID or the PIN comes first. Decided from what the
// browser says about its main pointer and the device name, so a narrow
// computer window still counts as a computer.

export function isComputer(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return false;
  // iPads asking for the desktop site say "Macintosh" but have touch.
  if (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1) return false;
  try {
    return typeof matchMedia === 'undefined' ? true : matchMedia('(pointer: fine)').matches || !matchMedia('(pointer: coarse)').matches;
  } catch {
    return true;
  }
}

export const isPhone = (ua?: string) => !isComputer(ua);
