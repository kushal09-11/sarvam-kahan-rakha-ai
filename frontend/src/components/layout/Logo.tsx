import React from "react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="9" fill="#1D4ED8" />
        <path
          d="M10.5 21.5L14.5 11.5L18.5 18L22 10.5"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22" cy="10.5" r="2" fill="#BFDBFE" />
      </svg>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-bold tracking-tight text-slate-900">
            SkillSathi <span className="text-blue-700">AI</span>
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-slate-500">Practice-first coach</span>
        </span>
      )}
    </span>
  );
}
