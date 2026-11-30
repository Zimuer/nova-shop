-- =============================================================================
-- 迁移：放行 delivery_mode = 'activation'（账号开通交付）
-- 说明：原 schema 的 chk_offer_mode 只允许 voucher/stock/manual，
--       但产品形态需要四种交付模式（卡密/下载/账号开通/人工）。
-- 幂等：先删旧约束再建新约束，重复执行安全。
-- =============================================================================

ALTER TABLE offers DROP CONSTRAINT IF EXISTS chk_offer_mode;
ALTER TABLE offers ADD CONSTRAINT chk_offer_mode
  CHECK (delivery_mode IN ('voucher', 'stock', 'activation', 'manual'));

ALTER TABLE deliveries DROP CONSTRAINT IF EXISTS chk_delivery_mode;
-- deliveries 表原本无此约束，这里不额外加，仅保证 offers 层放行

-- 把「账号直充」类商品从 voucher 纠正为 activation
UPDATE offers SET delivery_mode = 'activation'
WHERE delivery_method = 'own_account' AND delivery_mode = 'voucher';

-- 同步：v_offers 视图依赖 delivery_mode，无需重建（列值变化自动反映）
