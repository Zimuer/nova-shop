import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Empty, Modal, fmtDate, STATUS_LABEL } from '../components/Ui.jsx'

function splitRequirement(text) {
  const lines = String(text || '').split('\n')
  return {
    title: (lines[0] || '工单详情').replace(/^\[[^\]]+\]\s*/, ''),
    detail: lines.slice(1).join('\n').trim(),
  }
}

export default function Tickets() {
  const [list, setList] = useState(null)
  const [status, setStatus] = useState('all')
  const [err, setErr] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api.tickets(status).then(setList).catch(e => setErr(e.message))
  useEffect(() => { load() }, [status])

  async function open(t) {
    setErr('')
    setDetail(null)
    setReply('')
    setDetailLoading(true)
    try { setDetail(await api.ticketDetail(t.id)) }
    catch (e) { setErr(e.message) }
    finally { setDetailLoading(false) }
  }

  async function changeStatus(t, next) {
    setBusy(true); setErr('')
    try {
      await api.updateTicket(t.id, next, t.assignee || '管理员')
      await load()
      if (detail?.id === t.id) setDetail({ ...detail, status: next })
    } catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  async function submitReply() {
    if (!detail || !reply.trim()) { setErr('请先填写回复内容'); return }
    setBusy(true); setErr('')
    try {
      await api.replyTicket(detail.id, reply.trim(), '管理员')
      setReply('')
      setDetail(await api.ticketDetail(detail.id))
      await load()
    } catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  const detailView = detail ? splitRequirement(detail.requirement) : null

  return (
    <div>
      <div className="page-head">
        <h1>工单</h1>
        <select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="all">全部</option>
          <option value="pending">待处理</option>
          <option value="open">待接单</option>
          <option value="processing">处理中</option>
          <option value="done">已完成</option>
        </select>
      </div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        {!list ? <div className="center-loading">加载中…</div> : list.length ? (
          <table className="table">
            <thead><tr><th>ID</th><th>订单</th><th>联系方式</th><th>需求</th><th>状态</th><th>负责人</th><th>创建时间</th><th>操作</th></tr></thead>
            <tbody>
              {list.map(t => {
                const req = splitRequirement(t.requirement)
                return (
                  <tr key={t.id}>
                    <td>{t.id}</td><td className="sub">{t.order_id || '—'}</td><td>{t.contact}</td>
                    <td className="sub" style={{ maxWidth: 240 }}>{req.title}</td>
                    <td><span className={`tag ${t.status === 'done' ? 'green' : t.status === 'processing' ? 'orange' : 'gray'}`}>{STATUS_LABEL[t.status] || t.status}</span></td>
                    <td>{t.assignee || '—'}</td><td className="sub">{fmtDate(t.created_at)}</td>
                    <td className="actions">
                      <button className="link" onClick={() => open(t)}>查看 / 回复</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : <Empty />}
      </Card>

      {detail && (
        <Modal title={`工单 #${detail.id} · ${detailView.title}`} onClose={() => setDetail(null)} width={760}>
          {detailLoading ? <div className="center-loading">加载中…</div> : (
            <div className="ticket-detail">
              <div className="ticket-detail-head">
                <div className="ticket-detail-grid">
                  <div><span>状态</span><strong>{STATUS_LABEL[detail.status] || detail.status}</strong></div>
                  <div><span>联系方式</span><strong>{detail.contact}</strong></div>
                  <div><span>关联订单</span><strong>{detail.order_no || detail.order_id || '—'}</strong></div>
                  <div><span>负责人</span><strong>{detail.assignee || '未分配'}</strong></div>
                  <div><span>创建时间</span><strong>{fmtDate(detail.created_at)}</strong></div>
                  <div><span>最后更新</span><strong>{fmtDate(detail.updated_at)}</strong></div>
                </div>
                <div className="ticket-status-actions">
                  {detail.status !== 'processing' && detail.status !== 'done' && (
                    <button className="btn" disabled={busy} onClick={() => changeStatus(detail, 'processing')}>标记处理中</button>
                  )}
                  {detail.status === 'done' && <span className="muted small">用户已关闭工单</span>}
                </div>
              </div>

              <div className="ticket-block">
                <h4>问题详情</h4>
                <pre className="ticket-pre">{detailView.detail || detail.requirement}</pre>
              </div>

              <div className="ticket-block">
                <h4>附件（{(detail.attachments || []).length}）</h4>
                {(detail.attachments || []).length ? (
                  <div className="ticket-files">
                    {detail.attachments.map(a => {
                      const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(a.file_name || a.file_url || '')
                      const isVideo = /\.(mp4|webm)$/i.test(a.file_name || a.file_url || '')
                      return (
                        <a className="ticket-file" key={a.id} href={a.file_url} target="_blank" rel="noreferrer">
                          {isImage ? <img src={a.file_url} alt={a.file_name} /> : isVideo ? <video src={a.file_url} muted /> : <span>文件</span>}
                          <span className="ticket-file-name">{a.file_name}</span>
                        </a>
                      )
                    })}
                  </div>
                ) : <div className="muted small">用户未上传附件</div>}
              </div>

              <div className="ticket-block">
                <h4>客服回复（{(detail.replies || []).length}）</h4>
                {(detail.replies || []).length ? (
                  <div className="ticket-replies">
                    {detail.replies.map(r => (
                      <div className="ticket-reply" key={r.id}>
                        <div className="ticket-reply-head"><strong>{r.role === 'user' ? `用户 · ${r.author}` : (r.author || '管理员')}</strong><span className="sub">{fmtDate(r.created_at)}</span></div>
                        <p>{r.content}</p>
                      </div>
                    ))}
                  </div>
                ) : <div className="muted small">暂无回复，可在下方添加。</div>}
              </div>

              {detail.status === 'done' ? (
                <div className="ticket-block muted small">用户已关闭工单，无需继续回复。</div>
              ) : (
                <div className="reply-composer">
                  <div className="reply-composer-head">
                    <span className="reply-avatar">客</span>
                    <div>
                      <strong>新增回复</strong>
                      <small>回复内容会同步展示给用户，提交后工单自动进入处理中。</small>
                    </div>
                  </div>
                  <textarea
                    className="reply-textarea"
                    rows={4}
                    value={reply}
                    onChange={e => setReply(e.target.value)}
                    placeholder="填写处理说明或回复用户的内容…"
                  />
                  <div className="reply-composer-foot">
                    <span className="muted small">请勿在回复中包含密码或完整卡密</span>
                    <div className="reply-actions">
                      <button className="btn" onClick={() => setDetail(null)}>关闭</button>
                      <button className="btn primary" onClick={submitReply} disabled={busy || !reply.trim()}>
                        {busy ? '提交中…' : '提交回复'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
