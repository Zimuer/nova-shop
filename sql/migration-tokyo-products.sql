-- =============================================================================
-- 将商城商品整体替换为 tokyo112.com/offers 的商品清单
-- 价格单位：整数分（19900 = ¥199.00）
-- 图片放在前台 public/products/，URL 形如 /products/xxx.png
-- 旧商品不删除（避免历史订单外键断裂），统一置为不可购
-- =============================================================================

BEGIN;

-- 1. 商品表增加图片字段
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(300);

-- 2. 旧商品全部下架（保留数据）
UPDATE offers SET orderable = false,
  unavailable_reason = COALESCE(unavailable_reason, '商品已更新，请在最新商品列表下单')
WHERE orderable = true AND id NOT LIKE 'off_tk-%';

-- 3. 新增 tokyo 分类（若不存在）
INSERT INTO categories (id, name, name_en, description, sort_order) VALUES
  ('chatgpt', 'ChatGPT', 'ChatGPT', 'ChatGPT 订阅与自有账号开通', 10),
  ('codex',   'Codex额度', 'Codex Credits', 'Codex 账号额度充值', 20),
  ('muse',    'Muse账号', 'Muse Account', 'Muse 成品账号', 30),
  ('agent',   '招收代理', 'Partner', '渠道代理合作', 40),
  ('test',    '测试', 'Test', '测试与改价专用', 50)
ON CONFLICT (id) DO NOTHING;

-- 4. 插入商品 products（12 个）
INSERT INTO products (id, category_id, name, name_en, sku, slug, kind, description, image_url) VALUES
  ('tk-chatgpt-go',   'chatgpt', 'ChatGPT Go',       'ChatGPT Go',       'TK-GO',       'tk-chatgpt-go',       'subscription', '一个月 自有账号开通', '/products/chatgpt-go.png'),
  ('tk-chatgpt-plus', 'chatgpt', 'ChatGPT Plus',     'ChatGPT Plus',     'TK-PLUS',     'tk-chatgpt-plus',     'subscription', '一个月 自有账号开通', '/products/chatgpt-plus.png'),
  ('tk-pro-10x',      'chatgpt', 'ChatGPT Pro 10x',  'ChatGPT Pro 10x',  'TK-PRO-10X',  'tk-chatgpt-pro-10x',  'subscription', '一个月 自有账号开通', '/products/chatgpt-pro-10x.png'),
  ('tk-pro-20x',      'chatgpt', 'ChatGPT Pro 20x',  'ChatGPT Pro 20x',  'TK-PRO-20X',  'tk-chatgpt-pro-20x',  'subscription', '一个月 自有账号开通', '/products/chatgpt-pro-20x.png'),
  ('tk-pro-50x',      'chatgpt', 'ChatGPT Pro 50x',  'ChatGPT Pro 50x',  'TK-PRO-50X',  'tk-chatgpt-pro-50x',  'subscription', '一个月 自有账号开通', '/products/chatgpt-pro-50x.png'),
  ('tk-muse-1b',      'muse',    'Muse-1B',          'Muse-1B',          'TK-MUSE-1B',  'tk-muse-1b',          'subscription', '已过卡验证，保首登', '/products/muse-1b.png'),
  ('tk-codex-250',    'codex',   '250额度',           'Codex 250 Credits','TK-CDX-250',  'tk-codex-250',        'subscription', '账号额度充值', '/products/codex-250.png'),
  ('tk-codex-500',    'codex',   '500额度',           'Codex 500 Credits','TK-CDX-500',  'tk-codex-500',        'subscription', '账号额度充值', '/products/codex-500.png'),
  ('tk-codex-2500',   'codex',   '2500额度',          'Codex 2500 Credits','TK-CDX-2500','tk-codex-2500',       'subscription', '账号额度充值', '/products/codex-2500.png'),
  ('tk-upgrade',      'chatgpt', '升级套餐专拍',       'Upgrade Plan',     'TK-UPGRADE',  'tk-upgrade',          'service',      '升级套餐先联系客服确认价格', '/products/upgrade.png'),
  ('tk-agent',        'agent',   '招收代理-联系客服',   'Partner Wanted',   'TK-AGENT',    'tk-partner',       'service',      '低价拿货，联系客服即可', '/products/partner.png'),
  ('tk-custom-price', 'test',    '改价专用',           'Custom Price',     'TK-CUSTOM',   'tk-custom-price',  'service',      '改价专用，勿乱拍', '/products/custom-price.png')
ON CONFLICT (id) DO NOTHING;

