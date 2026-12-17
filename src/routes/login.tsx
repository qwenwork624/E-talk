// E聊 登录/注册页（演示版账号体系，纯前端 localStorage）
// 视觉沿用官网落地页：深色渐变底 + 品牌蓝渐变按钮；移动端整屏可滚动
import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate, useSearch, Navigate } from "@tanstack/react-router";
import { Crown, LoaderCircle, Lock, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { login, register, OWNER_RULE, useAuthAccount } from "@/lib/auth";
import { APP_NAME, APP_SLOGAN } from "@/lib/chat-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  validateSearch: (search: Record<string, unknown>): { mode?: "login" | "register"; next?: string } => ({
    mode: search.mode === "register" ? "register" : "login",
    next: typeof search.next === "string" ? search.next : undefined,
  }),
});

type Mode = "login" | "register";

function LoginPage() {
  const { mode: initialMode } = Route.useSearch();
  const account = useAuthAccount();
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 已登录直接进工作台（刷新恢复会话也走这里）
  // 已登录直接进工作台（刷新恢复会话也走这里）
  if (account) return <AppRedirect />;

  const goApp = () => nav({ to: "/app", replace: true });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const res =
      mode === "login" ? await login({ username, password }) : await register({ username, password, name });
    console.log("[login] submit", mode, res.ok ? "ok" : res.error);
    if (!res.ok) {
      setError(res.error);
      setBusy(false);
      return;
    }
    if (mode === "register" && res.account.role === "owner") {
      // 首位注册者 → 站主（规则见 src/lib/auth.ts OWNER_RULE）
      toast.success(`欢迎，${res.account.name}！你是第一个注册的人，已自动成为站主`, { duration: 2600 });
      setTimeout(() => { void goApp(); }, 900);
    } else {
      await goApp();
    }
  }

  return (
    <div className="echat-app dark flex min-h-dvh items-center justify-center bg-[#0b0e13] px-4 py-10 text-slate-200">
      {/* 背景光晕，呼应官网 Hero */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-blue-600/15 blur-[120px]" />
        <div className="absolute bottom-[-160px] right-[-120px] h-[360px] w-[360px] rounded-full bg-emerald-500/10 blur-[100px]" />
      </div>

      <div className="relative w-full max-w-[400px]">
        <Link to="/" className="mb-8 flex items-center justify-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 text-xl font-black text-white shadow-[0_10px_30px_-8px_rgba(37,99,235,0.7)]">
            E
          </span>
          <span>
            <span className="block text-lg font-bold tracking-wide text-white">{APP_NAME}</span>
            <span className="block text-xs text-slate-400">{APP_SLOGAN}</span>
          </span>
        </Link>

        <div className="rounded-3xl border border-white/[0.07] bg-[#14171d]/90 p-7 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.8)] backdrop-blur-md">
          {/* 登录 / 注册切换标签 */}
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-white/[0.05] p-1">
            {(["login", "register"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={cn(
                  "rounded-lg py-2 text-sm font-medium transition-all duration-200",
                  mode === m ? "bg-[#1c2129] text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
                )}
              >
                {m === "login" ? "登录" : "注册"}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <Field icon={<User size={15} />} label="用户名">
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="2-20 位，支持中文/字母/数字"
                autoComplete="username"
                className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"
              />
            </Field>

            {mode === "register" && (
              <Field icon={<User size={15} />} label="昵称（可选）">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="展示给好友的名字"
                  autoComplete="nickname"
                  className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"
                />
              </Field>
            )}

            <Field icon={<Lock size={15} />} label="密码">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "至少 6 位" : "输入密码"}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"
              />
            </Field>

            {error && (
              <p className="rounded-xl bg-red-500/10 px-3 py-2 text-[13px] text-red-400" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgba(37,99,235,0.8)] transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
            >
              {busy && <LoaderCircle size={15} className="animate-spin" />}
              {mode === "login" ? "登 录" : "注 册 并 进 入"}
            </button>
          </form>

          {mode === "register" ? (
            <p className="mt-4 flex items-start gap-1.5 text-[12px] leading-relaxed text-amber-400/80">
              <Crown size={14} className="mt-0.5 shrink-0" />
              {OWNER_RULE}，拥有站主专属标识。
            </p>
          ) : (
            <p className="mt-4 flex items-center gap-1.5 text-[12px] text-slate-500">
              <ShieldCheck size={13} /> 演示版账号仅存于本机浏览器，接后端后替换为真实认证。
            </p>
          )}
        </div>

        {/* 首位注册者欢迎横幅（注册成功后短暂显示） */}
        {busy && mode === "register" && (
          <p className="mt-4 text-center text-xs text-slate-500">正在创建账号…</p>
        )}

        <p className="mt-6 text-center text-xs text-slate-600">
          <Link to="/" className="transition-colors hover:text-slate-400">
            ← 返回官网首页
          </Link>
        </p>
      </div>

    </div>
  );
}

// 已登录时的重定向占位
function AppRedirect() {
  return <Navigate to="/app" replace />;
}

function Field({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs text-slate-500">{label}</span>
      <span className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-3 transition-colors focus-within:border-blue-500/60">
        <span className="text-slate-500">{icon}</span>
        {children}
      </span>
    </label>
  );
}
