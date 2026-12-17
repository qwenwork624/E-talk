// 官网极简页脚：品牌标识 + 返回网页工作台入口 + 版权信息
import { ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { BRAND } from "@/lib/landing";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-white/10 dark:bg-[#0b0d12]">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-6 py-14 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-blue-600 text-lg font-black text-white shadow-[0_10px_26px_-12px_rgba(37,99,235,0.8)]">
            E
          </span>
          <div>
            <p className="text-[15px] font-bold tracking-wide text-slate-900 dark:text-slate-100">
              {BRAND.name}
              <span className="ml-2 rounded-md border border-slate-200 px-1.5 py-0.5 align-middle text-[11px] font-medium text-slate-500 dark:border-white/12 dark:text-slate-400">
                {BRAND.version}
              </span>
            </p>
            <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">{BRAND.slogan}</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:items-end">
          <Link
            to="/app"
            className="group inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-6 py-3 text-[14px] font-semibold text-blue-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-100 active:translate-y-0 dark:border-blue-400/25 dark:bg-blue-500/10 dark:text-blue-300 dark:hover:bg-blue-500/20"
          >
            返回网页工作台
            <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
          <p className="text-[12px] text-slate-400 dark:text-slate-500">
            © {new Date().getFullYear()} {BRAND.name} · 纯前端演示版本，数据仅存于本机浏览器
          </p>
        </div>
      </div>
    </footer>
  );
}
