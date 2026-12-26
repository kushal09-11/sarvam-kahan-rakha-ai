"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Clock, RefreshCw } from "lucide-react";
import { EvaluationCard } from "@/components/evaluation/EvaluationCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { ErrorBanner } from "@/components/ui/States";
import { apiClient } from "@/lib/api-client";
import { ApiError, getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import type { AttemptRow, EvaluationRow } from "@/types/api";

function EvaluationDetailContent() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params?.attemptId;

  const [attempt, setAttempt] = useState<AttemptRow | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!attemptId) return;
    let active = true;

    async function fetchDetail() {
      setLoading(true);
      setError(null);
      setPendingMessage(null);
      try {
        const attemptData = await apiClient.getAttempt(attemptId);
        if (!active) return;
        setAttempt(attemptData);

        try {
          const evalData = await apiClient.getEvaluation(attemptId);
          if (active) setEvaluation(evalData);
        } catch (err) {
          if (!active) return;
          if (err instanceof ApiError && err.status === 404) {
            setEvaluation(null);
            setPendingMessage(
              "No evaluation is saved for this attempt yet. Click 'Retry evaluation' to ask the backend to evaluate it."
            );
          } else {
            setPendingMessage(getErrorMessage(err));
          }
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchDetail();
    return () => {
      active = false;
    };
  }, [attemptId, refreshTick]);

  function handleRefresh() {
    setRefreshTick((t) => t + 1);
  }

  async function handleRetry() {
    if (!attemptId) return;
    setRetrying(true);
    setPendingMessage(null);
    try {
      const result = await apiClient.retryEvaluation(attemptId);
      setEvaluation(result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        try {
          const existing = await apiClient.getEvaluation(attemptId);
          setEvaluation(existing);
          return;
        } catch {
          // fall through
        }
      }
      setPendingMessage(getErrorMessage(err));
    } finally {
      setRetrying(false);
    }
  }

  const submittedContent =
    attempt?.transcript ?? attempt?.submitted_text ?? attempt?.submitted_code ?? "";
  const submissionKind = attempt?.transcript
    ? "Spoken transcript"
    : attempt?.submitted_code
    ? "Python code"
    : "Written text";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/progress"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to progress
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Evaluation Report</h1>
          <p className="mt-1 text-xs text-slate-500">
            Attempt ID: <code className="font-mono">{attemptId}</code>
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
      </div>

      {error && <ErrorBanner title="Could not load attempt" message={error} onRetry={handleRefresh} />}

      {loading ? (
        <div className="space-y-4">
          <CardSkeleton lines={3} />
          <CardSkeleton lines={5} />
        </div>
      ) : (
        attempt && (
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{submissionKind}</Badge>
                    <Badge tone="info">{attempt.activity_type}</Badge>
                  </div>
                  <span className="text-xs text-slate-500">{formatDateTime(attempt.created_at)}</span>
                </div>
                <CardTitle className="mt-2">Submitted response</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className={`rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed ${
                    attempt.submitted_code ? "font-mono text-xs sm:text-sm" : ""
                  }`}
                >
                  {submittedContent}
                </div>
              </CardContent>
            </Card>

            {evaluation ? (
              <EvaluationCard evaluation={evaluation} />
            ) : (
              <Card className="border-amber-200 bg-amber-50/60">
                <CardHeader>
                  <div className="flex items-center gap-2 text-amber-800">
                    <Clock className="h-5 w-5" aria-hidden="true" />
                    <CardTitle className="text-amber-950">Evaluation pending</CardTitle>
                  </div>
                  <CardDescription className="text-amber-900/80">
                    No score is displayed until the backend returns a saved evaluation.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {pendingMessage && (
                    <div className="rounded-lg border border-amber-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                      {pendingMessage}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2.5">
                    <Button
                      loading={retrying}
                      onClick={handleRetry}
                      leftIcon={<RefreshCw className="h-4 w-4" />}
                    >
                      Retry evaluation
                    </Button>
                    <Button variant="outline" onClick={handleRefresh}>
                      Check status
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )
      )}
    </div>
  );
}

export default function EvaluationDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-4">
          <CardSkeleton lines={3} />
          <CardSkeleton lines={5} />
        </div>
      }
    >
      <EvaluationDetailContent />
    </Suspense>
  );
}
