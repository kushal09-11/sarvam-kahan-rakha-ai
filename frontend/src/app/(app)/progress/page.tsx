"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  PenTool,
  RefreshCw,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { CardSkeleton, StatSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorBanner } from "@/components/ui/States";
import { useAsync } from "@/hooks/useApi";
import { apiClient } from "@/lib/api-client";
import {
  formatDateTime,
  formatScore,
  getEventLabel,
  getSessionTypeLabel,
} from "@/lib/format";
import type { AttemptRow, ProgressSummary, SessionRow, SkillRow } from "@/types/api";

interface RecentAttemptItem {
  attempt: AttemptRow;
  session: SessionRow;
  skillName: string;
}

export default function ProgressPage() {
  const dataState = useAsync(async () => {
    const [summary, skills, history, sessions] = await Promise.all([
      apiClient.getProgressSummary(),
      apiClient.listSkills(),
      apiClient.getProgressHistory(30),
      apiClient.listSessions(10),
    ]);

    const skillProgressPairs = await Promise.all(
      skills.map(async (skill) => {
        const progress = await apiClient.getSkillProgress(skill.id);
        return [skill.id, progress] as const;
      })
    );
    const skillProgress = Object.fromEntries(skillProgressPairs) as Record<string, ProgressSummary>;

    // Resolve recent attempts from sessions so learners can open /evaluations/[attemptId] reliably.
    const recentAttemptGroups = await Promise.all(
      sessions.slice(0, 5).map(async (s) => {
        try {
          const attempts = await apiClient.listSessionAttempts(s.id, 10);
          return attempts.map((attempt) => ({ attempt, session: s }));
        } catch {
          return [];
        }
      })
    );

    return { summary, skills, history, skillProgress, recentAttempts: recentAttemptGroups.flat() };
  }, "progress-data");

  const skillMap = useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const s of dataState.data?.skills ?? []) map.set(s.id, s);
    return map;
  }, [dataState.data?.skills]);

  const attemptItems: RecentAttemptItem[] = useMemo(() => {
    const raw = dataState.data?.recentAttempts ?? [];
    return raw
      .map(({ attempt, session }) => ({
        attempt,
        session,
        skillName: skillMap.get(session.skill_id)?.skill_name ?? "Skill",
      }))
      .sort(
        (a, b) =>
          new Date(b.attempt.created_at).getTime() - new Date(a.attempt.created_at).getTime()
      );
  }, [dataState.data?.recentAttempts, skillMap]);

  const summary = dataState.data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Progress &amp; History</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live metrics aggregated directly from PostgreSQL by the SkillSathi backend.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={dataState.reload}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh data
        </Button>
      </div>

      {dataState.error && (
        <ErrorBanner
          title="Could not load progress metrics"
          message={dataState.error}
          onRetry={dataState.reload}
        />
      )}

      {/* Overall Summary */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {dataState.loading ? (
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
              hint="Total saved attempts"
              icon={<PenTool className="h-4 w-4" />}
            />
            <StatCard
              label="Evaluations saved"
              value={summary?.evaluations ?? 0}
              hint="Feedback reports completed"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
            <StatCard
              label="Average score"
              value={
                summary?.average_score !== null && summary?.average_score !== undefined
                  ? `${formatScore(summary.average_score)} / 100`
                  : "—"
              }
              hint={summary?.evaluations ? "Mean across evaluations" : "Not scored yet"}
              icon={<Award className="h-4 w-4" />}
            />
          </>
        )}
      </div>

      {/* Per-Skill Breakdown */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Skill breakdown
        </h2>
        {dataState.loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <CardSkeleton lines={3} />
            <CardSkeleton lines={3} />
            <CardSkeleton lines={3} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(dataState.data?.skills ?? []).map((skill) => {
              const sp = dataState.data?.skillProgress[skill.id];
              const avg = sp?.average_score ?? null;
              return (
                <Card key={skill.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>{skill.skill_name}</CardTitle>
                      <Badge tone="neutral">{skill.category}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-slate-50 p-3">
                      <div>
                        <p className="text-lg font-bold text-slate-900 tabular-nums">
                          {sp?.sessions_started ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-500">Sessions</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-slate-900 tabular-nums">
                          {sp?.attempts ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-500">Attempts</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-slate-900 tabular-nums">
                          {sp?.evaluations ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-500">Evaluated</p>
                      </div>
                    </div>

                    {avg !== null ? (
                      <ProgressBar
                        value={avg}
                        max={100}
                        label="Average score"
                        valueLabel={`${formatScore(avg)} / 100`}
                        tone={avg >= 80 ? "success" : avg >= 60 ? "primary" : "warning"}
                      />
                    ) : (
                      <p className="text-xs text-slate-500">
                        Average score: <strong className="text-slate-700">Not scored yet</strong>
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Attempts & Evaluations */}
        <Card>
          <CardHeader>
            <CardTitle>Recent attempts &amp; evaluations</CardTitle>
            <CardDescription>
              Open any attempt to inspect its feedback or retry pending evaluation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dataState.loading ? (
              <div className="space-y-2">
                <CardSkeleton lines={2} />
              </div>
            ) : attemptItems.length === 0 ? (
              <EmptyState
                icon={<PenTool className="h-5 w-5" />}
                title="No attempts submitted yet"
                description="Your practice attempts and evaluation links will appear here."
                action={
                  <Link
                    href="/practice"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    Start practising
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {attemptItems.map(({ attempt, session, skillName }) => (
                  <li key={attempt.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-medium text-slate-900 truncate">{skillName}</p>
                        <Badge tone="neutral">{getSessionTypeLabel(session.session_type)}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {attempt.activity_type} · {formatDateTime(attempt.created_at)}
                      </p>
                    </div>
                    <Link
                      href={`/evaluations/${attempt.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 shrink-0"
                    >
                      View report
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Backend Progress Events Timeline */}
        <Card>
          <CardHeader>
            <CardTitle>Activity history</CardTitle>
            <CardDescription>
              Ordered events from <code className="font-mono text-xs">GET /api/progress/history</code>.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dataState.loading ? (
              <CardSkeleton lines={4} />
            ) : (dataState.data?.history ?? []).length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No events logged yet.</p>
            ) : (
              <ol className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto pr-1">
                {(dataState.data?.history ?? []).map((event) => {
                  const skill = skillMap.get(event.skill_id);
                  return (
                    <li
                      key={event.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {getEventLabel(event.event_type)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {skill?.skill_name ?? "Skill"}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                        {formatDateTime(event.created_at)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
