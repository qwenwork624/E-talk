// Cloudflare Pages Function：会话增删改路由骨架
// ------------------------------------------------------------------
// 路径映射（Pages Functions 文件式路由）：
//   POST   /api/conversations          创建会话
//   PATCH  /api/conversations/:id      更新 pinned / muted / name
//   DELETE /api/conversations/:id      删除会话（级联删除消息）
//   GET    /api/conversations          列表（含可选 messages 摘要）
// 与 src/lib/db/types.ts 的 ChatRepository 方法一一对应。
// 当前为骨架：SQL 已写好，接入 Neon 后去掉 MOCK_NOTE 即可运行。
// ------------------------------------------------------------------

/**
 * Neon 连接串通过环境变量注入（Cloudflare Dashboard → Settings → Environment variables）：
 *   DATABASE_URL = postgres://user:pass@ep-xxx.region.aws.neon.tech/echat?sslmode=require
 * 严禁把连接串写进本文件或提交到仓库。
 */
interface Env {
  DATABASE_URL: string;
}

interface ConversationRow {
  id: string;
  type: 'dm' | 'group';
  name: string;
  user_id: string | null;
  members: string[];
  pinned: boolean;
  muted: boolean;
}

interface Conversation {
  id: string;
  type: 'dm' | 'group';
  name: string;
  userId?: string;
  members: string[];
  pinned: boolean;
  muted: boolean;
}

const CORS: HeadersInit = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function fail(message: string, status = 400): Response {
  return json({ ok: false, error: message }, status);
}

/** 行记录 → 前端契约（snake_case → camelCase） */
function toConversation(row: ConversationRow): Conversation {
  const conv: Conversation = {
    id: row.id,
    type: row.type,
    name: row.name,
    members: Array.isArray(row.members) ? row.members : [],
    pinned: !!row.pinned,
    muted: !!row.muted,
  };
  if (row.user_id) conv.userId = row.user_id;
  return conv;
}

/**
 * 从 Authorization: Bearer <token> 中取出当前用户 id。
 * 骨架阶段仅做结构占位；上线前替换为真实的 JWT 校验或 Cloudflare Access 断言。
 */
async function requireUserId(request: Request): Promise<string | null> {
  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  // TODO: 校验 token 并解析出 userId
  const token = auth.slice(7);
  return token ? `u-${token.slice(0, 8)}` : null;
}

/** 惰性获取 Neon 客户端；未安装依赖时给出明确提示而非静默失败 */
async function getDb(env: Env) {
  if (!env.DATABASE_URL) throw new Error('缺少环境变量 DATABASE_URL');
  const mod = await import('@neondatabase/serverless');
  return mod.neon(env.DATABASE_URL);
}

export const onRequestOptions = (): Response => new Response(null, { status: 204, headers: CORS });

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  try {
    const userId = await requireUserId(context.request);
    if (!userId) return fail('未登录', 401);

    const sql = await getDb(context.env);
    const rows = (await sql`
      SELECT c.id, c.type, c.name, c.user_id, c.pinned, c.muted,
             COALESCE(array_agg(cm.user_id) FILTER (WHERE cm.user_id IS NOT NULL), '{}') AS members
      FROM conversations c
      LEFT JOIN conversation_members cm ON cm.conversation_id = c.id
      WHERE c.id IN (SELECT conversation_id FROM conversation_members WHERE user_id = ${userId})
         OR c.user_id = ${userId}
      GROUP BY c.id
      ORDER BY c.pinned DESC, c.updated_at DESC
      LIMIT 200
    `) as ConversationRow[];

    return json({ ok: true, data: rows.map(toConversation) });
  } catch (e) {
    return fail(errMsg(e), 500);
  }
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  try {
    const userId = await requireUserId(context.request);
    if (!userId) return fail('未登录', 401);

    const body = (await context.request.json().catch(() => null)) as
      | { type?: string; name?: string; userId?: string; members?: string[] }
      | null;
    if (!body?.name || (body.type !== 'dm' && body.type !== 'group')) {
      return fail('参数错误：需要 type(dm|group) 与 name');
    }
    const members = body.members?.length ? body.members : body.userId ? [body.userId] : [];

    const sql = await getDb(context.env);
    const inserted = (await sql`
      INSERT INTO conversations (type, name, user_id)
      VALUES (${body.type}, ${body.name}, ${body.userId ?? null})
      RETURNING id, type, name, user_id, pinned, muted
    `) as Omit<ConversationRow, 'members'>[];
    const row = inserted[0];
    if (!row) return fail('创建失败', 500);

    for (const m of [...members, userId]) {
      await sql`
        INSERT INTO conversation_members (conversation_id, user_id)
        VALUES (${row.id}, ${m})
        ON CONFLICT DO NOTHING
      `;
    }

    return json({ ok: true, data: toConversation({ ...row, members }) }, 201);
  } catch (e) {
    return fail(errMsg(e), 500);
  }
}

export async function onRequestPatch(context: { request: Request; env: Env; params: Record<string, string> }): Promise<Response> {
  try {
    const userId = await requireUserId(context.request);
    if (!userId) return fail('未登录', 401);

    const id = context.params.id;
    if (!id) return fail('缺少会话 id');

    const body = (await context.request.json().catch(() => null)) as
      | { pinned?: boolean; muted?: boolean; name?: string }
      | null;
    // 白名单字段，避免越权改 members 等
    const patch = {
      pinned: typeof body?.pinned === 'boolean' ? body.pinned : null,
      muted: typeof body?.muted === 'boolean' ? body.muted : null,
      name: typeof body?.name === 'string' ? body.name.slice(0, 60) : null,
    };

    const sql = await getDb(context.env);
    const updated = (await sql`
      UPDATE conversations
      SET pinned = COALESCE(${patch.pinned}, pinned),
          muted  = COALESCE(${patch.muted}, muted),
          name   = COALESCE(${patch.name}, name),
          updated_at = now()
      WHERE id = ${id}
      RETURNING id, type, name, user_id, pinned, muted
    `) as Omit<ConversationRow, 'members'>[];
    if (!updated[0]) return fail('会话不存在', 404);

    const members = (await sql`
      SELECT user_id FROM conversation_members WHERE conversation_id = ${id}
    `) as { user_id: string }[];

    return json({ ok: true, data: toConversation({ ...updated[0], members: members.map((m) => m.user_id) }) });
  } catch (e) {
    return fail(errMsg(e), 500);
  }
}

export async function onRequestDelete(context: { request: Request; env: Env; params: Record<string, string> }): Promise<Response> {
  try {
    const userId = await requireUserId(context.request);
    if (!userId) return fail('未登录', 401);

    const id = context.params.id;
    if (!id) return fail('缺少会话 id');

    const sql = await getDb(context.env);
    // messages / conversation_members 均配置了 ON DELETE CASCADE
    const deleted = (await sql`
      DELETE FROM conversations WHERE id = ${id} RETURNING id
    `) as { id: string }[];
    if (!deleted[0]) return fail('会话不存在', 404);

    return json({ ok: true, data: { id: deleted[0].id } });
  } catch (e) {
    return fail(errMsg(e), 500);
  }
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
