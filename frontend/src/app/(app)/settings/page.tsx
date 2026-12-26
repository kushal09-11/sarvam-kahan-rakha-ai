"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldHint, Input, Label, Select } from "@/components/ui/Input";
import { ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAuth } from "@/hooks/useAuth";
import { apiClient } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/errors";
import type { ProfileRow } from "@/types/api";

const LANGUAGES = ["English", "Hindi", "Telugu", "Tamil", "Kannada", "Malayalam", "Marathi", "Bengali"];

function ProfileForm({
  profile,
  onSaved,
}: {
  profile: ProfileRow | null;
  onSaved: () => Promise<void>;
}) {
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [language, setLanguage] = useState(profile?.preferred_language || "English");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const trimmed = fullName.trim();
    if (!trimmed) {
      setError("Full name cannot be empty.");
      return;
    }

    setSaving(true);
    try {
      await apiClient.updateProfile({
        full_name: trimmed,
        preferred_language: language,
      });
      await onSaved();
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <CardContent>
      {error && <ErrorBanner title="Could not save profile" message={error} className="mb-4" />}
      {saved && (
        <InfoBanner tone="success" message="Profile updated successfully." className="mb-4" />
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <Label htmlFor="profile-email">Email</Label>
          <Input id="profile-email" value={profile?.email ?? ""} disabled />
        </div>

        <div>
          <Label htmlFor="profile-name" required>
            Full name
          </Label>
          <Input
            id="profile-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={200}
            required
          />
        </div>

        <div>
          <Label htmlFor="profile-lang" required>
            Preferred language
          </Label>
          <Select
            id="profile-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </Select>
          <FieldHint>
            Stored on your profile. Current backend AI requests do not yet forward preferred language to Sarvam.
          </FieldHint>
        </div>

        <div className="pt-2 flex justify-end">
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </div>
      </form>
    </CardContent>
  );
}

export default function SettingsPage() {
  const { profile, refreshProfile } = useAuth();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profile Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Update your learner profile stored in FastAPI (<code className="font-mono text-xs">PUT /api/profile</code>).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Learner details</CardTitle>
          <CardDescription>
            Your email is synchronized automatically from Supabase Auth.
          </CardDescription>
        </CardHeader>
        <ProfileForm
          key={`${profile?.id ?? "loading"}-${profile?.full_name ?? ""}-${profile?.preferred_language ?? ""}`}
          profile={profile}
          onSaved={refreshProfile}
        />
      </Card>
    </div>
  );
}
