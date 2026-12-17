// E聊 全局状态管理（UI 侧唯一数据入口）
// ------------------------------------------------------------------
// 本文件不再直接持有/持久化业务数据：所有「需要数据库」的读写都走 @/lib/db 的
// ChatRepository 接口（当前是内存模拟实现，后续换 GitHub 方案后端只改适配器）。
// 这里负责三件事：
//   1) bootstrap 拉取快照 → 供 useChat() 同步读取（保留原有组件写法）
//   2) actions.* 改为异步：乐观更新 + 失败回滚 + 错误提示
//   3) 派生 helper（排序、未读数等）留在前端，属于展示逻辑而非存储逻辑
// ------------------------------------------------------------------

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { repo, capabilities } from "@/lib/db";
import type { Snapshot } from "@/lib/db";

export const APP_NAME = "E聊";
export const APP_SLOGAN = "连接每一次对话";

/** 当前数据源是否为真实远端数据库（false = 内存模拟，数据仅存本机） */
export const isRemoteDb = capabilities.remote;

export type Presence = "online" | "busy" | "away" | "offline";

export interface User {
  id: string;
  name: string;
  avatar?: string; // 可选 emoji 装饰（部分环境无 emoji 字体，仅作辅助）
  avatarImage?: string; // 可选真实头像图片地址
  color: string; // 头像底色
  presence: Presence;
  signature: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string; // user id 或 "me"
  content: string;
  kind: "text" | "image" | "file";
  fileName?: string;
  /** 图片/文件的本地落地地址（dataURL；接后端后为对象存储 URL） */
  dataUrl?: string;
  createdAt: number;
  read: boolean;
}

export interface Conversation {
  id: string;
  type: "dm" | "group";
  name: string;
  userId?: string; // dm 对应好友
  members: string[]; // user ids
  pinned: boolean;
  muted: boolean;
}

export interface Moment {
  id: string;
  authorId: string;
  content: string;
  images: string[];
  createdAt: number;
  likes: string[]; // user ids
  comments: { id: string; authorId: string; text: string; createdAt: number }[];
}

export interface FriendRequest {
  id: string;
  fromId: string;
  createdAt: number;
  status: "pending" | "accepted" | "rejected";
}

export interface ChatState {
  me: User;
  users: Record<string, User>;
  conversations: Conversation[];
  messages: Message[];
  moments: Moment[];
  requests: FriendRequest[];
  activeConversationId: string | null;
  theme: "light" | "dark";
  /** 首屏快照加载状态 */
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
}

const THEME_KEY = "e-chat-theme";

function readTheme(): "light" | "dark" {
  try {
    const t = localStorage.getItem(THEME_KEY) ?? localStorage.getItem("meoo-theme");
    return t === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}
let uidSeq = 0;
export const uid = (p = "id") => `${p}-${Date.now().toString(36)}-${(uidSeq++).toString(36)}`;

function emptyState(): ChatState {
  return {
    me: { id: "me", name: "加载中", color: "#10b981", presence: "online", signature: "" },
    users: {},
    conversations: [],
    messages: [],
    moments: [],
    requests: [],
    activeConversationId: null,
    theme: readTheme(),
    status: "idle",
    error: null,
  };
}


function snapshotToState(snap: Snapshot, prev: ChatState): ChatState {
  return {
    ...prev,
    me: snap.me,
    users: Object.fromEntries(snap.users.map((u) => [u.id, u])),
    conversations: snap.conversations,
    messages: snap.messages,
    moments: snap.moments,
    requests: snap.requests,
    status: "ready",
    error: null,
  };
}

let state: ChatState = emptyState();
const listeners = new Set<() => void>();

function set(next: Partial<ChatState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function getState(): ChatState {
  return state;
}

export function useChat(): ChatState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getState,
    getState
  );
}

/** 应用启动时调用一次；重复调用会被去重 */
let bootPromise: Promise<void> | null = null;
export function bootstrap(): Promise<void> {
  if (bootPromise) return bootPromise;
  set({ status: "loading" });
  document.documentElement.classList.toggle("dark", state.theme === "dark");
  bootPromise = repo
    .bootstrap()
    .then((snap) => {
      const first = snap.conversations.find((c) => c.pinned) ?? snap.conversations[0];
      set({ ...snapshotToState(snap, state), activeConversationId: state.activeConversationId ?? first?.id ?? null });
    })
    .catch((e: unknown) => {
      set({ status: "error", error: e instanceof Error ? e.message : String(e) });
      bootPromise = null;
    });
  return bootPromise;
}

/** 统一错误处理：toast 提示 + 控制台留痕 */
function fail(action: string, e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  console.error(`[chat-store] ${action} 失败:`, e);
  toast.error(`${action}失败：${msg}`);
}

/** 写入后把服务端返回的记录合并进本地状态 */
function mergeMessage(m: Message) {
  const exists = state.messages.some((x) => x.id === m.id);
  set({ messages: exists ? state.messages.map((x) => (x.id === m.id ? m : x)) : [...state.messages, m] });
}

