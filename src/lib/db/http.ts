// ChatRepository 的 HTTP 适配器：对接自建 API（GitHub Pages 为纯静态托管，需另配函数服务）
// ------------------------------------------------------------------
// 路由约定与 functions/api/*.ts 一一对应；接口签名严格实现 ./types.ts 的 ChatRepository。
// 启用方式：在 src/lib/db/index.ts 里把 USE_REMOTE 置 true，并把 repo 换成本文件的
// createHttpRepository()。业务侧（chat-store / 组件）零改动。
//
// 鉴权：所有请求带 Authorization: Bearer <token>，token 由 GitHub OAuth /
// Workers 侧签发后通过 setAuthToken 注入；未设置时按匿名访问，服务端应返回 401。
// ------------------------------------------------------------------

import type { Conversation, FriendRequest, Message, Moment, User } from "@/lib/chat-store";
import type { ChatRepository, DbCapabilities, ListOptions, Snapshot } from "./types";

const BASE = (import.meta.env?.VITE_API_BASE as string | undefined) ?? "/api";

let authToken: string | null = null;

/** 登录后注入访问令牌；传 null 退出 */
export function setAuthToken(token: string | null): void {
  authToken = token;
}

export const httpCapabilities: DbCapabilities = { remote: true, realtime: false };

interface ApiErrorBody {
  error?: string;
  message?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body != null) headers.set("Content-Type", "application/json");
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch (e) {
    throw new Error(`网络不可达：${e instanceof Error ? e.message : String(e)}`);
  }

  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as ApiErrorBody;
      detail = body.error || body.message || detail;
    } catch {
      /* 非 JSON 错误体，保留状态码 */
    }
    throw new Error(detail);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const qs = (opts?: ListOptions): string => {
  const p = new URLSearchParams();
  if (opts?.cursor) p.set("cursor", String(opts.cursor));
  if (opts?.limit) p.set("limit", String(opts.limit));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export function createHttpRepository(): ChatRepository {
  return {
    bootstrap() {
      return request<Snapshot>("/bootstrap");
    },

    listMessages(conversationId: string, opts?: ListOptions) {
      return request<Message[]>(`/conversations/${encodeURIComponent(conversationId)}/messages${qs(opts)}`);
    },

    listMoments(opts?: ListOptions) {
      return request<Moment[]>(`/moments${qs(opts)}`);
    },

    searchUsers(keyword: string) {
      return request<User[]>(`/users/search?q=${encodeURIComponent(keyword)}`);
    },

    createConversation(input) {
      return request<Conversation>("/conversations", { method: "POST", body: JSON.stringify(input) });
    },

    updateConversation(id, patch) {
      return request<Conversation>(`/conversations/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
    },

    deleteMessage(id) {
      return request<{ id: string }>(`/messages/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    deleteConversation(id) {
      return request<{ id: string }>(`/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    markRead(conversationId) {
      return request<{ conversationId: string; readCount: number }>(
        `/conversations/${encodeURIComponent(conversationId)}/read`,
        { method: "POST" }
      );
    },

    sendMessage(input) {
      return request<Message>("/messages", { method: "POST", body: JSON.stringify(input) });
    },

    sendFriendRequest(toUserId) {
      return request<FriendRequest>("/friend-requests", { method: "POST", body: JSON.stringify({ toUserId }) });
    },

    resolveFriendRequest(id, status) {
      return request<FriendRequest>(`/friend-requests/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    },

    postMoment(input) {
      return request<Moment>("/moments", { method: "POST", body: JSON.stringify(input) });
    },

    toggleLike(momentId) {
      return request<Moment>(`/moments/${encodeURIComponent(momentId)}/like`, { method: "POST" });
    },

    addComment(momentId, text) {
      return request<Moment>(`/moments/${encodeURIComponent(momentId)}/comments`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
    },

    updateMe(patch) {
      return request<User>("/me", { method: "PATCH", body: JSON.stringify(patch) });
    },

    // 真实后端不提供重置：由 db/schema.sql 迁移脚本管理数据
    reset: undefined,
  };
}
