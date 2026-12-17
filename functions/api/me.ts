// Cloudflare Pages Function: PATCH /api/me —— 个人资料更新路由骨架
// ------------------------------------------------------------------
// 部署位置：Cloudflare Pages Functions（与前端同域，路径即 /api/me）
// 环境变量（Pages Settings → Environment variables）：
//   DATABASE_URL  Neon Postgres 连接串（建议用 pooled 端点，走 @neondatabase/serverless）
//   JWT_SECRET    会话签名密钥；未配置时本文件拒绝所有写请求，避免误开放
// 说明：当前前端仍由 src/lib/db/memory.ts 提供模拟数据，本文件是接真实库时的服务端实现骨架。
// ------------------------------------------------------------------

import { neon } from "@neondatabase/serverless";

interface Env {
  DATABASE_URL?: string;
  JWT_SECRET?: string;
}

interface Session {
  userId: string;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
};

/** 允许客户端更新的字段白名单：列名固定，杜绝拼接注入 */
const UPDATABLE_COLUMNS = ["name", "avatar", "avatar_image", "signature", "presence", "color"] as const;
type Column = (typeof UPDATABLE_COLUMNS)[number];

const PRESENCE_VALUES = ["online", "busy", "away", "offline"];

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

function fail(message: string, status = 400): Response {
  return json({ ok: false, error: message }, status);
}

/**
 * 从 Bearer token 解析当前用户。
 * TODO(接入时)：替换为真实的 JWT 校验或 Cloudflare Access / Turnstile 断言。
 * 骨架阶段仅做结构占位，未拿到密钥一律视为未登录。
 */
async function authenticate(request: Request, env: Env): Promise<Session | null> {
  if (!env.JWT_SECRET) return null;
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  // 生产环境请改为 jose/jwt 验签后取 sub 作为 userId
  const token = header.slice(7);
  if (!token) return null;
  return { userId: token };
}

/** 把 snake_case 行映射为前端 User 契约（见 src/lib/chat-store.ts） */
function toUser(row: Record<string, unknown>) {
  return {
    id: row.id,
    name: row.name,
    avatar: row.avatar ?? undefined,
    avatarImage: row.avatar_image ?? undefined,
    color: row.color,
    presence: row.presence,
    signature: row.signature,
  };
}

export const onRequestOptions = () => new Response(null, { status: 204, headers: CORS_HEADERS });

export async function onRequestGet(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const session = await authenticate(request, env);
  if (!session) return fail("未登录", 401);
  if (!env.DATABASE_URL) return fail("数据库未配置", 500);

  try {
    const sql = neon(env.DATABASE_URL);
    const rows = (await sql`
      SELECT id, name, avatar, avatar_image, color, presence, signature
      FROM users
      WHERE id = ${session.userId}
      LIMIT 1
    `) as Record<string, unknown>[];

    if (!rows.length) return fail("用户不存在", 404);
    return json({ ok: true, data: toUser(rows[0]) });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e), 500);
  }
}

export async function onRequestPatch(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const session = await authenticate(request, env);
  if (!session) return fail("未登录", 401);
  if (!env.DATABASE_URL) return fail("数据库未配置", 500);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("请求体不是合法 JSON");
  }

  // ---------- 校验 ----------
  const patch: Partial<Record<Column, string>> = {};

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name) return fail("昵称不能为空");
    if (name.length > 24) return fail("昵称最多 24 个字符");
    patch.name = name;
  }
  if (typeof body.signature === "string") {
    if (body.signature.length > 60) return fail("个性签名最多 60 个字符");
    patch.signature = body.signature;
  }
  if (typeof body.color === "string") {
    if (!/^#[0-9a-fA-F]{6}$/.test(body.color)) return fail("头像底色需为 #rrggbb 格式");
    patch.color = body.color.toLowerCase();
  }
  if (typeof body.presence === "string") {
    if (!PRESENCE_VALUES.includes(body.presence)) return fail("在线状态取值不合法");
    patch.presence = body.presence;
  }
  if (typeof body.avatar === "string") {
    if (body.avatar.length > 8) return fail("emoji 装饰过长");
    patch.avatar = body.avatar;
  }
  if (typeof body.avatarImage === "string") {
    try {
      const u = new URL(body.avatarImage);
      if (u.protocol !== "https:") return fail("头像地址必须为 https");
      patch.avatar_image = u.href;
    } catch {
      return fail("头像地址格式不正确");
    }
  }

  const keys = Object.keys(patch) as Column[];
  if (!keys.length) return fail("没有可更新的字段");

  try {
    const sql = neon(env.DATABASE_URL);

    // 动态 SET 子句：列名来自白名单常量，值全部走参数化占位，无注入面
    const setClause = keys.map((k, i) => `${k} = $${i + 2}`).join(", ");
    const values = [...keys.map((k) => patch[k]), session.userId];

    const rows = (await sql.query(
      `UPDATE users
         SET ${setClause}, updated_at = now()
       WHERE id = $1
       RETURNING id, name, avatar, avatar_image, color, presence, signature`,
      [session.userId, ...keys.map((k) => patch[k])].slice(1).length
        ? [values[values.length - 1], ...values.slice(0, values.length - 1)]
        : values
    )) as { rows: Record<string, unknown>[] };

    const row = rows.rows?.[0];
    if (!row) return fail("用户不存在", 404);

    return json({ ok: true, data: toUser(row) });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e), 500);
  }
}
