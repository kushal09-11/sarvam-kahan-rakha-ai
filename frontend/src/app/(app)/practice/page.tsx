"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  MicOff,
  PenTool,
  Play,
  RefreshCw,
  Send,
} from "lucide-react";
import { EvaluationCard } from "@/components/evaluation/EvaluationCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { FieldHint, Input, Label, Select, Textarea } from "@/components/ui/Input";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/States";
import { useAsync } from "@/hooks/useApi";
import { apiClient } from "@/lib/api-client";
import { ApiError, getErrorMessage } from "@/lib/errors";
import { getSessionTypeLabel, isPythonSkill, isSpokenEnglish } from "@/lib/format";
import type { EvaluationRow, SessionRow, SessionType, SkillRow, SubmissionRow } from "@/types/api";

type InputMode = "text" | "transcript" | "code";

function PracticeContent() {
  const searchParams = useSearchParams();
  const initialGoalId = searchParams.get("goalId") || "";
  const initialPathId = searchParams.get("pathId") || "";
  const initialTopic = searchParams.get("topic") || "";

  const [goalId, setGoalId] = useState(initialGoalId);
  const [sessionType, setSessionType] = useState<SessionType>("practice");
  const [activeSession, setActiveSession] = useState<SessionRow | null>(null);
  const [startingSession, setStartingSession] = useState(false);
  const [completingSession, setCompletingSession] = useState(false);

  const [manualInputMode, setManualInputMode] = useState<InputMode | null>(null);
  const [activityType, setActivityType] = useState(initialTopic || "practice_response");
  const [responseText, setResponseText] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<SubmissionRow | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationRow | null>(null);
  const [evalPendingError, setEvalPendingError] = useState<string | null>(null);
  const [retryingEval, setRetryingEval] = useState(false);
  const [checkingEval, setCheckingEval] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dataState = useAsync(async () => {
    const [skills, goals, sessions] = await Promise.all([
      apiClient.listSkills(),
      apiClient.listGoals(50),
      apiClient.listSessions(20),
    ]);
    return { skills, goals, sessions };
  }, "practice-data");

  const skillMap = useMemo(() => {
    const map = new Map<string, SkillRow>();
    for (const s of dataState.data?.skills ?? []) map.set(s.id, s);
    return map;
  }, [dataState.data?.skills]);

  const goals = useMemo(() => dataState.data?.goals ?? [], [dataState.data?.goals]);

  const effectiveGoalId = useMemo(() => {
    if (goalId && goals.some((g) => g.id === goalId)) return goalId;
    const preferred = goals.find((g) => g.status === "active") ?? goals[0];
    return preferred?.id ?? "";
  }, [goalId, goals]);

  const activeGoal = goals.find((g) => g.id === effectiveGoalId) ?? null;
  const activeSkill = activeGoal ? skillMap.get(activeGoal.skill_id) ?? null : null;

  const defaultInputMode: InputMode = activeSkill
    ? isSpokenEnglish(activeSkill.skill_name)
      ? "transcript"
      : isPythonSkill(activeSkill.skill_name)
      ? "code"
      : "text"
    : "text";
  const inputMode: InputMode = manualInputMode ?? defaultInputMode;

  async function handleStartSession() {
    if (!activeGoal) return;
    setError(null);
    setNotice(null);
    setSubmission(null);
    setEvaluation(null);
    setEvalPendingError(null);

    setStartingSession(true);
    try {
      const created = await apiClient.createSession({
        goal_id: activeGoal.id,
        session_type: sessionType,
      });
      setActiveSession(created);
      setNotice(`Started ${getSessionTypeLabel(created.session_type).toLowerCase()} session.`);
      await dataState.reload();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setStartingSession(false);
    }
  }

  async function handleSubmitAttempt(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmed = responseText.trim();
    if (!trimmed) {
      setError("Please enter your response before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      // Create a session automatically if the learner clicked submit without starting one manually
      let sessionToUse = activeSession;
      if (!sessionToUse || sessionToUse.status !== "active") {
        if (!activeGoal) {
          throw new Error("Please select a learning goal first.");
        }
        sessionToUse = await apiClient.createSession({
          goal_id: activeGoal.id,
          session_type: sessionType,
        });
        setActiveSession(sessionToUse);
      }

      const payload = {
        session_id: sessionToUse.id,
        activity_type: (activityType.trim() || inputMode).slice(0, 200),
        submitted_text: inputMode === "text" ? trimmed : null,
        transcript: inputMode === "transcript" ? trimmed : null,
        submitted_code: inputMode === "code" ? trimmed : null,
      };

      const result = await apiClient.submitAttempt(payload);
      setSubmission(result);

      if (result.evaluation) {
        setEvaluation(result.evaluation);
        setEvalPendingError(null);
      } else {
        setEvaluation(null);
        setEvalPendingError(
          result.evaluation_error ||
            "Your attempt was saved, but evaluation is still pending or unavailable."
        );
      }
      await dataState.reload();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetryEvaluation() {
    if (!submission) return;
    setRetryingEval(true);
    setError(null);
    try {
      const result = await apiClient.retryEvaluation(submission.id);
      setEvaluation(result);
      setEvalPendingError(null);
      setNotice("Evaluation completed and saved.");
    } catch (err) {
      // Per backend contract: 409 means another request already saved the evaluation — fetch it!
      if (err instanceof ApiError && err.status === 409) {
        try {
          const existing = await apiClient.getEvaluation(submission.id);
          setEvaluation(existing);
          setEvalPendingError(null);
          return;
        } catch {
          // fall through
        }
      }
      setEvalPendingError(getErrorMessage(err));
    } finally {
      setRetryingEval(false);
    }
  }

  async function handleCheckEvaluation() {
    if (!submission) return;
    setCheckingEval(true);
    try {
      const existing = await apiClient.getEvaluation(submission.id);
      setEvaluation(existing);
      setEvalPendingError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setEvalPendingError("Evaluation is not available yet. You can retry evaluation below.");
      } else {
        setEvalPendingError(getErrorMessage(err));
      }
    } finally {
      setCheckingEval(false);
    }
  }

  async function handleCompleteSession() {
    if (!activeSession || activeSession.status === "completed") return;
    setCompletingSession(true);
    setError(null);
    try {
      const updated = await apiClient.completeSession(activeSession.id);
      setActiveSession(updated);
      setNotice("Session marked complete. New attempts will require a new session.");
      await dataState.reload();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCompletingSession(false);
    }
  }

  function handleResetForNewAttempt() {
    setSubmission(null);
    setEvaluation(null);
    setEvalPendingError(null);
    setResponseText("");
    setNotice(null);
    setError(null);
  }

  const activeSessions = (dataState.data?.sessions ?? []).filter((s) => s.status === "active");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Practice Workspace</h1>
        <p className="mt-1 text-sm text-slate-600">
          Start a session, submit your real attempt, and get structured coaching feedback.
        </p>
      </div>

      {dataState.error && (
        <ErrorBanner
          title="Could not load practice workspace"
          message={dataState.error}
          onRetry={dataState.reload}
        />
      )}
      {notice && <InfoBanner tone="success" message={notice} />}
      {error && <ErrorBanner title="Action failed" message={error} />}

      {dataState.loading ? (
        <CardSkeleton lines={5} />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<PenTool className="h-5 w-5" />}
          title="Create a goal before practising"
          description="Practice sessions are linked to a skill goal so your attempts and scores roll up accurately."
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
          {/* Step 1: Session Setup */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>1. Practice session</CardTitle>
                {activeSession ? (
                  <Badge tone={activeSession.status === "active" ? "info" : "success"}>
                    {activeSession.status === "active" ? "Active session" : "Completed"}
                  </Badge>
                ) : (
                  <Badge tone="neutral">No session started</Badge>
                )}
              </div>
              <CardDescription>
                Choose your goal and session type. Completed sessions stop accepting new attempts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Label htmlFor="practice-goal">Goal</Label>
                  <Select
                    id="practice-goal"
                    value={effectiveGoalId}
                    disabled={activeSession?.status === "active"}
                    onChange={(e) => {
                      setGoalId(e.target.value);
                      setActiveSession(null);
                      setManualInputMode(null);
                    }}
                  >
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {skillMap.get(g.skill_id)?.skill_name ?? "Skill"} — {g.goal_title}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label htmlFor="session-type">Session type</Label>
                  <Select
                    id="session-type"
                    value={sessionType}
                    disabled={activeSession?.status === "active"}
                    onChange={(e) => setSessionType(e.target.value as SessionType)}
                  >
                    <option value="assessment">Assessment</option>
                    <option value="lesson">Lesson</option>
                    <option value="practice">Practice</option>
                    <option value="interview">Interview</option>
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-500">
                  {activeSession ? (
                    <span>
                      Session ID:{" "}
                      <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
                        {activeSession.id.slice(0, 8)}…
                      </code>
                    </span>
                  ) : activeSessions.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setActiveSession(activeSessions[0])}
                      className="font-medium text-blue-700 hover:underline cursor-pointer"
                    >
                      Resume latest active session ({activeSessions[0].id.slice(0, 8)}…)
                    </button>
                  ) : (
                    <span>A session will start automatically on submit, or start one now.</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeSession?.status === "active" && (
                    <Button
                      variant="outline"
                      size="sm"
                      loading={completingSession}
                      onClick={handleCompleteSession}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    >
                      Complete session
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={activeSession?.status === "active" ? "ghost" : "primary"}
                    loading={startingSession}
                    onClick={handleStartSession}
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                  >
                    {activeSession?.status === "active" ? "Start new session" : "Start session"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Step 2: Attempt Composer (hidden once current attempt is submitted until user starts another) */}
          {!submission ? (
            <Card>
              <CardHeader>
                <CardTitle>2. Submit your attempt</CardTitle>
                <CardDescription>
                  Choose the response format that matches your skill activity.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Mode selector tabs */}
                <div
                  className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 mb-5"
                  role="tablist"
                  aria-label="Submission format"
                >
                  {(
                    [
                      { id: "text", label: "Written text" },
                      { id: "transcript", label: "Spoken transcript" },
                      { id: "code", label: "Python code" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={inputMode === tab.id}
                      onClick={() => setManualInputMode(tab.id)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        inputMode === tab.id
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {inputMode === "transcript" && (
                  <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
                    <MicOff className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-slate-700">
                        Audio recording is not yet supported by the backend
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        The API currently has no speech-to-text upload endpoint. Paste or type the
                        transcript of what you spoke below (<code className="font-mono">transcript</code> field).
                        Sarvam is never called from the browser.
                      </p>
                    </div>
                  </div>
                )}

                {inputMode === "code" && (
                  <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
                    <Code2 className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-slate-700">
                        Code review only — no code execution sandbox
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        Submitted Python code is never executed or unit-tested by the backend. It is
                        reviewed as text (<code className="font-mono">submitted_code</code> field) for formative coaching feedback.
                      </p>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmitAttempt} className="space-y-4">
                  <div>
                    <Label htmlFor="activity-type" required>
                      Activity label
                    </Label>
                    <Input
                      id="activity-type"
                      maxLength={200}
                      placeholder="e.g. self_introduction or loops_exercise"
                      value={activityType}
                      onChange={(e) => setActivityType(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="attempt-content" required>
                      {inputMode === "transcript"
                        ? "Spoken transcript"
                        : inputMode === "code"
                        ? "Python code"
                        : "Your written response"}
                    </Label>
                    <Textarea
                      id="attempt-content"
                      rows={inputMode === "code" ? 10 : 7}
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      placeholder={
                        inputMode === "transcript"
                          ? "Hello, my name is Anu. I am a final-year computer science student…"
                          : inputMode === "code"
                          ? "def is_even(n):\n    return n % 2 == 0"
                          : "Write your response clearly and include a concrete example…"
                      }
                      className={inputMode === "code" ? "font-mono text-xs sm:text-sm" : ""}
                      required
                    />
                    <FieldHint>
                      Characters: {responseText.length} / 30,000
                    </FieldHint>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {initialPathId ? (
                      <Link
                        href={`/learning-path?pathId=${initialPathId}`}
                        className="text-xs font-medium text-slate-500 hover:text-slate-800"
                      >
                        ← Back to learning path
                      </Link>
                    ) : (
                      <span />
                    )}
                    <Button
                      type="submit"
                      size="lg"
                      loading={submitting}
                      leftIcon={<Send className="h-4 w-4" />}
                    >
                      Submit attempt for evaluation
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : (
            /* Step 3: Submission Confirmation + Pending / Complete Evaluation */
            <div className="space-y-5">
              <Card>
                <CardContent className="pt-5 sm:pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Attempt saved successfully
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Attempt ID:{" "}
                        <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                          {submission.id}
                        </code>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/evaluations/${submission.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Open report page
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Button variant="outline" size="sm" onClick={handleResetForNewAttempt}>
                      Submit another attempt
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {evaluation ? (
                <EvaluationCard
                  evaluation={evaluation}
                  practiceHref={`/practice?goalId=${effectiveGoalId}${initialPathId ? `&pathId=${initialPathId}` : ""}`}
                />
              ) : (
                <Card className="border-amber-200 bg-amber-50/60">
                  <CardHeader>
                    <div className="flex items-center gap-2 text-amber-800">
                      <Clock className="h-5 w-5" aria-hidden="true" />
                      <CardTitle className="text-amber-950">Evaluation pending</CardTitle>
                    </div>
                    <CardDescription className="text-amber-900/80">
                      Your attempt is safely stored in PostgreSQL — do not resubmit the attempt.
                      No score is shown until the backend completes evaluation.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {evalPendingError && (
                      <div className="rounded-lg border border-amber-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                        <strong className="font-semibold text-slate-900">Backend detail: </strong>
                        {evalPendingError}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2.5">
                      <Button
                        loading={retryingEval}
                        onClick={handleRetryEvaluation}
                        leftIcon={<RefreshCw className="h-4 w-4" />}
                      >
                        Retry evaluation
                      </Button>
                      <Button
                        variant="outline"
                        loading={checkingEval}
                        onClick={handleCheckEvaluation}
                      >
                        Check status
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense fallback={<CardSkeleton lines={5} />}>
      <PracticeContent />
    </Suspense>
  );
}
