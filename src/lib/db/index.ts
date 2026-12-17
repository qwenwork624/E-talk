// 数据访问层唯一出口：业务代码只 import { repo } from "@/lib/db"
// ------------------------------------------------------------------
// 接 Cloudflare Pages Functions + Neon 时，把 USE_REMOTE 置 true（或改为读环境变量），
// 并在 ./http.ts 里实现同一个 ChatRepository 接口；其余文件零改动。
// ------------------------------------------------------------------

import { memoryCapabilities, memoryRepository } from "./memory";
import type { ChatRepository, DbCapabilities } from "./types";

const USE_REMOTE = false;

export const capabilities: DbCapabilities = USE_REMOTE
  ? { remote: true, realtime: true }
  : memoryCapabilities;

export const repo: ChatRepository = memoryRepository;

export type { ChatRepository, DbCapabilities, Snapshot } from "./types";
