import {
  BookOpen,
  CalendarCheck,
  GraduationCap,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";

const FLOATING_MODULES = [
  { icon: Users, label: "Students", color: "text-blue-600", pos: "-left-16 -top-10 -rotate-6" },
  { icon: CalendarCheck, label: "Attendance", color: "text-emerald-600", pos: "left-12 -top-16 rotate-3" },
  { icon: Wallet, label: "Finance", color: "text-violet-600", pos: "right-[-4.5rem] -top-8 rotate-6" },
  { icon: BookOpen, label: "LMS", color: "text-indigo-600", pos: "-left-20 bottom-2 rotate-6" },
  { icon: Sparkles, label: "AI Copilot", color: "text-cyan-600", pos: "right-[-4rem] bottom-0 -rotate-6" },
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen grid-cols-1 lg:grid-cols-2 bg-gradient-to-br from-[#f8f7ff] via-[#f8fafc] to-[#eef6ff]">
      {/* Subtle ambient background glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 top-1/4 size-96 rounded-full bg-violet-200/35 blur-3xl" />
        <div className="absolute right-1/4 top-10 size-80 rounded-full bg-blue-200/30 blur-3xl" />
        <div className="absolute bottom-10 right-10 size-96 rounded-full bg-indigo-200/30 blur-3xl" />
      </div>

      {/* Left Brand & Showcase Panel */}
      <div className="relative hidden flex-col items-center justify-center overflow-hidden border-r border-slate-200/60 px-12 py-16 lg:flex">
        {/* Subtle dot/constellation pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, rgb(148 163 184 / 0.28) 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />

        <div className="relative z-10 flex max-w-md flex-col items-center text-center">
          {/* Orbiting module cluster */}
          <div className="relative mb-14 flex size-44 items-center justify-center">
            <div className="absolute inset-2 rounded-full border border-indigo-200/70" />
            <div className="absolute -inset-6 rounded-full border border-dashed border-violet-200/70" />

            {FLOATING_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.label}
                  className={`absolute ${mod.pos} flex size-12 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-lg shadow-indigo-950/5`}
                  title={mod.label}
                >
                  <Icon className={`size-5 ${mod.color}`} />
                </div>
              );
            })}

            {/* Center EduOS Hexagon Emblem */}
            <div className="relative flex size-20 items-center justify-center rounded-3xl border border-indigo-200/80 bg-white shadow-xl shadow-indigo-500/15">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white shadow-inner">
                <GraduationCap className="size-7" />
              </div>
            </div>
          </div>

          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600 shadow-xs">
            <span className="size-2 rounded-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
            Smarter Schools. Brighter Futures.
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.12] sm:text-5xl">
            <span className="block">Learn.</span>
            <span className="block">Manage.</span>
            <span className="block bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 bg-clip-text text-transparent">
              Accelerate.
            </span>
          </h1>

          <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-500">
            One unified AI-native workspace for Admissions, Academics, Attendance, Finance, LMS, and Parent Communication.
          </p>
        </div>
      </div>

      {/* Right Auth Card Panel */}
      <div className="relative z-10 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px] rounded-2xl border border-slate-200/80 bg-white/95 p-7 sm:p-8 shadow-2xl shadow-indigo-950/10 backdrop-blur-sm">
          <div className="mb-6 flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white shadow-sm">
              <GraduationCap className="size-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">EDUOS AI</span>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
