-- =============================================================================
-- Nova 数字商城 · YY9 功能迁移脚本
-- -----------------------------------------------------------------------------
-- 内容：商品规格 / 优惠券 / 教程 / 公告 / 图片验证码 / 密码重置 / 工单附件
--       + 清理 USDT 支付渠道 + 为现有报价补充规格种子
-- 目标库：nova_shop（PostgreSQL 15+）
-- 幂等：CREATE TABLE IF NOT EXISTS / ON CONFLICT DO NOTHING /
--       WHERE NOT EXISTS，可重复执行，不产生重复数据或报错。
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- ① 商品规格表 offer_variants（同一报价下的多规格，如地区/渠道/版本）
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS offer_variants (
  id                BIGSERIAL PRIMARY KEY,
  offer_id          VARCHAR(60) NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  name              VARCHAR(120) NOT NULL,            -- 如 菲区官方卡充 / 苹果官方充值
  sku               VARCHAR(80),
  price_minor       BIGINT NOT NULL,                  -- 整数分：14500 = ¥145.00
  list_price_minor  BIGINT NOT NULL,                  -- 划线价（整数分）
  stock_status      VARCHAR(20) NOT NULL DEFAULT 'in_stock', -- in_stock / low_stock / out_of_stock
  stock_qty         INT NOT NULL DEFAULT 0,
  orderable         BOOLEAN NOT NULL DEFAULT true,
  attributes_json   JSONB NOT NULL DEFAULT '{}'::jsonb,      -- 如 {"region":"菲律宾","channel":"official"}
  version           INT NOT NULL DEFAULT 1,
  sort_order        INT NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_variant_offer_name UNIQUE (offer_id, name),
  CONSTRAINT chk_variant_stock CHECK (stock_status IN ('in_stock', 'low_stock', 'out_of_stock'))
);

CREATE INDEX IF NOT EXISTS idx_variant_offer ON offer_variants(offer_id);

COMMENT ON TABLE offer_variants IS '商品规格：无规格时前端回退到 payment_options 价格';
COMMENT ON COLUMN offer_variants.attributes_json IS '规格属性，如 {"region":"菲律宾","channel":"official"}';

-- -----------------------------------------------------------------------------
-- ② 优惠券：coupons（券定义） + user_coupons（用户持有）
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coupons (
  id                  BIGSERIAL PRIMARY KEY,
  code                VARCHAR(40) NOT NULL UNIQUE,    -- 券码，如 NEW50
  title               VARCHAR(120),
  type                VARCHAR(20) NOT NULL,           -- fixed 固定减免 / percent 百分比
  amount_minor        BIGINT,                          -- fixed：减免分；percent：百分比整数（5=5%）
  max_discount_minor  BIGINT,                          -- percent 折扣封顶（分）
  min_spend_minor     BIGINT NOT NULL DEFAULT 0,       -- 使用门槛（分）
  valid_from          TIMESTAMPTZ,
  valid_until         TIMESTAMPTZ,
  total_limit         INT DEFAULT -1,                  -- -1 表示不限总量
  used_count          INT DEFAULT 0,
  per_user_limit      INT DEFAULT 1,
  scope_offer_id      VARCHAR(60) REFERENCES offers(id),
  enabled             BOOLEAN DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_coupon_type CHECK (type IN ('fixed', 'percent'))
);

CREATE TABLE IF NOT EXISTS user_coupons (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  coupon_id  BIGINT NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  status     VARCHAR(20) NOT NULL DEFAULT 'unused',    -- unused / used / expired / disabled
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at    TIMESTAMPTZ,
  order_id   BIGINT REFERENCES orders(id),
  UNIQUE (user_id, coupon_id),
  CONSTRAINT chk_user_coupon_status CHECK (status IN ('unused', 'used', 'expired', 'disabled'))
);

CREATE INDEX IF NOT EXISTS idx_user_coupons_user ON user_coupons(user_id);

COMMENT ON TABLE user_coupons IS '用户持有的优惠券；注册时由后端自动发放新人券';

-- 种子券：NEW50 满 50 减 5；NEW100 满 100 减 10（有效期 7 天）
INSERT INTO coupons (code, title, type, amount_minor, min_spend_minor,
                     valid_from, valid_until, enabled)
