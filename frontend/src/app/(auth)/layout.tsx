import Link from "next/link";
import { DemoBanner } from "@/components/layout/DemoBanner";
import { Logo } from "@/components/layout/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <DemoBanner />
      <header className="px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-5xl flex items-center justify-between">
          <Link href="/">
            <Logo />
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            Back to home
          </Link>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 pb-16 pt-4">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
