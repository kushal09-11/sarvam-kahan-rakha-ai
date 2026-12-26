import type {
  Difficulty,
  EvidencePayload,
  NormalizedStep,
  ProgressEventType,
  RecommendedStep,
  SessionType,
} from "@/types/api";

export function normalizeSteps(steps: RecommendedStep[]): NormalizedStep[] {
  return steps.map((step, index) => {
    if (typeof step === "string") {
      const trimmed = step.trim();
      return {
        index,
        topic: trimmed.length > 60 ? `${trimmed.slice(0, 57)}…` : trimmed,
        description: trimmed,
        difficulty: null,
        raw: step,
      };
    }

    const topic =
      typeof step.topic === "string" && step.topic.trim()
        ? step.topic.trim()
        : `Step ${index + 1}`;
    const description =
      typeof step.activity_description === "string" && step.activity_description.trim()
        ? step.activity_description.trim()
        : JSON.stringify(step);
    const difficulty: Difficulty | null =
      step.recommended_difficulty === "easy" ||
      step.recommended_difficulty === "medium" ||
      step.recommended_difficulty === "hard"
        ? step.recommended_difficulty
        : null;

    return {
      index,
      topic,
      description,
      difficulty,
      raw: step,
    };
  });
}

export function formatEvidence(evidence: EvidencePayload): string[] {
  if (Array.isArray(evidence)) {
    return evidence.map((item) => {
      if (typeof item === "string") return item;
      return Object.entries(item)
        .map(([k, v]) => `${formatLabel(k)}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
        .join(" · ");
    });
  }
  if (evidence && typeof evidence === "object") {
    return Object.entries(evidence).map(
      ([k, v]) => `${formatLabel(k)}: ${typeof v === "string" ? v : JSON.stringify(v)}`
    );
  }
  return [];
}

export function formatLabel(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) return "—";
  return Number.isInteger(score) ? `${score}` : score.toFixed(1);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(d);
}

export const EVENT_META: Record<string, { label: string; category: string }> = {
  goal_created: { label: "Goal created", category: "Goal" },
  goal_updated: { label: "Goal updated", category: "Goal" },
  path_created: { label: "Learning path generated", category: "Plan" },
  path_updated: { label: "Learning path updated", category: "Plan" },
  session_started: { label: "Session started", category: "Practice" },
  session_completed: { label: "Session completed", category: "Practice" },
  attempt_submitted: { label: "Attempt submitted", category: "Practice" },
  evaluated: { label: "Evaluation received", category: "Feedback" },
};

export function getEventLabel(eventType: ProgressEventType): string {
  return EVENT_META[eventType]?.label ?? formatLabel(eventType);
}

export function getSessionTypeLabel(type: SessionType): string {
  const labels: Record<SessionType, string> = {
    assessment: "Assessment",
    lesson: "Lesson",
    practice: "Practice",
    interview: "Interview",
  };
  return labels[type] ?? formatLabel(type);
}

export function isSpokenEnglish(skillName?: string | null): boolean {
  return Boolean(skillName && skillName.toLowerCase().includes("spoken english"));
}

export function isPythonSkill(skillName?: string | null): boolean {
  return Boolean(skillName && skillName.toLowerCase().includes("python"));
}

export function getSkillInitialLevels(skillName?: string | null): { value: string; label: string }[] {
  if (isSpokenEnglish(skillName)) {
    return [
      { value: "A1", label: "A1 — Beginner" },
      { value: "A2", label: "A2 — Elementary" },
      { value: "B1", label: "B1 — Intermediate" },
      { value: "B2", label: "B2 — Upper Intermediate" },
      { value: "C1", label: "C1 — Advanced" },
    ];
  }
  return [
    { value: "Beginner", label: "Beginner" },
    { value: "Foundational", label: "Foundational" },
    { value: "Intermediate", label: "Intermediate" },
    { value: "Advanced", label: "Advanced" },
  ];
}
