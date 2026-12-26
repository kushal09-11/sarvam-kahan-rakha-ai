import Link from "next/link";
import { ArrowRight, CheckCircle2, Code2, MessageSquare, Mic } from "lucide-react";
import { DemoBanner } from "@/components/layout/DemoBanner";
import { Logo } from "@/components/layout/Logo";

const LOOP_STEPS = [
  { step: "01", title: "Assess", detail: "Pick a skill and set your current and target level." },
  { step: "02", title: "Learn", detail: "Open focused explanations tailored to your goal." },
  { step: "03", title: "Practise", detail: "Submit written responses, transcripts, or code." },
  { step: "04", title: "Get Feedback", detail: "Review rubric scores, strengths, and exact evidence." },
  { step: "05", title: "Improve", detail: "Follow your next recommendation and track progress." },
];

const INITIAL_SKILLS = [
  {
    icon: Mic,
    title: "Spoken English",
    category: "Language",
    desc: "Practise everyday and placement conversations using transcript-based feedback.",
  },
  {
    icon: Code2,
    title: "Python Fundamentals",
    category: "Programming",
    desc: "Write and refine introductory Python solutions with structured coaching reviews.",
  },
  {
    icon: MessageSquare,
    title: "Interview Communication",
    category: "Career",
    desc: "Structure clear, concise answers for behavioral and technical interviews.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <DemoBanner />
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
              Your Personal AI Learning &amp; Practice Coach
            </span>
            <h1 className="mt-5 text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]">
              Learn anything. Practise actively. Improve continuously.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed">
              SkillSathi AI replaces passive videos and generic chat with a structured practice loop.
              Set a measurable goal, follow your learning path, submit real attempts, and receive
              evidence-backed coaching feedback.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition-colors shadow-xs"
              >
                Start learning free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Continue your path
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Structured rubric feedback
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Built for college &amp; early-career learners
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Real backend progress tracking
              </span>
            </div>
          </div>

          <div className="mt-14 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              The SkillSathi Learning Loop
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {LOOP_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    {item.step}
                  </span>
                  <h2 className="mt-1.5 text-sm font-semibold text-slate-900">{item.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-12">
            <h2 className="text-lg font-semibold text-slate-900">Start with core career skills</h2>
            <p className="mt-1 text-sm text-slate-500">
              Loaded dynamically from the SkillSathi catalogue after sign-in.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {INITIAL_SKILLS.map(({ icon: Icon, title, category, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {category}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>SkillSathi AI — Practice-first learning &amp; coaching platform</p>
          <p>ASSESS → LEARN → PRACTISE → GET FEEDBACK → IMPROVE</p>
        </div>
      </footer>
    </div>
  );
}
