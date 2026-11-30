-- =============================================================================
-- Nova 数字商城 · 数据库建表脚本
-- -----------------------------------------------------------------------------
-- 设计来源：docs/05-tokyo112站点技术分析与购买流程.md §8.2 数据模型最小集
-- 目标数据库：PostgreSQL 15+（如改用 MySQL 8，见文件末尾的适配说明）
--
-- 五条地基规则（文档 §8.3，缺一条就会出事故）：
--   1. 金额一律整数分（BIGINT，字段名 *_minor），禁止用浮点存钱
--   2. 报价版本号 version：改价 +1，下单时校验，防「看到旧价下单」
--   3. 订单快照：下单时把商品/方案/价格冻结进订单，改价不影响历史订单
--   4. 回调验签 + 幂等 + 金额核对：回调会重复投递，不幂等就重复发卡
--   5. 库存原子扣减：卡密池并发取卡必须加锁，否则超卖
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- ⓪ 用户域：前台用户 + 后台管理员（role 区分，密码 BCrypt）
-- -----------------------------------------------------------------------------

CREATE TABLE users (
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

CREATE INDEX idx_users_role ON users(role);
COMMENT ON TABLE users IS '用户表：前台 USER / 后台 ADMIN，密码 BCrypt 存储。默认管理员由后端启动时创建';

-- -----------------------------------------------------------------------------
-- ① 商品域：分类 → 商品 → 方案 → 报价（三层分离，改价不动商品）
-- -----------------------------------------------------------------------------

CREATE TABLE categories (
  id          VARCHAR(40) PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  name_en     VARCHAR(100),
  description TEXT,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE categories IS '商品分类，如软件授权/数字内容/人工服务';

CREATE TABLE products (
  id           VARCHAR(60) PRIMARY KEY,
  category_id  VARCHAR(40) NOT NULL REFERENCES categories(id),
  name         VARCHAR(200) NOT NULL,
  name_en      VARCHAR(200),
  sku          VARCHAR(80) NOT NULL UNIQUE,      -- 内部对账用
  slug         VARCHAR(120) NOT NULL UNIQUE,     -- URL 友好标识
  kind         VARCHAR(30) NOT NULL,             -- license / content / service / subscription
  description  TEXT,
  status       VARCHAR(20) NOT NULL DEFAULT 'active', -- active / archived
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_category ON products(category_id);

CREATE TABLE plans (
  id              VARCHAR(60) PRIMARY KEY,
  product_id      VARCHAR(60) NOT NULL REFERENCES products(id),
  name            VARCHAR(200) NOT NULL,
  slug            VARCHAR(120) NOT NULL UNIQUE,
  duration_value  INT NOT NULL DEFAULT 0,
  duration_unit   VARCHAR(20) NOT NULL DEFAULT 'month', -- month / year / lifetime / time
  region          VARCHAR(20),
  specs_json      JSONB NOT NULL DEFAULT '[]'::jsonb,   -- 二维数组 [[标签,值],...]，前端零逻辑渲染
  includes_json   JSONB NOT NULL DEFAULT '[]'::jsonb,
  buyer_requirements     TEXT,
  buyer_requirements_en  TEXT,
  after_sales_days       INT NOT NULL DEFAULT 0,
  after_sales_terms      TEXT,
  after_sales_terms_en   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_plans_product ON plans(product_id);

CREATE TABLE offers (
  id                 VARCHAR(60) PRIMARY KEY,      -- off_xxx，报价单主键（不是商品主键）
  product_id         VARCHAR(60) NOT NULL REFERENCES products(id),
  plan_id            VARCHAR(60) NOT NULL REFERENCES plans(id),
  category_id        VARCHAR(40) NOT NULL REFERENCES categories(id),
  flow               VARCHAR(30) NOT NULL DEFAULT 'standard', -- standard / activation
  delivery_method    VARCHAR(40) NOT NULL,         -- redeem_code / download_link / own_account / manual
  delivery_mode      VARCHAR(20) NOT NULL,         -- voucher / stock / manual
  list_price_minor   BIGINT NOT NULL,              -- 整数分：29900 = ¥299.00
  price_minor        BIGINT NOT NULL,
  currency           CHAR(3) NOT NULL DEFAULT 'CNY',
  price_tier         VARCHAR(20) NOT NULL DEFAULT 'standard',
  max_quantity       INT NOT NULL DEFAULT 1,
  orderable          BOOLEAN NOT NULL DEFAULT true,
  unavailable_reason TEXT,
  sold_count         INT NOT NULL DEFAULT 0,
  badge              VARCHAR(100),
  featured           BOOLEAN NOT NULL DEFAULT false,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_offer_price CHECK (price_minor >= 0 AND list_price_minor >= 0),
  CONSTRAINT chk_offer_mode CHECK (delivery_mode IN ('voucher', 'stock', 'activation', 'manual'))
);

CREATE INDEX idx_offers_plan ON offers(plan_id);
CREATE INDEX idx_offers_category ON offers(category_id);
CREATE INDEX idx_offers_orderable ON offers(orderable) WHERE orderable = true;

-- 支付渠道报价：同一商品，不同渠道不同价格与币种
CREATE TABLE payment_options (
  id                 BIGSERIAL PRIMARY KEY,
  offer_id           VARCHAR(60) NOT NULL REFERENCES offers(id),
  method             VARCHAR(30) NOT NULL,         -- alipay / wechat / usdt_trc20 / usdt_bep20
  price_minor        BIGINT NOT NULL,              -- 该渠道售价（整数分）
  list_price_minor   BIGINT NOT NULL,
  usdt_minor         BIGINT,                       -- USDT 独立计价
  usdt_fee_minor     BIGINT,                       -- 手续费单列
  activation_region  CHAR(2),                      -- 地区标记（如 PH）
  version            INT NOT NULL DEFAULT 1,       -- ★ 报价版本号，改价 +1
  orderable          BOOLEAN NOT NULL DEFAULT true,
  unavailable_reason TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_offer_method UNIQUE (offer_id, method),
  CONSTRAINT chk_po_price CHECK (price_minor >= 0)
);

CREATE INDEX idx_po_offer ON payment_options(offer_id);

COMMENT ON COLUMN payment_options.version IS '改价时 +1；下单时前端带回所见版本，与当前不一致则拒绝并提示刷新';

-- -----------------------------------------------------------------------------
-- ② 订单域：双状态机 + 订单快照 + 免登录访问凭据
-- -----------------------------------------------------------------------------

CREATE TABLE orders (
  id                    BIGSERIAL PRIMARY KEY,
  order_no              VARCHAR(40) NOT NULL UNIQUE,
  contact_email         VARCHAR(255) NOT NULL,
  user_id               BIGINT REFERENCES users(id),  -- 登录用户下单关联；免登录为 NULL
  total_amount_minor    BIGINT NOT NULL,           -- 整数分
  currency              CHAR(3) NOT NULL DEFAULT 'CNY',

  -- ★ 快照：商品改价/改名不影响历史订单
  product_snapshot_json   JSONB NOT NULL,
  price_snapshot_json     JSONB NOT NULL,          -- 含 offer_version

  -- ★ 两套独立状态机：付了钱 ≠ 交付成功
  order_status          VARCHAR(30) NOT NULL DEFAULT 'created', -- created/pending_payment/paid/refunding/refunded/closed/cancelled
  delivery_status       VARCHAR(30) NOT NULL DEFAULT 'pending', -- pending/processing/succeeded/failed

  access_token_hash     CHAR(64),                  -- ★ 只存 hash，明文只在 capability URL 中出现一次
  token_expires_at      TIMESTAMPTZ,
  expires_at            TIMESTAMPTZ,               -- 支付超时时间
  paid_at               TIMESTAMPTZ,
  delivered_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_order_amount CHECK (total_amount_minor >= 0)
);

CREATE INDEX idx_orders_email ON orders(contact_email);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(order_status);
CREATE INDEX idx_orders_created ON orders(created_at DESC);

COMMENT ON COLUMN orders.access_token_hash IS 'secrets.token_urlsafe(32) 的 SHA-256。订单链接 /orders/{no}?t={token} 即完整操作凭据，不得写日志/Referer';
COMMENT ON COLUMN orders.order_status IS '支付域状态，与 delivery_status 独立';
COMMENT ON COLUMN orders.delivery_status IS '交付域状态，与 order_status 独立';

CREATE TABLE order_items (
  id                 BIGSERIAL PRIMARY KEY,
  order_id           BIGINT NOT NULL REFERENCES orders(id),
  offer_id           VARCHAR(60),                 -- 可为空：商品下架后仍保留订单
  product_snapshot   JSONB NOT NULL,
  plan_snapshot      JSONB NOT NULL,
  method             VARCHAR(30) NOT NULL,
  unit_price_minor   BIGINT NOT NULL,
  offer_version      INT NOT NULL,
  quantity           INT NOT NULL DEFAULT 1,
  total_minor        BIGINT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_order_items_order ON order_items(order_id);

-- 状态流水：全链路可追溯
CREATE TABLE order_status_logs (
  id          BIGSERIAL PRIMARY KEY,
  order_id    BIGINT NOT NULL REFERENCES orders(id),
  from_status VARCHAR(30),
  to_status   VARCHAR(30) NOT NULL,
  domain      VARCHAR(20) NOT NULL,               -- order / delivery
  operator    VARCHAR(50) NOT NULL DEFAULT 'system',
  note        TEXT,
  request_id  VARCHAR(30),                        -- 与统一信封的 request_id 对齐
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_logs_order ON order_status_logs(order_id, created_at);

-- -----------------------------------------------------------------------------
-- ③ 支付域：回调原始报文必存 + 幂等
-- -----------------------------------------------------------------------------

CREATE TABLE payments (
  id                 BIGSERIAL PRIMARY KEY,
  order_id           BIGINT NOT NULL REFERENCES orders(id),
  method             VARCHAR(30) NOT NULL,
  amount_minor       BIGINT NOT NULL,
  currency           CHAR(3) NOT NULL DEFAULT 'CNY',
  status             VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending / succeeded / failed
  trade_no           VARCHAR(120),                 -- 渠道流水号
  qr_code_url        TEXT,
  pay_params_json    JSONB,                        -- 网关返回的支付参数（二维码/跳转链接）
  gateway_txid       VARCHAR(120),                 -- 网关侧交易号
  chain_address      VARCHAR(120),                 -- USDT 收款地址
  chain_txid         VARCHAR(120),                 -- 链上交易哈希
  confirmations      INT NOT NULL DEFAULT 0,
  expire_at          TIMESTAMPTZ,
  paid_at            TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_payment_trade UNIQUE (method, trade_no)
);

CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_chain ON payments(method, chain_address);

-- 支付渠道配置：模式(mock/sandbox/live)，敏感密钥通过环境变量注入不落库
CREATE TABLE payment_configs (
  method       VARCHAR(30) PRIMARY KEY,
  enabled      BOOLEAN NOT NULL DEFAULT true,
  mode         VARCHAR(20) NOT NULL DEFAULT 'mock',
  display_name VARCHAR(100),
  config_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_paycfg_mode CHECK (mode IN ('mock','sandbox','live'))
);

INSERT INTO payment_configs (method, enabled, mode, display_name) VALUES
  ('alipay', true, 'mock', '支付宝'),
  ('wechat', true, 'mock', '微信支付'),
  ('usdt_trc20', true, 'mock', 'USDT (TRC20)');

CREATE TABLE payment_callbacks (
  id             BIGSERIAL PRIMARY KEY,
  method         VARCHAR(30) NOT NULL,
  raw_body       TEXT NOT NULL,                    -- ★ 原始报文必存，争议时唯一凭据
  signature      TEXT,
  verified       BOOLEAN NOT NULL DEFAULT false,   -- ★ 验签结果
  idempotency_key VARCHAR(120) NOT NULL UNIQUE,    -- ★ 幂等键，防重复发卡
  amount_check   BOOLEAN NOT NULL DEFAULT false,   -- ★ 金额核对结果
  process_status VARCHAR(20) NOT NULL DEFAULT 'received', -- received/processed/ignored/failed
  error_message  TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_callbacks_method ON payment_callbacks(method, created_at DESC);

COMMENT ON TABLE payment_callbacks IS '回调原始报文 + 验签 + 幂等 + 金额核对，四步缺一不可（文档 §8.3 第 4 条）';

-- -----------------------------------------------------------------------------
-- ④ 交付域：卡密池原子扣减 + 交付记录 + 人工工单
-- -----------------------------------------------------------------------------

CREATE TABLE redeem_codes (
  id          BIGSERIAL PRIMARY KEY,
  offer_id    VARCHAR(60) NOT NULL REFERENCES offers(id),
  code        TEXT NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'available', -- available / locked / used
  order_id    BIGINT REFERENCES orders(id),
  locked_at   TIMESTAMPTZ,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_code UNIQUE (offer_id, code)
);

CREATE INDEX idx_codes_available ON redeem_codes(offer_id, status) WHERE status = 'available';
CREATE INDEX idx_codes_order ON redeem_codes(order_id);

COMMENT ON TABLE redeem_codes IS '并发取卡必须用 SELECT ... FOR UPDATE SKIP LOCKED 或 Redis 原子 DECR，否则超卖（文档 §8.3 第 5 条）';

CREATE TABLE deliveries (
  id              BIGSERIAL PRIMARY KEY,
  order_id        BIGINT NOT NULL REFERENCES orders(id),
  delivery_mode   VARCHAR(20) NOT NULL,
  delivery_method VARCHAR(40) NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
  payload_json    JSONB NOT NULL DEFAULT '{}'::jsonb, -- 卡密 / 下载链接 / 开通结果
  retry_count     INT NOT NULL DEFAULT 0,
  last_error      TEXT,
  delivered_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_deliveries_order ON deliveries(order_id);

CREATE TABLE tickets (
  id          BIGSERIAL PRIMARY KEY,
  order_id    BIGINT NOT NULL REFERENCES orders(id),
  contact     VARCHAR(200) NOT NULL,
  requirement TEXT NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'open', -- open / processing / done / cancelled
  assignee    VARCHAR(100),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tickets_order ON tickets(order_id);

-- -----------------------------------------------------------------------------
-- ⑤ 内容域：数据驱动的 SEO 文章（文档 §3.2：33 篇 /help/*）
-- -----------------------------------------------------------------------------

CREATE TABLE articles (
  id           BIGSERIAL PRIMARY KEY,
  slug         VARCHAR(120) NOT NULL UNIQUE,
  category     VARCHAR(40) NOT NULL,
  title        VARCHAR(200) NOT NULL,
  title_en     VARCHAR(200),
  summary      TEXT,
  content_md   TEXT NOT NULL,
  published    BOOLEAN NOT NULL DEFAULT true,
  sort_order   INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()   -- 逐篇更新，避免 lastmod 全相同
);

CREATE INDEX idx_articles_category ON articles(category, published);

-- -----------------------------------------------------------------------------
-- ⑥ 演示视图：对齐 GET /api/v1/offers 的响应形态
-- -----------------------------------------------------------------------------

CREATE VIEW v_offers AS
SELECT
  o.id,
  to_jsonb(p)  AS product,
  to_jsonb(pl) AS plan,
  to_jsonb(c)  AS category,
  o.flow, o.delivery_method, o.delivery_mode,
  o.list_price_minor, o.price_minor, o.currency, o.price_tier,
  o.max_quantity, o.orderable, o.unavailable_reason,
  o.sold_count, o.badge, o.featured,
  (SELECT jsonb_agg(
     jsonb_build_object(
       'method', po.method,
       'price_minor', po.price_minor,
       'list_price_minor', po.list_price_minor,
       'usdt_minor', po.usdt_minor,
       'activation_region', po.activation_region,
       'offer_version', po.version,
       'orderable', po.orderable
     ) ORDER BY po.id
   ) FROM payment_options po WHERE po.offer_id = o.id AND po.orderable = true
  ) AS payment_options,
  o.updated_at
FROM offers o
JOIN products p   ON p.id = o.product_id
JOIN plans pl     ON pl.id = o.plan_id
JOIN categories c ON c.id = o.category_id
WHERE o.orderable = true;

COMMIT;

-- =============================================================================
-- MySQL 8 适配说明（如后端最终选 MySQL）
--   1. TIMESTAMPTZ        -> DATETIME(6)，默认 CURRENT_TIMESTAMP(6)
--   2. JSONB              -> JSON；'[]'::jsonb -> CAST('[]' AS JSON)
--   3. BIGSERIAL PRIMARY KEY -> BIGINT AUTO_INCREMENT PRIMARY KEY
--   4. CHAR(64) / CHAR(3) -> CHAR(64) / CHAR(3)（保持）
--   5. CREATE INDEX ... WHERE（部分索引）-> MySQL 不支持，改为普通索引
--   6. jsonb_agg / jsonb_build_object -> JSON_ARRAYAGG / JSON_OBJECT
--   7. COMMENT ON ...     -> 建表时内联 COMMENT '...'
--   8. SELECT ... FOR UPDATE SKIP LOCKED -> MySQL 8 已支持，可原样使用
-- =============================================================================
