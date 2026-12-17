-- ============================================================================
-- E聊 3.0 · Neon (PostgreSQL) 建表脚本
-- ----------------------------------------------------------------------------
-- 与前端 src/lib/db/types.ts 的 ChatRepository 接口一一对应：
--   bootstrap()            -> users / conversations / conversation_members / messages / moments / friend_requests
--   listMessages()         -> messages (idx_messages_conv_created)
--   listMoments()          -> moments  (idx_moments_created)
--   searchUsers()          -> users    (idx_users_name trigram)
--   createConversation()   -> conversations + conversation_members
--   updateConversation()   -> conversations.pinned / muted / name
--   deleteConversation()   -> conversations ON DELETE CASCADE -> messages
--   markRead()             -> messages.read
--   sendMessage()          -> messages
--   sendFriendRequest()    -> friend_requests
--   resolveFriendRequest() -> friend_requests.status (+ 自动建 dm 会话)
--   postMoment/toggleLike/addComment -> moments / moment_likes / moment_comments
--   updateMe()             -> users
--
-- 执行方式（任选其一）：
--   1) psql "$NEON_DATABASE_URL" -f db/schema.sql
--   2) Cloudflare Dashboard -> Workers/ Pages Variables 配好 NEON_DATABASE_URL 后，
--      用 Neon 控制台 SQL Editor 直接粘贴执行。
-- 幂等：全部使用 IF NOT EXISTS，可重复执行。
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- 姓名/签名模糊搜索

