/**
 * Centralized public runtime configuration.
 * Only NEXT_PUBLIC_* variables belong here — never secrets.
 */

export const env = {
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, ""),
  supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, ""),
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  demoMode: process.env.NEXT_PUBLIC_DEMO_MODE === "true",
} as const;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseAnonKey &&
      !env.supabaseUrl.includes("YOUR_PROJECT")
  );
}
