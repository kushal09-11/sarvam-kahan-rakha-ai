import type { Session, User } from "@supabase/supabase-js";
import { env } from "./env";
import { getSupabaseClient } from "./supabase";

const DEMO_SESSION_KEY = "skillsathi_demo_session_v1";

export interface AuthSessionSummary {
  accessToken: string;
  userId: string;
  email: string | null;
  fullName?: string;
  isDemo: boolean;
}

export async function getActiveSession(): Promise<AuthSessionSummary | null> {
  if (env.demoMode) {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthSessionSummary;
    } catch {
      return null;
    }
  }

  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return toSummary(data.session);
}

export async function refreshAccessToken(): Promise<string | null> {
  if (env.demoMode) {
    const current = await getActiveSession();
    return current?.accessToken ?? null;
  }

  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.refreshSession();
  if (error || !data.session) return null;
  return data.session.access_token;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthSessionSummary> {
  if (env.demoMode) {
    const session: AuthSessionSummary = {
      accessToken: "demo-preview-token",
      userId: "00000000-0000-4000-8000-000000000001",
      email: email.trim().toLowerCase(),
      fullName: "Anu Sharma",
      isDemo: true,
    };
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
    );
  }
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(error.message);
  if (!data.session) throw new Error("Sign-in succeeded without a session token.");
  return toSummary(data.session)!;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<{ session: AuthSessionSummary | null; needsEmailConfirmation: boolean }> {
  if (env.demoMode) {
    const session: AuthSessionSummary = {
      accessToken: "demo-preview-token",
      userId: "00000000-0000-4000-8000-000000000001",
      email: email.trim().toLowerCase(),
      fullName: fullName.trim() || "Learner",
      isDemo: true,
    };
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    return { session, needsEmailConfirmation: false };
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
    );
  }
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  });
  if (error) throw new Error(error.message);
  return {
    session: toSummary(data.session),
    needsEmailConfirmation: !data.session && Boolean(data.user),
  };
}

export async function signOutUser(): Promise<void> {
  if (env.demoMode) {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    }
    return;
  }
  const client = getSupabaseClient();
  if (client) {
    await client.auth.signOut();
  }
}

export function toSummary(session: Session | null): AuthSessionSummary | null {
  if (!session) return null;
  const user: User = session.user;
  return {
    accessToken: session.access_token,
    userId: user.id,
    email: user.email ?? null,
    fullName: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : undefined,
    isDemo: false,
  };
}
