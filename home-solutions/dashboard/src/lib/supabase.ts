import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { env, isSupabaseConfigured } from "./env";

/**
 * The one typed Supabase client. Import it from here; never call createClient elsewhere.
 * RLS does the access control: the browser only ever holds the anon key + the user's session.
 * When env vars are missing the client points at an unroutable URL and the sign-in screen
 * explains what to set (see isSupabaseConfigured).
 */
export const supabase = createClient<Database>(
  isSupabaseConfigured ? env.supabaseUrl : "http://supabase-not-configured.invalid",
  isSupabaseConfigured ? env.supabaseAnonKey : "missing-anon-key",
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "hs-command-auth" },
    realtime: { params: { eventsPerSecond: 10 } }
  }
);

export { isSupabaseConfigured };