function mergeConversation(c: Conversation) {
  const exists = state.conversations.some((x) => x.id === c.id);
  set({ conversations: exists ? state.conversations.map((x) => (x.id === c.id ? c : x)) : [...state.conversations, c] });
}

function mergeMoment(m: Moment) {
  const exists = state.moments.some((x) => x.id === m.id);
  set({ moments: exists ? state.moments.map((x) => (x.id === m.id ? m : x)) : [m, ...state.moments] });
}

// ---------- actions（全部异步，走 repository）----------
/** 消息撤回时限：超过后不允许撤回 */
export const RECALL_WINDOW_MS = 2 * 60 * 1000;

export const actions = {
  async openConversation(id: string | null) {
    set({ activeConversationId: id });
    if (!id) return;
    try {
      // 历史消息按需分页拉取（mock 里等价于全量过滤）
      const list = await repo.listMessages(id);
      const others = state.messages.filter((m) => m.conversationId !== id);
      set({ messages: [...others, ...list] });
      const { readCount } = await repo.markRead(id);
      if (readCount > 0) {
        set({ messages: state.messages.map((m) => (m.conversationId === id ? { ...m, read: true } : m)) });
      }
    } catch (e) {
      fail("加载会话", e);
    }
  },

  async sendMessage(conversationId: string, content: string, kind: Message["kind"] = "text", fileName?: string, dataUrl?: string) {
    const tempId = uid("tmp");
    const optimistic: Message = {
      id: tempId,
      conversationId,
      senderId: "me",
      content,
      kind,
      fileName,
      dataUrl,
      createdAt: Date.now(),
      read: true,
    };
    set({ messages: [...state.messages, optimistic] });
    try {
      const saved = await repo.sendMessage({ conversationId, senderId: "me", content, kind, fileName, dataUrl, read: true });
      set({ messages: state.messages.filter((m) => m.id !== tempId) });
      mergeMessage(saved);
    } catch (e) {
      set({ messages: state.messages.filter((m) => m.id !== tempId) });
      fail("发送消息", e);
    }
  },

  async togglePin(conversationId: string) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    mergeConversation({ ...conv, pinned: !conv.pinned }); // 乐观
    try {
      mergeConversation(await repo.updateConversation(conversationId, { pinned: !conv.pinned }));
    } catch (e) {
      mergeConversation(conv); // 回滚
      fail("置顶设置", e);
    }
  },

  async toggleMute(conversationId: string) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    mergeConversation({ ...conv, muted: !conv.muted });
    try {
      mergeConversation(await repo.updateConversation(conversationId, { muted: !conv.muted }));
    } catch (e) {
      mergeConversation(conv);
      fail("免打扰设置", e);
    }
  },

  /** 长按撤回自己发送的消息（两分钟内），乐观删除 + 失败回滚 */
  async recallMessage(messageId: string) {
    const msg = state.messages.find((m) => m.id === messageId);
    if (!msg || msg.senderId !== "me") return;
    if (Date.now() - msg.createdAt > RECALL_WINDOW_MS) {
      toast.error("超过两分钟，无法撤回");
      return;
    }
    const backup = state.messages;
    set({ messages: backup.filter((m) => m.id !== messageId) });
    try {
      await repo.deleteMessage(messageId);
      toast.success("已撤回");
    } catch (e) {
      set({ messages: backup });
      fail("撤回消息", e);
    }
  },

  async removeConversation(conversationId: string) {
    const backup = state;
    set({
      conversations: state.conversations.filter((c) => c.id !== conversationId),
      messages: state.messages.filter((m) => m.conversationId !== conversationId),
      activeConversationId: state.activeConversationId === conversationId ? null : state.activeConversationId,
    });
    try {
      await repo.deleteConversation(conversationId);
    } catch (e) {
      set({ conversations: backup.conversations, messages: backup.messages, activeConversationId: backup.activeConversationId });
      fail("删除会话", e);
    }
  },

  async addFriend(userId: string) {
    if (state.conversations.some((c) => c.userId === userId)) return;
    const user = state.users[userId];
    if (!user) return;
    try {
      mergeConversation(await repo.createConversation({ type: "dm", name: user.name, userId, members: [userId] }));
      toast.success(`已添加 ${user.name}`);
    } catch (e) {
      fail("添加好友", e);
    }
  },

  async acceptRequest(requestId: string) {
    const req = state.requests.find((r) => r.id === requestId);
    if (!req) return;
    set({ requests: state.requests.map((r) => (r.id === requestId ? { ...r, status: "accepted" } : r)) });
    try {
      const saved = await repo.resolveFriendRequest(requestId, "accepted");
      set({ requests: state.requests.map((r) => (r.id === saved.id ? saved : r)) });
      const user = state.users[saved.fromId];
      if (user && !state.conversations.some((c) => c.userId === user.id)) {
        mergeConversation(await repo.createConversation({ type: "dm", name: user.name, userId: user.id, members: [user.id] }));
      }
    } catch (e) {
      set({ requests: state.requests.map((r) => (r.id === requestId ? req : r)) });
      fail("处理好友请求", e);
    }
  },

  async rejectRequest(requestId: string) {
    const req = state.requests.find((r) => r.id === requestId);
    if (!req) return;
    set({ requests: state.requests.map((r) => (r.id === requestId ? { ...r, status: "rejected" } : r)) });
    try {
      const saved = await repo.resolveFriendRequest(requestId, "rejected");
      set({ requests: state.requests.map((r) => (r.id === saved.id ? saved : r)) });
    } catch (e) {
      set({ requests: state.requests.map((r) => (r.id === requestId ? req : r)) });
      fail("处理好友请求", e);
    }
  },

  /** 搜索走 repository；此处保留同步签名以兼容既有组件调用 */
  searchUser(keyword: string): User[] {
    const k = keyword.trim().toLowerCase();
    if (!k) return [];
    return Object.values(state.users).filter((u) => u.id !== "me" && (u.name.toLowerCase().includes(k) || u.signature.toLowerCase().includes(k)));
  },

  async searchUserAsync(keyword: string): Promise<User[]> {
    try {
      return await repo.searchUsers(keyword);
    } catch (e) {
      fail("搜索用户", e);
      return [];
    }
  },

  async postMoment(content: string, images: string[]) {
    try {
      mergeMoment(await repo.postMoment({ content, images }));
      toast.success("动态已发布");
    } catch (e) {
      fail("发布动态", e);
    }
  },

  async toggleLike(momentId: string) {
    const before = state.moments.find((m) => m.id === momentId);
    if (!before) return;
    mergeMoment({ ...before, likes: before.likes.includes("me") ? before.likes.filter((l: string) => l !== "me") : [...before.likes, "me"] });
    try {
      mergeMoment(await repo.toggleLike(momentId));
    } catch (e) {
      mergeMoment(before);
      fail("点赞", e);
    }
  },

  async commentMoment(momentId: string, text: string) {
    try {
      mergeMoment(await repo.addComment(momentId, text));
    } catch (e) {
      fail("发表评论", e);
    }
  },

  async updateMe(patch: Partial<Pick<User, "name" | "avatar" | "avatarImage" | "signature" | "presence" | "color">>) {
    const before = state.me;
    set({ me: { ...state.me, ...patch } });
    try {
      const saved = await repo.updateMe(patch);
      set({ me: saved, users: { ...state.users, [saved.id]: saved } });
    } catch (e) {
      set({ me: before });
      fail("保存资料", e);
    }
  },

  setTheme(theme: "light" | "dark") {
    set({ theme });
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_KEY, theme);
      // 同步 next-themes 的存储键，保证官网与工作台主题一致
      localStorage.setItem("meoo-theme", theme);
    } catch {
      /* noop */
    }
  },

  async resetAll() {
    try {
      if (repo.reset) {
        await repo.reset();
        const snap = await repo.bootstrap();
        set(snapshotToState(snap, state));
        toast.success("已重置为示例数据");
      } else {
        toast.info("当前数据源不支持重置，请在后端执行迁移脚本");
      }
    } catch (e) {
      fail("重置数据", e);
    }
  },
};

