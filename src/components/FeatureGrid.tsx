// 功能区块：非对称卡片网格（首卡跨双列大卡，其余小卡），引用 @/lib/landing 的 FEATURES
import { FEATURES } from "@/lib/landing";
import { cn } from "@/lib/utils";

const ICONS = ["⚡", "◎", "☺", "≡", "⛨", "⌘"];

export function FeatureGrid() {
  return (
    <section id="features" className="scroll-mt-24 border-t border-slate-200/70 bg-white py-24 dark:border-white/[0.06] dark:bg-[#0e1117]">
      <div className="mx-auto max-w-[1240px] px-6">
        <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400">Features</p>
        <h2 className="mt-4 max-w-[680px] text-[clamp(32px,4.5vw,52px)] font-black leading-[1.08] tracking-[-0.03em]">
          沟通这件事，我们抠到了像素级。
        </h2>
        <p className="mt-5 max-w-[560px] text-[16px] leading-[1.75] text-slate-600 dark:text-slate-400">
          从发出去那一下，到对方读到的那一秒，每个环节都值得更快一点。
        </p>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <article
              key={f.title}
              className={cn(
                "reveal group relative flex flex-col justify-between overflow-hidden rounded-3xl border p-7 transition-all duration-300 hover:-translate-y-1",
                i === 0 && "sm:col-span-2",
                i === 0
                  ? "border-transparent bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-[0_24px_60px_-24px_rgba(37,99,235,0.6)]"
                  : "border-slate-200 bg-[#f9fafb] hover:border-blue-300 hover:shadow-[0_18px_44px_-22px_rgba(15,23,42,0.3)] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-400/40"
              )}
              data-reveal-delay={String(Math.min(i, 4) * 90)}
            >
              {i === 0 && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-white/10 blur-2xl transition-transform duration-500 group-hover:scale-125"
                />
              )}
              <div className="relative">
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-2xl text-lg font-bold",
                    i === 0 ? "bg-white/15 text-white" : "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
                  )}
                >
                  {ICONS[i % ICONS.length]}
                </span>
                <h3 className={cn("mt-5 text-[19px] font-bold tracking-tight", i === 0 ? "text-white" : "")}>{f.title}</h3>
                <p className={cn("mt-2.5 text-[14.5px] leading-[1.7]", i === 0 ? "text-blue-50/90" : "text-slate-600 dark:text-slate-400")}>
                  {f.desc}
                </p>
              </div>

              <div className={cn("relative mt-7 flex items-baseline gap-2.5 border-t pt-5", i === 0 ? "border-white/20" : "border-slate-200 dark:border-white/10")}>
                <span className={cn("text-[26px] font-black tabular-nums tracking-tight", i === 0 ? "text-white" : "text-slate-900 dark:text-white")}>
                  {f.kpi}
                </span>
                <span className={cn("text-[12.5px] font-medium", i === 0 ? "text-blue-100/80" : "text-slate-500 dark:text-slate-500")}>
                  {f.kpiLabel}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
