"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, BookOpen, PenTool, Sparkles, Target } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label, Select } from "@/components/ui/Input";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAsync } from "@/hooks/useApi";
import { apiClient } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/errors";
import { normalizeSteps } from "@/lib/format";
import type { LessonMaterial, SkillRow } from "@/types/api";

function LessonsContent() {
  const searchParams = useSearchParams();
  const initialGoalId = searchParams.get("goalId") || "";
  const initialTopic = searchParams.get("topic") || "";

  const [goalId, setGoalId] = useState(initialGoalId);
  const [topic, setTopic] = useState(initialTopic);
  const [material, setMaterial] = useState<LessonMaterial | null>(null);
  const [generatedFor, setGeneratedFor] = useState<{ goalId: string; topic: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dataState = useAsync(async () => {
    const [skills, goals, paths] = await Promise.all([
      apiClient.listSkills(),
      apiClient.listGoals(50),
      apiClient.listPaths(50),
    ]);
    return { skills, goals, paths };
  }, "lessons-data");

  const skillMap = useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const s of dataState.data?.skills ?? []) map.set(s.id, s);
    return map;
  }, [dataState.data?.skills]);

  const goals = useMemo(() => dataState.data?.goals ?? [], [dataState.data?.goals]);

  const effectiveGoalId = useMemo(() => {
    if (goalId && goals.some((g) => g.id === goalId)) return goalId;
    const active = goals.find((g) => g.status === "active") ?? goals[0];
    return active?.id ?? "";
  }, [goalId, goals]);

  const activeGoal = goals.find((g) => g.id === effectiveGoalId) ?? null;

  const suggestedTopics = useMemo(() => {
    if (!activeGoal) return [];
    const path = (dataState.data?.paths ?? []).find((p) => p.goal_id === activeGoal.id);
    if (!path) return [];
    return normalizeSteps(path.recommended_steps).map((s) => s.topic);
  }, [dataState.data?.paths, activeGoal]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = topic.trim();
    if (!activeGoal) {
      setError("Please select a learning goal first.");
      return;
    }
    if (!trimmed) {
      setError("Enter a topic name to generate your lesson.");
      return;
    }

    setGenerating(true);
    try {
      // Exact current backend contract: POST /api/lessons -> { explanation, activity }
      const result = await apiClient.generateLesson({
        goal_id: activeGoal.id,
        topic: trimmed,
      });
      setMaterial(result);
      setGeneratedFor({ goalId: activeGoal.id, topic: trimmed });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lesson Studio</h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate a concise concept explanation and practice activity for any topic in your goal.
        </p>
      </div>

      {dataState.error && (
        <ErrorBanner
          title="Could not load goals"
          message={dataState.error}
          onRetry={dataState.reload}
        />
      )}

      {dataState.loading ? (
        <CardSkeleton lines={4} />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No active goals yet"
          description="Lessons are tailored to your goal level. Create a skill goal before generating a lesson."
          action={
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Choose a skill
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Request a lesson</CardTitle>
              <CardDescription>
                Calls <code className="font-mono text-xs">POST /api/lessons</code> and renders the exact{" "}
                <code className="font-mono text-xs">explanation</code> and{" "}
                <code className="font-mono text-xs">activity</code> returned by the backend.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {error && <ErrorBanner title="Could not generate lesson" message={error} className="mb-4" />}

              <form onSubmit={handleGenerate} className="space-y-4">
                <div>
                  <Label htmlFor="lesson-goal" required>
                    Goal
                  </Label>
                  <Select
                    id="lesson-goal"
                    value={effectiveGoalId}
                    onChange={(e) => setGoalId(e.target.value)}
                  >
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {skillMap.get(g.skill_id)?.skill_name ?? "Skill"} — {g.goal_title}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label htmlFor="lesson-topic" required>
                    Topic
                  </Label>
                  <Input
                    id="lesson-topic"
                    placeholder="e.g. Greetings & Self-Introduction"
                    maxLength={200}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    required
                  />
                  {suggestedTopics.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-500 mr-1">From your path:</span>
                      {suggestedTopics.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setTopic(item)}
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors cursor-pointer ${
                            topic === item
                              ? "border-blue-300 bg-blue-50 text-blue-800"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-500">
                    Lessons are generated on demand and are not stored in the backend database yet.
                  </p>
                  <Button
                    type="submit"
                    loading={generating}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                  >
                    {material ? "Regenerate lesson" : "Generate lesson"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {generating && <CardSkeleton lines={5} />}

          {!generating && material && generatedFor && (
            <div className="space-y-5">
              <InfoBanner
                tone="info"
                message={`Lesson ready for "${generatedFor.topic}". Complete the activity below inside Practice to receive rubric feedback.`}
              />

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Explanation</span>
                  </div>
                  <CardTitle className="mt-1.5">{generatedFor.topic}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 whitespace-pre-wrap">
                    {material.explanation}
                  </p>
                </CardContent>
              </Card>

              <Card className="border-blue-200 bg-blue-50/40">
                <CardHeader>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-800">
                    <Target className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Practice activity</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm sm:text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap">
                    {material.activity}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href={`/practice?goalId=${generatedFor.goalId}&topic=${encodeURIComponent(
                        generatedFor.topic
                      )}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors"
                    >
                      <PenTool className="h-4 w-4" aria-hidden="true" />
                      Open in Practice
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function LessonsPage() {
  return (
    <Suspense fallback={<CardSkeleton lines={4} />}>
      <LessonsContent />
    </Suspense>
  );
}