-- ----------------------------------------------------------------------------
-- 枚举类型
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE presence_state AS ENUM ('online', 'busy', 'away', 'offline');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE conversation_type AS ENUM ('dm', 'group');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE message_kind AS ENUM ('text', 'image', 'file');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE friend_request_status AS ENUM ('pending', 'accepted', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- users：对应前端 User
-- 注：id 用 UUID；mock 中的 "me" / "u-ling" 之类字符串 id 在真实接入时由
--     auth 签发的 user.id 替换（见 README 迁移说明）。
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email        TEXT UNIQUE,
  phone        TEXT UNIQUE,
  name         TEXT        NOT NULL,
  avatar       TEXT,                          -- 可选 emoji 装饰
  avatar_image TEXT,                          -- 真实头像 URL（Cloudflare R2/S3）
  color        TEXT        NOT NULL DEFAULT '#10b981',
  presence     presence_state NOT NULL DEFAULT 'online',
  signature    TEXT        NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_name_trgm ON users USING gin (name gin_trgm_ops);

-- ----------------------------------------------------------------------------
-- conversations：对应 Conversation
-- dm 会话唯一约束：同一对用户只保留一条（防止 addFriend 重复建会话）
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conversations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type       conversation_type NOT NULL,
  name       TEXT              NOT NULL,
  -- dm 对应的对方用户；group 为 NULL
  peer_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  pinned     BOOLEAN           NOT NULL DEFAULT false,
  muted      BOOLEAN           NOT NULL DEFAULT false,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ       NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ       NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_dm_pair
  ON conversations (LEAST(created_by, peer_id), GREATEST(created_by, peer_id))
  WHERE type = 'dm' AND peer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_conversations_pinned ON conversations (pinned DESC, updated_at DESC);

-- ----------------------------------------------------------------------------
-- conversation_members：多对多成员关系（含本人），带会话内已读游标
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES users(id)         ON DELETE CASCADE,
  last_read_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_members_user ON conversation_members (user_id);

-- ----------------------------------------------------------------------------
-- messages：对应 Message
-- read 字段保留以兼容现有 UI；更精确的做法是用 last_read_at 派生（见下方视图）
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS messages (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id        UUID NOT NULL REFERENCES users(id)         ON DELETE CASCADE,
  content          TEXT   NOT NULL,
  kind             message_kind NOT NULL DEFAULT 'text',
  file_name TEXT, data_url TEXT
  read             BOOLEAN      NOT NULL DEFAULT false,
  created_at       BIGINT       NOT NULL   -- 毫秒时间戳，与前端 createdAt: number 对齐
                     DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::BIGINT
);

-- 会话内分页游标：WHERE conversation_id = $1 AND created_at < $cursor ORDER BY created_at DESC LIMIT $n
CREATE INDEX IF NOT EXISTS idx_messages_conv_created
  ON messages (conversation_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_messages_unread
  ON messages (conversation_id) WHERE read = false;

-- ----------------------------------------------------------------------------
-- friend_requests：对应 FriendRequest
-- mock 中只有 fromId（收到的请求）；真实模型需要双向 to_id
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS friend_requests (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status     friend_request_status NOT NULL DEFAULT 'pending',
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::BIGINT,
  UNIQUE (from_id, to_id)
);

CREATE INDEX IF NOT EXISTS idx_friend_requests_to ON friend_requests (to_id, status);

-- ----------------------------------------------------------------------------
-- moments / moment_likes / moment_comments：对应 Moment 及其内嵌数组
-- 前端把 likes、comments 作为数组内联返回，这里拆表 + 用聚合视图还原
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS moments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT   NOT NULL,
  images     TEXT[] NOT NULL DEFAULT '{}',   -- 图片 URL 或占位标签
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_moments_created ON moments (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moments_author  ON moments (author_id);

CREATE TABLE IF NOT EXISTS moment_likes (
  moment_id UUID NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  user_id   UUID NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  liked_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (moment_id, user_id)
);

CREATE TABLE IF NOT EXISTS moment_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moment_id  UUID NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
  author_id  UUID NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  text       TEXT   NOT NULL,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_comments_moment ON moment_comments (moment_id, created_at);

-- ----------------------------------------------------------------------------
-- 视图：bootstrap 一次拉取所需的全量快照（与 Snapshot 结构对应）
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bootstrap_moments AS
SELECT
  m.id,
  m.author_id,
  m.content,
  m.images,
  m.created_at,
  COALESCE(array_agg(l.user_id::TEXT)      FILTER (WHERE l.user_id IS NOT NULL), '{}') AS likes,
  COALESCE(
    jsonb_agg(
      jsonb_build_object('id', c.id::TEXT, 'authorId', c.author_id::TEXT, 'text', c.text, 'createdAt', c.created_at)
      ORDER BY c.created_at
    ) FILTER (WHERE c.id IS NOT NULL),
    '[]'::jsonb
  ) AS comments
FROM moments m
LEFT JOIN moment_likes    l ON l.moment_id = m.id
LEFT JOIN moment_comments c ON c.moment_id = m.id
GROUP BY m.id;

-- 会话列表（含成员数组，对应 Conversation.members）
CREATE OR REPLACE VIEW v_bootstrap_conversations AS
SELECT
  cv.id,
  cv.type,
  cv.name,
  cv.peer_id,
  cv.pinned,
  cv.muted,
  COALESCE(array_agg(cm.user_id::TEXT) FILTER (WHERE cm.user_id IS NOT NULL), '{}') AS members
FROM conversations cv
LEFT JOIN conversation_members cm ON cm.conversation_id = cv.id
GROUP BY cv.id;

-- ----------------------------------------------------------------------------
-- 触发器：updated_at 自动维护
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_touch ON users;
CREATE TRIGGER trg_users_touch BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS trg_conversations_touch ON conversations;
CREATE TRIGGER trg_conversations_touch BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ----------------------------------------------------------------------------
-- 示例数据（与前端 seed.ts 对齐，便于切换后端后立刻看到同样内容）
-- 生产环境请删除本段。
-- ----------------------------------------------------------------------------
INSERT INTO users (id, name, color, presence, signature) VALUES
  ('00000000-0000-0000-0000-000000000001', '我',     '#10b981', 'online', '高效沟通，快乐生活'),
  ('00000000-0000-0000-0000-000000000002', '林小满', '#f97316', 'online', '把日子过成诗'),
  ('00000000-0000-0000-0000-000000000003', '周哲',   '#0ea5e9', 'busy',   '在开会，急事电话'),
  ('00000000-0000-0000-0000-000000000004', '姚远',   '#22c55e', 'away',   '在路上'),
  ('00000000-0000-0000-0000-000000000005', '沈安',   '#a855f7', 'online', '设计改变世界'),
  ('00000000-0000-0000-0000-000000000006', '车黎',   '#64748b', 'offline','晚安世界')
ON CONFLICT (id) DO NOTHING;

INSERT INTO conversations (id, type, name, peer_id, pinned, muted, created_by) VALUES
  ('10000000-0000-0000-0000-000000000001', 'dm',    '林小满',     '00000000-0000-0000-0000-000000000002', true,  false, '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002', 'group', 'E聊产品组',  NULL,                                    true,  false, '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000003', 'dm',    '周哲',       '00000000-0000-0000-0000-000000000003', false, false, '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000004', 'dm',    '姚远',       '00000000-0000-0000-0000-000000000004', false, true,  '00000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO conversation_members (conversation_id, user_id) VALUES
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000005'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000004')
ON CONFLICT DO NOTHING;

INSERT INTO messages (conversation_id, sender_id, content, kind, file_name, read, created_at) VALUES
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', '新版聊天界面做好了吗？', 'text', NULL, true,  (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 18000000),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '正在收尾，今晚能提测～', 'text', NULL, true,  (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 17640000),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', '太好了，晚上一起吃饭庆祝', 'text', NULL, false, (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 1500000),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', '周会改到下午三点，会议室 B2', 'text', NULL, true, (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 10800000),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000005', '收到，我把设计稿同步上来', 'text', NULL, true,   (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 10080000),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000005', 'E聊3.0视觉规范.pdf', 'file', 'E聊3.0视觉规范.pdf', true, (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 9000000),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '好，我按新规范调整组件', 'text', NULL, true,      (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 3000000),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', '接口文档发我一份', 'text', NULL, true,            (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 72000000),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', '已发你邮箱，注意查收', 'text', NULL, true,        (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 68400000),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000004', '高铁晚点了，会议可能迟到十分钟', 'text', NULL, true, (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 28800000)
ON CONFLICT DO NOTHING;

INSERT INTO moments (id, author_id, content, images, created_at) VALUES
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', '今天的晚霞好美，随手拍了一张', ARRAY['晚霞','城市'], (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 5400000),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000005', '新版图标终于定稿，成就感拉满', ARRAY['设计稿'],       (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 21600000),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', '出差成都，火锅走起',           ARRAY['火锅','夜景','小吃'], (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 93600000)
ON CONFLICT (id) DO NOTHING;

INSERT INTO moment_likes (moment_id, user_id) VALUES
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005'),
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000006')
ON CONFLICT DO NOTHING;

INSERT INTO moment_comments (moment_id, author_id, text, created_at) VALUES
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', '羡慕了！我在加班',   (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 3600000),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', '帮我带包火锅底料', (EXTRACT(EPOCH FROM now())*1000)::BIGINT - 86400000)
ON CONFLICT DO NOTHING;

INSERT INTO friend_requests (from_id, to_id, status) VALUES
  ('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000001', 'pending')
ON CONFLICT (from_id, to_id) DO NOTHING;

COMMIT;

-- ============================================================================
-- 备注：切换到真实后端时的两处映射约定
-- 1) 前端 mock 用固定字符串 id（"me"、"u-ling"）。接 Neon 后由 auth 中间件把
--    JWT 里的 sub 注入为当前用户，repository 层做一次 id 映射即可，UI 无需改动。
-- 2) messages.read 目前沿用布尔列以匹配现有 UI；若改用 conversation_members
--    .last_read_at 派生未读数，把 markRead() 改为 UPDATE last_read_at，
--    unreadCountOf() 改为按游标统计。
-- ============================================================================
