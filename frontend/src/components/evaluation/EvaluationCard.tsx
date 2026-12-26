"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Quote,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { InfoBanner } from "@/components/ui/States";
import { formatDateTime, formatEvidence, formatLabel, formatScore } from "@/lib/format";
import type { EvaluationRow } from "@/types/api";

export function EvaluationCard({
  evaluation,
  practiceHref = "/practice",
  showHeaderMeta = true,
}: {
  evaluation: EvaluationRow;
  practiceHref?: string;
  showHeaderMeta?: boolean;
}) {
  const rubricEntries = Object.entries(evaluation.rubric_scores || {});
  const evidenceItems = formatEvidence(evaluation.evidence);
  const scoreTone =
    evaluation.overall_score >= 80
      ? "success"
      : evaluation.overall_score >= 60
      ? "primary"
      : "warning";

  return (
    <div className="space-y-5">
      {/* Summary Score Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success">Evaluation complete</Badge>
                {showHeaderMeta && (
                  <span className="text-xs text-slate-500">
                    {formatDateTime(evaluation.created_at)}
                  </span>
                )}
              </div>
              <CardTitle className="mt-2 text-lg">Coaching evaluation summary</CardTitle>
              <CardDescription>
                Structured rubric feedback saved by the SkillSathi backend.
              </CardDescription>
            </div>

            <div className="flex items-baseline gap-1 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 shrink-0 self-start sm:self-auto">
              <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {formatScore(evaluation.overall_score)}
              </span>
              <span className="text-sm font-medium text-slate-500">/ 100</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ProgressBar
            value={evaluation.overall_score}
            max={100}
            label="Overall coaching score"
            valueLabel={`${formatScore(evaluation.overall_score)}%`}
            tone={scoreTone}
          />

          <InfoBanner
            tone="info"
            message="Formative coaching estimate: current backend payloads do not yet pass a trusted reference answer or assigned rubric to the AI service, so treat scores as directional guidance rather than objective grading."
          />

          {rubricEntries.length > 0 && (
            <div className="pt-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Rubric scores
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {rubricEntries.map(([key, score]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
                  >
                    <ProgressBar
                      value={score}
                      max={100}
                      label={formatLabel(key)}
                      valueLabel={`${formatScore(score)} / 100`}
                      tone={score >= 80 ? "success" : score >= 60 ? "primary" : "warning"}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Strengths & Improvement Areas */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <CardTitle>Strengths</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {evaluation.strengths.length === 0 ? (
              <p className="text-sm text-slate-500">No specific strengths were listed.</p>
            ) : (
              <ul className="space-y-2.5 text-sm text-slate-700">
                {evaluation.strengths.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-700">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <CardTitle>Improvement areas</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {evaluation.improvement_areas.length === 0 ? (
              <p className="text-sm text-slate-500">No specific improvement areas were listed.</p>
            ) : (
              <ul className="space-y-2.5 text-sm text-slate-700">
                {evaluation.improvement_areas.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Feedback & Evidence */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-slate-800">
            <Lightbulb className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <CardTitle>Coach feedback</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
            {evaluation.feedback}
          </p>

          {evidenceItems.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                Evidence from your attempt
              </h3>
              <ul className="space-y-2">
                {evidenceItems.map((quote, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border-l-2 border-blue-600 bg-slate-50 px-3.5 py-2 text-xs sm:text-sm text-slate-700 italic"
                  >
                    &ldquo;{quote}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Next Recommendation */}
      <Card className="border-blue-200 bg-blue-50/40">
        <CardContent className="pt-5 sm:pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-800">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Next recommendation</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
              {evaluation.next_recommendation}
            </p>
          </div>
          <Link
            href={practiceHref}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors shrink-0"
          >
            Practise again
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
