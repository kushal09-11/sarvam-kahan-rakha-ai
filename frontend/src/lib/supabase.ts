import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, isSupabaseConfigured } from "./env";

let cachedClient: SupabaseClient | null = null;

/**
 * Browser Supabase client restricted strictly to Auth (login, signup, logout,
 * session persistence and token refresh). Never query learner tables directly
 * from the frontend — FastAPI is the single source of truth.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}