VALUES
  ('NEW50',  '满50减5新人券',  'fixed', 500,  5000,  now(), now() + INTERVAL '7 days', true),
  ('NEW100', '满100减10新人券', 'fixed', 1000, 10000, now(), now() + INTERVAL '7 days', true)
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- ③ 教程表 tutorials（steps_json 数组元素：{title, body, image_url}）
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tutorials (
  id          BIGSERIAL PRIMARY KEY,
  slug        VARCHAR(120) NOT NULL UNIQUE,
  category    VARCHAR(60) NOT NULL,
  title       VARCHAR(200),
  summary     TEXT,
  cover_url   VARCHAR(300),
  steps_json  JSONB NOT NULL DEFAULT '[]'::jsonb,
  published   BOOLEAN DEFAULT true,
  sort_order  INT DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON COLUMN tutorials.steps_json IS '教程步骤数组，元素 {title, body, image_url}，图片由前端放置于 /tutorials/*.svg';

INSERT INTO tutorials (slug, category, title, summary, steps_json, sort_order) VALUES
  ('codex-login', 'client', 'Codex 桌面版登录教程',
   '手把手完成 Codex 桌面版的下载安装与账号登录。',
   '[
     {"title":"安装桌面版","body":"前往官网下载 Codex 桌面版，按提示完成安装后启动应用。","image_url":"/tutorials/step-1.svg"},
     {"title":"获取登录凭据","body":"在商城订单详情中复制已购买的账号与授权信息。","image_url":"/tutorials/step-2.svg"},
     {"title":"完成登录","body":"在登录页填入账号与授权信息，确认后即可正常使用。","image_url":"/tutorials/step-3.svg"}
   ]'::jsonb,
   1),
  ('gpt-2fa', 'account', 'GPT 账号修改 2FA 教程',
   '指导如何关闭旧的两步验证并绑定新的验证方式。',
   '[
     {"title":"进入安全设置","body":"登录后打开账户安全页面，找到两步验证（2FA）选项。","image_url":"/tutorials/step-1.svg"},
     {"title":"关闭旧 2FA","body":"按提示验证当前身份，关闭原有的两步验证绑定。","image_url":"/tutorials/step-2.svg"},
     {"title":"绑定新 2FA","body":"使用验证器扫描二维码并输入验证码，完成新 2FA 绑定。","image_url":"/tutorials/step-3.svg"}
   ]'::jsonb,
   2),
  ('gpt-password', 'account', 'GPT 账号修改密码教程',
   '说明如何安全地修改 GPT 账号登录密码。',
   '[
     {"title":"打开修改页","body":"登录后进入账户安全页面，选择修改密码。","image_url":"/tutorials/step-1.svg"},
     {"title":"填写新旧密码","body":"输入当前密码与两次一致的新密码，建议使用强密码。","image_url":"/tutorials/step-2.svg"},
     {"title":"保存并验证","body":"提交后使用新密码重新登录，确认修改已生效。","image_url":"/tutorials/step-3.svg"}
   ]'::jsonb,
   3),
  ('card-activation', 'activation', '自助卡密领取与激活教程',
   '讲解如何在订单中领取卡密并完成自助激活。',
   '[
     {"title":"查看订单卡密","body":"在订单详情页找到已交付的卡密信息。","image_url":"/tutorials/step-1.svg"},
     {"title":"复制卡密","body":"点击复制卡密，注意核对是否完整、无多余空格。","image_url":"/tutorials/step-2.svg"},
     {"title":"完成激活","body":"前往激活页面粘贴卡密并提交，按提示完成开通。","image_url":"/tutorials/step-3.svg"}
   ]'::jsonb,
   4)
ON CONFLICT (slug) DO NOTHING;

