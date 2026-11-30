-- =============================================================================
-- 迁移：为 offers 补充前端展示字段 + 重建 v_offers 视图
-- 幂等：可重复执行（ADD COLUMN IF NOT EXISTS + CREATE OR REPLACE VIEW）
-- 目标：让 GET /api/v1/offers 直接返回前端 mock 的 item 结构，零字段缺失
-- =============================================================================

-- v_offers.product 会引用 image_url，必须先确保该列存在（避免只跑本脚本时视图创建失败）
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);

ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS pay_currency CHAR(3) NOT NULL DEFAULT 'CNY',
  ADD COLUMN IF NOT EXISTS term VARCHAR(80),
  ADD COLUMN IF NOT EXISTS spec_text TEXT,
  ADD COLUMN IF NOT EXISTS service_notes_json JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE articles
  ADD COLUMN IF NOT EXISTS content_json JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN offers.service_notes_json IS '展示用服务提示 [{title,body}]，前端零逻辑渲染';
COMMENT ON COLUMN articles.content_json IS '结构化正文 block 数组，前端按 type 渲染，无需 Markdown 库';

-- -----------------------------------------------------------------------------
-- 重建视图：直接产出前端 item 所需字段（含 specs 二维数组 / includes / 报价版本）
-- -----------------------------------------------------------------------------
DROP VIEW IF EXISTS v_offers;

CREATE VIEW v_offers AS
SELECT
  o.id,
  o.flow,
  o.delivery_method,
  o.delivery_mode,
  o.list_price_minor,
  o.price_minor,
  o.currency,
  o.pay_currency,
  o.price_tier,
  o.max_quantity,
  o.orderable,
  o.unavailable_reason,
  o.sold_count,
  o.badge,
  o.featured,
  o.term,
  o.spec_text,
  o.service_notes_json,
  pl.buyer_requirements,
  pl.buyer_requirements_en,
  pl.after_sales_days,
  pl.after_sales_terms,
  pl.after_sales_terms_en,
  jsonb_build_object('id', p.id, 'name', p.name, 'sku', p.sku, 'slug', p.slug,
                     'image_url', p.image_url, 'description', p.description) AS product,
  jsonb_build_object(
    'id', pl.id, 'name', pl.name, 'slug', pl.slug, 'region', pl.region,
    'duration_value', pl.duration_value, 'duration_unit', pl.duration_unit
  ) AS plan,
  jsonb_build_object('id', c.id, 'name', c.name, 'desc', c.description) AS category,
  pl.specs_json    AS specs,
  pl.includes_json AS includes,
  (SELECT max(po.version) FROM payment_options po WHERE po.offer_id = o.id) AS offer_version,
  (SELECT jsonb_agg(jsonb_build_object(
       'method', po.method,
       'price_minor', po.price_minor,
       'list_price_minor', po.list_price_minor,
       'usdt_minor', po.usdt_minor,
       'offer_version', po.version,
       'orderable', po.orderable,
       'activation_region', po.activation_region
     ) ORDER BY po.id)
   FROM payment_options po
   WHERE po.offer_id = o.id AND po.orderable = true) AS payment_options,
  o.updated_at
FROM offers o
JOIN products p   ON p.id = o.product_id
JOIN plans pl     ON pl.id = o.plan_id
JOIN categories c ON c.id = o.category_id
WHERE o.orderable = true;
