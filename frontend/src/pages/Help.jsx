import { useState } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getArticles, getTutorials } from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'

const HELP_CATEGORIES = [
  { id: 'login', name: '登录说明', icon: '登', desc: '注册登录、下单流程与账号机制', tutorialCats: [] },
  { id: 'security', name: '账号安全', icon: '安', desc: '订单链接保护、密码与 2FA 工具', tutorialCats: ['security'] },
  { id: 'delivery', name: '自助交付', icon: '交', desc: '激活码兑换、下载链接与账号开通', tutorialCats: ['delivery'] },
  { id: 'refund', name: '售后退款', icon: '退', desc: '退款规则、质保范围与订单关闭', tutorialCats: [] },
  { id: 'payment', name: '支付方式', icon: '付', desc: '支付宝与微信支付的到账确认', tutorialCats: [] },
]

const SLUG_GROUP = {
  how: 'login', price: 'login', compare: 'login', badge: 'login', region: 'login', about: 'login', terms: 'login', privacy: 'login',
  account: 'security', safety: 'security', captcha: 'security',
  activation: 'delivery', session: 'delivery', stock: 'delivery', manual: 'delivery', expired: 'delivery', renew: 'delivery', upgrade: 'delivery',
  refund: 'refund', 'after-sales': 'refund', cancel: 'refund', invoice: 'refund',
  methods: 'payment', pay: 'payment',
}

const CATEGORY_FALLBACK = { pay: 'payment', delivery: 'delivery', account: 'security', terms: 'login', start: 'login' }

function groupOf(article) {
  return SLUG_GROUP[article.slug] || CATEGORY_FALLBACK[article.category] || 'login'
}

export default function Help() {
  const [active, setActive] = useState(HELP_CATEGORIES[0].id)
  const { loading, data } = useApi(() => getArticles(), [])
  const { data: tutorialData } = useApi(() => getTutorials(), [])
  const articles = data?.items || []
  const tutorials = tutorialData?.items || []
  const tutorialCategories = tutorialData?.categories || []

  const current = HELP_CATEGORIES.find((c) => c.id === active) || HELP_CATEGORIES[0]
  const groupArticles = articles.filter((a) => groupOf(a) === active)
  const groupTutorials = tutorials.filter((t) => current.tutorialCats.includes(t.category))

  return (
    <>
      <div className="help-page-hero">
        <div className="container">
          <Breadcrumb items={[{ label: '帮助中心' }]} />
          <div className="section-kicker">Help Center</div>
          <h1>遇到问题？这里都有答案</h1>
          <p>按分类浏览说明文档与图文教程，从下单、支付、交付到售后退款，一步步帮你解决。</p>
        </div>
      </div>

      <div className="container section-sm">
        <div className="help-category-grid">
          {HELP_CATEGORIES.map((c) => {
            const count = articles.filter((a) => groupOf(a) === c.id).length
              + tutorials.filter((t) => c.tutorialCats.includes(t.category)).length
            return (
              <button
                className={`help-category-card ${active === c.id ? 'active' : ''}`}
                key={c.id}
                onClick={() => setActive(c.id)}
              >
                <span className="help-category-icon">{c.icon}</span>
                <strong>{c.name}</strong>
                <span className="small muted">{c.desc}</span>
                <span className="small text-primary">{count} 篇内容 →</span>
              </button>
            )
          })}
        </div>

        <div className="help-group-head">
          <h2>{current.name}</h2>
          <p className="muted small">{current.desc}</p>
        </div>

        {loading ? <Loading text="加载文档…" /> : (
          <div className="help-group-content">
            {groupArticles.length > 0 && (
              <section>
                <h3 className="help-subhead">相关文档</h3>
                <div className="article-list">
                  {groupArticles.map((a) => (
                    <article className="article-card" key={a.slug}>
                      <h3><Link to={`/help/${a.slug}`}>{a.title}</Link></h3>
                      <p>{a.summary}</p>
                      <div className="article-card-meta">更新于 {a.updated_at}</div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {groupTutorials.length > 0 && (
              <section className="mt-24">
                <h3 className="help-subhead">图文教程</h3>
                <div className="tutorial-grid">
                  {groupTutorials.map((t) => (
                    <article className="tutorial-card" key={t.id}>
                      <Link to={`/tutorials/${t.slug}`} className="tutorial-cover">
                        {t.cover_url ? <img src={t.cover_url} alt={t.title} /> : <div className="tutorial-cover-fallback">图</div>}
                      </Link>
                      <div className="tutorial-card-body">
                        <span className="badge badge-blue">{tutorialCategories.find((c) => c.id === t.category)?.name || '教程'}</span>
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
              </section>
            )}

            {groupArticles.length === 0 && groupTutorials.length === 0 && (
              <div className="empty-state"><p>该分类暂无内容</p></div>
            )}
          </div>
        )}
      </div>
    </>
  )
}
