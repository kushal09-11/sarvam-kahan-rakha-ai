import React from "react";
import { Check, Code2, Compass, MessageSquare, Mic } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { SkillRow } from "@/types/api";

function SkillIcon({ skillName }: { skillName: string }) {
  const lower = skillName.toLowerCase();
  if (lower.includes("english") || lower.includes("spoken")) {
    return <Mic className="h-5 w-5" aria-hidden="true" />;
  }
  if (lower.includes("python") || lower.includes("code") || lower.includes("program")) {
    return <Code2 className="h-5 w-5" aria-hidden="true" />;
  }
  if (lower.includes("interview") || lower.includes("career")) {
    return <MessageSquare className="h-5 w-5" aria-hidden="true" />;
  }
  return <Compass className="h-5 w-5" aria-hidden="true" />;
}

export function SkillCard({
  skill,
  selected,
  onSelect,
  goalCount,
}: {
  skill: SkillRow;
  selected?: boolean;
  onSelect: (skill: SkillRow) => void;
  goalCount?: number;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(skill)}
      className={`group w-full text-left rounded-2xl border p-5 transition-all cursor-pointer ${
        selected
          ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/15"
          : "border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-sm"
      }`}
      aria-pressed={selected}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
            selected ? "bg-blue-700 text-white" : "bg-blue-50 text-blue-700 group-hover:bg-blue-100"
          }`}
        >
          <SkillIcon skillName={skill.skill_name} />
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">{skill.category}</Badge>
          {selected && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-700 text-white">
              <Check className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
        </div>
      </div>

      <h3 className="mt-4 text-base font-semibold text-slate-900">{skill.skill_name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{skill.description}</p>

      {typeof goalCount === "number" && (
        <p className="mt-3 text-xs font-medium text-slate-500 tabular-nums">
          {goalCount === 0 ? "No goals yet" : `${goalCount} active ${goalCount === 1 ? "goal" : "goals"}`}
        </p>
      )}
    </button>
  );
}
