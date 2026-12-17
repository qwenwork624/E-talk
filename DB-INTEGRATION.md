# E聊 接 Cloudflare Pages Functions + Neon 切换指南

当前项目所有「需要数据库」的能力已经收敛到一层 `ChatRepository` 接口后面，UI 与状态管理不感知底层是内存模拟还是真实 Postgres。本文件说明如何从 mock 切到 Cloudflare + Neon，以及每一步改哪个文件。

## 一、现有分层结构

```
src/lib/db/types.ts      ChatRepository 接口 + Snapshot / DbCapabilities 契约（唯一真相源）
src/lib/db/seed.ts       示例数据种子（mock 专用；接真库后可删除引用）
src/lib/db/memory.ts     内存 + localStorage 实现，带人为延迟，用于验证异步链路
src/lib/db/http.ts       fetch 版适配器，方法名与 functions/api/* 路由一一对应
src/lib/db/index.ts      出口：USE_REMOTE 开关决定 repo 用 memory 还是 http
src/lib/chat-store.ts    UI 侧唯一入口：bootstrap() + actions.*（全部异步、乐观更新、失败回滚）
functions/_shared.ts     CF Function 公共部分：Neon 客户端、JSON 响应、鉴权占位
functions/api/*.ts       各资源路由骨架，SQL 已写好，替换 env 绑定即可运行
db/schema.sql            Neon(Postgres) 建表 DDL、索引、外键级联约束
```

关键约定：
- 业务组件只调用 `actions.*`，不直接碰 repository，也不自己生成 id / 时间戳。
- 所有写入返回服务端记录，由 `chat-store` 合并进本地状态；失败自动回滚并 toast 提示。
- `capabilities.remote = false` 时页面会显示「本机模拟数据」标识，接入后自动消失。

## 二、准备 Neon

1. 在 Neon 创建 project 与 database，拿到 Pooled connection string（形如 `postgresql://user:pass@ep-xxx-pooler.c-2.us-east-2.aws.neon.tech/neondb?sslmode=require`）。
2. 执行建表脚本（任选一种）：
   - Neon SQL Editor 直接粘贴 `db/schema.sql` 运行；
   - 或 `psql "$DATABASE_URL" -f db/schema.sql`。
3. 首次使用建议灌入示例数据便于对照 UI：把 `src/lib/db/seed.ts` 里的内容转成 INSERT，或后续通过页面操作自然产生。
4. 安装驱动（前端不需要，只在 Functions 侧用）：

```bash
pnpm add @neondatabase/serverless
```

## 三、配置 Cloudflare Pages

本项目是 Vite 单页应用，Pages 的 Functions 目录为仓库根的 `functions/`，构建命令与产物目录如下：

| 配置项 | 值 |
|--------|-----|
| Framework preset | Vite |
| Build command | `pnpm run build` |
| Build output directory | `dist` |
| Functions directory | `functions`（默认，无需额外配置） |

Environment variables / Secrets（Production 与 Preview 分别设置）：

```bash
# 走 wrangler CLI
wrangler pages secret put DATABASE_URL --project-name e-chat

# 连接串含密码，务必用 secret 而非普通 variable
```

还需要一个会话签名密钥（用于 Cookie 会话，替代当前写死的字符串）：

```bash
wrangler pages secret put SESSION_SECRET --project-name e-chat
```

本地联调：

```bash
pnpm add -D wrangler
npx wrangler pages dev dist --compatibility-date=2025-01-01 --port 8788
# .dev.vars 中放 DATABASE_URL / SESSION_SECRET，仅本地生效，勿提交
```

## 四、补齐 Function 骨架中的待办

`functions/api/*.ts` 已按 REST 语义写好路由与 SQL 主体，剩余需要你确认的部分集中在三类：

1. **鉴权**：`functions/_shared.ts` 里的 `requireUser()` 目前是占位实现，返回固定用户 id。接真实登录时替换为校验 `__Secure-echat_session` Cookie 并解析出 `users.id`。
2. **字段映射**：DDL 用 `snake_case`，TypeScript 用 `camelCase`。`_shared.ts` 提供 `rowToMessage` / `rowToConversation` 等转换函数，新增字段时同步维护。
3. **分页游标**：`listMessages` 与 `listMoments` 采用 `created_at < cursor` 的 keyset 分页，避免 offset 在高频写入下漂移。

## 五、前端切换到真实后端

只需两处改动：

```ts
// src/lib/db/index.ts
const USE_REMOTE = true;               // 由 false 改为 true

export const repo: ChatRepository = USE_REMOTE ? httpRepository : memoryRepository;
//                                   ^^^^^^^^^^^^^^ 引入 ./http.ts 的 httpRepository
```

`src/lib/db/http.ts` 内部通过 `fetch("/api/...")` 命中同域 Functions，因此：
- 生产环境同源部署，无需配 CORS；
- 若前后端分离部署，需在 Pages 的 `_headers` 或 Function 响应里放开跨域，并把 `BASE_URL` 指向 Functions 域名。

确认 `src/lib/chat-store.ts` 顶部已在应用启动时调用一次 `bootstrap()`（当前由工作台路由挂载时触发），否则首屏会停在 loading 态。

## 六、切换后的行为差异

| 能力 | mock（当前） | Neon + Functions |
|------|-------------|------------------|
| 数据持久性 | 仅本机浏览器，清缓存即丢 | 服务端持久，换设备可找回 |
| 多人共享 | 不支持，各自一份 | 支持，同一账号多端一致 |
| 消息实时性 | 本地 setTimeout 模拟对方回复 | 需另加轮询或 Cloudflare Realtime/Durable Objects |
| 好友请求 | 本地状态流转 | 需服务端双向关系表事务 |
| 图片/文件消息 | 仅占位卡片 | 需接 R2 存储，`messages.attachments` 存对象 key |

如果要做真正的即时推送，建议在 Cloudflare 侧用 Durable Objects 持有 WebSocket 连接，前端在 `chat-store` 增加一个订阅入口即可，不影响现有 actions 签名。

## 七、上线前检查清单

- [ ] `db/schema.sql` 已在目标分支数据库执行，表与索引存在
- [ ] `DATABASE_URL`、`SESSION_SECRET` 已通过 secret 注入，未出现在代码或 `.dev.vars` 提交记录中
- [ ] `functions/_shared.ts` 的 `requireUser()` 已替换为真实鉴权，未授权请求返回 401
- [ ] 所有写接口做了输入校验（长度、枚举值、会话归属），防止越权读写他人会话
- [ ] `messages.content` 落库前不做前端拼接 HTML，渲染走纯文本，避免 XSS
- [ ] 分页接口限制 `limit` 上限（建议 ≤ 200），避免全表扫描
- [ ] 前端 `USE_REMOTE = true` 后，实测发送消息刷新页面仍在、断网时有错误提示且能回滚
- [ ] 删除 `src/lib/db/seed.ts` 的示例数据依赖，或改为仅在测试环境注入

## 八、回退方式

任何一步出问题，把 `src/lib/db/index.ts` 的 `USE_REMOTE` 改回 `false` 即可立刻恢复纯前端演示，UI 与交互完全不受影响——这也是当初做这层抽象的目的。
