// Cloudflare Pages Function：动态（moments）路由骨架
// ------------------------------------------------------------------
// 部署位置：Cloudflare Pages → functions/api/moments.ts
// 当前为「待接 Neon」的骨架实现：路由分发、参数校验、鉴权占位与响应结构已完整，
// 数据读写处标注 TODO(neon)，替换为 @neondatabase/serverless 查询即可生效。
//
// 对应前端契约 src/lib/db/types.ts 中的：
//   POST   /api/moments            -> postMoment({ content, images })
//   POST   /api/moments/:id/like   -> toggleLike(momentId)
//   POST   /api/moments/:id/comments -> addComment(momentId, text)
//   GET    /api/moments            -> listMoments({ cursor, limit })
//
// 表结构见 db/schema.sql：moments / moment_likes / moment_comments
// ------------------------------------------------------------------

interface Env {
  /** Neon 连接串（Cloudflare 环境变量 / Secret，勿写入前端代码） */
  DATABASE_URL?: string;
  /** 允许跨域调试的来源 */
  ALLOW_ORIGIN?: string;
}

interface CfCtx {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

/** 与前端 Moment.comments 对齐的返回结构 */
interface MomentComment {
  id: string;
  authorId: string;
  text: string;
  createdAt: number;
}

interface MomentRow {
  id: string;
  authorId: string;
  content: string;
  images: string[];
  createdAt: number;
  likes: string[];
  comments: MomentComment[];
}

const MAX_CONTENT = 2000;
const MAX_IMAGES = 9;
const MAX_COMMENT = 500;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

export const onRequestOptions: APIHandler = async (ctx) => withCors(ctx.request, null);

export const onRequestGet: APIHandler = async (ctx) => {
  const url = new URL(ctx.request.url);
  const cursor = parseCursor(url.searchParams.get("cursor"));
  const limit = parseLimit(url.searchParams.get("limit"));

  // TODO(neon): SELECT m.*, json_agg(...) FROM moments m
  //   WHERE ($1::bigint IS NULL OR m.created_at < $1) AND m.deleted_at IS NULL
  //   ORDER BY m.created_at DESC LIMIT $2
  const items: MomentRow[] = [];
  return json(ctx.request, { items, nextCursor: items.length === limit ? items[items.length - 1]?.createdAt ?? null : null });
};

export const onRequestPost: APIHandler = async (ctx) => {
  const url = new URL(ctx.request.url);
  const parts = url.pathname.replace(/^\/api\/moments\/?/, "").split("/").filter(Boolean);

  // POST /api/moments —— 发布动态
  if (parts.length === 0) {
    const body = await readJson<{ content?: unknown; images?: unknown }>(ctx.request);
    if (!body) return badRequest(ctx.request, "请求体必须是合法 JSON");

    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content) return badRequest(ctx.request, "content 不能为空");
    if (content.length > MAX_CONTENT) return badRequest(ctx.request, `content 最长 ${MAX_CONTENT} 字`);

    const images = normalizeImages(body.images);
    if (!images) return badRequest(ctx.request, `images 需为字符串数组且不超过 ${MAX_IMAGES} 项`);

    const viewer = await requireUser(ctx);
    if (!viewer.ok) return viewer.res;

    // TODO(neon): INSERT INTO moments (author_id, content, images, created_at) VALUES ($1,$2,$3,now()) RETURNING *
    const moment: MomentRow = {
      id: crypto.randomUUID(),
      authorId: viewer.userId,
      content,
      images,
      createdAt: Date.now(),
      likes: [],
      comments: [],
    };
    return json(ctx.request, moment, 201);
  }

  const momentId = parts[0];
  if (!isUuid(momentId)) return badRequest(ctx.request, "momentId 非法");
  const action = parts[1];

  // POST /api/moments/:id/like —— 幂等切换点赞
  if (action === "like") {
    const viewer = await requireUser(ctx);
    if (!viewer.ok) return viewer.res;

    // TODO(neon):
    //   const liked = await sql`SELECT 1 FROM moment_likes WHERE moment_id=${momentId} AND user_id=${viewer.userId}`;
    //   liked.length
    //     ? await sql`DELETE FROM moment_likes WHERE moment_id=${momentId} AND user_id=${viewer.userId}`
    //     : await sql`INSERT INTO moment_likes (moment_id, user_id) VALUES (${momentId}, ${viewer.userId})`;
    //   再回读该动态（含 likes / comments 聚合）返回
    return json(ctx.request, { id: momentId, likedBy: viewer.userId, changed: true });
  }

  // POST /api/moments/:id/comments —— 发表评论
  if (action === "comments") {
    const body = await readJson<{ text?: unknown }>(ctx.request);
    if (!body) return badRequest(ctx.request, "请求体必须是合法 JSON");

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return badRequest(ctx.request, "text 不能为空");
    if (text.length > MAX_COMMENT) return badRequest(ctx.request, `text 最长 ${MAX_COMMENT} 字`);

    const viewer = await requireUser(ctx);
    if (!viewer.ok) return viewer.res;

    // TODO(neon): INSERT INTO moment_comments (moment_id, author_id, text, created_at)
    //             VALUES ($1,$2,$3,now()) RETURNING *
    const comment: MomentComment = {
      id: crypto.randomUUID(),
      authorId: viewer.userId,
      text,
      createdAt: Date.now(),
    };
    return json(ctx.request, { momentId, comment }, 201);
  }

  return notFound(ctx.request, `未知操作：/api/moments/${parts.join("/")}`);
};

// ---------- 公共工具（各 Function 文件内联一份，避免 CF 打包跨文件依赖问题）----------

type APIHandler = (ctx: { request: Request; env: Env; ctx: CfCtx }) => Promise<Response>;

function corsHeaders(req: Request, env?: Env): Record<string, string> {
  const origin = req.headers.get("origin");
  const allow = env?.ALLOW_ORIGIN ?? (origin ? origin : "*");
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function withCors(req: Request, body: unknown, status = 204): Response {
  void body;
  return new Response(null, { status, headers: corsHeaders(req) });
}

function json(req: Request, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(req) },
  });
}

function badRequest(req: Request, message: string): Response {
  return json(req, { error: "bad_request", message }, 400);
}

function notFound(req: Request, message: string): Response {
  return json(req, { error: "not_found", message }, 404);
}

async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

/**
 * 鉴权占位：真实接入时替换为 Cloudflare Access JWT / 自建 session 校验，
 * 从 token 中解析出当前用户 id。骨架阶段直接放行并返回演示用户。
 */
async function requireUser(_ctx: { request: Request; env: Env }): Promise<{ ok: true; userId: string } | { ok: false; res: Response }> {
  // TODO(auth): const userId = await verifySession(ctx.request.headers.get("Authorization"), ctx.env)
  return { ok: true, userId: "me" };
}

function normalizeImages(input: unknown): string[] | null {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input) || input.length > MAX_IMAGES) return null;
  if (!input.every((x) => typeof x === "string" && x.length <= 512)) return null;
  return input as string[];
}

function parseCursor(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseLimit(raw: string | null): number {
  if (!raw) return DEFAULT_LIMIT;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_LIMIT;
  return Math.min(n, MAX_LIMIT);
}

function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
