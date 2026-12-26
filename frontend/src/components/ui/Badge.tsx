import React from "react";

type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-rose-50 text-rose-700 border-rose-200",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${toneStyles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: "easy" | "medium" | "hard" | null }) {
  if (!difficulty) return null;
  const tone: BadgeTone = difficulty === "easy" ? "success" : difficulty === "medium" ? "info" : "warning";
  return <Badge tone={tone}>{difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}</Badge>;
}

export function StatusBadge({ status }: { status: "active" | "paused" | "completed" }) {
  const tone: BadgeTone =
    status === "completed" ? "success" : status === "active" ? "info" : "neutral";
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return <Badge tone={tone}>{label}</Badge>;
}
