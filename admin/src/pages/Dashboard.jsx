import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, fmtMoney, fmtDate, STATUS_LABEL } from '../components/Ui.jsx'

export default function Dashboard() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api.dashboard().then(setD).catch(e => setErr(e.message)) }, [])

  if (err) return <div className="alert error">{err}</div>
  if (!d) return <div className="center-loading">加载中…</div>

  const stats = [
    ['商品数', d.products, '◈'], ['在售报价', d.offers, '▦'],
    ['帮助文章', d.articles, '▤'], ['用户数', d.users, '◉'],
    ['订单数', d.orders, '▣'], ['已支付订单', d.paid_orders, '✓'],
    ['待交付', d.pending_delivery, '⏳'], ['可用卡密', d.available_codes, '▧'],
  ]
  return (
    <div>
      <div className="page-head"><h1>仪表盘</h1><p className="muted">商城运营数据概览</p></div>
      <div className="stat-grid">
        {stats.map(([label, val, icon]) => (
          <div className="stat" key={label}>
            <div className="stat-icon">{icon}</div>
            <div><div className="stat-val">{val ?? 0}</div><div className="stat-label">{label}</div></div>
          </div>
        ))}
      </div>
      <Card title="最近订单">
        {d.recent_orders?.length ? (
          <table className="table">
            <thead><tr><th>订单号</th><th>金额</th><th>状态</th><th>创建时间</th></tr></thead>
            <tbody>
              {d.recent_orders.map(o => (
                <tr key={o.order_no}>
                  <td><code>{o.order_no}</code></td>
                  <td>{fmtMoney(o.amount_minor)}</td>
                  <td><span className="tag">{STATUS_LABEL[o.order_status] || o.order_status}</span></td>
                  <td>{fmtDate(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="empty">暂无订单</div>}
      </Card>
    </div>
  )
}
