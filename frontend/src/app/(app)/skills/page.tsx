"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, Target } from "lucide-react";
import { GoalForm } from "@/components/skills/GoalForm";
import { SkillCard } from "@/components/skills/SkillCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAsync } from "@/hooks/useApi";
import { useAuth } from "@/hooks/useAuth";
import { apiClient } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import type { GoalCreate, GoalRow, GoalStatus, SkillRow } from "@/types/api";

export default function SkillsPage() {
  const { profile } = useAuth();
  const router = useRouter();
  const [selectedSkill, setSelectedSkill] = useState<SkillRow | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "warning"; text: string } | null>(null);
  const [updatingGoalId, setUpdatingGoalId] = useState<string | null>(null);

  const dataState = useAsync(async () => {
    const [skills, goals] = await Promise.all([apiClient.listSkills(), apiClient.listGoals()]);
    return { skills, goals };
  }, "skills-data");

  const skillMap = useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const s of dataState.data?.skills ?? []) map.set(s.id, s);
    return map;
  }, [dataState.data?.skills]);

  const activeGoalCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of dataState.data?.goals ?? []) {
      if (g.status === "active") {
        counts.set(g.skill_id, (counts.get(g.skill_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [dataState.data?.goals]);

  async function handleGoalCreate(payload: GoalCreate, options: { generatePath: boolean }) {
    setNotice(null);
    const goal = await apiClient.createGoal(payload);
    setGoalModalOpen(false);
    await dataState.reload();

    if (options.generatePath) {
      try {
        const path = await apiClient.createPath({ goal_id: goal.id });
        router.push(`/learning-path?pathId=${path.id}&goalId=${goal.id}`);
        return;
      } catch (err) {
        setNotice({
          tone: "warning",
          text: `Goal "${goal.goal_title}" saved, but generating a learning path failed: ${getErrorMessage(err)}`,
        });
        return;
      }
    }

    setNotice({ tone: "success", text: `Goal "${goal.goal_title}" created.` });
  }

  async function handleStatusChange(goal: GoalRow, status: GoalStatus) {
    setUpdatingGoalId(goal.id);
    setNotice(null);
    try {
      await apiClient.updateGoal(goal.id, { status });
      await dataState.reload();
      setNotice({ tone: "success", text: `Updated "${goal.goal_title}" to ${status}.` });
    } catch (err) {
      setNotice({ tone: "warning", text: getErrorMessage(err) });
    } finally {
      setUpdatingGoalId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Skills &amp; Goals</h1>
          <p className="mt-1 text-sm text-slate-600">
            Select a skill to create a new learning goal or manage your existing targets.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            const first = selectedSkill ?? dataState.data?.skills[0] ?? null;
            if (first) {
              setSelectedSkill(first);
              setGoalModalOpen(true);
            }
          }}
          disabled={!dataState.data?.skills.length}
        >
          New goal
        </Button>
      </div>

      {notice && <InfoBanner tone={notice.tone} message={notice.text} />}
      {dataState.error && (
        <ErrorBanner
          title="Could not load skills and goals"
          message={dataState.error}
          onRetry={dataState.reload}
        />
      )}

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Skill Catalogue
        </h2>
        {dataState.loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(dataState.data?.skills ?? []).map((skill) => (
              <SkillCard
                key={skill.id}
                skill={skill}
                selected={selectedSkill?.id === skill.id}
                goalCount={activeGoalCounts.get(skill.id) ?? 0}
                onSelect={(s) => {
                  setSelectedSkill(s);
                  setGoalModalOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Your Goals
        </h2>
        {dataState.loading ? (
          <CardSkeleton lines={4} />
        ) : (dataState.data?.goals ?? []).length === 0 ? (
          <EmptyState
            icon={<Target className="h-5 w-5" />}
            title="No learning goals yet"
            description="Click any skill card above to define your first goal, starting level, and target level."
            action={
              <Button
                onClick={() => {
                  if (dataState.data?.skills[0]) {
                    setSelectedSkill(dataState.data.skills[0]);
                    setGoalModalOpen(true);
                  }
                }}
              >
                Create your first goal
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {(dataState.data?.goals ?? []).map((goal) => {
              const skill = skillMap.get(goal.skill_id);
              return (
                <Card key={goal.id}>
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-blue-700">
                            {skill?.skill_name ?? "Skill"}
                          </span>
                          <StatusBadge status={goal.status} />
                        </div>
                        <CardTitle className="mt-1">{goal.goal_title}</CardTitle>
                        {goal.goal_description && (
                          <CardDescription>{goal.goal_description}</CardDescription>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 shrink-0">
                        Created {formatDateTime(goal.created_at)}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 mt-2">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span>
                        Current: <strong className="text-slate-900">{goal.current_level || "Not assessed"}</strong>
                      </span>
                      <span>
                        Target: <strong className="text-slate-900">{goal.target_level}</strong>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {goal.status === "active" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={updatingGoalId === goal.id}
                          onClick={() => handleStatusChange(goal, "paused")}
                        >
                          Pause
                        </Button>
                      )}
                      {goal.status === "paused" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={updatingGoalId === goal.id}
                          onClick={() => handleStatusChange(goal, "active")}
                        >
                          Resume
                        </Button>
                      )}
                      <Link
                        href={`/learning-path?goalId=${goal.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        Learning path
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        href={`/practice?goalId=${goal.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 transition-colors"
                      >
                        Practise
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={goalModalOpen && Boolean(selectedSkill)}
        onClose={() => setGoalModalOpen(false)}
        title={selectedSkill ? `New goal · ${selectedSkill.skill_name}` : "New goal"}
        description="Define what you want to achieve and your current comfort level."
      >
        {selectedSkill && (
          <GoalForm
            key={selectedSkill.id}
            skill={selectedSkill}
            preferredLanguage={profile?.preferred_language}
            onSubmit={handleGoalCreate}
            onCancel={() => setGoalModalOpen(false)}
            submitLabel="Create goal"
            generatePathOption
          />
        )}
      </Modal>
    </div>
  );
}
