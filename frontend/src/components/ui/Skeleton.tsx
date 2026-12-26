import React from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/75 ${className}`} aria-hidden="true" />;
}

export function StatSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="mt-3 h-8 w-16" />
      <Skeleton className="mt-2 h-3 w-32" />
    </div>
  );
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-6 space-y-3">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="h-3.5 w-64" />
      <div className="pt-2 space-y-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton key={idx} className={`h-4 ${idx === lines - 1 ? "w-2/3" : "w-full"}`} />
        ))}
      </div>
    </div>
  );
}
