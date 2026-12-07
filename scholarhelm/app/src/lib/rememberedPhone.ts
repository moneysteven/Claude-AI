// Drivers confirm with the authenticator app once per phone; the phone is
// then remembered for 30 days (owner decision). The server gives the phone
// a secret once; only its fingerprint is kept on the server. The secret is
// kept here, for this person only, and is not wiped on sign-out (that is
// the point: the next sign-in on this phone needs no code). "Sign out
// everywhere" and "Forget this phone" make the server forget it.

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
