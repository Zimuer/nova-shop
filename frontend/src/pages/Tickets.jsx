import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  lookupOrders, getTickets, createTicket, uploadTicketAttachments,
  replyTicket, closeTicket, markTicketViewed,
} from '../api/client.js'
import { formatPrice, formatDate, orderStatusLabels } from '../utils/format.js'

const PRIORITIES = [
  { value: '低', desc: '一般咨询' },
  { value: '中', desc: '影响正常使用' },
  { value: '高', desc: '购买或使用受阻' },
]
const ACCEPT = ['image/jpeg', 'image/png', 'video/mp4', 'video/webm']
const MAX_FILES = 5
const EMAIL_KEY = 'nova_ticket_email'
const TICKET_STATUS_LABEL = {
  pending: '待处理', open: '待接单', processing: '处理中', done: '已完成',
}

function fileSize(n) {
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB'
  return (n / 1024 / 1024).toFixed(1) + ' MB'
}

function splitRequirement(text) {
  const lines = String(text || '').split('\n')
  return {
    title: (lines[0] || '工单详情').replace(/^\[[^\]]+\]\s*/, ''),
    detail: lines.slice(1).join('\n').trim(),
  }
}

function attachmentKind(url = '') {
  if (/\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(url)) return 'image'
  if (/\.(mp4|webm)(\?|$)/i.test(url)) return 'video'
  return 'file'
}

