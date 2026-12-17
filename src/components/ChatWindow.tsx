// E聊 会话窗口：消息气泡、日期分组、自动滚动、表情包/图片/文件真实发送
import { useEffect, useMemo, useRef, useState } from "react";
import { Send, Paperclip, Smile, ImagePlus, Check, CheckCheck, FileText, Undo2 } from "lucide-react";
import { toast } from "sonner";
import {
  useChat,
  actions,
  participantOf,
  presenceColor,
  formatTime,
  compressImageDataURL,
  readFileAsDataURL,
  RECALL_WINDOW_MS,
  type Message,
} from "@/lib/chat-store";
import { Avatar } from "./Avatar";
import { cn } from "@/lib/utils";

// 沙箱浏览器无 emoji 字体，表情包用文字贴纸而非 unicode
const EMOJIS = ["哈哈", "好的", "赞", "鼓掌", "笑哭", "思考", "抱拳", "火", "666", "辛苦了", "收到", "晚安"];
const MAX_FILE_MB = 3;

export function ChatWindow({ conversationId }: { conversationId: string }) {
  const state = useChat();
  const [draft, setDraft] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const conv = state.conversations.find((c) => c.id === conversationId);
  const messages = useMemo(
    () => state.messages.filter((m) => m.conversationId === conversationId).sort((a, b) => a.createdAt - b.createdAt),
    [state.messages, conversationId]
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  // 移动端软键盘适配：visualViewport 收缩时把输入区顶到键盘上方，并记录可视高度便于排查
  const inputRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const el = inputRef.current;
      if (!el) return;
      const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.transform = offset > 60 ? `translateY(-${offset}px)` : "";
      console.log("[chat-window] visualViewport resize:", { vh: vv.height, offset, keyboardUp: offset > 60 });
      if (offset > 60) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    };
    vv.addEventListener("resize", onResize);
    vv.addEventListener("scroll", onResize);
    return () => {
      vv.removeEventListener("resize", onResize);
      vv.removeEventListener("scroll", onResize);
    };
  }, []);

  if (!conv) {
    return <div className="flex flex-1 items-center justify-center text-sm text-ec-text-2">会话不存在</div>;
  }

  const send = (text: string, kind: Message["kind"] = "text", fileName?: string, dataUrl?: string) => {
    const content = text.trim();
    if (!content && kind === "text") return;
    actions.sendMessage(conversationId, content || fileName || "", kind, fileName, dataUrl);
    setDraft("");
    setShowEmoji(false);
  };

  // 本地选图 → 压缩为 dataURL 真实发送（模拟阶段存 localStorage；接后端后换对象存储）
  async function pickImage(file?: File) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast.error("请选择图片文件");
    if (file.size > MAX_FILE_MB * 1024 * 1024) return toast.error(`图片请控制在 ${MAX_FILE_MB}MB 以内`);
    try {
      const dataUrl = await compressImageDataURL(file);
      send("", "image", file.name, dataUrl);
      console.log("[chat-window] image sent:", file.name, "size", file.size);
    } catch (e) {
      toast.error("图片读取失败");
      console.error("[chat-window] image error:", e);
    }
  }

  // 本地文件 → dataURL 落地，可点击下载打开
  async function pickFile(file?: File) {
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) return toast.error(`文件请控制在 ${MAX_FILE_MB}MB 以内`);
    try {
      const dataUrl = await readFileAsDataURL(file);
      send("", "file", file.name, dataUrl);
      console.log("[chat-window] file sent:", file.name, "size", file.size);
    } catch (e) {
      toast.error("文件读取失败");
      console.error("[chat-window] file error:", e);
    }
  }

  // 日期分组
  const groups: { label: string; items: Message[] }[] = [];
  for (const m of messages) {
    const label = new Date(m.createdAt).toDateString();
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(m);
    else groups.push({ label, items: [m] });
  }
  const dayLabel = (label: string) => {
    const now = new Date();
    if (label === now.toDateString()) return "今天";
    if (label === new Date(now.getTime() - 86400000).toDateString()) return "昨天";
    const d = new Date(label);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  };

  const peer = conv.type === "dm" ? state.users[conv.userId!] : undefined;
  const title = conv.type === "group" ? `${conv.name}（${conv.members.length + 1}）` : conv.name;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--ec-bg)]">
      {/* 头部 */}
      <header className="flex shrink-0 items-center gap-3 border-b border-ec-line bg-[var(--ec-surface)] px-5 py-3">
        {peer ? (
          <Avatar user={peer} size={38} />
        ) : (
          <div className="flex size-[38px] items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-base font-bold text-white">
            {conv.name.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-ec-text">{title}</h2>
          <p className="flex items-center gap-1.5 text-[11px] text-ec-text-2">
            {peer ? (
              <>
                <span className="size-1.5 rounded-full" style={{ background: presenceColor[peer.presence] }} />
                {peer.presence === "online" ? "在线" : peer.presence === "busy" ? "忙碌中" : peer.presence === "away" ? "离开" : "离线"}
              </>
            ) : (
              `${conv.muted ? "已开启免打扰 · " : ""}群聊`
            )}
          </p>
        </div>
      </header>

      {/* 消息区 */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {messages.length === 0 && (
          <p className="mt-16 text-center text-sm text-ec-text-3">还没有消息，打个招呼吧</p>
        )}
        {groups.map((g) => (
          <div key={g.label}>
            <div className="my-4 flex items-center justify-center">
              <span className="rounded-full bg-ec-fill px-3 py-1 text-[11px] text-ec-text-2">{dayLabel(g.label)}</span>
            </div>
            {g.items.map((m, i) => (
              <Bubble
                key={m.id}
                msg={m}
                isGroup={conv.type === "group"}
                showAvatar={i === g.items.length - 1 || g.items[i + 1]?.senderId !== m.senderId}
              />
            ))}
          </div>
        ))}
      </div>

      {/* 输入区 */}
      <div ref={inputRef} className="shrink-0 border-t border-ec-line bg-[var(--ec-surface)] px-4 pb-4 pt-2 will-change-transform">
        {showEmoji && (
          <div className="mb-2 grid max-h-32 grid-cols-6 gap-1 overflow-y-auto rounded-xl bg-ec-fill p-2 sm:flex sm:flex-wrap">
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => setDraft((d) => d + e)}
                className="flex h-9 items-center justify-center rounded-lg px-1 text-[13px] font-medium text-ec-text transition-colors hover:bg-emerald-500/20 active:scale-90"
              >
                {e}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <div className="flex gap-0.5">
            <IconBtn title="表情" onClick={() => setShowEmoji((s) => !s)} active={showEmoji}>
              <Smile size={18} />
            </IconBtn>
            <IconBtn title="发送图片" onClick={() => imageInputRef.current?.click()}>
              <ImagePlus size={18} />
            </IconBtn>
            <IconBtn title="发送文件" onClick={() => fileInputRef.current?.click()}>
              <Paperclip size={18} />
            </IconBtn>
            <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ""; }} />
            <input ref={fileInputRef} type="file" className="hidden" onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(draft);
              }
            }}
            rows={1}
            placeholder="输入消息，Enter 发送…"
            className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-ec-line bg-ec-fill px-3.5 py-2.5 text-sm text-ec-text placeholder:text-ec-text-3 focus:border-emerald-500/50 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
          />
          <button
            onClick={() => send(draft)}
            disabled={!draft.trim()}
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
              draft.trim()
                ? "bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-[0_6px_18px_-6px_rgba(16,185,129,0.8)] hover:brightness-110 active:scale-95"
                : "cursor-not-allowed bg-ec-fill text-ec-text-3"
            )}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  title,
  active,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  active?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={cn(
        "flex size-9 items-center justify-center rounded-lg transition-colors duration-200 active:scale-90",
        active ? "bg-emerald-500/20 text-emerald-500" : "text-ec-text-2 hover:bg-ec-fill hover:text-ec-text"
      )}
    >
      {children}
    </button>
  );
}

