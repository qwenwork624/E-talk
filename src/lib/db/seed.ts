// 模拟后端的数据种子：真实接入 Neon 后由 SQL 迁移脚本灌入，本文件可删除
// ------------------------------------------------------------------
// 演示人员已全部移除：新用户进入工作台是干净的空状态（无会话、无消息、无动态）。
// users 仅保留「我自己」；好友关系需要用户在好友页主动添加。
// ------------------------------------------------------------------
import type { Snapshot } from "./types";

let seq = 0;
export const uid = (p = "id") => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function seedSnapshot(): Snapshot {
  const me = {
    id: "me",
    name: "我",
    color: "#10b981",
    presence: "online" as const,
    signature: "高效沟通，快乐生活",
  };
  return { me, users: [me], conversations: [], messages: [], moments: [], requests: [] };
}
