// Cloudflare Pages Function: GET /api/bootstrap
// ------------------------------------------------------------------
// 快照路由骨架：登录后一次性返回首屏所需的全量数据。
// 契约与前端 src/lib/db/types.ts 的 Snapshot 保持一致（me / users / conversations /
// messages / moments / requests），前端 http.ts 适配器直接消费本响应体。
//
// 部署前提（Cloudflare Pages + Neon）：
//   - 绑定 Neon Postgres：在 Pages 项目里配置 Hyperdrive 并命名为 env.DB
//     （或改用 @neondatabase/serverless 直连，读取 env.DATABASE_URL）
//   - 建表脚本见 db/schema.sql
//   - 鉴权：从请求 Cookie / Authorization 中解析会话，未登录返回 401
//
// 注意：本文件是后端骨架，不参与 Vite 前端构建，因此不 import 前端模块，
// 类型在本文件内以最小结构声明，避免跨边界依赖。
// ------------------------------------------------------------------

/** 与 src/lib/chat-store.ts 中的实体保持字段一致 */
interface UserRow {
  id: string;
  name: string;
  avatar: string | null;
  avatar_image: string | null;
  color: string;
  presence: "online" | "busy" | "away" | "offline";
  signature: string;
}

interface ConversationRow {
  id: string;
  type: "dm" | "group";
  name: string;
  user_id: string | null;
  members: string[];
  pinned: boolean;
  muted: boolean;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  kind: "text" | "image" | "file";
  file_name: string | null;
  created_at: string;
  read: boolean;
}

interface MomentRow {
  id: string;
  author_id: string;
  content: string;
  images: string[];
  created_at: string;
  likes: string[];
  comments: { id: string; author_id: string; text: string; created_at: string }[];
}

interface FriendRequestRow {
  id: string;
  from_id: string;
  created_at: string;
  status: "pending" | "accepted" | "rejected";
}

interface Env {
  /** Neon via Hyperdrive */
  DB?: { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> };
  /** 备选：Neon 连接串（配合 @neondatabase/serverless sql tagged template） */
  DATABASE_URL?: string;
  SESSION_SECRET?: string;
}

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/** 当前登录用户 id；真实实现应校验签名 Cookie 或 JWT，这里给出可替换的解析入口 */
async function resolveUserId(_request: Request, _env: Env): Promise<string | null> {
  // TODO: 接入 Cloudflare Access / Workers 自建会话后替换此占位逻辑。
  //       示例：const auth = request.headers.get("authorization"); return verifyJwt(auth)
  return "me";
}

