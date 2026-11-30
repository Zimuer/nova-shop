/**
 * 把前端 mock 数据导出为后端种子 JSON。
 * 运行： node backend/tools/export-seed.mjs
 * 用途：保证后端接入真实数据库后，返回的报价/文章结构与前端原先的 mock 完全一致。
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const frontData = path.resolve(here, '../../frontend/src/data')
const output = path.resolve(here, '../src/main/resources/seed/seed.json')

const offers = await import('file://' + path.join(frontData, 'offers.js').replaceAll('\\', '/'))
const articles = await import('file://' + path.join(frontData, 'articles.js').replaceAll('\\', '/'))

const payload = {
  categories: offers.categories,
  items: offers.items,
  faqs: offers.faqs,
  articleCategories: articles.articleCategories,
  articles: articles.articles,
}

writeFileSync(output, JSON.stringify(payload, null, 2), 'utf8')
console.log('已导出种子数据 ->', output)
console.log(`  categories=${payload.categories.length} items=${payload.items.length} articles=${payload.articles.length}`)
