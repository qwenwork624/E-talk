// Cloudflare Pages Function：/api/messages 与 /api/conversations/:id/messages
// ------------------------------------------------------------------
// 消息「发送」与「分页拉取历史」的服务端骨架，对应 src/lib/db/types.ts 中的
//   sendMessage(input)            -> POST   /api/messages
//   listMessages(convId, opts)    -> GET    /api/conversations/{id}/messages
//   markRead(convId)              -> POST   /api/conversations/{id}/read
// 表结构见 db/schema.sql（messages 表）。
//
// 部署前需要做的三件事：
//   1. `wrangler secret put DATABASE_URL`（Neon pooled connection string）
//   2. 在 Neon 执行 db/schema.sql 建表
//   3. 把下方 requireUser() 替换为真实鉴权（Cloudflare Access JWT / Turnstile / 自建 session）
// ------------------------------------------------------------------

interface Env {
  DATABASE_URL: string;
  // Neon serverless driver 在 CF 运行时以绑定名注入；本地用 wrangler dev + .dev.vars 调试
  neon?: unknown;
}

interface Json {
  text: string;
  created_at: number | string;
  conversation_id: string;
  sender_id: string;
  kind: string;
  file_name: string | null;
  read: boolean | number | string;
}

/** 与前端 Message 契约保持一致的返回结构 */
function toMessage(row: Json) {
  return {
    id: row.text ? hashId(row) : "",
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    content: row.text,
    kind: row.kind === "image" || row.kind === "file" ? row.kind : "text",
    fileName: row.file_name ?? undefined,
    createdAt: typeof row.created_at === "number" ? row.created_at : Date.parse(row.created_at),
    read: row.read === true || row.read === 1 || row.read === "t",
  };
}

// 说明：schema.sql 里 messages.id 为主键，若驱动未回传 id 列则以上派生兜底；
// 实际接入时请在 SELECT 列表中显式带上 id。
function hashId(row: Json): string {
  return `${row.conversation_id}-${row.created_at}`;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

function fail(message: string, status = 400): Response {
  return json({ ok: false, error: message }, status);
}

/** TODO: 替换为真实会话校验，禁止匿名读写他人消息 */
async function requireUser(request: Request): Promise<string | null> {
  const auth = request.headers.get("Authorization");
  if (!auth) return null;
  // 例：return verifyJwt(auth.replace("Bearer ", ""), env.SECRET).userId
  return "me";
}

export const onRequestOptions: PagesFunction<Env> = async () => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

/**
 * GET /api/messages?conversationId=&cursor=&limit=
 * 也支持 /api/conversations/{id}/messages（从 pathname 解析）
 */
export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const userId = await requireUser(request);
  if (!userId) return fail("未登录或凭证失效", 401);

  const url = new URL(request.url);
  const fromPath = url.pathname.match(/\/api\/conversations\/([^/]+)\/messages/);
  const conversationId = fromPath?.[1] ?? url.searchParams.get("conversationId");
  if (!conversationId) return fail("缺少 conversationId");

  const cursor = Number(url.searchParams.get("cursor") ?? "") || undefined;
  const limit = Math.min(Number(url.searchParams.get("limit") ?? "") || 50, 200);

  try {
    const rows = await query<Json>(env, 
      `SELECT id, conversation_id, sender_id, text, kind, file_name, read,
              EXTRACT(EPOCH FROM created_at) * 1000 AS created_at
         FROM messages
        WHERE conversation_id = $1
          AND ($2::bigint IS NULL OR EXTRACT(EPOCH FROM created_at) * 1000 < $2)
        ORDER BY created_at ASC
        LIMIT $3`,
      [conversationId, cursor ?? null, limit]
    );
    return json({ ok: true, data: rows.map(toMessage) });
  } catch (e) {
    return fail(`读取消息失败: ${errText(e)}`, 500);
  }
};

/**
 * POST /api/messages
 * body: { conversationId, content, kind?, fileName?, tempId? }
 * 服务端生成 id 与 created_at 后回传，客户端据此替换乐观更新的临时记录。
 */
export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const userId = await requireUser(request);
  if (!userId) return fail("未登录或凭证失效", 401);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("请求体不是合法 JSON");
  }

  // /api/conversations/{id}/read —— 批量置已读
  if (/\/api\/conversations\/[^/]+\/read$/.test(new URL(request.url).pathname)) {
    const conversationId = String(body.conversationId ?? "");
    if (!conversationId) return fail("缺少 conversationId");
    try {
      const rows = await query<{ n: number | string }>(env, 
        `UPDATE messages SET read = true
          WHERE conversation_id = $1 AND read = false AND sender_id <> $2
          RETURNING 1 AS n`,
        [conversationId, userId]
      );
      return json({ ok: true, data: { conversationId, readCount: rows.length } });
    } catch (e) {
      return fail(`置已读失败: ${errText(e)}`, 500);
    }
  }

  const conversationId = String(body.conversationId ?? "");
  const content = String(body.content ?? "").trim();
  const kind = ["text", "image", "file"].includes(String(body.kind)) ? String(body.kind) : "text";
  if (!conversationId) return fail("缺少 conversationId");
  if (!content) return fail("消息内容不能为空");
  if (content.length > 4000) return fail("消息内容过长");

  try {
    // 会话归属校验：非成员禁止写入
    const members = await query<{ user_id: string }>(env, 
      `SELECT user_id FROM conversation_members WHERE conversation_id = $1`,
      [conversationId]
    );
    if (members.length && !members.some((m) => m.user_id === userId)) {
      return fail("无权在该会话发送消息", 403);
    }

    const rows = await query<Json & { id: string }>(env, 
      `INSERT INTO messages (conversation_id, sender_id, text, kind, file_name, data_url, read)
        VALUES ($1, $2, $3, $4, $5, $6, true)
        RETURNING id, conversation_id, sender_id, text, kind, file_name, data_url, read,
                  EXTRACT(EPOCH FROM created_at) * 1000 AS created_at`,
      [conversationId, userId, content, kind, body.fileName ? String(body.fileName) : null, body.dataUrl ? String(body.dataUrl) : null]
    );
    return json({ ok: true, data: toMessage(rows[0]) }, 201);
  } catch (e) {
    return fail(`发送消息失败: ${errText(e)}`, 500);
  }
};

// ---------- 数据库访问（Neon serverless driver）----------
// 接入方式：pnpm add @neondatabase/serverless，然后改用 sql`...` 模板标签。
// 此处以最小封装保留可替换点，避免骨架阶段引入未安装依赖导致类型报错。
async function query<T>(env: Env, sql: string, params: unknown[]): Promise<T[]> {
  const driver = env.neon as { query?: (q: string, p: unknown[]) => Promise<{ rows: T[] }> } | undefined;
  if (driver?.query) {
    const res = await driver.query(sql, params);
    return res.rows ?? [];
  }
  // 未配置驱动时明确报错，避免静默返回空数组掩盖部署缺项
  throw new Error("DATABASE_URL / Neon driver 未配置，请先执行 db/schema.sql 并绑定 wrangler secret");
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// Cloudflare Pages Functions 类型（无 @cloudflare/workers-types 时的最小声明）
interface PagesFunctionContext<E> {
  request: Request;
  env: E;
  params: Record<string, string>;
  waitUntil(promise: Promise<unknown>): void;
}
type PagesFunction<E> = (context: PagesFunctionContext<E>) => Promise<Response>;
