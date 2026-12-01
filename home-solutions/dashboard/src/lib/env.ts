// Public runtime config. Keys come ONLY from env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).
// Never hard-code keys in src. Only the anon/publishable key is ever exposed to the browser.
export const env = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? "",
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? "",
  /** DEV ONLY mock staff role, see src/lib/session.tsx. Always "" in production builds. */
  devMockStaffRole: import.meta.env.DEV ? ((import.meta.env.VITE_DEV_MOCK_STAFF_ROLE as string | undefined)?.trim() ?? "") : ""
};
export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
