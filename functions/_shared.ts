// Cloudflare Pages Functions 公共层：Neon 客户端 + 统一响应 + 鉴权骨架
// ------------------------------------------------------------------
// 部署位置：仓库根 functions/（Cloudflare Pages 约定目录，不在 Vite src 编译范围内）。
// 依赖：pnpm add @neondatabase/serverless（接真实库时再装，mock 阶段无需）。
// 环境变量（Pages → Settings → Environment variables / Secrets）：
//   DATABASE_URL  Neon 连接串，形如 postgres://user:pass@ep-xxx.region.aws.neon.tech/dbname?sslmode=require
//   JWT_SECRET    会话令牌签名密钥（示例实现仅做骨架，生产请换成成熟 JWT 库）
// ------------------------------------------------------------------

import { neon } from "@neondatabase/serverless";

export interface Env {
  DATABASE_URL: string;
  JWT_SECRET?: string;
}

/** 每次请求惰性创建查询器；Neon serverless driver 本身无连接池开销 */
export function db(env: Env) {
  if (!env.DATABASE_URL) {
    throw new HttpError(500, "DATABASE_URL 未配置，请在 Cloudflare Pages 环境变量中添加");
  }
  return neon(env.DATABASE_URL);
}

// ---------- 统一响应 ----------

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

export function ok<T>(data: T, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify({ ok: true, data }), { ...init, headers: { ...JSON_HEADERS, ...init.headers } });
}

export function fail(status: number, message: string): Response {
  return new Response(JSON.stringify({ ok: false, error: message }), {
    status,
    headers: { ...JSON_HEADERS, "cache-control": "no-store" },
  });
}

/** 路由入口包装：统一捕获 HttpError / 未知异常，避免每个文件重复 try-catch */
export function route(handler: (ctx: RequestContext) => Promise<Response>): (ctx: RequestContext) => Promise<Response> {
  return async (ctx) => {
    try {
      return await handler(ctx);
    } catch (e: unknown) {
      if (e instanceof HttpError) return fail(e.status, e.message);
      console.error("[functions] unhandled:", e);
      return fail(500, e instanceof Error ? e.message : "服务器内部错误");
    }
  };
}

export interface RequestContext {
  request: Request;
  env: Env;
  params: Record<string, string>;
}

// ---------- 请求解析 ----------

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError(400, "请求体不是合法 JSON");
  }
}

export function searchParam(request: Request, name: string): string | null {
  return new URL(request.url).searchParams.get(name);
}

export function intParam(request: Request, name: string, fallback: number, max?: number): number {
  const raw = searchParam(request, name);
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) throw new HttpError(400, `参数 ${name} 必须为正整数`);
  return max ? Math.min(n, max) : n;
}

// ---------- 鉴权骨架 ----------

export interface AuthUser {
  id: string;
}

/**
 * 从 Authorization: Bearer <token> 解析当前用户。
 * 骨架实现：token 即用户 id（便于本地联调）。
 * 生产替换为 JWT 校验，例如：verify(token, env.JWT_SECRET)。
 */
export async function requireAuth(request: Request): Promise<AuthUser> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new HttpError(401, "缺少访问令牌");
  // TODO: 接入真实令牌校验后删除此直读逻辑
  return { id: token };
}

/** 可选鉴权：无令牌时返回 null，用于公开只读接口 */
export async function optionalAuth(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return token ? { id: token } : null;
}

// ---------- CORS（本地 vite 预览跨域调用 Pages Function 时使用）----------

export function withCors(response: Response, origin = "*"): Response {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-methods", "GET,POST,PATCH,DELETE,OPTIONS");
  headers.set("access-control-allow-headers", "authorization,content-type");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: { "access-control-max-age": "86400", ...corsHeaders() } });
}

function corsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "authorization,content-type",
  };
}

// ---------- 行映射（snake_case 列名 → 前端 camelCase 类型）----------

export function mapRow<T = Record<string, unknown>>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())] = v;
  }
  return out as T;
}

/** created_at(timestamptz) → epoch ms，与前端 Message.createdAt 数值口径一致 */
export function toMs(value: unknown): number {
  if (typeof value === "number") return value;
  if (value instanceof Date) return value.getTime();
  const t = Date.parse(String(value ?? ""));
  return Number.isFinite(t) ? t : Date.now();
}
