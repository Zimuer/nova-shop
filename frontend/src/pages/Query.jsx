import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getUserToken, getMe, lookupOrders, readOrdersLocally } from '../api/client.js'
import { formatPrice, formatDate, orderStatusLabels, deliveryStatusLabels } from '../utils/format.js'

export default function Query() {
  const navigate = useNavigate()
  const loggedIn = !!getUserToken()
  const [tab, setTab] = useState(loggedIn ? 'mine' : 'guest')
  const [email, setEmail] = useState('')
  const [items, setItems] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)

  useEffect(() => {
    if (loggedIn) {
      getMe().then((r) => { if (r.data?.email) setEmail(r.data.email) }).catch(() => {})
    }
  }, [loggedIn])

  // 登录用户预填邮箱后自动查询，无需再点按钮
  useEffect(() => {
    if (loggedIn && tab === 'mine' && email && !searched) doSearch()
  }, [email, tab])

  const switchTab = (next) => {
    if (next === 'mine' && !loggedIn) {
      navigate('/login?redirect=/query')
      return
    }
    setTab(next)
    setItems(null)
    setError('')
    setSearched(false)
  }

  const doSearch = async (e) => {
    e?.preventDefault()
    if (!email.trim()) { setError('请填写邮箱'); return }
    setLoading(true); setError(''); setSearched(true)
    const res = await lookupOrders(email.trim())
    setLoading(false)
    if (res.error) { setError(res.error.message); setItems([]); return }
    setItems(res.data?.items || [])
  }

  const cacheItems = tab === 'cache' ? readOrdersLocally() : []

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '查订单' }]} />
        <h1>查订单</h1>
        <p>通过下单邮箱找回订单，或查看本浏览器缓存的订单记录。</p>
      </div>

      <div className="container section-sm">
        <div className="tab-bar">
          <button className={`filter-chip ${tab === 'mine' ? 'active' : ''}`} onClick={() => switchTab('mine')}>我的订单</button>
          <button className={`filter-chip ${tab === 'guest' ? 'active' : ''}`} onClick={() => switchTab('guest')}>游客订单</button>
          <button className={`filter-chip ${tab === 'cache' ? 'active' : ''}`} onClick={() => switchTab('cache')}>缓存查单</button>
        </div>

        {(tab === 'mine' || tab === 'guest') && (
          <div className="panel panel-pad">
            <div className="panel-title"><span className="bar" />{tab === 'mine' ? '我的订单' : '游客订单'}</div>
            {tab === 'mine' && (
              <div className="alert alert-info small">
                已默认填入当前账号邮箱，你可以修改后查询其他邮箱关联的订单。
              </div>
            )}
            <form className="lookup-form" onSubmit={doSearch}>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="输入下单邮箱"
                aria-label="下单邮箱"
              />
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? <><span className="spinner" />查询中…</> : '查询订单'}
              </button>
            </form>
            {error && <div className="alert alert-error mt-16 mb-0">{error}</div>}
          </div>
        )}

        {tab === 'cache' && (
          <div className="panel panel-pad">
            <div className="panel-title"><span className="bar" />缓存查单</div>
            <div className="alert alert-info small">
              以下为当前浏览器（localStorage 中的 nova_orders）缓存的订单，点击可进入订单页。换设备请使用邮箱查询。
            </div>
          </div>
        )}

        {items && items.length === 0 && (
          <div className="empty-state"><div className="big">◇</div><p>{searched ? '该邮箱暂无关联订单' : '暂无订单'}</p></div>
        )}
        {tab === 'cache' && cacheItems.length === 0 && (
          <div className="empty-state"><div className="big">◇</div><p>本浏览器暂无缓存订单</p></div>
        )}

        {(tab === 'cache' ? cacheItems : (items || []))?.length > 0 && (
          <div className="order-list mt-16">
            {tab === 'cache'
              ? cacheItems.map((o) => (
                  <Link
                    to={`/orders/${o.order_no}?t=${o.access_token || ''}`}
                    className="order-row"
                    key={o.order_no}
                  >
                    <div className="order-main">
                      <div className="order-title">{o.snapshot?.product?.name || '数字商品'}</div>
                      <div className="order-meta">订单号 <code>{o.order_no}</code> · {formatDate(o.created_at)}</div>
                    </div>
                    <div className="order-amount">{formatPrice(o.snapshot?.total_amount_minor || 0)}</div>
                    <div className="order-status">
                      <span className="badge">{orderStatusLabels[o.order_status] || o.order_status}</span>
                      <span className="badge subtle">{deliveryStatusLabels[o.delivery_status] || o.delivery_status}</span>
                    </div>
                    <div className="order-arrow">→</div>
                  </Link>
                ))
              : items.map((o) => (
                  <Link
                    to={`/orders/${o.order_no}?t=${o.access_token || ''}`}
                    className="order-row"
                    key={o.order_no}
                  >
                    <div className="order-main">
                      <div className="order-title">{o.product_name || '数字商品'}</div>
                      <div className="order-meta">订单号 <code>{o.order_no}</code> · {formatDate(o.created_at)}</div>
                    </div>
                    <div className="order-amount">{formatPrice(o.amount_minor)}</div>
                    <div className="order-status">
                      <span className="badge">{orderStatusLabels[o.order_status] || o.order_status}</span>
                      <span className="badge subtle">{deliveryStatusLabels[o.delivery_status] || o.delivery_status}</span>
                    </div>
                    <div className="order-arrow">→</div>
                  </Link>
                ))}
          </div>
        )}
      </div>
    </>
  )
}
