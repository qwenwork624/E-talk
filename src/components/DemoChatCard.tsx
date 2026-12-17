// Hero 右侧聊天演示卡：静态展示 E聊 2.0 会话界面（内容来自 landing 契约，非真实账号）
import { ArrowRight, Check, FileText, Image as ImageIcon, Paperclip, Smile } from "lucide-react";
import { DEMO_CHAT } from "@/lib/landing";

const AVATAR_COLOR = "#2563eb";

export function DemoChatCard() {
  return (
    <div className="relative mx-auto w-full max-w-[440px]">
      {/* 主体卡片 */}
      <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_40px_90px_-40px_rgba(15,23,42,0.4)] dark:border-white/10 dark:bg-[#12151c]">
        {/* 会话头 */}
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-white/[0.07]">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white"
            style={{ backgroundColor: AVATAR_COLOR }}
          >
            {DEMO_CHAT.partner.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              {DEMO_CHAT.partner}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-slate-500 dark:text-slate-400">
              <span className="size-1.5 rounded-full bg-blue-600 [animation:pulse-dot_1.6s_ease-in-out_infinite]" />
              {DEMO_CHAT.status}
              <span className="tracking-widest text-slate-400 dark:text-slate-500">···</span>
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:bg-white/[0.07] dark:text-slate-300">
            {DEMO_CHAT.badge}
          </span>
        </div>

        {/* 消息流 */}
        <div className="flex flex-col gap-5 px-5 py-6">
          {DEMO_CHAT.messages.map((m, i) => (
            <div key={i} className={`flex flex-col gap-1.5 ${m.from === "me" ? "items-end" : "items-start"}`}>
              <div
                className={
                  m.from === "me"
                    ? "max-w-[85%] rounded-2xl rounded-tr-md bg-blue-600 px-4 py-3 text-[14px] leading-[1.6] text-white shadow-[0_10px_26px_-14px_rgba(37,99,235,0.8)]"
                    : "max-w-[85%] rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3 text-[14px] leading-[1.6] text-slate-800 dark:bg-white/[0.07] dark:text-slate-100"
                }
              >
                {m.text}
              </div>
              <span className="flex items-center gap-1 px-1 text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                {m.time}
                {m.from === "me" && "read" in m && m.read && (
                  <>
                    <Check size={12} className="-mr-1.5 text-blue-600 dark:text-blue-400" />
                    <Check size={12} className="text-blue-600 dark:text-blue-400" />
                    <span className="ml-0.5 text-blue-600 dark:text-blue-400">已读</span>
                  </>
                )}
              </span>
            </div>
          ))}
        </div>

        {/* 输入区 */}
        <div className="flex items-center gap-3 border-t border-slate-100 px-5 py-4 dark:border-white/[0.07]">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-slate-100 px-4 py-3 dark:bg-white/[0.06]">
            <Smile size={16} className="shrink-0 text-slate-400 dark:text-slate-500" />
            <span className="truncate text-[13px] text-slate-400 dark:text-slate-500">
              {DEMO_CHAT.inputPlaceholder}
            </span>
          </div>
          <button
            type="button"
            aria-label="发送"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition-all duration-200 hover:bg-blue-700 active:scale-95"
          >
            <ArrowRight size={17} />
          </button>
        </div>
      </div>

      {/* 左下角性能浮标 */}
      <div className="absolute -bottom-6 left-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.35)] backdrop-blur-md sm:left-6 dark:border-white/10 dark:bg-[#161a22]/95">
        <p className="text-[15px] font-bold text-blue-600 tabular-nums dark:text-blue-400">
          {DEMO_CHAT.speedStat.value} <span className="font-semibold">{DEMO_CHAT.speedStat.label}</span>
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{DEMO_CHAT.speedStat.sub}</p>
      </div>

      {/* 右上角装饰：文件与图片气泡，纯装饰不影响可读性 */}
      <div className="pointer-events-none absolute -right-3 -top-5 hidden items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.3)] sm:flex dark:border-white/10 dark:bg-[#161a22]/95">
        <FileText size={15} className="text-slate-500 dark:text-slate-400" />
        <Paperclip size={13} className="text-slate-400 dark:text-slate-500" />
      </div>
      <div className="pointer-events-none absolute -left-4 top-1/3 hidden size-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/95 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.3)] sm:flex dark:border-white/10 dark:bg-[#161a22]/95">
        <ImageIcon size={17} className="text-slate-500 dark:text-slate-400" />
      </div>

    </div>
  );
}