// ---------- helpers（纯展示派生，不涉及存储）----------
export function lastMessageOf(state: ChatState, conversationId: string): Message | undefined {
  let last: Message | undefined;
  for (const m of state.messages) {
    if (m.conversationId === conversationId && (!last || m.createdAt > last.createdAt)) last = m;
  }
  return last;
}

export function unreadCountOf(state: ChatState, conversationId: string): number {
  return state.messages.filter((m) => m.conversationId === conversationId && !m.read && m.senderId !== "me").length;
}

export function sortedConversations(state: ChatState): Conversation[] {
  return [...state.conversations].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const ta = lastMessageOf(state, a.id)?.createdAt ?? 0;
    const tb = lastMessageOf(state, b.id)?.createdAt ?? 0;
    return tb - ta;
  });
}

export function participantOf(state: ChatState, senderId: string): User {
  return senderId === "me" ? state.me : state.users[senderId] ?? state.me;
}

/** 图片/文件本地落地：读为 dataURL（模拟阶段存 localStorage；接后端后换对象存储 URL） */
export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("文件读取失败"));
    reader.readAsDataURL(file);
  });
}

/** 图片压缩为正方形缩略图 dataURL，控制 localStorage 体积 */
export async function compressImageDataURL(file: File, side = 480, quality = 0.82): Promise<string> {
  const url = await readFileAsDataURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("图片解码失败"));
      el.src = url;
    });
    const s = Math.min(img.width, img.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext("2d");
    if (!ctx) return url;
    ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, side, side);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return url; // GIF 等解码异常时退回原图
  }
}

const PRESENTENCE_LABEL: Record<Presence, string> = { online: "在线", busy: "忙碌", away: "离开", offline: "离线" };
export const presenceLabel = (p: Presence) => PRESENTENCE_LABEL[p];
export const presenceColor: Record<Presence, string> = { online: "#22c55e", busy: "#ef4444", away: "#f59e0b", offline: "#94a3b8" };

export function formatTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const yesterday = new Date(now.getTime() - 86400000);
  if (d.toDateString() === yesterday.toDateString()) return "昨天";
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