-- 5. 插入 plans（每个商品一个 1 个月 / 1 份规格）
INSERT INTO plans (id, product_id, name, slug, duration_value, duration_unit, specs_json, includes_json,
                   buyer_requirements, after_sales_days, after_sales_terms) VALUES
  ('pln_tk-go',        'tk-chatgpt-go',   '一个月', 'tk-go',        1, 'month', '[["周期","1 个月"],["交付","自有账号开通"]]'::jsonb, '["原号直充"]'::jsonb, '付款后交一次 Session，自动开通。', 30, '全流程自助充值 2-5 分钟完成，质保 30 天订阅。'),
  ('pln_tk-plus',      'tk-chatgpt-plus', '一个月', 'tk-plus',      1, 'month', '[["周期","1 个月"],["交付","自有账号开通"]]'::jsonb, '["原号直充"]'::jsonb, '付款后交一次 Session，自动开通。', 30, '全流程自助充值 2-5 分钟完成，质保 30 天订阅。'),
  ('pln_tk-pro-10x',   'tk-pro-10x',      '一个月', 'tk-pro-10x',   1, 'month', '[["周期","1 个月"],["额度","10x"]]'::jsonb,     '["自有账号开通"]'::jsonb, '购买前核对商品规格、账号条件和可用额度。', 30, '质保 30 天订阅。'),
  ('pln_tk-pro-20x',   'tk-pro-20x',      '一个月', 'tk-pro-20x',   1, 'month', '[["周期","1 个月"],["额度","20x"]]'::jsonb,     '["自有账号开通"]'::jsonb, '面向高频使用者，下单前核对账号条件与具体规格。', 30, '质保 30 天订阅。'),
  ('pln_tk-pro-50x',   'tk-pro-50x',      '一个月', 'tk-pro-50x',   1, 'month', '[["周期","1 个月"],["额度","50x"]]'::jsonb,     '["自有账号开通"]'::jsonb, '高用量报价，下单前请联系客服确认规格与交付时间。', 30, '质保 30 天订阅。'),
  ('pln_tk-muse',      'tk-muse-1b',      '1 份',   'tk-muse',      1, 'time',  '[["类型","成品账号"],["验证","已过卡验证"]]'::jsonb, '["保首登"]'::jsonb, '交付格式：email----password----client_id----refresh_token', 0, '质保首登，其余不包。'),
  ('pln_tk-codex-250', 'tk-codex-250',    '1 份',   'tk-codex-250', 1, 'time',  '[["额度","250"]]'::jsonb,                         '["自动交付"]'::jsonb, '账号额度充值。', 0, '额度到账后不支持退款。'),
  ('pln_tk-codex-500', 'tk-codex-500',    '1 份',   'tk-codex-500', 1, 'time',  '[["额度","500"]]'::jsonb,                         '["自动交付"]'::jsonb, '账号额度充值。', 0, '额度到账后不支持退款。'),
  ('pln_tk-codex-2500','tk-codex-2500',   '1 份',   'tk-codex-2500',1, 'time',  '[["额度","2500"]]'::jsonb,                        '["自动交付"]'::jsonb, '账号额度充值。', 0, '额度到账后不支持退款。'),
  ('pln_tk-upgrade',   'tk-upgrade',      '1 份',   'tk-upgrade',   1, 'time',  '[["类型","套餐升级"]]'::jsonb,                     '["人工开通"]'::jsonb, '低套餐升级高套餐，请提前联系客服确认价格。', 0, '人工服务，视情况协商。'),
  ('pln_tk-agent',     'tk-agent',        '1 份',   'tk-agent',     1, 'time',  '[["类型","代理合作"]]'::jsonb,                     '["人工交付"]'::jsonb, '低价拿货，联系客服即可。', 0, '人工服务，视情况协商。'),
  ('pln_tk-custom',    'tk-custom-price', '1 份',   'tk-custom',    1, 'time',  '[["类型","改价专用"]]'::jsonb,                     '["人工处理"]'::jsonb, '改价专用，勿乱拍。', 0, '改价专用，勿乱拍。')
ON CONFLICT (id) DO NOTHING;

