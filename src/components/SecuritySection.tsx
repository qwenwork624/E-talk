// E聊 官网 · 安全能力区块（id="security"）：深色底 + 密钥可视化 + 安全清单
import { ShieldCheck, KeyRound, FileLock2, Smartphone } from "lucide-react";
import { SECURITY_ITEMS } from "@/lib/landing";

const ICONS = [KeyRound, FileLock2, Smartphone, ShieldCheck];

export function SecuritySection() {
  return (
    <section id="security" className="scroll-mt-24 bg-[#0b0f19] py-24 text-slate-100">
      <div className="mx-auto grid max-w-[1240px] items-center gap-16 px-6 lg:grid-cols-[0.95fr_1.05fr]">
        {/* 左：密钥链路可视化 */}
        <div className="reveal reveal-left relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-8">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.35),transparent_65%)]"
          />
          <p className="relative text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-400">
            End To End Encryption
          </p>
          <h3 className="relative mt-3 text-2xl font-bold tracking-tight">消息只属于对话的两个人</h3>

          <div className="relative mt-10 space-y-5">
            {[
              { label: "发送端", value: "本机加密", tone: "text-emerald-400" },
              { label: "传输中", value: "密文透传", tone: "text-blue-400" },
              { label: "接收端", value: "对方解密", tone: "text-violet-400" },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.04] px-5 py-4 transition-colors duration-200 hover:border-white/15"
              >
                <span className="text-sm text-slate-400">{row.label}</span>
                <span className={`font-mono text-sm font-semibold ${row.tone}`}>{row.value}</span>
              </div>
            ))}
          </div>

          <div className="relative mt-8 flex items-center gap-3 rounded-2xl border border-dashed border-white/15 px-5 py-4">
            <ShieldCheck size={18} className="shrink-0 text-blue-400" />
            <p className="text-[13px] leading-relaxed text-slate-400">
              服务端仅搬运密文，无法解析内容；密钥轮换每 24 小时自动执行。
            </p>
          </div>
        </div>

        {/* 右：安全清单 */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-400">安全</p>
          <h2 className="mt-4 text-[clamp(30px,4vw,46px)] font-black leading-[1.1] tracking-[-0.03em]">
            默认加密，
            <br />
            不是可选项。
          </h2>
          <ul className="mt-10 space-y-2">
            {SECURITY_ITEMS.map((item, i) => {
              const Icon = ICONS[i % ICONS.length];
              return (
                <li
                  key={item.title}
                  data-reveal-delay={i * 90}
                  className="reveal group flex gap-5 rounded-2xl border border-transparent p-5 transition-all duration-200 hover:border-white/10 hover:bg-white/[0.04]"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400 transition-colors duration-200 group-hover:bg-blue-500/25">
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <div>
                    <h4 className="text-[15px] font-semibold text-slate-100">{item.title}</h4>
                    <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{item.desc}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
