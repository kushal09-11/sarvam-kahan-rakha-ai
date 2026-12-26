"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  PenTool,
  Plus,
  Route,
  Sparkles,
} from "lucide-react";
import { DifficultyBadge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Select } from "@/components/ui/Input";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAsync } from "@/hooks/useApi";
import { apiClient } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/errors";
import { normalizeSteps } from "@/lib/format";
import type { PathRow, SkillRow } from "@/types/api";

function LearningPathContent() {
  const searchParams = useSearchParams();
  const initialGoalId = searchParams.get("goalId") || "";
  const initialPathId = searchParams.get("pathId") || "";
  const genErrorFlag = searchParams.get("genError") === "1";

  const [selectedGoalId, setSelectedGoalId] = useState(initialGoalId);
  const [selectedPathId, setSelectedPathId] = useState(initialPathId);
  const [generating, setGenerating] = useState(false);
  const [updatingStep, setUpdatingStep] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "warning" | "info"; text: string } | null>(
    genErrorFlag
      ? {
          tone: "warning",
          text: "Your goal was saved, but automatic path generation did not finish. Use 'Generate learning path' below to retry.",
        }
      : null
  );

  const dataState = useAsync(async () => {
    const [skills, goals, paths] = await Promise.all([
      apiClient.listSkills(),
      apiClient.listGoals(50),
      apiClient.listPaths(50),
    ]);
    return { skills, goals, paths };
  }, "learning-path-data");

  const skillMap = useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const s of dataState.data?.skills ?? []) map.set(s.id, s);
    return map;
  }, [dataState.data?.skills]);

  const activeGoal = useMemo(() => {
    const goals = dataState.data?.goals ?? [];
    if (selectedGoalId) return goals.find((g) => g.id === selectedGoalId) ?? goals[0] ?? null;
    if (selectedPathId) {
      const p = (dataState.data?.paths ?? []).find((item) => item.id === selectedPathId);
      if (p) return goals.find((g) => g.id === p.goal_id) ?? goals[0] ?? null;
    }
    return goals.find((g) => g.status === "active") ?? goals[0] ?? null;
  }, [dataState.data?.goals, dataState.data?.paths, selectedGoalId, selectedPathId]);

  const goalPaths = useMemo(() => {
    if (!activeGoal) return [];
    return (dataState.data?.paths ?? []).filter((p) => p.goal_id === activeGoal.id);
  }, [dataState.data?.paths, activeGoal]);

  const activePath: PathRow | null = useMemo(() => {
    if (selectedPathId) {
      const exact = (dataState.data?.paths ?? []).find((p) => p.id === selectedPathId);
      if (exact) return exact;
    }
    return goalPaths[0] ?? null;
  }, [dataState.data?.paths, goalPaths, selectedPathId]);

  const steps = useMemo(
    () => (activePath ? normalizeSteps(activePath.recommended_steps) : []),
    [activePath]
  );

  async function handleGeneratePath() {
    if (!activeGoal) return;
    setGenerating(true);
    setNotice(null);
    try {
      const created = await apiClient.createPath({ goal_id: activeGoal.id });
      await dataState.reload();
      setSelectedPathId(created.id);
      setNotice({
        tone: "success",
        text: `Generated learning path "${created.path_title}".`,
      });
    } catch (err) {
      setNotice({
        tone: "warning",
        text: `Could not generate learning path: ${getErrorMessage(err)}`,
      });
    } finally {
      setGenerating(false);
    }
  }

  async function handleSetCompletedSteps(nextCount: number) {
    if (!activePath) return;
    const bounded = Math.max(0, Math.min(steps.length, nextCount));
    const nextStatus = bounded >= steps.length ? "completed" : "active";

    setUpdatingStep(true);
    setNotice(null);
    try {
      await apiClient.updatePath(activePath.id, {
        completed_steps: bounded,
        status: nextStatus,
      });
      await dataState.reload();
      setNotice({
        tone: "success",
        text:
          nextStatus === "completed"
            ? "Learning path marked completed!"
            : `Updated progress to ${bounded} of ${steps.length} steps completed.`,
      });
    } catch (err) {
      setNotice({
        tone: "warning",
        text: `Could not update step progress: ${getErrorMessage(err)}`,
      });
    } finally {
      setUpdatingStep(false);
    }
  }

  const goals = dataState.data?.goals ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Learning Path</h1>
          <p className="mt-1 text-sm text-slate-600">
            Follow ordered objectives and steps tailored to your active goal.
          </p>
        </div>

        {goals.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="min-w-[240px]">
              <Select
                aria-label="Select goal"
                value={activeGoal?.id ?? ""}
                onChange={(e) => {
                  setSelectedGoalId(e.target.value);
                  setSelectedPathId("");
                }}
              >
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {skillMap.get(g.skill_id)?.skill_name ?? "Skill"} — {g.goal_title}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              loading={generating}
              onClick={handleGeneratePath}
              leftIcon={<Sparkles className="h-4 w-4" />}
              variant={activePath ? "outline" : "primary"}
            >
              {activePath ? "Generate new path" : "Generate learning path"}
            </Button>
          </div>
        )}
      </div>

      {notice && <InfoBanner tone={notice.tone} message={notice.text} />}
      {dataState.error && (
        <ErrorBanner
          title="Could not load learning paths"
          message={dataState.error}
          onRetry={dataState.reload}
        />
      )}

      {dataState.loading ? (
        <CardSkeleton lines={5} />
      ) : !activeGoal ? (
        <EmptyState
          icon={<Route className="h-5 w-5" />}
          title="Create a goal first"
          description="Learning paths are generated for a specific skill goal. Select a skill and create your goal to get started."
          action={
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Set up a goal
            </Link>
          }
        />
      ) : !activePath ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title="No learning path for this goal yet"
          description={`Generate an ordered set of objectives and practice activities for "${activeGoal.goal_title}".`}
          action={
            <Button
              loading={generating}
              onClick={handleGeneratePath}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              Generate learning path
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {goalPaths.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Paths for this goal:</span>
              {goalPaths.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPathId(p.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                    p.id === activePath.id
                      ? "bg-blue-50 border-blue-200 text-blue-800"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {p.path_title || `Path ${idx + 1}`}
                </button>
              ))}
            </div>
          )}

          {/* Path Overview */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-blue-700">
                  {skillMap.get(activePath.skill_id)?.skill_name ?? "Skill"} · {activeGoal.target_level} target
                </span>
                <StatusBadge status={activePath.status} />
              </div>
              <CardTitle className="mt-1.5 text-xl">{activePath.path_title}</CardTitle>
              <CardDescription>{activeGoal.goal_title}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ProgressBar
                value={activePath.completed_steps}
                max={steps.length}
                label="Step progress"
                valueLabel={`${activePath.completed_steps} / ${steps.length} completed`}
                tone={activePath.completed_steps >= steps.length ? "success" : "primary"}
              />

              {activePath.learning_objectives.length > 0 && (
                <div className="pt-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                    Learning objectives
                  </h2>
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activePath.learning_objectives.map((obj, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700"
                      >
                        <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums">
                          {idx + 1}.
                        </span>
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Ordered Recommended Steps */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Recommended steps
              </h2>
              <span className="text-xs text-slate-500">
                Progress updates explicitly via <code className="font-mono">PUT /api/learning-paths/{"{id}"}</code>
              </span>
            </div>

            <ol className="space-y-3">
              {steps.map((step) => {
                const isCompleted = step.index < activePath.completed_steps;
                const isCurrent = step.index === activePath.completed_steps;

                return (
                  <li
                    key={step.index}
                    className={`rounded-2xl border p-5 transition-colors ${
                      isCurrent
                        ? "border-blue-600 bg-blue-50/30 ring-2 ring-blue-600/10"
                        : isCompleted
                        ? "border-emerald-200 bg-white"
                        : "border-slate-200/90 bg-white"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="mt-0.5 shrink-0">
                          {isCompleted ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Completed" />
                          ) : isCurrent ? (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-700 text-[11px] font-bold text-white tabular-nums">
                              {step.index + 1}
                            </span>
                          ) : (
                            <Circle className="h-5 w-5 text-slate-300" aria-label="Upcoming" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-slate-500">
                              Step {step.index + 1}
                            </span>
                            {isCurrent && (
                              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                                Current step
                              </span>
                            )}
                            {isCompleted && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                Completed
                              </span>
                            )}
                            <DifficultyBadge difficulty={step.difficulty} />
                          </div>
                          <h3 className="mt-1 text-base font-semibold text-slate-900">{step.topic}</h3>
                          <p className="mt-1 text-sm leading-relaxed text-slate-600">
                            {step.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pl-4">
                        <Link
                          href={`/lessons?goalId=${activeGoal.id}&topic=${encodeURIComponent(step.topic)}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          Lesson
                        </Link>
                        <Link
                          href={`/practice?goalId=${activeGoal.id}&pathId=${activePath.id}&topic=${encodeURIComponent(step.topic)}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                        >
                          <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                          Practise
                        </Link>
                        {isCurrent && (
                          <Button
                            variant="outline"
                            size="sm"
                            loading={updatingStep}
                            onClick={() => handleSetCompletedSteps(step.index + 1)}
                            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                          >
                            Mark complete
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            {activePath.completed_steps > 0 && (
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  loading={updatingStep}
                  onClick={() => handleSetCompletedSteps(activePath.completed_steps - 1)}
                >
                  Undo last completed step
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LearningPathPage() {
  return (
    <Suspense fallback={<CardSkeleton lines={5} />}>
      <LearningPathContent />
    </Suspense>
  );
}
