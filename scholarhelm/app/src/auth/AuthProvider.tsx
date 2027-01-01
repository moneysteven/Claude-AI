// Holds who is signed in, what they may do (my_context from the server),
// their MFA level, and which of their roles is active right now.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/auth-js';
import { supabase } from '../lib/supabase';
import { whenScreenReady } from '../lib/ready';
import { isNetworkError, readCache, setCacheUser, wipeSavedCopies, writeCache } from '../lib/offlineCache';
import type { Membership, MyContext } from '../lib/types';
import { clearAllPhoneSecrets } from '../lib/rememberedPhone';
import { AUTH_KEY, authStorage, hasLockedSession } from '../lib/sharedDevice';
import { forgetTrustedDevice, showTrustedDevice } from '../lib/trustedDevice';
import { forgetUnlockHere } from '../lib/unlock';
import { clearQuickLock } from '../lib/appLock';

export type SignOutReason = 'user' | 'everywhere' | 'expired' | 'deleted';

interface AuthValue {
  ready: boolean;                    // first session check finished
  /** Face ID or fingerprint unlock is on: the saved sign-in waits, encrypted, for the phone to check the person. */
  locked: boolean;
  /** After the phone and the server said yes: open the saved sign-in. */
  openUnlocked: () => Promise<boolean>;
  /** From the lock screen: forget the saved sign-in on this device and go to the sign-in screen. */
  signOutLocked: () => Promise<void>;
  session: Session | null;
  ctx: MyContext | null;
  ctxError: string | null;
  aal: { current: 'aal1' | 'aal2' | null; next: 'aal1' | 'aal2' | null };
  hasVerifiedFactor: boolean;
  recovery: boolean;                 // arrived from a password-reset link
  active: Membership | null;
  setActive: (membershipId: string) => void;
  refresh: () => Promise<void>;
  signOut: (reason?: SignOutReason) => Promise<void>;
  clearRecovery: () => void;
  /** Backup codes just made: shown once, on their own screen, until the person says they saved them. */
  backupCodes: string[] | null;
  showBackupCodes: (codes: string[] | null) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

const activeKey = (userId: string) => `scholarhelm-active-role:${userId}`;
export const SIGNOUT_REASON_KEY = 'scholarhelm-signout-reason';

function readActive(userId: string): string | null {
  try {
    return localStorage.getItem(activeKey(userId));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [ctx, setCtx] = useState<MyContext | null>(null);
  const [ctxError, setCtxError] = useState<string | null>(null);
  const [aal, setAal] = useState<AuthValue['aal']>({ current: null, next: null });
  const [hasVerifiedFactor, setHasVerifiedFactor] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);

  const loadContext = useCallback(async (s: Session | null) => {
    if (!s) {
      setCtx(null);
      setAal({ current: null, next: null });
      setHasVerifiedFactor(false);
      return;
    }
    setCtxError(null);
    setCacheUser(s.user.id);
    const [{ data, error }, aalRes, factors] = await Promise.all([
      supabase.rpc('my_context'),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);
    const aalNow = { current: (aalRes.data?.currentLevel as 'aal1' | 'aal2' | null) ?? null, next: (aalRes.data?.nextLevel as 'aal1' | 'aal2' | null) ?? null };
    if (error) {
      // No signal: open with the account details saved at the last sign-in on this phone.
      const saved = isNetworkError(error.message) ? await readCache<{ ctx: MyContext; factor: boolean }>('my_context', '{}') : null;
      if (!saved) {
        setCtxError(error.message);
        return;
      }
      setCtx(saved.data.ctx);
      setAal(aalNow);
      setHasVerifiedFactor(saved.data.factor);
      setActiveId(readActive(s.user.id));
      return;
    }
    const factor = Boolean(factors.data?.totp?.some((f) => f.status === 'verified'));
    let ctxNow = data as MyContext;
    // A new sign-in on a device the server trusts: show the server the
    // device's secret. Only the server's answer (my_context.mfa) lets the
    // app skip the code screen.
    if (factor && aalNow.current !== 'aal2' && !ctxNow.mfa && (await showTrustedDevice(s.user.id))) {
      const again = await supabase.rpc('my_context');
      if (!again.error) ctxNow = again.data as MyContext;
    }
    void writeCache('my_context', '{}', { ctx: ctxNow, factor });
    // Keep the same object when nothing changed, so screens opened from the
    // saved copy do not fetch their data a second time.
    setCtx((prev) => (prev && JSON.stringify(prev) === JSON.stringify(ctxNow) ? prev : ctxNow));
    setAal((prev) => (prev.current === aalNow.current && prev.next === aalNow.next ? prev : aalNow));
    setHasVerifiedFactor(factor);
    setActiveId(readActive(s.user.id));
  }, []);

  /** Shows the saved account details for this person, if there are any. */
  const openFromSaved = useCallback(async (s: Session): Promise<boolean> => {
    setCacheUser(s.user.id);
    const saved = await readCache<{ ctx: MyContext; factor: boolean }>('my_context', '{}');
    if (!saved || saved.data.ctx?.user_id !== s.user.id) return false;
    const { data: aalRes } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    setCtx(saved.data.ctx);
    setAal({ current: (aalRes?.currentLevel as 'aal1' | 'aal2' | null) ?? null, next: (aalRes?.nextLevel as 'aal1' | 'aal2' | null) ?? null });
    setHasVerifiedFactor(saved.data.factor);
    setActiveId(readActive(s.user.id));
    return true;
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (!data.session && hasLockedSession()) {
        setLocked(true);
        setReady(true);
        return;
      }
      // Open at once from the account details saved on this device at the
      // last visit, and ask the server again alongside the screen's own
      // data. Waiting for the server first made every screen about 0.6 s
      // slower on a phone signal (docs/checks/latest.md, open time). What
      // a person may see is still decided by the server on every request;
      // the saved copy only picks which screen to draw first.
      if (data.session && (await openFromSaved(data.session))) {
        if (mounted) setReady(true);
        const s = data.session;
        void whenScreenReady().then(() => loadContext(s));
        return;
      }
      await loadContext(data.session);
      if (mounted) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // The first session is handled by getSession() above.
      if (event === 'INITIAL_SESSION') return;
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'TOKEN_REFRESHED') {
        setSession(s);
        return;
      }
      setSession(s);
      // Defer the server call: calling Supabase inside this callback can lock up.
      window.setTimeout(() => {
        void loadContext(s);
      }, 0);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadContext, openFromSaved]);

  const openUnlocked = useCallback(async () => {
    const raw = await authStorage.getItem(AUTH_KEY);
    if (!raw) return false;
    try {
      const saved = JSON.parse(raw) as { access_token?: string; refresh_token?: string };
      if (!saved.access_token || !saved.refresh_token) return false;
      const { data, error } = await supabase.auth.setSession({ access_token: saved.access_token, refresh_token: saved.refresh_token });
      if (error || !data.session) return false;
      setLocked(false);
      await loadContext(data.session);
      return true;
    } catch {
      return false;
    }
  }, [loadContext]);

  const signOutLocked = useCallback(async () => {
    // The saved sign-in cannot be read here, so it is simply forgotten on
    // this device; its unlock key stays useless on the server.
    forgetUnlockHere();
    clearQuickLock();
    // Stage 3 (Helm AI, Part 4): the child picked on Home is not kept for the next person on this phone
    // (Helm AI shows "Not your child" for a child id that is not the signed-in parent's own).
    try { localStorage.removeItem('sh.child'); localStorage.removeItem('sh.helm.queue'); } catch { /* storage off */ }
    authStorage.removeItem(AUTH_KEY);
    setCacheUser(null);
    await wipeSavedCopies();
    setLocked(false);
    setSession(null);
  }, []);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    await loadContext(data.session);
  }, [loadContext]);

  const signOut = useCallback(async (reason: SignOutReason = 'user') => {
    try {
      sessionStorage.setItem(SIGNOUT_REASON_KEY, reason);
    } catch {
      /* ignore */
    }
    if (reason === 'everywhere') {
      // The server ends every sign-in of this person (their refresh tokens
      // stop working at once) and forgets every remembered phone.
      await supabase.rpc('sign_out_everywhere').then(() => undefined, () => undefined);
      clearAllPhoneSecrets();
      await forgetTrustedDevice();
    }
    if (reason === 'deleted') {
      // The account is gone on the server (every sign-in ended with it); forget it on this phone too.
      clearAllPhoneSecrets();
      await forgetTrustedDevice();
    }
    // The server deletes this sign-in's unlock key when it ends; the record here goes too.
    forgetUnlockHere();
    clearQuickLock();
    setCacheUser(null);
    await wipeSavedCopies();
    await supabase.auth.signOut({ scope: reason === 'everywhere' ? 'global' : 'local' });
    await wipeSavedCopies();
    setBackupCodes(null);
    setCtx(null);
    setSession(null);
  }, []);

  const active = useMemo<Membership | null>(() => {
    const list = ctx?.memberships ?? [];
    if (list.length === 1) return list[0] ?? null;
    const picked = list.find((m) => m.membership_id === activeId);
    if (picked) return picked;
    // 28 December 2026 (QR parent linking): a parent with children at two schools has a parent
    // membership at each. The family screens follow the child picked in the switcher, so there is
    // nothing to choose: no "Which do you want to use?" when every membership is a parent's.
    if (list.length > 1 && list.every((m) => m.role === 'parent')) return list[0] ?? null;
    return null;
  }, [ctx, activeId]);

  const setActive = useCallback(
    (id: string) => {
      if (session) {
        try {
          localStorage.setItem(activeKey(session.user.id), id);
        } catch {
          /* ignore */
        }
      }
      setActiveId(id);
    },
    [session],
  );

  const value: AuthValue = {
    ready, locked, openUnlocked, signOutLocked, session, ctx, ctxError, aal, hasVerifiedFactor, recovery, active, setActive, refresh, signOut,
    clearRecovery: () => setRecovery(false),
    backupCodes, showBackupCodes: setBackupCodes,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth must be inside AuthProvider');
  return v;
}

/** The authenticator code is required by the database for admins, teachers, drivers (once per phone), the Ministry and any staff capability. */
export function mfaRequired(ctx: MyContext | null, active: Membership | null): boolean {
  if (!ctx) return false;
  if (active) return active.needs_mfa;
  return ctx.memberships.some((m) => m.needs_mfa);
}
