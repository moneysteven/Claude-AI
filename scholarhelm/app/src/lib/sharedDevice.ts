// "Shared computer, don't save": for staff signing in on a computer other
// people use (a staff room or office PC).
// - The sign-in is kept for this browser tab only (sessionStorage), so
//   closing the tab or the browser signs the person out.
// - No saved copies are kept, encrypted or not.
// The choice itself lasts only for this tab.

import { SEALED_PREFIX, hasWrappingKey, pinDeviceId, seal, unseal } from './pin';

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

/** A phone with a PIN keeps its sign-in only encrypted (lib/pin.ts). Is there one waiting for the PIN? */
export function hasSealedSession(): boolean {
  return local()?.getItem(AUTH_KEY)?.startsWith(SEALED_PREFIX) ?? false;
}

/**
 * Where the sign-in is kept: this tab only on a shared computer, otherwise
 * on the device. On a phone with a PIN, the sign-in (with its refresh
 * token) is written only encrypted with the PIN's wrapping key, and can be
 * read back only while that key is in memory (step 3, "Phone PIN").
 */
export const authStorage = {
  getItem(key: string): string | null | Promise<string | null> {
    const v = (isSharedDevice() ? session() : local())?.getItem(key) ?? null;
    if (v?.startsWith(SEALED_PREFIX)) return hasWrappingKey() ? unseal(v) : null;
    return v;
  },
  setItem(key: string, value: string): void | Promise<void> {
    if (isSharedDevice()) {
      session()?.setItem(key, value);
      local()?.removeItem(key);
      return;
    }
    if (key === AUTH_KEY && pinDeviceId()) {
      // Never written in the clear on a phone with a PIN. Without the key
      // (locked) the newer sign-in stays in memory only until the PIN is used.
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
