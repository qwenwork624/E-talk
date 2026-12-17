// 会话列表：搜索、置顶/免打扰标记、未读角标、悬停操作菜单
// 移动端新增：长按会话项滑出「删除」确认条，确认后消除会话（桌面端仍可右键/菜单删除）
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Pin, BellOff, PinOff, Trash2, MessageCircleX, X } from "lucide-react";
import { toast } from "sonner";
import {
  useChat,
  actions,
  sortedConversations,
  lastMessageOf,
  unreadCountOf,
  participantOf,
  formatTime,
  type Conversation,
} from "@/lib/chat-store";
import { Avatar, Badge } from "./Avatar";
import { cn } from "@/lib/utils";

const LONG_PRESS_MS = 550; // 长按判定阈值
const MOVE_TOLERANCE = 10; // 超过该位移视为滚动/拖拽，取消长按

export function ChatList() {
  const state = useChat();
  const [keyword, setKeyword] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [longPressId, setLongPressId] = useState<string | null>(null);

  const list = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    return sortedConversations(state).filter((c) => {
      if (!k) return true;
      const last = lastMessageOf(state, c.id);
      return c.name.toLowerCase().includes(k) || (last?.content.toLowerCase().includes(k) ?? false);
    });
  }, [state, keyword]);

  // 长按激活后，点击列表其他区域自动收起
  useEffect(() => {
    if (!longPressId) return;
    const close = () => setLongPressId(null);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [longPressId]);

  return (
    <div className="relative flex h-full flex-col bg-[var(--ec-surface)]" onClick={() => menuId && setMenuId(null)}>
      {/* 搜索框 */}
      <div className="px-4 pb-3 pt-3">
        <div className="flex items-center gap-2 rounded-xl bg-ec-fill px-3 py-2 transition-colors focus-within:bg-white/[0.09]">
          <Search size={14} className="shrink-0 text-ec-text-2" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索会话或消息"
            className="w-full bg-transparent text-sm text-ec-text placeholder:text-ec-text-3 focus:outline-none"
          />
          {keyword && (
            <button onClick={() => setKeyword("")} className="text-ec-text-2 hover:text-ec-text">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 列表 */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-ec-text-3">
            <MessageCircleX size={28} />
            <p className="text-sm">{keyword ? "没有匹配的会话" : "暂无会话，去好友页发起聊天吧"}</p>
          </div>
        ) : (
          list.map((c) => (
            <Row
              key={c.id}
              conv={c}
              menuOpen={menuId === c.id}
              onMenu={(id) => setMenuId(menuId === id ? null : id)}
              longPressed={longPressId === c.id}
              onLongPress={(id) => setLongPressId(longPressId === id ? null : id)}
              onDismissLongPress={() => setLongPressId(null)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function Row({
  conv,
  menuOpen,
  onMenu,
  longPressed,
  onLongPress,
  onDismissLongPress,
}: {
  conv: Conversation;
  menuOpen: boolean;
  onMenu: (id: string) => void;
  longPressed: boolean;
  onLongPress: (id: string) => void;
  onDismissLongPress: () => void;
}) {
  const state = useChat();
  const active = state.activeConversationId === conv.id;
  const last = lastMessageOf(state, conv.id);
  const unread = unreadCountOf(state, conv.id);
  const sender = last ? participantOf(state, last.senderId) : undefined;

  const preview = last
    ? `${last.kind === "file" ? "[文件] " : last.kind === "image" ? "[图片] " : ""}${
        conv.type === "group" && sender ? `${sender.name}: ` : ""
      }${last.content}`
    : "开始你的第一条消息";

  // 长按手势：pointerdown 起计时，位移/抬起/离开即取消；触发后阻止随后的 click 打开会话
  const timerRef = useRef<number | null>(null);
  const firedRef = useRef(false);
  const originRef = useRef({ x: 0, y: 0 });

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  useEffect(() => clearTimer, []);

  const onPointerDown = (e: React.PointerEvent) => {
    firedRef.current = false;
    originRef.current = { x: e.clientX, y: e.clientY };
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      firedRef.current = true;
      console.log("[chat-list] long press triggered:", conv.id);
      onLongPress(conv.id);
    }, LONG_PRESS_MS);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (timerRef.current === null) return;
    const dx = Math.abs(e.clientX - originRef.current.x);
    const dy = Math.abs(e.clientY - originRef.current.y);
    if (dx > MOVE_TOLERANCE || dy > MOVE_TOLERANCE) clearTimer();
  };
  const handleClick = () => {
    if (firedRef.current) {
      firedRef.current = false;
      return; // 长按刚触发，忽略本次 click
    }
    actions.openConversation(conv.id);
  };

  const confirmDelete = () => {
    actions.removeConversation(conv.id);
    toast.success(`已删除与「${conv.name}」的会话`);
    onDismissLongPress();
  };

  return (
    <div className="relative">
      <button
        onClick={handleClick}
        onContextMenu={(e) => {
          e.preventDefault();
          onMenu(conv.id);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={clearTimer}
        onPointerLeave={clearTimer}
        onPointerCancel={clearTimer}
        style={{ touchAction: "pan-y" }}
        className={cn(
          "flex w-full select-none items-center gap-3 rounded-xl px-3 py-3 text-left transition-all duration-150",
          active ? "bg-emerald-500/15" : "hover:bg-ec-fill",
          longPressed && "-translate-x-2 bg-red-500/10 ring-1 ring-red-500/40"
        )}
      >
        <div className="relative shrink-0">
          {conv.type === "group" ? (
            <div className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/40 to-indigo-500/40 text-base font-bold text-ec-text">
              {conv.name.slice(0, 1)}
            </div>
          ) : (
            <Avatar user={state.users[conv.userId!]} size={44} ring />
          )}
          {unread > 0 && !conv.muted && (
            <span className="absolute -right-1 -top-1">
              <Badge count={unread} />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className={cn("truncate text-sm font-semibold", active ? "text-emerald-500" : "text-ec-text")}>
              {conv.name}
            </span>
            <span className="shrink-0 text-[11px] text-ec-text-3">{last ? formatTime(last.createdAt) : ""}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            {(conv.pinned || conv.muted) && (
              <span className="flex shrink-0 items-center gap-1 text-ec-text-3">
                {conv.pinned && <Pin size={11} className="fill-current" />}
                {conv.muted && <BellOff size={11} />}
              </span>
            )}
            <p className="truncate text-xs text-ec-text-2">{preview}</p>
          </div>
        </div>
      </button>

      {/* 长按滑出的删除确认条 */}
      {longPressed && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-none absolute inset-y-0 right-0 z-20 flex items-center pr-2"
        >
          <button
            onClick={confirmDelete}
            className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-red-500 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_8px_24px_-8px_rgba(239,68,68,0.9)] transition-all hover:bg-red-600 active:scale-95"
          >
            <Trash2 size={14} /> 删除
          </button>
        </div>
      )}

      {/* 操作菜单 */}
      {menuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-3 top-12 z-30 w-36 overflow-hidden rounded-xl border border-ec-line bg-[#1d2129] py-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)]"
        >
          <MenuItem
            Icon={conv.pinned ? PinOff : Pin}
            label={conv.pinned ? "取消置顶" : "置顶会话"}
            onClick={() => {
              actions.togglePin(conv.id);
              onMenu("");
            }}
          />
          <MenuItem
            Icon={BellOff}
            label={conv.muted ? "取消免打扰" : "消息免打扰"}
            onClick={() => {
              actions.toggleMute(conv.id);
              onMenu("");
            }}
          />
          <MenuItem
            Icon={Trash2}
            label="删除会话"
            danger
            onClick={() => {
              actions.removeConversation(conv.id);
              onMenu("");
            }}
          />
        </div>
      )}
    </div>
  );
}

function MenuItem({
  Icon,
  label,
  onClick,
  danger,
}: {
  Icon: typeof Pin;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] transition-colors",
        danger ? "text-red-400 hover:bg-red-500/10" : "text-ec-text hover:bg-ec-fill"
      )}
    >
      <Icon size={14} />
      {label}
    </button>
  );
}
