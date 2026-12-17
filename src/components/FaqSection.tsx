// FAQ 手风琴区块：id="faq"，与 NAV_ITEMS 中的 #faq 对应
import { useState } from "react";
import { ChevronDown, MessageCircleQuestion } from "lucide-react";
import { FAQS } from "@/lib/landing";
import { cn } from "@/lib/utils";

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-24 border-t border-slate-200 bg-white py-24 dark:border-white/[0.07] dark:bg-[#0e1116]">
      <div className="mx-auto max-w-[860px] px-6">
        <div className="reveal reveal-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1 text-[12px] font-medium tracking-wide text-slate-500 dark:border-white/12 dark:text-slate-400">
            <MessageCircleQuestion size={13} />
            FAQ
          </span>
          <h2 className="mt-5 text-[clamp(30px,4vw,44px)] font-black leading-[1.1] tracking-[-0.03em]">
            你可能想问
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-500 dark:text-slate-400">
            关于加密、漫游与付费的常见疑问，一次说清。
          </p>
        </div>

        <div className="reveal reveal-up mt-10 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-[#fbfcfe] dark:divide-white/[0.07] dark:border-white/10 dark:bg-white/[0.02]">
          {FAQS?.length ? (
            FAQS.map((item, idx) => {
              const isOpen = open === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="group flex w-full items-center justify-between gap-6 px-6 py-5 text-left transition-colors duration-200 hover:bg-blue-50/60 dark:hover:bg-white/[0.04]"
                  >
                    <span
                      className={cn(
                        "text-[16px] font-semibold transition-colors duration-200",
                        isOpen
                          ? "text-blue-700 dark:text-blue-300"
                          : "text-slate-800 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-300"
                      )}
                    >
                      {item.q}
                    </span>
                    <ChevronDown
                      size={18}
                      className={cn(
                        "shrink-0 text-slate-400 transition-transform duration-300 ease-out",
                        isOpen && "rotate-180 text-blue-600 dark:text-blue-400"
                      )}
                    />
                  </button>
                  <div
                    className={cn(
                      "grid transition-all duration-300 ease-out",
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="px-6 pb-5 text-[15px] leading-[1.75] text-slate-600 dark:text-slate-400">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <p className="px-6 py-8 text-[15px] text-slate-500 dark:text-slate-400">暂无常见问题。</p>
          )}
        </div>
      </div>
    </section>
  );
}
