"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { GoalForm } from "@/components/skills/GoalForm";
import { SkillCard } from "@/components/skills/SkillCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAsync } from "@/hooks/useApi";
import { useAuth } from "@/hooks/useAuth";
import { apiClient } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/errors";
import type { GoalCreate, SkillRow } from "@/types/api";

export default function OnboardingPage() {
  const { profile } = useAuth();
  const router = useRouter();
  const skillsState = useAsync(() => apiClient.listSkills(), "onboarding-skills");
  const [selectedSkill, setSelectedSkill] = useState<SkillRow | null>(null);
  const [pathNotice, setPathNotice] = useState<string | null>(null);

  async function handleCreateGoal(payload: GoalCreate, options: { generatePath: boolean }) {
    setPathNotice(null);
    const goal = await apiClient.createGoal(payload);

    if (options.generatePath) {
      try {
        const path = await apiClient.createPath({ goal_id: goal.id });
        router.push(`/learning-path?pathId=${path.id}&goalId=${goal.id}`);
        return;
      } catch (err) {
        setPathNotice(
          `Your goal was saved, but the AI learning path could not be generated right now (${getErrorMessage(
            err
          )}). You can retry from Learning Path.`
        );
        router.push(`/learning-path?goalId=${goal.id}&genError=1`);
        return;
      }
    }

    router.push("/dashboard");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-medium text-blue-800">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Step 1 of your learning loop · Assess &amp; Set Goal
        </span>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Choose the skill you want to build
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600">
          Select a skill from the catalogue and set a concrete target. SkillSathi will structure your
          learning path around it.
        </p>
      </div>

      {pathNotice && <InfoBanner tone="warning" message={pathNotice} />}

      {skillsState.error && (
        <ErrorBanner
          title="Could not load skills catalogue"
          message={skillsState.error}
          onRetry={skillsState.reload}
        />
      )}

      {skillsState.loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
      ) : skillsState.data && skillsState.data.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-5 w-5" />}
          title="No skills available yet"
          description="The backend skills catalogue returned an empty list. Ensure database seed SQL has been applied."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(skillsState.data ?? []).map((skill) => (
            <SkillCard
              key={skill.id}
              skill={skill}
              selected={selectedSkill?.id === skill.id}
              onSelect={(s) => setSelectedSkill(s)}
            />
          ))}
        </div>
      )}

      {selectedSkill ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
              <span>Step 2</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{selectedSkill.skill_name}</span>
            </div>
            <CardTitle className="mt-1.5">Set your learning goal</CardTitle>
            <CardDescription>
              Define where you are starting and the level you want to reach.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GoalForm
              key={selectedSkill.id}
              skill={selectedSkill}
              preferredLanguage={profile?.preferred_language}
              onSubmit={handleCreateGoal}
              submitLabel="Save goal & build learning path"
              generatePathOption
            />
          </CardContent>
        </Card>
      ) : (
        !skillsState.loading &&
        !skillsState.error && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-5 py-4 text-sm text-slate-500 text-center">
            Select one of the skills above to configure your goal and target level.
          </div>
        )
      )}
    </div>
  );
}
