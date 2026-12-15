// Holds who is signed in, what they may do (my_context from the server),
// their MFA level, and which of their roles is active right now.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/auth-js';
import { supabase } from '../lib/supabase';
import { isNetworkError, readCache, setCacheUser, wipeSavedCopies, writeCache } from '../lib/offlineCache';
import type { Membership, MyContext } from '../lib/types';
import { clearPhoneSecret, readPhoneSecret, savePhoneSecret, type PhoneSecret } from '../lib/rememberedPhone';
import { isSharedDevice } from '../lib/sharedDevice';

const refusedThisTab = new Set<string>();

/** Drivers: use the remembered phone, or remember this one after the code. Returns the context to show. */
async function rememberedPhoneStep(uid: string, ctx: MyContext, aal: 'aal1' | 'aal2' | null): Promise<MyContext> {
  if (!ctx.memberships.some((m) => m.mfa_rule === 'once_per_phone')) return ctx;
  try {
    if (aal !== 'aal2' && !ctx.remembered_phone) {
      const saved = readPhoneSecret(uid);
      if (!saved) return ctx;
      const { data, error } = await supabase.rpc('use_remembered_phone', { p_token: saved.token });
      if (error) return ctx;
      if (data !== true) {
        clearPhoneSecret(uid);
        return ctx;
      }
      const again = await supabase.rpc('my_context');
      return again.error ? { ...ctx, remembered_phone: true } : (again.data as MyContext);
    }
    if (aal === 'aal2' && !isSharedDevice() && !readPhoneSecret(uid, Date.now() + 24 * 3600 * 1000) && !refusedThisTab.has(uid)) {
      const { data, error } = await supabase.rpc('remember_this_phone', { p_label: null });
      if (!error && data) savePhoneSecret(uid, data as PhoneSecret);
      // Refused (for example the daily limit): do not ask again on every screen.
      else if (error) refusedThisTab.add(uid);
    }
  } catch {
    /* no signal: the code is asked for as usual */
  }
  return ctx;
}

export type SignOutReason = 'idle' | 'user' | 'everywhere' | 'expired';

interface AuthValue {
  ready: boolean;                    // first session check finished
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
  const [session, setSession] = useState<Session | null>(null);
  const [ctx, setCtx] = useState<MyContext | null>(null);
  const [ctxError, setCtxError] = useState<string | null>(null);
  const [aal, setAal] = useState<AuthValue['aal']>({ current: null, next: null });
  const [hasVerifiedFactor, setHasVerifiedFactor] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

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
    const ctxNow = await rememberedPhoneStep(s.user.id, data as MyContext, aalNow.current);
    void writeCache('my_context', '{}', { ctx: ctxNow, factor });
    setCtx(ctxNow);
    setAal(aalNow);
    setHasVerifiedFactor(factor);
    setActiveId(readActive(s.user.id));
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await loadContext(data.session);
      if (mounted) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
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
  }, [loadContext]);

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
      // Every remembered driver phone is forgotten too.
      await supabase.rpc('forget_my_phones').then(() => undefined, () => undefined);
      const { data: sd } = await supabase.auth.getSession();
      if (sd.session) clearPhoneSecret(sd.session.user.id);
    }
    setCacheUser(null);
    await wipeSavedCopies();
    await supabase.auth.signOut({ scope: reason === 'everywhere' ? 'global' : 'local' });
    await wipeSavedCopies();
    setCtx(null);
    setSession(null);
  }, []);

  const active = useMemo<Membership | null>(() => {
    const list = ctx?.memberships ?? [];
    if (list.length === 1) return list[0] ?? null;
    return list.find((m) => m.membership_id === activeId) ?? null;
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
    ready, session, ctx, ctxError, aal, hasVerifiedFactor, recovery, active, setActive, refresh, signOut,
    clearRecovery: () => setRecovery(false),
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
