import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getUserToken, getMe, getMyOrders, logout } from '../api/client.js'

const STATUS = {
  pending_payment: '待支付', paid: '已支付', refunding: '退款中', refunded: '已退款',
  closed: '已关闭', cancelled: '已取消',
}
const DELIVERY = { pending: '待处理', processing: '处理中', succeeded: '已交付', failed: '失败' }

export default function Account() {
  const [me, setMe] = useState(null)
  const [orders, setOrders] = useState(null)
  const [status, setStatus] = useState('all')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!getUserToken()) return
    getMe().then(r => {
      if (r.error) { setErr(r.error.message); return }
      setMe(r.data)
      getMyOrders({ status }).then(o => setOrders(o.data)).catch(e => setErr(e.message))
    }).catch(e => setErr(e.message))
  }, [status])

  if (!getUserToken()) return <Navigate to="/login" replace />

  return (
    <div className="container section">
      <div className="page-heading">
        <div>
          <h1>我的订单</h1>
          <p className="text-muted">{me ? `${me.display_name || me.email} · ${me.email}` : '加载中…'}</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => { logout(); window.location.href = '/' }}>退出登录</button>
      </div>
      {err && <div className="alert-error">{err}</div>}
      <div className="filter-row">
        {[
          ['all', '全部'], ['pending_payment', '待支付'], ['paid', '已支付'], ['closed', '已关闭'], ['refunded', '已退款'],
        ].map(([v, l]) => (
          <button key={v} className={`filter-chip ${status === v ? 'active' : ''}`} onClick={() => setStatus(v)}>{l}</button>
        ))}
      </div>
      {!orders ? <div className="text-muted" style={{ padding: 40 }}>加载中…</div> : orders.items?.length ? (
        <div className="order-list">
          {orders.items.map(o => (
            <Link to={`/orders/${o.order_no}`} className="order-row" key={o.order_no}>
              <div className="order-main">
                <div className="order-title">{o.product_name || '数字商品'}</div>
                <div className="order-meta">订单号 <code>{o.order_no}</code> · {new Date(o.created_at).toLocaleString('zh-CN')}</div>
              </div>
              <div className="order-amount">¥{(o.amount_minor / 100).toFixed(2)}</div>
              <div className="order-status">
                <span className="badge">{STATUS[o.order_status] || o.order_status}</span>
                <span className="badge subtle">{DELIVERY[o.delivery_status] || o.delivery_status}</span>
              </div>
              <div className="order-arrow">→</div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty-state"><div className="big">◇</div><h2>还没有订单</h2><p>去挑选一件数字商品吧。</p><Link to="/offers" className="btn btn-primary mt-16">查看在售商品</Link></div>
      )}
      <p className="text-muted" style={{ marginTop: 24, fontSize: 12 }}>
        💡 免登录订单仍可通过订单链接里的访问凭据查看；登录后这里只展示与账号关联的订单。
      </p>
    </div>
  )
}
