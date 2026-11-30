import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getOrder, simulatePayment, submitDelivery, getDemoQr } from '../api/client.js'
import { Loading } from '../utils/useApi.jsx'
import { formatPrice, formatByMethod, formatDate, orderStatusLabels, deliveryStatusLabels, methodLabels, formatCountdown, isVisibleMethod } from '../utils/format.js'

export default function Order() {
  const { no } = useParams()
  const [params] = useSearchParams()
  const token = params.get('t') || ''

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [now, setNow] = useState(Date.now())
  const [copied, setCopied] = useState('')
  const [qrUri, setQrUri] = useState(null)
  const expiryReloaded = useRef(false)

  const load = async () => {
    const res = await getOrder(no, token)
    if (res.error) { setError(res.error.message); setLoading(false); return }
    setOrder(res.data)
    setLoading(false)
    // 演示模式：拉取二维码 data URI 展示（真实渠道则展示 checkout_url）
    const p = res.data.payment
    if (p && p.demo && !p.checkout_url) {
      const q = await getDemoQr(no, res.data.snapshot?.total_amount_minor || 0)
      if (q.data?.qr_data_uri) setQrUri(q.data.qr_data_uri)
    }
  }

  useEffect(() => { load() }, [no, token])
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  // 支付时限到点后自动重拉一次，拿到服务端确认的 closed 状态（只刷新一次）
  useEffect(() => {
    if (expiryReloaded.current || !order || order.order_status === 'paid') return
    const exp = order.expires_at || order.payment?.expire_at
    if (!exp || new Date(exp).getTime() > now) return
    expiryReloaded.current = true
    const t = setTimeout(() => load(), 1500)
    return () => clearTimeout(t)
  }, [now, order])

  const copy = (text, key) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1600) }).catch(() => {})
  }

  const handlePay = async () => {
    setBusy(true); setActionError('')
    const res = await simulatePayment(no)
    setBusy(false)
    if (res.error) { setActionError(res.error.message); return }
    setOrder(res.data)
  }

  const handleDeliver = async (payload) => {
    setBusy(true); setActionError('')
    const res = await submitDelivery(no, payload)
    setBusy(false)
    if (res.error) { setActionError(res.error.message); return }
    setOrder(res.data)
  }

  if (loading) return <div className="container section"><Loading text="读取订单…" /></div>
  if (error || !order) return (
    <div className="container section">
      <div className="empty-state"><div className="big">◇</div><p>{error || '订单不存在'}</p><Link to="/help/find-order" className="btn btn-outline btn-sm">如何找回订单？</Link></div>
    </div>
  )

  const snap = order.snapshot || {}
  const paid = order.order_status === 'paid'
  const delivered = order.delivery_status === 'succeeded'
  const methodIsCrypto = String(snap.method || '').startsWith('usdt')
  const methodLabel = isVisibleMethod(snap.method) ? methodLabels[snap.method] : '在线支付'
  const expiredAt = order.expires_at || order.payment?.expire_at
  const expireMs = expiredAt ? new Date(expiredAt).getTime() - now : 0
  const closed = order.order_status === 'closed' || (!paid && expiredAt && expireMs <= 0)

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '订单查询', to: '/help/find-order' }, { label: order.order_no }]} />
        <h1>订单详情</h1>
        <p>下单时间：{formatDate(order.created_at)} · 联系邮箱：{order.email}</p>
      </div>

      <div className="container section-sm">
        {actionError && <div className="alert alert-error">{actionError}</div>}

        <div className="detail-layout">
          <div>
            {/* 双状态机展示 */}
            <div className="panel panel-pad">
              <div className="status-hero">
                <div className={`status-icon ${delivered ? 'success' : paid ? 'info' : closed ? 'error' : 'pending'}`}>
                  {delivered ? '✓' : paid ? '↻' : closed ? '×' : '◷'}
                </div>
                <h2>{delivered ? '交付已完成' : paid ? '支付成功，正在交付' : closed ? '订单已关闭' : '等待支付'}</h2>
                <p>{delivered
                  ? '商品已交付，详情见下方交付信息。'
                  : paid
                    ? '付款成功不代表交付已完成，请按下方提示继续操作。'
                    : closed
                      ? '订单因支付超时已自动关闭，如需购买请重新下单。'
                      : '请按订单提示完成支付，支付时限到期后订单会自动关闭。'}</p>
              </div>

              <div className="status-grid">
                <div className="status-box">
                  <div className="status-box-label">订单状态（支付域）</div>
                  <div className="status-box-value">{orderStatusLabels[order.order_status] || order.order_status}</div>
                </div>
                <div className="status-box">
                  <div className="status-box-label">交付状态（交付域）</div>
                  <div className="status-box-value text-primary">{deliveryStatusLabels[order.delivery_status] || order.delivery_status}</div>
                </div>
              </div>

              <ul className="timeline">
                <li><span className="timeline-dot done">✓</span><div className="timeline-body"><strong>订单已创建</strong><p>{formatDate(order.created_at)} · 商品与价格已快照</p></div></li>
                <li><span className={`timeline-dot ${paid ? 'done' : 'current'}`}>{paid ? '✓' : '2'}</span><div className="timeline-body"><strong>完成支付</strong><p>{paid ? `支付于 ${formatDate(order.paid_at)} 确认` : `等待 ${methodLabel} 到账确认`}</p></div></li>
                <li><span className={`timeline-dot ${delivered ? 'done' : paid ? 'current' : ''}`}>{delivered ? '✓' : '3'}</span><div className="timeline-body"><strong>商品交付</strong><p>{delivered ? '交付物已生成' : deliveryStatusLabels[order.delivery_status]}</p></div></li>
              </ul>
            </div>

            {/* 订单已关闭提示 */}
            {closed && !paid && (
              <div className="panel panel-pad mt-16">
                <div className="panel-title"><span className="bar" />订单已关闭</div>
                <div className="alert alert-error small">
                  该订单未在支付时限内完成付款，已自动关闭。如已完成付款，请联系客服核实处理。
                </div>
                <Link to="/" className="btn btn-outline btn-sm mt-16">返回首页重新下单</Link>
              </div>
            )}

            {/* 支付区 */}
            {!paid && !closed && (
              <div className="panel panel-pad mt-16">
                <div className="panel-title"><span className="bar" />完成支付</div>
                <div className="alert alert-warn small">
                  {order.payment?.instruction || '请完成支付后回到本页查看状态。'}
                  {expireMs > 0 && <span className="right">支付剩余 {formatCountdown(expireMs)}</span>}
                </div>
                <div className="qr-box">
                  {qrUri ? (
                    <img src={qrUri} alt="支付二维码" className="qr-image" />
                  ) : order.payment?.qr_code_url && !order.payment.qr_code_url.startsWith('/') ? (
                    <img src={order.payment.qr_code_url} alt="支付二维码" className="qr-image" />
                  ) : (
                    <div className="qr-placeholder">二维码<br />占位</div>
                  )}
                  <div className="qr-text">
                    <h4>{methodLabel}{order.payment?.mode && <span className="badge subtle" style={{ marginLeft: 8 }}>{order.payment.mode}</span>}</h4>
                    {methodIsCrypto ? (
                      <>
                        <p>网络：<strong>{order.payment?.network}</strong></p>
                        <p>金额：<strong>{formatByMethod(snap.total_amount_minor, snap.method)}</strong></p>
                        <div className="kv" style={{ maxWidth: 340 }}>
                          <span className="k small">地址</span>
                          <span className="v small">{order.payment?.address}</span>
                        </div>
                        <button className="btn btn-ghost btn-sm mt-8" onClick={() => copy(order.payment?.address, 'addr')}>{copied === 'addr' ? '已复制' : '复制地址'}</button>
                      </>
                    ) : (
                      <>
                        <p>应付金额：<strong>{formatPrice(order.total_amount_minor ?? snap.total_amount_minor)}</strong></p>
                        {order.payment?.checkout_url ? (
                          <p><a href={order.payment.checkout_url} className="btn btn-primary btn-sm" target="_blank" rel="noreferrer">前往收银台支付 ↗</a></p>
                        ) : (
                          <p>请用手机扫描二维码完成付款，付款后回到本页查看状态。</p>
                        )}
                        <p className="muted small">实际到账以渠道回调为准，本演示环境可点下方按钮模拟。</p>
                      </>
                    )}
                  </div>
                </div>
                <button className="btn btn-primary btn-lg btn-block" onClick={handlePay} disabled={busy}>
                  {busy ? <><span className="spinner" />确认中…</> : '模拟支付成功（演示）'}
                </button>
              </div>
            )}

            {/* 交付区 */}
            {paid && <DeliveryPanel order={order} onDeliver={handleDeliver} busy={busy} copy={copy} copied={copied} />}

            <div className="panel panel-pad mt-16">
              <div className="panel-title"><span className="bar" />订单信息</div>
              <div className="kv-list">
                <div className="kv"><span className="k">订单号</span><span className="v">{order.order_no}</span></div>
                <div className="kv"><span className="k">联系邮箱</span><span className="v">{order.email}</span></div>
                <div className="kv"><span className="k">支付方式</span><span className="v">{methodLabel}</span></div>
                <div className="kv"><span className="k">报价版本</span><span className="v">v{snap.offer_version}</span></div>
                <div className="kv"><span className="k">支付时间</span><span className="v">{formatDate(order.paid_at)}</span></div>
                <div className="kv"><span className="k">request_id</span><span className="v small">{order.request_id || '—'}</span></div>
              </div>
              <div className="alert alert-info small mt-16 mb-0">
                订单链接包含访问凭据，拿到链接的人都能查看和操作此订单，请勿转发。
              </div>
            </div>
          </div>

          {/* 摘要侧栏 */}
          <div>
            <div className="panel panel-pad" style={{ position: 'sticky', top: 86 }}>
              <div className="panel-title"><span className="bar" />商品摘要</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>{snap.product?.name || '数字商品'}</div>
              <div className="small muted" style={{ marginBottom: 16 }}>{snap.plan?.name || '商品方案'} · {snap.quantity ?? 1} 件</div>
              <div className="summary-row"><span className="label">商品金额</span><span className="value">{formatPrice(snap.unit_price_minor ?? snap.total_amount_minor)}</span></div>
              {order.discount_minor > 0 && (
                <div className="summary-row discount-row"><span className="label">优惠抵扣{order.coupon ? ` · ${order.coupon.code || order.coupon}` : ''}</span><span className="value">-{formatPrice(order.discount_minor)}</span></div>
              )}
              <div className="summary-row"><span className="label">快照版本</span><span className="value">v{snap.offer_version}</span></div>
              <div className="summary-total">
                <span className="label">实付</span>
                <span className="total-amount">{formatPrice(order.total_amount_minor ?? snap.total_amount_minor)}</span>
              </div>
              <div className="mt-16">
                <Link to="/help/refund" className="btn btn-outline btn-sm btn-block">申请售后 / 退款</Link>
              </div>
              <div className="mt-8">
                <Link to="/help/find-order" className="btn btn-ghost btn-sm btn-block">订单找回说明</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function DeliveryPanel({ order, onDeliver, busy, copy, copied }) {
  const mode = order.snapshot.delivery_mode
  const payload = order.delivery_payload

  if (payload?.type === 'redeem_code') {
    return (
      <div className="panel panel-pad mt-16">
        <div className="panel-title"><span className="bar" />你的激活码</div>
        <div className="alert alert-success small">激活码已从卡密池取出，库存同步减一。请妥善保管。</div>
        <div className="code-box">
          <span>{payload.code}</span>
          <button onClick={() => copy(payload.code, 'code')}>{copied === 'code' ? '已复制' : '复制'}</button>
        </div>
        <p className="small muted mt-8">兑换方式见 <Link to="/help/activation">激活码兑换说明</Link>。</p>
      </div>
    )
  }

  if (payload?.type === 'download_link') {
    return (
      <div className="panel panel-pad mt-16">
        <div className="panel-title"><span className="bar" />下载链接已生成</div>
        <div className="alert alert-success small">链接 7 天内有效，可随时回到本页重新生成。</div>
        <div className="code-box" style={{ fontSize: 14 }}>
          <span>{payload.url}</span>
          <button onClick={() => copy(payload.url, 'link')}>{copied === 'link' ? '已复制' : '复制'}</button>
        </div>
        <p className="small muted mt-8">链接过期时间：{formatDate(payload.expires_at)}</p>
      </div>
    )
  }

  if (payload?.type === 'activation') {
    return (
      <div className="panel panel-pad mt-16">
        <div className="panel-title"><span className="bar" />开通结果</div>
        <div className="alert alert-success small">已为账号 <strong>{payload.account}</strong> 完成开通。账号检测与开通为两个独立步骤，本单均已通过。</div>
      </div>
    )
  }

  if (payload?.type === 'ticket') {
    return (
      <div className="panel panel-pad mt-16">
        <div className="panel-title"><span className="bar" />工单已创建</div>
        <div className="alert alert-warn small">客服将在工作日 30 分钟内联系你。订单页的「处理中」表示工单已创建，不代表服务已完成。</div>
        <div className="kv-list">
          <div className="kv"><span className="k">联系方式</span><span className="v">{payload.contact}</span></div>
          <div className="kv"><span className="k">需求描述</span><span className="v">{payload.requirement}</span></div>
        </div>
      </div>
    )
  }

  // 尚未提交交付信息
  if (mode === 'activation') {
    return <ActivationForm onSubmit={onDeliver} busy={busy} />
  }
  if (mode === 'manual') {
    return <TicketForm onSubmit={onDeliver} busy={busy} />
  }
  return (
    <div className="panel panel-pad mt-16">
      <div className="panel-title"><span className="bar" />正在交付</div>
      <div className="alert alert-info small">系统正在处理交付，请稍候刷新本页。</div>
      <button className="btn btn-primary" onClick={() => onDeliver({})} disabled={busy}>
        {busy ? <><span className="spinner" />领取中…</> : '立即领取'}
      </button>
    </div>
  )
}

