// E聊 网页工作台：桌面三栏 / 移动端单栏切换的应用外壳（原首页迁移至 /app）
import { useEffect, useState } from "react";
import { createFileRoute, Link, Navigate, useSearch } from "@tanstack/react-router";
import { Crown, Database, LogOut, MessageSquare, Users, Images, Settings, ArrowLeft, Plus, ArrowLeftRight, RefreshCw } from "lucide-react";
import { APP_NAME, APP_SLOGAN, useChat, actions, bootstrap, isRemoteDb } from "@/lib/chat-store";
import { logout, useAuthAccount } from "@/lib/auth";
import { ChatList } from "@/components/ChatList";
import { ChatWindow } from "@/components/ChatWindow";
import { FriendsPanel } from "@/components/FriendsPanel";
import { MomentsPanel } from "@/components/MomentsPanel";
import { SettingsPanel } from "@/components/SettingsPanel";
import { Avatar } from "@/components/Avatar";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app")({
  component: EChatApp,
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } =>
    search.tab === "friends" || search.tab === "moments" || search.tab === "settings" ? { tab: search.tab } : {},
});

type Tab = "chats" | "friends" | "moments" | "settings";

const TABS: { key: Tab; label: string; Icon: typeof MessageSquare }[] = [
  { key: "chats", label: "消息", Icon: MessageSquare },
  { key: "friends", label: "好友", Icon: Users },
  { key: "moments", label: "动态", Icon: Images },
  { key: "settings", label: "设置", Icon: Settings },
];

