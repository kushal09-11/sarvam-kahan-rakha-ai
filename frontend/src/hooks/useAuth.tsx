"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import {
  type AuthSessionSummary,
  getActiveSession,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  toSummary,
} from "@/lib/auth";
import { env, isSupabaseConfigured } from "@/lib/env";
import { getErrorMessage } from "@/lib/errors";
import { getSupabaseClient } from "@/lib/supabase";
import type { ProfileRow } from "@/types/api";

interface AuthContextValue {
  session: AuthSessionSummary | null;
  profile: ProfileRow | null;
  loading: boolean;
  profileError: string | null;
  configured: boolean;
  demoMode: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSessionSummary | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const configured = env.demoMode || isSupabaseConfigured();

  const loadProfile = useCallback(async () => {
    try {
      setProfileError(null);
      const data = await apiClient.getProfile();
      setProfile(data);
    } catch (err) {
      setProfileError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      const current = await getActiveSession();
      if (!active) return;
      setSession(current);
      if (current) {
        await loadProfile();
      }
      if (active) setLoading(false);
    }

    init();

    const client = env.demoMode ? null : getSupabaseClient();
    const subscription = client
      ? client.auth.onAuthStateChange((_event, nextSession) => {
          if (!active) return;
          const summary = toSummary(nextSession);
          setSession(summary);
          if (summary) {
            void loadProfile();
          } else {
            setProfile(null);
            setProfileError(null);
          }
        }).data.subscription
      : null;

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const next = await signInWithEmail(email, password);
      setSession(next);
      await loadProfile();
    },
    [loadProfile]
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      const result = await signUpWithEmail(email, password, fullName);
      if (result.session) {
        setSession(result.session);
        if (fullName.trim()) {
          try {
            const updated = await apiClient.updateProfile({ full_name: fullName.trim() });
            setProfile(updated);
          } catch {
            await loadProfile();
          }
        } else {
          await loadProfile();
        }
      }
      return { needsEmailConfirmation: result.needsEmailConfirmation };
    },
    [loadProfile]
  );

  const signOut = useCallback(async () => {
    await signOutUser();
    setSession(null);
    setProfile(null);
    setProfileError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        profileError,
        configured,
        demoMode: env.demoMode,
        signIn,
        signUp,
        signOut,
        refreshProfile: loadProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
