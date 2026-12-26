"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FieldHint, Input, Label, Select, Textarea } from "@/components/ui/Input";
import { ErrorBanner } from "@/components/ui/States";
import { getErrorMessage } from "@/lib/errors";
import { getSkillInitialLevels } from "@/lib/format";
import type { GoalCreate, SkillRow } from "@/types/api";

export function GoalForm({
  skill,
  preferredLanguage,
  submitLabel = "Create goal & continue",
  onSubmit,
  onCancel,
  generatePathOption = false,
  generatePathDefault = true,
}: {
  skill: SkillRow;
  preferredLanguage?: string | null;
  submitLabel?: string;
  onSubmit: (payload: GoalCreate, options: { generatePath: boolean }) => Promise<void>;
  onCancel?: () => void;
  generatePathOption?: boolean;
  generatePathDefault?: boolean;
}) {
  const levels = getSkillInitialLevels(skill.skill_name);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [currentLevel, setCurrentLevel] = useState(levels[0]?.value ?? "Beginner");
  const [targetLevel, setTargetLevel] = useState(
    levels[Math.min(2, levels.length - 1)]?.value ?? "Intermediate"
  );
  const [generatePath, setGeneratePath] = useState(generatePathDefault);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = goalTitle.trim();
    if (!trimmedTitle) {
      setError("Please enter a short, specific goal title.");
      return;
    }
    if (trimmedTitle.length > 200) {
      setError("Goal title must be 200 characters or fewer.");
      return;
    }
    if (!targetLevel.trim()) {
      setError("Please select a target level.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          skill_id: skill.id,
          goal_title: trimmedTitle,
          goal_description: goalDescription.trim() || null,
          current_level: currentLevel || null,
          target_level: targetLevel,
        },
        { generatePath }
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && <ErrorBanner title="Could not save goal" message={error} />}

      <div>
        <Label htmlFor="goal-title" required>
          Goal title
        </Label>
        <Input
          id="goal-title"
          placeholder={`e.g. ${
            skill.skill_name.toLowerCase().includes("python")
              ? "Write clean functions and solve loop problems"
              : skill.skill_name.toLowerCase().includes("interview")
              ? "Answer HR and behavioral questions confidently"
              : "Introduce myself clearly in campus placements"
          }`}
          maxLength={200}
          value={goalTitle}
          onChange={(e) => setGoalTitle(e.target.value)}
          required
        />
      </div>

      <div>
        <Label htmlFor="goal-description">Goal description</Label>
        <Textarea
          id="goal-description"
          rows={3}
          placeholder="What specific outcome or scenario are you preparing for?"
          value={goalDescription}
          onChange={(e) => setGoalDescription(e.target.value)}
        />
        <FieldHint>
          Profile language:{" "}
          <span className="font-medium text-slate-700">{preferredLanguage || "English"}</span>
          {" · "}Used across your learner profile (note: current backend AI payloads do not yet forward preferred language automatically).
        </FieldHint>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="current-level">Current level</Label>
          <Select
            id="current-level"
            value={currentLevel}
            onChange={(e) => setCurrentLevel(e.target.value)}
          >
            {levels.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label htmlFor="target-level" required>
            Target level
          </Label>
          <Select
            id="target-level"
            value={targetLevel}
            onChange={(e) => setTargetLevel(e.target.value)}
          >
            {levels.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {generatePathOption && (
        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={generatePath}
            onChange={(e) => setGeneratePath(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
          />
          <span>
            <span className="font-medium text-slate-900">
              Generate my personalized learning path now
            </span>
            <span className="block text-xs text-slate-500 mt-0.5">
              Calls <code className="font-mono text-[11px]">POST /api/learning-paths</code> to build ordered objectives and practice steps.
            </span>
          </span>
        </label>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
        {onCancel && (
          <Button variant="outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
