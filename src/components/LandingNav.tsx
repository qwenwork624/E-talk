// 官网顶部导航：品牌 + 锚点导航（与 NAV_ITEMS 一一对应）+ 下载按钮 + 移动端菜单
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Menu, X } from "lucide-react";
import { BRAND, NAV_ITEMS } from "@/lib/landing";
import { cn } from "@/lib/utils";

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  // 首屏透明覆盖浅底 Hero，滚动后切换为实底 + 深色前景，两套背景/前景成对定义
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-all duration-300",
        scrolled || open
          ? "border-b border-slate-200 bg-[#f7f8fa]/92 backdrop-blur-md dark:border-white/10 dark:bg-[#0b0d12]/92"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-6 px-6 lg:h-[72px]">
        {/* 品牌 */}
        <a href="#top" className="flex shrink-0 items-center gap-2.5">
          <span className="relative flex size-9 items-center justify-center rounded-xl bg-blue-600 text-[15px] font-black text-white shadow-[0_6px_18px_-8px_rgba(37,99,235,0.9)]">
            E
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-blue-300 ring-2 ring-[#f7f8fa] dark:ring-[#0b0d12]" />
          </span>
          <span className="text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {BRAND.name}
          </span>
          <span className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:border-white/12 dark:text-slate-400">
            {BRAND.version}
          </span>
        </a>

        {/* 桌面导航 */}
        <nav className="hidden items-center gap-8 lg:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="group relative text-[14px] font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              {item.label}
              <span className="absolute -bottom-1.5 left-0 h-[2px] w-0 rounded-full bg-blue-600 transition-all duration-300 group-hover:w-full dark:bg-blue-400" />
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            to="/app"
            className="hidden text-[14px] font-medium text-slate-600 transition-colors duration-200 hover:text-blue-600 md:inline dark:text-slate-400 dark:hover:text-blue-400"
          >
            工作台
          </Link>
          <button
            type="button"
            onClick={() => window.alert("本版本为纯前端演示源码，安装包请在正式渠道获取。")}
            className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_10px_26px_-12px_rgba(37,99,235,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 active:translate-y-0"
          >
            <Download size={15} />
            免费下载
          </button>
          {/* 移动端开关 */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "关闭菜单" : "打开菜单"}
            aria-expanded={open}
            className="flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white/70 text-slate-700 transition-colors duration-200 hover:text-blue-600 lg:hidden dark:border-white/12 dark:bg-white/[0.05] dark:text-slate-200"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* 移动端菜单：展开时与实底背景配对，保证前景可读 */}
      {open && (
        <nav className="border-t border-slate-200 bg-[#f7f8fa] px-6 pb-5 pt-2 lg:hidden dark:border-white/10 dark:bg-[#0b0d12]">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block border-b border-slate-100 py-3.5 text-[15px] font-medium text-slate-700 last:border-0 transition-colors duration-200 hover:text-blue-600 dark:border-white/[0.06] dark:text-slate-300 dark:hover:text-blue-400"
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/app"
            onClick={() => setOpen(false)}
            className="mt-3 block rounded-xl bg-blue-50 py-3 text-center text-[15px] font-semibold text-blue-700 dark:bg-blue-500/12 dark:text-blue-300"
          >
            体验网页工作台
          </Link>
        </nav>
      )}
    </header>
  );
}
