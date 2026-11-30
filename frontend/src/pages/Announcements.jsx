import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getAnnouncements } from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'
import { formatDate } from '../utils/format.js'
import Markdown from '../components/Markdown.jsx'

export default function Announcements() {
  const { loading, data, error } = useApi(() => getAnnouncements(), [])
  const items = (data?.items || []).slice().sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1
    return new Date(b.published_at) - new Date(a.published_at)
  })

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '公告' }]} />
        <h1>公告</h1>
        <p>系统维护、功能更新与活动通知，置顶公告优先展示。</p>
      </div>

      <div className="container section-sm">
        {loading ? <Loading text="加载公告…" /> : error ? (
          <div className="empty-state"><div className="big">◇</div><p>{error.message || '公告加载失败'}</p></div>
        ) : items.length === 0 ? (
          <div className="empty-state"><div className="big">◇</div><p>暂无公告</p></div>
        ) : (
          <div className="announcement-list">
            {items.map((a) => (
              <article className="panel panel-pad announcement-item" key={a.id}>
                <div className="announcement-item-head">
                  <h2>
                    {a.pinned && <span className="badge" style={{ marginRight: 8 }}>置顶</span>}
                    {a.title}
                  </h2>
                  <span className="small muted">{formatDate(a.published_at)}</span>
                </div>
                <Markdown source={a.content} className="terms-text" />
              </article>
            ))}
          </div>
        )}
        <div className="mt-24">
          <Link to="/" className="btn btn-outline btn-sm">← 返回首页</Link>
        </div>
      </div>
    </>
  )
}
