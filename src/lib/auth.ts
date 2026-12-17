// E聊 演示版账号体系（纯前端，不依赖数据库）
// ------------------------------------------------------------------
// ⚠️ 仅用于本地演示：账号与会话存 localStorage，密码做了非加密哈希——这不是安全方案。
// 接真实后端时整体替换为平台 Auth（如 Supabase auth.users），并把本文件注释里的
// 「站主规则」翻译成数据库 trigger / Edge Function，见 DB-INTEGRATION.md。
// ------------------------------------------------------------------

import { useSyncExternalStore } from "react";

export type Role = "owner" | "member";

export interface Account {
  id: string;
  username: string;
  name: string;
  passwordHash: string;
  role: Role;
  createdAt: number;
}

const ACCOUNTS_KEY = "e-chat-accounts-v1";
const SESSION_KEY = "e-chat-session-v1";

/**
 * ★ 站主规则（源码级约定）：第一个注册的人为站主。
 * register() 写入前检查账号库为空 → 该账号 role = "owner"，其余一律 "member"。
 * 接 Neon 后等价 SQL：
 *   INSERT INTO profiles (id, username, role) VALUES (NEW.id, uname,
 *     CASE WHEN NOT EXISTS (SELECT 1 FROM profiles) THEN 'owner' ELSE 'member' END);
 */
export const OWNER_RULE = "第一个注册的人自动成为站主";

// FNV-1a 双轮混合，仅避免明文落盘，不具备抗碰撞强度
function hashPassword(pw: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < pw.length; i++) {
    const c = pw.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c + i, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(36)}${h2.toString(36)}`;
}

function readAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as Account[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(list: Account[]) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
}

// ---------- 轻量 store：登录态变化驱动 UI ----------
let session: Account | null = restoreSession();
const listeners = new Set<() => void>();

function restoreSession(): Account | null {
  try {
    const id = localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    return readAccounts().find((a) => a.id === id) ?? null;
  } catch {
    return null;
  }
}

function setSession(next: Account | null) {
  session = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, next.id);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* noop */
  }
  console.log("[auth] session changed:", next ? `${next.username}(${next.role})` : "anonymous");
  listeners.forEach((l) => l());
}

export function getSession(): Account | null {
  return session;
}

export function useAuthAccount(): Account | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getSession,
    getSession
  );
}

export function isOwner(): boolean {
  return session?.role === "owner";
}

// ---------- 动作 ----------
export async function register(input: {
  username: string;
  password: string;
  name?: string;
}): Promise<{ ok: true; account: Account } | { ok: false; error: string }> {
  await delay(240); // 模拟网络往返，与 memory.ts 的延迟风格一致
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9_\u4e00-\u9fa5]{2,20}$/.test(username)) {
    return { ok: false, error: "用户名需 2-20 位，仅限中文、字母、数字或下划线" };
  }
  if (input.password.length < 6) return { ok: false, error: "密码至少 6 位" };
  const accounts = readAccounts();
  if (accounts.some((a) => a.username === username)) return { ok: false, error: "该用户名已被注册" };
  const account: Account = {
    id: `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    username,
    name: input.name?.trim() || username,
    passwordHash: hashPassword(input.password),
    // ★ 站主规则生效处：空库的第一个账号即站主
    role: accounts.length === 0 ? "owner" : "member",
    createdAt: Date.now(),
  };
  writeAccounts([...accounts, account]);
  setSession(account);
  return { ok: true, account };
}

export async function login(input: {
  username: string;
  password: string;
}): Promise<{ ok: true; account: Account } | { ok: false; error: string }> {
  await delay(240);
  const username = input.username.trim().toLowerCase();
  const account = readAccounts().find((a) => a.username === username);
  if (!account) return { ok: false, error: "账号不存在，请先注册" };
  if (account.passwordHash !== hashPassword(input.password)) return { ok: false, error: "密码错误，请重试" };
  setSession(account);
  return { ok: true, account };
}

export function logout() {
  setSession(null);
}

/** 供设置页展示：本机已注册的演示账号列表（不含密码哈希） */
export function listAccounts(): Omit<Account, "passwordHash">[] {
  return readAccounts().map(({ passwordHash: _pw, ...rest }) => rest);
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
