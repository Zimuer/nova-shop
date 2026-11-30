import { Link, NavLink, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getPendingOrders, getUserToken, getMe, logout, getAnnouncements } from '../api/client.js'
import { formatDate } from '../utils/format.js'
import Footer from './Footer.jsx'
import Markdown from './Markdown.jsx'

const ICONS = {
  home: <><path d="M3 7.5 8 3l5 4.5V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7.5Z"/><path d="M6.5 14V9.5h3V14"/></>,
  store: <><rect x="2" y="5" width="12" height="9" rx="1"/><path d="M2 8h12M5 5V3.5h6V5"/></>,
  order: <><rect x="3" y="2.5" width="10" height="13" rx="1.5"/><path d="M5.5 6h5M5.5 9h5M5.5 12h3"/></>,
  book: <><path d="M2.5 3.5H7a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 0-1.5-1.5H2.5z"/><path d="M13.5 3.5H9A1.5 1.5 0 0 0 7.5 5v10A1.5 1.5 0 0 1 9 13.5h4.5z"/></>,
  help: <><circle cx="8" cy="8" r="6"/><path d="M6.2 6.2a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.7-.8 1.2v.3M8 12h.01"/></>,
  shield: <><path d="M8 2 13 4v4c0 3.2-2 5.5-5 6.5C5 13.5 3 11.2 3 8V4z"/><path d="M6 8.2 7.4 9.6 10.2 6.8"/></>,
  ticket: <><path d="M2.5 5.5h11v2a1.5 1.5 0 0 0 0 3v2h-11v-2a1.5 1.5 0 0 0 0-3z"/><path d="M8 6v1M8 9v1M8 12v1"/></>,
  chat: <><path d="M13.5 8a5.5 5.5 0 0 1-5.5 5.5 6 6 0 0 1-2.2-.4L3 14l1-2.6A5.5 5.5 0 1 1 13.5 8Z"/><path d="M5.5 8h.01M8 8h.01M10.5 8h.01"/></>,
  bell: <><path d="M4 11V7a4 4 0 0 1 8 0v4l1.2 1.8H2.8z"/><path d="M6.5 14a1.5 1.5 0 0 0 3 0"/></>,
}

function NavIcon({ name }) {
  return (
    <svg className="nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}

const FAQ_LINKS = [
  { q: '怎么找回我的订单？', to: '/query', desc: '用邮箱快速查询关联订单' },
  { q: '第一次购买该怎么操作？', to: '/tutorials', desc: '跟着图文教程一步步完成' },
  { q: '2FA 验证码怎么生成？', to: '/tools/2fa', desc: '密钥只在浏览器内计算' },
  { q: '遇到问题如何联系客服？', to: '/tickets', desc: '提交工单，等待客服跟进' },
]

export default function Layout({ children }) {
  const [pending, setPending] = useState([])
  const [me, setMe] = useState(null)
  const [showAnnouncements, setShowAnnouncements] = useState(false)
  const [announcements, setAnnouncements] = useState([])
  const [showFaq, setShowFaq] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setPending(getPendingOrders())
    if (getUserToken()) {
      getMe().then((r) => { if (r.data) setMe(r.data) }).catch(() => {})
    } else setMe(null)
  }, [location.pathname])

  useEffect(() => {
    if (!showAnnouncements) return
    getAnnouncements().then((r) => { if (r.data?.items) setAnnouncements(r.data.items) }).catch(() => {})
  }, [showAnnouncements])

  const doLogout = () => { logout(); setMe(null); window.location.href = '/' }

  const sortedAnnouncements = announcements.slice().sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1
    return new Date(b.published_at) - new Date(a.published_at)
  })

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">N</span>
            <span>Nova 数字商城</span>
            <span className="brand-sub">数字商品与自有账号开通</span>
          </Link>
          <nav className="main-nav">
            <NavLink to="/" end><NavIcon name="home" />首页</NavLink>
            <NavLink to="/offers" className={({ isActive }) => isActive ? 'active' : ''}><NavIcon name="store" />在售商品</NavLink>
            <NavLink to="/query" className={({ isActive }) => isActive ? 'active' : ''}><NavIcon name="order" />查订单</NavLink>
            <NavLink to="/tutorials" className={({ isActive }) => isActive ? 'active' : ''}><NavIcon name="book" />教程</NavLink>
            <NavLink to="/help"><NavIcon name="help" />帮助中心</NavLink>
            <NavLink to="/tools/2fa" className={({ isActive }) => isActive ? 'active' : ''}><NavIcon name="shield" />2FA工具</NavLink>
            <NavLink to="/tickets" className={({ isActive }) => isActive ? 'active' : ''}><NavIcon name="ticket" />提交工单</NavLink>
            <a href="/#faq"><NavIcon name="chat" />常见问题</a>
            <button type="button" className="nav-btn" onClick={() => setShowAnnouncements(true)}>
              <NavIcon name="bell" />公告
            </button>
          </nav>
          <div className="header-actions">
            <button type="button" className="announce-compact" onClick={() => setShowAnnouncements(true)} aria-label="公告">
              <NavIcon name="bell" />
            </button>
            {pending.length > 0 && (
              <Link to={`/orders/${pending[0].order_no}?t=${pending[0].access_token}`} className="pending-pill">
                <span className="dot" />
                {pending.length} 笔未完成订单
              </Link>
            )}
            {me ? (
              <>
                <Link to="/account" className="user-chip" title={me.email}>◉ {me.display_name || me.email.split('@')[0]}</Link>
                <button className="link-btn" onClick={doLogout}>退出</button>
              </>
            ) : (
              <Link to="/login" className="link-btn">登录</Link>
            )}
            <Link to="/offers" className="btn btn-primary btn-sm">立即购买</Link>
          </div>
        </div>
      </header>

      <main>{children}</main>
      <Footer />

      {showAnnouncements && (
        <div className="modal-overlay" onClick={() => setShowAnnouncements(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>公告</h2>
              <button className="link-btn" onClick={() => setShowAnnouncements(false)}>关闭 ✕</button>
            </div>
            <div className="modal-body">
              {sortedAnnouncements.length === 0 ? (
                <div className="empty-state"><p>暂无公告</p></div>
              ) : sortedAnnouncements.map((a) => (
                <div className="announce-row" key={a.id}>
                  <div className="flex-between">
                    <strong>{a.pinned && <span className="badge" style={{ marginRight: 8 }}>置顶</span>}{a.title}</strong>
                    <span className="small muted">{formatDate(a.published_at)}</span>
                  </div>
                  <Markdown source={a.content} className="small muted mb-0" />
                </div>
              ))}
            </div>
            <div className="modal-foot">
              <Link to="/announcements" className="btn btn-outline btn-sm" onClick={() => setShowAnnouncements(false)}>查看全部公告 →</Link>
            </div>
          </div>
        </div>
      )}

      <div className="faq-float">
        {showFaq && (
          <div className="faq-panel">
            <div className="faq-panel-head">猜你想问</div>
            {FAQ_LINKS.map((f) => (
              <Link to={f.to} className="faq-link" key={f.q} onClick={() => setShowFaq(false)}>
                <strong>{f.q}</strong>
                <span className="small muted">{f.desc}</span>
              </Link>
            ))}
          </div>
        )}
        <button className="faq-float-btn" onClick={() => setShowFaq(!showFaq)} aria-expanded={showFaq}>
          {showFaq ? '收起' : '猜你想问'}
        </button>
      </div>
    </>
  )
}