function ActivationForm({ onSubmit, busy }) {
  const [account, setAccount] = useState('')
  return (
    <div className="panel panel-pad mt-16">
      <div className="panel-title"><span className="bar" />填写开通账号</div>
      <div className="alert alert-info small">只需填写你的注册邮箱。<strong>我们不会索要密码、验证码或任何登录凭证。</strong></div>
      <div className="field">
        <label className="field-label">Nova 账号注册邮箱</label>
        <input className="input" type="email" value={account} onChange={(e) => setAccount(e.target.value)} placeholder="you@example.com" />
      </div>
      <button className="btn btn-primary btn-block" onClick={() => onSubmit({ account })} disabled={busy}>
        {busy ? <><span className="spinner" />校验并开通中…</> : '提交并开通'}
      </button>
      <p className="field-hint">账号检测通过不等于开通完成，最终结果以交付状态为准。</p>
    </div>
  )
}

function TicketForm({ onSubmit, busy }) {
  const [contact, setContact] = useState('')
  const [requirement, setRequirement] = useState('')
  return (
    <div className="panel panel-pad mt-16">
      <div className="panel-title"><span className="bar" />补充服务需求</div>
      <div className="field">
        <label className="field-label">联系方式（邮箱 / 手机 / 微信）</label>
        <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="方便客服联系你的方式" />
      </div>
      <div className="field">
        <label className="field-label">需求描述</label>
        <textarea className="textarea" value={requirement} onChange={(e) => setRequirement(e.target.value)} placeholder="简单描述你需要配置或开发的内容" />
      </div>
      <button className="btn btn-primary btn-block" onClick={() => onSubmit({ contact, requirement })} disabled={busy}>
        {busy ? <><span className="spinner" />创建工单中…</> : '提交工单'}
      </button>
    </div>
  )
}
