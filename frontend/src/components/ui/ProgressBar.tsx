import React from "react";

export function ProgressBar({
  value,
  max = 100,
  label,
  valueLabel,
  tone = "primary",
  className = "",
}: {
  value: number;
  max?: number;
  label?: string;
  valueLabel?: string;
  tone?: "primary" | "success" | "warning" | "neutral";
  className?: string;
}) {
  const safeMax = max <= 0 ? 1 : max;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  const barColors = {
    primary: "bg-blue-700",
    success: "bg-emerald-600",
    warning: "bg-amber-500",
    neutral: "bg-slate-600",
  };

  return (
    <div className={className}>
      {(label || valueLabel) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          {label && <span className="font-medium text-slate-700">{label}</span>}
          {valueLabel && <span className="font-medium text-slate-500 tabular-nums">{valueLabel}</span>}
        </div>
      )}
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || "Progress"}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColors[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
