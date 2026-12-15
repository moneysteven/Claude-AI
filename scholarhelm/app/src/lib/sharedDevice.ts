// "Shared computer, don't save": for staff signing in on a computer other
// people use (a staff room or office PC).
// - The sign-in is kept for this browser tab only (sessionStorage), so
//   closing the tab or the browser signs the person out.
// - No saved copies are kept, encrypted or not.
// The choice itself lasts only for this tab.

import { SEALED_PREFIX, hasKey, seal, unlockIsOn, unseal } from './unlock';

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

/** Unlock is on and the saved sign-in is waiting, encrypted, for Face ID or fingerprint (lib/unlock.ts). */
export function hasLockedSession(): boolean {
  return (local()?.getItem(AUTH_KEY)?.startsWith(SEALED_PREFIX) ?? false) && !hasKey();
}

/**
 * Where the sign-in is kept: this tab only on a shared computer, otherwise
 * on the device, where it stays until the person signs out (owner, 15
 * December 2026: no sign-out after time away). With Face ID or fingerprint
 * unlock on, the sign-in (with its refresh token) is written only
 * encrypted, and read back only after the phone has checked the person
 * and the server has given back the key (lib/unlock.ts).
 */
export const authStorage = {
  getItem(key: string): string | null | Promise<string | null> {
    const v = (isSharedDevice() ? session() : local())?.getItem(key) ?? null;
    if (v?.startsWith(SEALED_PREFIX)) return hasKey() ? unseal(v) : null;
    return v;
  },
  setItem(key: string, value: string): void | Promise<void> {
    if (isSharedDevice()) {
      session()?.setItem(key, value);
      local()?.removeItem(key);
      return;
    }
    if (key === AUTH_KEY && unlockIsOn()) {
      // Never written in the clear while unlock is on. Without the key
      // (still locked) nothing is written; the saved copy stays as it was.
      return seal(value).then((sealed) => {
        if (sealed) local()?.setItem(key, sealed);
      });
    }
    local()?.setItem(key, value);
  },
  removeItem(key: string): void {
    session()?.removeItem(key);
    local()?.removeItem(key);
  },
};
