// "Shared computer, don't save": for staff signing in on a computer other
// people use (a staff room or office PC).
// - The sign-in is kept for this browser tab only (sessionStorage), so
//   closing the tab or the browser signs the person out.
// - No saved copies are kept, encrypted or not.
// The choice itself lasts only for this tab.

const FLAG = 'scholarhelm-no-save';

function session(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
function local(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isSharedDevice(): boolean {
  return session()?.getItem(FLAG) === '1';
}

export function setSharedDevice(on: boolean): void {
  const s = session();
  if (!s) return;
  if (on) s.setItem(FLAG, '1');
  else s.removeItem(FLAG);
}

/** The key auth-js keeps the sign-in under (see supabase.ts). */
export const AUTH_KEY = 'scholarhelm-auth';

/**
 * Where the sign-in is kept: this tab only on a shared computer, otherwise
 * on the device, where it stays until the person signs out (owner, 15
 * December 2026: no sign-out after time away).
 */
export const authStorage = {
  getItem(key: string): string | null {
    return (isSharedDevice() ? session() : local())?.getItem(key) ?? null;
  },
  setItem(key: string, value: string): void {
    if (isSharedDevice()) {
      session()?.setItem(key, value);
      local()?.removeItem(key);
      return;
    }
    local()?.setItem(key, value);
  },
  removeItem(key: string): void {
    session()?.removeItem(key);
    local()?.removeItem(key);
  },
};
