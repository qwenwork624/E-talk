// E聊 官网 · 价格区块：三档方案 + 月/年计费切换（年付按 8 折展示）
import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { PLANS } from "@/lib/landing";
import { cn } from "@/lib/utils";

type Cycle = "monthly" | "yearly";

const YEARLY_DISCOUNT = 0.8;

// ¥18 -> ¥172.8 这类小数不美观，年付价取整展示
function formatPrice(price: string, cycle: Cycle): string {
  if (price === "免费") return price;
  const num = Number.parseFloat(price.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(num)) return price;
  if (cycle === "monthly") return `¥${num}`;
  return `¥${Math.round(num * 12 * YEARLY_DISCOUNT)}`;
}

function formatUnit(unit: string, cycle: Cycle): string {
  if (unit === "永久") return unit;
  if (cycle === "monthly") return unit;
  // 年付时把 "/ 月"、"/ 人 / 月" 换成年度口径
  return unit.includes("人") ? " / 人 / 年" : " / 年";
}

export function PricingTable() {
  const [cycle, setCycle] = useState<Cycle>("monthly");

  return (
    <section id="pricing" className="scroll-mt-24 border-t border-slate-200/70 bg-white py-24 dark:border-white/[0.06] dark:bg-[#0e1117]">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="reveal reveal-up flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">Pricing</p>
            <h2 className="mt-4 text-[clamp(32px,4.4vw,52px)] font-black leading-[1.08] tracking-[-0.03em]">
              按需选择，
              <br />
              随时可升级
            </h2>
            <p className="mt-5 max-w-[520px] text-[16px] leading-[1.7] text-slate-600 dark:text-slate-400">
              核心通讯能力所有版本一致，付费版提升群组规模、漫游时长与协作空间。
            </p>
          </div>

          {/* 计费周期切换 */}
          <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1 dark:border-white/10 dark:bg-white/[0.04]">
            {(
              [
                { key: "monthly", label: "按月" },
                { key: "yearly", label: "按年 · 省 20%" },
              ] as { key: Cycle; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setCycle(opt.key)}
                className={cn(
                  "rounded-full px-5 py-2 text-[14px] font-semibold transition-all duration-200",
                  cycle === opt.key
                    ? "bg-blue-600 text-white shadow-[0_6px_18px_-8px_rgba(37,99,235,0.8)]"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan, idx) => (
            <article
              key={plan.name}
              data-reveal-delay={idx * 110}
              className={cn(
                "reveal reveal-up relative flex flex-col rounded-3xl border p-8 transition-all duration-300",
                plan.highlight
                  ? "border-blue-600 bg-gradient-to-b from-blue-600 to-blue-700 text-white shadow-[0_28px_60px_-24px_rgba(37,99,235,0.6)] lg:-mt-4 lg:mb-4"
                  : "border-slate-200 bg-slate-50/70 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_20px_44px_-24px_rgba(15,23,42,0.3)] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20"
              )}
            >
              {plan.highlight && (
                <span className="absolute -top-3 left-8 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[12px] font-bold text-amber-950">
                  <Sparkles size={12} /> 最受欢迎
                </span>
              )}

              <p className={cn("text-[15px] font-bold", plan.highlight ? "text-blue-100" : "text-slate-900 dark:text-white")}>
                {plan.name}
              </p>

              <div className="mt-6 flex items-baseline gap-1.5">
                <span className={cn("text-[44px] font-black leading-none tracking-[-0.03em]", plan.highlight ? "text-white" : "text-slate-900 dark:text-white")}>
                  {formatPrice(plan.price, cycle)}
                </span>
                <span className={cn("text-[14px]", plan.highlight ? "text-blue-100" : "text-slate-500 dark:text-slate-400")}>
                  {formatUnit(plan.unit, cycle)}
                </span>
              </div>

              <ul className="mt-8 flex-1 space-y-3.5">
                {plan.items?.length ? (
                  plan.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[14px] leading-relaxed">
                      <Check
                        size={16}
                        strokeWidth={2.6}
                        className={cn("mt-0.5 shrink-0", plan.highlight ? "text-blue-200" : "text-blue-600 dark:text-blue-400")}
                      />
                      <span className={plan.highlight ? "text-blue-50" : "text-slate-600 dark:text-slate-300"}>{item}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-[14px] text-slate-500">暂无可用权益</li>
                )}
              </ul>

              <button
                type="button"
                onClick={() => window.alert(`「${plan.name}」为演示方案，本版本不含真实支付流程。`)}
                className={cn(
                  "mt-9 w-full rounded-full px-6 py-3.5 text-[15px] font-semibold transition-all duration-200 active:scale-[0.98]",
                  plan.highlight
                    ? "bg-white text-blue-700 hover:bg-blue-50"
                    : "border border-slate-300 bg-white text-slate-800 hover:border-blue-400 hover:text-blue-700 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:border-blue-400/60 dark:hover:text-blue-300"
                )}
              >
                {plan.cta}
              </button>
            </article>
          ))}
        </div>

        <p className="reveal mt-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
          所有方案均含端到端加密；团队版支持私有化部署，可联系销售获取评估方案。
        </p>
      </div>
    </section>
  );
}
