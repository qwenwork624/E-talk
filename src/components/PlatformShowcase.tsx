// 多端覆盖区块：id="platforms"，对应 NAV_ITEMS 中的「多端」锚点
// 视觉：浅底冷灰 + 品牌蓝；三端卡片内联设备示意（手机/桌面/浏览器），首屏外内容复用全局 reveal 引擎
import { Monitor, Smartphone, Globe, Check } from "lucide-react";
import { BRAND, PLATFORMS } from "@/lib/landing";

const ICONS = [Smartphone, Monitor, Globe];

export function PlatformShowcase() {
  return (
    <section id="platforms" className="scroll-mt-24 border-t border-slate-200/70 bg-white py-24 dark:border-white/[0.06] dark:bg-[#0e1117]">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="reveal max-w-[620px]">
          <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">Platforms</p>
          <h2 className="mt-4 text-[clamp(32px,4.4vw,52px)] font-black leading-[1.08] tracking-[-0.03em]">
            一处登录，{BRAND.name} 跟着你换设备
          </h2>
          <p className="mt-5 text-[16px] leading-[1.75] text-slate-600 dark:text-slate-400">
            手机、桌面、网页三端同时在线，会话与未读状态秒级对齐，接着上一端继续聊。
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {PLATFORMS.map((p, i) => {
            const Icon = ICONS[i] ?? Globe;
            return (
              <article
                key={p.name}
                className="reveal group flex flex-col rounded-3xl border border-slate-200 bg-[#f7f8fa] p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-300 hover:shadow-[0_24px_60px_-28px_rgba(37,99,235,0.45)] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-400/40"
                data-reveal-delay={i * 120}
              >
                <DeviceFrame index={i} />

                <div className="mt-7 flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 transition-colors duration-200 group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-400/10 dark:text-blue-400">
                    <Icon size={18} />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">{p.meta}</p>
                    <h3 className="text-[17px] font-bold leading-tight">{p.name}</h3>
                  </div>
                </div>

                <p className="mt-4 text-[14px] leading-[1.7] text-slate-600 dark:text-slate-400">{p.note}</p>

                <ul className="mt-5 space-y-2 border-t border-slate-200 pt-5 dark:border-white/[0.07]">
                  {SYNC_POINTS[i].map((item) => (
                    <li key={item} className="flex items-center gap-2 text-[13px] text-slate-500 dark:text-slate-400">
                      <Check size={14} className="shrink-0 text-blue-600 dark:text-blue-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// 各端能力要点（组件内部数据，不跨文件传递）
const SYNC_POINTS: string[][] = [
  ["系统推送直达", "手势快速回复"],
  ["多窗口并行", "拖拽发送文件"],
  ["免安装即用", "实时同步会话"],
];

// 设备示意框：纯 CSS 结构，装饰性质，不含真实截图
function DeviceFrame({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="flex h-[168px] items-end justify-center rounded-2xl bg-gradient-to-b from-blue-50 to-transparent pt-4 dark:from-blue-500/[0.07]">
        <div className="relative h-[150px] w-[76px] rounded-[18px] border-[3px] border-slate-800 bg-white shadow-[0_10px_24px_-14px_rgba(15,23,42,0.5)] transition-transform duration-300 group-hover:-translate-y-1 dark:border-slate-600 dark:bg-[#171b22]">
          <span className="absolute left-1/2 top-1.5 h-1 w-6 -translate-x-1/2 rounded-full bg-slate-300 dark:bg-slate-600" />
          <span className="absolute bottom-6 left-2 right-6 h-3 rounded-full bg-blue-600/80" />
          <span className="absolute bottom-11 left-2 right-10 h-3 rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
      </div>
    );
  }
  if (index === 1) {
    return (
      <div className="flex h-[168px] items-end justify-center rounded-2xl bg-gradient-to-b from-blue-50 to-transparent pb-2 pt-4 dark:from-blue-500/[0.07]">
        <div className="transition-transform duration-300 group-hover:-translate-y-1">
          <div className="h-[104px] w-[168px] rounded-lg border-[3px] border-slate-800 bg-white p-2 shadow-[0_10px_24px_-14px_rgba(15,23,42,0.5)] dark:border-slate-600 dark:bg-[#171b22]">
            <span className="block h-2.5 w-2/3 rounded-full bg-blue-600/80" />
            <span className="mt-2 block h-2 w-1/2 rounded-full bg-slate-200 dark:bg-white/10" />
            <span className="mt-1.5 block h-2 w-3/5 rounded-full bg-slate-200 dark:bg-white/10" />
          </div>
          <span className="mx-auto block h-2 w-[100px] rounded-b-md bg-slate-800/80 dark:bg-slate-600" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-[168px] items-center justify-center rounded-2xl bg-gradient-to-b from-blue-50 to-transparent px-4 dark:from-blue-500/[0.07]">
      <div className="w-full rounded-xl border border-slate-200 bg-white shadow-[0_10px_24px_-14px_rgba(15,23,42,0.5)] transition-transform duration-300 group-hover:-translate-y-1 dark:border-white/10 dark:bg-[#171b22]">
        <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2 dark:border-white/[0.07]">
          <span className="size-2 rounded-full bg-red-400" />
          <span className="size-2 rounded-full bg-amber-400" />
          <span className="size-2 rounded-full bg-emerald-400" />
          <span className="ml-2 h-3 flex-1 rounded-full bg-slate-100 dark:bg-white/[0.06]" />
        </div>
        <div className="space-y-2 px-3 py-3">
          <span className="block h-2.5 w-1/3 rounded-full bg-blue-600/80" />
          <span className="block h-2 w-4/5 rounded-full bg-slate-200 dark:bg-white/10" />
          <span className="block h-2 w-2/3 rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
      </div>
    </div>
  );
}