/** ISO 时间戳 → epoch ms，前端统一按 number 使用 */
const toMs = (v: string | Date) => new Date(v).getTime();

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;

  const userId = await resolveUserId(request, env);
  if (!userId) return json({ ok: false, error: "unauthorized" }, 401);

  if (!env.DB) {
    return json(
      { ok: false, error: "database not bound — 请在 Cloudflare Pages 绑定 Hyperdrive(命名 DB) 或设置 DATABASE_URL" },
      500
    );
  }

  try {
    // 单查询多语句会丢失列归属，这里分表取数后在内存组装快照。
    // 消息只取每个会话最近 200 条，动态取最近 50 条，避免首屏包体过大。
    const [usersRes, convsRes, msgsRes, momentsRes, reqsRes] = await Promise.all([
      env.DB.query(`SELECT id, name, avatar, avatar_image, color, presence, signature FROM users`),
      env.DB.query(
        `SELECT c.id, c.type, c.name, c.user_id, c.pinned, c.muted,
                COALESCE(array_agg(u.user_id) FILTER (WHERE u.user_id IS NOT NULL), '{}') AS members
         FROM conversations c
         LEFT JOIN conversation_members u ON u.conversation_id = c.id
         WHERE c.deleted_at IS NULL
           AND (c.created_by = $1 OR EXISTS (
                 SELECT 1 FROM conversation_members m WHERE m.conversation_id = c.id AND m.user_id = $1
               ))
         GROUP BY c.id`,
        [userId]
      ),
      env.DB.query(
        `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.kind, m.file_name, m.created_at, m.read
         FROM messages m
         JOIN conversations c ON c.id = m.conversation_id
         WHERE c.deleted_at IS NULL
           AND (c.created_by = $1 OR EXISTS (
                 SELECT 1 FROM conversation_members cm WHERE cm.conversation_id = c.id AND cm.user_id = $1
               ))
           AND m.created_at > NOW() - INTERVAL '30 days'
         ORDER BY m.created_at ASC
         LIMIT 5000`,
        [userId]
      ),
      env.DB.query(
        `SELECT mo.id, mo.author_id, mo.content, mo.images, mo.created_at,
                COALESCE(array_agg(l.user_id) FILTER (WHERE l.user_id IS NOT NULL), '{}') AS likes,
                COALESCE(
                  json_agg(json_build_object('id', cm.id, 'author_id', cm.author_id, 'text', cm.text, 'created_at', cm.created_at))
                    FILTER (WHERE cm.id IS NOT NULL),
                  '[]'
                ) AS comments
         FROM moments mo
         LEFT JOIN moment_likes l ON l.moment_id = mo.id
         LEFT JOIN moment_comments cm ON cm.moment_id = mo.id
         GROUP BY mo.id
         ORDER BY mo.created_at DESC
         LIMIT 50`
      ),
      env.DB.query(
        `SELECT id, from_id, created_at, status FROM friend_requests WHERE to_id = $1`,
        [userId]
      ),
    ]);

    const users = (usersRes.rows as UserRow[]).map(toUser);
    const me = users.find((u) => u.id === userId) ?? users[0];
    if (!me) return json({ ok: false, error: "profile missing" }, 500);

    const snapshot = {
      me,
      users,
      conversations: (convsRes.rows as ConversationRow[]).map(toConversation),
      messages: (msgsRes.rows as MessageRow[]).map(toMessage),
      moments: (momentsRes.rows as MomentRow[]).map(toMoment),
      requests: (reqsRes.rows as FriendRequestRow[]).map(toRequest),
    };

    return json({ ok: true, data: snapshot });
  } catch (e) {
    console.error("[api/bootstrap] failed:", e);
    return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500);
  }
};

// ---------- row → domain 映射（下划线转驼峰，epoch 化时间）----------

function toUser(r: UserRow) {
  return {
    id: r.id,
    name: r.name,
    ...(r.avatar ? { avatar: r.avatar } : {}),
    ...(r.avatar_image ? { avatarImage: r.avatar_image } : {}),
    color: r.color,
    presence: r.presence,
    signature: r.signature ?? "",
  };
}

function toConversation(r: ConversationRow) {
  return {
    id: r.id,
    type: r.type,
    name: r.name,
    ...(r.user_id ? { userId: r.user_id } : {}),
    members: r.members ?? [],
    pinned: !!r.pinned,
    muted: !!r.muted,
  };
}

function toMessage(r: MessageRow) {
  return {
    id: r.id,
    conversationId: r.conversation_id,
    senderId: r.sender_id,
    content: r.content,
    kind: r.kind,
    ...(r.file_name ? { fileName: r.file_name } : {}),
    createdAt: toMs(r.created_at),
    read: !!r.read,
  };
}

function toMoment(r: MomentRow) {
  return {
    id: r.id,
    authorId: r.author_id,
    content: r.content,
    images: r.images ?? [],
    createdAt: toMs(r.created_at),
    likes: r.likes ?? [],
    comments: (r.comments ?? []).map((c) => ({
      id: c.id,
      authorId: c.author_id,
      text: c.text,
      createdAt: toMs(c.created_at),
    })),
  };
}

function toRequest(r: FriendRequestRow) {
  return {
    id: r.id,
    fromId: r.from_id,
    createdAt: toMs(r.created_at),
    status: r.status,
  };
}
