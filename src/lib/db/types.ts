// E聊 数据访问层契约（Repository）
// ------------------------------------------------------------------
// 目标：把「需要数据库」的部分从 UI 中彻底隔离出来。
// 当前由 src/lib/db/memory.ts 提供纯内存 + localStorage 的模拟实现；
// 后续接 GitHub（Pages 部署 + Gist JSON 存储）时，http.ts 已实现同一接口，
// 在 src/lib/db/index.ts 切换导出即可，业务组件与 chat-store 无需改动。
// ------------------------------------------------------------------

import type { Conversation, FriendRequest, Message, Moment, User } from "@/lib/chat-store";

/** 首次拉全量快照；对应 GET /api/bootstrap */
export interface Snapshot {
  me: User;
  users: User[];
  conversations: Conversation[];
  messages: Message[];
  moments: Moment[];
  requests: FriendRequest[];
}

/** 写入类接口的通用返回：服务端生成的真实 id / 时间戳回传，客户端不自行编造 */
export interface WriteResult<T> {
  ok: true;
  data: T;
}

export interface ListOptions {
  /** 会话内分页游标（服务端对应 created_at < cursor） */
  cursor?: number;
  limit?: number;
}

/**
 * 数据访问接口。方法名与后端路由一一对应；GitHub 方案下由 gist-sync.ts 映射到 Gist JSON 读写。
 * 约定：所有方法均为异步；失败必须 throw，由上层统一转成错误态提示。
 */
export interface ChatRepository {
  // ---------- 读 ----------
  /** GET /api/bootstrap —— 登录后一次性拉取首屏所需的全量快照 */
  bootstrap(): Promise<Snapshot>;
  /** GET /api/conversations/:id/messages —— 按会话分页拉历史消息 */
  listMessages(conversationId: string, opts?: ListOptions): Promise<Message[]>;
  /** GET /api/moments —— 动态流分页 */
  listMoments(opts?: ListOptions): Promise<Moment[]>;
  /** GET /api/users/search?q= —— 好友搜索 */
  searchUsers(keyword: string): Promise<User[]>;

  // ---------- 会话 ----------
  /** POST /api/conversations */
  createConversation(input: Pick<Conversation, "type" | "name"> & Partial<Pick<Conversation, "userId" | "members">>): Promise<Conversation>;
  /** PATCH /api/conversations/:id —— 仅允许 pinned / muted / name */
  updateConversation(id: string, patch: Partial<Pick<Conversation, "pinned" | "muted" | "name">>): Promise<Conversation>;
  /** DELETE /api/conversations/:id —— 级联删除该会话消息 */
  deleteConversation(id: string): Promise<{ id: string }>;
  /** POST /api/conversations/:id/read —— 批量置已读 */
  markRead(conversationId: string): Promise<{ conversationId: string; readCount: number }>;

  // ---------- 消息 ----------
  /** POST /api/messages —— 发送消息，服务端返回带真实 id 与 createdAt 的记录 */
  sendMessage(input: Omit<Message, "id" | "createdAt">): Promise<Message>;
  /** DELETE /api/messages/:id —— 撤回自己发送的消息 */
  deleteMessage(id: string): Promise<{ id: string }>;

  // ---------- 好友关系 ----------
  /** POST /api/friend-requests */
  sendFriendRequest(toUserId: string): Promise<FriendRequest>;
  /** PATCH /api/friend-requests/:id —— status: accepted | rejected */
  resolveFriendRequest(id: string, status: "accepted" | "rejected"): Promise<FriendRequest>;

  // ---------- 动态 ----------
  /** POST /api/moments */
  postMoment(input: { content: string; images: string[] }): Promise<Moment>;
  /** POST /api/moments/:id/like —— 幂等切换 */
  toggleLike(momentId: string): Promise<Moment>;
  /** POST /api/moments/:id/comments */
  addComment(momentId: string, text: string): Promise<Moment>;

  // ---------- 用户 ----------
  /** PATCH /api/me */
  updateMe(patch: Partial<Pick<User, "name" | "avatar" | "avatarImage" | "signature" | "presence" | "color">>): Promise<User>;

  // ---------- 运维 ----------
  /** 仅 mock 实现有意义：清空本地模拟数据回到种子状态 */
  reset?(): Promise<void>;
}

/** 后端能力开关：真实接入后可据此启用乐观更新回滚、增量订阅等 */
export interface DbCapabilities {
  /** 是否为真实远端数据库（false = 内存模拟，数据仅存本机） */
  remote: boolean;
  /** 是否支持服务端推送/实时订阅（mock 为 false，靠轮询或本地模拟回复） */
  realtime: boolean;
}
