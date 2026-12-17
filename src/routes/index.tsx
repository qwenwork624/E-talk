// E聊 2.0 官网首页：品牌导航 + Hero（含聊天演示卡）+ 功能/新特性/多端/安全/价格/FAQ
// 聊天工作台已迁至 /app（src/routes/app.tsx），此处仅通过「体验网页工作台」入口跳转
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Download, Moon, Sparkles, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { BRAND } from "@/lib/landing";
import { LandingNav } from "@/components/LandingNav";
import { DemoChatCard } from "@/components/DemoChatCard";
import { FeatureGrid } from "@/components/FeatureGrid";
import { ReleaseNotes } from "@/components/ReleaseNotes";
import { PlatformShowcase } from "@/components/PlatformShowcase";
import { SecuritySection } from "@/components/SecuritySection";
import { PricingTable } from "@/components/PricingTable";
import { FaqSection } from "@/components/FaqSection";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/")({ component: LandingPage });

function LandingPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900 antialiased dark:bg-[#0b0d12] dark:text-slate-100">
      <LandingNav />

      {/* Hero */}
      <section className="relative overflow-hidden">
        {/* 背景：细网格 + 右上冷色光晕 */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.55] [background-image:linear-gradient(to_right,rgba(15,23,42,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.05)_1px,transparent_1px)] [background-size:56px_56px] dark:opacity-[0.25]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 size-[620px] rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.16),transparent_62%)]"
        />
        <div className="relative mx-auto grid max-w-[1240px] gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-32 lg:pt-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-[13px] text-slate-600 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.18)] backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
              <Sparkles size={14} className="text-blue-600 dark:text-blue-400" />
              {BRAND.claim}
            </span>

            <h1 className="mt-8 text-[clamp(48px,7vw,88px)] font-black leading-[0.98] tracking-[-0.04em]">
              让沟通<span className="text-blue-600 dark:text-blue-400">，</span>
              <br />
              快人一步
            </h1>

            <p className="mt-7 max-w-[560px] text-[17px] leading-[1.75] text-slate-600 dark:text-slate-400">
              {BRAND.intro}
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => window.alert("本版本为纯前端演示源码，安装包请在正式渠道获取。")}
                className="group inline-flex items-center gap-2 rounded-full bg-blue-600 px-7 py-3.5 text-[15px] font-semibold text-white shadow-[0_12px_32px_-12px_rgba(37,99,235,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 active:translate-y-0"
              >
                <Download size={17} className="transition-transform duration-200 group-hover:translate-y-0.5" />
                免费下载
              </button>
              <a
                href="#whatsnew"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-3.5 text-[15px] font-semibold text-slate-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_28px_-14px_rgba(15,23,42,0.3)] active:translate-y-0 dark:border-white/12 dark:bg-white/[0.04] dark:text-slate-100"
              >
                看 2.0 新特性
                <ArrowRight size={16} className="rotate-90" />
              </a>
              <Link
                to="/app"
                className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-7 py-3.5 text-[15px] font-semibold text-blue-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-100 active:translate-y-0 dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-300"
              >
                体验网页工作台
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>

          <DemoChatCard />
        </div>
      </section>

      <FeatureGrid />
      <ReleaseNotes />
      <PlatformShowcase />
      <SecuritySection />
      <PricingTable />
      <FaqSection />
      <SiteFooter />

      {/* 主题切换：全站唯一入口 */}
      <button
        type="button"
        onClick={() => setTheme(dark ? "light" : "dark")}
        aria-label={dark ? "切换到浅色主题" : "切换到深色主题"}
        className="fixed bottom-6 right-6 z-30 flex size-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/90 text-slate-600 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:text-blue-600 active:translate-y-0 dark:border-white/12 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:text-blue-400"
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    </div>
  );
}
