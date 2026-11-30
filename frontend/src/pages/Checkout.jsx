import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import {
  getOffer, createOrder, getUserToken, getMe, getMyCoupons, validateCoupon,
} from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'
import { formatPrice, methodLabels, visiblePaymentOptions } from '../utils/format.js'

export default function Checkout() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const offerId = params.get('offer')
  const initialMethod = params.get('method')
  const initialVariantId = params.get('variant')

  const { loading, data, error } = useApi(() => getOffer(offerId), [offerId])
  const item = data?.item

  const [method, setMethod] = useState(initialMethod)
  const [variantId, setVariantId] = useState(initialVariantId)
  const [email, setEmail] = useState('')
  const [coupon, setCoupon] = useState('')
  const [coupons, setCoupons] = useState([])
  const [discount, setDiscount] = useState(0)
  const [couponMsg, setCouponMsg] = useState('')
  const [couponValid, setCouponValid] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const variants = item?.variants || []
  const options = item ? visiblePaymentOptions(item.payment_options).filter((p) => p.orderable) : []
  const selected = options.find((p) => p.method === method) || options[0]
  // URL 参数是字符串（variant=9），规格 id 是数字，需按字符串比较；没匹配到则默认选第一个可用规格
  const selectedVariant = variants.find(
    (v) => String(v.id) === String(variantId) && v.orderable !== false && v.stock_status !== 'out_of_stock',
  ) || variants.find((v) => v.orderable !== false && v.stock_status !== 'out_of_stock') || null

  // 选中规格的价格优先；没有规格时用支付渠道报价
  const unitPrice = selectedVariant ? selectedVariant.price_minor : (selected?.price_minor || 0)
  // 提交「当前选中价格对象」的版本，与后端版本校验口径一致
  const activeOfferVersion = selectedVariant?.version ?? selected?.offer_version ?? item?.offer_version ?? 1
  const payable = Math.max(0, unitPrice - discount)

  // 已登录时自动挑选抵扣金额最大的可用券
  const bestCoupon = coupons
    .filter((c) => (c.status === 'unused' || c.status === 'active')
      && unitPrice >= (c.min_spend_minor || 0) && (c.amount_minor || 0) <= unitPrice)
    .sort((a, b) => b.amount_minor - a.amount_minor)[0]
  const effectiveCode = coupon.trim() || bestCoupon?.code || ''

  useEffect(() => {
    if (item && !method) {
      setMethod(visiblePaymentOptions(item.payment_options).find((p) => p.orderable)?.method)
    }
  }, [item, method])

  // 登录态：预填邮箱 + 拉取我的券
  useEffect(() => {
    if (!getUserToken()) return
    getMe().then((r) => { if (r.data?.email) setEmail(r.data.email) }).catch(() => {})
    getMyCoupons().then((r) => { if (r.data?.items) setCoupons(r.data.items) }).catch(() => {})
  }, [])

  // 校验券码（自动最优券或手动覆盖）
  useEffect(() => {
    let cancelled = false
    if (!effectiveCode || !unitPrice) {
      setDiscount(0); setCouponValid(false); setCouponMsg(''); return
    }
    const timer = setTimeout(() => {
      validateCoupon({ code: effectiveCode, amountMinor: unitPrice }).then((r) => {
        if (cancelled) return
        if (r.error || !r.data?.valid) {
          setDiscount(0)
          setCouponValid(false)
          setCouponMsg(r.data?.message || r.error?.message || '券码不可用')
        } else {
          setDiscount(r.data.discount_minor || 0)
          setCouponValid(true)
          setCouponMsg(`券码 ${r.data.code} 已自动抵扣 ${formatPrice(r.data.discount_minor || 0)}`)
        }
      }).catch(() => {})
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [effectiveCode, unitPrice])

  if (loading) return <div className="container section"><Loading text="准备结账…" /></div>
  if (error || !item) return (
    <div className="container section">
      <div className="empty-state"><div className="big">◇</div><p>{error?.message || '商品不存在'}</p><Link to="/offers" className="btn btn-outline btn-sm">返回商品列表</Link></div>
    </div>
  )

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!email.trim()) { setFormError('请填写联系邮箱'); return }
    if (effectiveCode && !couponValid) { setFormError(couponMsg || '优惠券不可用，请检查券码'); return }
    setSubmitting(true)
    const res = await createOrder({
      offerId: item.id,
      method: selected?.method,
      email: email.trim(),
      offerVersion: activeOfferVersion,
      quantity: 1,
      variantId: selectedVariant?.id,
      couponCode: effectiveCode || undefined,
    })
    setSubmitting(false)
    if (res.error) { setFormError(res.error.message); return }
    navigate(`/orders/${res.data.order_no}?t=${res.data.access_token}`)
  }

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '在售商品', to: '/offers' }, { label: item.plan.name, to: `/offers/${item.plan.slug}` }, { label: '结账' }]} />
        <h1>结账</h1>
        <p>无需注册。填写一个联系邮箱，订单链接会发到这个邮箱，用于换设备找回与售后。</p>
      </div>

      <div className="container section-sm">
        <div className="stepper">
          <span className="step done"><span className="step-num">✓</span>选商品</span>
          <span className="step-line" />
          <span className="step active"><span className="step-num">2</span>填信息并支付</span>
          <span className="step-line" />
          <span className="step"><span className="step-num">3</span>接收交付</span>
        </div>

        <div className="checkout-layout">
          <form onSubmit={handleSubmit}>
            {formError && <div className="alert alert-error">{formError}</div>}

            <div className="panel panel-pad">
              <div className="panel-title"><span className="bar" />1 · 联系邮箱</div>
              <div className="field">
                <label className="field-label" htmlFor="email">订单链接将发送到此邮箱</label>
                <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
                <div className="field-hint">替别人购买也填你自己的邮箱。订单链接是操作凭据，请勿转发。</div>
              </div>
            </div>

            <div className="panel panel-pad" style={{ marginTop: 18 }}>
              <div className="panel-title"><span className="bar" />2 · 支付方式</div>
              <div className="pay-options">
                {visiblePaymentOptions(item.payment_options).map((p) => (
                  <button
                    type="button"
                    key={p.method}
                    className={`pay-option ${selected?.method === p.method ? 'active' : ''} ${!p.orderable ? 'disabled' : ''}`}
                    disabled={!p.orderable}
                    onClick={() => setMethod(p.method)}
                  >
                    <span className="pay-radio" />
                    <span className={`pay-logo ${p.method}`}>{p.method === 'alipay' ? '支' : '微'}</span>
                    <span className="pay-info">
                      <span className="pay-name">{methodLabels[p.method]}</span>
                      <span className="pay-sub">异步回调确认</span>
                    </span>
                    <span className="pay-price">{formatPrice(selectedVariant ? selectedVariant.price_minor : p.price_minor)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="panel panel-pad" style={{ marginTop: 18 }}>
              <div className="panel-title"><span className="bar" />3 · 优惠券</div>
              {getUserToken() && bestCoupon && !coupon && (
                <div className="coupon-best">
                  <span className="coupon-best-icon">券</span>
                  <div>
                    <strong>最优券自动抵扣</strong>
                    <div className="small muted">已为你选用「{bestCoupon.title}」，抵扣 {formatPrice(bestCoupon.amount_minor)}</div>
                  </div>
                </div>
              )}
              <div className="field mb-0">
                <label className="field-label" htmlFor="coupon">优惠码（可选）</label>
                <input id="coupon" className="input" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder={bestCoupon ? `留空则使用最优券 ${bestCoupon.code}` : '输入优惠码'} />
                {couponMsg && <div className={`field-hint ${couponValid ? 'text-success' : 'text-danger'}`}>{couponMsg}</div>}
                {!couponMsg && <div className="field-hint">手动输入券码将覆盖自动选择的最优券。</div>}
              </div>
            </div>

            <div className="panel panel-pad" style={{ marginTop: 18 }}>
              <div className="panel-title"><span className="bar" />4 · 确认下单</div>
              <div className="alert alert-info small">
                提交前请确认邮箱与实付金额；若价格已变动，系统会提示刷新，避免按旧价下单。
              </div>
              <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={submitting}>
                {submitting ? <><span className="spinner" />创建订单中…</> : `提交订单 · ${formatPrice(payable)}`}
              </button>
              <p className="field-hint" style={{ textAlign: 'center' }}>
                点击提交即表示你已阅读并同意 <Link to="/help/terms">服务条款</Link> 与 <Link to="/help/privacy">隐私政策</Link>
              </p>
            </div>
          </form>

          <div>
            <div className="panel panel-pad" style={{ position: 'sticky', top: 86 }}>
              <div className="panel-title"><span className="bar" />订单摘要</div>
              <div className="hero-line" style={{ padding: '12px 0' }}>
                <span style={{ fontSize: 13.5 }}>{item.plan.name}{selectedVariant ? ` · ${selectedVariant.name}` : ''}</span>
                <span className="small muted">× 1</span>
              </div>
              <div className="summary-row"><span className="label">期限</span><span className="value">{item.term || '详见商品说明'}</span></div>
              <div className="summary-row"><span className="label">交付</span><span className="value">{item.delivery_mode === 'manual' ? '人工' : '自动'}</span></div>
              <div className="summary-row"><span className="label">支付方式</span><span className="value">{selected ? methodLabels[selected.method] : '—'}</span></div>
              <div className="summary-row"><span className="label">商品小计</span><span className="value">{formatPrice(unitPrice)}</span></div>
              {discount > 0 && (
                <div className="summary-row discount-row"><span className="label">优惠抵扣</span><span className="value">-{formatPrice(discount)}</span></div>
              )}
              <div className="summary-total">
                <span className="label">实付</span>
                <span className="total-amount">{formatPrice(payable)}</span>
              </div>
              <div className="alert alert-warn small mt-16 mb-0">
                演示环境不会发起真实支付。创建订单后，在订单页点击「模拟支付成功」即可体验后续交付流程。
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
