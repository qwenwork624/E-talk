# E聊 接 GitHub 方案：Pages 部署 + Gist JSON 存储

当前项目所有「需要数据库」的能力已经收敛到一层 `ChatRepository` 接口后面（`src/lib/db/types.ts`），UI 与状态管理不感知底层是内存模拟还是真实后端。本文件说明两件事：

1. **部署**：如何用 GitHub Pages 把前端静态站跑起来；
2. **数据**：如何把 mock 切换为以 GitHub Gist 为后端的 JSON 存储（可选，也可换任意 REST 后端）。

## 一、现有分层结构

```
src/lib/db/types.ts      ChatRepository 接口 + Snapshot / DbCapabilities 契约（唯一真相源）
src/lib/db/seed.ts       空种子（新用户进来即干净空状态；接真库后可删除引用）
src/lib/db/memory.ts     内存 + localStorage 实现，带人为延迟，用于验证异步链路
src/lib/db/http.ts       fetch 版适配器，对接任意 REST 后端（含 Gist 网关）
src/lib/db/index.ts      出口：USE_REMOTE 开关决定 repo 用 memory 还是 http
src/lib/chat-store.ts    UI 侧唯一入口：bootstrap() + actions.*（全部异步、乐观更新、失败回滚）
```

关键约定：
- 业务组件只调用 `actions.*`，不直接碰 repository，也不自己生成 id / 时间戳。
- 所有写入返回服务端记录，由 `chat-store` 合并进本地状态；失败自动回滚并 toast 提示。
- `capabilities.remote = false` 时页面会显示「本机模拟数据」标识，接入后自动消失。
- 消息撤回走 `repo.deleteMessage(id)`，对应 REST 的 `DELETE /api/messages/:id`。

## 二、GitHub Pages 部署（纯静态，立即可用）

当前默认 `USE_REMOTE = false`，整站是纯前端应用（账号与聊天数据存浏览器 localStorage），可直接部署到 GitHub Pages：

1. 新建仓库，推入本项目代码。
2. 在仓库 Settings → Pages 中，Source 选择 GitHub Actions。
3. 添加工作流 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to GitHub Pages
on:
  push: { branches: [main] }
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm run build
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    uses: actions/deploy-pages@v4
```

注意：
- Vite 默认按根路径 `/` 生成资源地址。若站点部署在 `https://<user>.github.io/<repo>/` 这类子路径下，需在 `vite.config.ts` 增加 `base: "/<repo>/"` 后重新构建。
- SPA 深链（如 `/app`）刷新 404 的问题：在 `public/` 放一个 `404.html`，内容为把未匹配路径重写到 `/index.html` 的跳转脚本，或使用 `gh-pages` 的 `--spa` 选项。

## 三、Gist JSON 存储（可选的真实持久化）

GitHub Pages 本身不能跑服务端代码，所以「真实数据」需要一个轻量的写入口。推荐方案：**私有 Gist 当数据库 + Cloudflare Workers（免费额度）当读写代理**。

### 3.1 原理

- 整个快照（users / conversations / messages / moments / requests）序列化为一个 JSON 文件，存在你的私有 Gist 里，例如 `e-chat-db.json`。
- 一个极小的 Worker 暴露 REST 路由，内部用 GitHub Token 调 Gist API 完成读（GET raw）与写（PATCH gist）：

```
GET    /api/bootstrap                 -> 读取 Gist JSON，返回 Snapshot
POST   /api/messages                  -> 追加消息后 PATCH Gist
DELETE /api/messages/:id              -> 撤回：过滤掉该条后 PATCH Gist
POST   /api/conversations             -> 同上，改数组后 PATCH
...其余方法见 src/lib/db/types.ts，与 http.ts 的路径一一对应
```

- 前端完全不用改逻辑：`http.ts` 已经在按这些 REST 路径发请求，只要把 Worker 域名配成 `BASE_URL` 即可命中。

### 3.2 准备

1. GitHub 创建一个 fine-grained Personal Access Token，仅授权目标 Gist 的 `gist:read/write`。
2. 创建私有 Gist，初始内容 `{"me":null,"users":[],"conversations":[],"messages":[],"moments":[],"requests":[]}`，记下 gist id。
3. 在 Cloudflare Workers 建一个 worker（或任何能跑 JS 的免费函数托管），实现上述路由；Token 与 gist id 放环境变量，**不要写进前端代码**。
4. Worker 响应加 CORS 头允许 Pages 域名。

### 3.3 前端切换

```ts
// src/lib/db/index.ts
const USE_REMOTE = true; // 由 false 改为 true
```

`src/lib/db/http.ts` 顶部的 `BASE_URL` 指向 Worker 地址（同源部署时可留空）。

### 3.4 局限（务必知晓）

| 事项 | 说明 |
|------|------|
| 并发写 | Gist 无事务，两人同时发消息可能互相覆盖；单管理员小站可接受，多人使用建议换 Supabase/Neon |
| 体积 | dataURL 图片/文件会让 JSON 迅速膨胀，Gist 单文件上限约 100MB 但实际建议 <5MB；上线前把附件改为上传图床/GitHub Release assets，`dataUrl` 字段存外链 |
| 实时性 | 无推送，需轮询 bootstrap 或后续加 SSE |
| 安全 | Token 只在 Worker 侧；前端永远拿不到写权限 |

## 四、切换后的行为差异

| 能力 | mock（当前） | Pages + Gist 方案 |
|------|-------------|-------------------|
| 数据持久性 | 仅本机浏览器，清缓存即丢 | Gist 持久，换设备可找回 |
| 多人共享 | 不支持，各自一份 | 支持（低并发场景） |
| 消息实时性 | 本地 setTimeout 模拟对方回复 | 需轮询或另加推送 |
| 图片/文件消息 | dataURL 存本机 | 建议外链对象存储，`dataUrl` 存 URL |
| 消息撤回 | 本机即时生效 | `DELETE /api/messages/:id` 透传 |

## 五、上线前检查清单

- [ ] Pages 工作流跑通，子路径 base 与 SPA 404 重写已处理
- [ ] Worker 的 GitHub Token 只授予 gist 范围，且不出现在前端产物中
- [ ] 所有写接口做了输入校验（长度、枚举值、会话归属），防止越权读写他人会话
- [ ] `messages.content` 渲染走纯文本，避免 XSS
- [ ] 实测发送消息刷新页面仍在、断网时有错误提示且能回滚
- [ ] 删除 `src/lib/db/seed.ts` 的空种子依赖，或改为仅在测试环境注入

## 六、回退方式

任何一步出问题，把 `src/lib/db/index.ts` 的 `USE_REMOTE` 改回 `false` 即可立刻恢复纯前端演示，UI 与交互完全不受影响——这也是当初做这层抽象的目的。
