-- 工单回复：管理端客服回复，用户查询工单时同步展示
CREATE TABLE IF NOT EXISTS ticket_replies (
  id         BIGSERIAL PRIMARY KEY,
  ticket_id  BIGINT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author     VARCHAR(100) NOT NULL DEFAULT '管理员',
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE ticket_replies ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'admin';

CREATE INDEX IF NOT EXISTS idx_ticket_replies_ticket ON ticket_replies(ticket_id, id);

-- 用户最近查看时间：用于计算「我的工单」未读客服回复角标
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS user_last_viewed_at TIMESTAMPTZ;