-- 6. 插入 offers（价格对齐 tokyo112 展示价）
INSERT INTO offers (id, product_id, plan_id, category_id, flow, delivery_method, delivery_mode,
                    list_price_minor, price_minor, currency, price_tier, max_quantity,
                    orderable, sold_count, badge, featured) VALUES
  ('off_tk-go',        'tk-chatgpt-go',   'pln_tk-go',        'chatgpt', 'activation', 'own_account', 'activation', 3200,  3200,  'CNY', 'standard', 1, true, 36,  '热销',  false),
  ('off_tk-plus',      'tk-chatgpt-plus', 'pln_tk-plus',      'chatgpt', 'activation', 'own_account', 'activation', 12500, 12500, 'CNY', 'standard', 1, true, 495, '热销',  true),
  ('off_tk-pro-10x',   'tk-pro-10x',      'pln_tk-pro-10x',   'chatgpt', 'activation', 'own_account', 'activation', 66000, 66000, 'CNY', 'standard', 1, true, 99,  '',     false),
  ('off_tk-pro-20x',   'tk-pro-20x',      'pln_tk-pro-20x',   'chatgpt', 'activation', 'own_account', 'activation', 115000,115000,'CNY', 'standard', 1, true, 36,  '',     false),
  ('off_tk-pro-50x',   'tk-pro-50x',      'pln_tk-pro-50x',   'chatgpt', 'activation', 'own_account', 'activation', 330000,330000,'CNY', 'standard', 1, true, 14,  '',     false),
  ('off_tk-muse',      'tk-muse-1b',      'pln_tk-muse',      'muse',    'standard',  'stock',       'stock',      666,   666,   'CNY', 'standard', 1, true, 124, '已过卡验证', false),
  ('off_tk-codex-250', 'tk-codex-250',    'pln_tk-codex-250', 'codex',   'standard',  'stock',       'stock',      7600,  7600,  'CNY', 'standard', 1, true, 0,   '',     false),
  ('off_tk-codex-500', 'tk-codex-500',    'pln_tk-codex-500', 'codex',   'standard',  'stock',       'stock',      14800, 14800, 'CNY', 'standard', 1, true, 0,   '',     false),
  ('off_tk-codex-2500','tk-codex-2500',   'pln_tk-codex-2500','codex',   'standard',  'stock',       'stock',      60000, 60000, 'CNY', 'standard', 1, true, 0,   '',     false),
  ('off_tk-upgrade',   'tk-upgrade',      'pln_tk-upgrade',   'chatgpt', 'standard',  'manual',      'manual',     99900, 99900, 'CNY', 'standard', 1, true, 6,   '',     false),
  ('off_tk-agent',     'tk-agent',        'pln_tk-agent',     'agent',   'standard',  'manual',      'manual',     100,   100,   'CNY', 'standard', 1, true, 0,   '',     false),
  ('off_tk-custom',    'tk-custom-price', 'pln_tk-custom',    'test',    'standard',  'manual',      'manual',     15000, 15000, 'CNY', 'standard', 1, true, 0,   '',     false)
ON CONFLICT (id) DO NOTHING;

-- 7. 给每个 offer 建支付选项（支付宝/微信，报价版本 1）
INSERT INTO payment_options (offer_id, method, price_minor, list_price_minor, version, orderable)
SELECT o.id, m.method, o.price_minor, o.list_price_minor, 1, true
FROM offers o
CROSS JOIN (VALUES ('alipay'), ('wechat')) AS m(method)
WHERE o.id LIKE 'off_tk-%'
  AND NOT EXISTS (SELECT 1 FROM payment_options po WHERE po.offer_id = o.id AND po.method = m.method);

COMMIT;

-- 8. 视图 product 构造需显式带上 image_url（migration-tokyo-products 自带，避免顺序依赖）
DROP VIEW IF EXISTS v_offers;
CREATE VIEW v_offers AS
SELECT
  o.id, o.flow, o.delivery_method, o.delivery_mode,
  o.list_price_minor, o.price_minor, o.currency, o.pay_currency, o.price_tier,
  o.max_quantity, o.orderable, o.unavailable_reason, o.sold_count, o.badge, o.featured,
  o.term, o.spec_text, o.service_notes_json,
  pl.buyer_requirements, pl.buyer_requirements_en, pl.after_sales_days,
  pl.after_sales_terms, pl.after_sales_terms_en,
  (SELECT max(po.version) FROM payment_options po WHERE po.offer_id = o.id) AS offer_version,
  jsonb_build_object('id', p.id, 'name', p.name, 'sku', p.sku, 'slug', p.slug,
                     'image_url', p.image_url, 'description', p.description) AS product,
  jsonb_build_object('id', pl.id, 'name', pl.name, 'slug', pl.slug, 'region', pl.region,
                     'duration_value', pl.duration_value, 'duration_unit', pl.duration_unit) AS plan,
  jsonb_build_object('id', c.id, 'name', c.name, 'desc', c.description) AS category,
  pl.specs_json AS specs, pl.includes_json AS includes,
  (SELECT jsonb_agg(jsonb_build_object(
      'method', po.method, 'price_minor', po.price_minor,
      'list_price_minor', po.list_price_minor, 'usdt_minor', po.usdt_minor,
      'activation_region', po.activation_region, 'offer_version', po.version,
      'orderable', po.orderable) ORDER BY po.id)
   FROM payment_options po WHERE po.offer_id = o.id AND po.orderable = true) AS payment_options,
  o.updated_at
FROM offers o
JOIN products p ON p.id = o.product_id
JOIN plans pl ON pl.id = o.plan_id
JOIN categories c ON c.id = o.category_id
WHERE o.orderable = true;

-- 9. 清理管理端编辑历史遗留的重复报价（off_tk-custom-price 由 saveProduct 约定 ID 产生）
--    保留迁移原始报价 off_tk-custom；删除后产生的重复项及其支付选项与多余方案。
DELETE FROM payment_options WHERE offer_id = 'off_tk-custom-price';
DELETE FROM offer_variants WHERE offer_id = 'off_tk-custom-price';
DELETE FROM offers WHERE id = 'off_tk-custom-price';
DELETE FROM plans WHERE id = 'pln_tk-custom-price' AND product_id = 'tk-custom-price';
