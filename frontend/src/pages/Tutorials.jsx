import { useState } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getTutorials } from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'

export default function Tutorials() {
  const [category, setCategory] = useState('all')
  const { loading, data, error } = useApi(() => getTutorials(), [])
  const categories = data?.categories || []
  const items = data?.items || []
  const filtered = category === 'all' ? items : items.filter((t) => t.category === category)

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '教程中心' }]} />
        <h1>教程中心</h1>
        <p>跟着图文步骤，快速掌握下单、交付、账号安全等操作。每一步都配有示意图。</p>
      </div>

      <section className="section-sm" style={{ paddingTop: 28 }}>
        <div className="container">
          <div className="tutorial-hero">
            <div>
              <div className="section-kicker">Tutorials</div>
              <h2>从入门到精通，一步一图</h2>
              <p>挑选一个主题，按步骤操作即可完成。</p>
            </div>
            <div className="tutorial-hero-mark">图</div>
          </div>

          <div className="filter-bar">
            <button className={`filter-chip ${category === 'all' ? 'active' : ''}`} onClick={() => setCategory('all')}>全部教程</button>
            {categories.map((c) => (
              <button key={c.id} className={`filter-chip ${category === c.id ? 'active' : ''}`} onClick={() => setCategory(c.id)}>
                {c.name}
              </button>
            ))}
          </div>

          {loading ? <Loading text="加载教程…" /> : error ? (
            <div className="empty-state"><div className="big">◇</div><p>{error.message || '教程加载失败'}</p></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><div className="big">◇</div><p>该分类暂无教程</p></div>
          ) : (
            <div className="tutorial-grid">
              {filtered.slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)).map((t) => (
                <article className="tutorial-card" key={t.id}>
                  <Link to={`/tutorials/${t.slug}`} className="tutorial-cover">
                    {t.cover_url ? <img src={t.cover_url} alt={t.title} /> : <div className="tutorial-cover-fallback">图</div>}
                  </Link>
                  <div className="tutorial-card-body">
                    <span className="badge badge-blue">{categories.find((c) => c.id === t.category)?.name || '教程'}</span>
                    <h3><Link to={`/tutorials/${t.slug}`}>{t.title}</Link></h3>
                    <p>{t.summary}</p>
                    <div className="tutorial-card-foot">
                      <span className="small muted">共 {t.steps?.length || 0} 步</span>
                      <Link to={`/tutorials/${t.slug}`} className="btn btn-outline btn-sm">查看教程 →</Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
