// 好友面板：好友列表、添加好友搜索、新的好友请求处理
import { useMemo, useState } from "react";
import { UserPlus, Check, X, MessageCircle, Search, Users, Inbox } from "lucide-react";
import { useChat, getState, actions, presenceLabel, presenceColor, type User } from "@/lib/chat-store";
import { Avatar } from "./Avatar";
import { cn } from "@/lib/utils";

type Section = "friends" | "requests";

export function FriendsPanel() {
  const state = useChat();
  const [section, setSection] = useState<Section>("friends");
  const [keyword, setKeyword] = useState("");
  const [addedFlash, setAddedFlash] = useState<string | null>(null);

  // 已建立会话的好友
  const friendIds = useMemo(
    () => new Set(state.conversations.filter((c) => c.type === "dm" && c.userId).map((c) => c.userId!)),
    [state.conversations]
  );
  const friends = useMemo(
    () => Object.values(state.users).filter((u) => friendIds.has(u.id)),
    [state.users, friendIds]
  );

  const results = useMemo(() => (keyword.trim() ? actions.searchUser(keyword) : []), [keyword]);
  const pending = state.requests.filter((r) => r.status === "pending");

  function startChat(userId: string) {
    actions.addFriend(userId);
    // addFriend 后从最新全局状态里找到（可能是刚新建的）会话并打开
    const opened = getState().conversations.find((c) => c.userId === userId);
    if (opened) actions.openConversation(opened.id);
  }

  return (
    <div className="flex h-full flex-col bg-[var(--ec-surface)]">
      {/* 分段切换 */}
      <div className="flex gap-1 border-b border-ec-line px-4 py-2.5">
        {(
          [
            { key: "friends", label: "我的好友", Icon: Users },
            { key: "requests", label: "新的好友", Icon: Inbox },
          ] as const
        ).map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => setSection(key)}
            className={cn(
              "relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] transition-colors duration-200",
              section === key ? "bg-emerald-500/15 font-semibold text-emerald-400" : "text-ec-text-2 hover:text-ec-text"
            )}
          >
            <Icon size={14} />
            {label}
            {key === "requests" && pending.length > 0 && (
              <span className="ml-0.5 flex min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-ec-text">
                {pending.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* 搜索添加好友 */}
      <div className="border-b border-ec-line p-3">
        <div className="flex items-center gap-2 rounded-xl bg-ec-fill px-3 py-2 transition-colors focus-within:bg-white/[0.08]">
          <Search size={14} className="shrink-0 text-ec-text-2" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索昵称或签名添加好友"
            className="w-full bg-transparent text-[13px] text-ec-text placeholder:text-ec-text-3 focus:outline-none"
          />
          {keyword && (
            <button onClick={() => setKeyword("")} className="text-ec-text-2 hover:text-ec-text">
              <X size={13} />
            </button>
          )}
        </div>
        {keyword.trim().length > 0 && (
          <div className="mt-2 max-h-44 overflow-y-auto rounded-xl bg-ec-fill">
            {results.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-ec-text-3">没有找到相关用户</p>
            ) : (
              results.map((u) => (
                <SearchRow
                  key={u.id}
                  user={u}
                  isFriend={friendIds.has(u.id)}
                  flashed={addedFlash === u.id}
                  onAdd={() => {
                    actions.addFriend(u.id);
                    setAddedFlash(u.id);
                    window.setTimeout(() => setAddedFlash(null), 1500);
                  }}
                  onChat={() => startChat(u.id)}
                />
              ))
            )}
          </div>
        )}
      </div>

      {/* 主内容区 */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {section === "friends" ? (
          friends.length === 0 ? (
            <EmptyFriends />
          ) : (
            <ul className="py-1">
              {friends.map((u) => (
                <li key={u.id}>
                  <button
                    onClick={() => startChat(u.id)}
                    className="group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-ec-fill"
                  >
                    <Avatar user={u} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-ec-text">{u.name}</p>
                      <p className="truncate text-[11px] text-ec-text-2">{u.signature}</p>
                    </div>
                    <span className="flex items-center gap-1.5 text-[11px] text-ec-text-2">
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: presenceColor[u.presence] }} />
                      {presenceLabel(u.presence)}
                    </span>
                    <MessageCircle
                      size={15}
                      className="opacity-0 transition-opacity duration-200 group-hover:opacity-100 text-emerald-400"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <RequestList requests={state.requests} users={state.users} />
        )}
      </div>
    </div>
  );
}

function SearchRow({
  user,
  isFriend,
  flashed,
  onAdd,
  onChat,
}: {
  user: User;
  isFriend: boolean;
  flashed: boolean;
  onAdd: () => void;
  onChat: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-2">
      <Avatar user={user} size={32} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-ec-text">{user.name}</p>
        <p className="truncate text-[11px] text-ec-text-2">{user.signature}</p>
      </div>
      {isFriend ? (
        <button
          onClick={onChat}
          className="rounded-lg bg-ec-fill px-2.5 py-1 text-[12px] text-ec-text transition-colors hover:bg-emerald-500/20 hover:text-emerald-400"
        >
          发消息
        </button>
      ) : (
        <button
          onClick={onAdd}
          disabled={flashed}
          className={cn(
            "flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] transition-all duration-200",
            flashed ? "bg-emerald-500/25 text-emerald-500" : "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/30"
          )}
        >
          {flashed ? <Check size={12} /> : <UserPlus size={12} />}
          {flashed ? "已添加" : "添加"}
        </button>
      )}
    </div>
  );
}

function RequestList({
  requests,
  users,
}: {
  requests: ReturnType<typeof useChat>["requests"];
  users: Record<string, User>;
}) {
  if (requests.length === 0) {
    return <p className="px-4 py-10 text-center text-xs text-ec-text-3">暂无好友请求</p>;
  }
  return (
    <ul className="py-1">
      {requests.map((r) => {
        const u = users[r.fromId];
        if (!u) return null;
        return (
          <li key={r.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar user={u} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-ec-text">{u.name}</p>
              <p className="text-[11px] text-ec-text-2">
                {r.status === "pending" ? "请求添加你为好友" : r.status === "accepted" ? "已成为好友" : "已拒绝"}
              </p>
            </div>
            {r.status === "pending" ? (
              <div className="flex gap-2">
                <button
                  onClick={() => actions.acceptRequest(r.id)}
                  title="接受"
                  className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 transition-all duration-200 hover:bg-emerald-500/30 active:scale-95"
                >
                  <Check size={15} />
                </button>
                <button
                  onClick={() => actions.rejectRequest(r.id)}
                  title="拒绝"
                  className="flex size-8 items-center justify-center rounded-lg bg-ec-fill text-ec-text-2 transition-all duration-200 hover:bg-red-500/20 hover:text-red-400 active:scale-95"
                >
                  <X size={15} />
                </button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function EmptyFriends() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <Users size={32} className="text-ec-text-3" />
      <p className="text-sm text-ec-text-2">还没有好友</p>
      <p className="text-xs text-ec-text-3">在上方搜索框添加第一位好友吧</p>
    </div>
  );
}