export default function Tickets() {
  const [mode, setMode] = useState('submit')
  const [email, setEmail] = useState('')
  const [orders, setOrders] = useState(null)
  const [tickets, setTickets] = useState(null)
  const [queryDone, setQueryDone] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [priority, setPriority] = useState('中')
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitted, setSubmitted] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [expandedId, setExpandedId] = useState(null)
  const [preview, setPreview] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [replyBusy, setReplyBusy] = useState(false)
  const fileRef = useRef(null)

  const filesRef = useRef([])
  useEffect(() => { filesRef.current = files }, [files])
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), [])

  // 读取上次查询邮箱，刷新后也能直接显示未读角标
  useEffect(() => {
    const cached = localStorage.getItem(EMAIL_KEY)
    if (cached) {
      setEmail(cached)
      getTickets(cached).then((res) => {
        if (!res.error) setTickets(res.data?.items || [])
      })
    }
  }, [])

  // 每 30 秒静默刷新一次，管理端新回复会即时反映到「我的工单」角标
  useEffect(() => {
    if (!email.trim()) return undefined
    const timer = setInterval(() => {
      getTickets(email.trim()).then((res) => {
        if (!res.error) setTickets(res.data?.items || [])
      })
    }, 30000)
    return () => clearInterval(timer)
  }, [email])

  useEffect(() => {
    if (!preview) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setPreview(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  // 角标展示「有几个工单有新回复」，而不是回复条数
  const unreadTicketCount = (tickets || []).filter((t) => (t.unread_count || 0) > 0).length

  const addFiles = (picked) => {
    setError('')
    const list = Array.from(picked || [])
    if (!list.length) return
    if (files.length + list.length > MAX_FILES) {
      setError(`最多上传 ${MAX_FILES} 个附件`); return
    }
    for (const f of list) {
      if (!ACCEPT.includes(f.type)) { setError('仅支持 JPG / PNG / MP4 / WEBM 文件'); return }
      const limit = f.type.startsWith('image/') ? 8 : 48
      if (f.size > limit * 1024 * 1024) { setError('图片最大 8MB，视频最大 48MB'); return }
    }
    setFiles((prev) => [...prev, ...list.map((f) => ({
      id: Math.random().toString(36).slice(2),
      file: f, name: f.name, size: f.size, type: f.type, url: URL.createObjectURL(f),
    }))])
    if (fileRef.current) fileRef.current.value = ''
  }

  const removeFile = (id) => {
    const target = files.find((f) => f.id === id)
    if (target) URL.revokeObjectURL(target.url)
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }

  const findOrders = async (e) => {
    e?.preventDefault?.()
    setError(''); setNotice('')
    if (!email.trim()) { setError('请先填写下单邮箱'); return }
    setBusy(true)
    try {
      const res = await lookupOrders(email.trim())
      if (res.error) { setError(res.error.message); return }
      setOrders(res.data?.items || [])
      if (!res.data?.items?.length) setNotice('该邮箱暂无关联订单，可先去查订单页确认。')
    } catch (err) {
      setError(err?.message || '查询失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  const refreshTickets = async (silent = false) => {
    if (!email.trim()) return []
    if (!silent) setBusy(true)
    try {
      const res = await getTickets(email.trim())
      if (res.error) {
        if (!silent) setError(res.error.message)
        return []
      }
      const items = res.data?.items || []
      setTickets(items)
      return items
    } catch (err) {
      if (!silent) setError(err?.message || '查询失败，请稍后重试')
      return []
    } finally {
      if (!silent) setBusy(false)
    }
  }

  const findTickets = async (e) => {
    e?.preventDefault?.()
    setError('')
    if (!email.trim()) { setError('请先填写下单邮箱'); return }
    localStorage.setItem(EMAIL_KEY, email.trim())
    await refreshTickets()
    setQueryDone(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(''); setNotice(''); setSubmitted(null)
    if (!email.trim()) { setError('请填写下单邮箱'); return }
    if (!selectedOrder) { setError('请选择关联订单'); return }
    if (!title.trim() || !content.trim()) { setError('请填写工单标题与问题详情'); return }
    setBusy(true)
    try {
      const res = await createTicket({
        email: email.trim(), orderNo: selectedOrder, title: title.trim(), content: content.trim(), priority,
      })
      if (res.error) { setError(res.error.message || '工单提交失败，请稍后重试'); return }
      const ticketId = res.data?.id
      if (ticketId && files.length) {
        const up = await uploadTicketAttachments(ticketId, files.map((f) => f.file), email.trim())
        if (up.error) setNotice('工单已提交，但附件上传失败，请重新提交工单并上传。')
      }
      localStorage.setItem(EMAIL_KEY, email.trim())
      setSubmitted({ id: ticketId, orderNo: selectedOrder })
      setTitle(''); setContent(''); setFiles([]); setSelectedOrder(''); setPriority('中')
      setMode('mine')
      setExpandedId(ticketId || null)
      await refreshTickets(true)
    } catch (err) {
      setError(err?.message || '提交失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  const toggleTicket = async (t) => {
    if (expandedId === t.id) { setExpandedId(null); return }
    setExpandedId(t.id)
    setReplyText('')
    setTickets((prev) => (prev || []).map((x) => (x.id === t.id ? { ...x, unread_count: 0 } : x)))
    await markTicketViewed(t.id, email.trim())
    await refreshTickets(true)
  }

  const submitTicketReply = async (t) => {
    if (!replyText.trim()) { setError('请先填写回复内容'); return }
    setReplyBusy(true); setError('')
    try {
      const res = await replyTicket(t.id, email.trim(), replyText.trim())
      if (res.error) { setError(res.error.message || '回复失败，请稍后重试'); return }
      setReplyText('')
      setNotice('回复已提交，客服会继续跟进。')
      await refreshTickets(true)
    } catch (err) {
      setError(err?.message || '回复失败，请稍后重试')
    } finally {
      setReplyBusy(false)
    }
  }

  const closeMyTicket = async (t) => {
    if (!window.confirm('确定关闭该工单吗？关闭后表示你已确认工单完成。')) return
    setBusy(true); setError('')
    try {
      const res = await closeTicket(t.id, email.trim())
      if (res.error) { setError(res.error.message || '关闭失败，请稍后重试'); return }
      setNotice(`工单 ${t.id} 已关闭，感谢你的确认。`)
      setExpandedId(null)
      await refreshTickets(true)
    } catch (err) {
      setError(err?.message || '关闭失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  const selected = orders?.find((o) => o.order_no === selectedOrder)
  const pageTitle = mode === 'submit' ? '提交工单' : mode === 'mine' ? '我的工单' : '查询工单'

  return (
    <div className="container section-sm">
      <div className="tk-head">
        <div className="tk-eyebrow">GUEST SUPPORT</div>
        <h1>{pageTitle}</h1>
        <p>游客填写下单邮箱，选择购买过的订单后即可提交、查看和继续回复工单。</p>
        <div className="tk-tabs">
          <button className={mode === 'submit' ? 'active' : ''} onClick={() => setMode('submit')}>提交工单</button>
          <button className={mode === 'mine' ? 'active' : ''} onClick={() => setMode('mine')}>
            我的工单
            {unreadTicketCount > 0 && <span className="tk-tab-badge">{unreadTicketCount}</span>}
          </button>
          <button className={mode === 'query' ? 'active' : ''} onClick={() => { setMode('query'); setQueryDone(false) }}>查询工单</button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      {submitted && (
        <div className="tk-success-card">
          <span className="tk-success-icon">✓</span>
          <div className="tk-success-copy">
            <strong>工单提交成功</strong>
            <span>工单编号 <b>{submitted.id}</b> · 订单 {submitted.orderNo} · 客服会尽快跟进</span>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('mine')}>查看我的工单</button>
        </div>
      )}

      <div className="tk-layout">
        {mode === 'submit' && (
          <form className="tk-main" onSubmit={submit}>
            <section className="tk-step">
              <div className="tk-step-head">
                <span className="tk-num">1</span>
                <div><h2>选择购买过的订单</h2><p>填写下单时使用的邮箱，关联已付款订单。</p></div>
              </div>
              <label className="field-label">下单联系方式</label>
              <div className="tk-email-row">
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="输入下单时填写的邮箱" />
                <button type="button" className="btn btn-primary" onClick={findOrders} disabled={busy}>立即查询</button>
              </div>
              {orders && (
                <div className="tk-orders">
                  {orders.length === 0 ? <div className="tk-empty">该邮箱暂无关联订单</div> : orders.map((o) => (
                    <button type="button" key={o.order_no}
                      className={`tk-order ${selectedOrder === o.order_no ? 'active' : ''}`}
                      onClick={() => setSelectedOrder(o.order_no)}>
                      <span className="tk-radio" />
                      <span className="tk-order-info">
                        <strong>{o.product_name || '数字商品'}</strong>
                        <small>订单号 {o.order_no} · {formatDate(o.created_at)} · {orderStatusLabels[o.order_status] || o.order_status}</small>
                      </span>
                      <span className="tk-order-price">{formatPrice(o.amount_minor)}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="tk-step">
              <div className="tk-step-head">
                <span className="tk-num">2</span>
                <div><h2>说明具体情况</h2><p>标题简明，正文尽量包含完整信息。</p></div>
              </div>

              <label className="field-label">优先级</label>
              <div className="tk-priorities">
                {PRIORITIES.map((p) => (
                  <button type="button" key={p.value}
                    className={`tk-priority ${priority === p.value ? 'active' : ''}`}
                    onClick={() => setPriority(p.value)}>
                    <span className="tk-radio" />
                    <span><strong>{p.value}</strong><small>{p.desc}</small></span>
                  </button>
                ))}
              </div>

              <div className="field">
                <label className="field-label">工单标题</label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="简要描述遇到的问题" />
              </div>
              <div className="field">
                <label className="field-label">问题详情 / 补充回复</label>
                <textarea className="textarea" rows={5} value={content} onChange={(e) => setContent(e.target.value)}
                  placeholder="描述问题、发生时间与已尝试的操作（请勿提交密码或完整卡密）" />
              </div>

              <label className="field-label">添加图片 / 视频</label>
              <div className={`tk-dropzone ${dragging ? 'dragging' : ''}`}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files) }}>
                <div className="tk-upload-icon">＋</div>
                <div><strong>点击选择文件</strong>，或将文件拖拽到这里</div>
                <small>最多 {MAX_FILES} 个；图片 8MB、视频 48MB；支持 JPG / PNG / MP4 / WEBM</small>
              </div>
              <input ref={fileRef} type="file" multiple hidden accept="image/jpeg,image/png,video/mp4,video/webm"
                onChange={(e) => addFiles(e.target.files)} />
              {files.length > 0 && (
                <div className="tk-files">
                  {files.map((f) => (
                    <div className="tk-file" key={f.id}>
                      {f.type.startsWith('image/') ? <img src={f.url} alt={f.name} /> : <video src={f.url} muted />}
                      <div className="tk-file-info">
                        <strong title={f.name}>{f.name}</strong>
                        <small>{fileSize(f.size)}</small>
                      </div>
                      <button type="button" className="tk-file-remove" onClick={() => removeFile(f.id)} aria-label="移除附件">×</button>
                    </div>
                  ))}
                </div>
              )}

              <div className="tk-submit-row">
                <span className="small muted">工单由管理员处理，请勿提交密码或完整卡密。</span>
                <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
                  {busy ? '提交中…' : '提交工单 / 回复'}
                </button>
              </div>
            </section>
          </form>
        )}

        {mode === 'mine' && (
          <div className="tk-main">
            <section className="tk-step">
              <div className="tk-step-head">
                <span className="tk-num">✓</span>
                <div>
                  <h2>我的工单</h2>
                  <p>{email ? `当前邮箱：${email}` : '请先到「查询工单」填写下单邮箱'}</p>
                </div>
              </div>
              {!tickets ? (
                <div className="tk-empty">
                  还没有加载工单。
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('query')}>去查询工单</button>
                </div>
              ) : tickets.length === 0 ? (
                <div className="tk-empty">该邮箱暂无工单记录</div>
              ) : (
                <div className="tk-ticket-list">
                  {tickets.map((t) => {
                    const req = splitRequirement(t.requirement)
                    const expanded = expandedId === t.id
                    return (
                      <div className={`tk-ticket ${expanded ? 'expanded' : ''}`} key={t.id}>
                        <div className="flex-between">
                          <strong>{req.title}</strong>
                          <div className="tk-ticket-badges">
                            {t.unread_count > 0 && <span className="tk-unread-badge">{t.unread_count} 条新回复</span>}
                            <span className="badge">{TICKET_STATUS_LABEL[t.status] || t.status}</span>
                          </div>
                        </div>
                        <p className="small muted mb-0">{req.detail}</p>
                        <div className="tk-ticket-meta">
                          工单号 {t.id} · 订单 {t.order_id || '—'} · {formatDate(t.created_at)}
                          {(t.attachments || []).length > 0 && ` · ${t.attachments.length} 个附件`}
                        </div>
                        {(t.attachments || []).length > 0 && (
                          <div className="tk-ticket-files">
                            {t.attachments.map((a, i) => {
                              const kind = attachmentKind(a.file_url)
                              if (kind === 'file') {
                                return (
                                  <a key={i} className="tk-file-thumb" href={a.file_url} target="_blank" rel="noreferrer" title={a.file_name}>
                                    <span className="tk-file-fallback">文件</span>
                                    <span className="tk-file-thumb-name">{a.file_name}</span>
                                  </a>
                                )
                              }
                              return (
                                <button key={i} type="button" className="tk-file-thumb" onClick={() => setPreview(a)} title={`查看 ${a.file_name}`}>
                                  {kind === 'image'
                                    ? <img src={a.file_url} alt={a.file_name} />
                                    : <video src={a.file_url} muted />}
                                  <span className="tk-file-thumb-name">{a.file_name}</span>
                                </button>
                              )
                            })}
                          </div>
                        )}
                        <div className="tk-ticket-actions">
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => toggleTicket(t)}>
                            {expanded ? '收起' : '查看详情 / 回复'}
                          </button>
                        </div>

                        {expanded && (
                          <div className="tk-ticket-expanded">
                            {(t.replies || []).length > 0 ? (
                              <div className="tk-replies">
                                {t.replies.map((r, i) => (
                                  <div className={`tk-reply ${r.role === 'user' ? 'mine' : ''}`} key={i}>
                                    <div className="tk-reply-head">
                                      <strong>{r.role === 'user' ? '我' : '客服'}</strong>
                                      <span>{formatDate(r.created_at)}</span>
                                    </div>
                                    <p>{r.content}</p>
                                  </div>
                                ))}
                              </div>
                            ) : <div className="tk-empty">暂无回复</div>}

                            {t.status === 'done' ? (
                              <div className="tk-closed-tip">你已关闭该工单，工单已完成。如有新问题请重新提交工单。</div>
                            ) : (
                              <div className="tk-inline-reply">
                                <textarea className="textarea" rows={3} value={replyText}
                                  onChange={(e) => setReplyText(e.target.value)}
                                  placeholder="继续补充问题或回复客服…" />
                                <div className="tk-inline-reply-actions">
                                  <button type="button" className="btn btn-danger btn-sm" onClick={() => closeMyTicket(t)} disabled={busy}>关闭工单</button>
                                  <button type="button" className="btn btn-primary btn-sm" onClick={() => submitTicketReply(t)} disabled={replyBusy || !replyText.trim()}>
                                    {replyBusy ? '提交中…' : '提交回复'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {mode === 'query' && (
          <div className="tk-main">
            <section className="tk-step">
              <div className="tk-step-head">
                <span className="tk-num">1</span>
                <div><h2>查询我的工单</h2><p>填写下单邮箱，查看该邮箱关联的工单与客服回复。</p></div>
              </div>
              <form className="tk-email-row" onSubmit={findTickets}>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="输入下单时填写的邮箱" />
                <button type="submit" className="btn btn-primary" disabled={busy}>立即查询</button>
              </form>
              {queryDone && (
                <div className="tk-query-result">
                  <div>
                    <strong>查询完成</strong>
                    <span className="small muted">共找到 {tickets?.length || 0} 条工单{unreadTicketCount > 0 ? `，其中 ${unreadTicketCount} 个工单有新回复` : ''}</span>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('mine')}>进入我的工单</button>
                </div>
              )}
            </section>
          </div>
        )}

        <aside className="tk-summary">
          <div className="tk-summary-eyebrow">ORDER MATCH</div>
          <h2>提交前确认</h2>
          <dl>
            <div><dt>当前身份</dt><dd>游客</dd></div>
            <div><dt>下单邮箱</dt><dd>{email || '尚未填写'}</dd></div>
            <div><dt>关联订单</dt><dd>{selected?.order_no || '尚未选择'}</dd></div>
            <div><dt>优先级</dt><dd>{priority}</dd></div>
            <div><dt>附件数量</dt><dd>{files.length} 个</dd></div>
            <div><dt>待查看工单</dt><dd>{unreadTicketCount} 个</dd></div>
          </dl>
          <p className="tk-summary-tip">提交后可在「我的工单」中继续回复，确认完成后由你关闭工单。</p>
        </aside>
      </div>

      <p className="muted small mt-16">
        也可以先查看 <Link to="/help">帮助中心</Link> 或 <Link to="/tutorials">图文教程</Link>，或许已有答案。
      </p>

      {preview && (
        <div className="tk-lightbox" onClick={() => setPreview(null)}>
          <div className="tk-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <div className="tk-lightbox-head">
              <strong>{preview.file_name}</strong>
              <div className="tk-lightbox-actions">
                <a className="btn btn-outline btn-sm" href={preview.file_url} target="_blank" rel="noreferrer">新窗口打开</a>
                <button type="button" className="tk-lightbox-close" onClick={() => setPreview(null)} aria-label="关闭预览">×</button>
              </div>
            </div>
            {attachmentKind(preview.file_url) === 'video'
              ? <video src={preview.file_url} controls autoPlay />
              : <img src={preview.file_url} alt={preview.file_name} />}
          </div>
        </div>
      )}
    </div>
  )
}