function EChatApp() {
  const state = useChat();
  const account = useAuthAccount();
  const { tab: tabParam } = useSearch({ from: "/app" });
  const [tab, setTab] = useState<Tab>(tabParam ?? "chats");

  // 登录守卫（演示版）：未登录跳 /login，登录后返回工作台
  if (!account) return <Navigate to="/login" replace />;

  // 支持 /app?tab=settings 直达指定面板（便于验收与外部链接）
  useEffect(() => {
    if (tabParam) setTab(tabParam);
  }, [tabParam]);

  // 首屏从数据访问层（当前为内存模拟实现）拉取快照
  useEffect(() => {
    bootstrap();
  }, []);

  const panel =
    tab === "chats" ? <ChatList /> : tab === "friends" ? <FriendsPanel /> : tab === "moments" ? <MomentsPanel /> : <SettingsPanel />;

  return (
    // dvh：移动端浏览器地址栏/底部工具栏占位时仍按可视高度计算，避免输入框被裁到屏幕外
    <div className={cn("echat-app flex h-dvh w-full overflow-hidden bg-[var(--ec-bg)] text-ec-text supports-[height:100dvh]:h-[100dvh]", state.theme === "dark" && "dark")}>
      {/* 侧边导航栏 */}
      <nav className="hidden md:flex w-[76px] shrink-0 flex-col items-center gap-1 border-r border-ec-line bg-[var(--ec-surface)] py-5">
        <Link to="/" title="返回官网" className="mb-6 flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 text-lg font-black text-white shadow-[0_8px_24px_-8px_rgba(37,99,235,0.7)] transition-transform duration-200 hover:scale-105 active:scale-95">
          E
        </Link>
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              "group relative flex w-full flex-col items-center gap-1 py-3 transition-colors duration-200",
              tab === key ? "text-blue-400" : "text-ec-text-2 hover:text-ec-text"
            )}
          >
            <span
              className={cn(
                "absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-blue-400 transition-all duration-200",
                tab === key ? "opacity-100" : "opacity-0 group-hover:opacity-40"
              )}
            />
            <Icon size={20} strokeWidth={tab === key ? 2.4 : 1.8} />
            <span className="text-[11px] tracking-wide">{label}</span>
            {key === "friends" && state.requests.some((r) => r.status === "pending") && (
              <span className="absolute right-4 top-2 size-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
            )}
          </button>
        ))}
        <div className="mt-auto hidden flex-col items-center gap-1.5 pb-2 md:flex">
          {/* 站主徽标：第一个注册的人为站主（规则见 src/lib/auth.ts OWNER_RULE） */}
          {account.role === "owner" && (
            <span title="站主：第一个注册的人" className="flex items-center gap-1 rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-400">
              <Crown size={11} /> 站主
            </span>
          )}
          <button onClick={logout} title={`退出登录（${account.name}）`} className="relative transition-transform duration-200 hover:scale-105 active:scale-95">
            <Avatar user={state.me} size={38} ring />
            <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-[#1c2129] text-slate-400 ring-1 border-ec-line">
              <LogOut size={10} />
            </span>
          </button>
        </div>
      </nav>

      {/* 左栏：会话/好友/动态/设置 */}
      <aside
        className={cn(
          "flex w-full shrink-0 flex-col md:w-[340px]",
          state.activeConversationId ? "hidden md:flex" : "flex"
        )}
      >
        <header className="flex items-center justify-between border-b border-ec-line px-5 py-4">
          <div>
            <h1 className="text-[17px] font-bold tracking-wide text-ec-text">{APP_NAME}</h1>
            <p className="flex items-center gap-1 text-[11px] text-ec-text-2">
              {!isRemoteDb && (
                <span
                  title="当前数据由前端内存模拟，接 Cloudflare + Neon 后自动切换"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-400/90"
                >
                  <Database size={10} /> 本机模拟数据
                </span>
              )}
              {APP_SLOGAN}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {tab === "chats" && (
              <button
                onClick={() => setTab("friends")}
                title="发起聊天"
                className="flex size-8 items-center justify-center rounded-xl bg-ec-fill text-ec-text-2 transition-all duration-200 hover:bg-blue-500/20 hover:text-blue-400 active:scale-95"
              >
                <Plus size={16} />
              </button>
            )}
            <Link
              to="/"
              title="返回官网"
              className="flex size-8 items-center justify-center rounded-xl bg-ec-fill text-ec-text-2 transition-all duration-200 hover:bg-ec-fill-hover hover:text-ec-text active:scale-95"
            >
              <ArrowLeftRight size={15} />
            </Link>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden">
          {state.status === "error" ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-red-400">数据加载失败：{state.error}</p>
              <button
                onClick={() => actions.resetAll()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500/15 px-4 py-2 text-[13px] text-blue-400 transition-colors hover:bg-blue-500/25 active:scale-95"
              >
                <RefreshCw size={14} /> 重新载入示例数据
              </button>
            </div>
          ) : state.status === "loading" || state.status === "idle" ? (
            <div className="space-y-2 p-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex animate-pulse items-center gap-3 rounded-2xl bg-ec-fill p-3.5">
                  <div className="size-10 shrink-0 rounded-full bg-ec-fill-hover" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/3 rounded bg-ec-fill-hover" />
                    <div className="h-2.5 w-2/3 rounded bg-ec-fill" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            panel
          )}
        </div>
      </aside>

      {/* 右栏：聊天窗口（移动端进入会话后隐藏底部标签栏，保证输入区完整可见） */}
      <main
        className={cn(
          "min-w-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)] md:pb-0",
          state.activeConversationId ? "flex" : "hidden md:flex"
        )}
      >
        {state.activeConversationId ? (
          <>
            <button
              onClick={() => actions.openConversation(null)}
              className="flex shrink-0 items-center gap-1.5 border-b border-ec-line px-4 py-3 text-sm text-ec-text-2 transition-colors hover:text-blue-400 md:hidden"
            >
              <ArrowLeft size={16} /> 返回会话列表
            </button>
            <ChatWindow key={state.activeConversationId} conversationId={state.activeConversationId} />
          </>
        ) : (
          <EmptyHero />
        )}
      </main>

      {/* 移动端底部标签栏：打开会话时让位给输入区 */}
      <nav
        className={cn(
          "fixed bottom-0 left-0 right-0 z-20 flex border-t border-ec-line bg-[var(--ec-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-200 md:hidden",
          state.activeConversationId && "translate-y-full"
        )}
      >
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => {
              setTab(key);
              actions.openConversation(null);
            }}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] transition-colors",
              tab === key ? "text-blue-400" : "text-ec-text-2"
            )}
          >
            <Icon size={19} strokeWidth={tab === key ? 2.4 : 1.8} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function EmptyHero() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.10),transparent_60%)]">
      <div className="flex size-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-500 to-blue-700 text-3xl font-black text-ec-text shadow-[0_16px_48px_-12px_rgba(37,99,235,0.55)]">
        E
      </div>
      <div className="text-center">
        <p className="text-lg font-semibold text-ec-text">选择或发起一个会话</p>
        <p className="mt-1 text-sm text-ec-text-2">
          {APP_NAME} · {APP_SLOGAN}
        </p>
      </div>
      <Link
        to="/"
        className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-ec-line px-4 py-2 text-[13px] text-ec-text-2 transition-colors hover:border-blue-400/40 hover:text-blue-300"
      >
        <ArrowLeft size={14} /> 返回官网首页
      </Link>
    </div>
  );
}
