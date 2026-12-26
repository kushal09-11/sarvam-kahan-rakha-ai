"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  PenTool,
  Route,
  Target,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { DifficultyBadge, StatusBadge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { CardSkeleton, StatSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorBanner } from "@/components/ui/States";
import { useAsync } from "@/hooks/useApi";
import { useAuth } from "@/hooks/useAuth";
import { apiClient } from "@/lib/api-client";
import {
  formatRelativeDate,
  formatScore,
  getEventLabel,
  normalizeSteps,
} from "@/lib/format";
import type { SkillRow } from "@/types/api";

export default function DashboardPage() {
  const { profile, session } = useAuth();

  const dashState = useAsync(async () => {
    const [skills, goals, paths, summary, history] = await Promise.all([
      apiClient.listSkills(),
      apiClient.listGoals(20),
      apiClient.listPaths(20),
      apiClient.getProgressSummary(),
      apiClient.getProgressHistory(8),
    ]);
    return { skills, goals, paths, summary, history };
  }, "dashboard-data");

  const skillMap = useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const s of dashState.data?.skills ?? []) map.set(s.id, s);
    return map;
  }, [dashState.data?.skills]);

  const activeGoal = useMemo(() => {
    const goals = dashState.data?.goals ?? [];
    return goals.find((g) => g.status === "active") ?? goals[0] ?? null;
  }, [dashState.data?.goals]);

  const activePath = useMemo(() => {
    const paths = dashState.data?.paths ?? [];
    if (activeGoal) {
      return paths.find((p) => p.goal_id === activeGoal.id) ?? paths[0] ?? null;
    }
    return paths[0] ?? null;
  }, [dashState.data?.paths, activeGoal]);

  const normalizedSteps = useMemo(
    () => (activePath ? normalizeSteps(activePath.recommended_steps) : []),
    [activePath]
  );

  const nextStep = activePath ? normalizedSteps[activePath.completed_steps] ?? null : null;
  const activeSkill = activeGoal ? skillMap.get(activeGoal.skill_id) ?? null : null;
  const learnerName =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    session?.fullName?.trim().split(/\s+/)[0] ||
    "Learner";

  const summary = dashState.data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Learning Dashboard
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {learnerName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeGoal
              ? `Focus: ${activeSkill?.skill_name ?? "Skill"} · ${activeGoal.goal_title}`
              : "Choose a skill and set a goal to begin your practice loop."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={activeGoal ? `/lessons?goalId=${activeGoal.id}${nextStep ? `&topic=${encodeURIComponent(nextStep.topic)}` : ""}` : "/onboarding"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <BookOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Open lesson
          </Link>
          <Link
            href={activeGoal ? `/practice?goalId=${activeGoal.id}${nextStep ? `&topic=${encodeURIComponent(nextStep.topic)}` : ""}` : "/onboarding"}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors shadow-xs"
          >
            <PenTool className="h-4 w-4" aria-hidden="true" />
            Start practice
          </Link>
        </div>
      </div>

      {dashState.error && (
        <ErrorBanner
          title="Could not load dashboard data"
          message={dashState.error}
          onRetry={dashState.reload}
        />
      )}

      {/* Real backend progress metrics */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {dashState.loading ? (
          <>
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Sessions started"
              value={summary?.sessions_started ?? 0}
              hint={`${summary?.sessions_completed ?? 0} completed`}
              icon={<Activity className="h-4 w-4" />}
            />
            <StatCard
              label="Attempts submitted"
              value={summary?.attempts ?? 0}
              hint="Active practice submissions"
              icon={<PenTool className="h-4 w-4" />}
            />
            <StatCard
              label="Evaluations received"
              value={summary?.evaluations ?? 0}
              hint="Feedback reports saved"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
            <StatCard
              label="Average score"
              value={summary?.average_score !== null && summary?.average_score !== undefined ? `${formatScore(summary.average_score)} / 100` : "—"}
              hint={summary?.evaluations ? "Mean across evaluated attempts" : "No evaluations yet"}
              icon={<Award className="h-4 w-4" />}
            />
          </>
        )}
      </div>

      {!dashState.loading && !dashState.error && !activeGoal ? (
        <EmptyState
          icon={<Compass className="h-5 w-5" />}
          title="Set up your first learning goal"
          description="Pick Spoken English, Python Fundamentals, or Interview Communication and tell SkillSathi your target level. We will generate a structured learning path for you."
          action={
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              Choose a skill
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Active goal & learning path */}
          <div className="space-y-6 lg:col-span-2">
            {dashState.loading ? (
              <CardSkeleton lines={4} />
            ) : (
              activeGoal && (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                        <Target className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Active Goal · {activeSkill?.skill_name ?? "Skill"}</span>
                      </div>
                      <StatusBadge status={activeGoal.status} />
                    </div>
                    <CardTitle className="mt-2 text-lg">{activeGoal.goal_title}</CardTitle>
                    {activeGoal.goal_description && (
                      <CardDescription>{activeGoal.goal_description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                      <span>
                        Current level:{" "}
                        <strong className="text-slate-900">
                          {activeGoal.current_level || "Not assessed"}
                        </strong>
                      </span>
                      <span>
                        Target level:{" "}
                        <strong className="text-slate-900">{activeGoal.target_level}</strong>
                      </span>
                      <span>
                        Language:{" "}
                        <strong className="text-slate-900">
                          {profile?.preferred_language || "English"}
                        </strong>
                      </span>
                    </div>

                    {activePath ? (
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <Route className="h-4 w-4 text-blue-700" aria-hidden="true" />
                            <span>{activePath.path_title}</span>
                          </div>
                          <Link
                            href={`/learning-path?pathId=${activePath.id}`}
                            className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
                          >
                            View full path
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>

                        <ProgressBar
                          value={activePath.completed_steps}
                          max={normalizedSteps.length}
                          label="Path steps completed"
                          valueLabel={`${activePath.completed_steps} / ${normalizedSteps.length}`}
                          tone={
                            activePath.completed_steps >= normalizedSteps.length ? "success" : "primary"
                          }
                        />

                        {nextStep ? (
                          <div className="mt-2 rounded-lg border border-slate-200 bg-white p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                                Next recommended activity · Step {nextStep.index + 1}
                              </span>
                              <DifficultyBadge difficulty={nextStep.difficulty} />
                            </div>
                            <p className="mt-1 text-sm font-semibold text-slate-900">
                              {nextStep.topic}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                              {nextStep.description}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Link
                                href={`/lessons?goalId=${activeGoal.id}&topic=${encodeURIComponent(nextStep.topic)}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                Study lesson
                              </Link>
                              <Link
                                href={`/practice?goalId=${activeGoal.id}&pathId=${activePath.id}&topic=${encodeURIComponent(nextStep.topic)}`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                              >
                                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                                Practise step
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                            All steps in this learning path are marked complete. Review your progress or start a new goal.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">No learning path generated yet</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Generate an ordered plan of objectives and practice steps for this goal.
                          </p>
                        </div>
                        <Link
                          href={`/learning-path?goalId=${activeGoal.id}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 shrink-0"
                        >
                          Generate path
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            )}
          </div>

          {/* Recent backend events */}
          <div>
            {dashState.loading ? (
              <CardSkeleton lines={5} />
            ) : (
              <Card className="h-full">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Recent activity</CardTitle>
                    <Link
                      href="/progress"
                      className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                    >
                      All progress
                    </Link>
                  </div>
                  <CardDescription>Events recorded by the SkillSathi API.</CardDescription>
                </CardHeader>
                <CardContent>
                  {(dashState.data?.history ?? []).length === 0 ? (
                    <p className="text-sm text-slate-500 py-4">
                      No learning events recorded yet. Complete a practice attempt to see your timeline.
                    </p>
                  ) : (
                    <ol className="space-y-3">
                      {(dashState.data?.history ?? []).map((event) => {
                        const skill = skillMap.get(event.skill_id);
                        return (
                          <li
                            key={event.id}
                            className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {getEventLabel(event.event_type)}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {skill?.skill_name ?? "Skill"}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                              {formatRelativeDate(event.created_at)}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
