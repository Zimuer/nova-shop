-- =============================================================================
-- Nova 数字商城 · 用户体系 + 支付配置 迁移脚本
-- -----------------------------------------------------------------------------
-- 幂等：可重复执行（IF NOT EXISTS / ON CONFLICT DO NOTHING）
-- 目标库：nova_shop（PostgreSQL 15+）
-- 说明：默认管理员账号由后端启动时自动创建（见 AuthDataInitializer），
--       密码经 BCrypt 编码，不在此文件写明文密码哈希。
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- ① 用户表：前台用户 + 后台管理员，共用一张表，role 区分
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  display_name  VARCHAR(100),
  role          VARCHAR(20) NOT NULL DEFAULT 'USER',   -- USER / ADMIN
  status        VARCHAR(20) NOT NULL DEFAULT 'active', -- active / disabled
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_user_role   CHECK (role IN ('USER','ADMIN')),
  CONSTRAINT chk_user_status CHECK (status IN ('active','disabled'))
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
COMMENT ON TABLE users IS '用户表：前台 USER / 后台 ADMIN，密码 BCrypt 存储';
COMMENT ON COLUMN users.role IS 'USER=前台用户，ADMIN=后台管理员';
COMMENT ON COLUMN users.status IS 'disabled 用户登录被拒，已签发 JWT 需等过期或主动吊销';

-- -----------------------------------------------------------------------------
-- ② 订单关联用户（可为空：兼容免登录下单的历史订单）
-- -----------------------------------------------------------------------------
ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users(id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
COMMENT ON COLUMN orders.user_id IS '登录用户下单时关联；免登录下单为 NULL';

-- -----------------------------------------------------------------------------
-- ③ 支付单增强：保存网关返回的支付参数（二维码/跳转链接/地址）
-- -----------------------------------------------------------------------------
ALTER TABLE payments ADD COLUMN IF NOT EXISTS pay_params_json JSONB;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS gateway_txid VARCHAR(120);
COMMENT ON COLUMN payments.pay_params_json IS '支付网关 createPayment 返回的参数：qr_code_url / checkout_url / address 等';

-- -----------------------------------------------------------------------------
-- ④ 支付渠道配置：method → 模式(mock/sandbox/live) + 参数（密钥走环境变量，不落库）
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_configs (
  method       VARCHAR(30) PRIMARY KEY,             -- alipay / wechat / usdt_trc20 ...
  enabled      BOOLEAN NOT NULL DEFAULT true,
  mode         VARCHAR(20) NOT NULL DEFAULT 'mock', -- mock / sandbox / live
  display_name VARCHAR(100),
  config_json  JSONB NOT NULL DEFAULT '{}'::jsonb,  -- 非敏感参数（沙箱开关、超时等）
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_paycfg_mode CHECK (mode IN ('mock','sandbox','live'))
);

INSERT INTO payment_configs (method, enabled, mode, display_name) VALUES
  ('alipay',    true, 'mock', '支付宝'),
  ('wechat',    true, 'mock', '微信支付'),
  ('usdt_trc20',true, 'mock', 'USDT (TRC20)')
ON CONFLICT (method) DO NOTHING;

COMMENT ON TABLE payment_configs IS '支付渠道开关与模式；密钥类敏感参数通过环境变量注入，不写入数据库';

COMMIT;
