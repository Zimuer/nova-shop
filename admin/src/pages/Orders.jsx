import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Pagination, Empty, fmtMoney, fmtDate, STATUS_LABEL } from '../components/Ui.jsx'

export default function Orders() {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [detail, setDetail] = useState(null)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const load = () => api.orders(page, 10, status, keyword).then(setData).catch(e => setErr(e.message))
  useEffect(() => { load() }, [page, status])

  function search(e) { e.preventDefault(); setPage(1); load() }
  async function openDetail(id) {
    try { setDetail(await api.orderDetail(id)) } catch (e) { setErr(e.message) }
  }
  async function refund() {
    if (!confirm('确定标记该订单为已退款？此操作仅改状态，不会调用支付渠道退款接口。')) return
    try { await api.refund(detail.id, note); setDetail(null); load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head"><h1>订单管理</h1></div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        <form className="toolbar" onSubmit={search}>
          <select value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}>
            <option value="all">全部状态</option>
            <option value="pending_payment">待支付</option>
            <option value="paid">已支付</option>
            <option value="refunded">已退款</option>
          </select>
          <input placeholder="订单号 / 邮箱" value={keyword} onChange={e => setKeyword(e.target.value)} />
          <button className="btn">搜索</button>
        </form>
        {!data ? <div className="center-loading">加载中…</div> : data.items?.length ? (
          <>
            <table className="table">
              <thead><tr><th>订单号</th><th>邮箱</th><th>金额</th><th>支付状态</th><th>交付状态</th><th>创建时间</th><th>操作</th></tr></thead>
              <tbody>
                {data.items.map(o => (
                  <tr key={o.id}>
                    <td><code>{o.order_no}</code></td>
                    <td className="sub">{o.email}</td>
                    <td>{fmtMoney(o.amount_minor)}</td>
                    <td><span className={`tag ${o.order_status === 'paid' ? 'green' : 'gray'}`}>{STATUS_LABEL[o.order_status] || o.order_status}</span></td>
                    <td><span className="tag">{STATUS_LABEL[o.delivery_status] || o.delivery_status}</span></td>
                    <td className="sub">{fmtDate(o.created_at)}</td>
                    <td className="actions"><button className="link" onClick={() => openDetail(o.id)}>详情</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} pages={data.pages} onPage={setPage} />
          </>
        ) : <Empty />}
      </Card>

      {detail && (
        <Modal title={'订单详情 · ' + detail.order_no} onClose={() => setDetail(null)} width={720}>
          <div className="detail-grid">
            <div><label>订单号</label><div><code>{detail.order_no}</code></div></div>
            <div><label>邮箱</label><div>{detail.contact_email}</div></div>
            <div><label>金额</label><div>{fmtMoney(detail.total_amount_minor)}</div></div>
            <div><label>支付状态</label><div><span className="tag">{STATUS_LABEL[detail.order_status] || detail.order_status}</span></div></div>
            <div><label>交付状态</label><div><span className="tag">{STATUS_LABEL[detail.delivery_status] || detail.delivery_status}</span></div></div>
            <div><label>支付时间</label><div>{fmtDate(detail.paid_at)}</div></div>
          </div>
          <h4>订单项</h4>
          <table className="table compact">
            <thead><tr><th>商品</th><th>方案</th><th>渠道</th><th>版本</th><th>小计</th></tr></thead>
            <tbody>
              {(detail.items || []).map(i => (
                <tr key={i.id}>
                  <td className="sub">{(() => { try { return JSON.parse(i.product_snapshot).name } catch { return i.offer_id } })()}</td>
                  <td className="sub">{(() => { try { return JSON.parse(i.plan_snapshot).name } catch { return '—' } })()}</td>
                  <td>{i.method}</td><td>v{i.offer_version}</td><td>{fmtMoney(i.total_minor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h4>状态流水</h4>
          <div className="log-list">
            {(detail.status_logs || []).map(l => (
              <div key={l.id} className="log-row"><span className="tag">{l.domain}</span> {l.from_status || '—'} → {l.to_status} · {l.note} <span className="sub">{fmtDate(l.created_at)}</span></div>
            ))}
          </div>
          {detail.order_status === 'paid' && (
            <div className="refund-box">
              <input placeholder="退款备注（可选）" value={note} onChange={e => setNote(e.target.value)} />
              <button className="btn danger" onClick={refund}>标记已退款</button>
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
