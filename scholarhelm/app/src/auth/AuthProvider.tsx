// Holds who is signed in, what they may do (my_context from the server),
// their MFA level, and which of their roles is active right now.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Membership, MyContext } from '../lib/types';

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
    const [{ data, error }, aalRes, factors] = await Promise.all([
      supabase.rpc('my_context'),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);
    if (error) {
      setCtxError(error.message);
      return;
    }
    setCtx(data as MyContext);
    setAal({ current: (aalRes.data?.currentLevel as 'aal1' | 'aal2' | null) ?? null, next: (aalRes.data?.nextLevel as 'aal1' | 'aal2' | null) ?? null });
    setHasVerifiedFactor(Boolean(factors.data?.totp?.some((f) => f.status === 'verified')));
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
    await supabase.auth.signOut({ scope: reason === 'everywhere' ? 'global' : 'local' });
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

/** MFA is required by the database for admins, the Ministry and any staff capability. */
export function mfaRequired(ctx: MyContext | null, active: Membership | null): boolean {
  if (!ctx) return false;
  if (active) return active.needs_mfa;
  return ctx.memberships.some((m) => m.needs_mfa);
}
