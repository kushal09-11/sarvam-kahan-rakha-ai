"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAuth } from "@/hooks/useAuth";
import { getErrorMessage } from "@/lib/errors";

function LoginForm() {
  const { signIn, session, loading, configured, demoMode } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const expired = searchParams.get("expired") === "1";

  const [email, setEmail] = useState(demoMode ? "anu@college.edu" : "");
  const [password, setPassword] = useState(demoMode ? "preview-pass" : "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session) {
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
    }
  }, [loading, session, router, nextPath]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email, password);
      router.replace(nextPath.startsWith("/") ? nextPath : "/dashboard");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="shadow-sm">
      <CardContent className="pt-6 sm:pt-8">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Sign in to SkillSathi AI</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Pick up where you left off in your practice loop.
        </p>

        {expired && (
          <InfoBanner
            tone="warning"
            message="Your previous session expired. Sign in again to continue."
            className="mt-4"
          />
        )}

        {!configured && (
          <InfoBanner
            tone="warning"
            title="Supabase Auth not configured"
            message="Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to frontend/.env.local before signing in."
            className="mt-4"
          />
        )}

        {demoMode && (
          <InfoBanner
            tone="info"
            title="Demo preview active"
            message="Submit the prefilled credentials to preview the full learner journey using local simulated data."
            className="mt-4"
          />
        )}

        {error && <ErrorBanner title="Sign in failed" message={error} className="mt-4" />}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <Label htmlFor="login-email" required>
              Email address
            </Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <Label htmlFor="login-password" required>
              Password
            </Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button
            type="submit"
            size="lg"
            loading={submitting}
            rightIcon={<ArrowRight className="h-4 w-4" />}
            className="w-full mt-2"
          >
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to SkillSathi AI?{" "}
          <Link href="/signup" className="font-semibold text-blue-700 hover:text-blue-800">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Card className="p-8 text-center text-sm text-slate-500">Loading sign in…</Card>}>
      <LoginForm />
    </Suspense>
  );
}
