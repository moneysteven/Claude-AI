// The old driver "remembered phone" (decision 69, replaced on 14 December
// 2026: there is no driver role, and drivers type the authenticator code at
// every sign-in). The server once gave a driver's phone a secret, kept here
// under "scholarhelm-phone:<user>". Step 3: any such secret is removed from
// the phone when the app starts, and the app no longer asks for or uses one.

const key = (uid: string) => `scholarhelm-phone:${uid}`;

export interface PhoneSecret { token: string; expires_at: string }

export function readPhoneSecret(uid: string, now = Date.now()): PhoneSecret | null {
  try {
    const v = JSON.parse(localStorage.getItem(key(uid)) ?? 'null') as PhoneSecret | null;
    if (!v || !/^[0-9a-f]{64}$/.test(v.token) || new Date(v.expires_at).getTime() <= now) return null;
    return v;
  } catch {
    return null;
  }
}

export function savePhoneSecret(uid: string, s: PhoneSecret): void {
  try {
    localStorage.setItem(key(uid), JSON.stringify(s));
  } catch {
    /* storage blocked: the code is asked for again next time */
  }
}

export function clearPhoneSecret(uid: string): void {
  try {
    localStorage.removeItem(key(uid));
  } catch {
    /* ignore */
  }
}

/** Removes every old remembered-phone secret from this device. Called when the app starts. */
export function clearAllPhoneSecrets(): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith('scholarhelm-phone:')) localStorage.removeItem(k);
    }
  } catch {
    /* storage blocked: nothing stored */
  }
}
