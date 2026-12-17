// E聊 2.0 新特性时间线区块（id=whatsnew，对应 NAV_ITEMS 锚点）
import { ArrowUpRight, Rocket } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { BRAND, RELEASE_NOTES } from "@/lib/landing";

const TAG_STYLE: Record<string, string> = {
  更快: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-300",
  更稳: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300",
  更安全: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-300",
  更好用: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/10 dark:text-violet-300",
};

export function ReleaseNotes() {
  const items = RELEASE_NOTES?.length ? RELEASE_NOTES : [];

  return (
    <section id="whatsnew" className="scroll-mt-24 border-t border-slate-200/70 bg-white py-24 dark:border-white/[0.07] dark:bg-[#0e1118]">
      <div className="mx-auto max-w-[1240px] px-6">
        {/* 区块头 */}
        <div className="reveal reveal-up flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3.5 py-1.5 text-[12px] font-medium tracking-wide text-slate-500 dark:border-white/12 dark:text-slate-400">
              <Rocket size={13} className="text-blue-600 dark:text-blue-400" />
              {BRAND.name} {BRAND.version} 更新日志
            </span>
            <h2 className="mt-5 text-[clamp(30px,4vw,46px)] font-black leading-[1.1] tracking-[-0.03em]">
              这一版，把<span className="text-blue-600 dark:text-blue-400">快与稳</span>做实了
            </h2>
          </div>
          <Link
            to="/app"
            className="group inline-flex items-center gap-1.5 text-[15px] font-semibold text-blue-600 transition-colors duration-200 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            直接进工作台试试
            <ArrowUpRight size={16} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* 时间线 */}
        <ol className="relative mt-14 space-y-0 border-l border-slate-200 pl-0 dark:border-white/10">
          {items.map((note, i) => (
            <li
              key={note.title}
              className="reveal reveal-up group relative grid gap-4 pb-12 pl-8 last:pb-0 sm:grid-cols-[180px_1fr] sm:gap-10 sm:pl-12"
              data-reveal-delay={String(i * 90)}
            >
              {/* 节点圆点 */}
              <span
                aria-hidden
                className="absolute -left-[9px] top-1.5 size-[17px] rounded-full border-[3px] border-white bg-blue-600 shadow-[0_0_0_3px_rgba(37,99,235,0.18)] transition-all duration-200 group-hover:scale-110 dark:border-[#0e1118]"
              />
              <div className="flex flex-col gap-2">
                <span
                  className={`inline-flex w-fit items-center rounded-full border px-3 py-1 text-[12px] font-semibold ${
                    TAG_STYLE[note.tag] ?? "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/12 dark:bg-white/[0.05] dark:text-slate-300"
                  }`}
                >
                  {note.tag}
                </span>
                <time className="font-mono text-[13px] tracking-tight text-slate-400 tabular-nums dark:text-slate-500">
                  v{BRAND.version}.{i + 1}.0
                </time>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-[#f7f8fa] p-6 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-blue-200 group-hover:shadow-[0_16px_40px_-24px_rgba(37,99,235,0.45)] dark:border-white/[0.08] dark:bg-white/[0.03] dark:group-hover:border-blue-400/25">
                <h3 className="text-[17px] font-bold tracking-tight">{note.title}</h3>
                <p className="mt-2 text-[15px] leading-[1.7] text-slate-600 dark:text-slate-400">{note.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
