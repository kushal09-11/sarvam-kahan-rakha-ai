import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DemoBanner } from "@/components/layout/DemoBanner";
import { Logo } from "@/components/layout/Logo";
import { Skeleton } from "@/components/ui/Skeleton";

function AppShellFallback() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <DemoBanner />
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-3 text-center">
          <div className="flex justify-center">
            <Logo />
          </div>
          <Skeleton className="mx-auto h-3 w-40" />
          <p className="text-xs text-slate-500">Loading workspace…</p>
        </div>
      </div>
    </div>
  );
}

export default function ProtectedAppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppShellFallback />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
