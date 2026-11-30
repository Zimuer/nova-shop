import { useState } from 'react'
import ProductCard from '../components/ProductCard.jsx'
import { getOffers } from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'

const CATEGORY_ICONS = { chatgpt: '◉', codex: '✳', muse: '✦', agent: '♛', test: '◇' }

export default function Offers() {
  const [category, setCategory] = useState('all')
  const [keyword, setKeyword] = useState('')
  const { loading, data } = useApi(() => getOffers({ category }), [category])
  const categories = (data?.categories || []).filter((c) => (c.count ?? 0) > 0)
  const allItems = data?.items || []
  const items = keyword.trim()
    ? allItems.filter((it) => `${it.product?.name || ''} ${it.product?.description || ''}`.toLowerCase().includes(keyword.trim().toLowerCase()))
    : allItems
  const currentName = category === 'all' ? '热销' : (categories.find((c) => c.id === category)?.name || '全部')

  return (
    <>
      <div className="yy9-store-head">
        <div className="container">
          <div className="yy9-kicker">DIGITAL SERVICES</div>
          <h1>选择你需要的数字服务</h1>
          <p>价格、库存与交付状态实时展示，点击商品即可进入详情和下单页面。</p>
        </div>
      </div>

      <div className="container yy9-store-layout">
        <aside className="yy9-sidebar">
          <div className="yy9-sidebar-title">商品分类</div>
          <button className={`yy9-cat ${category === 'all' ? 'active' : ''}`} onClick={() => setCategory('all')}>
            <span className="yy9-cat-icon">⌂</span><span>热销</span><span className="yy9-cat-count">{categories.reduce((s, c) => s + (c.count || 0), 0)}</span>
          </button>
          {categories.map((c) => (
            <button key={c.id} className={`yy9-cat ${category === c.id ? 'active' : ''}`} onClick={() => setCategory(c.id)}>
              <span className="yy9-cat-icon">{CATEGORY_ICONS[c.id] || '◈'}</span>
              <span>{c.name}</span><span className="yy9-cat-count">{c.count}</span>
            </button>
          ))}
          <div className="yy9-sidebar-foot">按需发现<br /><strong>精选服务</strong></div>
        </aside>

        <main className="yy9-store-main">
          <div className="yy9-store-toolbar">
            <div>
              <div className="yy9-kicker">精选服务</div>
              <h2>{currentName}</h2>
            </div>
            <div className="yy9-search">
              <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="搜索商品名称" />
              <button onClick={() => setKeyword('')} title="清空">✕</button>
            </div>
          </div>
          <div className="yy9-result-count">本页 {items.length} 件商品</div>

          {loading ? <Loading text="加载商品…" /> : items.length === 0 ? (
            <div className="empty-state"><div className="big">◇</div><p>没有找到符合条件的商品</p></div>
          ) : (
            <div className="yy9-product-grid">{items.map((it) => <ProductCard item={it} key={it.id} />)}</div>
          )}
        </main>
      </div>
    </>
  )
}
