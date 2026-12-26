"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { FieldHint, Input, Label } from "@/components/ui/Input";
import { ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAuth } from "@/hooks/useAuth";
import { getErrorMessage } from "@/lib/errors";

export default function SignupPage() {
  const { signUp, session, loading, configured, demoMode } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  useEffect(() => {
    if (!loading && session) {
      router.replace("/onboarding");
    }
  }, [loading, session, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError("Please enter your name so your coach can personalize your dashboard.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp(email, password, fullName);
      if (result.needsEmailConfirmation) {
        setNeedsConfirmation(true);
      } else {
        router.replace("/onboarding");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (needsConfirmation) {
    return (
      <Card className="shadow-sm">
        <CardContent className="pt-8 pb-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">Check your email</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            We sent a confirmation link to <strong>{email}</strong>. Verify your email address and
            then sign in to choose your first skill.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Go to sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm">
      <CardContent className="pt-6 sm:pt-8">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Create your learner account</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Set your goal, practise actively, and get structured feedback.
        </p>

        {!configured && (
          <InfoBanner
            tone="warning"
            title="Supabase Auth not configured"
            message="Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to frontend/.env.local before creating an account."
            className="mt-4"
          />
        )}

        {demoMode && (
          <InfoBanner
            tone="info"
            title="Demo preview active"
            message="Account creation is simulated locally in your browser."
            className="mt-4"
          />
        )}

        {error && <ErrorBanner title="Could not create account" message={error} className="mt-4" />}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <Label htmlFor="signup-name" required>
              Full name
            </Label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Anu Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div>
            <Label htmlFor="signup-email" required>
              Email address
            </Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <Label htmlFor="signup-password" required>
              Password
            </Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <FieldHint>Managed securely by Supabase Auth. Never stored by SkillSathi.</FieldHint>
          </div>

          <div>
            <Label htmlFor="signup-confirm" required>
              Confirm password
            </Label>
            <Input
              id="signup-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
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
            Create account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-blue-700 hover:text-blue-800">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
