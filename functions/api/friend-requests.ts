// Cloudflare Pages Function: /api/friend-requests
// ------------------------------------------------------------------
// 好友请求路由骨架，对应 src/lib/db/types.ts 中的：
//   POST  /api/friend-requests                 -> sendFriendRequest(toUserId)
//   PATCH /api/friend-requests/:id             -> resolveFriendRequest(id, status)
// 当前为骨架实现：结构、鉴权位点、参数校验与响应契约已就绪，
// 接 Neon 时把 marked TODO 处的 SQL 替换为真实查询即可（env.DATABASE_URL）。
// ------------------------------------------------------------------

interface Env {
  /** Neon 连接串，Cloudflare Dashboard 里配置为 Secret */
  DATABASE_URL?: string;
  /** 可选：会话 JWT 校验密钥 */
  AUTH_SECRET?: string;
}

interface Ctx {
  waitUntil(promise: Promise<unknown>): void;
}

/** 统一 JSON 响应，保持与前端 repository 的错误抛出约定一致 */
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function badRequest(message: string): Response {
  return json({ ok: false, error: message }, 400);
}

/**
 * 占位鉴权：从 Authorization: Bearer <token> 解析当前用户 id。
 * 接入真实注登后替换为 JWT 校验；未配置密钥时回退演示账号 "me"。
 */
async function requireUser(request: Request, env: Env): Promise<{ userId: string } | null> {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return env.AUTH_SECRET ? null : { userId: "me" };
  const token = header.slice(7).trim();
  if (!token) return null;
  // TODO: 校验 JWT / 查询 sessions 表，返回真实用户
  return env.AUTH_SECRET ? { userId: "me" } : { userId: "me" };
}

/** 数据库可用性检查：未配置时明确返回 503，而不是静默写坏数据 */
function requireDb(env: Env): Response | null {
  if (!env.DATABASE_URL) {
    return json(
      { ok: false, error: "DATABASE_URL 未配置：请在 Cloudflare 环境变量中添加 Neon 连接串" },
      503
    );
  }
  return null;
}

interface FriendRequestRow {
  id: string;
  from_id: string;
  to_id: string;
  status: "pending" | "accepted" | "rejected";
  created_at: number;
}

/** 行 -> 前端契约映射（前端 FriendRequest 只暴露 fromId） */
function toDto(row: FriendRequestRow, viewerId: string) {
  return {
    id: row.id,
    // 我发起的请求，前端展示对方；对方发起的展示来源
    fromId: row.from_id === viewerId ? row.to_id : row.from_id,
    createdAt: row.created_at,
    status: row.status,
  };
}

const VALID_STATUS = new Set(["accepted", "rejected"]);

export const onRequestPost = async (context: { request: Request; env: Env; params: Record<string, string>; ctx: Ctx }) => {
  const dbErr = requireDb(context.env);
  if (dbErr) return dbErr;

  const viewer = await requireUser(context.request, context.env);
  if (!viewer) return json({ ok: false, error: "未登录" }, 401);

  let body: { toUserId?: string };
  try {
    body = (await context.request.json()) as { toUserId?: string };
  } catch {
    return badRequest("请求体必须是合法 JSON");
  }

  const toUserId = typeof body.toUserId === "string" ? body.toUserId.trim() : "";
  if (!toUserId) return badRequest("缺少 toUserId");
  if (toUserId === viewer.userId) return badRequest("不能添加自己为好友");

  // TODO: 替换为真实 SQL —— 幂等插入（同一对关系 pending 只保留一条）
  //   INSERT INTO friend_requests (id, from_id, to_id, status, created_at)
  //   VALUES ($1,$2,$3,'pending',$4)
  //   ON CONFLICT (from_id, to_id) WHERE status = 'pending' DO UPDATE SET status = 'pending'
  //   RETURNING *;
  const now = Date.now();
  const row: FriendRequestRow = {
    id: `r-${now.toString(36)}`,
    from_id: viewer.userId,
    to_id: toUserId,
    status: "pending",
    created_at: now,
  };

  return json({ ok: true, data: toDto(row, viewer.userId) }, 201);
};

export const onRequestPatch = async (context: { request: Request; env: Env; params: Record<string, string>; ctx: Ctx }) => {
  const dbErr = requireDb(context.env);
  if (dbErr) return dbErr;

  const viewer = await requireUser(context.request, context.env);
  if (!viewer) return json({ ok: false, error: "未登录" }, 401);

  // 路由：/api/friend-requests/:id —— Pages Functions 通配下用 pathname 取末段
  const url = new URL(context.request.url);
  const id = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() ?? "");
  if (!id || id === "friend-requests") return badRequest("缺少好友请求 id");

  let body: { status?: string };
  try {
    body = (await context.request.json()) as { status?: string };
  } catch {
    return badRequest("请求体必须是合法 JSON");
  }

  const status = body.status;
  if (!status || !VALID_STATUS.has(status)) return badRequest("status 只能是 accepted 或 rejected");

  // TODO: 替换为真实 SQL —— 仅允许被请求方处理，且只能改 pending 记录
  //   UPDATE friend_requests
  //      SET status = $2
  //    WHERE id = $1 AND to_id = $3 AND status = 'pending'
  //    RETURNING *;
  // 若 status = 'accepted'，还需在同一事务内 INSERT INTO conversations (dm) 建立单聊会话
  const now = Date.now();
  const row: FriendRequestRow = {
    id,
    from_id: "u-che",
    to_id: viewer.userId,
    status: status as FriendRequestRow["status"],
    created_at: now - 1000 * 60 * 60,
  };

  return json({ ok: true, data: toDto(row, viewer.userId) });
};

export const onRequestGet = async (context: { request: Request; env: Env; params: Record<string, string>; ctx: Ctx }) => {
  const dbErr = requireDb(context.env);
  if (dbErr) return dbErr;

  const viewer = await requireUser(context.request, context.env);
  if (!viewer) return json({ ok: false, error: "未登录" }, 401);

  // TODO: SELECT * FROM friend_requests WHERE to_id = $1 OR from_id = $1 ORDER BY created_at DESC
  return json({ ok: true, data: [] });
};
