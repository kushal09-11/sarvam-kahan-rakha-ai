"use client";

import React from "react";
import { FlaskConical } from "lucide-react";
import { env } from "@/lib/env";

export function DemoBanner() {
  if (!env.demoMode) return null;

  return (
    <div
      className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-950"
      role="status"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-center">
        <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          <strong className="font-semibold">Demo Preview Mode:</strong> Displaying simulated local data
          (<code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">NEXT_PUBLIC_DEMO_MODE=true</code>)
          because no live Supabase/FastAPI backend is connected.
        </span>
      </div>
    </div>
  );
}
