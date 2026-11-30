/**
 * 从 seed.json 生成 PG 种子 SQL（幂等，全部 ON CONFLICT DO NOTHING）。
 * 运行： node backend/tools/gen-seed-sql.mjs
 * 产出： sql/seed-data.sql
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const seedPath = path.resolve(here, '../src/main/resources/seed/seed.json')
const outPath = path.resolve(here, '../../sql/seed-data.sql')
const seed = JSON.parse(readFileSync(seedPath, 'utf8'))

const q = (v) => (v === null || v === undefined ? 'NULL' : "'" + String(v).replaceAll("'", "''") + "'")
const j = (v) => q(JSON.stringify(v ?? []))
const n = (v) => (v === null || v === undefined ? 'NULL' : String(v))
const b = (v) => (v ? 'true' : 'false')

const L = []
L.push('-- 由 backend/tools/gen-seed-sql.mjs 自动生成，请勿手动编辑')
L.push('BEGIN;')
L.push('')

// 分类
for (const c of seed.categories) {
  L.push(`INSERT INTO categories (id,name,description,sort_order) VALUES (${q(c.id)},${q(c.name)},${q(c.desc)},0) ON CONFLICT (id) DO NOTHING;`)
}
L.push('')

// 商品 / 方案 / 报价（去重 product、plan）
const seenP = new Set(), seenPl = new Set()
for (const it of seed.items) {
  const p = it.product
  if (!seenP.has(p.id)) {
    seenP.add(p.id)
    L.push(`INSERT INTO products (id,category_id,name,sku,slug,kind,description,status) VALUES (${q(p.id)},${q(it.category.id)},${q(p.name)},${q(p.sku)},${q(p.slug)},${q(it.kind)},${q(it.spec_text)},'active') ON CONFLICT (id) DO NOTHING;`)
  }
  const pl = it.plan
  if (!seenPl.has(pl.id)) {
    seenPl.add(pl.id)
    L.push(`INSERT INTO plans (id,product_id,name,slug,duration_value,duration_unit,region,specs_json,includes_json,buyer_requirements,buyer_requirements_en,after_sales_days,after_sales_terms,after_sales_terms_en) VALUES (${q(pl.id)},${q(p.id)},${q(pl.name)},${q(pl.slug)},${n(pl.duration_value)},${q(pl.duration_unit)},${q(pl.region)},${j(it.specs)},${j(it.includes)},${q(it.buyer_requirements)},${q(it.buyer_requirements_en)},${n(it.after_sales_days)},${q(it.after_sales_terms)},${q(it.after_sales_terms_en)}) ON CONFLICT (id) DO NOTHING;`)
  }
  // 前端 mock 把 own_account 的 delivery_mode 写成 voucher，但业务上应是 activation（账号开通）
  const dbDeliveryMode = it.delivery_method === 'own_account' ? 'activation' : it.delivery_mode
  L.push(`INSERT INTO offers (id,product_id,plan_id,category_id,flow,delivery_method,delivery_mode,list_price_minor,price_minor,currency,pay_currency,price_tier,max_quantity,orderable,unavailable_reason,sold_count,badge,featured,term,spec_text,service_notes_json) VALUES (${q(it.id)},${q(p.id)},${q(pl.id)},${q(it.category.id)},${q(it.flow)},${q(it.delivery_method)},${q(dbDeliveryMode)},${n(it.list_price_minor)},${n(it.price_minor)},${q(it.currency)},${q(it.pay_currency || 'CNY')},${q(it.price_tier)},${n(it.max_quantity)},${b(it.orderable)},${q(it.unavailable_reason)},${n(it.sold_count)},${q(it.badge || '')},${b(it.featured)},${q(it.term)},${q(it.spec_text)},${j(it.service_notes)}) ON CONFLICT (id) DO NOTHING;`)
  for (const po of it.payment_options) {
    L.push(`INSERT INTO payment_options (offer_id,method,price_minor,list_price_minor,usdt_minor,activation_region,version,orderable) VALUES (${q(it.id)},${q(po.method)},${n(po.price_minor)},${n(po.list_price_minor)},${n(po.usdt_minor)},${q(po.activation_region)},${n(po.offer_version)},${b(po.orderable)}) ON CONFLICT (offer_id,method) DO NOTHING;`)
  }
}
L.push('')

// 卡密池：给 stock 类商品各放 12 条演示卡密
for (const it of seed.items) {
  if (it.delivery_mode !== 'stock') continue
  for (let i = 1; i <= 12; i++) {
    const code = `NOVA-${it.id.replace('off_', '').toUpperCase()}-${String(i).padStart(4, '0')}-DEMO`
    L.push(`INSERT INTO redeem_codes (offer_id,code,status) VALUES (${q(it.id)},${q(code)},'available') ON CONFLICT (offer_id,code) DO NOTHING;`)
  }
}
L.push('')

// 文章：blocks 存 content_json，content_md 存摘要占位
seed.articleCategories.filter(c => c.id !== 'all').forEach((c, i) => {
  L.push(`-- 分类 ${c.id}: ${c.name}`)
})
for (const a of seed.articles) {
  L.push(`INSERT INTO articles (slug,category,title,summary,content_md,content_json,published,sort_order,updated_at) VALUES (${q(a.slug)},${q(a.category)},${q(a.title)},${q(a.summary)},${q('')},${j(a.blocks)},true,0,${q(a.updated_at || '2026-11-14')}) ON CONFLICT (slug) DO NOTHING;`)
}
L.push('')
L.push('COMMIT;')

writeFileSync(outPath, L.join('\n') + '\n', 'utf8')
console.log('已生成种子 SQL ->', outPath)
console.log('  行数:', L.length)
