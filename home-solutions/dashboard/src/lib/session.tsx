import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, isSupabaseConfigured } from "./supabase";
import { env } from "./env";
import { isRole, type Role } from "./permissions";

/** The signed-in person's row in public.staff (linked 1:1 to auth.users by id). */
export interface StaffRow {
  id: string;
  name: string | null;
  role: Role | null;
  active: boolean;
  branch_id: string | null;
  email?: string | null;
}

interface SessionState {
  session: Session | null;
  user: User | null;
  /** true until the first auth state is known */
  loading: boolean;
}

const SessionContext = createContext<SessionState>({ session: null, user: null, loading: true });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, user: null, loading: isSupabaseConfigured });
  const qc = useQueryClient();

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setState({ session: data.session, user: data.session?.user ?? null, loading: false });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ session, user: session?.user ?? null, loading: false });
      if (event === "SIGNED_OUT") qc.clear();
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [qc]);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

/** Auth session (Supabase). */
export function useSession(): SessionState {
  return useContext(SessionContext);
}

/* --------------------------------------------------------------------------------------
 * DEV-ONLY MOCK. When the public.staff table does not exist yet, set
 * VITE_DEV_MOCK_STAFF_ROLE=owner (or any role) in .env.local and run `npm run dev`.
 * env.devMockStaffRole is forced to "" in production builds (import.meta.env.DEV),
 * so this can never grant a role in a deployed app. Remove once staff exists everywhere.
 * ------------------------------------------------------------------------------------ */
function devMockStaff(user: User): StaffRow | null {
  const r = env.devMockStaffRole;
  if (!r || !isRole(r)) return null;
  return { id: user.id, name: (user.email ?? "Dev user").split("@")[0] ?? "Dev user", role: r, active: true, branch_id: null, email: user.email };
}

export type StaffStatus = "signed_out" | "loading" | "active" | "waiting" | "error";

export interface StaffState {
  status: StaffStatus;
  staff: StaffRow | null;
  role: Role | null;
  error: Error | null;
  isMock: boolean;
}

/**
 * The staff row for the signed-in user. No row / inactive / role null ⇒ status "waiting"
 * (the "Your account is waiting for the owner to activate it" screen).
 */
export function useStaff(): StaffState {
  const { user, loading } = useSession();
  const mock = useMemo(() => (user ? devMockStaff(user) : null), [user]);

  const q = useQuery({
    queryKey: ["staff", "me", user?.id],
    enabled: Boolean(user) && !mock,
    staleTime: 60_000,
    queryFn: async (): Promise<StaffRow | null> => {
      const { data, error } = await supabase
        .from("staff")
        .select("id, name, role, active, branch_id")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) {
        // Table not created yet (PGRST205 / 42P01) => treat as "not activated" rather than crash.
        if (error.code === "PGRST205" || error.code === "42P01") return null;
        throw new Error(error.message);
      }
      if (!data) return null;
      const row = data as Record<string, unknown>;
      return {
        id: String(row.id),
        name: (row.name as string | null) ?? null,
        role: isRole(row.role) ? row.role : null,
        active: Boolean(row.active),
        branch_id: (row.branch_id as string | null) ?? null,
        email: user!.email ?? null
      };
    }
  });

  return useMemo<StaffState>(() => {
    if (loading) return { status: "loading", staff: null, role: null, error: null, isMock: false };
    if (!user) return { status: "signed_out", staff: null, role: null, error: null, isMock: false };
    if (mock) return { status: "active", staff: mock, role: mock.role, error: null, isMock: true };
    if (q.isPending) return { status: "loading", staff: null, role: null, error: null, isMock: false };
    if (q.isError) return { status: "error", staff: null, role: null, error: q.error as Error, isMock: false };
    const s = q.data ?? null;
    if (!s || !s.active || !s.role) return { status: "waiting", staff: s, role: null, error: null, isMock: false };
    return { status: "active", staff: s, role: s.role, error: null, isMock: false };
  }, [loading, user, mock, q.isPending, q.isError, q.error, q.data]);
}

export async function signOut() {
  await supabase.auth.signOut();
}

/** Display name: staff name, else the part of the email before @. */
export function displayName(staff: StaffRow | null, user: User | null): string {
  return staff?.name?.trim() || user?.email?.split("@")[0] || "Staff";
}
