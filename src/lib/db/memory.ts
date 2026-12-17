// ChatRepository 的纯内存 + localStorage 模拟实现
// ------------------------------------------------------------------
// 它模拟的是「后端」：所有写入都经过这里生成 id / 时间戳，并带人为网络延迟，
// 以便 UI 侧的 loading / 乐观更新 / 错误态在接真实后端之前就已经按异步模型写好。
// 换成真实后端时删除本文件引用即可，接口签名保持不变。
// ------------------------------------------------------------------

import type { Conversation, FriendRequest, Message, Moment, User } from "@/lib/chat-store";
import type { ChatRepository, DbCapabilities, ListOptions, Snapshot } from "./types";
import { seedSnapshot, uid } from "./seed";

const KEY = "e-chat-db-v2";
const LATENCY = 260; // 模拟单次请求往返（ms）

interface DbData extends Snapshot {}

let cache: DbData | null = null;

function load(): DbData {
  if (cache) return cache;
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as DbData;
      if (parsed && Array.isArray(parsed.conversations) && Array.isArray(parsed.users)) {
        cache = parsed;
        return cache;
      }
    }
  } catch {
    /* 数据损坏则回退种子 */
  }
  cache = seedSnapshot();
  save();
  return cache;
}

function save(): void {
  try {
    if (typeof localStorage !== "undefined" && cache) localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* 存储配额不足时静默降级为纯内存 */
  }
}

/** 模拟网络往返；同时保证读写串行，避免并发写覆盖 */
let chain: Promise<unknown> = Promise.resolve();
function tx<T>(fn: () => T): Promise<T> {
  const next = chain.then(
    () =>
      new Promise<T>((resolve, reject) => {
        window.setTimeout(() => {
          try {
            resolve(fn());
          } catch (e) {
            reject(e);
          }
        }, LATENCY);
      })
  );
  chain = next.catch(() => undefined);
  return next;
}

function requireConv(data: DbData, id: string): Conversation {
  const c = data.conversations.find((x) => x.id === id);
  if (!c) throw new Error(`会话不存在: ${id}`);
  return c;
}

export const memoryRepository: ChatRepository = {
  bootstrap() {
    return tx(() => structuredClone(load()));
  },

  listMessages(conversationId: string, opts?: ListOptions) {
    return tx(() => {
      const data = load();
      const limit = opts?.limit ?? 200;
      return data.messages
        .filter((m) => m.conversationId === conversationId && (!opts?.cursor || m.createdAt < opts.cursor))
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(-limit);
    });
  },

  listMoments(opts?: ListOptions) {
    return tx(() => {
      const data = load();
      const limit = opts?.limit ?? 50;
      return data.moments
        .filter((m) => !opts?.cursor || m.createdAt < opts.cursor)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, limit);
    });
  },

  searchUsers(keyword: string) {
    return tx(() => {
      const k = keyword.trim().toLowerCase();
      if (!k) return [];
      const data = load();
      return data.users.filter((u) => u.name.toLowerCase().includes(k) || u.signature.toLowerCase().includes(k));
    });
  },

  createConversation(input) {
    return tx(() => {
      const data = load();
      const conv: Conversation = {
        id: uid("c"),
        type: input.type,
        name: input.name,
        userId: input.userId,
        members: input.members ?? (input.userId ? [input.userId] : []),
        pinned: false,
        muted: false,
      };
      data.conversations.push(conv);
      save();
      return structuredClone(conv);
    });
  },

  updateConversation(id, patch) {
    return tx(() => {
      const data = load();
      const conv = requireConv(data, id);
      Object.assign(conv, patch);
      save();
      return structuredClone(conv);
    });
  },

  deleteMessage(id) {
    return tx(() => {
      const data = load();
      data.messages = data.messages.filter((x) => x.id !== id);
      save();
      return { id };
    });
  },

  deleteConversation(id) {
    return tx(() => {
      const data = load();
      data.conversations = data.conversations.filter((c) => c.id !== id);
      // 级联删除消息，与后端事务行为保持一致
      data.messages = data.messages.filter((m) => m.conversationId !== id);
      save();
      return { id };
    });
  },

  markRead(conversationId) {
    return tx(() => {
      const data = load();
      let n = 0;
      for (const m of data.messages) {
        if (m.conversationId === conversationId && !m.read && m.senderId !== "me") {
          m.read = true;
          n += 1;
        }
      }
      save();
      return { conversationId, readCount: n };
    });
  },

  sendMessage(input) {
    return tx(() => {
      const data = load();
      requireConv(data, input.conversationId);
      const msg: Message = { ...input, id: uid("m"), createdAt: Date.now() };
      data.messages.push(msg);
      save();
      return structuredClone(msg);
    });
  },

  sendFriendRequest(toUserId) {
    return tx(() => {
      const data = load();
      const exists = data.requests.find((r) => r.fromId === toUserId && r.status === "pending");
      if (exists) return structuredClone(exists);
      const req: FriendRequest = { id: uid("r"), fromId: toUserId, createdAt: Date.now(), status: "pending" };
      data.requests.push(req);
      save();
      return structuredClone(req);
    });
  },

  resolveFriendRequest(id, status) {
    return tx(() => {
      const data = load();
      const req = data.requests.find((r) => r.id === id);
      if (!req) throw new Error(`好友请求不存在: ${id}`);
      req.status = status;
      if (status === "accepted") {
        const user = data.users.find((u) => u.id === req.fromId);
        if (user && !data.conversations.some((c) => c.userId === user.id)) {
          data.conversations.push({
            id: uid("c"),
            type: "dm",
            name: user.name,
            userId: user.id,
            members: [user.id],
            pinned: false,
            muted: false,
          });
        }
      }
      save();
      return structuredClone(req);
    });
  },

  postMoment(input) {
    return tx(() => {
      const data = load();
      const moment: Moment = {
        id: uid("mo"),
        authorId: "me",
        content: input.content,
        images: input.images,
        createdAt: Date.now(),
        likes: [],
        comments: [],
      };
      data.moments.unshift(moment);
      save();
      return structuredClone(moment);
    });
  },

  toggleLike(momentId) {
    return tx(() => {
      const data = load();
      const m = data.moments.find((x) => x.id === momentId);
      if (!m) throw new Error(`动态不存在: ${momentId}`);
      m.likes = m.likes.includes("me") ? m.likes.filter((l) => l !== "me") : [...m.likes, "me"];
      save();
      return structuredClone(m);
    });
  },

  addComment(momentId, text) {
    return tx(() => {
      const data = load();
      const m = data.moments.find((x) => x.id === momentId);
      if (!m) throw new Error(`动态不存在: ${momentId}`);
      m.comments.push({ id: uid("cm"), authorId: "me", text, createdAt: Date.now() });
      save();
      return structuredClone(m);
    });
  },

  updateMe(patch) {
    return tx(() => {
      const data = load();
      Object.assign(data.me, patch);
      // users 列表里的自己同步（真实后端由服务端处理）
      const idx = data.users.findIndex((u) => u.id === "me");
      if (idx >= 0) data.users[idx] = data.me;
      save();
      return structuredClone(data.me);
    });
  },

  async reset() {
    cache = seedSnapshot();
    save();
    await Promise.resolve();
  },
};

export const memoryCapabilities: DbCapabilities = { remote: false, realtime: false };

export type { User };
