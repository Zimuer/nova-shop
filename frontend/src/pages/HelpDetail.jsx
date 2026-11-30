import { Link, useParams } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getArticle, getArticles } from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'
import Markdown from '../components/Markdown.jsx'

export default function HelpDetail() {
  const { slug } = useParams()
  const { loading, data, error } = useApi(() => getArticle(slug), [slug])
  const { data: allData } = useApi(() => getArticles(), [])
  const article = data?.article

  if (loading) return <div className="container section"><Loading text="加载文档…" /></div>
  if (error || !article) return (
    <div className="container section">
      <div className="empty-state"><div className="big">◇</div><p>{error?.message || '文档不存在'}</p><Link to="/help" className="btn btn-outline btn-sm">返回帮助中心</Link></div>
    </div>
  )

  const related = (allData?.items || []).filter((a) => a.category === article.category && a.slug !== article.slug).slice(0, 4)

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '帮助中心', to: '/help' }, { label: article.title }]} />
      </div>

      <div className="container section-sm">
        <div className="help-layout">
          <aside className="help-sidebar">
            <div className="help-side-title">相关文档</div>
            <nav className="help-nav">
              {related.map((a) => <Link key={a.slug} to={`/help/${a.slug}`}>{a.title}</Link>)}
              <Link to="/help">← 全部文档</Link>
            </nav>
          </aside>

          <div className="panel panel-pad">
            <h1 style={{ fontSize: 27, marginBottom: 12 }}>{article.title}</h1>
            <div className="article-meta-bar">
              <span>更新于 {article.updated_at}</span>
              <span>·</span>
              <span>Nova 帮助中心</span>
            </div>
            <div className="article-body">
              {article.content_md && article.content_md.trim() ? (
                <Markdown source={article.content_md} />
              ) : (article.blocks || []).map((block, i) => {
                if (block.type === 'p') return <p key={i}>{block.text}</p>
                if (block.type === 'h2') return <h2 key={i}>{block.text}</h2>
                if (block.type === 'note') return <div className="article-note" key={i}>{block.text}</div>
                if (block.type === 'list') return <ul key={i}>{block.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
                if (block.type === 'steps') return <ol className="article-steps" key={i}>{block.items.map((t, j) => <li key={j}>{t}</li>)}</ol>
                if (block.type === 'table') return (
                  <table className="article-table" key={i}>
                    <thead><tr>{block.head.map((h, j) => <th key={j}>{h}</th>)}</tr></thead>
                    <tbody>{block.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
                  </table>
                )
                return null
              })}
            </div>
            <div className="mt-24" style={{ borderTop: '1px solid var(--border)', paddingTop: 18 }}>
              <Link to="/help" className="btn btn-outline btn-sm">← 返回帮助中心</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
