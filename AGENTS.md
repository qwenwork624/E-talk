# E聊 3.0 项目上下文

## 依赖（平台默认之外）
- `@neondatabase/serverless` — 仅 Cloudflare Pages Functions 侧使用（functions/api/*），前端 mock 阶段不需要安装
- `sonner` — 全局 toast（数据层写失败提示）
- `next-themes` — 明暗主题（模板内置 Provider 在 `src/routes/__root.tsx`）

## 架构
- **数据访问分层**：业务组件 → `src/lib/chat-store.ts`（bootstrap/actions，乐观更新+回滚）→ `src/lib/db/index.ts` 的 `repo` → `memory.ts`（当前，localStorage key `e-chat-db-v1`，260ms 模拟延迟）或 `http.ts`（预留，对接 `/api/*`）。
- 接真实后端只改 `src/lib/db/index.ts` 的 `USE_REMOTE`；接口契约唯一真相源是 `src/lib/db/types.ts` 的 `ChatRepository`。
- `db/schema.sql` 为 Neon DDL；`functions/api/*.ts` 为 Cloudflare Pages Functions 路由骨架（不参与 Vite 构建，内部各自内联工具函数，不跨文件 import）。
- 切换步骤与上线清单见根目录 `DB-INTEGRATION.md`。

## Lessons
- 沙箱 Chromium 无 emoji 字体：界面装饰不能用 emoji，头像用姓名首字（Avatar.tsx）。
- React 组件内 `<style>` 标签不生效且触发告警，全局 keyframes 放 `src/styles.css`。
- 移动端浏览器 `h-screen` 会被地址栏/底部工具栏裁掉输入区，工作台外壳用 `h-dvh` + `env(safe-area-inset-bottom)`；进入会话时隐藏底部标签栏，软键盘弹起靠 `visualViewport` resize 事件上推输入区。