function Bubble({ msg, isGroup, showAvatar }: { msg: Message; isGroup: boolean; showAvatar: boolean }) {
  const mine = msg.senderId === "me";
  const sender = participantOf(useChatState(), msg.senderId);
  const src = msg.dataUrl;

  // 长按撤回：仅自己的消息，550ms 触发；位移或提前松手取消
  const [recalling, setRecalling] = useState(false);
  const timerRef = useRef<number | null>(null);
  const firedRef = useRef(false);
  const startRef = useRef({ x: 0, y: 0 });
  const canRecall = mine && Date.now() - msg.createdAt <= RECALL_WINDOW_MS;

  const clearTimer = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };
  useEffect(() => clearTimer, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canRecall || e.button !== 0) return;
    firedRef.current = false;
    startRef.current = { x: e.clientX, y: e.clientY };
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      firedRef.current = true;
      setRecalling(true);
    }, 550);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (timerRef.current === null) return;
    if (Math.hypot(e.clientX - startRef.current.x, e.clientY - startRef.current.y) > 10) clearTimer();
  };
  const onPointerUp = () => clearTimer();
  const onPointerLeave = () => clearTimer();
  const onClickCapture = (e: React.MouseEvent) => {
    if (firedRef.current) {
      firedRef.current = false;
      e.stopPropagation();
      e.preventDefault();
    }
  };
  const confirmRecall = () => {
    setRecalling(false);
    void actions.recallMessage(msg.id);
  };

  return (
    <div className={cn("mb-3 flex gap-2.5", mine ? "flex-row-reverse" : "flex-row")}>
      <div className="w-[34px] shrink-0">
        {!mine && showAvatar && sender && <Avatar user={sender} size={34} />}
      </div>
      <div className={cn("flex max-w-[72%] flex-col gap-1", mine ? "items-end" : "items-start")}>
        {!mine && isGroup && showAvatar && sender && (
          <span className="pl-1 text-[11px] text-ec-text-2">{sender.name}</span>
        )}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerLeave}
          onClickCapture={onClickCapture}
          style={{ touchAction: "pan-y" }}
          title={mine ? "长按可撤回（两分钟内）" : undefined}
          className={cn(
            "rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm transition-all duration-150",
            recalling && "scale-[0.97] opacity-60 ring-2 ring-red-400",
            mine
              ? "rounded-tr-md bg-gradient-to-br from-emerald-500 to-teal-600 text-white"
              : "rounded-tl-md bg-[var(--ec-bubble)] text-ec-text ring-1 ring-ec-line"
          )}
        >
          {msg.kind === "text" && <p className="whitespace-pre-wrap break-words">{msg.content}</p>}
          {msg.kind === "image" &&
            (src ? (
              <img
                src={src}
                alt={msg.fileName ?? "图片"}
                className="max-h-64 w-auto max-w-[240px] cursor-zoom-in rounded-lg object-cover"
                onClick={() => window.open(src, "_blank")}
              />
            ) : (
              <div className="flex size-36 flex-col items-center justify-center gap-1 rounded-lg bg-ec-fill text-xs text-ec-text-2">
                <ImagePlus size={22} />
                <span className="max-w-[120px] truncate">{msg.fileName ?? msg.content}</span>
              </div>
            ))}
          {msg.kind === "file" && (
            <a
              href={src || undefined}
              download={msg.fileName}
              target="_blank"
              rel="noreferrer"
              className={cn("flex items-center gap-2.5", src ? "cursor-pointer" : "pointer-events-none")}
              title={src ? "点击下载/打开" : "旧演示数据无文件内容"}
            >
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", mine ? "bg-white/20" : "bg-ec-fill-hover text-emerald-500")}>
                <FileText size={17} />
              </span>
              <span className="max-w-[180px] truncate text-[13px]">{msg.fileName ?? msg.content}</span>
            </a>
          )}
        </div>
        <span className={cn("flex items-center gap-1 px-1 text-[10px] text-ec-text-3", mine && "flex-row-reverse")}>
          {formatTime(msg.createdAt)}
          {mine && (msg.read ? <CheckCheck size={12} className="text-emerald-500" /> : <Check size={12} />)}
        </span>
        {recalling && (
          <div className="flex items-center gap-2 rounded-full bg-ec-surface px-3 py-1.5 text-xs shadow-md ring-1 ring-ec-line">
            <button
              onClick={confirmRecall}
              className="flex items-center gap-1 font-medium text-red-500 hover:text-red-600 active:scale-95"
            >
              <Undo2 size={13} /> 撤回
            </button>
            <span className="h-3 w-px bg-ec-line" />
            <button onClick={() => setRecalling(false)} className="text-ec-text-2 hover:text-ec-text">
              取消
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Bubble 内部独立取 state，避免整窗随每条消息重渲染逻辑复杂化
function useChatState() {
  return useChat();
}