-- -----------------------------------------------------------------------------
-- ④ 公告表 announcements
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcements (
  id            BIGSERIAL PRIMARY KEY,
  title         VARCHAR(200) NOT NULL,
  content       TEXT NOT NULL,
  pinned        BOOLEAN DEFAULT false,                -- 置顶
  published     BOOLEAN DEFAULT true,
  published_at  TIMESTAMPTZ DEFAULT now(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 公告表无唯一键，使用 WHERE NOT EXISTS 保证幂等
INSERT INTO announcements (title, content, pinned, published)
SELECT '欢迎使用 Nova 数字商城',
       '欢迎来到 Nova 数字商城！在这里你可以自助完成选购、支付与交付。如有疑问，请查阅帮助教程或提交工单。',
       true, true
WHERE NOT EXISTS (SELECT 1 FROM announcements WHERE title = '欢迎使用 Nova 数字商城');

INSERT INTO announcements (title, content, pinned, published)
SELECT '关于支付渠道调整的说明',
       '为提供更稳定的服务，本商城现已关闭 USDT 支付，仅保留支付宝与微信支付。感谢你的理解与支持。',
       false, true
WHERE NOT EXISTS (SELECT 1 FROM announcements WHERE title = '关于支付渠道调整的说明');

-- -----------------------------------------------------------------------------
-- ⑤ 图片验证码表 captcha_codes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS captcha_codes (
  id          VARCHAR(40) PRIMARY KEY,
  code        VARCHAR(10) NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- ⑥ 密码重置表 password_resets
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS password_resets (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       VARCHAR(100) NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- ⑦ 工单附件表 ticket_attachments（前台工单上传）
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ticket_attachments (
  id         BIGSERIAL PRIMARY KEY,
  ticket_id  BIGINT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  file_name  VARCHAR(200),
  file_url   VARCHAR(500),
  file_size  BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ticket_attachments_ticket ON ticket_attachments(ticket_id);

-- -----------------------------------------------------------------------------
-- ⑧ 清理 USDT：仅保留支付宝 / 微信（DELETE 本身幂等）
--    注意：删除 payment_options 会影响 offer_version 计算，属预期行为。
-- -----------------------------------------------------------------------------
DELETE FROM payment_configs   WHERE method LIKE 'usdt%';
DELETE FROM payment_options   WHERE method LIKE 'usdt%';

-- -----------------------------------------------------------------------------
-- ⑨ 现有报价补充规格种子（唯一键 offer_id+name；无规格时前端回退原价格）
-- -----------------------------------------------------------------------------
-- off_cloud-member-1y：5 个规格（price_minor 分；list_price 高 2000 分）
INSERT INTO offer_variants (offer_id, name, sku, price_minor, list_price_minor,
                            stock_status, attributes_json, sort_order) VALUES
  ('off_cloud-member-1y', '菲区官方卡充', 'CM-PH-OFFICIAL', 14500, 16500, 'in_stock',    '{"region":"菲律宾","channel":"official"}'::jsonb, 1),
  ('off_cloud-member-1y', '埃及官方卡充', 'CM-EG-OFFICIAL', 15200, 17200, 'in_stock',    '{"region":"埃及","channel":"official"}'::jsonb, 2),
  ('off_cloud-member-1y', '日区官方卡充', 'CM-JP-OFFICIAL', 15800, 17800, 'out_of_stock','{"region":"日本","channel":"official"}'::jsonb, 3),
  ('off_cloud-member-1y', '苹果官方充值', 'CM-APPLE-OFFICIAL', 15800, 17800, 'low_stock','{"channel":"apple"}'::jsonb, 4),
  ('off_cloud-member-1y', '美区官方卡充', 'CM-US-OFFICIAL', 18000, 20000, 'in_stock',    '{"region":"美国","channel":"official"}'::jsonb, 5)
ON CONFLICT (offer_id, name) DO NOTHING;

-- off_nova-pro-1y：3 个规格
INSERT INTO offer_variants (offer_id, name, sku, price_minor, list_price_minor,
                            stock_status, attributes_json, sort_order) VALUES
  ('off_nova-pro-1y', '个人版', 'NP-PERSONAL', 19900, 21900, 'in_stock', '{"edition":"personal"}'::jsonb, 1),
  ('off_nova-pro-1y', '团队版', 'NP-TEAM',     29900, 31900, 'in_stock', '{"edition":"team"}'::jsonb, 2),
  ('off_nova-pro-1y', '企业版', 'NP-ENTERPRISE',49900, 51900, 'in_stock', '{"edition":"enterprise"}'::jsonb, 3)
ON CONFLICT (offer_id, name) DO NOTHING;

COMMIT;

-- =============================================================================
-- 说明：本脚本为 YY9 新增功能的一次性迁移，创建 8 张业务表并写入 16 条种子数据
--       （2 券 + 4 教程 + 2 公告 + 8 规格），同时清理 USDT 渠道。
--       全程使用幂等写法：CREATE TABLE IF NOT EXISTS、ON CONFLICT DO NOTHING、
--       WHERE NOT EXISTS 与幂等的 DELETE，可安全重复执行。
--       新增表均不影响 v_offers 视图，无需重建。
-- =============================================================================
